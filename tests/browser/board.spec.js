import {editorValue} from './editors.mjs';
import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('explicit GPIO pad and mux, input, timer lessons use actual ELF and board state',async({page},info)=>{
  await page.goto('/assembly/');
  const profile=page.getByLabel('Program / model'), source=page.getByLabel('RISC-V assembly'),
    build=page.getByRole('button',{name:'Build & run'}), run=page.getByRole('button',{name:'Run 2,000 instructions'}),
    led=page.locator('#led-label'),status=page.getByRole('status');
  await profile.selectOption('led');
  const original=await editorValue(page);
  const core=page.waitForResponse(r=>r.url().endsWith('/rp2350js/cpu.mjs')&&r.ok());
  await build.click();await core;
  await expect(status).toContainText('Paused after 2000');
  await expect(led).toHaveText('ON');
  await expect(page.locator('#trace')).toContainText('0x40023000');
  await expect(page.locator('#trace')).toContainText('0x400280cc');
  await expect(page.locator('#pin-details')).toContainText('drive enabled');
  await source.fill(original.replace('0x56','0x156'));
  await build.click();await expect(status).toContainText('Paused after 2000');
  await expect(led).toHaveText('OFF');await expect(page.locator('#out')).toHaveText('0x02000000');
  await expect(page.locator('#pin-details')).toContainText('drive disabled');
  await page.screenshot({path:info.outputPath('isolated-pad.png'),fullPage:true});
  expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth)).toBe(false);
  await profile.selectOption('input');
  await build.click();await expect(status).toContainText('Paused after 2000');await expect(led).toHaveText('OFF');
  const button=page.getByLabel('Virtual GPIO3 level');
  await button.selectOption('high');await run.click();await expect(led).toHaveText('ON');
  await button.selectOption('low');await run.click();await expect(led).toHaveText('OFF');
  await page.screenshot({path:info.outputPath('button-low.png'),fullPage:true});
  await profile.selectOption('timer');
  await build.click();await expect(status).toContainText('Paused after 2000');
  await expect(page.locator('#trace')).toContainText('0xd0000028');
  await expect(page.locator('#pin-details')).toContainText(/timer ticks [1-9]\d+/);
  const fastCount=Number(await page.locator('#timer-transition-count').textContent());
  const fastInterval=Number(await page.locator('#timer-last-interval').textContent());
  expect(fastCount).toBeGreaterThan(10);expect(fastInterval).toBeGreaterThanOrEqual(64);
  await expect(page.locator('#timer-recent')).toContainText(/tick \d+ · LED (ON|OFF) · Δ \d+/);
  const timerSource=await editorValue(page);
  await source.fill(timerSource.replace('li t4, 64','li t4, 128'));
  await build.click();await expect(status).toContainText('Paused after 2000');
  const slowerCount=Number(await page.locator('#timer-transition-count').textContent());
  const slowerInterval=Number(await page.locator('#timer-last-interval').textContent());
  expect(slowerCount).toBeLessThan(fastCount);expect(slowerInterval).toBeGreaterThan(fastInterval);
  expect(slowerInterval).toBeGreaterThanOrEqual(128);
  await page.screenshot({path:info.outputPath('timer-observed-128.png'),fullPage:true});
  expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth)).toBe(false);
  await page.getByRole('button',{name:'Build physical candidate UF2'}).click();
  await expect(status).toContainText('Connected-board execution unverified');
  await expect(page.locator('#physical-inspection')).toContainText('<lab_main>:');
  await expect(page.locator('#physical-source')).toHaveAttribute('href',/^blob:/);
  const physicalSource=await page.locator('#physical-source').evaluate(async link=>(await fetch(link.href)).text());
  expect(physicalSource).toContain('1280000');
  await page.screenshot({path:info.outputPath('timer-physical-candidate.png'),fullPage:true});
  expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([]);
  await profile.selectOption('led');await expect(page.locator("#source")).toHaveValue(original.replace('0x56','0x156'));
  await expect(page.locator('#physical-artifact')).toBeHidden();
});

test('entry return retires at zero then fails the next fetch in both browser adapters',async({page})=>{
  await page.goto('/assembly/');
  const profile=page.getByLabel('Program / model'),source=page.getByLabel('RISC-V assembly');
  const build=page.getByRole('button',{name:'Build & step'}),step=page.getByRole('button',{name:'Step',exact:true}),status=page.getByRole('status');
  for(const value of ['baseline','led']){
    await profile.selectOption(value);
    await source.fill('.text\n.globl main\nmain:\n  ret\n  addi a0,zero,77\n');
    await build.click();await expect(status).toContainText('Paused at entry');
    await step.click();await expect(page.locator('#registers')).toContainText('PC 0x00000000');
    await expect(page.locator('#registers')).toContainText('Instructions 1');
    await step.click();await expect(status).toContainText('Invalid instruction fetch 0x00000000');
    await expect(page.locator('#registers')).toContainText('Instructions 1');
    await expect(page.locator('#registers')).toContainText('x10  0x00000000');
    await expect(step).toBeDisabled();
  }
});
