import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dmaPioScopeNotes} from '../site/course/dma-pio-scope-notes.mjs';
import {lessons} from '../site/course/lessons.mjs';
import {referenceFor} from '../site/course/reference-design.mjs';
test('thirteen DMA, PIO, dual-core and scope guides pair exact starter code and named predictions',()=>{
  assert.deepEqual(Object.keys(dmaPioScopeNotes),lessons.filter(l=>[8,9,10].includes(l.module)||l.id.startsWith('scope-')).map(l=>l.id));
  for(const [id,guide] of Object.entries(dmaPioScopeNotes)){
    const l=lessons.find(x=>x.id===id),design=referenceFor(id);
    assert.ok(design.beginner,id);assert.ok(guide.snippets.length>=2,id);
    for(const [origin,code,note] of guide.snippets){
      assert.ok(l[origin].includes(code),id+': '+code);
      assert.ok(note.length>30,id);
    }
    assert.ok(design.metrics.every(([label])=>guide.prediction.includes(label)),id);
    assert.match(guide.prediction,/Predict|predict/);assert.match(guide.prediction,/Build & run/);
    if(l.pio)assert.ok(guide.snippets.some(([origin])=>origin==='pio'),id);
  }
});
