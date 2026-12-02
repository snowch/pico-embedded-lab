import {editorValue} from './editors.mjs';
import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('real browser WASM worker: entry, step, run, edit, fault, recovery',async({page},info)=>{
  const errors=[]; page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/assembly/');
  const status=page.getByRole('status'), src=page.getByLabel('RISC-V assembly'),
    led=page.locator('#led-label'), step=page.getByRole('button',{name:'Step',exact:true});
  const original=await editorValue(page);
  // Check actual WASM asset requests rather than assuming a status string proves compilation.
  const as=page.waitForResponse(r=>r.url().endsWith('/as-new.wasm')&&r.ok());
  const ld=page.waitForResponse(r=>r.url().endsWith('/ld-new.wasm')&&r.ok());
  await page.getByRole('button',{name:'Build & step'}).click();
  for(const response of await Promise.all([as,ld])) {
    expect((await response.body()).subarray(0,4)).toEqual(Buffer.from([0,97,115,109]));
  }
  await expect(status).toContainText('Paused at entry');
  await expect(led).toHaveText('OFF');
  await expect(page.locator('#registers')).toContainText('Instructions 0');
  await step.click();await expect(page.locator('#registers')).toContainText('Instructions 1');
  await page.getByRole('button',{name:'Run 2,000 instructions'}).click();
  await expect(led).toHaveText('ON');
  await expect(page.locator('#trace')).toContainText('0xd0000038');
  await expect(page.locator('#trace')).toContainText('0xd0000018');
  await page.screenshot({path:info.outputPath('gpio-on.png'),fullPage:true});
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth);
  expect(overflow).toBe(false);
  const accessibility=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(accessibility.violations).toEqual([]);
  await src.fill(original.replace('0x18(t0)','0x20(t0)'));
  await expect(step).toBeDisabled();
  await expect(led).toHaveText('OFF');
  await page.getByRole('button',{name:'Build & run'}).click();
  await expect(status).toContainText('Paused after 2000');
  await expect(led).toHaveText('OFF');
  await expect(page.locator('#trace')).toContainText('0xd0000020');
  await src.fill('not a valid instruction');
  await page.getByRole('button',{name:'Build & run'}).click();
  await expect(status).toHaveText('Build failed.');
  await expect(page.locator('#diagnostics')).toContainText(/Error/i);
  await expect(step).toBeDisabled();
  await src.fill('.text\n.globl main\nmain:\n.word 0xffffffff');
  await page.getByRole('button',{name:'Build & run'}).click();
  await expect(status).toContainText('Execution stopped: Unsupported');
  await expect(page.locator('#registers')).toContainText('Instructions 0');
  await expect(step).toBeDisabled();
  await src.fill(original);
  await page.getByRole('button',{name:'Build & run'}).click();
  await expect(led).toHaveText('ON');
  expect(errors).toEqual([]);
});

test('cancel active build, invalidate on edit and recover',async({page})=>{
  await page.goto('/assembly/');
  const src=page.getByLabel('RISC-V assembly'),original=await editorValue(page);
  // Pause an actual tool fetch to make cancellation deterministic.
  let release;
  const paused=new Promise(resolve=>{release=resolve;});
  let started;
  const requested=new Promise(resolve=>{started=resolve;});
  await page.route('**/as-new.wasm',async route=>{started();await paused;await route.continue().catch(()=>{});});
  const build=page.getByRole('button',{name:'Build & run'}),cancel=page.getByRole('button',{name:'Cancel build'});
  const status=page.getByRole('status');
  await build.click();await requested;
  await expect(cancel).toBeEnabled();
  await cancel.focus();await page.keyboard.press('Enter');
  await expect(status).toContainText('Build cancelled');
  release();await page.unroute('**/as-new.wasm');
  await expect(page.locator('#registers')).toHaveText('Not built');
  // A second interrupted build must not install stale code after an edit.
  let release2,started2;
  const paused2=new Promise(resolve=>{release2=resolve;});
  const requested2=new Promise(resolve=>{started2=resolve;});
  await page.route('**/ld-new.wasm',async route=>{started2();await paused2;await route.continue().catch(()=>{});});
  await build.click();await requested2;
  await src.fill(original.replace('0x18(t0)','0x20(t0)'));
  await expect(status).toContainText('Source changed');
  release2();await page.unroute('**/ld-new.wasm');
  await build.click();
  await expect(status).toContainText('Paused after 2000');
  await expect(page.locator('#led-label')).toHaveText('OFF');
  await expect(page.locator('#trace')).toContainText('0xd0000020');
});
