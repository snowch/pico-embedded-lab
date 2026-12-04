import {CLOCKS,ClockOutput} from './clocks.mjs';
import {loadElf} from './elf.mjs';
import {Peripherals,deviceResets,PWM_RESET} from './peripherals.mjs';
import {AdvancedDevices,advancedResets,PIO_RESET} from './advanced-devices.mjs';
export const RAM=0x20000000, SIZE=520*1024, SIO=0xd0000000;
export const RESETS=0x40020000, IO_BANK0=0x40028000, PADS_BANK0=0x40038000, TIMER0=0x400b0000;
export const IO_RESET=0x40, PADS_RESET=0x200, TIMER_RESET=0x800000;
const RESET_MASK=0x1fffffff, SUPPORTED_RESETS=IO_RESET|PADS_RESET|TIMER_RESET|deviceResets|advancedResets;
const U=v=>v>>>0;
const hex=v=>'0x'+U(v).toString(16).padStart(8,'0');
const bit=(v,p)=>!!(v&(1<<p));
const outOps=new Map([[0x10,['out',0]],[0x18,['out',2]],[0x20,['out',3]],[0x28,['out',1]],
  [0x30,['oe',0]],[0x38,['oe',2]],[0x40,['oe',3]],[0x48,['oe',1]]]);
const update=(old,value,op)=>U(op===1?old^value:op===2?old|value:op===3?old&~value:value);

