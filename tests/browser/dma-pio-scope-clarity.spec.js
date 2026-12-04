import {openWalkthrough} from './walkthrough.mjs';
import {test,expect} from './origin-denial.mjs';
import {editorValue} from './editors.mjs';
import {dmaPioScopeNotes} from '../../site/course/dma-pio-scope-notes.mjs';
import {lessons} from '../../site/course/lessons.mjs';
import AxeBuilder from '@axe-core/playwright';

const cases={
  'dma-copy':{'Source words':['[3,7,11,13]','[3,7,11,13]'],'Destination words':['[3,7,11,13]','[3,7,11,0]'],'DMA transfers':['4','3'],'Remaining count':['0','0'],'Returned sum':['34','21']},
  'dma-fill':{'Actual destination words':['[9,9,9,9]','[13,13,13,13]'],'DMA transfers':['4','4'],'Returned endpoint sum':['18','26']},
  'dma-capture':{'Actual captured words':['[1,5,9,3,6,2]','[1,5,12,3,6,2]'],'DMA transfers':['6','6'],'Span returned':['8','11']},
  'pio-wave':{'PIO executed steps':[/^[1-9]\d*$/,/^[1-9]\d*$/],'PIO pin transitions':[/^[1-9]\d*$/,'0'],'Assembled program length returned':['3','3']},
  'pio-fifo':{'Remaining TX FIFO words':['0','0'],'Modeled LED state':['On','Off'],'PIO executed steps':[/^[1-9]\d*$/,/^[1-9]\d*$/]},
  'pio-input':{'Modeled GPIO3 input':['High','High'],'Returned captured word':['1','2'],'RX FIFO level':[/^[0-4]$/,/^[0-4]$/]},
  'pio-capture':{'Captured sample count':['32','32'],'Captured transitions':['7','15'],'Stimulus mismatches':['0','0'],'Capture status':['Complete · matches stimulus','Complete · matches stimulus'],'Returned edge count or sentinel':['7','15']},
  'multicore-mailbox':{'Actual shared data':[/^42 @ 0x[0-9a-f]+$/,/^77 @ 0x[0-9a-f]+$/],'Actual ready flag':[/^1 @ 0x[0-9a-f]+$/,/^1 @ 0x[0-9a-f]+$/],'Returned data':['42','77'],'Core 1 executed instructions':[/^[1-9]\d*$/,/^[1-9]\d*$/]},
  'multicore-atomic':{'Actual shared counter':[/^18 @ 0x[0-9a-f]+$/,/^20 @ 0x[0-9a-f]+$/],'Actual completion flag':[/^1 @ 0x[0-9a-f]+$/,/^1 @ 0x[0-9a-f]+$/],'Returned count':['18','20'],'Core 1 executed instructions':[/^[1-9]\d*$/,/^[1-9]\d*$/]},
  'multicore-reduce':{'Actual peer partial sum':[/^26 @ 0x[0-9a-f]+$/,/^36 @ 0x[0-9a-f]+$/],'Actual completion flag':[/^1 @ 0x[0-9a-f]+$/,/^1 @ 0x[0-9a-f]+$/],'Combined returned sum':['36','46'],'Core 1 executed instructions':[/^[1-9]\d*$/,/^[1-9]\d*$/]},
  'scope-buffer':{'DMA word transfers':['4','4'],'Returned ADC quantity (counts)':['2000','3000']},
  'scope-poll':{'Returned span in counts':['3000','3000'],'Captured samples':['32','32'],'Programmed interval (model ticks)':['250','500']},
  'scope-dma':{'DMA word transfers':['32','32'],'Captured samples':['32','32'],'Returned span in counts':['3000','3000']}
};
test('fresh DMA, PIO, dual-core and scope learner navigates and edits thirteen labs offline',async({page,context,originGate},info)=>{
  test.setTimeout(300000);
  const remote=[];
  page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))remote.push(r.url());});
  await page.goto(originGate.url('/course/?lab=dma-copy'));
  await page.getByRole('button',{name:'App status and offline access'}).click();
  await page.getByRole('button',{name:'Prepare offline use'}).click();
  await expect(page.locator('#offline-status')).toContainText('Offline ready',{timeout:30000});
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await page.locator('#offline-dialog').getByRole('button',{name:'Close'}).click();
  originGate.deny();await context.setOffline(true);await page.reload();
  const select=page.getByLabel('Choose a lab'),build=page.getByRole('button',{name:'Build & run'}),check=page.getByRole('button',{name:'Check challenge'}),guide=page.locator('#foundation-guide'),scope=page.locator('#scope-model');
  const metric=label=>page.locator('#reference-results dt').filter({hasText:label}).locator('..').locator('dd').first();
  const records=[];
  // Wait for actual completion or a terminal build/worker error, rather than
  // masking a resource failure behind a missing-observation assertion.
  async function buildAndRun(){
    await build.click();
    const status=page.locator('#status'),diagnostics=page.locator('#diagnostics');
    await expect.poll(()=>status.textContent(),{timeout:65000}).toMatch(/^(Paused after|Build failed|Execution stopped|Execution timed out)/);
    const message=await status.textContent();
    expect(message,'Build/run terminal status; diagnostics: '+await diagnostics.textContent()).toMatch(/^Paused after/);
  }
  for(const [i,[id,fields]] of Object.entries(cases).entries())await test.step(id,async()=>{
    if(id==='scope-buffer')await select.selectOption(id);
    else if(i)await page.getByRole('link',{name:/^Next lesson/}).click();
    await expect(select).toHaveValue(id);
    const l=lessons.find(x=>x.id===id),notes=dmaPioScopeNotes[id],prediction=page.getByLabel('Prediction (optional)');
    await openWalkthrough(page);
    await expect(guide.getByRole('heading',{name:'Read the starter'})).toBeVisible();
    await expect(guide.locator('.starter-notes dt')).toHaveCount(notes.snippets.length);
    for(const [origin,code] of notes.snippets){
      const excerpt=guide.locator('.starter-notes dt').filter({has:page.locator('code').filter({hasText:code})}).first();
      await expect(excerpt).toBeVisible();
      await expect(excerpt.locator('small')).toHaveText({source:'C editor',pio:'PIO editor',assembly:'Assembly companion'}[origin]);
    }
    expect(await guide.evaluate(e=>e.compareDocumentPosition(document.querySelector('#prediction'))&Node.DOCUMENT_POSITION_FOLLOWING)).toBeTruthy();
    await expect(prediction).toBeEmpty();await expect(page.locator('#hardware')).toBeVisible();await expect(check).toBeDisabled();
    await prediction.fill('I predict the actual execution fields from this original code.');
    if(id==='pio-input'){
      const input=page.getByLabel('Virtual GPIO3 level');
      await input.selectOption('low');await buildAndRun();
      await expect(metric('Modeled GPIO3 input')).toHaveText('Low');await expect(metric('Returned captured word')).toHaveText('0');
      await input.selectOption('high');await expect(check).toBeDisabled();
    }
    if(l.scope){
      const waveform=page.getByLabel('Synthetic time-varying input');
      await waveform.selectOption('dc');await buildAndRun();
      await expect(scope).toContainText('peak-to-peak 0 counts');await expect(scope).toContainText('no crossing found');
      await waveform.selectOption('square');await expect(check).toBeDisabled();
    }
    const digital=page.locator('#digital-model'),bitsFor=n=>Array.from({length:32},(_,i)=>Math.floor(i/n)%2).join('');
    const pathFor=bits=>[...bits].map((bit,i)=>(i?'V':'M32 ')+(bit==='1'?22:60)+'H'+(32+(i+1)*8.5)).join('');
    if(id==='pio-capture'){
      const pioEditor=page.getByRole('textbox',{name:'Editable PIO assembly',exact:true});
      await pioEditor.focus();await pioEditor.press('Control+a');await page.keyboard.insertText(l.pio.replace('push block','pull block'));
      await expect.poll(()=>editorValue(page,'pio')).toBe(l.pio.replace('push block','pull block'));
      await buildAndRun();
      await expect(metric('Capture status')).toHaveText('Stopped · timeout or invalid word');
      await expect(metric('Captured sample count')).toHaveText('0');
      await expect(digital.locator('[data-capture-wave]')).toHaveAttribute('d','');
      await page.getByRole('button',{name:'Restore starter'}).click();await expect.poll(()=>editorValue(page,'pio')).toBe(l.pio);
    }
    await buildAndRun();
    const observed={};
    if(id==='pio-capture'){
      await expect(digital).toContainText('Captured bits: '+bitsFor(4));
      await expect(digital.locator('[data-capture-wave]')).toHaveAttribute('d',pathFor(bitsFor(4)));
      await digital.screenshot({path:info.outputPath('pio-capture-starter.png')});
    }
    for(const [label,values] of Object.entries(fields)){
      await expect(metric(label)).toHaveText(values[0]);observed[label]=[await metric(label).textContent()];
    }
    await expect(check).toBeEnabled();
    if(id==='scope-buffer')await expect(page.locator('#scope-panel')).toBeHidden();
    let points=null;
    if(l.scope){
      await expect(scope).toContainText('32 samples');await expect(scope).toContainText('trigger at 2000 counts: sample');
      await expect(scope.locator('polyline')).toBeVisible();
      points=await scope.locator('polyline').getAttribute('points');
      await expect(scope).toContainText(id==='scope-poll'?'Polling timestamps are firmware TIMER0 reads.':'DMA timestamps use nominal sample positions.');
      await scope.getByText('Captured sample table').click();await expect(scope.locator('tbody tr')).toHaveCount(32);
    }
    const target=l.challenge.target??'source',name={source:'Editable C program',pio:'Editable PIO assembly',assembly:'Editable assembly companion'}[target];
    const original=await editorValue(page,target),editor=page.getByRole('textbox',{name,exact:true});expect(original).toBe(l[target]);
    const challenge=page.locator('#challenge');await challenge.getByText('Show exact edit hint').click();
    const [from,to]=await challenge.locator('code').allTextContents();expect([from,to]).toEqual([l.challenge.from,l.challenge.to]);
    await challenge.getByRole('button',{name:'Go to '+name}).click();await expect(editor).toBeFocused();
    if(id==='pio-capture'){
      for(const _ of from)await editor.press('Shift+ArrowRight');await page.keyboard.insertText(to);
      await expect.poll(()=>editorValue(page,target)).toBe(original.replace(from,to));
    }else await editor.fill(original.replace(from,to));
    await expect(check).toBeDisabled();
    await buildAndRun();
    for(const [label,values] of Object.entries(fields)){
      await expect(metric(label)).toHaveText(values[1]);observed[label].push(await metric(label).textContent());
    }
    if(id==='pio-capture'){
      await expect(digital).toContainText('Captured bits: '+bitsFor(2));
      await expect(digital.locator('[data-capture-wave]')).toHaveAttribute('d',pathFor(bitsFor(2)));
      await digital.screenshot({path:info.outputPath('pio-capture-edited.png')});
      // A synthetic serial test record, explicitly not physical observations.
      await expect(page.locator('#scope-panel')).toBeHidden();
      const serial=page.locator('#digital-capture-panel').getByLabel('PIOCAP1 USB serial record',{exact:true});
      await serial.fill('PIOCAP1,1,32,15,0,'+bitsFor(2));
      await page.getByRole('button',{name:'Plot supplied digital capture'}).click();
      await expect(page.locator('#digital-import-status')).toContainText('not independently verified hardware evidence');
      await expect(page.locator('#digital-physical [data-capture-wave]')).toHaveAttribute('d',pathFor(bitsFor(2)));
      await serial.fill('PIOCAP1,1,32,14,0,'+bitsFor(2));
      await page.getByRole('button',{name:'Plot supplied digital capture'}).click();
      await expect(page.locator('#digital-import-status')).toContainText('No complete valid');
      await expect(page.locator('#digital-physical [data-capture-wave]')).toHaveAttribute('d','');
      expect((await new AxeBuilder({page}).include('#digital-capture-panel').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([]);
      observed.capturedBits=[bitsFor(4),bitsFor(2)];observed.serialFixtureOnly=true;
    }
    if(id==='scope-poll'){
      await expect(scope).toContainText('programmed interval 500 model ticks');
      expect(await scope.locator('polyline').getAttribute('points')).not.toBe(points);
      await expect(scope).toContainText('trigger at 2000 counts: sample');
    }
    if(id==='scope-dma'){
      await expect(scope).toContainText('trigger at 3900 counts: no crossing found');
      await expect(scope.locator('.scope-trigger')).toHaveCount(0);
      expect(await scope.locator('polyline').getAttribute('points')).toBe(points);
    }
    if(l.scope)await scope.screenshot({path:info.outputPath(id+'-captured-scope.png')});
    await check.click();await expect(page.locator('#feedback')).toContainText('Challenge passed');
    await expect(prediction).toHaveValue(/I predict/);
    await guide.locator('.starter-notes').screenshot({path:info.outputPath(id+'-annotations.png')});
    await page.locator('#reference-results').screenshot({path:info.outputPath(id+'-observations.png')});
    await page.getByRole('button',{name:'Build physical candidate UF2'}).click();
    await expect(page.locator('#status')).toContainText('Connected-board execution unverified');
    await expect(page.locator('#physical-uf2')).toHaveAttribute('href',/^blob:/);
    records.push({id,observed,physicalBoardTested:false});
  });
  expect(records).toHaveLength(13);expect(remote).toEqual([]);
  expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([]);
  await info.attach('dma-pio-scope-learner-journey.json',{body:JSON.stringify({commit:process.env.GITHUB_SHA??'local',originDenied:true,physicalBoardTested:false,records},null,2),contentType:'application/json'});
  await context.setOffline(false);
});
