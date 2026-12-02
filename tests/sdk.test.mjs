import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {build} from './build-fixture.mjs';
import {demo} from '../site/demo.mjs';
import {SIO} from '../site/rp2350.mjs';

const root = new URL('../.reference-sdk/src/rp2350/hardware_regs/include/hardware/regs/',import.meta.url);
const [sio,addressmap] = await Promise.all(['sio.h','addressmap.h'].map(f=>readFile(new URL(f,root),'utf8')));
function macro(content,name) {
  const match=content.match(new RegExp('^#define\\s+'+name+'\\s+_u\\((0x[0-9a-f]+)\\)','mi'));
  assert.ok(match,'SDK missing '+name);
  return Number(match[1]);
}
const offset=name=>macro(sio,'SIO_'+name+'_OFFSET');
test('RP2350 SDK 2.3.1 SIO base, offsets and reset values match supported MMIO',async()=>{
  assert.equal(SIO,macro(addressmap,'SIO_BASE'));
  const m=await build(demo);
  assert.equal(m.memory(SIO+offset('CPUID'),4),0); // model core 0, not a reset value
  for(const field of ['GPIO_IN','GPIO_OUT','GPIO_OE']){
    assert.equal(m.memory(SIO+offset(field),4),macro(sio,'SIO_'+field+'_RESET'));
  }
  for(const field of ['GPIO_OUT','GPIO_OE']){
    const at=name=>SIO+offset(name);
    const write=(name,value)=>m.memory(at(name),4,true,value);
    const read=()=>m.memory(at(field),4);
    write(field,0x80000001);assert.equal(read(),0x80000001);
    write(field+'_SET',0x2);assert.equal(read(),0x80000003);
    write(field+'_CLR',0x80000000);assert.equal(read(),3);
    write(field+'_XOR',0x5);assert.equal(read(),6);
  }
});
