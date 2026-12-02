import {lessons,modules,observe,matches} from './lessons.mjs';
import {startup} from './build-c.mjs';
const $=id=>document.getElementById(id),source=$('source'),assembly=$('assembly');
let lesson=lessons[0],machine=null,worker=null,timeout=null,generation=0,fault=false,urls=[];
const drafts=new Map();
const status=t=>{$('status').textContent=t;};
const hex=n=>'0x'+(n>>>0).toString(16).padStart(8,'0');
function stop(){worker?.terminate();worker=null;clearTimeout(timeout);$('cancel').disabled=true;}
function clearArtifacts(){urls.forEach(u=>URL.revokeObjectURL(u));urls=[];$('artifact-panel').hidden=true;for(const id of ['object','elf','source-download'])$(id).removeAttribute('href');}
function clear(){generation++;stop();machine=null;fault=false;clearArtifacts();$('diagnostics').hidden=true;$('diagnostics').textContent='';$('feedback').textContent='';render();}
function render(){
  const m=machine,o=m?observe(m):null;
  $('result').textContent=o?hex(o.result):'—';$('out').textContent=o?hex(o.out):'—';
  $('oe').textContent=o?'SIO OE '+hex(o.oe):'Not built';
  $('led').classList.toggle('on',!!o?.led);$('led').setAttribute('aria-label',o?.led?'LED on':'LED off');$('led-label').textContent=o?.led?'ON':'OFF';
  const d=m?.bus.devices;
  $('device-detail').textContent=d?'ADC result '+o.adc+' · PWM programmed duty '+o.pwmDuty/10+'%\nUART TX: '+JSON.stringify(o.uartTx)+'\nI²C transactions: '+o.i2cTransactions+' · abort: '+o.i2cAbort+'\nSPI transactions: '+o.spiTransactions:'Not built';
  const samples=d?.pwm[4].history??[];
  $('pwm-wave').toggleAttribute('hidden',!samples.length);
  $('pwm-line').setAttribute('points',samples.flatMap((v,i)=>[i*5+','+(v?8:42),(i+1)*5+','+(v?8:42)]).join(' '));
  $('model-detail').textContent=m?'Executed '+m.steps+' instructions · modeled timer ticks '+m.bus.ticks:'Build a program to inspect the state.';
  $('registers').textContent=m?['PC '+hex(m.pc),...Array.from(m.reg,(r,i)=>'x'+String(i).padStart(2,'0')+' '+hex(r))].join('\n'):'Not built';
  $('trace').textContent=m?.trace.length?m.trace.map(t=>hex(t.pc)+' · '+hex(t.address)+' = '+hex(t.value)+'\n  '+t.field+' → '+hex(t.result)).join('\n'):'No writes yet';
  $('step').disabled=$('run').disabled=$('check').disabled=!m||!!worker||fault;
}
function execute(count){
  if(!machine||fault)return;
  try{machine.run(count);status('Paused after '+machine.steps+' instructions.');}
  catch(e){fault=true;status('Execution stopped: '+e.message);}
  render();
}
function download(id,data,type){const u=URL.createObjectURL(new Blob([data],{type}));urls.push(u);$(id).href=u;}
function start(run){
  clear();const revision=generation, text=source.value, asm=assembly.value;
  status('Compiling C with TinyCC and GNU tools in WebAssembly…');
  const w=new Worker('./build-worker.js');worker=w;$('cancel').disabled=false;
  const failure=msg=>{if(worker!==w)return;stop();status('Build failed.');$('diagnostics').textContent=msg;$('diagnostics').hidden=false;render();};
  timeout=setTimeout(()=>failure('Build timed out.'),30000);
  w.onerror=e=>failure(e.message);
  w.onmessage=async({data})=>{
    if(worker!==w)return;
    if(data.error){failure(data.error);return;}
    stop();
    try{
      const {BoardMachine}=await import('../board-machine.mjs');if(revision!==generation)return;
      machine=new BoardMachine(data.elf);machine.setInput(3,$('input').value==='high');
      machine.bus.devices.configure(lesson.fixture);
      if(lesson.adcInput)machine.bus.devices.fixture.adc=[+($('adc-input').value),...machine.bus.devices.fixture.adc.slice(1)];
      download('object',data.object,'application/octet-stream');download('elf',data.elf,'application/octet-stream');download('source-download',text,'text/plain');
      $('inspection').textContent=data.inspection;$('artifact-panel').hidden=false;
      $('diagnostics').textContent=data.diagnostics;$('diagnostics').hidden=!data.diagnostics;
      status('Built actual RV32 ELF. Paused at entry.');if(run)execute(lesson.budget??2000);else render();
    }catch(e){if(revision!==generation)return;machine=null;status(e.message);render();}
  };
  w.postMessage({source:text,assembly:asm});
}
function save(){drafts.set(lesson.id,{source:source.value,assembly:assembly.value});try{localStorage.setItem('pico-course:'+lesson.id,JSON.stringify(drafts.get(lesson.id)));}catch{}}
function select(id,initial=false){
  const next=lessons.find(l=>l.id===id);if(!next)return;
  if(!initial)save();clear();lesson=next;
  let draft=drafts.get(id);if(!draft)try{draft=JSON.parse(localStorage.getItem('pico-course:'+id));}catch{}
  source.value=typeof draft?.source==='string'?draft.source:lesson.source;
  assembly.value=typeof draft?.assembly==='string'?draft.assembly:lesson.assembly??'';
  $('assembly-panel').hidden=!lesson.assembly;$('input-panel').hidden=!lesson.input;
  $('adc-panel').hidden=!lesson.adcInput;
  $('adc-input').value=lesson.fixture?.adc?.[0]??2048;$('adc-value').value=$('adc-input').value;
  $('device-panel').hidden=lesson.module<4;
  $('fixture-detail').textContent=lesson.fixture?'Synthetic input fixture: '+JSON.stringify(lesson.fixture):'Default deterministic device fixture; no live external hardware.';
  $('input').value=lesson.inputLevel?'high':'low';
  $('lesson').value=id;$('module').textContent='Module '+lesson.module+' · '+modules[lesson.module-1];
  $('lesson-title').textContent=lesson.title;$('outcome').textContent=lesson.outcome;
  $('explanation').textContent=lesson.explanation;$('challenge').textContent='Try it: '+lesson.challenge.task;
  $('prev').disabled=lessons.indexOf(lesson)===0;$('next').disabled=lessons.indexOf(lesson)===lessons.length-1;
  for(const a of $('module-nav').querySelectorAll('a')){if(a.dataset.lesson===id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
  try{history.replaceState(null,'','?lab='+encodeURIComponent(id));}catch{}
  status('Ready to compile locally.');
}
for(let i=0;i<modules.length;i++){
  const group=lessons.filter(l=>l.module===i+1);
  if(!group.length)continue;
  const optgroup=document.createElement('optgroup');optgroup.label=(i+1)+'. '+modules[i];$('lesson').append(optgroup);
  const heading=document.createElement('p');heading.className='module-heading';heading.textContent=optgroup.label;$('module-nav').append(heading);
  const ul=document.createElement('ul');ul.className='module-links';$('module-nav').append(ul);
  for(const l of group){const option=new Option(l.title,l.id);optgroup.append(option);const li=document.createElement('li'),a=document.createElement('a');a.href='?lab='+encodeURIComponent(l.id);a.dataset.lesson=l.id;a.textContent=l.title;a.onclick=e=>{e.preventDefault();select(l.id);};li.append(a);ul.append(li);}
}
$('lesson').onchange=()=>select($('lesson').value);
$('prev').onclick=()=>select(lessons[lessons.indexOf(lesson)-1]?.id);
$('next').onclick=()=>select(lessons[lessons.indexOf(lesson)+1]?.id);
$('build').onclick=()=>start(true);$('start').onclick=()=>start(false);
$('run').onclick=()=>execute(lesson.budget??2000);$('step').onclick=()=>execute(1);
$('cancel').onclick=()=>{clear();status('Build cancelled.');};
$('restore').onclick=()=>{source.value=lesson.source;assembly.value=lesson.assembly??'';save();clear();status('Restored starter. Build again.');};
for(const editor of [source,assembly])editor.addEventListener('input',()=>{save();clear();status('Source changed. Build again.');});
$('adc-input').oninput=()=>{$('adc-value').value=$('adc-input').value;if(machine?.bus.devices)machine.bus.devices.fixture.adc[0]=+($('adc-input').value);$('feedback').textContent='Synthetic ADC input changed. Rebuild to resample.';};
$('input').onchange=()=>{machine?.setInput(3,$('input').value==='high');$('feedback').textContent='Input changed. Rebuild for programs that have already returned.';};
$('check').onclick=()=>{
  const actual=observe(machine), expected=lesson.challenge.expect;
  // All initial lessons return to the real model-entry hold loop.
  if(machine.pc!==0x20000008){$('feedback').textContent='The program has not returned to the hold loop. Run more instructions before checking.';return;}
  $('feedback').textContent=matches(actual,expected)?'Challenge passed: executed state matches the requested observation.':
    'Not yet. Observed '+Object.keys(expected).map(k=>k+'='+actual[k]).join(', ')+'. Change the program and rebuild.';
};
$('startup').textContent=startup;
window.addEventListener('pagehide',()=>{save();stop();clearArtifacts();});
const requested=new URLSearchParams(location.search).get('lab');select(lessons.some(l=>l.id===requested)?requested:lessons[0].id,true);
