import {test} from 'node:test';
import assert from 'node:assert/strict';
import {withFinalNewline,trackToolFactories} from '../site/shared/tool-source.mjs';
import {lessons} from '../site/course/lessons.mjs';
import {armLessons} from '../site/arm/lessons.mjs';
import {rvCases} from './assembly-physical-cases.mjs';
import {compileC,buildCourse} from './c-fixture.mjs';
import {buildArmModel,buildArmFirmware} from './arm-fixture.mjs';
import {buildPhysical,program} from './firmware-fixture.mjs';
import {assemble} from '../site/assemble.mjs';
import {factories,bytes} from './build-fixture.mjs';
import {BoardMachine} from '../site/board-machine.mjs';
import {ArmMachine} from '../site/arm/machine.mjs';
const newlineWarning=/end of file not at end of a line|newline inserted/i;
const by=id=>lessons.find(l=>l.id===id);
const strip=s=>s.replace(/\n$/,'');
test('the tool boundary adds only a missing LF; all authored assembly and PIO starters end in LF',()=>{
  for(const [value,expected] of [['a','a\n'],['a\n','a\n'],['a\n\n','a\n\n'],['a\r\nb','a\r\nb\n'],['a\r\n','a\r\n'],['a\r','a\r\n']])assert.equal(withFinalNewline(value),expected);
  for(const l of lessons){
    if(l.language==='assembly')assert.ok(l.source.endsWith('\n'),l.id);
    for(const key of ['assembly','pio'])if(l[key])assert.ok(l[key].endsWith('\n'),l.id+' '+key);
  }
  for(const {id,source} of [...armLessons,...rvCases])assert.ok(source.endsWith('\n'),id);
});
test('abi-mixed missing-newline companion assembles cleanly; actual download source is normalized, real result preserved',async()=>{
  const l=by('abi-mixed'),original=l.assembly,raw=strip(original);
  const good=await compileC(l.source,original),draft=await compileC(l.source,raw);
  assert.equal(draft.startupSource,good.startupSource);
  assert.equal(draft.assembledSource,draft.startupSource);
  assert.ok(draft.startupSource.endsWith(original));assert.doesNotMatch(draft.diagnostics,newlineWarning);
  assert.deepEqual(draft.elf,good.elf);
  const m=new BoardMachine(draft.elf);m.run(2000);assert.equal(m.reg[10],42);
  assert.equal(raw,strip(original)); // source input remains exactly as supplied
  await assert.rejects(compileC(l.source,raw.replace('sub a0, a0, a1','not_a_riscv_instruction')),e=>{
    assert.match(e.message,/unrecognized opcode|unknown instruction|Error:/i);assert.doesNotMatch(e.message,newlineWarning);return true;
  });
});
test('model-entry pure assembly, baseline, Thumb and PIO inputs end in LF only at tool boundary',async()=>{
  const boot=by('boot-first'),b=await buildCourse(strip(boot.source),'','',boot.machine,boot.id);
  assert.equal(b.assembledSource,boot.source);assert.doesNotMatch(b.diagnostics,newlineWarning);b.machine.run(2000);assert.equal(b.machine.reg[10],12);
  const base=rvCases[0],rv=await assemble(strip(base.source),factories,bytes);
  assert.equal(rv.assembledSource,base.source);assert.doesNotMatch(rv.diagnostics,newlineWarning);
  const arm=armLessons[0],a=await buildArmModel(strip(arm.source));assert.equal(a.assembledSource,arm.source);assert.doesNotMatch(a.diagnostics,newlineWarning);
  const am=new ArmMachine(a.elf);am.run(200);assert.equal(am.reg[0],42);
  const p=by('pio-wave'),pio=await compileC(p.source,p.assembly,strip(p.pio));assert.equal(pio.pio.assembledSource,p.pio);assert.doesNotMatch(pio.diagnostics,newlineWarning);
  const af=await buildArmFirmware(strip(arm.source));assert.ok(af.fullSource.endsWith('\n'));assert.doesNotMatch(af.diagnostics,newlineWarning);
  const physical=await buildPhysical(strip(program)),full=await buildPhysical(program);
  assert.equal(physical.assembledSource,program);assert.deepEqual(physical.firmware,full.firmware);assert.doesNotMatch(physical.diagnostics,newlineWarning);
});

test('factory failures retain provenance without rewriting learner diagnostics',async()=>{
  const failing=new Error('factory could not initialise');
  const failed=[];
  const usable={callMain:()=>1};
  const tracked=trackToolFactories({
    as:()=>{throw failing;},
    ld:async()=>{throw failing;},
    c:async options=>{assert.equal(options.noInitialRun,true);return usable;},
    pio:undefined,
  },name=>failed.push(name));
  await assert.rejects(tracked.as({}),error=>error===failing);
  await assert.rejects(tracked.ld({}),error=>error===failing);
  assert.equal((await tracked.c({noInitialRun:true})).callMain(),1);
  assert.equal(tracked.pio,undefined);
  assert.deepEqual(failed,['as','ld']);
});
