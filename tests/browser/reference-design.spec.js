import {openWalkthrough} from './walkthrough.mjs';
import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {referenceDesigns} from '../../site/course/reference-design.mjs';
test('focused reference diagrams and observations follow real compiled workbench state',async({page},info)=>{
  test.setTimeout(180000);
  await page.goto('/course/?lab=memory-layout');
  const build=page.getByRole('button',{name:'Build & run'}),select=page.getByLabel('Choose a lab');
  const metrics=page.locator('#reference-results'),diagram=page.locator('.concept-flow');
  await openWalkthrough(page);
  await expect(diagram).toBeVisible();await build.click();await expect(metrics).toContainText('12 @ 0x20');
  await expect(metrics).toContainText('5 @ 0x20');
  const source=page.getByRole('textbox',{name:'Editable C program'});
  const original=await page.locator('#source').evaluate(e=>e.value);
  await source.fill(original.replace('initialized = 12','initialized = 57'));await build.click();
  await expect(metrics).toContainText('57 @ 0x20');await expect(page.locator('#led-label')).toBeHidden();
  await select.selectOption('pad-isolation');await build.click();await expect(metrics).toContainText('Isolated');await expect(page.locator('#led-label')).toHaveText('OFF');
  await select.selectOption('button-c');await expect(page.getByLabel('Virtual GPIO3 level')).toBeVisible();
  await build.click();await expect(metrics).toContainText('High');
  await select.selectOption('machine-timer-irq');await build.click();await expect(metrics).toContainText('0x80000007');
  await select.selectOption('scope-dma');await build.click();await expect(metrics).toContainText('32');await expect(page.locator('#scope-model svg')).toBeVisible();
  await page.screenshot({path:info.outputPath('scope-focused.png'),fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
  expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([]);
  if(info.project.name==='desktop-light'){
    for(const [id,d] of Object.entries(referenceDesigns)){
      await select.selectOption(id);await expect(diagram.locator('li')).toHaveCount(d.stages.length);
      await build.click();await expect(page.locator('#status')).toContainText('Paused after');await expect(metrics.locator('dt')).toHaveCount(d.metrics.length);
      if(!d.pwm)await expect(page.locator('#device-panel')).toBeHidden();
    }
  }
  await select.selectOption('uart-terminal');await build.click();await expect(metrics).toContainText('"Pico"');
  await select.selectOption('gnss-stream');await build.click();await expect(diagram.locator('li')).toHaveCount(4);
});
test('concept-path boxes and connectors stay distinct at narrow and wide widths',async({page},info)=>{
  test.skip(info.project.name!=='desktop-light','Explicit 320/390/820/1440 geometry matrix runs once');
  for(const width of [320,390,820,1440]){
    await page.setViewportSize({width,height:900});
    for(const theme of ['light','dark']){
      await page.emulateMedia({colorScheme:theme});
      for(const id of ['abi-mixed','scope-dma']){
        await page.goto('/course/?lab='+id);
        await openWalkthrough(page);
        const diagram=page.locator('.concept-flow');await expect(diagram).toBeVisible();
        const boxes=await diagram.locator('li').evaluateAll(es=>es.map(e=>{
          const r=e.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(e);const text=[...range.getClientRects()].map(t=>({left:t.left,right:t.right,top:t.top,bottom:t.bottom}));return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,text};
        }));
        for(let i=0;i<boxes.length;i++){
          for(const t of boxes[i].text)expect(t.left>=boxes[i].left-1&&t.right<=boxes[i].right+1&&t.top>=boxes[i].top-1&&t.bottom<=boxes[i].bottom+1).toBe(true);
          if(i)expect(width<=600?boxes[i].top-boxes[i-1].bottom:boxes[i].left-boxes[i-1].right).toBeGreaterThanOrEqual(18);
        }
        await diagram.screenshot({path:info.outputPath(id+'-'+width+'-'+theme+'.png')});
      }
    }
  }
});
