import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lessons} from '../site/course/lessons.mjs';
import {armLessons} from '../site/arm/lessons.mjs';
import {armHardware,assemblyHardware} from '../site/course/hardware.mjs';
test('every lab states the virtual and physical requirements and measurement boundary',()=>{
  const hs=[...lessons.map(l=>l.hardware),...armLessons.map(armHardware),...['baseline','led','input','timer'].map(assemblyHardware)];
  for(const h of hs){
    assert.match(h.board,/Pico 2 \(non-wireless/);
    assert.match(h.virtual,/No physical hardware required/);
    assert.match(h.evidence,/Not tested/);
    assert.ok(h.parts.length>=3&&h.additional&&h.note&&h.setup&&h.expected);
    assert.ok(['none','shared','replay','analog','serial','concurrency','scope'].includes(h.profile));
    for(const wire of h.wiring)assert.equal(wire.length,3);
  }
});
test('GPIO3 and ADC pin mappings verified against non-W Pico 2 pinout',()=>{
  const button=lessons.find(l=>l.id==='button-c');
  assert.ok(button.hardware.wiring.some(x=>x[0]==='GPIO3'&&x[1]==='5'));
  assert.ok(button.hardware.wiring.some(x=>x[0]==='3V3(OUT)'&&x[1]==='36'));
  assert.match(button.source,/init_pin\(3, 0\)/);
  const adc=lessons.find(l=>l.id==='scope-buffer');
  for(const [pin,n] of [[31,0],[32,1],[34,2]])assert.ok(adc.hardware.wiring.some(x=>x[0]==='ADC'+n+' / GPIO'+(26+n)&&x[1]===String(pin)));
});

import {wired} from './wiring-contract.mjs';
import {physicalSource} from '../site/course/build-physical.mjs';
test('all 80 profiles have exactly the independently enumerated wiring or explicitly none',()=>{
  const profiles=[...lessons.map(l=>[l.id,l.hardware]),...armLessons.map(l=>[l.id,armHardware(l)]),...['baseline','led','input','timer'].map(p=>['baseline:'+p,assemblyHardware(p)])];
  assert.equal(profiles.length,80);
  assert.equal(Object.keys(wired).length,22);
  assert.equal(new Set(profiles.map(([id])=>id)).size,80);
  for(const [id,h] of profiles){
    assert.notEqual(h.profile,'none',id);
    assert.deepEqual(h.wiring,wired[id]??[],id);
    assert.match(h.expected,/expected|physical/i,id);
    assert.match(h.evidence,/Not tested on connected physical hardware/i,id);
    if(!wired[id])assert.match(h.additional,/No additional components required/i,id);
    else assert.match(h.setup,/USB|BOOTSEL/i,id);
  }
});
test('physical source uses matching pins, functions and component protocols',()=>{
  const src=Object.fromEntries(lessons.filter(l=>wired[l.id]).map(l=>[l.id,physicalSource(l.id,l.source)]));
  assert.match(src['button-c'],/init_pin\(3, 0\)/);
  assert.match(src['pio-capture'],/0x40028000u\+4\+8\*15\)=5/);
  assert.match(src['pio-capture'],/0x40028000u\+4\+8\*3\)=6/);
  assert.match(src['pio-capture'],/0x40038000u\+4\+4\*3\)=0xd6/);
  assert.match(src['pio-capture'],/REG\(PIO\+0xdc\)=3u<<15/);
  assert.match(src['pio-input'],/pio_init\(25,3\)/);
  assert.match(src.counter,/i<4; \+\+i\) init_pin\(i, 1\)/);
  assert.match(src['traffic-state'],/i<3;i\+\+\) init_pin\(i,1\)/);
  for(const id of ['uart-terminal','station-sensor'])assert.match(src[id],/gpio_set_function\(0,2\);gpio_set_function\(1,2\)/,id);
  assert.match(src['fram-log'],/gpio_set_function\(4,3\);gpio_set_function\(5,3\)/);
  assert.match(src['fram-log'],/i2c_read_timeout_per_char_us\(&i2c0_inst,0x50,data,n,0,20000\)/);
  assert.match(src['i2c-display'],/gpio_set_function\(4,3\);gpio_set_function\(5,3\)/);
  assert.match(src['i2c-display'],/i2c_write_timeout_per_char_us\(&i2c0_inst,oled_address,data,n,0,20000\)/);
  for(const id of ['i2c-sensor','i2c-nack']){
    assert.match(src[id],/gpio_set_function\(4,3\);gpio_set_function\(5,3\)/,id);
    assert.match(src[id],/i2c_read_timeout_per_char_us\(&i2c0_inst,sensor_address,data,2/,id);
  }
  for(const id of ['spi-read','spi-log','station-storage','station-location']){
    assert.match(src[id],/#define CS \(1u<<5\)/,id);
    assert.match(src[id],/gpio_init\(5\)/,id);
    assert.match(src[id],/gpio_set_function\(4,1\);gpio_set_function\(6,1\);gpio_set_function\(7,1\)/,id);
  }
  for(const id of ['adc-one-shot','adc-scale','photo-threshold','scope-buffer','scope-poll','scope-dma','station-sensor','station-storage','station-location']){
    assert.match(src[id],/pin=26;pin<=28;pin\+\+/,id);
  }
  assert.match(src['adc-one-shot'],/sample\(0\)/);
  assert.match(src['scope-buffer'],/i<4;i\+\+\)samples\[i\]=sample\(i\)/);
  for(const id of ['scope-poll','scope-dma']){
    assert.match(src[id],/0x40028000u\+4\+8\*15\)=4/);
    assert.match(src[id],/REG\(ADC\)=1; \/\/ ADC0/);
  }
});

import {boardLessons} from '../site/board-lessons.mjs';
import {physicalRvAssembly} from '../site/firmware/assembly-profiles.mjs';
test('standalone input adapter preserves GPIO3 mux, pad and input-bit logic',()=>{
  const body=physicalRvAssembly('input',boardLessons.input.source);
  assert.match(body,/0x1c\(t2\).*GPIO3_CTRL/);
  assert.match(body,/0x10\(t2\).*GPIO3 pad/);
  assert.match(body,/andi\s+\w+,\s*\w+,\s*8/);
});
