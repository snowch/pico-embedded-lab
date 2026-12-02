import {early} from './lessons/early.mjs';
export const modules=[
  'Source to silicon','Digital I/O','Time and events','Analogue inputs','Output control',
  'Wired interfaces','Memory and storage','DMA','PIO','Multicore','Embedded runtimes',
  'Performance','GNSS','Cellular and telemetry','Systems integration','Embedded AI'
];
export const lessons=[...early];
export function observe(machine){
  return {result:machine.reg[10]>>>0,led:machine.led,out:machine.out>>>0,
    oe:machine.oe>>>0,timer:Number(machine.bus.ticks&0xffffffffn)};
}
export function matches(observed,expected){return Object.entries(expected).every(([key,value])=>observed[key]===value);}
