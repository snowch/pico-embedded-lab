import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Ssd1306} from '../site/ssd1306.mjs';
import {I2C_RESET} from '../site/peripherals.mjs';
import {displayPath} from '../site/course/display-view.mjs';
import {lessons,observe,matches} from '../site/course/lessons.mjs';
import {buildCourse} from './c-fixture.mjs';
import {displayCases,expectedFrame} from './display-cases.mjs';
const transaction=(d,bytes)=>{for(const b of bytes)d.write(b);d.end();};
test('datasheet horizontal range increments columns then pages and wraps independently of display power',()=>{
  const d=new Ssd1306();
  transaction(d,[0,0x20,0,0x21,2,3,0x22,1,2]);
  transaction(d,[0x40,0x01,0x80,0x04,0x10,0xff]);
  assert.equal(d.ram[130],255);assert.equal(d.ram[131],128);assert.equal(d.ram[258],4);assert.equal(d.ram[259],16);
  assert.equal(d.snapshot().setBits,11);assert.equal(d.snapshot().writes,5);assert.equal(d.on,false);
  transaction(d,[0,0xaf]);assert.equal(d.on,true);
  transaction(d,[0,0xae]);assert.equal(d.on,false);assert.equal(d.snapshot().setBits,11);
  assert.equal(displayPath(d.ram).includes('M2 8h1v1h-1z'),true);
});
test('unsupported modes, continuation controls, invalid ranges and incomplete commands fault explicitly',()=>{
  for(const bytes of [[0x80,0xae],[0,0x20,1],[0,0x20,0,0x21,127,0],[0,0x20,0,0x22,0,8],[0,0xa7],[0,0x21],[0x40,0xff]]){
    assert.throws(()=>transaction(new Ssd1306(),bytes),/Unsupported SSD1306/);
  }
});
const l=lessons.find(l=>l.id==='i2c-display');
async function run(source,fixture){
  const {machine}=await buildCourse(source,'','',l.machine,l.id);
  machine.bus.devices.configure(fixture);machine.run(l.budget);
  assert.equal(machine.pc,machine.holdAddress);
  return machine;
}
for(const c of [{name:'starter',fixture:l.fixture,expected:l.expect,width:32},{name:'challenge',fixture:l.fixture,expected:l.challenge.expect,edit:[l.challenge.from,l.challenge.to],width:64},...displayCases])
test('actual compiled OLED '+c.name,async()=>{
  const m=await run(c.edit?l.source.replace(...c.edit):l.source,c.fixture),o=observe(m);
  assert.ok(matches(o,c.expected),JSON.stringify({expected:c.expected,actual:o}));
  assert.deepEqual(m.bus.devices.oled.ram,expectedFrame(c.width??0,c.byte??255));
});
test('I2C controller reset does not wipe the external display RAM; fresh fixture resets it',async()=>{
  const m=await run(l.source,l.fixture);m.bus.devices.reset(I2C_RESET);
  assert.deepEqual(m.bus.devices.oled.ram,expectedFrame(32));assert.equal(m.bus.devices.oled.on,true);
  m.bus.devices.configure(l.fixture);assert.deepEqual(m.bus.devices.oled.ram,expectedFrame(0));assert.equal(m.bus.devices.oled.on,false);
});
test('model bus faults on unsupported display command from compiled firmware',async()=>{
  const {machine}=await buildCourse(l.source.replace('0xa4,0xa6,0x2e','0xa4,0xa7,0x2e'),'','',l.machine,l.id);
  machine.bus.devices.configure(l.fixture);
  assert.throws(()=>machine.run(l.budget),/Unsupported SSD1306 command/);
});
