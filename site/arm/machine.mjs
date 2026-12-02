import {CortexM33Core} from '../vendor/rp2350js/arm.mjs';
import {findElfSymbol} from '../elf.mjs';
import {BoardBus,RAM,SIZE} from '../board-bus.mjs';
// Explicit qualified encoding classes. No exception, system, FP, IT or privileged profile.
export function allowed(h,h2){
  if((h&0xf800)===0xf000&&(h2&0xd000)===0xd000)return true; // BL
  if((h&0xfbf0)===0xf240||(h&0xfbf0)===0xf2c0)return (h2&0x8000)===0; // MOVW/MOVT
  if(h<0x4400)return true; // shifts, add/sub, immediate and low-register ALU
  if((h&0xff87)===0x4700)return true; // BX
  if(h>=0x4800&&h<0xb000)return true; // literal, register/immediate memory, ADR/SP
  if((h&0xff80)===0xb000||(h&0xff80)===0xb080)return true; // adjust SP
  if((h&0xfe00)===0xb400||(h&0xfe00)===0xbc00)return true; // push/pop
  if(h===0xbf00)return true; // nop
  if(h>=0xc000&&h<0xdf00)return true; // LDM/STM, conditional branch (not SVC or UDF)
  return (h&0xf800)===0xe000;
}
export class ArmMachine{
  constructor(elf,{inspectValue=false}={}){
    this.bus=new BoardBus(elf,{architecture:'arm'});this.steps=0;this.valueAddress=null;
    if(inspectValue)try{const a=findElfSymbol(elf,'value');if(a>=RAM&&a+4<=RAM+SIZE&&a%4===0)this.valueAddress=a;}catch{/* renamed or absent label */}
    const chip={logger:{debug(){},info(){},warn(){},error(){}}};
    for(const n of [1,2,4]){
      chip['readUint'+n*8]=a=>this.bus.access(a>>>0,n);
      chip['writeUint'+n*8]=(a,v)=>this.bus.access(a>>>0,n,true,v);
    }
    this.cpu=new CortexM33Core(chip,'ARM core 0',0);
    this.cpu.PC=this.bus.entry;this.cpu.regs.msp=RAM+SIZE;this.cpu.regs.sp=RAM+SIZE;
    this.cpu.deliverFault=()=>{throw Error('ARM exception behavior outside qualified profile');};
    this.cpu.exceptionEntry=()=>{throw Error('ARM exceptions outside qualified profile');};
  }
  inspectedValue(){return this.valueAddress===null?{}:{value:{address:this.valueAddress,value:this.bus.access(this.valueAddress,4)}};}
  get pc(){return this.cpu.PC>>>0;}
  get reg(){return this.cpu.regs.r;}
  step(){
    const pc=this.pc;
    if(pc<RAM||pc+2>RAM+SIZE||pc%2)throw Error('ARM PC outside aligned SRAM');
    const h=this.bus.access(pc,2);
    const wide=h>=0xe800;
    if(wide&&pc+4>RAM+SIZE)throw Error('Truncated ARM instruction');
    const h2=wide?this.bus.access(pc+2,2):0;
    if(!allowed(h,h2))throw Error('Unsupported Thumb encoding 0x'+h.toString(16)+' at 0x'+pc.toString(16));
    this.bus.pc=pc;
    this.cpu.executeInstruction();
    this.steps++;this.bus.tick();
  }
  run(n){if(!Number.isInteger(n)||n<1||n>100000)throw Error('Invalid instruction budget');for(let i=0;i<n;i++)this.step();}
}
