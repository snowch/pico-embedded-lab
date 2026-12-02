// The upstream Hazard3 CPU is reused with one documented SLTIU correction; this adapter intentionally exposes
// only the qualified RV32I or RV32IMAC program-entry profiles.
import {CPU} from './vendor/rp2350js/cpu.mjs';
import {BoardBus,RAM,SIZE} from './board-bus.mjs';
import {hex} from './rp2350.mjs';
function supported(word,extended){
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
  constructor(elf){
    this.bus=new BoardBus(elf,{allowRvc:true});
    this.extended=new DataView(elf.buffer,elf.byteOffset,elf.byteLength).getUint32(36,true)===1;
    const b=this.bus;
    // Cache state and the exact bus callbacks expected by the pinned CPU.
    const cache=new Float64Array(SIZE/2);
    const chip={sram:b.mem,sramDecode:cache,
      logger:{info(){},warn(){},error(){},debug(){}},onTrace(){},
      readUint8:a=>b.access(a>>>0,1),readUint16:a=>b.access(a>>>0,2),readUint32:a=>b.access(a>>>0,4),
      writeUint8:(a,v)=>write(a,1,v),writeUint16:(a,v)=>write(a,2,v),writeUint32:(a,v)=>write(a,4,v)};
    function write(a,n,v){
      a>>>=0;b.access(a,n,true,v);
      // A store can modify either half of a cached 32-bit instruction.
      if(a>=RAM&&a<RAM+SIZE){
        const index=(a-RAM)>>>1;
        cache.fill(0,Math.max(0,index-1),Math.min(cache.length,index+Math.ceil(n/2)+1));
        // Conservative single-hart reservation invalidation on writes.
        cpu.invalidateLrReservation(a);
      }
    }
    const cpu=this.cpu=new CPU(chip,'Model core 0',0);
    // No second hart executes in this profile. Upstream AMOs notify the peer.
    cpu.setOtherCore({invalidateLrReservation(){}});
    // Traps stop the program-entry harness rather than silently entering boot ROM.
    this.cpu.trapEntry=cause=>{throw Error('Unsupported or illegal instruction / trap '+cause+' at '+hex(this.pc));};
    this.cpu.PC=b.entry;
    this.reg=new Uint32Array(this.cpu.regs.buffer);
    this.reg[2]=RAM+SIZE;
    this.steps=0;this.last=null;
  }
  get pc(){return this.cpu.PC>>>0;}
  get out(){return this.bus.out;}
  get oe(){return this.bus.oe;}
  get led(){return this.bus.led;}
  get trace(){return this.bus.trace;}
  setInput(p,v){this.bus.setInput(p,v);}
  memory(...args){return this.bus.access(...args);}
  step(){
    const pc=this.pc,b=this.bus;
    const alignment=this.extended?2:4;
    if(pc%alignment||pc<RAM||pc+2>RAM+SIZE)throw Error('Invalid instruction fetch '+hex(pc));
    const half=b.access(pc,2),short=(half&3)!==3;
    if(!short&&pc+4>RAM+SIZE)throw Error('Invalid instruction fetch '+hex(pc));
    const word=short?half:(half|(b.access(pc+2,2)<<16))>>>0;
    if(short?(!this.extended||!compressed(word)):!supported(word,this.extended))
      throw Error('Unsupported or illegal instruction '+hex(word)+' at '+hex(pc));
    if(!short&&(word&127)===0x2f){
      const addr=this.reg[(word>>>15)&31];
      if(addr%4||addr<RAM||addr+4>RAM+SIZE)throw Error('Atomics require aligned SRAM');
    }
    b.pc=pc;
    const previous=this.reg.slice();
    this.cpu.executeInstruction();
    if(this.pc%alignment){
      this.reg.set(previous);this.cpu.PC=pc;
      throw Error('Misaligned instruction target');
    }
    b.tick();this.steps++;
    this.last={pc,word,kind:hex(word),next:this.pc};
    return this.last;
  }
  run(limit=2000){if(!Number.isInteger(limit)||limit<1||limit>100000)throw Error('Invalid step budget');for(let i=0;i<limit;i++)this.step();}
}
