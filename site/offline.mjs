import {setupShell,dialog,decorateHeader} from './shared/shell.mjs';
const root=new URL('./',import.meta.url);
setupShell();
const panel=dialog('App status and offline access','offline-dialog');
const content=document.createElement('section');
content.innerHTML='<p id="app-status-summary">Save the complete lab runtime, lessons, fonts, editor and tools to this browser. Toolchain source archives remain online. Drafts are stored locally where supported.</p><button type="button" id="offline-save">Prepare offline use</button><p id="offline-status" aria-live="polite">Not yet verified. Prepare offline use while connected.</p><div id="app-status-details"></div>';
panel.append(content);
const trigger=document.getElementById('app-status-open');trigger.onclick=()=>panel.showModal();
let operation=0;const badge=state=>{trigger.dataset.offlineState=state;};
decorateHeader();
const button=panel.querySelector('#offline-save'),status=panel.querySelector('#offline-status');
if(!('serviceWorker' in navigator)){badge('unavailable');button.disabled=true;status.textContent='Offline caching is unavailable in this browser or context.';}
else{
  async function ready(reg,repair=false,ticket=operation){
    const w=reg.active;if(!w){if(ticket===operation){badge('unavailable');status.textContent='Offline cache unavailable. Reconnect and prepare offline use again.';}return false;}
    const channel=new MessageChannel();
    const result=new Promise(resolve=>{const timer=setTimeout(()=>resolve(null),repair?30000:3000);channel.port1.onmessage=e=>{clearTimeout(timer);resolve(e.data);};});
    w.postMessage(repair?'repair':'release',[channel.port2]);
    const data=await result;if(ticket!==operation)return false;if(!data?.ready){badge('unavailable');status.textContent='Offline cache incomplete. Reconnect and prepare offline use again.';return false;}
    badge('saved');status.textContent='Offline ready · release '+data.version.slice(0,8)+' · '+Math.ceil(data.total/1024/1024)+' MiB cached. You may disconnect.';return true;
  }
  const initial=operation;
  navigator.serviceWorker.getRegistration(root.href).then(reg=>{if(reg?.active&&initial===operation){badge('busy');status.textContent='Checking offline release…';ready(reg,false,initial);}}).catch(()=>{});
  trigger.addEventListener('click',()=>{if(!button.disabled){
    const verify=++operation;badge('busy');status.textContent='Checking offline release…';
    navigator.serviceWorker.getRegistration(root.href).then(reg=>{if(verify!==operation)return;if(reg?.waiting&&reg.active){
      badge('update');status.textContent='New offline release downloaded. Close other lab tabs and reopen to activate it.';
    }else if(reg?.active)ready(reg,false,verify);else{badge('neutral');status.textContent='Not yet verified. Prepare offline use while connected.';}}).catch(()=>{if(verify===operation){badge('unavailable');status.textContent='Offline cache could not be checked. Reconnect and prepare offline use again.';}});
  }});
  button.onclick=async()=>{
    const ticket=++operation;button.disabled=true;badge('busy');status.textContent='Downloading and verifying offline release…';
    try{
      if(!navigator.onLine){
        const existing=await navigator.serviceWorker.getRegistration(root.href);
        if(existing&&await ready(existing,false,ticket))return;
        throw Error('Connect to the internet for the initial or missing assets');
      }
      const reg=await navigator.serviceWorker.register(new URL('sw.js',root),{scope:root.pathname,updateViaCache:'none'});
      if(reg.installing){
        const installing=reg.installing;
        await new Promise((resolve,reject)=>{const check=()=>{if(installing.state==='redundant')reject(Error('Offline installation failed'));else if(['installed','activating','activated'].includes(installing.state))resolve();};installing.addEventListener('statechange',check);check();});
      }
      if(reg.waiting&&reg.active){badge('update');status.textContent='New offline release downloaded. Close other lab tabs and reopen to activate it.';return;}
      await navigator.serviceWorker.ready;
      if(!await ready(reg,true,ticket))throw Error('Offline verification did not complete');
    }catch(e){badge('unavailable');status.textContent='Offline preparation failed: '+e.message+'. Reconnect and retry.';}
    finally{button.disabled=false;}
  };
}
