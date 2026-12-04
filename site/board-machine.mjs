// The upstream Hazard3 CPU is reused with one documented SLTIU correction; this adapter intentionally exposes
// only the qualified RV32I or RV32IMAC program-entry profiles.
import {CPU} from './vendor/rp2350js/cpu.mjs';
import {BoardBus,RAM,SIZE} from './board-bus.mjs';
import {findElfSymbol} from './elf.mjs';
import {decodeCapture} from './course/scope-data.mjs';
import {hex} from './rp2350.mjs';
function supported(word,extended,machineTimer,machineTrap){
  const op=word&127, f=(word>>>12)&7, f7=word>>>25;
  switch(op){
    case 0x37:case 0x17:case 0x6f:return true;
    case 0x67:return f===0;
    case 0x63:return f!==2&&f!==3;
    case 0x03:return [0,1,2,4,5].includes(f);
    case 0x23:return f<3;
    case 0x13:return f===1?f7===0:f===5?f7===0||f7===0x20:true;
    case 0x33:return f7===0||(f7===0x20&&(f===0||f===5))||(extended&&f7===1);
    case 0x2f:return extended&&f===2&&[0,1,2,3,4,8,12,16,20,24,28].includes(word>>>27)&&((word>>>27)!==2||((word>>>20)&31)===0);
    case 0x0f:return f===0;
    case 0x73:return (machineTrap&&word===0x00000073)||
      ((machineTimer||machineTrap)&&(word===0x30200073||([1,2,3,5,6,7].includes(f)&&
      (machineTimer?[0x300,0x304,0x305,0x341,0x342,0x344]:[0x300,0x305,0x341,0x342]).includes(word>>>20))));
    default:return false;
  }
}
// Base integer RV32C only; no FP, Zcb or Zcmp in the qualified profile.
function compressed(w){
  const q=w&3,f=w>>>13,r=(w>>>7)&31,rs2=(w>>>2)&31,hi=!!(w&0x1000);
  if(q===0)return (f===0&&!!(w&0x1fe0))||f===2||f===6;
  if(q===1){
    if(f===3)return r!==0&&!!(w&0x107c);
    if(f===4){const sub=(w>>>10)&3;return sub===2||!hi;}
    return true;
  }
  if(q===2){
    if(f===0)return !hi;
    if(f===2)return r!==0;
    if(f===4)return r!==0; // JR/JALR/MV/ADD; reject C.EBREAK and reserved zero.
    return f===6;
  }
  return false;
}
export class BoardMachine{
  constructor(elf,{dual=false,machineTimer=false,machineTrap=false,scope=false,inspectWords=[],prepareStack=true,inspectStartup=false}={}){
    this.bus=new BoardBus(elf,{allowRvc:true});
    this.extended=new DataView(elf.buffer,elf.byteOffset,elf.byteLength).getUint32(36,true)===1;
    if(machineTrap&&(machineTimer||dual))throw Error('Machine ECALL requires its isolated single-core profile');
    this.machineTimer=!!machineTimer;this.machineTrap=!!machineTrap;this.dual=!!dual;this.traps=[];
    const b=this.bus;b.platformTimerEnabled=this.machineTimer;b.scopeEnabled=!!scope;
    this.scopeAddress=scope?findElfSymbol(elf,'scope_capture',137*4):null;
    if(scope&&(this.scopeAddress%4||this.scopeAddress<RAM||this.scopeAddress+137*4>RAM+SIZE))throw Error('Invalid scope capture buffer');
    this.inspectWords=Object.create(null);
    for(const descriptor of inspectWords){
      const name=typeof descriptor==='string'?descriptor:descriptor.name,count=typeof descriptor==='string'?1:descriptor.count;
      if(typeof name!=='string'||!Number.isInteger(count)||count<1||count>32)continue;
      try{const a=findElfSymbol(elf,name,count*4);if(a>=RAM&&a+count*4<=RAM+SIZE&&a%4===0)this.inspectWords[name]={address:a,count};}catch{/* optional observation when learner renames a symbol */}
    }
    const cache=new Float64Array(SIZE/2),cores=[];
    const chip={sram:b.mem,sramDecode:cache,
      logger:{info(){},warn(){},error(){},debug(){}},onTrace(){},
      readUint8:a=>b.access(a>>>0,1),readUint16:a=>b.access(a>>>0,2),readUint32:a=>b.access(a>>>0,4),
      writeUint8:(a,v)=>b.access(a>>>0,1,true,v),writeUint16:(a,v)=>b.access(a>>>0,2,true,v),writeUint32:(a,v)=>b.access(a>>>0,4,true,v)};
    b.onMemoryWrite=(a,n)=>{
      const index=(a-RAM)>>>1;
      cache.fill(0,Math.max(0,index-1),Math.min(cache.length,index+Math.ceil(n/2)+1));
      for(const cpu of cores)cpu.invalidateLrReservation(a);
    };
    const create=(index,pc)=>{
      if(pc<RAM||pc>=RAM+SIZE||pc%2)throw Error('Invalid model entry symbol');
      const cpu=new CPU(chip,'Model core '+index,index);cores.push(cpu);
      const upstream=cpu.trapEntry.bind(cpu);
      cpu.trapEntry=(cause,fromStep)=>{
        if(!(this.machineTrap&&(cause>>>0)===11)&&!(this.machineTimer&&(cause>>>0)===0x80000007))
          throw Error('Unsupported or illegal instruction / trap '+cause+' at '+hex(cpu.PC));
        if(this.machineTrap&&cpu.labTrapActive)throw Error('Nested machine ECALL is unsupported');
        const mtvec=cpu.csrs[0x305]>>>0;
        if(mtvec%4||mtvec<RAM||mtvec+4>RAM+SIZE)throw Error('Unsupported trap vector');
        const pc=cpu.PC>>>0,before=cpu.csrs[0x300]>>>0;
        upstream(cause,fromStep);
        if(this.machineTrap)cpu.labTrapActive=true;
        this.traps.push({core:index,cause:cause>>>0,pc,mepc:cpu.csrs[0x341]>>>0,mstatusBefore:before,mstatusEntry:cpu.csrs[0x300]>>>0,vector:mtvec});
        if(this.traps.length>32)this.traps.shift();
      };
      cpu.PC=pc;cpu.regs[2]=prepareStack?RAM+SIZE-index*4096:0;return cpu;
    };
    this.cpu=create(0,b.entry);
    this.cpu1=this.dual?create(1,findElfSymbol(elf,'_core1_start')):null;
    this.cpu.setOtherCore(this.cpu1??{invalidateLrReservation(){}});
    if(this.cpu1)this.cpu1.setOtherCore(this.cpu);
    this.reg=new Uint32Array(this.cpu.regs.buffer);
    this.reg1=this.cpu1?new Uint32Array(this.cpu1.regs.buffer):null;
    this.steps=0;this.core1Steps=0;this.last=null;
    this.entry=this.pc;this.entrySp=this.reg[2];this.first=null;this.inspectStartup=inspectStartup;this.minSp=this.entrySp||null;
    this.entryWords=this.readInspectedWords();
    this.holdAddress=null;
    try{const addr=findElfSymbol(elf,'hold');if(addr>=RAM&&addr<RAM+SIZE)this.holdAddress=addr;}catch{}

  }
  readInspectedWords(){return Object.fromEntries(Object.entries(this.inspectWords).map(([name,{address,count}])=>[name,{address,value:this.bus.access(address,4),values:Array.from({length:count},(_,i)=>this.bus.access(address+i*4,4))}]));}
  scopeCapture(){
    if(this.scopeAddress===null)return null;
    const words=Array.from({length:137},(_,i)=>this.bus.access(this.scopeAddress+i*4,4));
    return decodeCapture(words);
  }
  get pc(){return this.cpu.PC>>>0;}
  get out(){return this.bus.out;}
  get oe(){return this.bus.oe;}
  get led(){return this.bus.led;}
  get trace(){return this.bus.trace;}
  setInput(p,v){this.bus.setInput(p,v);}
  memory(...args){return this.bus.access(...args);}
  execute(cpu){
    const b=this.bus;b.currentCore=cpu.coreIndex??0;
    if(this.machineTimer){
      cpu.setTimerInterrupt(b.mtime>=b.mtimecmp[b.currentCore]);
      // Check asynchronous traps before validating the next fetched word.
      cpu.checkForInterrupts();
    }
    const pc=cpu.PC>>>0,regs=new Uint32Array(cpu.regs.buffer),alignment=this.extended?2:4;
    if(pc%alignment||pc<RAM||pc+2>RAM+SIZE)throw Error('Invalid instruction fetch '+hex(pc));
    const half=b.access(pc,2),short=(half&3)!==3;
    if(!short&&pc+4>RAM+SIZE)throw Error('Invalid instruction fetch '+hex(pc));
    const word=short?half:(half|(b.access(pc+2,2)<<16))>>>0;
    if(short?(!this.extended||!compressed(word)):!supported(word,this.extended,this.machineTimer,this.machineTrap))
      throw Error('Unsupported or illegal instruction '+hex(word)+' at '+hex(pc));
    if(!short&&(word&127)===0x2f){
      const addr=regs[(word>>>15)&31];
      if(addr%4||addr<RAM||addr+4>RAM+SIZE)throw Error('Atomics require aligned SRAM');
    }
    // Explicit educational ECALL CSR write subset. Unlike a general
    // privileged CPU model, arbitrary CSR mutation and nesting are faults.
    if(this.machineTrap&&!short&&(word&127)===0x73&&word!==0x73&&word!==0x30200073){
      const csr=word>>>20,f=(word>>>12)&7,rs=(word>>>15)&31,value=f>=5?rs:regs[rs];
      const readOnly=[2,3,6,7].includes(f)&&rs===0;
      if(!readOnly){
        const mie=csr===0x300&&[2,3,6,7].includes(f)&&value===8;
        const address=csr===0x305&&!cpu.labTrapActive||csr===0x341&&cpu.labTrapActive;
        if(!mie&&!(address&&f===1&&value%4===0&&value>=RAM&&value+4<=RAM+SIZE))
          throw Error('Unsupported machine ECALL CSR write');
      }
    }
    if(this.machineTrap&&word===0x30200073&&!cpu.labTrapActive)throw Error('Machine ECALL MRET without active trap');
    if(word===0x30200073&&((cpu.csrs[0x300]>>>11)&3)!==3)throw Error('Only machine-mode trap return supported');
    b.pc=pc;const previous=regs.slice();
    cpu.executeInstruction();
    if((cpu.PC>>>0)%alignment){regs.set(previous);cpu.PC=pc;throw Error('Misaligned instruction target');}
    if(this.machineTrap&&word===0x30200073)cpu.labTrapActive=false;
    b.tick();return {pc,word,kind:hex(word),next:cpu.PC>>>0};
  }
  step(){
    this.last=this.execute(this.cpu);this.steps++;
    if(this.inspectStartup){
      if(this.steps===1)this.first={...this.last,a0:this.reg[10],sp:this.reg[2]};
      if(this.reg[2]&&this.reg[2]!==this.entrySp)this.minSp=Math.min(this.minSp??this.reg[2],this.reg[2]);
    }
    if(this.cpu1){this.execute(this.cpu1);this.core1Steps++;}
    return this.last;
  }
  run(limit=2000){if(!Number.isInteger(limit)||limit<1||limit>100000)throw Error('Invalid step budget');for(let i=0;i<limit;i++)this.step();}
}
