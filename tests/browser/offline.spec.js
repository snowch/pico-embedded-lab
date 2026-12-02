import {test,expect} from '@playwright/test';
test('explicit release cache supports genuine fresh offline C, PIO, ARM and UF2 builds',async({page,context})=>{
  await page.goto('/course/?lab=c-return');
  await page.getByRole('button',{name:'Prepare offline use'}).click();
  await expect(page.locator('#offline-status')).toContainText('Offline ready',{timeout:30000});
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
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
  await page.goto('/firmware/');
  await page.getByRole('button',{name:/Build/}).first().click();
  await expect(page.locator('#status')).toContainText('Board execution unverified');
  await expect(page.locator('#uf2')).toHaveAttribute('href',/^blob:/);
  await context.setOffline(false);
});
import {lessons} from '../../site/course/lessons.mjs';
import {armLessons} from '../../site/arm/lessons.mjs';
test('all canonical starters and physical candidate builds operate after a cold offline reload',async({page,context},info)=>{
  test.skip(info.project.name!=='desktop-light','Full-course offline matrix runs once; representative test runs every viewport/theme.');
  test.setTimeout(300000);
  await page.goto('/course/');
  await page.getByRole('button',{name:'Prepare offline use'}).click();
  await expect(page.locator('#offline-status')).toContainText('Offline ready',{timeout:30000});
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));await context.setOffline(true);await page.reload();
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
  await page.goto('/arm/');
  for(const l of armLessons){
    await page.getByLabel('Choose an ARM comparison').selectOption(l.id);await page.getByRole('button',{name:'Build & run'}).click();
    await expect(status).toContainText('Paused after');
    if(l.expect.result!==undefined)await expect(result).toHaveText(hex(l.expect.result));
    if(l.expect.led!==undefined)await expect(page.locator('#led-label')).toHaveText(l.expect.led?'ON':'OFF');
  }
  await context.setOffline(false);
});
test('interrupted first offline preparation is not falsely reported as ready',async({page,context},info)=>{
  test.skip(info.project.name!=='desktop-light','Release lifecycle regression runs once.');
  await page.goto('/course/');await context.setOffline(true);
  await page.getByRole('button',{name:'Prepare offline use'}).click();
  await expect(page.locator('#offline-status')).toContainText('Offline preparation failed',{timeout:30000});
  await context.setOffline(false);
  await page.getByRole('button',{name:'Prepare offline use'}).click();
  await expect(page.locator('#offline-status')).toContainText('Offline ready',{timeout:30000});
});
test('missing cached asset is detected and repaired before reporting offline ready',async({page,context},info)=>{
  test.skip(info.project.name!=='desktop-light','Release lifecycle regression runs once.');
  await page.goto('/course/');await page.getByRole('button',{name:'Prepare offline use'}).click();
  await expect(page.locator('#offline-status')).toContainText('Offline ready');
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await page.evaluate(async()=>{for(const key of await caches.keys()){if(key.startsWith('pico-lab:')){const cache=await caches.open(key);await cache.delete(new URL('/vendor/arm/objdump.wasm',location.href));}}});
  await page.reload();await expect(page.locator('#offline-status')).toContainText('Offline cache incomplete');
  await page.getByRole('button',{name:'Prepare offline use'}).click();await expect(page.locator('#offline-status')).toContainText('Offline ready');
  await context.setOffline(true);await page.goto('/arm/?lab=arm-add');await page.getByRole('button',{name:'Build & run'}).click();await expect(page.locator('#result')).toHaveText('0x0000002a');
});
