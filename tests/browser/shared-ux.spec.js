import {test,expect} from '@playwright/test';
import {courseCount} from './course-count.mjs';
import AxeBuilder from '@axe-core/playwright';
test('shared home, outline, workbench, theme, prediction and completion',async({page},info)=>{
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Pico Embedded Systems Lab',exact:true})).toBeVisible();
  await expect(page.locator('#home-progress')).toContainText('0 / '+courseCount);
  const start=page.getByRole('link',{name:'Start the course'});await start.click();
  await expect(page).toHaveURL(/course\/\?lab=boot-first/);
  await expect(page.getByRole('textbox',{name:'Editable RISC-V assembly'})).toBeVisible();
  await page.getByLabel('Choose a lab').selectOption('c-return');
  const editor=page.getByRole('textbox',{name:'Editable C program'});
  await expect(editor).toBeVisible();await expect(page.locator('[data-editor-for=source] .cm-editor')).toBeVisible();
  const original=await page.locator('#source').evaluate(e=>e.value);
  await editor.fill(original.replace('add(21, 21)','add(21, 9)'));
  await page.getByRole('button',{name:'Build & run'}).click();await expect(page.locator('#result')).toHaveText('0x0000001e');
  const prediction=page.getByLabel('Prediction (optional)');await prediction.fill('30');
  await page.getByRole('button',{name:'Course contents'}).click();
  await expect(page.locator('#course-outline')).toBeVisible();
  await expect(page.locator('#course-outline [aria-current=page]')).toBeVisible();
  await page.locator('#course-outline details').nth(2).locator('summary').click();
  await expect(page.locator('#result')).toHaveText('0x0000001e');
  await page.keyboard.press('Escape');await expect(page.locator('#course-outline')).toBeHidden();
  await expect(page.locator('#contents-toggle')).toBeFocused();
  const complete=page.getByRole('button',{name:'Mark lesson complete'});
  await complete.click();await expect(page.locator('#course-progress')).toContainText('1 / '+courseCount);
  const t=page.getByRole('button',{name:/Switch to (dark|light) theme/});
  const originalTheme=await page.locator('html').getAttribute('data-theme');await t.click();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme',originalTheme);
  await expect(page.locator('#result')).toHaveText('0x0000001e');
  await page.getByRole('button',{name:/Code runner/}).click();await expect(page.locator('#runner-dialog')).toBeVisible();
  await page.locator('#runner-dialog').getByRole('button',{name:'Close'}).click();
  await expect(page.locator('#result')).toHaveText('0x0000001e');
  await page.getByRole('button',{name:'App status and offline access'}).click();await expect(page.locator('#offline-dialog')).toBeVisible();
  await expect(page.locator('#offline-status')).toContainText('Not yet verified');
  await page.locator('#offline-dialog').getByRole('button',{name:'Close'}).click();
  await page.reload();await expect(prediction).toHaveValue('30');
  await expect(page.locator('#source')).toHaveValue(original.replace('add(21, 21)','add(21, 9)'));
  await expect(page.getByRole('button',{name:'Completed · mark incomplete'})).toBeVisible();
  await page.getByRole('button',{name:'Completed · mark incomplete'}).click();
  await expect(page.locator('#course-progress')).toContainText('0 / '+courseCount);
  await page.goto('/?profile=timer');await expect(page).toHaveURL(/assembly\/\?profile=timer/);
  await expect(page.getByLabel('Program / model')).toHaveValue('timer');
  await page.goto('/arm/?lab=arm-call');await expect(page.locator('[data-editor-for=source] .cm-editor')).toBeVisible();
  await expect(page.getByLabel('Choose an ARM comparison')).toHaveValue('arm-call');
});
test('shared UI screenshot matrix and geometry, home and introductory and advanced labs',async({page},info)=>{
  test.skip(info.project.name!=='desktop-light','Explicit 320/390/820/1440 matrix in both themes runs once');
  test.setTimeout(120000);
  for(const width of [320,390,820,1440]){
    await page.setViewportSize({width,height:900});
    for(const theme of ['light','dark']){
      await page.emulateMedia({colorScheme:theme});
      for(const [name,url] of [['home','/'],['intro','/course/?lab=c-return'],['advanced','/course/?lab=scope-dma']]){
        await page.goto(url);
        await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
        await expect(page.getByRole('button',{name:'App status and offline access'})).toBeVisible();
        expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        const sizes=await page.locator('header button').evaluateAll(bs=>bs.map(b=>b.getBoundingClientRect().height));expect(sizes.every(h=>h>=48)).toBe(true);
        await page.screenshot({path:info.outputPath(name+'-'+width+'-'+theme+'.png')});
        if(name==='intro'&&width===320||name==='advanced'&&width===1440){
          expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([]);
        }
      }
    }
  }
});

test('the lesson opens at the exercise, and Back restores the previous lesson', async ({page}) => {
  await page.goto('/');
  await page.getByRole('link', {name:'Start the course'}).click();
  const title = page.getByRole('heading', {level:1});
  const editor = page.getByRole('textbox', {name:'Editable RISC-V assembly'});
  await expect(page.getByRole('button', {name:'Open editor'})).toBeInViewport();
  await expect(page.locator('.lesson-walkthrough')).not.toHaveAttribute('open', '');
  await expect(page.locator('#hardware')).not.toBeInViewport();
  await page.getByRole('button', {name:'Open editor'}).click();
  await expect(editor).toBeFocused();
  await expect(editor).toBeInViewport();
  await page.getByRole('link', {name:'Pico 2 setup', exact:true}).click();
  await expect(page.locator('#pico-setup')).toBeInViewport();
  await page.goBack();
  await expect(title).toHaveText('From reset to the first instruction');

  await page.getByRole('button', {name:'Course contents'}).click();
  await page.getByRole('link', {name:/Preparing the stack and calling main/}).first().click();
  await expect(page).toHaveURL(/lab=boot-stack$/);
  await expect(title).toBeFocused();
  await expect(title).toBeInViewport();
  await page.goBack();
  await expect(title).toHaveText('From reset to the first instruction');
  await page.goForward();
  await expect(title).toHaveText('Preparing the stack and calling main()');
  await page.getByRole('link', {name:/Previous lesson/}).click();
  await expect(title).toBeInViewport();
  await expect(title).toHaveText('From reset to the first instruction');
});

test('home resumes an unfinished lesson and advances after a reading mark', async ({page}) => {
  await page.goto('/');
  await page.getByRole('link', {name:'Browse modules'}).click();
  await expect(page.locator('#outline-title')).toBeFocused();
  await page.goto('/arm/?lab=arm-call');
  const brand = page.locator('.lab-brand');
  await brand.click();
  const start = page.locator('#course-start');
  await expect(start).toHaveText(/Resume lesson/);
  await expect(start).toHaveAttribute('href', /arm\/\?lab=arm-call$/);
  await expect(page.locator('#home-modules details[open] summary')).toContainText('ARM comparisons');
  await start.click();
  await page.getByRole('button',{name:'Mark lesson complete'}).click();
  const next = await page.getByRole('link',{name:/Next lesson/}).getAttribute('href');
  await brand.click();
  await expect(start).toHaveText(/Continue course/);
  await expect(start).toHaveAttribute('href',next);
});
