import {test,expect} from '@playwright/test';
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
  await context.setOffline(true);
  // Cold navigations and fresh workers while physically disconnected from the test server.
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
import {rvCases,armCases} from '../assembly-physical-cases.mjs';
test('all canonical starters and physical candidate builds operate after a cold offline reload',async({page,context},info)=>{
  test.skip(info.project.name!=='desktop-light','Full-course offline matrix runs once; representative test runs every viewport/theme.');
  test.setTimeout(300000);
  await page.goto('/course/');
  await prepare(page);
  await expect(page.locator('#offline-status')).toContainText('Offline ready',{timeout:30000});
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await closeStatus(page);await context.setOffline(true);await page.reload();
  const result=page.locator('#result'),status=page.locator('#status'),select=page.getByLabel('Choose a lab');
  const hex=n=>'0x'+(n>>>0).toString(16).padStart(8,'0');
  for(const l of lessons){
    await test.step(l.id,async()=>{
      await select.selectOption(l.id);await page.getByRole('button',{name:'Build & run'}).click();
      await expect(status).toContainText('Paused after');
      if(l.expect.result!==undefined)await expect(result).toHaveText(hex(l.expect.result));
      if(l.expect.led!==undefined)await expect(page.locator('#led-label')).toHaveText(l.expect.led?'ON':'OFF');
      if(l.hardware.profile!=='none'){
        await page.getByRole('button',{name:'Build physical candidate UF2'}).click();
        await expect(status).toContainText('Connected-board execution unverified');
        await expect(page.locator('#physical-uf2')).toHaveAttribute('href',/^blob:/);
      }else await expect(page.getByRole('button',{name:'Build physical candidate UF2'})).toBeHidden();
    });
  }
  // Physical transport candidates also compile the canonical edits after a cold
  // offline reload; changed UF2 bytes are evidence of compilation, not execution.
  for(const l of lessons.filter(x=>['serial','concurrency','scope'].includes(x.hardware.profile))){
    await select.selectOption(l.id);
    if(l.hardware.profile==='serial')await expect(page.getByText('Connection diagram',{exact:true})).toBeVisible();
    const starter=await candidate(0xe48bff5a);
    await page.getByLabel('Editable C program').fill(l.source.replace(l.challenge.from,l.challenge.to));
    expect(await candidate(0xe48bff5a)).not.toBe(starter);
  }
  await page.goto('/arm/');
  for(const l of armLessons){
    await page.getByLabel('Choose an ARM comparison').selectOption(l.id);await page.getByRole('button',{name:'Build & run'}).click();
    await expect(status).toContainText('Paused after');
    if(l.expect.result!==undefined)await expect(result).toHaveText(hex(l.expect.result));
    if(l.expect.led!==undefined)await expect(page.locator('#led-label')).toHaveText(l.expect.led?'ON':'OFF');
  }
  // Every ARM and additional baseline starter/edit builds a physical candidate
  // using fresh local WASM workers after the explicit offline installation.
  async function candidate(family){
    await page.getByRole('button',{name:'Build physical candidate UF2'}).click();
    await expect(status).toContainText('Connected-board execution unverified');
    await expect(page.locator('#physical-inspection')).toContainText('<lab_main>:');
    return page.locator('#physical-uf2').evaluate(async(link,family)=>{
      const b=await(await fetch(link.href)).arrayBuffer(),d=new DataView(b);
      if(d.getUint32(512+28,true)!==family)throw Error('Wrong UF2 family');
      const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',b));
      return Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('');
    },family);
  }
  for(const l of armCases){
    await page.getByLabel('Choose an ARM comparison').selectOption(l.id);
    const src=page.getByLabel('Editable Thumb assembly'),starter=await candidate(0xe48bff59);
    await src.fill(l.source.replace(l.from,l.to));expect(await candidate(0xe48bff59)).not.toBe(starter);
  }
  await page.goto('/assembly/');
  for(const l of rvCases){
    await page.getByLabel('Program / model').selectOption(l.id);
    const src=page.getByLabel('RISC-V assembly'),starter=await candidate(0xe48bff5a);
    await src.fill(l.source.replace(l.from,l.to));expect(await candidate(0xe48bff5a)).not.toBe(starter);
  }
  await page.goto('/coverage/');await expect(page.locator('#summary')).toContainText('69 SDK-linked physical candidate profiles');
  await expect(page.locator('#baseline-rows tr')).toHaveCount(4);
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
