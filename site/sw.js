// Only installed at the learner's explicit request. Install is all-or-nothing.
importScripts('./release-manifest.js');
const {version,assets,total}=self.RELEASE;
const base=new URL(self.registration.scope);
const prefix='pico-lab:'+base.pathname+':',name=prefix+version;
const url=path=>new URL(path,base).href;
async function fetchAsset(path){
  const req=new Request(url(path),{credentials:'same-origin',cache:'reload',integrity:assets[path]});
  const response=await fetch(req);
  if(!response.ok)throw Error('Offline asset unavailable: '+path);
  return response;
}
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(name);
    try{
      // Bound simultaneous downloads; verify every response against the release manifest.
      const paths=Object.keys(assets);
      for(let i=0;i<paths.length;i+=4)await Promise.all(paths.slice(i,i+4).map(async p=>cache.put(url(p),await fetchAsset(p))));
    }catch(e){await caches.delete(name);throw e;}
  })());
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==name)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('message',event=>{
  if(!['release','repair'].includes(event.data))return;
  event.waitUntil((async()=>{
    const port=event.ports[0];
    try{
      const cache=await caches.open(name);
      const keys=new Set((await cache.keys()).map(r=>r.url));
      const missing=Object.keys(assets).filter(p=>!keys.has(url(p)));
      if(event.data==='repair'){
        for(let i=0;i<missing.length;i+=4)await Promise.all(missing.slice(i,i+4).map(async p=>cache.put(url(p),await fetchAsset(p))));
      }
      port?.postMessage({version,total,ready:event.data==='repair'||missing.length===0,missing:missing.length});
    }catch(e){port?.postMessage({version,total,ready:false,error:String(e.message||e)});}
  })());
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const request=new URL(event.request.url);
  if(request.origin!==base.origin||!request.pathname.startsWith(base.pathname))return;
  let path=request.pathname.slice(base.pathname.length);
  if(!path||path.endsWith('/'))path+='index.html';
  if(!Object.hasOwn(assets,path))return; // no cross-origin or giant source archive interception
  event.respondWith((async()=>{
    const cache=await caches.open(name);
    const cached=await cache.match(url(path));
    // Missing/evicted assets are fetched only with matching release integrity.
    if(cached)return cached;
    try{const response=await fetchAsset(path);await cache.put(url(path),response.clone());return response;}
    catch{return new Response('The offline release is incomplete. Reconnect and prepare offline use again.',{status:503,headers:{'Content-Type':'text/plain'}});}
  })());
});
