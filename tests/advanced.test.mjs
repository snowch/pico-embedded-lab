import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {build} from './build-fixture.mjs';
import {BoardMachine} from '../site/board-machine.mjs';
import {RESETS,RAM} from '../site/board-bus.mjs';
import {DMA,DMA_RESET,PIO0,PIO_RESET} from '../site/advanced-devices.mjs';
import {buildCourse,compileC} from './c-fixture.mjs';
import {advanced} from '../site/course/lessons/advanced.mjs';
const root=new URL('../.reference-sdk/src/rp2350/hardware_regs/include/hardware/regs/',import.meta.url);
const hdr=n=>readFile(new URL(n+'.h',root),'utf8');
const [map,reset,dma,pio,sio]=await Promise.all(['addressmap','resets','dma','pio','sio'].map(hdr));
const macro=(s,name)=>{const m=s.match(new RegExp('^#define\\s+'+name+'\\s+_u\\((0x[0-9a-f]+)\\)','mi'));assert.ok(m,name);return Number(m[1]);};
async function fresh(){return build('.text\n.globl main\nmain: j main',BoardMachine);}
test('DMA and PIO SDK reference addresses and reset values',async()=>{
  const m=await fresh();
  assert.equal(DMA,macro(map,'DMA_BASE'));assert.equal(PIO0,macro(map,'PIO0_BASE'));
  assert.equal(DMA_RESET,macro(reset,'RESETS_RESET_DMA_BITS'));assert.equal(PIO_RESET,macro(reset,'RESETS_RESET_PIO0_BITS'));
  m.memory(RESETS+0x3000,4,true,DMA_RESET|PIO_RESET);
  for(const [base,header,name] of [[DMA,dma,'DMA_CH0_CTRL_TRIG'],[PIO0,pio,'PIO_FSTAT'],[PIO0,pio,'PIO_SM0_CLKDIV'],[PIO0,pio,'PIO_SM0_EXECCTRL'],[PIO0,pio,'PIO_SM0_SHIFTCTRL'],[PIO0,pio,'PIO_SM0_PINCTRL']])
    assert.equal(m.memory(base+macro(header,name+'_OFFSET'),4),macro(header,name+'_RESET'));
});
test('DMA busy/count, data transfer and validation at SRAM boundaries',async()=>{
  const m=await fresh();m.memory(RESETS+0x3000,4,true,DMA_RESET);
  m.memory(RAM+0x100,4,true,0x1234);m.memory(RAM+0x104,4,true,0xabcd);
  m.memory(DMA,4,true,RAM+0x100);m.memory(DMA+4,4,true,RAM+0x200);m.memory(DMA+8,4,true,2);m.memory(DMA+12,4,true,0x7e0059);
  assert.ok(m.memory(DMA+12,4)&0x4000000);m.step();
  assert.equal(m.memory(DMA+8,4),1);assert.equal(m.memory(RAM+0x200,4),0x1234);
  m.step();assert.equal(m.memory(DMA+12,4)&0x4000000,0);assert.equal(m.memory(RAM+0x204,4),0xabcd);
  m.memory(DMA,4,true,0xd0000000);m.memory(DMA+8,4,true,1);
  assert.throws(()=>m.memory(DMA+12,4,true,0x7e0059),/aligned SRAM/);
});
test('real pioasm emits words, rejects malformed source and unsupported encoding',async()=>{
  const l=advanced.find(x=>x.id==='pio-wave');
  const b=await buildCourse(l.source,l.assembly,l.pio);
  assert.match(b.pio.header,/0xe381|0xe081/); // set pindirs, 1
  assert.match(b.pio.header,/0xe301/);assert.match(b.pio.header,/0xe300/);
  b.machine.run(2000);assert.ok(b.machine.bus.advanced.pio.transitions>0);
  await assert.rejects(()=>compileC(l.source,l.assembly,'.program broken\nnonsense'),/./);
  const m=await fresh();m.memory(RESETS+0x3000,4,true,PIO_RESET);
  m.memory(PIO0+0x48,4,true,0x2020);m.memory(PIO0,4,true,1);
  assert.throws(()=>m.step(),/Unsupported PIO instruction/);
});
test('dual-hart real execution and isolated machine-timer trap',async()=>{
  for(const id of ['multicore-atomic','machine-timer-irq']){
    const l=advanced.find(x=>x.id===id);
    const b=await buildCourse(l.source,l.assembly,l.pio,l.machine);
    b.machine.run(2000);assert.equal(b.machine.reg[10],l.expect.result);
    if(l.machine.dual)assert.equal(b.machine.core1Steps,2000);
    else{
      assert.equal(b.machine.traps.length,1);assert.equal(b.machine.traps[0].cause,0x80000007);
      assert.equal(b.machine.memory(0xd0000000+macro(sio,'SIO_MTIME_CTRL_OFFSET'),4),macro(sio,'SIO_MTIME_CTRL_RESET'));
    }
  }
});
