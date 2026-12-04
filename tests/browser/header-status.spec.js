import {test,expect} from '@playwright/test';
import {editorValue} from './editors.mjs';

test('compact global availability follows real builds, cancellation, errors and recovery',async({page,context},info)=>{
  test.skip(info.project.name!=='desktop-light','Explicit cross-theme matrix below');
  test.setTimeout(90000);
  let fail=false,hold=false,release,requestStarted;
  let gate;
  await context.route('**/vendor/compiler/tcc-rv32.mjs',async route=>{
    if(hold){requestStarted?.();await gate;}
    if(fail)await route.abort('failed');else await route.continue().catch(()=>{});
  });
  await page.goto('/course/?lab=c-return');
  const runner=page.locator('#code-runner-open'),badge=runner.locator('.lab-header-badge');
  const status=page.locator('#status'),build=page.getByRole('button',{name:'Build & run'});
  const editor=page.getByRole('textbox',{name:'Editable C program'});
  async function check(state,description=state){
    await expect(badge).toHaveAttribute('data-badge',state);
    await expect(runner).toHaveAccessibleName('Code runner: '+description);
    await expect(runner).toHaveText('Code runner');
    await expect(badge).toHaveAttribute('class','lab-header-badge');
    await page.locator('header').screenshot({path:info.outputPath(state+'.png')});
  }
  await check('neutral','not yet checked');
  const height=await runner.evaluate(e=>e.getBoundingClientRect().height);
  hold=true;gate=new Promise(r=>release=r);const requested=new Promise(r=>requestStarted=r);
  await build.click();await requested;await check('busy');await expect(status).toContainText('Compiling');
  await expect(badge.locator('svg')).toHaveCSS('animation-name','lab-status-spin');
  await page.emulateMedia({reducedMotion:'reduce'});await expect(badge.locator('svg')).toHaveCSS('animation-name','none');
  await page.locator('#cancel').click();
  hold=false;release();await check('neutral','not yet checked');
  await build.click();await expect(page.locator('#result')).toHaveText('0x0000002a');await check('ready');
  await expect(status).toContainText('Paused after');
  // Stepping stays local, while the runner returns to availability.
  await page.locator('#step').click();await expect(status).toContainText('Paused after');await check('ready');
  await runner.focus();await page.keyboard.press('Enter');await expect(page.locator('#runner-availability')).toHaveText('Runner available.');
  await page.keyboard.press('Escape');await expect(runner).toBeFocused();
  const good=await editorValue(page);await editor.fill(good+'\nnot valid C;');
  await build.click();await expect(status).toHaveText('Build failed.');await expect(page.locator('#diagnostics')).toBeVisible();await check('ready');
  await editor.fill(good);fail=true;await build.click();
  await expect(status).toHaveText('Build failed.');await check('unavailable');
  await expect(page.locator('#build-recovery')).toContainText('retry also failed');
  fail=false;await build.click();await expect(page.locator('#result')).toHaveText('0x0000002a');await check('ready');
  hold=true;gate=new Promise(r=>release=r);const requestedAgain=new Promise(r=>requestStarted=r);
  await build.click();await requestedAgain;await check('busy');await page.locator('#cancel').click();hold=false;release();await check('ready');
  expect(await runner.evaluate(e=>e.getBoundingClientRect().height)).toBe(height);
  await page.goto('/');await expect(page.locator('#code-runner-open')).toHaveCount(0);
});

test('header labels, badge geometry and accessibility across routes and themes',async({page},info)=>{
  test.skip(info.project.name!=='desktop-light','Explicit viewport/theme matrix');
  test.setTimeout(120000);
  for(const width of [320,360,390,820,1440])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:900});
    await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    for(const [name,url] of [['home','/'],['course','/course/?lab=c-return'],['arm','/arm/?lab=arm-call'],['assembly','/assembly/'],['firmware','/firmware/'],['coverage','/coverage/']]){
      await page.goto(url);await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
      const offline=page.getByRole('button',{name:'App status and offline access'});await expect(offline).toBeVisible();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const runner=page.locator('#code-runner-open');
      if(['home','coverage'].includes(name))await expect(runner).toHaveCount(0);
      else{
        await expect(runner).toHaveAccessibleName('Code runner: not yet checked');
        await expect(runner).toHaveText('Code runner');
        const geometry=await runner.locator('.lab-header-badge').evaluate(e=>({size:getComputedStyle(e).width,right:getComputedStyle(e).right,bottom:getComputedStyle(e).bottom,hidden:e.parentElement.getAttribute('aria-hidden')}));
        expect(geometry).toEqual({size:'15px',right:'-5px',bottom:'-3px',hidden:'true'});
        expect(await runner.evaluate(e=>e.getBoundingClientRect().height)).toBeGreaterThanOrEqual(48);
        const statusBefore=await page.locator('#status').textContent();
        await runner.click();
        const panel=page.locator('#runner-dialog');
        await expect(panel).toBeVisible();
        await expect(runner).toHaveAttribute('aria-expanded','true');
        await expect(panel.getByRole('button',{name:'Close'})).toBeFocused();
        const rect=await panel.boundingBox();
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.x+rect.width).toBeLessThanOrEqual(width);
        expect(await panel.evaluate(e=>e.matches(':popover-open'))).toBe(true);
        if(name==='course'&&[390,1440].includes(width)){
          // Real wheel scrolling on the exposed page must not strand keyboard
          // focus above the viewport when the anchored panel closes.
          await page.mouse.move(2,890);
          await page.mouse.wheel(0,900);
          await expect.poll(()=>page.evaluate(()=>scrollY)).toBeGreaterThan(100);
          await expect.poll(()=>panel.evaluate(e=>e.getBoundingClientRect().top)).toBeGreaterThanOrEqual(7);
        }
        await page.keyboard.press('Escape');
        await expect(panel).toBeHidden();
        await expect(runner).toBeFocused();
        await expect.poll(()=>runner.evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;})).toBe(true);
        await expect(runner).toHaveAttribute('aria-expanded','false');
        await expect(page.locator('#status')).toHaveText(statusBefore);
        await runner.click();
        await expect(panel).toBeVisible();
        await runner.click();
        await expect(panel).toBeHidden();
        await expect(runner).toHaveAttribute('aria-expanded','false');

      }
      if(name==='course')await page.locator('header').screenshot({path:info.outputPath(width+'-'+theme+'.png')});
    }
  }
});

