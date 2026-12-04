import {reportRunnerStatus as state} from './shared/runner-status.mjs';
import {baselineNotes} from './shared/architecture-notes.mjs';
import {appendStarterGuide} from './shared/starter-guide.mjs';
import {renderManualChallenge} from './shared/challenge-flow.mjs';
import {baselineDesigns} from './shared/assembly-designs.mjs';
import {renderReferenceConcept} from './course/reference-design.mjs';
import {createLessonChrome,baselineEntries} from './shared/outline.mjs';
import {physicalRvAssembly} from './firmware/assembly-profiles.mjs';
import {assemblyHardware,renderHardware} from './course/hardware.mjs';
import {RP2350,hex} from './rp2350.mjs';
import {demo} from './demo.mjs';
import {boardLessons} from './board-lessons.mjs';
const $=id=>document.getElementById(id);
const src=$('source');src.value=demo;try{src.value=localStorage.getItem('pico-assembly:baseline')??demo;}catch{}
const profiles=$('profile'), drafts=new Map([['baseline',src.value]]);
let profile='baseline', generation=0;
let machine=null,worker=null,timeout=null,faulted=false,urls=[];

function render(){
  const m=machine;
  $('cpu').textContent=m?.last?.kind||'Not executed';
  $('out').textContent=hex(m?.out||0);
  $('oe').textContent=m&&(m.oe&(1<<25))?'GPIO 25 SIO OE set':'GPIO 25 SIO OE clear';
  $('led').classList.toggle('on',!!m?.led);
  $('led').setAttribute('aria-label',m?.led?'LED on':'LED off');
  $('led-label').textContent=m?.led?'ON':'OFF';
  $('registers').textContent=m?['PC '+hex(m.pc),'Instructions '+m.steps,...[0,2,5,6,7,10,11].map(i=>'x'+i+'  '+hex(m.reg[i]))].join('\n'):'Not built';
  $('trace').textContent=m?.trace.length?m.trace.map(t=>(t.tick!==undefined?'tick '+t.tick+' · ':'')+hex(t.address)+'  '+t.op+' '+hex(t.value)+'\n  '+t.field+' = '+hex(t.result)).join('\n'):'No writes yet';
  $('step').disabled=$('run').disabled=!m||!!worker||faulted;
  $('stop').disabled=!worker;
  const b=m?.bus;
  $('pin-details').hidden=profile==='baseline';
  $('pin-details').textContent=b?'GPIO25 mux '+b.pin(25).mux+' · pad '+hex(b.pin(25).pad)+' · drive '+(b.pin(25).output?'enabled':'disabled')+' · timer ticks '+b.ticks:'Build to inspect GPIO configuration.';
  const timeline=b?.ledTimeline;
  $('timer-observation').hidden=profile!=='timer';
  $('timer-transition-count').textContent=String(timeline?.count??0);
  $('timer-last-interval').textContent=timeline?.lastInterval===null||!timeline?'—':String(timeline.lastInterval);
  $('timer-recent').textContent=timeline?.recent.length?timeline.recent.map(e=>'tick '+e.tick+' · LED '+(e.level?'ON':'OFF')+' · Δ '+(e.delta===null?'—':e.delta)).join('\n'):'No LED transitions yet.';
  $('switch').disabled=!b||faulted;
}
function execute(count){if(!machine||faulted)return;try{machine.run(count);state('Paused after '+machine.steps+' instructions. Run more or single-step.');}catch(e){state('Execution stopped: '+e.message);faulted=true;render();return;}render();}
function clearWorker(){worker?.terminate();worker=null;clearTimeout(timeout);}
function clearArtifacts(){for(const u of urls)URL.revokeObjectURL(u);urls=[];$('physical-artifact').hidden=true;for(const id of ['physical-uf2','physical-elf','physical-object','physical-source'])$(id).removeAttribute('href');}
function download(id,data,type){const u=URL.createObjectURL(new Blob([data],{type}));urls.push(u);$(id).href=u;}
function start(run,physical=false){
  const revision=++generation;clearWorker();clearArtifacts();machine=null;faulted=false;render();$('diagnostics').hidden=true;$('diagnostics').textContent='';
  state(physical?'Building SDK-backed physical candidate in WebAssembly…':'Compiling with GNU assembler and linker in WebAssembly…','busy');
  let w,fullSource;
  try{if(physical)fullSource=physicalRvAssembly(profile,src.value);}catch(e){state(e.message);return;}
  try{w=new Worker(new URL(physical?'./firmware/build-worker.js':'./build-worker.js',import.meta.url));}catch(e){state('Could not start build worker: '+e.message,'unavailable');return;}
  worker=w;render();
  const fail=msg=>{if(worker!==w)return;clearWorker();state(msg,'unavailable');render();};
  w.onerror=e=>fail('Build worker failed: '+e.message);
  timeout=setTimeout(()=>fail('Build timed out. Try again.'),30000);
  w.onmessage=async({data})=>{
    if(worker!==w)return;clearWorker();
    if(data.error){state('Build failed.',data.errorKind?'unavailable':'ready');$('diagnostics').textContent=data.error;$('diagnostics').hidden=false;render();return;}
    try{
      if(physical){
        download('physical-uf2',data.firmware,'application/octet-stream');download('physical-elf',data.elf,'application/octet-stream');download('physical-object',data.object,'application/octet-stream');download('physical-source',data.assembledSource,'text/plain');
        $('physical-inspection').textContent=data.inspection;$('physical-artifact').hidden=false;
        if(data.diagnostics?.trim()){$('diagnostics').textContent=data.diagnostics;$('diagnostics').hidden=false;}
        state('Physical-target candidate built. Connected-board execution unverified.','ready');render();return;
      }
      const Machine=profile==='baseline'?RP2350:(await import('./board-machine.mjs')).BoardMachine;
      if(revision!==generation)return;
      machine=new Machine(data.elf);
      if(machine.bus)machine.setInput(3,$('switch').value==='high');if(data.diagnostics?.trim()){$('diagnostics').textContent=data.diagnostics;$('diagnostics').hidden=false;}state('Built actual ELF32. Paused at entry.','ready');if(run)execute(2000);else render();}
    catch(e){if(revision!==generation)return;state(e.message);machine=null;render();}
  };
  w.postMessage(physical?{source:fullSource,inspectionSymbol:'lab_main'}:src.value);
}
$('build').onclick=()=>start(true);$('physical-build').onclick=()=>start(false,true);$('start').onclick=()=>start(false);
$('stop').onclick=()=>{generation++;clearWorker();clearArtifacts();machine=null;render();state('Build cancelled. Build again to continue.');};
$('step').onclick=()=>execute(1);$('run').onclick=()=>execute(2000);
src.addEventListener('input',()=>{generation++;drafts.set(profile,src.value);try{localStorage.setItem('pico-assembly:'+profile,src.value);}catch{}clearWorker();clearArtifacts();machine=null;faulted=false;$('diagnostics').hidden=true;$('diagnostics').textContent='';render();state('Source changed. Build to execute the new program.');});
render();renderManualChallenge($('experiment'),profile);renderHardware($('hardware'),assemblyHardware(profile));renderReferenceConcept($('baseline-concept'),baselineDesigns[profile]);$('foundation-guide').replaceChildren();appendStarterGuide($('foundation-guide'),baselineNotes[profile],{sourceLabel:'RISC-V assembly editor'});

