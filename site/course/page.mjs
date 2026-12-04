import {reportRunnerStatus as status} from '../shared/runner-status.mjs';
import {renderFoundation,renderFoundationArtifacts,foundationIds} from './foundation-info.mjs';
import {challengeGuide,renderChallenge,assessmentState} from '../shared/challenge-flow.mjs';
import {referenceFor,renderReferenceConcept,renderReferenceResult} from './reference-design.mjs';
import {createLessonChrome,rvEntries} from '../shared/outline.mjs';
import {digitalFromWords,parseDigitalSerial,renderDigitalCapture} from './digital-capture.mjs';
import {renderDisplay} from './display-view.mjs';
import {renderScope} from './scope-view.mjs';
import {parseSerialCapture} from './scope-data.mjs';
import {lessons,modules,matches} from './lessons.mjs';
import {renderHardware} from './hardware.mjs';
import {parseProject,serializeProject} from './project.mjs';
import {startupFor,modelLinker} from './build-c.mjs';
const $=id=>document.getElementById(id),source=$('source'),assembly=$('assembly'),pio=$('pio');
let lesson=lessons[0],reference=referenceFor(lessons[0].id),machine=null,worker=null,runner=null,busy=false,timeout=null,runTimeout=null,generation=0,fault=false,urls=[];
let chrome,stale=false;const drafts=new Map();let importedScope=null;const waves=['square','triangle','dc'];