// Qualified program-entry profile: selected APB reset, mux, pad, SIO and raw timer registers.
// Unsupported MMIO faults rather than borrowing permissive behavior from an upstream chip model.
export class BoardBus {
  constructor(elf,options){
    this.mem=new Uint8Array(SIZE);
    this.dv=new DataView(this.mem.buffer);
    this.entry=loadElf(elf,RAM,this.mem,options);
    this.ctrl=new Uint32Array(32).fill(0x1f);
    this.pads=new Uint32Array(32).fill(0x116);
    this.external=new Int8Array(32).fill(-1); // -1 = floating; otherwise ideal digital drive
    this.reset=RESET_MASK;this.clock=new ClockOutput();
    this.out=0;this.oe=0;this.ticks=0n;this.paused=false;
    // Separate monotonic model clock from resettable/pausable TIMER0.
    // A write is stamped with the number of completed instruction ticks.
    this.modelTicks=0;this.ledTimeline={count:0,lastTick:null,lastInterval:null,recent:[]};this.observedLed=false;
    this.trace=[];this.pc=this.entry;this.currentCore=0;this.platformTimerEnabled=false;this.mtime=0n;this.mtimecmp=[0xffffffffffffffffn,0xffffffffffffffffn];this.mtimectrl=0xd;this.devices=new Peripherals(this);this.advanced=new AdvancedDevices(this);
  }
  get resetDone(){return U(~this.reset&RESET_MASK);}
  available(mask){return !(this.reset&mask);}
  pin(pin){
    const pad=this.pads[pin],mux=this.ctrl[pin]&31;
    const connected=this.available(IO_RESET)&&this.available(PADS_RESET)&&!(pad&0x100);
    const pwm=mux===4&&this.available(PWM_RESET)?this.devices.pwmPin(pin):mux===6&&this.available(PIO_RESET)?this.advanced.pin(pin):null;
    const output=connected&&!(pad&0x80)&&(pwm?pwm.output:mux===5&&bit(this.oe,pin));
    const high=output&&(pwm?pwm.high:bit(this.out,pin));
    // Ideal digital pin; no contention, thresholds, hysteresis or electrical timing.
    let external=this.external[pin];
    // Only the explicit capture fixture connects GP15 to GP3. Resolve the
    // actual configured output pad, not the source expression or a pattern.
    // A disconnected/isolated output leaves the input to its pad pull-down.
    if(pin===3&&this.devices?.fixture.captureLoopback){
      const drive=this.pin(15);external=drive.output?+drive.high:-1;
    }
    const level=output?high:external>=0?!!external:!!(pad&8)&&!(pad&4);
    return {mux,pad,output,high,input:connected&&!!(pad&0x40)&&level};
  }
  linkPin(pin,mux,input){const pad=this.pads[pin];return this.available(IO_RESET)&&this.available(PADS_RESET)&&this.ctrl[pin]===mux&&!(pad&0x100)&&(input?!!(pad&0x40):!(pad&0x80));}
  get led(){return this.pin(25).high;}
  get input(){let v=0;for(let p=0;p<32;p++)if(this.pin(p).input)v|=1<<p;return U(v);}
  setInput(pin,level){
    if(!Number.isInteger(pin)||pin<0||pin>31||![null,false,true].includes(level))throw Error('Invalid GPIO input');
    this.external[pin]=level===null?-1:+level;
  }
  tick(){this.modelTicks++;if(this.available(TIMER_RESET)&&!this.paused)this.ticks=BigInt.asUintN(64,this.ticks+1n);if(this.platformTimerEnabled&&(this.mtimectrl&1))this.mtime=BigInt.asUintN(64,this.mtime+1n);this.devices.tick();this.advanced.tick();this.observeLedTransition();}
  setReset(value){
    const next=U(value)&RESET_MASK;
    if((next^this.reset)&~SUPPORTED_RESETS)throw Error('Unsupported reset block change');
    this.reset=next;
    if(next&IO_RESET)this.ctrl.fill(0x1f);
    if(next&PADS_RESET)this.pads.fill(0x116);
    if(next&TIMER_RESET){this.ticks=0n;this.paused=false;}
    this.devices.reset(next&deviceResets);this.advanced.reset(next&advancedResets);
  }
  access(a,n,write=false,value=0){
    if(!Number.isInteger(a)||a<0||a>0xffffffff||![1,2,4].includes(n))throw Error('Invalid bus access');
    if(a%n)throw Error('Misaligned access at '+hex(a));
    if(a>=RAM&&a+n<=RAM+SIZE){
      const p=a-RAM;
      if(write){if(n===1)this.dv.setUint8(p,value);else if(n===2)this.dv.setUint16(p,value,true);else this.dv.setUint32(p,value,true);this.onMemoryWrite?.(a,n);return;}
      return n===1?this.dv.getUint8(p):n===2?this.dv.getUint16(p,true):this.dv.getUint32(p,true);
    }
    if(n!==4)throw Error('Unsupported MMIO width at '+hex(a));
    if(a>=SIO&&a<SIO+0x1000){
      const off=a-SIO;
      if(this.platformTimerEnabled&&[0x1a4,0x1b0,0x1b4,0x1b8,0x1bc].includes(off)){
        const c=this.currentCore;
        if(off===0x1a4){if(!write)return this.mtimectrl;if(value&~0xd)throw Error('Unsupported MTIME mode');this.mtimectrl=value&0xd;return;}
        const cmp=off>=0x1b8,high=off===0x1b4||off===0x1bc;
        const old=cmp?this.mtimecmp[c]:this.mtime;
        if(!write)return Number(high?old>>32n:old&0xffffffffn);
        const next=high?((BigInt(U(value))<<32n)|(old&0xffffffffn)):((old&0xffffffff00000000n)|BigInt(U(value)));
        if(cmp)this.mtimecmp[c]=next;else this.mtime=next;this.record(a,value,cmp?'mtimecmp':'mtime',U(value));return;
      }
      if(!write){if(off===0)return this.currentCore;if(off===4)return this.input;if(off===0x10)return this.out;if(off===0x30)return this.oe;}
      else if(outOps.has(off)){
        const [field,op]=outOps.get(off);this[field]=update(this[field],value,op);
        this.record(a,value,field,this[field]);return;
      }
      throw Error('Unimplemented SIO access at '+hex(a));
    }
    const base=a&0xffffc000,off=a&0xfff,op=(a>>>12)&3;
    if(op&&!write)throw Error('Unsupported alias read at '+hex(a));
    if(base===CLOCKS){
      const result=this.clock.access(off,op,write,value);
      if(write){this.record(a,value,off===0?'clock_gpout0_ctrl':'clock_gpout0_div',result);return;}
      return result;
    }
    if(base===RESETS){
      if(off===0){if(!write)return this.reset;this.setReset(update(this.reset,value,op));this.record(a,value,'reset',this.reset);return;}
      if(off===8&&!write)return this.resetDone;
    }
    if(base===IO_BANK0&&off<32*8&&off%8===4){
      if(!this.available(IO_RESET))throw Error('IO_BANK0 held in reset');
      const p=off>>>3;
      if(!write)return this.ctrl[p];
      const next=update(this.ctrl[p],value,op)&0x3003f01f;
      const peripheral=next===4||next===6||(next===2&&[0,1].includes(p))||(next===3&&[4,5].includes(p))||(next===1&&[4,6,7].includes(p));
      if(next!==5&&next!==31&&!peripheral)throw Error('Unsupported GPIO function or override');
      this.ctrl[p]=next;this.record(a,value,'gpio'+p+'_ctrl',next);return;
    }
    if(base===PADS_BANK0&&off>=4&&off<=32*4){
      if(!this.available(PADS_RESET))throw Error('PADS_BANK0 held in reset');
      const p=(off-4)>>>2;
      if(!write)return this.pads[p];
      this.pads[p]=update(this.pads[p],value,op)&0x1ff;
      this.record(a,value,'gpio'+p+'_pad',this.pads[p]);return;
    }
    if(base===TIMER0){
      if(!this.available(TIMER_RESET))throw Error('TIMER0 held in reset');
      if(!write&&off===0x24)return Number(this.ticks>>32n);
      if(!write&&off===0x28)return Number(this.ticks&0xffffffffn);
      if(off===0x30){if(!write)return +this.paused;this.paused=!!(update(+this.paused,value,op)&1);this.record(a,value,'timer_pause',+this.paused);return;}
    }
    const handled=this.devices.readWrite(base,off,op,write,value);
    if(handled!==undefined)return write?undefined:handled;
    const advanced=this.advanced.access(base,off,op,write,value);
    if(advanced!==undefined)return write?undefined:advanced;
    throw Error('Unimplemented address '+hex(a));
  }
  observeLedTransition(){
    const level=this.led;if(level===this.observedLed)return;
    this.observedLed=level;
    const t=this.ledTimeline,tick=this.modelTicks,delta=t.lastTick===null?null:tick-t.lastTick;
    t.count++;t.lastTick=tick;t.lastInterval=delta;
    t.recent.push({tick,level,delta});
    if(t.recent.length>16)t.recent.shift();
  }
  record(address,value,field,result){
    this.observeLedTransition();
    this.trace.push({pc:this.pc,tick:this.modelTicks,address,value:U(value),field,op:'write',result:U(result),led:this.led});
    if(this.trace.length>32)this.trace.shift();
  }
}
