import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runtimeInferenceNotes} from '../site/course/runtime-inference-notes.mjs';
import {lessons} from '../site/course/lessons.mjs';
import {referenceFor} from '../site/course/reference-design.mjs';
test('ten runtime, DSP and integer-inference guides pair exact source and named predictions',()=>{
  assert.deepEqual(Object.keys(runtimeInferenceNotes),lessons.filter(l=>[11,12,16].includes(l.module)||l.id==='synth-pwm').map(l=>l.id));
  for(const [id,guide] of Object.entries(runtimeInferenceNotes)){
    const l=lessons.find(x=>x.id===id),design=referenceFor(id);
    assert.ok(design.beginner,id);assert.ok(guide.snippets.length>=2,id);
    for(const [origin,code,note] of guide.snippets){
      assert.ok(l[origin].includes(code),id+': '+code);
      assert.ok(note.length>30,id);
    }
    assert.ok(design.metrics.every(([label])=>guide.prediction.includes(label)),id);
    assert.match(guide.prediction,/Predict|predict/);assert.match(guide.prediction,/Build & run/);
  }
});
