import {BoardMachine} from '../board-machine.mjs';
import {observe} from './lessons.mjs';
let machine;
export function snapshot(m){
  const d=m.bus.devices,p=m.bus.advanced.pio;
  return {entry:m.entry,entrySp:m.entrySp,first:m.first,last:m.last,minSp:m.minSp,entryWords:m.entryWords,returned:m.holdAddress!==null&&m.pc===m.holdAddress,words:m.readInspectedWords(),pins:Object.fromEntries([3,25].map(pin=>[pin,m.bus.pin(pin)])),traps:m.traps.map(t=>({...t})),scopeCapture:m.scopeCapture?.(),display:d.fixture.oledPresent?d.oled.snapshot():null,observed:observe(m),steps:m.steps,core1Steps:m.core1Steps,pc:m.pc,
    reg:Array.from(m.reg),reg1:m.reg1?Array.from(m.reg1):null,cpu1:m.cpu1?{PC:m.cpu1.PC}:null,
    trace:m.trace.map(t=>({...t})),bus:{ticks:m.bus.ticks,
      devices:{uart:{rxRemaining:d.uart.rx.length},i2c:{tar:d.i2c.tar},modem:{commands:[...d.modem.commands],telemetry:[...d.modem.telemetry]},pwm:Array.from({length:5},(_,i)=>({top:d.pwm[i].top,cc:d.pwm[i].cc,history:i===4?[...d.pwm[4].history]:[]}))},
      advanced:{dma:{count:m.bus.advanced.dma.count,busy:m.bus.advanced.dma.busy},pio:{steps:p.steps,transitions:p.transitions,tx:[...p.tx],rx:[...p.rx],history:[...p.history]}}}};
}
if(typeof self!=='undefined')self.onmessage=({data})=>{
  try{
    if(data.type==='init'){
      machine=new BoardMachine(data.elf,data.options);
      machine.setInput(3,data.input);
      machine.bus.devices.configure({...data.fixture,...(data.scopeWave?{scopeWave:data.scopeWave}:{})});
      if(data.adc!==null)machine.bus.devices.fixture.adc[0]=data.adc;
      if(data.count)machine.run(data.count);
    }else if(!machine)throw Error('No model loaded');
    else if(data.type==='run')machine.run(data.count);
    else if(data.type==='input')machine.setInput(3,data.level);
    else if(data.type==='adc')machine.bus.devices.fixture.adc[0]=data.value;
    else throw Error('Unknown run request');
    postMessage({type:data.type,snapshot:snapshot(machine)});
  }catch(e){postMessage({error:String(e.message||e),snapshot:machine?snapshot(machine):null});}
};
