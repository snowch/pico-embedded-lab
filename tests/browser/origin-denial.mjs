// Real static-server proxy used only by browser qualification tests. A separate
// origin per test lets us deny requests from the service worker as well as the
// page, independently of Playwright's emulated offline state.
import {test as base,expect} from '@playwright/test';
import http from 'node:http';
const optionalUpdatePaths=new Set(['/sw.js','/release-manifest.js']);
export const test=base.extend({
  originPrefix:['',{option:true}],
  originGate:async({baseURL,context,originPrefix},use,info)=>{
    let denied=false;const blocked=[],served=[];
    const server=http.createServer((req,res)=>{
      if(denied){
        blocked.push({path:req.url,method:req.method,status:503});
        res.writeHead(503,{'Content-Type':'text/plain','Cache-Control':'no-store'}).end('Test origin unavailable');return;
      }
      if(!req.url.startsWith('/')||req.url.startsWith('//')){res.writeHead(400).end();return;}
      served.push(req.url);
      if(originPrefix&&!req.url.startsWith(originPrefix+'/')){res.writeHead(404).end();return;}
      const upstream=http.get(baseURL+req.url.slice(originPrefix.length),r=>{
        // No browser HTTP cache may substitute for the verified CacheStorage.
        res.writeHead(r.statusCode,{...r.headers,'cache-control':'no-store'});r.pipe(res);
      });
      upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end();});
    });
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
    const origin='http://127.0.0.1:'+server.address().port;
    const outsideOriginRequests=[];
    const observe=request=>{if(denied&&/^https?:/.test(request.url())&&new URL(request.url()).origin!==origin)outsideOriginRequests.push(request.url());};
    context.on('request',observe);
    let servedBeforeDenial=null;
    try{
      await use({
        url:path=>new URL(originPrefix+path,origin).href,
        deny(){if(denied)throw Error('Origin already denied');servedBeforeDenial=served.length;denied=true;}
      });
    }finally{
      context.off('request',observe);
      server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
      const requiredAssetAttempts=blocked.filter(r=>!optionalUpdatePaths.has(r.path.slice(originPrefix.length)));
      await info.attach('origin-denial-evidence.json',{body:JSON.stringify({commit:process.env.GITHUB_SHA??'local',
        originDenied:denied,servedBeforeDenial,servedAfterDenial:denied?served.length-servedBeforeDenial:null,
        optionalUpdatePaths:[...optionalUpdatePaths],blocked,requiredAssetAttempts,outsideOriginRequests,physicalBoardTested:false},null,2),contentType:'application/json'});
      if(info.status!=='skipped'){
        expect(denied,'Origin denial must be enabled after verified installation').toBe(true);
        expect(served.length-servedBeforeDenial,'No successful origin response after denial').toBe(0);
        expect(requiredAssetAttempts,'No required asset fallback, including service-worker fetches').toEqual([]);
        expect(outsideOriginRequests,'No requests outside the controlled origin during execution').toEqual([]);
      }
    }
  }
});
export {expect};
