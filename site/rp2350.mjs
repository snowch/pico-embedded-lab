// First functional slice: a single RV32I core, banked SRAM backing, SIO GPIO0–31.
// This starts after a *modelled* setup: GPIO function selection/pads are assumed.
export const RAM = 0x20000000, SIZE = 520*1024, SIO = 0xd0000000;
const sx = (v,b) => (v << (32-b)) >> (32-b);
const u = v => v>>>0;
export const hex = v => '0x'+u(v).toString(16).padStart(8,'0');

export class RP2350 {
  constructor(elf) {
    this.mem=new Uint8Array(SIZE); this.dv=new DataView(this.mem.buffer);
    this.reg=new Uint32Array(32); this.reg[2]=RAM+SIZE;
    this.out=0; this.oe=0; this.input=0; this.steps=0; this.trace=[]; this.last=null;
    const d=new DataView(elf.buffer,elf.byteOffset,elf.byteLength);
    if(d.byteLength<52||d.getUint32(0,true)!==0x464c457f||d.getUint8(4)!==1||
       d.getUint8(5)!==1||d.getUint16(16,true)!==2||d.getUint16(18,true)!==243)
      throw Error('Expected little-endian executable RISC-V ELF32.');
    const ph=d.getUint32(28,true), n=d.getUint16(44,true), sz=d.getUint16(42,true);
    if(sz!==32||ph+n*sz>d.byteLength) throw Error('Invalid ELF header table.');
    this.pc=d.getUint32(24,true);
    let entry=false;
    for(let i=0;i<n;i++){
      const p=ph+i*sz;
      if(d.getUint32(p,true)!==1) continue;
      const off=d.getUint32(p+4,true),addr=d.getUint32(p+8,true),
        files=d.getUint32(p+16,true),mem=d.getUint32(p+20,true),flags=d.getUint32(p+24,true);
      if(!mem)continue;
      if(files>mem||off+files>d.byteLength||addr<RAM||addr+mem>RAM+SIZE)
        throw Error('ELF segment is outside model SRAM.');
      this.mem.set(elf.subarray(off,off+files),addr-RAM);
      if((flags&1)&&this.pc>=addr&&this.pc+4<=addr+files)entry=true;
    }
    if(!entry||this.pc%4)throw Error('ELF entry is not an aligned executable instruction.');
  }
  get led(){return !!(this.out & this.oe & (1<<25));}
  setInput(pin,high){if(!Number.isInteger(pin)||pin<0||pin>31)throw Error('Invalid GPIO'); this.input=u(high?this.input|(1<<pin):this.input&~(1<<pin));}
  memory(a,n,write=false,v=0){
    a=u(a);
    if(a%n)throw Error('Misaligned access at '+hex(a));
    if(a>=RAM&&a+n<=RAM+SIZE){
      const p=a-RAM;
      if(write){if(n===1)this.dv.setUint8(p,v);else if(n===2)this.dv.setUint16(p,v,true);else this.dv.setUint32(p,v,true);return;}
      return n===1?this.dv.getUint8(p):n===2?this.dv.getUint16(p,true):this.dv.getUint32(p,true);
    }
    if(n!==4||a<SIO||a>SIO+0x48)throw Error('Unimplemented address '+hex(a));
    const offset=a-SIO;
    if(!write){
      if(offset===0)return 0; // CPUID
      if(offset===4)return u((this.input&~this.oe)|(this.out&this.oe));
      if(offset===0x10)return this.out;
      if(offset===0x30)return this.oe;
      throw Error('Unimplemented SIO read '+hex(a));
    }
    const map=new Map([[0x10,['out','write']],[0x18,['out','set']],[0x20,['out','clear']],[0x28,['out','xor']],
      [0x30,['oe','write']],[0x38,['oe','set']],[0x40,['oe','clear']],[0x48,['oe','xor']]]);
    const item=map.get(offset);
    if(!item)throw Error('Unimplemented SIO write '+hex(a));
    const [field,op]=item,old=this[field];
    this[field]=u(op==='write'?v:op==='set'?old|v:op==='clear'?old&~v:old^v);
    this.trace.push({pc:this.pc,address:a,value:u(v),field,op,result:this[field],led:this.led});
    if(this.trace.length>32)this.trace.shift();
  }
  step(){
    const pc=this.pc,r=this.reg;
    if(pc%4||pc<RAM||pc+4>RAM+SIZE)throw Error('Invalid instruction fetch '+hex(pc));
    const x=this.memory(pc,4),op=x&127,rd=(x>>>7)&31,f=(x>>>12)&7,s1=(x>>>15)&31,s2=(x>>>20)&31,f7=x>>>25;
    const a=r[s1],b=r[s2],imm=sx(x>>>20,12);
    let next=u(pc+4),v,kind='';
    const bad=()=>{throw Error('Unsupported or illegal instruction '+hex(x)+' at '+hex(pc));};
    switch(op){
      case 0x37: v=x&0xfffff000;kind='LUI';break;
      case 0x17: v=pc+(x&0xfffff000);kind='AUIPC';break;
      case 0x6f: v=next;next=u(pc+sx(((x>>>31)<<20)|(((x>>>12)&255)<<12)|(((x>>>20)&1)<<11)|(((x>>>21)&1023)<<1),21));kind='JAL';break;
      case 0x67: if(f!==0)bad();v=next;next=u((a+imm)&~1);kind='JALR';break;
      case 0x63: {
        const test=[a===b,a!==b,null,null,(a|0)<(b|0),(a|0)>=(b|0),a<b,a>=b][f];
        if(test===null)bad();
        if(test)next=u(pc+sx(((x>>>31)<<12)|(((x>>>7)&1)<<11)|(((x>>>25)&63)<<5)|(((x>>>8)&15)<<1),13));
        kind=['BEQ','BNE','','','BLT','BGE','BLTU','BGEU'][f];break;
      }
      case 0x03: {
        const sizes=[1,2,4,0,1,2],n=sizes[f];if(!n)bad();
        v=this.memory(u(a+imm),n);if(f<2)v=sx(v,n*8);
        kind=['LB','LH','LW','','LBU','LHU'][f];break;
      }
      case 0x23: {if(f>2)bad();const off=sx(((x>>>25)<<5)|((x>>>7)&31),12);
        this.memory(u(a+off),1<<f,true,b);kind=['SB','SH','SW'][f];break;}
      case 0x13: {
        if(f===1&&f7!==0||f===5&&f7!==0&&f7!==0x20)bad();
        v=[()=>a+imm,()=>a<<s2,()=>+( (a|0)<imm),()=>+(a<u(imm)),()=>a^imm,
          ()=>f7===0x20?(a|0)>>s2:a>>>s2,()=>a|imm,()=>a&imm][f]();
        kind=['ADDI','SLLI','SLTI','SLTIU','XORI',f7===0x20?'SRAI':'SRLI','ORI','ANDI'][f];break;
      }
      case 0x33: {
        if(f7!==0&&!(f7===0x20&&(f===0||f===5)))bad();
        v=[()=>f7?a-b:a+b,()=>a<<(b&31),()=>+((a|0)<(b|0)),()=>+(a<b),
          ()=>a^b,()=>f7?(a|0)>>(b&31):a>>>(b&31),()=>a|b,()=>a&b][f]();
        kind=[f7?'SUB':'ADD','SLL','SLT','SLTU','XOR',f7?'SRA':'SRL','OR','AND'][f];break;
      }
      case 0x0f: if(f!==0)bad();kind='FENCE (single-core model)';break;
      default:bad();
    }
    if(next%4)throw Error('Misaligned instruction target '+hex(next));
    if(v!==undefined&&rd!==0)r[rd]=u(v);
    this.pc=next;this.steps++;this.last={pc,word:x,kind,next};return this.last;
  }
  run(limit=2000){if(!Number.isInteger(limit)||limit<1||limit>100000)throw Error('Invalid step budget');for(let i=0;i<limit;i++)this.step();}
}
