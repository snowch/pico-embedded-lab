import {reportRunnerStatus as status} from '../shared/runner-status.mjs';
const $=id=>document.getElementById(id),src=$('source');
let starter='',worker=null,timeout=null,urls=[];

function stop(){worker?.terminate();worker=null;clearTimeout(timeout);$('cancel').disabled=true;}
function clear(){
  for(const url of urls)URL.revokeObjectURL(url);
  urls=[];
  for(const id of ['uf2','elf','object','download-source'])$(id).removeAttribute('href');
  $('artifacts').hidden=true;$('inspection').textContent='';$('diagnostics').hidden=true;$('diagnostics').textContent='';
}
function failure(msg,unavailable=false){stop();clear();status('Build failed.',unavailable?'unavailable':'ready');$('diagnostics').textContent=msg;$('diagnostics').hidden=false;}
function download(id,bytes,type='application/octet-stream'){
  const url=URL.createObjectURL(new Blob([bytes],{type}));urls.push(url);$(id).href=url;
}
function changed(){try{localStorage.setItem('pico-physical-source',src.value);}catch{}stop();clear();status('Build the edited source to generate new artifacts.');}
$('build').onclick=()=>{
  stop();clear();const builtSource=src.value;status('Building physical-target firmware locally with GNU WebAssembly…','busy');
  let w;
  try{w=new Worker('./build-worker.js');}catch(e){failure(e.message,true);return;}
  worker=w;$('cancel').disabled=false;timeout=setTimeout(()=>{if(worker===w)failure('Build timed out.',true);},30000);
  w.onerror=e=>{if(worker===w)failure(e.message,true);};
  w.onmessage=({data})=>{
    if(worker!==w)return;
    if(data.error){failure(data.error,Boolean(data.errorKind));return;}
    stop();
    download('uf2',data.firmware);download('elf',data.elf);download('object',data.object);
    download('download-source',data.assembledSource,'text/plain');
    $('inspection').textContent=data.inspection;$('artifacts').hidden=false;
    $('diagnostics').textContent=data.diagnostics;$('diagnostics').hidden=!data.diagnostics;
    status('Physical-target artifacts built. Board execution unverified.','ready');
  };
  w.postMessage(builtSource);
};
$('cancel').onclick=()=>{stop();clear();status('Build cancelled.');};
$('restore').onclick=()=>{src.value=starter;changed();src.focus();};
src.addEventListener('input',changed);
window.addEventListener('pagehide',()=>{stop();clear();});
try{
  const r=await fetch('./program.S');if(!r.ok)throw Error('Starter unavailable');
  starter=await r.text();let draft;try{draft=localStorage.getItem('pico-physical-source');}catch{}src.value=draft??starter;src.disabled=$('build').disabled=$('restore').disabled=false;
  status('Ready to build locally.');
}catch(e){status(e.message,'unavailable');}
