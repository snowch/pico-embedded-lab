import {test} from 'node:test';
import assert from 'node:assert/strict';
import {comparisonNotes,armNotes,baselineNotes} from '../site/shared/architecture-notes.mjs';
import {starterNotes} from '../site/course/foundation-info.mjs';
import {gpioEventNotes} from '../site/course/gpio-event-notes.mjs';
import {analogueInterfaceNotes} from '../site/course/analogue-interface-notes.mjs';
import {dmaPioScopeNotes} from '../site/course/dma-pio-scope-notes.mjs';
import {runtimeInferenceNotes} from '../site/course/runtime-inference-notes.mjs';
import {communicationsStationNotes} from '../site/course/communications-station-notes.mjs';
import {lessons} from '../site/course/lessons.mjs';
import {armLessons} from '../site/arm/lessons.mjs';
import {rvCases} from './assembly-physical-cases.mjs';
import {referenceFor} from '../site/course/reference-design.mjs';
import {armDesigns,baselineDesigns} from '../site/shared/assembly-designs.mjs';
test('twelve original architecture guides pair source origins and actual observation predictions',()=>{
  for(const [items,notes,designFor] of [
    [lessons,comparisonNotes,referenceFor],[armLessons,armNotes,id=>armDesigns[id]],[rvCases,baselineNotes,id=>baselineDesigns[id]]
  ])for(const [id,guide] of Object.entries(notes)){
    const l=items.find(x=>x.id===id),design=designFor(id);
    assert.ok(design.beginner,id);assert.ok(guide.snippets.length>=2,id);
    for(const [origin,code,note] of guide.snippets){
      assert.ok(l[origin].includes(code),id+': '+code);assert.ok(note.length>30,id);
    }
    assert.ok(design.metrics.every(([label])=>guide.prediction.includes(label)),id);assert.match(guide.prediction,/Predict|predict/);assert.match(guide.prediction,/Build & (run|step)/);
  }
});
test('exactly one original-code guide for every one of the 79 lesson screens',()=>{
  const groups=[starterNotes,gpioEventNotes,analogueInterfaceNotes,dmaPioScopeNotes,runtimeInferenceNotes,communicationsStationNotes,comparisonNotes];
  const ids=groups.flatMap(g=>Object.keys(g));assert.equal(new Set(ids).size,ids.length);
  assert.deepEqual(ids.sort(),lessons.map(l=>l.id).sort());
  assert.deepEqual(Object.keys(armNotes).sort(),armLessons.map(l=>l.id).sort());
  assert.deepEqual(Object.keys(baselineNotes).sort(),rvCases.map(l=>l.id).sort());
  assert.equal(ids.length+Object.keys(armNotes).length+Object.keys(baselineNotes).length,79);
  assert.ok(lessons.every(l=>referenceFor(l.id).beginner));assert.ok(Object.values(armDesigns).every(d=>d.beginner));assert.ok(Object.values(baselineDesigns).every(d=>d.beginner));
});
