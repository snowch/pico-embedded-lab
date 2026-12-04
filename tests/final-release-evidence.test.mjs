import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {makeQueue,currentProfiles} from '../tools/build-physical-queue.mjs';
const root=new URL('../docs/evidence/main-5346980/',import.meta.url);
const read=name=>JSON.parse(readFileSync(new URL(name,root),'utf8'));
const p=read('provenance.json'),matrix=read('offline-starter-challenge-matrix.json');
const ids=matrix.records.map(r=>r.id).sort();
const projects=['desktop-light','desktop-dark','phone-360-light','phone-390-dark'];

test('immutable exact-main artifact archive retains original records and no physical observations',()=>{
  assert.equal(p.commit,'53469808e3814c55db865b93b4e224b8e92219e0');assert.equal(p.workflowRun,47316004576);
  assert.equal(p.browserArtifact,15830898754);assert.equal(p.nativeArtifact,15831193535);
  assert.deepEqual(p.archiveSha256,{browser:'af354a28fdc1624b302b7914cdf458433e157f90cbd4d8ab384609f7c0cbdc0d',native:'2120bf9a37e57a0f2343a4dc01cdbbe136f3ad316467079f76c8e866a580ee82'});
  assert.deepEqual(p.browserStats,{total:156,expected:129,unexpected:0,flaky:0,skipped:27,ok:true});
  assert.equal(p.physicalBoardTested,false);assert.match(p.offlineScope,/independent origin denial/);
  assert.equal(Object.keys(p.files).length,71);
  for(const [name,meta] of Object.entries(p.files)){
    const bytes=readFileSync(new URL(name,root)),doc=JSON.parse(bytes);
    assert.equal(bytes.length,meta.bytes,name);assert.equal(createHash('sha256').update(bytes).digest('hex'),meta.sha256,name);
    assert.equal(Array.isArray(doc)?doc.length:(doc.records??[]).length,meta.records,name);
    if(doc.commit)assert.equal(doc.commit,p.commit,name);
    if('physicalBoardTested' in doc)assert.equal(doc.physicalBoardTested,false,name);
    if('physical' in doc)assert.equal(doc.physical,false,name);
  }
  assert.equal(matrix.originDenied,true);assert.equal(ids.length,82);assert.equal(new Set(ids).size,82);
  for(const r of matrix.records){assert.equal(r.physicalBoardTested,false);assert.match(r.uf2,/^[0-9a-f]{64}$/);assert.match(r.uf2Edit,/^[0-9a-f]{64}$/);assert.notEqual(r.uf2,r.uf2Edit);}
  const origin=Object.keys(p.files).filter(n=>n.startsWith('origin-denial-'));
  assert.equal(origin.length,30);
  for(const name of origin){const x=read(name);assert.equal(x.originDenied,true,name);assert.equal(x.servedAfterDenial,0,name);assert.deepEqual(x.requiredAssetAttempts,[],name);assert.deepEqual(x.outsideOriginRequests,[],name);}
  assert.deepEqual(read('origin-denied-requests.json'),['/vendor/compiler/tcc-rv32.mjs','/vendor/compiler/tcc-rv32.mjs']); // deliberately missing compiler recovery case
  const diag=read('offline-source-diagnostics.json').records;
  assert.equal(diag.length,328);
  for(const id of ids){const rows=diag.filter(r=>r.id===id);assert.equal(rows.length,4,id);assert.equal(new Set(rows.map(r=>r.target+':'+r.variant)).size,4,id);for(const r of rows)assert.doesNotMatch(r.diagnostics,/end of file not at end of a line|newline inserted/i);}
});
test('all 82 exact-release profiles have eight geometry combinations, four learner journeys and reviewed wired metadata',()=>{
  const layout=read('course-layout-audit.json').records;
  assert.equal(layout.length,664);
  for(const id of ['home',...ids]){
    const rows=layout.filter(r=>r.id===id);assert.equal(rows.length,8,id);
    assert.deepEqual(rows.map(r=>r.width+':'+r.theme).sort(),[320,390,820,1440].flatMap(w=>['light','dark'].map(t=>w+':'+t)).sort());
    assert.ok(rows.every(r=>r.pass===true),id);
  }
  const profiles=currentProfiles(),wired=profiles.filter(r=>r.hardware.wiring.length).map(r=>r.id).sort();
  assert.equal(wired.length,22);
  for(const project of projects){
    const journeyNames=Object.keys(p.files).filter(n=>n.endsWith('learner-journey-'+project+'.json'));
    assert.equal(journeyNames.length,7);
    const records=journeyNames.flatMap(n=>read(n).records);assert.deepEqual(records.map(r=>r.id).sort(),ids);
    assert.ok(records.every(r=>r.physicalBoardTested===false));
    const recordsWired=read('wired-layout-'+project+'.json').records;assert.deepEqual(recordsWired.map(r=>r.id).sort(),wired);
  }
  const artifact=read('artifact-downloads.json');
  assert.equal(artifact.records.length,67);assert.equal(artifact.iconRecords.length,8);
  assert.deepEqual(artifact.release,{version:'c9af7640d9c63422bb4a1661',total:15793688,assets:153});
  assert.equal(read('course-native-results.json').records.length,179);
  assert.equal(read('arm-native-results.json').records.length,10);
  assert.equal(read('candidate-results.json').records.length,147);
  assert.equal(read('assembly-candidate-results.json').records.length,18);
  const visual=read('visual-review.json');assert.equal(visual.commit,p.commit);assert.equal(visual.artifact,p.browserArtifact);assert.equal(visual.physicalBoardTested,false);
  assert.equal(visual.layoutScreenshots,136);assert.equal(visual.sharedUxScreenshots,24);
  for(const r of visual.records){assert.match(r.sha256,/^[0-9a-f]{64}$/);assert.match(r.archivePath,/^test-results\/.*\.png$/);}
});
test('all current authored routes, exact source and edit hashes and 164 browser/native pairs reconcile to NOT TESTED physical queue',async()=>{
  const q=read('physical-queue.json'),computed=await makeQueue(fileURLToPath(root));
  assert.deepEqual(q,computed);assert.equal(q.records.length,82);assert.equal(q.physicalBoardTested,false);
  assert.equal(q.groups.length,15);
  assert.deepEqual(q.groups.flatMap(g=>g.profiles).sort(),ids);
  assert.equal(new Set(q.records.map(r=>r.route)).size,82);
  assert.equal(q.records.reduce((n,r)=>n+r.variants.length,0),164);
  for(const r of q.records){assert.equal(r.status,'NOT TESTED');assert.equal(r.physicalBoardTested,false);
    assert.ok(r.parts.length>=3&&r.setup&&r.expectedPhysical&&r.board);
    assert.ok(r.variants.every(v=>v.sameElfPicotoolExact&&v.physicalObservation===null));
  }
  const extra=q.records.find(r=>r.id==='fram-log').additionalCandidate;
  assert.equal(extra.variant,'read-only retention');assert.equal(extra.physicalObservation,null);assert.match(extra.nativeUf2,/^[a-f0-9]{64}$/);
});
