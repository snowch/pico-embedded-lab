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
