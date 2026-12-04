import {Fram} from './fram.mjs';
import {Ssd1306} from './ssd1306.mjs';
// Qualified functional register subsets. Deliberate timing/electrical omissions:
// one modeled tick per retired CPU instruction, ideal digital links, synthetic
// external devices; no actual ADC voltage, UART bit timing, I2C/SPI waveforms.
export const ADC=0x400a0000,PWM=0x400a8000,UART0=0x40070000,I2C0=0x40090000,SPI0=0x40080000;
export const ADC_RESET=1,PWM_RESET=0x10000,UART_RESET=0x4000000,I2C_RESET=0x10,SPI_RESET=0x40000;
export const deviceResets=ADC_RESET|PWM_RESET|UART_RESET|I2C_RESET|SPI_RESET;
const U=n=>n>>>0;
const update=(old,value,op)=>U(op===1?old^value:op===2?old|value:op===3?old&~value:value);
const reg=(old,v,op,mask)=>update(old,v,op)&mask;
const range=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
function invalid(name,offset){throw Error('Unimplemented '+name+' access 0x'+offset.toString(16));}
export class Peripherals{
  constructor(bus){
    this.bus=bus;this.fixture={scopeWave:'square',adc:[2048,3000,1024,0,876],uart:'',uartChunks:[],i2cPresent:true,oledPresent:false,framPresent:false,framImage:[],captureLoopback:false,modem:null,i2c:[0x19,0x80,0x42,0],spi:[0x12,0x34,0x56,0x78]};
    this.oled=new Ssd1306();this.fram=new Fram();
    this.reset(0xffffffff);
  }
  configure(fixture={}){
    const f={...this.fixture,...fixture};
    if(!['square','triangle','dc'].includes(f.scopeWave))throw Error('Invalid scope waveform');
    if(!Array.isArray(f.adc)||f.adc.length!==5||!f.adc.every(v=>range(v,4095)))throw Error('Invalid ADC fixture');
    if(typeof f.uart!=='string'||f.uart.length>1024||[...f.uart].some(c=>c.charCodeAt(0)>255))throw Error('Invalid UART fixture');
    if(!Array.isArray(f.uartChunks)||f.uartChunks.length>32||!f.uartChunks.every((x,i)=>x&&range(x.after,100000)&&(!i||x.after>=f.uartChunks[i-1].after)&&typeof x.data==='string'&&[...x.data].every(c=>c.charCodeAt(0)<=255))||f.uartChunks.reduce((n,x)=>n+x.data.length,0)+f.uart.length>1024)throw Error('Invalid UART chunks');
    for(const name of ['i2c','spi'])if(!Array.isArray(f[name])||f[name].length>256||!f[name].every(v=>range(v,255)))throw Error('Invalid device fixture');
    if(f.modem&&(!Array.isArray(f.modem.registration)||!f.modem.registration.length||!f.modem.registration.every(x=>[0,1,2,3,5].includes(x))))throw Error('Invalid virtual modem registration fixture');
    if(typeof f.framPresent!=='boolean'||!Array.isArray(f.framImage)||f.framImage.length>32768||!f.framImage.every(v=>range(v,255)))throw Error('Invalid FRAM fixture');
    if(typeof f.oledPresent!=='boolean')throw Error('Invalid OLED fixture');
    if(typeof f.captureLoopback!=='boolean')throw Error('Invalid digital capture loopback fixture');
    this.oled=new Ssd1306();this.fram=new Fram(f.framImage);
    this.fixture={...f,framImage:[...f.framImage],adc:[...f.adc],uartChunks:f.uartChunks.map(x=>({...x})),i2c:[...f.i2c],spi:[...f.spi],modem:f.modem?{...f.modem,registration:[...f.modem.registration]}:null};
    this.resetModem();
    this.uart.rx=Array.from(f.uart,c=>c.charCodeAt(0));this.uart.elapsed=0;this.uart.chunk=0;this.spi.mem=new Uint8Array(256);this.spi.mem.set(f.spi);
  }
  reset(mask){
    if(mask&ADC_RESET)this.adc={cs:0,result:0,pending:0,fcs:0,div:0,fifo:[],over:false,under:false};
    if(mask&PWM_RESET){this.pwm=Array.from({length:12},()=>({csr:0,div:16,ctr:0,cc:0,top:65535,phase:0,wraps:0,history:[],samples:0,high:0}));}
    if(mask&UART_RESET){this.uart={ibrd:0,fbrd:0,lcr:0,cr:0x300,rx:Array.from(this.fixture.uart,c=>c.charCodeAt(0)),tx:[],elapsed:0,chunk:0};this.resetModem();}
    if(mask&I2C_RESET){this.i2c={con:0x65,tar:0x55,enable:0,rx:[],ptr:0,first:true,stop:false,abort:false,transactions:0};this.oled.cancel();this.fram.cancel();}
    if(mask&SPI_RESET){this.spi={cr0:0,cr1:0,cpsr:0,rx:[],state:0,cmd:0,addr:0,mem:new Uint8Array(256),transactions:0};this.spi.mem.set(this.fixture.spi);}
  }
  resetModem(){
    this.modem={buffer:'',commands:[],registered:false,authenticated:false,registrationIndex:0,attentionCount:0,sendCount:0,telemetry:[]};
  }
  receiveModemByte(byte){
    const f=this.fixture.modem,m=this.modem;if(!f)return;
    if(byte===10)return;
    if(byte!==13){if(m.buffer.length>=96)throw Error('Virtual modem command exceeds bound');m.buffer+=String.fromCharCode(byte);return;}
    const command=m.buffer;m.buffer='';
    if(m.commands.length>=64)throw Error('Virtual modem command budget exceeded');
    m.commands.push(command);
    let response='ERROR\r\n';
    if(command==='AT'){
      m.attentionCount++;if(m.attentionCount<=(f.dropAttention??0))return;
      response='OK\r\n';
    }else if(command==='AT+CREG?'){
      const index=Math.min(m.registrationIndex++,f.registration.length-1),state=f.registration[index];
      m.registered=state===1||state===5;
      response='+CREG: 0,'+state+'\r\nOK\r\n';
    }else if(command==='AT+AUTH=LAB'&&m.registered){m.authenticated=true;response='OK\r\n';}
    else if(command.startsWith('AT+AUTH=')){m.authenticated=false;}
    else if(command.startsWith('AT+SEND=')){
      m.sendCount++;
      if(m.sendCount<=(f.dropSend??0)){m.registered=false;m.authenticated=false;}
      const payload=command.slice(8);
      // A local teaching protocol, not a vendor or real network interface.
      if(m.registered&&m.authenticated&&/^[0-9]{1,8}$/.test(payload)){
        m.telemetry.push(Number(payload));response='+ACK:'+payload+'\r\nOK\r\n';
      }
    }
    if(this.uart.rx.length+response.length>1024)throw Error('Virtual UART receive capacity reached');
    this.uart.rx.push(...Array.from(response,c=>c.charCodeAt(0)));
  }
  tick(){
    const u=this.uart,chunks=this.fixture.uartChunks;
    if((u.cr&0x201)===0x201){
      u.elapsed++;
      while(u.chunk<chunks.length&&chunks[u.chunk].after<=u.elapsed){
        const data=chunks[u.chunk++].data;
        if(u.rx.length+data.length>1024)throw Error('Virtual UART receive capacity reached');
        u.rx.push(...Array.from(data,c=>c.charCodeAt(0)));
      }
    }
    const a=this.adc;
    if(a.pending&&!--a.pending){
      const channel=(a.cs>>>12)&15;
      a.result=this.bus.scopeEnabled&&channel===0?this.scopeValue():this.fixture.adc[channel]??0;
      if(this.bus.scopeEnabled&&(a.fcs&1)){
        if(a.fifo.length===8)a.over=true;else a.fifo.push(a.result);
      }
      a.cs|=0x100;
      if(this.bus.scopeEnabled&&(a.cs&8)){
        // Functional model: integral DIV values, 48 nominal ADC clocks per
        // model tick. Not a claim of actual ADC or CPU cycle timing.
        a.pending=Math.max(2,Math.ceil(((a.div>>>8)+1)/48));a.cs&=~0x100;
      }
    }
    for(const p of this.pwm){
      if(!(p.csr&1))continue;
      p.phase+=16;
      if(p.phase>=p.div){p.phase-=p.div;if(p.ctr>=p.top){p.ctr=0;p.wraps++;}else p.ctr++;}
      const high=p.ctr<(p.cc>>>16); // channel B observation
      p.samples++;if(high)p.high++;
      p.history.push(+high);if(p.history.length>64)p.history.shift();
    }
    // End SPI transfer when the ideal chip-select pin is released.
    if(this.spi.state&&this.bus.pin(5).high){this.spi.state=0;this.spi.transactions++;}
  }
  scopeValue(){
    const t=this.bus.modelTicks%4000;
    switch(this.fixture.scopeWave){
      case 'square':return t<2000?500:3500;
      case 'triangle':return 500+Math.floor(3000*(t<2000?t:4000-t)/2000);
      default:return 1800;
    }
  }
  adcDreq(){const a=this.adc;return this.bus.scopeEnabled&&this.bus.available(ADC_RESET)&&
    (a.fcs&9)===9&&a.fifo.length>=((a.fcs>>>24)&15);}
  pwmPin(pin){
    const slice=(pin>>>1)&7,p=this.pwm[slice],level=(pin&1)?p.cc>>>16:p.cc&65535;
    return {output:!!(p.csr&1),high:!!(p.csr&1)&&p.ctr<level};
  }
  readWrite(base,off,op,write,value){
    const names=new Map([[ADC,['ADC',ADC_RESET]],[PWM,['PWM',PWM_RESET]],[UART0,['UART0',UART_RESET]],[I2C0,['I2C0',I2C_RESET]],[SPI0,['SPI0',SPI_RESET]]]);
    const info=names.get(base);if(!info)return undefined;
    const [name,mask]=info;
    if(!this.bus.available(mask))throw Error(name+' held in reset');
    if(op&&!write)throw Error('Unsupported alias read');
    const v=U(value);
    const record=(field,result)=>{this.bus.record(U(base+off+(op<<12)),v,field,U(result));return true;};
    if(base===ADC){
      const a=this.adc;
      if(off===4&&!write)return a.result;
      if(this.bus.scopeEnabled){
        if(off===8){
          if(!write)return a.fcs|(a.fifo.length<<16)|(a.fifo.length===8?0x200:0)|(!a.fifo.length?0x100:0)|(a.over?0x800:0)|(a.under?0x400:0);
          if(op||(v&~0x01000c09)||((v&9)!==0&&(v&0x01000000)===0))throw Error('Unsupported ADC FIFO configuration');
          if(v&0x800)a.over=false;if(v&0x400)a.under=false;
          a.fcs=v&0x01000009;return record('adc_fcs',a.fcs);
        }
        if(off===0xc&&!write){if(!a.fifo.length){a.under=true;return 0;}return a.fifo.shift();}
        if(off===0x10){
          if(!write)return a.div;
          if(op||v&~0xffff00)throw Error('Only integral ADC divider supported');
          a.div=v;return record('adc_div',a.div);
        }
      }
      if(off===0){
        if(!write)return a.cs;
        const next=update(a.cs,v,op);
        if(next&~(this.bus.scopeEnabled?0xf10f:0xf107))throw Error('Unsupported ADC mode (single conversion only outside scope profile)');
        if((next&8)&&((next&4)||((next>>>12)&15)!==0||!a.div))throw Error('Only divided continuous ADC0 scope capture supported');
        const channel=(next>>>12)&15;
        if(channel>4)throw Error('Unsupported ADC channel');
        if(channel===4&&(next&4)&&!(next&2))throw Error('Temperature channel requires TS_EN');
        const wasContinuous=!!(a.cs&8);a.cs=next&(this.bus.scopeEnabled?0xf00b:0xf003);
        if(!(a.cs&1)||(wasContinuous&&!(a.cs&8)))a.pending=0;
        else if(next&12){a.pending=4;a.cs&=~0x100;}
        else if(!a.pending)a.cs|=0x100;
        return record('adc_cs',a.cs);
      }
      invalid(name,off);
    }
    if(base===PWM){
      const slice=Math.floor(off/20),r=off%20,p=this.pwm[slice];
      if(!p||r%4)invalid(name,off);
      const field=['csr','div','ctr','cc','top'][r/4];
      if(!write)return p[field];
      if(field==='csr'&&(update(p.csr,v,op)&~1))throw Error('Only edge-aligned free-running PWM supported');
      const max=[1,0xfff,0xffff,0xffffffff,0xffff][r/4];
      const next=U(reg(p[field],v,op,max));
      if(field==='div'&&next<16)throw Error('PWM divisor below one unsupported');
      p[field]=next;return record('pwm'+slice+'_'+field,next);
    }
    if(base===UART0){
      const p=this.uart;
      if(off===0x18&&!write)return 0x80|(p.rx.length?0:0x10);
      if(off===0){
        if(op)invalid(name,off);
        if(!write){
          if((p.cr&0x201)!==0x201)throw Error('UART0 receiver disabled');
          if(!this.bus.linkPin(1,2,true))throw Error('UART0 RX pin not configured');
          if(!p.rx.length)throw Error('UART RX empty');
          return p.rx.shift();
        }
        if((p.cr&0x101)!==0x101||p.lcr!==0x60||!p.ibrd)throw Error('UART0 requires enabled 8-bit configured transmitter');
        if(!this.bus.linkPin(0,2,false))throw Error('UART0 TX pin not configured');
        if(p.tx.length>=1024)throw Error('UART trace capacity reached');
        p.tx.push(v&255);this.receiveModemByte(v&255);return record('uart_tx',v&255);
      }
      const fields={0x24:['ibrd',0xffff],0x28:['fbrd',0x3f],0x2c:['lcr',0xff],0x30:['cr',0xff87]};
      if(fields[off]){const [field,mask]=fields[off];if(!write)return p[field];p[field]=reg(p[field],v,op,mask);return record('uart_'+field,p[field]);}
      invalid(name,off);
    }
    if(base===I2C0){
      const p=this.i2c;
      if(off===0x70&&!write)return 6|(p.rx.length?8:0);
      if(off===0x78&&!write)return p.rx.length;
      if(off===0x74&&!write)return 0;
      if(off===0x34&&!write)return 0x10|(p.stop?0x200:0)|(p.abort?0x40:0);
      if(off===0x80&&!write)return p.abort?1:0;
      if(off===0x60&&!write){const r=+p.stop;p.stop=false;return r;}
      if(off===0x54&&!write){const r=+p.abort;p.abort=false;return r;}
      if(off===0||off===4||off===0x6c){
        const field=off===0?'con':off===4?'tar':'enable',mask=off===0?0x7ff:off===4?0x7f:1;
        if(!write)return p[field];
        if(p.enable&&field!=='enable')throw Error('Disable I2C before configuring');
        p[field]=reg(p[field],v,op,mask);if(!p.enable){p.rx=[];p.first=true;this.oled.cancel();this.fram.cancel();}
        return record('i2c_'+field,p[field]);
      }
      if(off===0x10){
        if(op)invalid(name,off);
        if(!p.enable)throw Error('I2C disabled');
        if(!this.bus.linkPin(4,3,true)||!this.bus.linkPin(5,3,true))throw Error('I2C0 SDA/SCL pins not configured');
        if(!write){if(!p.rx.length)throw Error('I2C RX empty');return p.rx.shift();}
        if(v&~0x7ff)throw Error('Unsupported I2C DATA_CMD bits');
        if(p.tar===0x50&&this.fixture.framPresent){
          if((v&0x100)&&p.rx.length>=16)throw Error('I2C RX FIFO full');
          const value=this.fram.command(v);
          if(value!==undefined)p.rx.push(value);
          if(v&0x200){p.stop=true;p.transactions++;p.first=true;}
          return record('i2c_command',v&0x7ff);
        }
        if(p.tar===0x3d&&this.fixture.oledPresent){
          if(v&0x100){p.abort=true;p.stop=true;this.oled.cancel();p.first=true;return record('i2c_nack',1);}
          if(v&0x400)throw Error('Unsupported SSD1306 repeated START');
          this.oled.write(v&255);p.first=false;
          if(v&0x200){this.oled.end();p.stop=true;p.transactions++;p.first=true;}
          return record('i2c_command',v&0x7ff);
        }
        if(p.tar!==0x48||!this.fixture.i2cPresent){p.abort=true;p.stop=true;return record('i2c_nack',1);}
        if(v&0x100){
          if(p.rx.length>=16)throw Error('I2C RX FIFO full');
          p.rx.push(this.fixture.i2c[p.ptr++&255]??0);
        }else if(p.first){p.ptr=v&255;p.first=false;}else throw Error('Read-only virtual sensor');
        if(v&0x200){p.stop=true;p.transactions++;p.first=true;}
        return record('i2c_command',v&0x7ff);
      }
      invalid(name,off);
    }
    if(base===SPI0){
      const p=this.spi;
      if(off===0xc&&!write)return 3|(p.rx.length?4:0)|(p.rx.length>=8?8:0);
      if(off===0||off===4||off===0x10){
        const f=off===0?'cr0':off===4?'cr1':'cpsr',mask=off===0?0xffff:off===4?0xf:0xff;
        if(!write)return p[f];p[f]=reg(p[f],v,op,mask);return record('spi_'+f,p[f]);
      }
      if(off===8){
        if(op)invalid(name,off);
        if(!write){if(!p.rx.length)throw Error('SPI RX empty');return p.rx.shift();}
        if(p.cr0!==7||p.cr1!==2||p.cpsr<2||p.cpsr%2)throw Error('SPI requires configured 8-bit mode 0 master');
        if(!this.bus.linkPin(4,1,true)||!this.bus.linkPin(6,1,false)||!this.bus.linkPin(7,1,false)||!this.bus.pin(5).output||this.bus.pin(5).high)
          throw Error('SPI0 pins / active-low chip select not configured');
        if(p.rx.length>=8)throw Error('SPI RX FIFO full');
        const byte=v&255;let response=0xff;
        if(p.state===0){if(byte!==3&&byte!==2)throw Error('Virtual SPI memory supports READ 0x03/WRITE 0x02 only');p.cmd=byte;p.state=1;}
        else if(p.state===1){p.addr=byte;p.state=2;}
        else if(p.cmd===3)response=p.mem[p.addr++&255];
        else p.mem[p.addr++&255]=byte;
        p.rx.push(response);return record('spi_tx',byte);
      }
      invalid(name,off);
    }
    invalid(name,off);
  }
}
