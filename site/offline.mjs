const root=new URL('./',import.meta.url);
const panel=document.createElement('section');panel.className='notice';
panel.innerHTML='<strong>Offline use</strong><p>Optional: save the complete lab runtime and tools to this browser (about 14 MiB). Toolchain source archives remain online. Your drafts are stored locally where supported.</p><button type="button" id="offline-save">Prepare offline use</button><p id="offline-status" aria-live="polite"></p>';
document.querySelector('footer')?.before(panel);
const button=panel.querySelector('button'),status=panel.querySelector('#offline-status');
if(!('serviceWorker' in navigator)){button.disabled=true;status.textContent='Offline caching is unavailable in this browser or context.';}
else{
  async function ready(reg,repair=false){
    const w=reg.active;if(!w)return false;
    const channel=new MessageChannel();
    const result=new Promise(resolve=>{const timer=setTimeout(()=>resolve(null),repair?30000:3000);channel.port1.onmessage=e=>{clearTimeout(timer);resolve(e.data);};});
    w.postMessage(repair?'repair':'release',[channel.port2]);
    const data=await result;if(!data?.ready){status.textContent='Offline cache incomplete. Reconnect and prepare offline use again.';return false;}
    status.textContent='Offline ready · release '+data.version.slice(0,8)+' · '+Math.ceil(data.total/1024/1024)+' MiB cached. You may disconnect.';return true;
  }
  navigator.serviceWorker.getRegistration(root.href).then(reg=>{if(reg?.active)ready(reg);}).catch(()=>{});
  button.onclick=async()=>{
    button.disabled=true;status.textContent='Downloading and verifying offline release…';
    try{
      if(!navigator.onLine){
        const existing=await navigator.serviceWorker.getRegistration(root.href);
        if(existing&&await ready(existing))return;
        throw Error('Connect to the internet for the initial or missing assets');
      }
      const reg=await navigator.serviceWorker.register(new URL('sw.js',root),{scope:root.pathname,updateViaCache:'none'});
      if(reg.installing){
        const installing=reg.installing;
        await new Promise((resolve,reject)=>{const check=()=>{if(installing.state==='redundant')reject(Error('Offline installation failed'));else if(['installed','activating','activated'].includes(installing.state))resolve();};installing.addEventListener('statechange',check);check();});
      }
      if(reg.waiting&&reg.active){status.textContent='New offline release downloaded. Close other lab tabs and reopen to activate it.';return;}
      await navigator.serviceWorker.ready;
      if(!await ready(reg,true))throw Error('Offline verification did not complete');
    }catch(e){status.textContent='Offline preparation failed: '+e.message+'. Reconnect and retry.';}
    finally{button.disabled=false;}
  };
}
