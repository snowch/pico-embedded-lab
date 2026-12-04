import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {test as originTest} from './origin-denial.mjs';
import {wired} from '../wiring-contract.mjs';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {lessons} from '../../site/course/lessons.mjs';
import {editorValue} from './editors.mjs';

test('all 22 wired screens expose legible keyboard-accessible diagrams and exact connection tables',async({page},info)=>{
  test.setTimeout(120000);
  const records=[];
  for(const [id,rows] of Object.entries(wired)){
    const start=performance.now();
    await page.goto(id.startsWith('baseline:')?'/assembly/?profile=input':'/course/?lab='+id);
    const h=page.locator('#hardware'),pre=h.locator('pre');
    await expect(h.getByRole('heading',{name:'Hardware needed'})).toBeVisible();
    await expect(pre).toBeVisible();
    await expect(pre).toHaveAttribute('aria-label',/.+/);
    await expect(pre).toHaveAttribute('tabindex','0');
    const diagram=await pre.textContent();
    if(id==='button-c'||id==='pio-input'||id==='baseline:input'){
      expect(diagram).toMatch(/3V3\(OUT\) pin 36/);expect(diagram).toMatch(/GPIO3 pin 5.*10 kΩ.*GND pin 3/);
    }else if(id==='counter'||id==='traffic-state'){
      expect(diagram).toMatch(/GPIO pin.*330 Ω.*LED anode/);expect(diagram).toMatch(/LED cathode.*GND pin 3/);
    }else if(['adc-one-shot','adc-scale','photo-threshold','scope-buffer'].includes(id)){
      expect(diagram).toMatch(/3V3\(OUT\) pin 36/);expect(diagram).toMatch(/AGND pin 33/);expect(diagram).toMatch(/wiper.*1 kΩ.*ADC pin/);
    }else if(['scope-poll','scope-dma'].includes(id)){
      expect(diagram).toMatch(/GP15\/pin 20 PWM.*1 kΩ.*GP26\/pin 31 ADC0/);expect(diagram).toMatch(/2.2 kΩ[\s\S]*AGND\/pin 33/);
    }else{
      for(const [signal,pin] of rows.filter(([signal])=>signal.includes('GPIO'))) {
        const gp=signal.match(/GPIO(\d+)/)[1];
        expect(diagram).toMatch(new RegExp('GP'+gp+'\\s*\\/\\s*pin '+pin+'\\b'));
      }
    }
    await expect(h.getByRole('columnheader')).toHaveText(['Signal','Header pin','Connect to']);
    expect(await h.locator('tbody tr').evaluateAll(rs=>rs.map(r=>Array.from(r.cells,c=>c.textContent)))).toEqual(rows);
    for(const cell of await h.locator('tbody td').all()){
      expect(await cell.evaluate(e=>{const b=e.getBoundingClientRect(),r=document.createRange();r.selectNodeContents(e);return [...r.getClientRects()].every(t=>t.left>=b.left-1&&t.right<=b.right+1&&t.top>=b.top-1&&t.bottom<=b.bottom+1);}),id+' cell text bounds').toBe(true);
    }
    const geometry=await pre.evaluate(e=>({scroll:e.scrollWidth,client:e.clientWidth,width:e.getBoundingClientRect().width,overflow:getComputedStyle(e).overflowX,font:parseFloat(getComputedStyle(e).fontSize)}));
    expect(geometry.font).toBeGreaterThanOrEqual(12);
    expect(['auto','scroll']).toContain(geometry.overflow);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id+' page overflow').toBe(true);
    // Focus from actual keyboard order, then test the scroll region itself.
    await pre.focus();await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');
    await expect(pre).toBeFocused();
    if(geometry.scroll>geometry.client){
      await page.keyboard.press('End');await page.keyboard.press('ArrowRight');
      await expect.poll(()=>pre.evaluate(e=>e.scrollLeft)).toBeGreaterThan(0);
      await page.keyboard.press('Home');await pre.evaluate(e=>e.scrollLeft=0);
    }
    const audit=await new AxeBuilder({page}).include('#hardware').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
    expect(audit.violations,id+' accessibility').toEqual([]);
    await h.screenshot({path:info.outputPath(id.replace(':','-')+'.png')});
    records.push({id,geometry,elapsedMs:Math.round(performance.now()-start)});
  }
  await info.attach('wired-layout.json',{body:JSON.stringify({project:info.project.name,physicalBoardTested:false,records},null,2),contentType:'application/json'});
});

