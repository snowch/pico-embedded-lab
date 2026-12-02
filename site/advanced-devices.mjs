// Bounded DMA channel 0 and one PIO0 state machine. Both advance from
// executed CPU instructions, not browser wall time. Only named subsets work.
export const DMA=0x50000000,PIO0=0x50200000,DMA_RESET=4,PIO_RESET=0x800;
export const advancedResets=DMA_RESET|PIO_RESET;
const RAM=0x20000000,END=RAM+520*1024;
const U=v=>v>>>0;
const range=(a,n)=>a>=RAM&&a+n<=END&&a%n===0;
export class AdvancedDevices{
  constructor(bus){this.bus=bus;this.reset(0xffffffff);}
  reset(mask){
    if(mask&DMA_RESET)this.dma={read:0,write:0,count:0,ctrl:0,busy:false,transferred:0};
    if(mask&PIO_RESET)this.pio={enabled:false,mem:new Uint16Array(32),loaded:new Uint8Array(32),
      pc:0,exec:0x1f000,shift:0xc0000,pins:0x14000000,div:0x10000,
      tx:[],rx:[],osr:0,isr:0,x:0,y:0,out:0,oe:0,delay:0,steps:0,history:[],transitions:0};
  }
  pin(pin){const p=this.pio,mask=1<<pin;return {output:!!(p.oe&mask),high:!!(p.out&mask)};}
  tick(){
    const d=this.dma;
    if(d.busy&&(((d.ctrl>>>17)&63)===63||this.bus.devices.adcDreq())){
      const n=1<<((d.ctrl>>>2)&3);
      const v=this.bus.access(d.read,n);
      this.bus.access(d.write,n,true,v);
      if(d.ctrl&0x10)d.read=U(d.read+n);
      if(d.ctrl&0x40)d.write=U(d.write+n);
      d.transferred++;d.count--;if(!d.count)d.busy=false;
    }
    const p=this.pio;
    if(p.enabled){
      if(p.delay)p.delay--;
      else{
        if(!p.loaded[p.pc])throw Error('PIO fetch from unloaded instruction slot '+p.pc);
        const word=p.mem[p.pc],op=word>>>13,arg=(word>>>5)&7,val=word&31;
        let advance=true,jump=null;
        if(op===0){
          if(arg===0)jump=val;
          else if(arg===2){const x=p.x;p.x=U(x-1);if(x)jump=val;}
          else if(arg===1){if(!p.x)jump=val;}
          else throw Error('Unsupported PIO JMP condition');
        }else if(op===7){
          if(arg===1)p.x=val;
          else if(arg===2)p.y=val;
          else if(arg===0||arg===4){
            const base=(p.pins>>>5)&31,count=(p.pins>>>26)&7;
            if(count<1||count>5||base+count>32)throw Error('PIO SET pin range unsupported');
            const mask=U(((1<<count)-1)<<base),field=arg===0?'out':'oe';
            p[field]=U((p[field]&~mask)|((val<<base)&mask));
          }else throw Error('Unsupported PIO SET target');
        }else if(op===4){
          // Only unconditional blocking PULL/PUSH. Stall when FIFO cannot proceed.
          if((word&0x60)!==0x20||(word&0x1f)!==0)throw Error('Unsupported PIO PUSH/PULL flags');
          if(word&0x80){
            if(!p.tx.length)advance=false;
            else p.osr=p.tx.shift();
          }else if(p.rx.length>=4)advance=false;
          else{p.rx.push(p.isr);p.isr=0;}
        }else if(op===3&&arg===0){
          const count=val||32,base=p.pins&31,configured=(p.pins>>>20)&63;
          if(!configured||count>configured||base+count>32)throw Error('PIO OUT pin range unsupported');
          const mask=count===32?0xffffffff:U((1<<count)-1);
          const bits=(p.shift&0x80000)?p.osr&mask:p.osr>>>(32-count);
          p.osr=count===32?0:U(p.shift&0x80000?p.osr>>>count:p.osr<<count);
          p.out=U((p.out&~(mask<<base))|((bits&mask)<<base));
        }else if(op===2&&arg===0){
          const count=val||32,base=(p.pins>>>15)&31;
          if(base+count>32)throw Error('PIO IN pin range unsupported');
          let bits=0;for(let j=0;j<count;j++)if(this.bus.pin(base+j).input)bits|=1<<j;
          p.isr=count===32?U(bits):U(p.shift&0x40000?(p.isr>>>count)|(bits<<(32-count)):(p.isr<<count)|bits);
        }else throw Error('Unsupported PIO instruction 0x'+word.toString(16));
        if(advance){
          const top=(p.exec>>>12)&31,bottom=(p.exec>>>7)&31;
          p.pc=jump!==null?jump:p.pc===top?bottom:(p.pc+1)&31;
          p.steps++;p.delay=(word>>>8)&31;
        }
      }
      const high=+!!(p.out&(1<<25));
      p.history.push(high);if(p.history.length>64)p.history.shift();
      if(p.lastHigh!==undefined&&p.lastHigh!==high)p.transitions++;
      p.lastHigh=high;
    }
  }
  access(base,off,op,write,value){
    if(base!==DMA&&base!==PIO0)return undefined;
    if(op)throw Error('Unsupported DMA/PIO address alias');
    const name=base===DMA?'DMA':'PIO0',mask=base===DMA?DMA_RESET:PIO_RESET;
    if(!this.bus.available(mask))throw Error(name+' held in reset');
    const v=U(value);
    const record=(field,result)=>{this.bus.record(U(base+off),v,field,U(result));return true;};
    if(base===DMA){
      const d=this.dma;
      if(this.bus.scopeEnabled&&off===0x464&&write&&v===1){d.busy=false;d.count=0;return record('dma_abort',1);}
      const field={0:'read',4:'write',8:'count',12:'ctrl'}[off];
      if(!field)throw Error('Unimplemented DMA channel register');
      if(!write)return field==='ctrl'?U(d.ctrl|(d.busy?0x4000000:0)):d[field];
      if(d.busy)throw Error('DMA channel busy');
      if(field==='count'&&v>4096)throw Error('DMA count or mode unsupported');
      if(field==='ctrl'){
        const req=(v>>>17)&63,paced=this.bus.scopeEnabled&&req===48;
        if((v&~0x007e005d)||((v>>>2)&3)===3||(!paced&&req!==63))throw Error('Only unpaced non-chained normal DMA or scope ADC DREQ supported');
        if(paced&&(d.read!==0x400a000c||(v&0x5c)!==0x48))throw Error('Scope DMA requires fixed ADC FIFO source, incrementing word destination');
        const n=1<<((v>>>2)&3),sourceEnd=d.read+(v&16?(Math.max(d.count,1)-1)*n:0),destEnd=d.write+(v&64?(Math.max(d.count,1)-1)*n:0);
        if((v&1)&&d.count&&((!paced&&(!range(d.read,n)||!range(sourceEnd,n)))||!range(d.write,n)||!range(destEnd,n)))throw Error('DMA requires aligned SRAM ranges');
        d.busy=!!(v&1)&&d.count>0;
      }
      d[field]=v;return record('dma_'+field,v);
    }
    const p=this.pio;
    if(off===0){
      if(!write)return +p.enabled;
      if(v&~1)throw Error('Only PIO0 SM0 enable supported');
      p.enabled=!!(v&1);return record('pio_enable',+p.enabled);
    }
    if(off===4&&!write)return U(0x0e000e00|(p.tx.length===0?0x1000000:0)|(p.tx.length===4?0x10000:0)|(p.rx.length===0?0x100:0)|(p.rx.length===4?1:0));
    if(off===0xc&&!write)return (p.rx.length<<4)|p.tx.length;
    if(off===0x10&&write){
      if(p.tx.length>=4)throw Error('PIO TX FIFO full');
      p.tx.push(v);return record('pio_tx',v);
    }
    if(off===0x20&&!write){if(!p.rx.length)throw Error('PIO RX FIFO empty');return p.rx.shift();}
    if(off>=0x48&&off<0xc8){
      if(!write)throw Error('PIO instruction memory is write-only');
      if(p.enabled)throw Error('Disable PIO before modifying instruction memory');
      if(v>65535)throw Error('PIO instruction must be 16 bits');
      const i=(off-0x48)>>>2;p.mem[i]=v;p.loaded[i]=1;return record('pio_instruction',v);
    }
    if(off===0xd4&&!write)return p.pc;
    const f={0xc8:'div',0xcc:'exec',0xd0:'shift',0xdc:'pins'}[off];
    if(f){
      if(!write)return p[f];if(p.enabled)throw Error('Disable PIO before configuring');
      if(f==='div'&&v!==0x10000)throw Error('Only unit modeled PIO divisor supported');
      if(f==='exec'&&(v&~0x1ff80))throw Error('Only PIO wrap fields supported');
      if(f==='shift'&&(v&~0xc0000))throw Error('Only manual shift direction supported');
      if(f==='pins'&&(v&0xe0000000))throw Error('PIO side-set unsupported');
      p[f]=v;return record('pio_'+f,v);
    }
    throw Error('Unimplemented PIO register 0x'+off.toString(16));
  }
}
