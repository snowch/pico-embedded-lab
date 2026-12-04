import {hardwareFor} from './hardware.mjs';
import {persistence} from './lessons/persistence.mjs';
import {early} from './lessons/early.mjs';
import {peripherals} from './lessons/peripherals.mjs';
import {advanced} from './lessons/advanced.mjs';
import {scopeLessons} from './lessons/scope.mjs';
import {communications} from './lessons/communications.mjs';
export const modules=[
  'Boot and startup','Source to silicon','Digital I/O','Time and events','Analogue inputs','Output control',
  'Wired interfaces','Memory and storage','DMA','PIO','Multicore','Embedded runtimes',
  'Performance','GNSS','Cellular and telemetry','Systems integration','Embedded AI'
];
export const lessons=[...early,...peripherals,...persistence,...advanced,...communications.flatMap(l=>l.id==='scope-buffer'?[l,...scopeLessons]:[l])].sort((a,b)=>a.module-b.module).map(l=>({...l,hardware:hardwareFor(l)}));
export function observe(machine){
  const d=machine.bus.devices,p=d.pwm[4];
  const scope=machine.scopeCapture?.();
  const oled=d.oled;
  const display=d.fixture.oledPresent||oled.writes?oled.snapshot():null;
  const capture=machine.inspectWords?.capture_meta?machine.readInspectedWords().capture_meta.values:null;
  const exception=machine.inspectWords?.exception_state?machine.readInspectedWords().exception_state.values:null;
  const clock=machine.inspectWords?.clock_state?machine.readInspectedWords().clock_state.values:null;
  const station=machine.inspectWords?.station_state?machine.readInspectedWords().station_state.values:null;
  return {...(exception?.[9]===1?{exceptionCount:exception[0],exceptionCause:exception[1],exceptionMepc:exception[2],exceptionEntryStatus:exception[3],exceptionTarget:exception[4],exceptionResumedPc:exception[5],exceptionBeforeMie:exception[6],exceptionAfterStatus:exception[7],exceptionResumes:exception[8],exceptionResumeDelta:(exception[5]-exception[2])>>>0}:{}),...(clock?.[9]===1?{clockControl:clock[0],clockDiv:clock[1],clockSelected:clock[2],clockBeforeTop:clock[3],clockHeld:clock[4],clockReleased:clock[5],clockResetTop:clock[6],clockRetained:clock[7],clockDisabled:clock[8]}:{}),framWrites:d.fram.writes,framReads:d.fram.reads,...(d.fixture.framPresent?{framSlot0:JSON.stringify([...d.fram.bytes.slice(0,5)]),framSlot1:JSON.stringify([...d.fram.bytes.slice(5,10)])}:{}),...(display?{displayWrites:display.writes,displayPixels:display.setBits,displayOn:display.on}:{displayWrites:0,displayPixels:0,displayOn:false}),...(capture?{captureCount:capture[0],captureEdges:capture[1],captureMismatch:capture[2],captureStatus:capture[3]}:{}),...(station?{stationRaw:station[0],stationUtc:station[1],stationReadback:station[2],stationPending:station[3],stationSends:station[4],stationStatus:station[5]}:{}),...(scope?{scopeInterval:scope.interval,scopeTriggered:scope.trigger!==null}:{}),result:machine.reg[10]>>>0,led:machine.led,out:machine.out>>>0,
    oe:machine.oe>>>0,timer:Number(machine.bus.ticks&0xffffffffn),
    adc:d.adc.result,pwmDuty:Math.floor(Math.min(p.cc>>>16,p.top+1)*1000/(p.top+1)),
    uartTx:String.fromCharCode(...d.uart.tx),i2cTransactions:d.i2c.transactions,i2cAbort:d.i2c.abort,
    spiTransactions:d.spi.transactions,dmaCount:machine.bus.advanced.dma.transferred,pioToggled:machine.bus.advanced.pio.transitions>0,dual:machine.dual,traps:machine.traps.length,modemCommands:d.modem.commands.length,registered:d.modem.registered,telemetryCount:d.modem.telemetry.length};
}
export function matches(observed,expected){return Object.entries(expected).every(([key,value])=>observed[key]===value);}
