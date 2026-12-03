import {test,expect} from '@playwright/test';
import {editorValue} from './editors.mjs';
import http from 'node:http';

// Deliberately abort real tool-module resource requests, not compiler outputs or
// model snapshots. The subsequent successful build still uses the actual tool.
test('aborted compiler module is recovered by one fresh worker; invalid code is not retried',async({page,context})=>{
  test.setTimeout(90000);
  let requests=0;
  await context.route('**/vendor/compiler/tcc-rv32.mjs',async route=>{
    requests++;
    if(requests===1)await route.abort('aborted');
    else await route.continue();
  });
  await page.goto('/course/?lab=multicore-reduce');
  await page.getByRole('button',{name:'Build & run'}).click();
  await expect(page.locator('#status')).toContainText('Paused after',{timeout:35000});
  await expect(page.locator('#build-recovery')).toContainText('recovered on the second attempt');
  await expect(page.locator('#reference-results')).toContainText('26 @');
  await expect(page.locator('#result')).toHaveText('0x00000024');
  expect(requests).toBe(2);
  const editor=page.getByRole('textbox',{name:'Editable C program'});
  await editor.fill((await editorValue(page))+'\nnot valid C;');
  await page.getByRole('button',{name:'Build & run'}).click();
  await expect(page.locator('#status')).toHaveText('Build failed.',{timeout:35000});
  await expect(page.locator('#diagnostics')).toBeVisible();
  await expect(page.locator('#build-recovery')).toBeHidden();
  await expect(page.getByRole('button',{name:'Check challenge'})).toBeDisabled();
  expect(requests).toBe(3);
});

test('missing offline compiler module fails honestly after one retry and repair restores actual execution',async({page,context,baseURL},info)=>{
  test.skip(info.project.name!=='desktop-light','Cache lifecycle regression runs once.');
  test.setTimeout(120000);
  // Use a dedicated local origin that can deny EVERY network fetch, including
  // the service worker process (not just the page's emulated offline setting).
  // Reuse the actual static test server for all successful responses.
  let available=true;const denied=[];
  const origin=http.createServer((req,res)=>{
    if(!available){denied.push(req.url);res.writeHead(503,{'Content-Type':'text/plain','Cache-Control':'no-store'}).end('Test origin disconnected');return;}
    const upstream=http.get(baseURL+req.url,r=>{
      res.writeHead(r.statusCode,{...r.headers,'cache-control':'no-store'});r.pipe(res);
    });
    upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end();});
  });
  await new Promise(resolve=>origin.listen(0,'127.0.0.1',resolve));
  try{
    const url='http://127.0.0.1:'+origin.address().port+'/course/?lab=multicore-reduce';
    await page.goto(url);
    const open=page.getByRole('button',{name:'App status and offline access'}),prepare=page.getByRole('button',{name:'Prepare offline use'}),close=page.locator('#offline-dialog').getByRole('button',{name:'Close'});
    await open.click();await prepare.click();await expect(page.locator('#offline-status')).toContainText('Offline ready',{timeout:30000});
    await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await close.click();
    const removed=await page.evaluate(async()=>{
      let removed=false;
      for(const name of await caches.keys())if(name.startsWith('pico-lab:')){
        const cache=await caches.open(name);removed=await cache.delete(new URL('/vendor/compiler/tcc-rv32.mjs',location.href))||removed;
      }
      return removed;
    });expect(removed).toBe(true);
    available=false;await context.setOffline(true);await page.reload();
    await page.getByRole('button',{name:'Build & run'}).click();
    await expect(page.locator('#status')).toHaveText('Build failed.',{timeout:35000});
    await expect(page.locator('#diagnostics')).toContainText('tcc-rv32.mjs');
    await expect(page.locator('#build-recovery')).toContainText('retry also failed');
    await expect(page.locator('#result')).toHaveText('—');await expect(page.getByRole('button',{name:'Check challenge'})).toBeDisabled();
    expect(denied.filter(path=>path==='/vendor/compiler/tcc-rv32.mjs')).toHaveLength(2);
    available=true;await context.setOffline(false);await open.click();await prepare.click();
    await expect(page.locator('#offline-status')).toContainText('Offline ready',{timeout:30000});await close.click();
    const before=denied.length;available=false;await context.setOffline(true);await page.reload();
    await page.getByRole('button',{name:'Build & run'}).click();
    await expect(page.locator('#status')).toContainText('Paused after',{timeout:35000});
    await expect(page.locator('#build-recovery')).toBeHidden();
    await expect(page.locator('#result')).toHaveText('0x00000024');
    await expect(page.locator('#reference-results')).toContainText('26 @');
    expect(denied.slice(before).filter(path=>!['/sw.js','/release-manifest.js'].includes(path))).toEqual([]);
    await info.attach('origin-denied-requests.json',{body:JSON.stringify(denied),contentType:'application/json'});
  }finally{
    await context.setOffline(false);
    origin.closeAllConnections();await new Promise(resolve=>origin.close(resolve));
  }
});

// A cancelled recovery must not publish old worker results or retain a retry.
test('cancelling the retry invalidates its worker and a fresh build succeeds',async({page,context},info)=>{
  test.skip(info.project.name!=='desktop-light','Cancellation race regression runs once.');
  test.setTimeout(90000);
  let requests=0,unblock;const held=new Promise(resolve=>unblock=resolve);
  const path='**/vendor/compiler/tcc-rv32.mjs';
  await context.route(path,async route=>{
    requests++;
    if(requests===1){await route.abort('aborted');return;}
    if(requests===2){await held;try{await route.abort('aborted');}catch{};return;}
    await route.continue();
  });
  try{
    await page.goto('/course/?lab=multicore-reduce');
    const build=page.getByRole('button',{name:'Build & run'}),cancel=page.getByRole('button',{name:'Cancel'});
    await build.click();await expect.poll(()=>requests).toBe(2);
    await expect(page.locator('#build-recovery')).toContainText('Retrying once');
    await cancel.click();unblock();
    await expect(page.locator('#status')).toHaveText('Build cancelled.');
    await expect(page.locator('#build-recovery')).toBeHidden();
    await expect(page.locator('#result')).toHaveText('—');
    await build.click();await expect(page.locator('#status')).toContainText('Paused after',{timeout:35000});
    await expect(page.locator('#result')).toHaveText('0x00000024');
    expect(requests).toBe(3);await expect(page.locator('#build-recovery')).toBeHidden();
  }finally{unblock();await context.unroute(path);}
});
