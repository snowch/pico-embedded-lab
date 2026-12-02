import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test('genuine ARM toolchain and Cortex-M33 execute editable Thumb instructions',async({page},info)=>{
  await page.goto('/arm/?lab=arm-add');
  const source=page.getByLabel('Editable Thumb assembly'),build=page.getByRole('button',{name:'Build & run'}),status=page.locator('#status');
  const wasm=page.waitForResponse(r=>r.url().endsWith('/vendor/arm/as-new.wasm')&&r.ok());
  await build.click();expect((await (await wasm).body()).subarray(0,4)).toEqual(Buffer.from([0,97,115,109]));
  await expect(status).toContainText('Paused after 200 instructions');await expect(page.locator('#result')).toHaveText('0x0000002a');
  await expect(page.locator('#inspection')).toContainText('elf32-littlearm');
  await source.fill((await source.inputValue()).replace('adds r0,#21','adds r0,#9'));await build.click();await expect(page.locator('#result')).toHaveText('0x0000001e');
  await page.getByRole('button',{name:'Check challenge'}).click();await expect(page.locator('#feedback')).toContainText('Challenge passed');
  await page.getByLabel('Choose an ARM comparison').selectOption('arm-gpio');await build.click();await expect(page.locator('#led-label')).toHaveText('ON');
  await expect(page.locator('#trace')).toContainText('gpio25_ctrl');
  await source.fill((await source.inputValue()).replace('[r1,#0x18]','[r1,#0x20]'));await build.click();await expect(page.locator('#led-label')).toHaveText('OFF');
  await page.getByRole('button',{name:'Check challenge'}).click();await expect(page.locator('#feedback')).toContainText('Challenge passed');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([]);
  await page.screenshot({path:info.outputPath('arm-actual-elf.png'),fullPage:true});
});
