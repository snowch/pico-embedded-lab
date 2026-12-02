import {RP2350,hex} from './rp2350.mjs';
import {demo} from './demo.mjs';
const $=id=>document.getElementById(id);
const src=$('source');src.value=demo;
let machine=null,worker=null,timeout=null;
function state(text){$('status').textContent=text;}
function render(){
  const m=machine;
  $('cpu').textContent=m?.last?.kind||'Not executed';
  $('out').textContent=hex(m?.out||0);
  $('oe').textContent=m&&(m.oe&(1<<25))?'GPIO 25 output enabled':'GPIO 25 output disabled';
  $('led').classList.toggle('on',!!m?.led);
  $('led').setAttribute('aria-label',m?.led?'LED on':'LED off');
  $('led-label').textContent=m?.led?'ON':'OFF';
  $('registers').textContent=m?['PC '+hex(m.pc),'Instructions '+m.steps,...[0,2,5,6,7,10,11].map(i=>'x'+i+'  '+hex(m.reg[i]))].join('\n'):'Not built';
  $('trace').textContent=m?.trace.length?m.trace.map(t=>hex(t.address)+'  '+t.op+' '+hex(t.value)+'\n  '+t.field+' = '+hex(t.result)).join('\n'):'No writes yet';
  $('step').disabled=$('run').disabled=!m||!!worker;
}
function execute(count){if(!machine)return;try{machine.run(count);state('Paused after '+machine.steps+' instructions. Run more or single-step.');}catch(e){state('Execution stopped: '+e.message);machine=null; $('step').disabled=$('run').disabled=true;return;}render();}
function clearWorker(){worker?.terminate();worker=null;clearTimeout(timeout);}
function start(run){
  clearWorker();machine=null;render();$('diagnostics').hidden=true;
  state('Compiling with GNU assembler and linker in WebAssembly…');
  const w=new Worker('./build-worker.js');worker=w;
  const fail=msg=>{if(worker!==w)return;clearWorker();state(msg);render();};
  w.onerror=e=>fail('Build worker failed: '+e.message);
  timeout=setTimeout(()=>fail('Build timed out. Try again.'),30000);
  w.onmessage=({data})=>{
    if(worker!==w)return;clearWorker();
    if(data.error){state('Build failed.');$('diagnostics').textContent=data.error;$('diagnostics').hidden=false;return;}
    try{machine=new RP2350(data.elf);state('Built actual ELF32. Paused at entry.');if(run)execute(2000);else render();}
    catch(e){state(e.message);machine=null;render();}
  };
  w.postMessage(src.value);
}
$('build').onclick=()=>start(true);$('start').onclick=()=>start(false);
$('step').onclick=()=>execute(1);$('run').onclick=()=>execute(2000);
src.addEventListener('input',()=>{clearWorker();machine=null;render();state('Source changed. Build to execute the new program.');});
render();
