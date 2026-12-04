import {test,expect} from '@playwright/test';
import {test as originTest} from './origin-denial.mjs';
async function prepare(page){
  if(!await page.locator('#offline-dialog').isVisible())await page.getByRole('button',{name:'App status and offline access'}).click();
  await page.getByRole('button',{name:'Prepare offline use'}).click();
}
async function closeStatus(page){if(await page.locator('#offline-dialog').isVisible())await page.locator('#offline-dialog').getByRole('button',{name:'Close'}).click();}

test('explicit release cache supports genuine fresh offline C, PIO, ARM and UF2 builds',async({page,context})=>{
  await page.goto('/course/?lab=c-return');
  await prepare(page);
  await expect(page.locator('#offline-status')).toContainText('Offline ready',{timeout:30000});
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await closeStatus(page);
  await expect(page.locator('#app-status-open .lab-header-badge')).toHaveAttribute('data-badge','saved');
  await context.setOffline(true);
  // Cold navigations and fresh workers with Chromium context offline. The origin-denied matrix separately blocks SW fallback.
  await page.reload();
  await page.getByRole('button',{name:'Build & run'}).click();
  await expect(page.locator('#result')).toHaveText('0x0000002a');
  await page.getByLabel('Choose a lab').selectOption('pio-wave');
  await page.getByRole('button',{name:'Build & run'}).click();
  await expect(page.locator('#pio-inspection')).toContainText('0xe301');
  await expect(page.locator('#pio-wave')).toBeVisible();
  await page.getByLabel('Choose a lab').selectOption('gnss-utc');
  await page.getByRole('button',{name:'Build physical candidate UF2'}).click();
  await expect(page.locator('#status')).toContainText('Connected-board execution unverified');
  await expect(page.locator('#physical-uf2')).toHaveAttribute('href',/^blob:/);
  await expect(page.locator('#physical-inspection')).toContainText('<lab_main>:');
  await page.goto('/arm/?lab=arm-call');
  await page.getByRole('button',{name:'Build & run'}).click();
  await expect(page.locator('#result')).toHaveText('0x0000002a');
  await page.getByRole('button',{name:'Build physical candidate UF2'}).click();
  await expect(page.locator('#status')).toContainText('ARM Secure physical candidate built');
  await expect(page.locator('#physical-inspection')).toContainText('<lab_main>:');
  const armFamily=await page.locator('#physical-uf2').evaluate(async link=>new DataView(await (await fetch(link.href)).arrayBuffer()).getUint32(512+28,true));
  expect(armFamily).toBe(0xe48bff59);
  await page.goto('/firmware/');
  await page.getByRole('button',{name:/Build/}).first().click();
  await expect(page.locator('#status')).toContainText('Board execution unverified');
  await expect(page.locator('#uf2')).toHaveAttribute('href',/^blob:/);
  await context.setOffline(false);
});
import {lessons} from '../../site/course/lessons.mjs';
import {armLessons} from '../../site/arm/lessons.mjs';
import {rvCases} from '../assembly-physical-cases.mjs';
originTest('all canonical and baseline starter/challenge pairs build and execute offline with origin denied',async({page,context,originGate},info)=>{
  test.skip(info.project.name!=='desktop-light','Full course offline matrix runs once; representative tests run every viewport/theme.');
  test.setTimeout(600000);
  await page.goto(originGate.url('/course/'));await prepare(page);
  await expect(page.locator('#offline-status')).toContainText('Offline ready',{timeout:30000});
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await closeStatus(page);
  originGate.deny();await context.setOffline(true);await page.reload();
  const result=page.locator('#result'),status=page.locator('#status'),records=[],diagnosticsRecords=[];
  const hex=n=>'0x'+(n>>>0).toString(16).padStart(8,'0');
  async function auditDiagnostics(target,variant){
    const diagnostics=await page.locator('#diagnostics').textContent();
    expect(diagnostics).not.toMatch(/end of file not at end of a line|newline inserted/i);
    const url=new URL(page.url());diagnosticsRecords.push({id:url.searchParams.get('lab')??'baseline:'+url.searchParams.get('profile'),target,variant,diagnostics});
  }
  async function virtual(expected,challenge=false){
    await page.getByRole('button',{name:'Build & run'}).click();await expect(status).toContainText('Paused after');
    await auditDiagnostics('model',challenge?'edited':'starter');
    if(expected.result!==undefined)await expect(result).toHaveText(hex(expected.result));
    if(expected.led!==undefined)await expect(page.locator('#led-label')).toHaveText(expected.led?'ON':'OFF');
    if(challenge){
      await page.getByRole('button',{name:'Check challenge'}).click();
      await expect(page.locator('#feedback')).toContainText('Challenge passed');
    }
    return {result:await result.textContent(),led:await page.locator('#led-label').textContent()};
  }
  async function candidate(family,variant='starter'){
    await page.getByRole('button',{name:'Build physical candidate UF2'}).click();
    await expect(status).toContainText('Connected-board execution unverified');
    await expect(page.locator('#physical-inspection')).toContainText('<lab_main>:');
    await auditDiagnostics('physical',variant);
    return page.locator('#physical-uf2').evaluate(async(link,family)=>{
      const b=await(await fetch(link.href)).arrayBuffer(),d=new DataView(b);
      if(d.getUint32(512+28,true)!==family)throw Error('Wrong UF2 family');
      const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',b));
      return Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('');
    },family);
  }
  // Every canonical edit is run in the functional model and rebuilt into a
  // distinct candidate UF2 in fresh local WASM workers, without network access.
  for(const l of lessons)await test.step(l.id,async()=>{
    await page.getByLabel('Choose a lab').selectOption(l.id);
    if(l.hardware.profile==='serial')await expect(page.getByText('Connection diagram',{exact:true})).toBeVisible();
    const starter=await virtual(l.expect);
    expect(l.hardware.profile).not.toBe('none');
    const uf2=await candidate(0xe48bff5a);
    const target=l.challenge.target??'source',name=l.language==='assembly'?'Editable RISC-V assembly':{source:'Editable C program',assembly:'Editable assembly companion',pio:'Editable PIO assembly'}[target];
    const guide=page.locator('#challenge');await expect(guide).toContainText('Edit '+name);
    await guide.getByText('Show exact edit hint').click();
    const [from,to]=await guide.locator('code').allTextContents();expect([from,to]).toEqual([l.challenge.from,l.challenge.to]);
    await page.getByRole('textbox',{name,exact:true}).fill(l[target].replace(from,to));
    await expect(page.locator('#check')).toBeDisabled();await expect(page.locator('#check-state')).toContainText('no longer current');
    const challenge=await virtual(l.challenge.expect,true),uf2Edit=await candidate(0xe48bff5a,'edited');
    expect(uf2Edit).not.toBe(uf2);records.push({id:l.id,architecture:'RV32',starter,challenge,uf2,uf2Edit,physicalBoardTested:false});
  });
  await page.goto(originGate.url('/arm/'));
  for(const l of armLessons)await test.step(l.id,async()=>{
    await page.getByLabel('Choose an ARM comparison').selectOption(l.id);
    const starter=await virtual(l.expect),uf2=await candidate(0xe48bff59);
    const guide=page.locator('#challenge');await expect(guide).toContainText('Edit Editable Thumb assembly');
    await guide.getByText('Show exact edit hint').click();
    const [from,to]=await guide.locator('code').allTextContents();expect([from,to]).toEqual([l.challenge.from,l.challenge.to]);
    await page.getByRole('textbox',{name:'Editable Thumb assembly'}).fill(l.source.replace(from,to));
    await expect(page.locator('#check')).toBeDisabled();await expect(page.locator('#check-state')).toContainText('no longer current');
    const challenge=await virtual(l.challenge.expect,true),uf2Edit=await candidate(0xe48bff59,'edited');
    expect(uf2Edit).not.toBe(uf2);records.push({id:l.id,architecture:'ARM',starter,challenge,uf2,uf2Edit,physicalBoardTested:false});
  });
  await page.goto(originGate.url('/assembly/'));
  for(const l of rvCases)await test.step('baseline:'+l.id,async()=>{
    await page.getByLabel('Program / model').selectOption(l.id);
    if(l.id==='input'){
      await page.getByRole('button',{name:'Build & step'}).click();await expect(status).toContainText('Paused at entry');
      await page.getByLabel('Virtual GPIO3 level').selectOption('high');
    }
    const run=async(variant='starter')=>{await page.getByRole('button',{name:'Build & run'}).click();await expect(status).toContainText('Paused after');await auditDiagnostics('model',variant);
      return {led:await page.locator('#led-label').textContent(),interval:await page.locator('#timer-last-interval').textContent()};};
    const starter=await run(),uf2=await candidate(0xe48bff5a);
    await expect(page.locator('#experiment')).toContainText('manual comparison');
    await expect(page.locator('#experiment')).toContainText(l.from);
    await expect(page.locator('#experiment')).toContainText(l.to);
    await page.getByRole('textbox',{name:'RISC-V assembly'}).fill(l.source.replace(l.from,l.to));
    const challenge=await run('edited'),uf2Edit=await candidate(0xe48bff5a,'edited');
    expect(uf2Edit).not.toBe(uf2);
    if(l.id==='timer')expect(Number(challenge.interval)).toBeGreaterThan(Number(starter.interval));else expect(challenge.led).not.toBe(starter.led);
    records.push({id:'baseline:'+l.id,architecture:'RV32',starter,challenge,uf2,uf2Edit,physicalBoardTested:false});
  });
  await page.goto(originGate.url('/coverage/'));
  const total=lessons.length+armLessons.length+rvCases.length;
  await expect(page.locator('#summary')).toContainText(total+' of '+total+' SDK-linked physical candidate profiles, zero connected-board passes.');
  await expect(page.locator('#rows tr')).toHaveCount(lessons.length+armLessons.length);
  await expect(page.locator('#baseline-rows tr')).toHaveCount(rvCases.length);
  const actual=await page.locator('#rows tr, #baseline-rows tr').evaluateAll(rows=>rows.map(row=>({href:row.querySelector('a').getAttribute('href'),candidate:row.cells[2].textContent,board:row.cells[3].textContent})));
  expect(actual.map(x=>x.href)).toEqual([...lessons.map(l=>'../course/?lab='+l.id),...armLessons.map(l=>'../arm/?lab='+l.id),...rvCases.map(l=>'../assembly/?profile='+l.id)]);
  expect(new Set(actual.map(x=>x.href)).size).toBe(total);
  expect(actual.every(x=>x.candidate.startsWith('SDK-linked candidate')&&x.board==='Not tested')).toBe(true);
  await info.attach('coverage-inventory.json',{body:JSON.stringify({commit:process.env.GITHUB_SHA??'local',originDenied:true,physicalBoardTested:false,records:actual},null,2),contentType:'application/json'});
  expect(records).toHaveLength(lessons.length+armLessons.length+rvCases.length);
  expect(diagnosticsRecords).toHaveLength(records.length*4);
  await info.attach('offline-source-diagnostics.json',{body:JSON.stringify({commit:process.env.GITHUB_SHA??'local',originDenied:true,physicalBoardTested:false,records:diagnosticsRecords},null,2),contentType:'application/json'});
  await info.attach('offline-starter-challenge-matrix.json',{body:JSON.stringify({commit:process.env.GITHUB_SHA??'local',originDenied:true,physicalBoardTested:false,records},null,2),contentType:'application/json'});
  await context.setOffline(false);
});
test('interrupted first offline preparation is not falsely reported as ready',async({page,context},info)=>{
  test.skip(info.project.name!=='desktop-light','Release lifecycle regression runs once.');
  await page.goto('/course/');await context.setOffline(true);
  await prepare(page);
  await expect(page.locator('#offline-status')).toContainText('Offline preparation failed',{timeout:30000});
  await context.setOffline(false);
  await prepare(page);
  await expect(page.locator('#offline-status')).toContainText('Offline ready',{timeout:30000});
});
test('missing cached asset is detected and repaired before reporting offline ready',async({page,context},info)=>{
  test.skip(info.project.name!=='desktop-light','Release lifecycle regression runs once.');
  await page.goto('/course/');await prepare(page);
  await expect(page.locator('#offline-status')).toContainText('Offline ready');
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await closeStatus(page);
  await page.evaluate(async()=>{for(const key of await caches.keys()){if(key.startsWith('pico-lab:')){const cache=await caches.open(key);await cache.delete(new URL('/vendor/arm/objdump.wasm',location.href));}}});
  await page.reload();await expect(page.locator('#offline-status')).toContainText('Offline cache incomplete');
  await prepare(page);await expect(page.locator('#offline-status')).toContainText('Offline ready');
  await context.setOffline(true);await page.goto('/arm/?lab=arm-add');await page.getByRole('button',{name:'Build & run'}).click();await expect(page.locator('#result')).toHaveText('0x0000002a');
});