const hex=n=>'0x'+(n>>>0).toString(16).padStart(8,'0');
function stop(){worker?.terminate();worker=null;clearTimeout(timeout);$('cancel').disabled=true;}
function clearArtifacts(){renderFoundationArtifacts($('foundation-build-evidence'),lesson.id,null);renderFoundationArtifacts($('physical-build-evidence'),lesson.id,null,true);urls.forEach(u=>URL.revokeObjectURL(u));urls=[];$('artifact-panel').hidden=true;$('physical-artifacts').hidden=true;$('pio-artifacts').hidden=true;$('pio-inspection').hidden=true;for(const id of ['object','elf','source-download','pio-download','pio-header','physical-uf2','physical-elf','physical-source','physical-object','physical-companion','physical-pio','physical-linker-download','model-linker-download','assembly-source-download','assembly-object-download'])$(id).removeAttribute('href');}
function clear(){generation++;stop();runner?.terminate();clearTimeout(runTimeout);runner=null;busy=false;machine=null;fault=false;clearArtifacts();$('diagnostics').hidden=true;$('diagnostics').textContent='';$('build-recovery').hidden=true;$('build-recovery').textContent='';$('feedback').textContent='';render();}
function render(){
  const m=machine,o=m?.observed;
  renderReferenceResult($('reference-results'),$('reference-why'),reference,m,{phase:fault?'fault':worker?'building':busy?'executing':'paused'});
  $('result').textContent=o?hex(o.result):'—';$('out').textContent=o?hex(o.out):'—';
  $('oe').textContent=o?'SIO OE '+hex(o.oe):'Not built';
  $('led').classList.toggle('on',!!o?.led);$('led').setAttribute('aria-label',o?.led?'LED on':'LED off');$('led-label').textContent=o?.led?'ON':'OFF';
  if(lesson.digitalCapture)renderDigitalCapture($('digital-model'),digitalFromWords(m?.words));
  if(lesson.display)renderDisplay($('oled-model'),m?.display);
  if(lesson.scope)renderScope($('scope-model'),m?.scopeCapture,{volts:$('scope-scale').value==='volts'});
  const d=m?.bus.devices;
  $('device-detail').textContent=d?'ADC result '+o.adc+' · PWM programmed duty '+o.pwmDuty/10+'%\nUART TX: '+JSON.stringify(o.uartTx)+'\nI²C transactions: '+o.i2cTransactions+' · abort: '+o.i2cAbort+'\nSPI transactions: '+o.spiTransactions+'\nVirtual modem commands: '+JSON.stringify(d.modem.commands)+'\nSimulated registration: '+o.registered+' · accepted practice telemetry: '+JSON.stringify(d.modem.telemetry):'Not built';
  if(reference?.pwm&&d)$('device-detail').textContent='PWM programmed duty '+o.pwmDuty/10+'% · modeled output samples below.';
  const samples=d?.pwm[4].history??[];
  $('pwm-wave').toggleAttribute('hidden',!samples.length);
  $('pwm-line').setAttribute('points',samples.flatMap((v,i)=>[i*5+','+(v?8:42),(i+1)*5+','+(v?8:42)]).join(' '));
  const advanced=m?.bus.advanced, p=advanced?.pio;
  $('advanced-detail').textContent=m?'DMA transfers: '+o.dmaCount+'\nPIO executed steps: '+p.steps+' · transitions: '+p.transitions+' · TX/RX levels: '+p.tx.length+'/'+p.rx.length+'\nCore 0 steps: '+m.steps+' · core 1 steps: '+m.core1Steps+'\nMachine traps: '+o.traps+(m.cpu1?'\nCore 1 PC: '+hex(m.cpu1.PC)+' · a0: '+hex(m.reg1[10]):''):'Not built';
  if(reference?.pio&&m)$('advanced-detail').textContent='PIO executed steps: '+p.steps+' · transitions: '+p.transitions+' · TX/RX levels: '+p.tx.length+'/'+p.rx.length;
  const pioSamples=p?.history??[];
  $('pio-wave').toggleAttribute('hidden',!pioSamples.length);
  $('pio-line').setAttribute('points',pioSamples.flatMap((v,i)=>[i*5+','+(v?8:42),(i+1)*5+','+(v?8:42)]).join(' '));
  $('model-detail').textContent=m?'Executed '+m.steps+' instructions'+(reference?' (model instruction budget, not physical time).':' · modeled timer ticks '+m.bus.ticks):'Build a program to inspect the state.';
  $('registers').textContent=m?['PC '+hex(m.pc),...Array.from(m.reg,(r,i)=>'x'+String(i).padStart(2,'0')+' '+hex(r))].join('\n'):'Not built';
  $('trace').textContent=m?.trace.length?m.trace.map(t=>hex(t.pc)+' · '+hex(t.address)+' = '+hex(t.value)+'\n  '+t.field+' → '+hex(t.result)).join('\n'):'No writes yet';
  $('step').disabled=$('run').disabled=!m||!!worker||busy||fault;
  $('check').disabled=!m||!!worker||busy||fault||stale||!m.returned;
  $('check-state').textContent=assessmentState({machine:m,building:!!worker,busy,fault,stale,returned:m?.returned});
}
function execute(count){
  if(!machine||fault||!runner||busy)return;
  busy=true;$('cancel').disabled=false;status('Executing in model worker…','busy');render();
  clearTimeout(runTimeout);runTimeout=setTimeout(()=>{clear();status('Execution timed out. Rebuild to restart.');},30000);
  runner.postMessage({type:'run',count});
}
function launchModel(data,revision,run){
  let r;try{r=runner=new Worker('./run-worker.mjs',{type:'module'});}catch(e){status('Could not start model worker: '+e.message,'unavailable');return;}busy=true;$('cancel').disabled=false;
  const fail=(message,unavailable=false)=>{if(r!==runner)return;runner.terminate();clearTimeout(runTimeout);runner=null;busy=false;fault=true;$('cancel').disabled=true;status('Execution stopped: '+message,unavailable?'unavailable':'ready');render();};
  r.onerror=e=>fail(e.message,true);
  r.onmessage=({data:msg})=>{
    if(r!==runner||revision!==generation)return;
    if(msg.snapshot)machine=msg.snapshot;
    if(msg.error){fail(msg.error,!msg.snapshot);return;}
    if(msg.type==='init'||msg.type==='run'){
      clearTimeout(runTimeout);busy=false;$('cancel').disabled=true;
      status(machine.steps?'Paused after '+machine.steps+' instructions.':'Built actual RV32 ELF. Paused at entry.','ready');
    }
    render();
  };
  status('Loading model in worker…','busy');runTimeout=setTimeout(()=>fail('Execution timed out.',true),30000);
  r.postMessage({type:'init',elf:data.elf,options:{...lesson.machine,inspectWords:reference?.words??[]},fixture:lesson.fixture,input:$('input').value==='high',
    scopeWave:lesson.scope?$('scope-waveform').value:null,adc:lesson.adcInput?+($('adc-input').value):null,count:run?lesson.budget??2000:0},[data.elf.buffer]);
}
function download(id,data,type){const u=URL.createObjectURL(new Blob([data],{type}));urls.push(u);$(id).href=u;}
function start(run,physical=false){
  stale=false;clear();const revision=generation, text=source.value, asm=assembly.value,pioSource=pio.value;
  status(physical?'Building SDK-backed candidate UF2 in WebAssembly…':lesson.language==='assembly'?'Assembling and linking in WebAssembly…':'Compiling C with TinyCC and GNU tools in WebAssembly…','busy');
  const request={source:text,assembly:asm,pioSource,id:lesson.id,target:physical?'physical':'model'};
  const deadline=performance.now()+30000;
  function attempt(previousError=null){
    let w;
    const failed=(msg,unavailable=false)=>{
      if(revision!==generation||(w&&w!==worker))return;
      stop();status('Build failed.',unavailable?'unavailable':'ready');$('diagnostics').textContent=msg;$('diagnostics').hidden=false;
      if(previousError)$('build-recovery').textContent='The fresh-worker retry also failed. First compiler module error: '+previousError+'. If offline, reconnect and prepare offline use again.';
      render();
    };
    try{w=new Worker('./build-worker.js');}
    catch(e){failed(String(e.message||e),true);return;}
    worker=w;$('cancel').disabled=false;render();
    timeout=setTimeout(()=>failed('Build timed out.',true),Math.max(0,deadline-performance.now()));
    w.onerror=e=>failed(e.message,true);
    w.onmessage=({data})=>{
      if(worker!==w||revision!==generation)return;
      if(data.error){
        if(!previousError&&data.errorKind==='compiler-module-load'&&performance.now()<deadline){
          stop();$('build-recovery').hidden=false;
          $('build-recovery').textContent='Local compiler module request failed: '+data.error+'. Retrying once in a fresh worker.';
          status('Retrying compiler module load…','busy');attempt(data.error);return;
        }
        failed(data.error,Boolean(data.errorKind));return;
      }
      if(previousError)$('build-recovery').textContent='Local compiler module request recovered on the second attempt. First error: '+previousError;
      stop();
      try{
        if(physical){
          download('physical-linker-download',data.linkerScript,'text/plain');renderFoundationArtifacts($('physical-build-evidence'),lesson.id,data,true);
          download('physical-uf2',data.firmware,'application/octet-stream');download('physical-elf',data.elf,'application/octet-stream');download('physical-object',data.object,'application/octet-stream');download('physical-source',data.fullSource,'text/plain');
          $('physical-companion').hidden=!data.physicalAssembly;if(data.physicalAssembly)download('physical-companion',data.physicalAssembly,'text/plain');
          $('physical-pio').hidden=!data.physicalPioSource;if(data.physicalPioSource)download('physical-pio',data.physicalPioSource,'text/plain');
          $('physical-inspection').textContent=data.inspection;$('physical-artifacts').hidden=false;$('diagnostics').textContent=data.diagnostics;$('diagnostics').hidden=!data.diagnostics;
          status('Physical-target candidate built. Connected-board execution unverified.','ready');render();return;
        }
        download('object',data.object,'application/octet-stream');download('elf',data.elf,'application/octet-stream');download('source-download',lesson.language==='assembly'?data.assembledSource:text,'text/plain');
        $('source-download').download=lesson.language==='assembly'?'program.S':'program.c';
        download('model-linker-download',data.linkerScript,'text/plain');
        $('assembly-source-download').hidden=!data.startupSource;$('assembly-object-download').hidden=!data.assemblyObject;
        if(data.startupSource)download('assembly-source-download',data.startupSource,'text/plain');
        if(data.assemblyObject)download('assembly-object-download',data.assemblyObject,'application/octet-stream');
        renderFoundationArtifacts($('foundation-build-evidence'),lesson.id,data);
        if(data.pio){
          download('pio-download',data.pio.assembledSource,'text/plain');download('pio-header',data.pio.header,'text/plain');
          $('pio-artifacts').hidden=false;$('pio-inspection').hidden=false;
          $('pio-inspection').textContent='Actual pioasm-generated header:\n'+data.pio.header;
        }
        $('inspection').textContent=data.inspection;$('artifact-panel').hidden=false;
        $('diagnostics').textContent=data.diagnostics;$('diagnostics').hidden=!data.diagnostics;
        launchModel(data,revision,run);render();
      }catch(e){if(revision!==generation)return;machine=null;status(e.message);render();}
    };
    w.postMessage(request);
  }
  attempt();
}
function currentDraft(){return {source:source.value,assembly:assembly.value,pio:pio.value,input:$('input').value,adc:+$('adc-input').value,...(lesson.scope?{scopeWave:$('scope-waveform').value}:{})};}
function save(){drafts.set(lesson.id,currentDraft());try{localStorage.setItem('pico-course:'+lesson.id,JSON.stringify(drafts.get(lesson.id)));}catch{}}
function select(id,initial=false){
  const next=lessons.find(l=>l.id===id);if(!next)return;
  if(!initial)save();stale=false;clear();lesson=next;reference=referenceFor(next.id);
  let draft=drafts.get(id);if(!draft)try{draft=JSON.parse(localStorage.getItem('pico-course:'+id));}catch{}
  source.value=typeof draft?.source==='string'?draft.source:lesson.source;
  $('source-label').textContent=lesson.language==='assembly'?'Editable RISC-V assembly':'Editable C program';
  source.dispatchEvent(new CustomEvent('pico-editor-language',{detail:$('source-label').textContent}));
  $('startup').textContent=startupFor(id)||'The actual _start and hold are in your editable assembly above.';
  $('startup-comment').textContent=id==='boot-first'?'No hidden startup is linked in this assembly-only model lab. The learner source provides the actual ELF entry and hold.':id==='boot-stack'?'The actual model entry initializes sp, calls main and holds its return in a0. The stub and byte helpers are linked, not a bootloader or the physical SDK startup.':'The actual assembly stub calls main, keeps its return in a0 and provides freestanding byte helpers. The model supplies the initial stack pointer; this is not SDK startup or boot ROM.';
  $('model-linker').textContent=modelLinker;

  assembly.value=typeof draft?.assembly==='string'?draft.assembly:lesson.assembly??'';
  pio.value=typeof draft?.pio==='string'?draft.pio:lesson.pio??'';
  $('pio-panel').hidden=!lesson.pio;$('advanced-panel').hidden=lesson.module<8&&!lesson.machine;$('assembly-panel').hidden=!lesson.assembly;$('input-panel').hidden=!lesson.input;
  $('adc-panel').hidden=!lesson.adcInput;
  $('adc-input').value=Number.isInteger(draft?.adc)?draft.adc:lesson.fixture?.adc?.[0]??2048;$('adc-value').value=$('adc-input').value;
  $('device-panel').hidden=reference?!reference.pwm:lesson.module<4||!!lesson.scope;
  $('fixture-detail').hidden=!!reference;
  $('device-panel').querySelector('h3').textContent=reference?.pwm?'Modeled PWM output':'Virtual device observations';
  $('advanced-panel').hidden=reference?!reference.pio:$('advanced-panel').hidden||!!lesson.scope;
  $('advanced-panel').querySelector('h3').textContent=reference?.pio?'Modeled PIO state machine':'DMA, PIO and CPU observations';
  $('scope-controls').hidden=$('scope-panel').hidden=!lesson.scope;
  $('display-panel').hidden=!lesson.display;if(lesson.display)renderDisplay($('oled-model'),null);
  $('digital-capture-panel').hidden=!lesson.digitalCapture;
  if(lesson.digitalCapture){
    $('digital-serial').value='';$('digital-import-status').textContent='';
    renderDigitalCapture($('digital-model'),null);renderDigitalCapture($('digital-physical'),null,{physical:true});
  }
  const observation=document.querySelector('.observation');
  observation.classList.toggle('scope-active',!!lesson.scope);
  observation.classList.toggle('reference-active',!!reference);
  observation.classList.toggle('reference-gpio',!!reference?.gpio);
  observation.classList.toggle('reference-latch',!!reference?.latch);
  $('explanation').hidden=!!reference;
  $('scope-path').hidden=!!reference;
  (reference&&lesson.input?$('reference-inputs'):$('input-anchor')).append($('input-panel'));
  (reference&&lesson.adcInput?$('reference-inputs'):$('adc-anchor')).append($('adc-panel'));
  (reference?$('challenge-after'):$('challenge-anchor')).append($('challenge'));
  $('technical-inspection').open=!reference||!!reference.trace;
  $('support-details').open=!reference;
  renderReferenceConcept($('reference-concept'),reference);renderFoundation($('foundation-guide'),id);
  renderReferenceResult($('reference-results'),$('reference-why'),reference,null);
  if(lesson.scope){
    $('scope-path').textContent=lesson.id==='scope-poll'?'Synthetic generator → ADC0 → CPU timer-paced reads → SRAM → trigger and plot':'Synthetic generator → ADC0 → 8-word FIFO → DREQ_ADC → DMA channel 0 → SRAM → CPU trigger and plot';
    $('scope-waveform').value=waves.includes(draft?.scopeWave)?draft.scopeWave:'square';
    importedScope=null;$('scope-serial').value='';$('scope-import-status').textContent='';
    renderScope($('scope-physical'),null,{physical:true});renderScope($('scope-model'),null);
  }
  $('fixture-detail').textContent=lesson.fixture?'Synthetic input fixture: '+JSON.stringify(lesson.fixture):'Default deterministic device fixture; no live external hardware.';
  $('input').value=['high','low'].includes(draft?.input)?draft.input:lesson.inputLevel?'high':'low';
  $('lesson').value=id;$('module').textContent='Module '+lesson.module+' · '+modules[lesson.module];
  $('lesson-title').textContent=lesson.title;renderHardware($('hardware'),lesson.hardware);$('physical-build').hidden=lesson.hardware.profile==='none';$('outcome').textContent=lesson.outcome;
  $('explanation').textContent=lesson.explanation;renderChallenge($('challenge'),challengeGuide(lesson));
  $('prev').disabled=lessons.indexOf(lesson)===0;$('next').disabled=lessons.indexOf(lesson)===lessons.length-1;
  chrome?.refresh(id);chrome?.close();
  try{history.replaceState(null,'','?lab='+encodeURIComponent(id));}catch{}
  status('Ready to compile locally.');
}
for(let i=0;i<modules.length;i++){
  const group=lessons.filter(l=>l.module===i);
  if(!group.length)continue;
  const optgroup=document.createElement('optgroup');optgroup.label=i+'. '+modules[i];$('lesson').append(optgroup);
  for(const l of group)optgroup.append(new Option(l.title,l.id));
}
$('lesson').onchange=()=>select($('lesson').value);
$('prev').onclick=()=>select(lessons[lessons.indexOf(lesson)-1]?.id);
$('next').onclick=()=>select(lessons[lessons.indexOf(lesson)+1]?.id);
$('build').onclick=()=>start(true);$('physical-build').onclick=()=>start(false,true);$('start').onclick=()=>start(false);
$('run').onclick=()=>execute(lesson.budget??2000);$('step').onclick=()=>execute(1);
$('cancel').onclick=()=>{const wasRun=!!runner;clear();status(wasRun?'Execution cancelled; rebuild to restart.':'Build cancelled.');};
$('restore').onclick=()=>{source.value=lesson.source;if(lesson.scope)$('scope-waveform').value='square';assembly.value=lesson.assembly??'';pio.value=lesson.pio??'';$('input').value=lesson.inputLevel?'high':'low';$('adc-input').value=lesson.fixture?.adc?.[0]??2048;$('adc-value').value=$('adc-input').value;save();stale=true;clear();status('Restored starter. Build again.');};
for(const editor of [source,assembly,pio])editor.addEventListener('input',()=>{save();stale=true;clear();status('Source changed. Build again.');});
$('adc-input').oninput=()=>{$('adc-value').value=$('adc-input').value;save();stale=true;runner?.postMessage({type:'adc',value:+($('adc-input').value)});$('feedback').textContent='';render();status('Synthetic ADC input changed. Rebuild to resample.',busy||worker?'busy':undefined);};
$('input').onchange=()=>{save();stale=true;runner?.postMessage({type:'input',level:$('input').value==='high'});$('feedback').textContent='';render();status('Input changed. Rebuild for challenge assessment.',busy||worker?'busy':undefined);};
$('scope-waveform').onchange=()=>{save();stale=true;clear();status('Synthetic waveform changed. Build and run to capture it.');};
$('scope-scale').onchange=()=>{render();renderScope($('scope-physical'),importedScope,{physical:true,volts:$('scope-scale').value==='volts'});};
$('scope-import').onclick=()=>{
  try{importedScope=parseSerialCapture($('scope-serial').value);$('scope-import-status').textContent='Imported unverified user-provided serial capture.';}
  catch(e){importedScope=null;$('scope-import-status').textContent=e.message;}
  renderScope($('scope-physical'),importedScope,{physical:true,volts:$('scope-scale').value==='volts'});
};
$('check').onclick=()=>{
  const actual=machine.observed, expected=lesson.challenge.expect;
  // All initial lessons return to the real model-entry hold loop.
  if(!machine.returned){$('feedback').textContent='The program has not returned to the hold loop. Run more instructions before checking.';return;}
  $('feedback').textContent=matches(actual,expected)?'Challenge passed: executed state matches the requested observation.':
    'Not yet. Observed '+Object.keys(expected).map(k=>k+'='+actual[k]).join(', ')+'. Change the program and rebuild.';
};
$('digital-import').onclick=()=>{
  try{
    const capture=parseDigitalSerial($('digital-serial').value);
    renderDigitalCapture($('digital-physical'),capture,{physical:true});
    $('digital-import-status').textContent='Supplied record plotted (not independently verified hardware evidence).';
  }catch(e){renderDigitalCapture($('digital-physical'),null,{physical:true});$('digital-import-status').textContent=e.message;}
};
$('export-project').onclick=()=>{
  try{
    const json=serializeProject(lesson.id,currentDraft()),u=URL.createObjectURL(new Blob([json],{type:'application/json'}));
    const a=document.createElement('a');a.href=u;a.download=lesson.id+'.pico.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
    $('project-status').textContent='Project exported: source, companion editors and virtual inputs.';
  }catch(e){$('project-status').textContent=e.message;}
};
$('import-project').onchange=async()=>{
  const f=$('import-project').files[0];if(!f)return;
  try{
    if(f.size>400000)throw Error('Project file exceeds size limit.');
    const p=parseProject(await f.text());save();
    const {lesson:id,...draft}=p;drafts.set(id,draft);
    try{localStorage.setItem('pico-course:'+id,JSON.stringify(draft));}catch{}
    select(id,true);$('project-status').textContent='Project imported. Build to execute the restored source.';
  }catch(e){$('project-status').textContent='Import failed: '+e.message;}
  finally{$('import-project').value='';}
};

chrome=createLessonChrome({list:rvEntries,current:lesson.id,onSelect:select,host:document.querySelector('main .eyebrow'),before:document.querySelector('label[for=source]'),footer:document.querySelector('footer'),select:$('lesson')});

window.addEventListener('pagehide',()=>{save();stop();runner?.terminate();clearArtifacts();});
const requested=new URLSearchParams(location.search).get('lab');select(lessons.some(l=>l.id===requested)?requested:lessons[0].id,true);
