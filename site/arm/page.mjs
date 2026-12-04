import {reportRunnerStatus as status} from '../shared/runner-status.mjs';
import {armNotes} from '../shared/architecture-notes.mjs';
import {appendStarterGuide} from '../shared/starter-guide.mjs';
import {challengeGuide,renderChallenge,assessmentState} from '../shared/challenge-flow.mjs';
import {armDesigns} from '../shared/assembly-designs.mjs';
import {renderReferenceConcept,renderReferenceResult} from '../course/reference-design.mjs';
import {createLessonChrome,armEntries} from '../shared/outline.mjs';
import {armHardware,renderHardware} from '../course/hardware.mjs';
import {armLessons,observeArm} from './lessons.mjs';
const $=id=>document.getElementById(id),source=$('source');
const hex=n=>'0x'+(n>>>0).toString(16).padStart(8,'0');
let chrome,stale=false;let lesson=armLessons[0],machine=null,worker=null,timeout,revision=0,urls=[],fault=false;

function stop(){worker?.terminate();worker=null;clearTimeout(timeout);$('cancel').disabled=true;}
function reset(){revision++;stop();machine=null;fault=false;for(const u of urls)URL.revokeObjectURL(u);urls=[];$('artifact').hidden=true;$('physical-artifact').hidden=true;$('diagnostics').hidden=true;$('feedback').textContent='';render();}
function render(){
  const m=machine,o=m?observeArm(m):null;
  const design=armDesigns[lesson.id];let returned=false;
  if(m)try{returned=m.bus.access(m.pc,2)===0xe7fe;}catch{}
  const snap=m?{observed:{...o,out:m.bus.out,oe:m.bus.oe},reg:Array.from(m.reg),flags:m.cpu.regs.xpsr&0xf0000000,pc:m.pc,steps:m.steps,returned,
    pins:{25:m.bus.pin(25)},words:m.inspectedValue()}:null;
  renderReferenceResult($('arm-focused'),$('arm-why'),design,snap,{phase:fault?'fault':worker?'building':'paused'});
  $('result').textContent=o?hex(o.result):'—';$('out').textContent=m?hex(m.bus.out):'—';$('oe').textContent=m?'OE '+hex(m.bus.oe):'Not built';
  $('led').classList.toggle('on',!!o?.led);$('led').setAttribute('aria-label',o?.led?'LED on':'LED off');$('led-label').textContent=o?.led?'ON':'OFF';
  $('registers').textContent=m?['PC '+hex(m.pc),...Array.from(m.reg,(r,i)=>'r'+i+' '+hex(r)),'APSR '+hex(m.cpu.regs.xpsr & 0xf8000000)].join('\n'):'Not built';
  $('trace').textContent=m?.bus.trace.length?m.bus.trace.map(t=>hex(t.pc)+' · '+hex(t.address)+' = '+hex(t.value)+'\n  '+t.field+' → '+hex(t.result)).join('\n'):'No writes yet';
  $('step').disabled=$('run').disabled=!m||!!worker||fault;
  $('check').disabled=!m||!!worker||fault||!returned;
  $('check-state').textContent=assessmentState({machine:m,building:!!worker,fault,stale,returned});
}
function execute(n){if(!machine||fault)return;try{machine.run(n);status('Paused after '+machine.steps+' instructions.');}catch(e){fault=true;status('Execution stopped: '+e.message);}render();}
function download(id,data,type){const u=URL.createObjectURL(new Blob([data],{type}));urls.push(u);$(id).href=u;}
function build(run,physical=false){
  stale=false;reset();const rev=revision,text=source.value;let w;try{w=worker=new Worker('./build-worker.js');}catch(e){status('Could not start build worker: '+e.message,'unavailable');return;}$('cancel').disabled=false;status(physical?'Building ARM Secure SDK candidate UF2 in WebAssembly…':'Assembling and linking Thumb code in WebAssembly…','busy');render();
  const failed=(t,unavailable=false)=>{if(w!==worker)return;stop();status('Build failed.',unavailable?'unavailable':'ready');$('diagnostics').textContent=t;$('diagnostics').hidden=false;render();};
  timeout=setTimeout(()=>failed('Build timed out.',true),30000);w.onerror=e=>failed(e.message,true);
  w.onmessage=async({data})=>{
    if(w!==worker)return;if(data.error){failed(data.error,Boolean(data.errorKind));return;}stop();
    try{
      if(physical){
        download('physical-uf2',data.firmware,'application/octet-stream');download('physical-elf',data.elf,'application/octet-stream');download('physical-object',data.object,'application/octet-stream');download('physical-source',data.fullSource,'text/plain');
        $('physical-inspection').textContent=data.inspection;$('physical-artifact').hidden=false;$('diagnostics').textContent=data.diagnostics;$('diagnostics').hidden=!data.diagnostics;
        status('ARM Secure physical candidate built. Connected-board execution unverified.','ready');render();return;
      }
      const {ArmMachine}=await import('./machine.mjs');if(rev!==revision)return;
      machine=new ArmMachine(data.elf,{inspectValue:lesson.id==='arm-memory'});download('elf',data.elf,'application/octet-stream');download('export',data.assembledSource,'text/plain');
      $('inspection').textContent=data.inspection;$('artifact').hidden=false;$('diagnostics').textContent=data.diagnostics;$('diagnostics').hidden=!data.diagnostics;
      status('Built genuine ARM ELF. Paused at entry.','ready');if(run)execute(200);else render();
    }catch(e){if(rev!==revision)return;status(e.message);machine=null;render();}
  };w.postMessage({source:text,target:physical?'physical':'virtual'});
}
function save(){try{localStorage.setItem('pico-arm:'+lesson.id,source.value);}catch{}}
function select(id){const next=armLessons.find(l=>l.id===id);if(!next)return;stale=false;reset();lesson=next;let draft;try{draft=localStorage.getItem('pico-arm:'+id);}catch{}source.value=draft??lesson.source;$('lesson').value=id;
  $('title').textContent=lesson.title;renderHardware($('hardware'),armHardware(lesson));$('outcome').textContent=lesson.outcome;renderChallenge($('challenge'),challengeGuide(lesson,true));$('compare').href='../course/?lab='+lesson.compare;history.replaceState(null,'','?lab='+id);status('Ready to compile locally.');const design=armDesigns[id],section=document.querySelector('.lesson');
  section.classList.add('reference-active');section.classList.toggle('reference-gpio',!!design.gpio);
  $('arm-inspect').open=!!design.gpio;$('arm-challenge-after').append($('challenge'));renderReferenceConcept($('arm-concept'),design);
  $('foundation-guide').replaceChildren();appendStarterGuide($('foundation-guide'),armNotes[id],{sourceLabel:'Thumb editor'});
  renderReferenceResult($('arm-focused'),$('arm-why'),design,null);chrome?.refresh(id);chrome?.close();}