profiles.addEventListener('change',()=>{
  drafts.set(profile,src.value);profile=profiles.value;renderReferenceConcept($('baseline-concept'),baselineDesigns[profile]);$('foundation-guide').replaceChildren();appendStarterGuide($('foundation-guide'),baselineNotes[profile],{sourceLabel:'RISC-V assembly editor'});$('diagram').textContent=baselineDesigns[profile].observationTitle;renderHardware($('hardware'),assemblyHardware(profile));
  const lesson=boardLessons[profile];
  let saved;try{saved=localStorage.getItem('pico-assembly:'+profile);}catch{}src.value=drafts.get(profile)??saved??lesson?.source??demo;
  $('lesson-title').textContent=lesson?.title??'Light an LED using CPU instructions';
  renderManualChallenge($('experiment'),profile);
  $('explanation').textContent=lesson?.explanation??'The first store enables output on pin 25. The second store sets the output latch high. Both are writes to the SIO register bank, not ordinary SRAM. The final jump keeps the processor in a loop; the LED stays on.';
  $('baseline-extra').hidden=!!lesson;
  $('switch-panel').hidden=profile!=='input';
  $('profile-notice').textContent=lesson?'Hazard3 CPU adapter, explicit GPIO/reset subset, and deterministic instruction ticks. Starts at linked program entry with CPU/peripheral time assumed; only GPOUT0 configuration is modeled. No boot ROM or physical timing emulation. Use the separate matched physical candidate build.':'Virtual board preview. The RV32I reference model assumes pin mux and pads configured. No boot ROM or physical timing emulation. Use the separate matched physical candidate build.';
  src.dispatchEvent(new Event('input'));
});
$('switch').addEventListener('change',()=>{if(machine?.bus){machine.setInput(3,$('switch').value==='high');state('GPIO3 input changed. Step or run to observe the firmware response.');render();}});

const chrome=createLessonChrome({list:baselineEntries,current:profile,onSelect:id=>{profiles.value=id;profiles.dispatchEvent(new Event('change'));},host:document.querySelector('main .eyebrow'),before:document.querySelector('label[for=source]'),footer:document.querySelector('footer'),select:profiles});
profiles.addEventListener('change',()=>{chrome.refresh(profile);chrome.close();history.replaceState(null,'','?profile='+profile);});
const requestedProfile=new URLSearchParams(location.search).get('profile');
if(['baseline','led','input','timer'].includes(requestedProfile)){profiles.value=requestedProfile;profiles.dispatchEvent(new Event('change'));}
window.addEventListener('pagehide',()=>{clearWorker();clearArtifacts();});
