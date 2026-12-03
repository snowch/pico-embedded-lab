import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {lessons} from '../site/course/lessons.mjs';
import {armLessons} from '../site/arm/lessons.mjs';
import {rvCases} from './assembly-physical-cases.mjs';

// Immutable historical artifact extract: test provenance and scope, never
// infer current physical qualification from a browser or native record.
const root=new URL('../docs/evidence/main-32122bc/',import.meta.url);
const read=name=>JSON.parse(readFileSync(new URL(name,root),'utf8'));
test('exact-main historical evidence retains 77 software pairs, 308 diagnostics and 624 layouts',()=>{
  const p=read('provenance.json');
  assert.equal(p.commit,'32122bcbf8b85717381518d62186328558bf1ae0');assert.equal(p.workflowRun,47196480137);
  assert.equal(p.physicalBoardTested,false);assert.match(p.offlineScope,/context offline/);
  for(const [name,meta] of Object.entries(p.files)){
    const bytes=readFileSync(new URL(name,root));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),meta.sha256,name);
    assert.equal(JSON.parse(bytes).records.length,meta.records,name);
  }
  // This is a frozen historical release, not a quota for future course growth.
  const m=read('offline-starter-challenge-matrix.json');assert.equal(m.commit,p.commit);assert.equal(m.records.length,77);
  const historicalIds=new Set(m.records.map(r=>r.id));assert.equal(historicalIds.size,77);
  for(const r of m.records){assert.equal(r.physicalBoardTested,false);assert.match(r.uf2,/^[a-f0-9]{64}$/);assert.match(r.uf2Edit,/^[a-f0-9]{64}$/);assert.notEqual(r.uf2,r.uf2Edit);}
  const profiles=read('profile-audit.json');assert.equal(profiles.commit,p.commit);assert.equal(profiles.records.length,77);
  assert.equal(profiles.physicalBoardTested,false);
  for(const record of profiles.records){
    const e=m.records.find(r=>r.id===record.id);assert.ok(e,record.id);
    assert.equal(record.physicalBoardTested,false);assert.notEqual(record.profile,'none');
    assert.deepEqual(record.browserContextOfflineEvidence,{starterUF2:e.uf2,editedUF2:e.uf2Edit});
    assert.match(record.editedSourceSha256,/^[a-f0-9]{64}$/);
  }
  const currentIds=[...lessons.map(l=>l.id),...armLessons.map(l=>l.id),...rvCases.map(l=>'baseline:'+l.id)];
  assert.ok([...historicalIds].every(id=>currentIds.includes(id)),'Historical IDs still trace to course screens');
  assert.equal(read('offline-source-diagnostics.json').records.length,308);assert.equal(read('course-layout-audit.json').records.length,624);
  for(const name of ['arm-native-results.json','course-native-results.json','candidate-results.json','assembly-candidate-results.json'])assert.equal(read(name).physical,false,name);
});
