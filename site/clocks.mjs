// RP2350 CLK_GPOUT0 configuration subset, from SDK 2.3.1 clocks.h.
// This is a register-level generator state, not a clock tree or waveform.
export const CLOCKS=0x40010000;
const ENABLE=0x800,ENABLED=0x10000000,AUXSRC=0x1e0,CTRL_MASK=ENABLE|AUXSRC;
const update=(old,value,op)=>(op===1?old^value:op===2?old|value:op===3?old&~value:value)>>>0;
export class ClockOutput {
  constructor(){this.ctrl=0;this.div=0x10000;}
  access(off,op,write,value){
    if(off===0){
      if(!write)return this.ctrl|(this.ctrl&ENABLE?ENABLED:0);
      if((value>>>0)&~CTRL_MASK)throw Error('Unsupported CLK_GPOUT0_CTRL bits');
      const next=update(this.ctrl,value,op);
      if(![0,8,11].includes((next&AUXSRC)>>>5))throw Error('Unsupported CLK_GPOUT0 source');
      if((this.ctrl&ENABLE)&&((this.ctrl^next)&AUXSRC))throw Error('Disable CLK_GPOUT0 before changing source');
      this.ctrl=next;return this.ctrl|(this.ctrl&ENABLE?ENABLED:0);
    }
    if(off===4){
      if(!write)return this.div;
      const next=update(this.div,value,op);
      if(!(next>>>16))throw Error('Unsupported CLK_GPOUT0 zero integer divisor');
      this.div=next;return this.div;
    }
    if(off===8&&!write)return 1; // hardwired: no glitchless SRC mux
    throw Error('Unimplemented CLOCKS access 0x'+off.toString(16));
  }
}
