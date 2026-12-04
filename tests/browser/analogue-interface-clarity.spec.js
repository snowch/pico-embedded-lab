import {openWalkthrough} from './walkthrough.mjs';
import {test,expect} from './origin-denial.mjs';
import {editorValue} from './editors.mjs';
import {analogueInterfaceNotes} from '../../site/course/analogue-interface-notes.mjs';
import {lessons} from '../../site/course/lessons.mjs';
import AxeBuilder from '@axe-core/playwright';

// Actual rendered execution fields, not fixture-derived render expectations.
const cases={
  'adc-one-shot':{'ADC conversion code':['2048','3000'],'Returned code':['2048','3000']},
  'adc-scale':{'ADC conversion code':['2048','2048'],'Computed estimate (mV)':['1650','1500']},
  'photo-threshold':{'ADC conversion code':['2048','2048'],'Modeled LED state':['On','Off'],'Returned code':['2048','2048']},
  'temperature-fixed':{'ADC channel 4 code':['876','876'],'Illustrative result (tenths)':['298','322']},
  'pwm-dimmer':{'Programmed period (counts)':['16','16'],'Compare B (counts)':['4','12'],'Programmed duty':['25%','75%'],'Returned integer percent':['25','75']},
  'pwm-period':{'Programmed period (counts)':['32','16'],'Compare B (counts)':['8','8'],'Programmed duty':['25%','50%']},
  'servo-counts':{'Returned clamped count':['12','4'],'Actual compare B':['12','4'],'Programmed duty':['12%','4%']},
  'uart-terminal':{'UART TX bytes':['"Pico"','"Lab"'],'Returned character count':['4','3']},
  'uart-parser':{'RX bytes remaining':['0','0'],'Returned sum or count':['6','3']},
  'i2c-sensor':{'Configured target':['0x48','0x48'],'Completed modeled transactions':['1','1'],'Returned byte':['25','128']},
  'i2c-nack':{'Configured target':['0x49','0x48'],'Transmit abort observed':['Yes','No'],'Returned value':['65535','25']},
  'i2c-display':{'Configured target':['0x3d','0x3d'],'Completed modeled transactions':['11','11'],'GDDRAM bytes written':['1024','1024'],'Set RAM bits':['512','1024'],'Display state':['On','On'],'Transmit abort observed':['No','No'],'Returned transfer flag':['1','1']},
  'spi-read':{'Completed SPI transactions':['1','1'],'Returned byte':['18','86']},
  'spi-log':{'Completed SPI transactions':['2','2'],'Readback byte':['42','99']},
  'ring-buffer':{'Actual SRAM slots':['[5,6,3,4]','[5,2,3,4]'],'Returned encoded value':['56','52']},
  'logger-checksum':{'Checksum comparison':['True (1)','False (0)'],'Returned flag':['1','0']},
  'fram-log':{'FRAM bytes written':['12','11'],'FRAM bytes read':['10','10'],'Actual slot 0 bytes':['[1,1,42,44,165]','[1,1,42,44,165]'],'Actual slot 1 bytes':['[1,2,99,102,165]','[1,2,99,102,0]'],'Recovered sample or status':['99','42']}
};
test('fresh Module 4–7 learner predicts, observes and edits all seventeen labs offline',async({page,context,originGate},info)=>{
  test.setTimeout(300000);
  const remote=[];
  page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))remote.push(r.url());});
  await page.goto(originGate.url('/course/?lab=adc-one-shot'));
  await page.getByRole('button',{name:'App status and offline access'}).click();
  await page.getByRole('button',{name:'Prepare offline use'}).click();
  await expect(page.locator('#offline-status')).toContainText('Offline ready',{timeout:30000});
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await page.locator('#offline-dialog').getByRole('button',{name:'Close'}).click();
  originGate.deny();await context.setOffline(true);await page.reload();
  const select=page.getByLabel('Choose a lab'),build=page.getByRole('button',{name:'Build & run'}),check=page.getByRole('button',{name:'Check challenge'}),guide=page.locator('#foundation-guide');
  const metric=label=>page.locator('#reference-results dt').filter({hasText:label}).locator('..').locator('dd').first();
  const records=[];
  for(const [i,[id,fields]] of Object.entries(cases).entries())await test.step(id,async()=>{
    if(i)await page.getByRole('link',{name:/^Next lesson/}).click();
    await expect(select).toHaveValue(id);
    const l=lessons.find(x=>x.id===id),notes=analogueInterfaceNotes[id],prediction=page.getByLabel('Prediction (optional)');
    await openWalkthrough(page);
    await expect(guide.getByRole('heading',{name:'Read the starter'})).toBeVisible();
    await expect(guide.locator('.starter-notes dt')).toHaveCount(notes.snippets.length);
    for(const [,code] of notes.snippets)await expect(guide.locator('.starter-notes code').filter({hasText:code}).first()).toBeVisible();
    expect(await guide.evaluate(e=>e.compareDocumentPosition(document.querySelector('#prediction'))&Node.DOCUMENT_POSITION_FOLLOWING)).toBeTruthy();
    await expect(prediction).toBeEmpty();await expect(page.locator('#hardware')).toBeVisible();await expect(check).toBeDisabled();
    const [field,[starter]]=Object.entries(fields)[0];
    await prediction.fill('I predict '+field+' will be '+starter+' from the code.');
    if(l.adcInput){
      const input=page.getByLabel('Synthetic ADC channel 0 count');
      const count=id==='adc-scale'?'4095':'1000';
      await input.fill(count);await build.click();await expect(metric('ADC conversion code')).toHaveText(count);
      if(id==='adc-scale')await expect(metric('Computed estimate (mV)')).toHaveText('3300');
      else if(id==='photo-threshold')await expect(metric('Modeled LED state')).toHaveText('Off');
      else await expect(metric('Returned code')).toHaveText(count);
      await input.fill('2048');await expect(check).toBeDisabled();
    }
    const pathFor=width=>Array.from({length:16},(_,i)=>'M16 '+(24+i)+'h'+width+'v1h-'+width+'z').join('');
    if(id==='i2c-display'){
      const editor=page.getByRole('textbox',{name:'Editable C program',exact:true});
      const bad=l.source.replace('oled_init(0x3d)','oled_init(0x3c)');
      await editor.focus();await editor.press('Control+a');await page.keyboard.insertText(bad);
      await expect.poll(()=>editorValue(page)).toBe(bad);
      await build.click();await expect(metric('Returned transfer flag')).toHaveText('0');
      await expect(metric('Transmit abort observed')).toHaveText('Yes');
      await expect(metric('GDDRAM bytes written')).toHaveText('0');
      await expect(page.locator('[data-display-pixels]')).toHaveAttribute('d','');
      await page.getByRole('button',{name:'Restore starter'}).click();await expect.poll(()=>editorValue(page)).toBe(l.source);
    }
    if(id==='fram-log'){
      const editor=page.getByRole('textbox',{name:'Editable C program',exact:true});
      for(const [bad,result] of [[l.source.replace('mode=1','mode=0'),'65534'],[l.source.replace('r[3]=checksum(r);','r[3]=checksum(r)+1;'),'65534']]){
        await editor.focus();await editor.press('Control+a');await page.keyboard.insertText(bad);
        await expect.poll(()=>editorValue(page)).toBe(bad);
        await build.click();await expect(metric('Recovered sample or status')).toHaveText(result);
      }
      await page.getByRole('button',{name:'Restore starter'}).click();await expect.poll(()=>editorValue(page)).toBe(l.source);
    }
    await build.click();for(const [label,values] of Object.entries(fields))await expect(metric(label)).toHaveText(values[0]);
    if(id==='i2c-display'){
      await expect(page.locator('[data-display-pixels]')).toHaveAttribute('d',pathFor(32));
      await page.locator('#display-panel').screenshot({path:info.outputPath('oled-starter.png')});
    }
    await expect(check).toBeEnabled();
    const original=await editorValue(page),editor=page.getByRole('textbox',{name:'Editable C program',exact:true});
    expect(original).toBe(l.source);
    const challenge=page.locator('#challenge');await challenge.getByText('Show exact edit hint').click();
    const [from,to]=await challenge.locator('code').allTextContents();expect([from,to]).toEqual([l.challenge.from,l.challenge.to]);
    await challenge.getByRole('button',{name:'Go to Editable C program'}).click();await expect(editor).toBeFocused();
    if(id==='i2c-display'||id==='fram-log'){
      for(const _ of from)await editor.press('Shift+ArrowRight');await page.keyboard.insertText(to);
      await expect.poll(()=>editorValue(page)).toBe(original.replace(from,to));
    }else await editor.fill(original.replace(from,to));
    await expect(check).toBeDisabled();
    await build.click();for(const [label,values] of Object.entries(fields))await expect(metric(label)).toHaveText(values[1]);
    if(id==='i2c-display'){
      await expect(page.locator('[data-display-pixels]')).toHaveAttribute('d',pathFor(64));
      await page.locator('#display-panel').screenshot({path:info.outputPath('oled-edited.png')});
      expect((await new AxeBuilder({page}).include('#display-panel').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([]);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    }
    await check.click();await expect(page.locator('#feedback')).toContainText('Challenge passed');
    await expect(prediction).toHaveValue(/I predict/);
    await guide.locator('.starter-notes').screenshot({path:info.outputPath(id+'-annotations.png')});
    await page.locator('#reference-results').screenshot({path:info.outputPath(id+'-observations.png')});
    await page.getByRole('button',{name:'Build physical candidate UF2'}).click();
    await expect(page.locator('#status')).toContainText('Connected-board execution unverified');
    await expect(page.locator('#physical-uf2')).toHaveAttribute('href',/^blob:/);
    records.push({id,fields,physicalBoardTested:false});
  });
  expect(records).toHaveLength(17);expect(remote).toEqual([]);
  expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([]);
  await info.attach('analogue-interface-learner-journey.json',{body:JSON.stringify({commit:process.env.GITHUB_SHA??'local',originDenied:true,physicalBoardTested:false,records},null,2),contentType:'application/json'});
  await context.setOffline(false);
});