test('verified Offline keeps its existing saved tick and touch-accessible details',async({browser},info)=>{
  test.skip(info.project.name!=='desktop-light','One real offline preparation');
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,colorScheme:'dark'});
  const page=await context.newPage();
  try{
    await page.goto(info.project.use.baseURL+'/');
    const offline=page.getByRole('button',{name:'App status and offline access'}),badge=offline.locator('.lab-header-badge');
    await expect(badge).toHaveAttribute('data-badge','neutral');
    await offline.tap();await expect(page.locator('#offline-dialog')).toBeVisible();
    await page.getByRole('button',{name:'Prepare offline use'}).tap();
    await expect(badge).toHaveAttribute('data-badge','busy');
    await expect(page.locator('#offline-status')).toContainText('Offline ready',{timeout:30000});
    await expect(badge).toHaveAttribute('data-badge','saved');
    await page.locator('#offline-dialog').getByRole('button',{name:'Close'}).tap();
    await page.locator('header').screenshot({path:info.outputPath('offline-saved-390-dark.png')});
    await context.setOffline(true);await page.reload();
    await expect(badge).toHaveAttribute('data-badge','saved');
  }finally{await context.close();}
});

test('ADC edits during a held compiler request preserve busy until cancellation',async({page,context},info)=>{
  test.skip(info.project.name!=='desktop-light','One real compiler gate');
  let unblock,requested;
  const held=new Promise(r=>unblock=r),started=new Promise(r=>requested=r);
  await context.route('**/vendor/compiler/tcc-rv32.mjs',async route=>{
    requested();await held;await route.continue().catch(()=>{});
  });
  await page.goto('/course/?lab=adc-one-shot');
  const badge=page.locator('#code-runner-open .lab-header-badge');
  await page.getByRole('button',{name:'Build & run'}).click();
  try{
    await started;await expect(badge).toHaveAttribute('data-badge','busy');
    await page.locator('#adc-input').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#status')).toHaveText('Synthetic ADC input changed. Rebuild to resample.');
    await expect(page.locator('#adc-value')).toHaveText('2049');
    await expect(badge).toHaveAttribute('data-badge','busy');
    await page.locator('header').screenshot({path:info.outputPath('adc-busy.png')});
    await page.locator('#cancel').click();
    await expect(badge).toHaveAttribute('data-badge','neutral');
  }finally{unblock();}
});

test('HTTP-success corrupt WASM is unavailable, fresh tool retry recovers',async({page,context},info)=>{
  test.skip(info.project.name!=='desktop-light','Real factory failure across worker entrypoints');
  test.setTimeout(180000);
  for(const [name,url,asset] of [
    ['course','/course/?lab=c-return','**/vendor/compiler/tcc-rv32.wasm'],
    ['assembly','/assembly/','**/vendor/binutils/as-new.wasm'],
    ['arm','/arm/?lab=arm-call','**/vendor/arm/as-new.wasm'],
    ['firmware','/firmware/','**/vendor/binutils/objdump.wasm'],
  ]){
    let intercepted=0;
    const corrupt=async route=>{intercepted++;await route.fulfill({status:200,contentType:'application/wasm',body:Buffer.from('invalid wasm')});};
    await context.route(asset,corrupt);
    await page.goto(url);
    const build=page.locator('#build'),badge=page.locator('#code-runner-open .lab-header-badge');
    await build.click();await expect(badge).toHaveAttribute('data-badge','unavailable',{timeout:40000});
    expect(intercepted).toBeGreaterThan(0);
    await page.locator('header').screenshot({path:info.outputPath(name+'-unavailable.png')});
    await context.unroute(asset,corrupt);
    await build.click();await expect(badge).toHaveAttribute('data-badge','ready',{timeout:40000});
    await page.locator('header').screenshot({path:info.outputPath(name+'-recovered.png')});
  }
});
