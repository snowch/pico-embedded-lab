import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lessons} from '../site/course/lessons.mjs';
import {armLessons} from '../site/arm/lessons.mjs';
import {referenceFor} from '../site/course/reference-design.mjs';
import {armDesigns} from '../site/shared/assembly-designs.mjs';
import {challengeGuide,baselineGuides,assessmentState} from '../site/shared/challenge-flow.mjs';
import {rvCases} from './assembly-physical-cases.mjs';

test('all 79 authored learner actions identify a unique editable starter fragment and relevant named evidence',()=>{
  assert.equal(lessons.length+armLessons.length+rvCases.length,79);
  for(const lesson of [...lessons,...armLessons]){
    const arm=!!armDesigns[lesson.id],guide=challengeGuide(lesson,arm);
    const original=lesson[guide.target];
    assert.ok(guide.action.length>20&&guide.evidence.length>20,lesson.id);
    assert.equal(original.split(guide.from).length,2,lesson.id);
    assert.notEqual(guide.from,guide.to,lesson.id);
    assert.equal(original.slice(0,original.indexOf(guide.from)).split('\n').length,guide.line,lesson.id);
    assert.ok(original.replace(guide.from,guide.to).includes(guide.to),lesson.id);
    const labels=(arm?armDesigns[lesson.id]:referenceFor(lesson.id)).metrics.map(m=>m[0]);
    assert.ok(labels.some(label=>guide.evidence.includes(label)),lesson.id+' needs an exact visible evidence label');
  }
  for(const c of rvCases){
    const guide=baselineGuides[c.id];
    assert.equal(c.source.split(guide.from).length,2,c.id);
    assert.equal(c.source.replace(guide.from,guide.to),c.source.replace(c.from,c.to),c.id);
    assert.ok(guide.action.length>20&&guide.evidence.length>20,c.id);
  }
});
test('assessment guidance distinguishes no build, stale, pending, paused, fault and returned snapshots',()=>{
  assert.match(assessmentState({}),/generate model evidence/);
  assert.match(assessmentState({stale:true,machine:{},returned:true}),/no longer current/);
  assert.match(assessmentState({building:true}),/Wait/);
  assert.match(assessmentState({busy:true,machine:{}}),/Wait/);
  assert.match(assessmentState({machine:{}}),/Run more/);
  assert.match(assessmentState({fault:true,machine:{}}),/fault/);
  assert.match(assessmentState({machine:{},returned:true}),/ready/);
});
