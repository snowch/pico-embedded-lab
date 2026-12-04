import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analogueInterfaceNotes} from '../site/course/analogue-interface-notes.mjs';
import {lessons} from '../site/course/lessons.mjs';
import {referenceFor} from '../site/course/reference-design.mjs';
test('all seventeen Module 4–7 original starter guides pair exact source with named predictions',()=>{
  assert.deepEqual(Object.keys(analogueInterfaceNotes),lessons.filter(l=>[4,5,6,7].includes(l.module)).map(l=>l.id));
  for(const [id,guide] of Object.entries(analogueInterfaceNotes)){
    const l=lessons.find(x=>x.id===id),design=referenceFor(id);
    assert.ok(design.beginner,id);
    assert.ok(guide.snippets.length>=2,id);
    for(const [origin,code,note] of guide.snippets){
      assert.ok(l[origin].includes(code),id+': '+code);
      assert.ok(note.length>30,id);
    }
    assert.ok(design.metrics.every(([label])=>guide.prediction.includes(label)),id);
    assert.match(guide.prediction,/Predict|predict/);
    assert.match(guide.prediction,/Build & run/);
  }
});
