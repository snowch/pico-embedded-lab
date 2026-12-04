import {openWalkthrough} from './walkthrough.mjs';
import {test,expect} from './origin-denial.mjs';
import {editorValue} from './editors.mjs';
import {communicationsStationNotes} from '../../site/course/communications-station-notes.mjs';
import {lessons} from '../../site/course/lessons.mjs';
import AxeBuilder from '@axe-core/playwright';
const cases={
  'gnss-checksum':{'RX bytes remaining':['0','0'],'Returned frame count':['1','2']},
  'gnss-frame-boundary':{'RX bytes remaining':['0','0'],'Returned count or check':['1','0']},
  'gnss-stream':{'Complete frames returned':['1','0'],'RX bytes remaining':['0','38']},
  'gnss-fix':{'Selected fix-status count':['2','1'],'RX bytes remaining':['0','0']},
  'gnss-utc':{'Returned time (starter s; challenge min)':['43200','720']},
  'gnss-position':{'Returned coordinate quantity (see source units)':['48117','7038']},
  'modem-attention':{'Observed modem commands':['["AT"]','["AT+UNKNOWN"]'],'Returned OK flag':['1','0']},
  'modem-retry':{'Observed command log':['["AT+CREG?","AT+CREG?"]','["AT+CREG?"]'],'Simulated registration':['Registered','Not registered'],'Returned successful attempt or zero':['2','0']},
  'modem-timeout':{'Observed command log':['["AT","AT"]','["AT"]'],'Returned successful attempt or zero':['2','0']},
  'telemetry-auth':{'Observed command log':['["AT+CREG?","AT+AUTH=LAB","AT+SEND=42"]','["AT+CREG?","AT+AUTH=BAD","AT+SEND=42"]'],'Accepted practice records':['[42]','[]'],'Returned ACK flag':['1','0']},
  'telemetry-interruption':{'Accepted practice records':['[]','[]'],'Returned record or pending flag':['42','1'],'Simulated registration':['Not registered','Not registered']},
  'station-sensor':{'ADC conversion code':['2500','2500'],'UART TX category':['"H"','"L"'],'Returned raw count':['2500','2500']},
  'station-storage':{'ADC conversion code':['2080','2080'],'Completed SPI transactions':['2','2'],'Readback value':['130','65']},
  'station-location':{'ADC conversion code':['2080','2080'],'Stored UTC seconds':['43200','43200'],'SPI readback record':['13043200','13043200'],'Completed SPI transactions':['8','8'],'Pending flag':['0','1'],'SEND attempts':['2','1'],'Final station status':['Acknowledged (4)','Attempts exhausted (3)'],'Accepted practice records':['[13043200]','[]'],'Returned ACK flag':['1','0']}
};
test('fresh communication and station learner navigates and edits fourteen labs offline',async({page,context,originGate},info)=>{
  test.setTimeout(300000);
  const remote=[];
  page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))remote.push(r.url());});
  await page.goto(originGate.url('/course/?lab=gnss-checksum'));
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
    if(id==='station-sensor')await select.selectOption(id);
    else if(i)await page.getByRole('link',{name:/^Next lesson/}).click();
    await expect(select).toHaveValue(id);
    const l=lessons.find(x=>x.id===id),notes=communicationsStationNotes[id],prediction=page.getByLabel('Prediction (optional)');
    await openWalkthrough(page);
    await expect(guide.getByRole('heading',{name:'Read the starter'})).toBeVisible();
    await expect(guide.locator('.starter-notes dt')).toHaveCount(notes.snippets.length);
    for(const [,code] of notes.snippets){
      const excerpt=guide.locator('.starter-notes dt').filter({has:page.locator('code').filter({hasText:code})}).first();
      await expect(excerpt).toBeVisible();
      await expect(excerpt.locator('small')).toHaveText('C editor');
    }
    expect(await guide.evaluate(e=>e.compareDocumentPosition(document.querySelector('#prediction'))&Node.DOCUMENT_POSITION_FOLLOWING)).toBeTruthy();
    await expect(prediction).toBeEmpty();await expect(page.locator('#hardware')).toBeVisible();await expect(check).toBeDisabled();
    await prediction.fill('I predict the local fixture execution fields from the original starter.');
    const observed={};
    if(id==='station-sensor'){
      const input=page.getByLabel('Synthetic ADC channel 0 count');
      await input.fill('1000');await build.click();
      await expect(metric('ADC conversion code')).toHaveText('1000');
      await expect(metric('Returned raw count')).toHaveText('1000');await expect(metric('UART TX category')).toHaveText('"L"');
      observed.alternateInput={raw:await metric('Returned raw count').textContent(),category:await metric('UART TX category').textContent()};
      await input.fill('2500');await expect(check).toBeDisabled();
    }
    if(id==='station-location'){
      const input=page.getByLabel('Synthetic ADC channel 0 count'),editor=page.getByRole('textbox',{name:'Editable C program',exact:true});
      const replaceDraft=async text=>{await editor.focus();await editor.press('Control+a');await page.keyboard.insertText(text);await expect.poll(()=>editorValue(page)).toBe(text);};
      await input.fill('1000');await build.click();
      await expect(metric('ADC conversion code')).toHaveText('1000');
      await expect(metric('SPI readback record')).toHaveText('6243200');
      await expect(metric('Accepted practice records')).toHaveText('[6243200]');
      await expect(metric('Pending flag')).toHaveText('0');
      observed.alternateInput={adc:1000,record:6243200,pending:0};
      await input.fill('2080');
      await replaceDraft(l.source.replace('load_byte(i)<<(8*i)','load_byte(i+4)<<(8*i)'));
      await build.click();await expect(metric('Final station status')).toHaveText('Storage mismatch (2)');
      await expect(metric('Pending flag')).toHaveText('1');await expect(metric('Accepted practice records')).toHaveText('[]');
      await expect(metric('Observed practice commands')).toHaveText('[]');
      observed.storageMismatch={pending:1,accepted:[]};
      await replaceDraft(l.source.replace("t[0]!='A'","t[0]!='V'"));
      await build.click();await expect(metric('Final station status')).toHaveText('Invalid synthetic fix (1)');
      await expect(metric('Stored UTC seconds')).toHaveText('99999');await expect(metric('Pending flag')).toHaveText('1');
      await expect(metric('Completed SPI transactions')).toHaveText('0');
      observed.invalidFix={pending:1,spiTransactions:0};
      await page.getByRole('button',{name:'Restore starter'}).click();await expect.poll(()=>editorValue(page)).toBe(l.source);
    }
    await build.click();
    for(const [label,values] of Object.entries(fields)){
      await expect(metric(label)).toHaveText(values[0]);observed[label]=[await metric(label).textContent()];
    }
    await expect(check).toBeEnabled();
    const original=await editorValue(page),editor=page.getByRole('textbox',{name:'Editable C program',exact:true});expect(original).toBe(l.source);
    const challenge=page.locator('#challenge');await challenge.getByText('Show exact edit hint').click();
    const [from,to]=await challenge.locator('code').allTextContents();expect([from,to]).toEqual([l.challenge.from,l.challenge.to]);
    await challenge.getByRole('button',{name:'Go to Editable C program'}).click();await expect(editor).toBeFocused();
    // The hint focuses the exact unique source span in the virtualized editor.
    // Select that span with real keyboard input rather than replacing the entire DOM.
    for(const _ of from)await editor.press('Shift+ArrowRight');
    await page.keyboard.insertText(to);
    await expect.poll(()=>editorValue(page)).toBe(original.replace(from,to));
    await expect(check).toBeDisabled();
    await build.click();
    for(const [label,values] of Object.entries(fields)){
      await expect(metric(label)).toHaveText(values[1]);observed[label].push(await metric(label).textContent());
    }
    await check.click();await expect(page.locator('#feedback')).toContainText('Challenge passed');
    await expect(prediction).toHaveValue(/I predict/);
    await guide.locator('.starter-notes').screenshot({path:info.outputPath(id+'-annotations.png')});
    await page.locator('#reference-results').screenshot({path:info.outputPath(id+'-observations.png')});
    await page.getByRole('button',{name:'Build physical candidate UF2'}).click();
    await expect(page.locator('#status')).toContainText('Connected-board execution unverified');
    await expect(page.locator('#physical-uf2')).toHaveAttribute('href',/^blob:/);
    records.push({id,observed,physicalBoardTested:false});
  });
  expect(records).toHaveLength(14);expect(remote).toEqual([]);
  expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([]);
  await info.attach('communications-station-learner-journey.json',{body:JSON.stringify({commit:process.env.GITHUB_SHA??'local',originDenied:true,physicalBoardTested:false,records},null,2),contentType:'application/json'});
  await context.setOffline(false);
});
