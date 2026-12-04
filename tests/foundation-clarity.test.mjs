import {test} from 'node:test';
import assert from 'node:assert/strict';
import {starterNotes,foundationIds} from '../site/course/foundation-info.mjs';
import {lessons} from '../site/course/lessons.mjs';
import {startupFor} from '../site/course/build-c.mjs';
import {referenceFor} from '../site/course/reference-design.mjs';
test('all eight beginner guides annotate exact original code and identify real evidence before prediction',()=>{
  assert.deepEqual(Object.keys(starterNotes).sort(),[...foundationIds].sort());
  for(const [id,guide] of Object.entries(starterNotes)){
    const l=lessons.find(l=>l.id===id),design=referenceFor(id);
    assert.ok(design.beginner,id);
    assert.ok(guide.snippets.length>=2,id);
    for(const [origin,code,note] of guide.snippets){
      const actual=origin==='startup'?startupFor(id):l[origin];
      assert.ok(actual.includes(code),id+': '+code);
      assert.ok(note.length>30,id);
    }
    assert.ok(design.metrics.some(([label])=>guide.prediction.includes(label)),id);
    assert.match(guide.prediction,/Predict|predict/);
    assert.match(guide.prediction,/Build & (step|run)/);
  }
  assert.ok(starterNotes['boot-first'].snippets.some(([,code,n])=>code==='addi a0, zero, 7'&&/destination register.*source register.*immediate/.test(n)));
  assert.ok(starterNotes['boot-stack'].snippets.some(([,code,n])=>code==='lui sp, 0x20082'&&/12 bits.*0x20082000/.test(n)));
});
