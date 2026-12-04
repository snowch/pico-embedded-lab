import {openWalkthrough} from './walkthrough.mjs';
import {test,expect} from './origin-denial.mjs';
import {editorValue} from './editors.mjs';
import {runtimeInferenceNotes} from '../../site/course/runtime-inference-notes.mjs';
import {lessons} from '../../site/course/lessons.mjs';
import AxeBuilder from '@axe-core/playwright';
const cases={
  'cooperative-ticks':{'Returned encoded dispatch count':['64','63']},
  'deadline-budget':{'Synthetic duration words in SRAM':['[2,6,3,5]','[2,6,3,5]'],'Missed-deadline count':['2','1']},
  'runtime-state':{'Completed record cycles':['3','2']},
  'fixed-point-filter':{'Actual source words':['[8,12,16,20]','[8,12,16,24]'],'Returned integer mean':['14','15']},
  'mixed-kernel':{'Computed equality flag':['True (1)','False (0)'],'Returned flag':['1','0']},
  'audio-table':{'Actual signed table':['[0,3,6,3,0,-3,-6,-3]','[0,3,6,3,0,-3,-6,-3]'],'Returned qualifying count':['3','5']},
  'synth-pwm':{'Actual amplitude table':['[8,12,15,12,8,4,0,4]','[8,12,15,12,8,4,0,12]'],'Final compare B (counts)':['4','12'],'Programmed duty':['25%','75%']},
  'ml-features':{'Actual signed samples':['[-4,2,-6,8]','[-4,2,-6,12]'],'Returned mean absolute amplitude':['5','6']},
  'ml-quantized':{'Actual input words':['[3,5,2]','[3,5,2]'],'Actual signed weights':['[2,-1,4]','[2,-1,2]'],'Returned accumulator':['10','6']},
  'ml-classifier':{'Actual input words':['[3,5,2]','[3,5,2]'],'Actual signed weights':['[2,-1,4]','[2,-1,4]'],'Returned class flag':['1','0']}
};
test('fresh runtime, DSP and TinyML learner navigates and edits ten labs offline',async({page,context,originGate},info)=>{
  test.setTimeout(240000);
  const remote=[];
  page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))remote.push(r.url());});
  await page.goto(originGate.url('/course/?lab=cooperative-ticks'));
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
    if(['synth-pwm','ml-features'].includes(id))await select.selectOption(id);
    else if(i)await page.getByRole('link',{name:/^Next lesson/}).click();
    await expect(select).toHaveValue(id);
    const l=lessons.find(x=>x.id===id),notes=runtimeInferenceNotes[id],prediction=page.getByLabel('Prediction (optional)');
    await openWalkthrough(page);
    await expect(guide.getByRole('heading',{name:'Read the starter'})).toBeVisible();
    await expect(guide.locator('.starter-notes dt')).toHaveCount(notes.snippets.length);
    for(const [origin,code] of notes.snippets){
      const excerpt=guide.locator('.starter-notes dt').filter({has:page.locator('code').filter({hasText:code})}).first();
      await expect(excerpt).toBeVisible();
      await expect(excerpt.locator('small')).toHaveText(origin==='assembly'?'Assembly companion':'C editor');
    }
    expect(await guide.evaluate(e=>e.compareDocumentPosition(document.querySelector('#prediction'))&Node.DOCUMENT_POSITION_FOLLOWING)).toBeTruthy();
    await expect(prediction).toBeEmpty();await expect(page.locator('#hardware')).toBeVisible();await expect(check).toBeDisabled();
    await prediction.fill('I predict the named values using the original source, before executing.');
    if(id==='mixed-kernel')expect(await editorValue(page,'assembly')).toBe(l.assembly);
    await build.click();const observed={};
    for(const [label,values] of Object.entries(fields)){
      await expect(metric(label)).toHaveText(values[0]);observed[label]=[await metric(label).textContent()];
    }
    await expect(check).toBeEnabled();
    const original=await editorValue(page),editor=page.getByRole('textbox',{name:'Editable C program',exact:true});expect(original).toBe(l.source);
    // Demonstrate a genuinely negative integer accumulator, not a display conversion
    // from an unsigned expected result. The canonical challenge is restored afterwards.
    if(id==='ml-quantized'){
      await editor.fill(original.replace('2,-1,4','2,-5,4'));await build.click();
      await expect(metric('Actual signed weights')).toHaveText('[2,-5,4]');
      await expect(metric('Returned accumulator')).toHaveText('-10');
      observed.negativeScoreTrial={weights:await metric('Actual signed weights').textContent(),score:await metric('Returned accumulator').textContent()};
      await guide.locator('.starter-notes').screenshot({path:info.outputPath(id+'-negative-score-guide.png')});
      await page.locator('#reference-results').screenshot({path:info.outputPath(id+'-negative-score.png')});
      await editor.fill(original);await expect(check).toBeDisabled();
    }
    const challenge=page.locator('#challenge');await challenge.getByText('Show exact edit hint').click();
    const [from,to]=await challenge.locator('code').allTextContents();expect([from,to]).toEqual([l.challenge.from,l.challenge.to]);
    await challenge.getByRole('button',{name:'Go to Editable C program'}).click();await expect(editor).toBeFocused();
    await editor.fill(original.replace(from,to));await expect(check).toBeDisabled();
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
  expect(records).toHaveLength(10);expect(remote).toEqual([]);
  expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([]);
  await info.attach('runtime-inference-learner-journey.json',{body:JSON.stringify({commit:process.env.GITHUB_SHA??'local',originDenied:true,physicalBoardTested:false,records},null,2),contentType:'application/json'});
  await context.setOffline(false);
});
