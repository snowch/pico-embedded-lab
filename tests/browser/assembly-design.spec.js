import {test,expect} from '@playwright/test';
import {armLessons} from '../../site/arm/lessons.mjs';
import {armDesigns,baselineDesigns} from '../../site/shared/assembly-designs.mjs';
test('focused Thumb and baseline diagrams preserve genuine assembly and physical build paths',async({page},info)=>{
  await page.goto('/arm/?lab=arm-memory');
  const arm=page.getByLabel('Choose an ARM comparison'),go=page.getByRole('button',{name:'Build & run'}),metrics=page.locator('#arm-focused');
  await go.click();await expect(metrics).toContainText('42 @ 0x20');await expect(page.locator('#led-label')).toBeHidden();
  const src=page.getByRole('textbox',{name:'Editable Thumb assembly'});
  await src.fill((await page.locator('#source').evaluate(e=>e.value)).replace('.word 35','.word 23'));
  await go.click();await expect(metrics).toContainText('30 @ 0x20');await expect(page.locator('#result')).toHaveText('0x0000001e');
  for(const l of armLessons){
    await arm.selectOption(l.id);await expect(page.locator('.concept-flow li')).toHaveCount(armDesigns[l.id].stages.length);
    await go.click();await expect(page.locator('#status')).toContainText('Paused after');
    if(l.id==='arm-gpio')await expect(page.locator('#led-label')).toBeVisible();else await expect(page.locator('#led-label')).toBeHidden();
  }
  await page.screenshot({path:info.outputPath('arm-focused.png'),fullPage:true});
  await page.goto('/assembly/');const baseline=page.getByLabel('Program / model');
  for(const [id,d] of Object.entries(baselineDesigns)){
    await baseline.selectOption(id);await expect(page.locator('.concept-flow li')).toHaveCount(d.stages.length);
    await go.click();await expect(page.locator('#status')).toContainText('Paused after');
  }
  await expect(page.locator('#timer-observation')).toBeVisible();
  await page.getByRole('button',{name:'Build physical candidate UF2'}).click();await expect(page.locator('#status')).toContainText('Connected-board execution unverified');
});