for(const l of armLessons)$('lesson').append(new Option(l.title,l.id));
$('lesson').onchange=()=>{save();select($('lesson').value);};$('build').onclick=()=>build(true);$('physical-build').onclick=()=>build(false,true);$('start').onclick=()=>build(false);$('step').onclick=()=>execute(1);$('run').onclick=()=>execute(200);$('cancel').onclick=()=>{reset();status('Cancelled.');};
$('restore').onclick=()=>{source.value=lesson.source;save();stale=true;reset();status('Restored starter.');};source.oninput=()=>{save();stale=true;reset();status('Source changed. Build again.');};
$('check').onclick=()=>{if(machine.bus.access(machine.pc,2)!==0xe7fe){$('feedback').textContent='Run to the hold loop before checking.';return;}const expected=lesson.challenge.expect,o=observeArm(machine);$('feedback').textContent=Object.entries(expected).every(([k,v])=>o[k]===v)?'Challenge passed: actual model observation matches.':'Not yet. Observed '+JSON.stringify(o);};
window.addEventListener('pagehide',()=>{save();stop();});chrome=createLessonChrome({list:armEntries,current:lesson.id,onSelect:id=>{save();select(id);},host:document.querySelector('main .eyebrow'),before:document.querySelector('label[for=source]'),footer:document.querySelector('footer'),select:$('lesson')});select(armLessons.find(l=>l.id===new URLSearchParams(location.search).get('lab'))?.id??armLessons[0].id);