originTest.use({originPrefix:'/pico-embedded-lab'});
originTest('real favicon and representative artifact downloads survive prefix and origin-denied offline reload',async({page,context,originGate},info)=>{
  originTest.skip(info.project.name!=='desktop-light','Artifact byte audit runs once; wired layout runs every project.');
  originTest.setTimeout(180000);
  const records=[],iconRecords=[];
  const hash=b=>createHash('sha256').update(b).digest('hex');
  const icon=async route=>{
    await page.goto(originGate.url(route));
    const link=page.locator('link[rel="icon"]');
    await expect(link).toHaveAttribute('type','image/svg+xml');
    const observed=await link.evaluate(async e=>{
      const r=await fetch(e.href),b=await r.arrayBuffer(),img=new Image();img.src=e.href;await img.decode();
      return {url:e.href,status:r.status,type:r.headers.get('content-type'),bytes:Array.from(new Uint8Array(b)),width:img.naturalWidth,height:img.naturalHeight};
    });
    expect(observed.url).toBe(originGate.url('/favicon.svg'));
    expect(observed.status).toBe(200);expect(observed.type).toContain('image/svg+xml');expect(observed.width).toBeGreaterThan(0);
    expect(Buffer.from(observed.bytes)).toEqual(await readFile('site/favicon.svg'));
    iconRecords.push({route,status:observed.status,type:observed.type,sha256:hash(Buffer.from(observed.bytes))});
  };
  const release=JSON.parse((await readFile('site/release-manifest.js','utf8')).replace(/^self.RELEASE=/,'').trim().replace(/;$/,''));
  expect(release.assets['favicon.svg']).toBe('sha256-'+createHash('sha256').update(await readFile('site/favicon.svg')).digest('base64'));
  expect(release.total).toBeLessThan(20*1024*1024);
  await icon('/');
  await icon('/course/?lab=button-c');
  await page.evaluate(()=>{
    const sample=document.createElement('div');sample.id='favicon-size-sample';sample.style.cssText='display:flex;gap:8px;padding:8px;background:white;width:max-content';
    for(const size of [16,32]){const image=new Image(size,size);image.src=document.querySelector('link[rel=icon]').href;sample.append(image);}
    document.body.prepend(sample);
  });
  await page.locator('#favicon-size-sample img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
  await page.locator('#favicon-size-sample').screenshot({path:info.outputPath('favicon-16-32.png')});
  await page.locator('#favicon-size-sample').evaluate(e=>e.remove());
  await page.getByRole('button',{name:'App status and offline access'}).click();
  await page.getByRole('button',{name:'Prepare offline use'}).click();
  await expect(page.locator('#offline-status')).toContainText('Offline ready',{timeout:30000});
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await page.locator('#offline-dialog').getByRole('button',{name:'Close'}).click();
  originGate.deny();await context.setOffline(true);
  for(const path of ['/','/course/?lab=button-c','/assembly/?profile=input','/arm/?lab=arm-call','/firmware/','/coverage/'])await icon(path);

  async function download(id){
    const link=page.locator('#'+id);
    const expected=Buffer.from(await link.evaluate(async a=>Array.from(new Uint8Array(await (await fetch(a.href)).arrayBuffer()))));
    const waiting=page.waitForEvent('download');await link.click();const d=await waiting;
    expect(await d.failure()).toBeNull();
    const bytes=await readFile(await d.path());
    expect(bytes).toEqual(expected);expect(bytes.length).toBeGreaterThan(0);
    expect(d.suggestedFilename()).toBe(await link.getAttribute('download'));
    records.push({route:new URL(page.url()).search,artifact:id,filename:d.suggestedFilename(),bytes:bytes.length,sha256:hash(bytes)});
    return bytes;
  }
  async function candidate(family){
    const start=performance.now();
    await page.getByRole('button',{name:'Build physical candidate UF2'}).click();
    await expect(page.locator('#physical-uf2')).toHaveAttribute('href',/^blob:/,{timeout:35000});
    const elapsedMs=Math.round(performance.now()-start);
    expect(elapsedMs).toBeLessThan(35000);
    const uf2=await download('physical-uf2'),elf=await download('physical-elf'),source=await download('physical-source');
    expect(uf2.readUInt32LE(0)).toBe(0x0a324655);expect(uf2.readUInt32LE(512+28)).toBe(family);
    expect(elf.subarray(0,4)).toEqual(Buffer.from([0x7f,0x45,0x4c,0x46]));
    expect(elf.readUInt16LE(18)).toBe(family===0xe48bff59?40:243);
    expect(source.toString()).toMatch(/lab_main|main/);
    records.push({route:new URL(page.url()).search,buildElapsedMs:elapsedMs});
  }
  for(const id of ['c-return','clock-reset','machine-ecall','adc-one-shot','uart-terminal','i2c-display','fram-log','gnss-utc','multicore-mailbox','pio-capture','scope-dma','station-location']){
    await page.goto(originGate.url('/course/?lab='+id));await candidate(0xe48bff5a);
  }
  await page.goto(originGate.url('/arm/?lab=arm-call'));await candidate(0xe48bff59);
  await page.goto(originGate.url('/assembly/?profile=input'));await candidate(0xe48bff5a);
  await page.goto(originGate.url('/course/?lab=adc-one-shot'));
  await page.getByRole('button',{name:'Build & run'}).click();
  await expect(page.locator('#status')).toContainText('Paused after',{timeout:35000});
  await download('object');await download('elf');const source=await download('source-download');
  expect(source.toString()).toContain((await editorValue(page)).trim());
  const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Export project JSON'}).click();
  const exported=await pending,json=JSON.parse(await readFile(await exported.path(),'utf8'));
  expect(json.lesson).toBe('adc-one-shot');expect(json.source).toBe(await editorValue(page));
  await candidate(0xe48bff5a);
  const oldUrl=await page.locator('#physical-uf2').getAttribute('href');
  const l=lessons.find(l=>l.id==='adc-one-shot');
  await page.getByRole('textbox',{name:'Editable C program'}).fill(l.source.replace(l.challenge.from,l.challenge.to));
  await expect(page.locator('#physical-uf2')).not.toHaveAttribute('href',/./);
  expect(await page.evaluate(async url=>{try{await fetch(url);return false;}catch{return true;}},oldUrl)).toBe(true);
  // Existing compiler-worker-recovery tests cover forced retry cancellation;
  // here cancel an actual offline physical build before it publishes artifacts.
  await page.evaluate(()=>{document.querySelector('#physical-build').click();document.querySelector('#cancel').click();});
  await expect(page.locator('#status')).toContainText('cancelled');
  await expect(page.locator('#physical-uf2')).not.toHaveAttribute('href',/./);
  await candidate(0xe48bff5a);
  await info.attach('artifact-downloads.json',{body:JSON.stringify({physicalBoardTested:false,release:{version:release.version,total:release.total,assets:Object.keys(release.assets).length},iconRecords,records},null,2),contentType:'application/json'});
});
