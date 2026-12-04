import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gpioEventNotes} from '../site/course/gpio-event-notes.mjs';
import {lessons} from '../site/course/lessons.mjs';
import {referenceFor} from '../site/course/reference-design.mjs';
test('all eight Module 2/3 guides pair original starter code with named predictions before running',()=>{
  assert.deepEqual(Object.keys(gpioEventNotes),['pad-isolation','button-c','counter','traffic-state','timer-c','debounce-fixture','machine-timer-irq','machine-ecall']);
  for(const [id,guide] of Object.entries(gpioEventNotes)){
    const l=lessons.find(x=>x.id===id),design=referenceFor(id);
    assert.ok([2,3].includes(l.module),id);
    assert.ok(design.beginner,id);
    assert.ok(guide.snippets.length>=2,id);
    for(const [origin,code,note] of guide.snippets){
      assert.ok(l[origin].includes(code),id+': '+code);
      assert.ok(note.length>30,id);
    }
    assert.ok(design.metrics.some(([label])=>guide.prediction.includes(label)),id);
    assert.match(guide.prediction,/Predict|predict/);
    assert.match(guide.prediction,/Build & run/);
  }
});
