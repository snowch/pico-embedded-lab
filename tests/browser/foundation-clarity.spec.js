import {openWalkthrough} from './walkthrough.mjs';
import {test,expect} from './origin-denial.mjs';
import {editorValue} from './editors.mjs';
import {lessons} from '../../site/course/lessons.mjs';
import {starterNotes} from '../../site/course/foundation-info.mjs';
import AxeBuilder from '@axe-core/playwright';

const sequence=['boot-first','boot-stack','c-return','sections-layout','memory-layout','uf2-transfer','clock-reset','led-c'];
const field={
  'boot-first':['Current a0','12','14'],
  'boot-stack':['Returned integer','24','32'],
  'c-return':['Returned integer','42','30'],
  'sections-layout':['Returned sum','21','27'],
  'memory-layout':['Returned sum','17','20'],
  'uf2-transfer':['Returned marker','8','12'],
  'clock-reset':['Returned divisor integer','4','8'],
  'led-c':['Modeled LED state','On','Off']
};

test('fresh learner walks all eight foundations offline from annotated starter to real challenge evidence',async({page,context,originGate},info)=>{
  test.setTimeout(180000);
  const remote=[];
  page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))remote.push(r.url());});
  await page.goto(originGate.url('/'));
  await page.getByRole('button',{name:'App status and offline access'}).click();
  await page.getByRole('button',{name:'Prepare offline use'}).click();
  await expect(page.locator('#offline-status')).toContainText('Offline ready',{timeout:30000});
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await page.locator('#offline-dialog').getByRole('button',{name:'Close'}).click();
  originGate.deny();await context.setOffline(true);await page.reload();
  await page.getByRole('link',{name:'Start the course'}).click();
  const select=page.getByLabel('Choose a lab'),build=page.getByRole('button',{name:'Build & run'}),buildStep=page.getByRole('button',{name:'Build & step'}),step=page.getByRole('button',{name:'Step',exact:true}),run=page.getByRole('button',{name:'Run more'}),check=page.getByRole('button',{name:'Check challenge'}),guide=page.locator('#foundation-guide');
  const metric=label=>page.locator('#reference-results dt').filter({hasText:label}).locator('..').locator('dd').first();
  const records=[];
  for(const [i,id] of sequence.entries())await test.step(id,async()=>{
    const l=lessons.find(l=>l.id===id),[name,starter,edited]=field[id];
    if(i>0&&!['clock-reset','led-c'].includes(id))await page.getByRole('link',{name:/^Next lesson/}).click();
    if(id==='clock-reset')await select.selectOption(id);
    if(id==='led-c'){
      // The ABI/ISA comparison lessons remain in sequence; jump explicitly to 2.1.
      await select.selectOption(id);
      await openWalkthrough(page);
      await guide.getByRole('link',{name:'GPIO mux and pad'}).click();
      await expect(page).toHaveURL(/assembly\/\?profile=led/);
      await build.click();await expect(page.locator('#led-label')).toHaveText('ON');await expect(page.locator('#out')).toHaveText('0x02000000');
      await page.goBack();await expect(select).toHaveValue(id);
    }
    await expect(select).toHaveValue(id);
    const prediction=page.getByLabel('Prediction (optional)');
    await expect(prediction).toBeEmpty();
    await openWalkthrough(page);
    await expect(guide.getByRole('heading',{name:'Read the starter'})).toBeVisible();
    await expect(guide.getByRole('heading',{name:'Predict and compare'})).toBeVisible();
    await expect(page.locator('.starter-notes dt')).toHaveCount(starterNotes[id].snippets.length);
    for(const [origin,code] of starterNotes[id].snippets)await expect(guide.locator('.starter-notes code').filter({hasText:code}).first()).toBeVisible();
    expect(await guide.evaluate(e=>e.compareDocumentPosition(document.querySelector('#prediction'))&Node.DOCUMENT_POSITION_FOLLOWING)).toBeTruthy();
    await expect(page.locator('#hardware')).toBeVisible();await expect(check).toBeDisabled();
    await prediction.fill('I predict '+name+' will be '+starter+' from the annotated starter.');
    if(id==='clock-reset'){
      const editor=page.getByRole('textbox',{name:'Editable C program',exact:true});
      const invalid=l.source.replace('divisor=4','divisor=0');
      await editor.focus();await editor.press('Control+a');await page.keyboard.insertText(invalid);
      await expect.poll(()=>editorValue(page)).toBe(invalid);
      await build.click();await expect(metric('Returned divisor integer')).toHaveText('4294967295');
      await expect(metric('GPOUT0 control while enabled')).toHaveText('—');
      await page.getByRole('button',{name:'Restore starter'}).click();await expect.poll(()=>editorValue(page)).toBe(l.source);
      await prediction.fill('I predict '+name+' will be '+starter);
    }
    if(['boot-first','boot-stack','memory-layout'].includes(id)){
      await buildStep.click();await expect(page.locator('#status')).toContainText('Paused at entry');
      if(id==='boot-first'){
        await expect(metric('Current a0')).toHaveText('0');await expect(metric('Current next PC')).toHaveText('0x20000000');
        await step.click();await expect(metric('a0 after first instruction')).toHaveText('7');await expect(metric('Current next PC')).toHaveText('0x20000004');
      }
      if(id==='boot-stack'){await expect(metric('Entry sp')).toHaveText('0x00000000');await step.click();await expect(metric('Current sp')).toHaveText('0x20082000');}
      if(id==='memory-layout'){await expect(metric('Initialized word before execution')).toContainText('12 @');await expect(metric('BSS word before execution')).toContainText('0 @');}
      await run.click();
    }else await build.click();
    await expect(metric(name)).toHaveText(starter);await expect(check).toBeEnabled();
    if(id==='boot-stack')await expect(metric('Lowest observed nonzero sp')).not.toHaveText('0x20082000');
    if(id==='c-return')await expect(metric('Assembly sum in SRAM')).toContainText('42 @');
    if(id==='sections-layout'){
      const evidence=page.locator('#foundation-build-evidence');
      await expect(evidence).toContainText('File-backed LMA');
      await expect(evidence.getByRole('list',{name:'Actual named word image evidence'})).toContainText(/initialized · VMA 0x200[0-9a-f]+ · LMA 0x200[0-9a-f]+ · initial file word 12/);
      await expect(evidence).toContainText(/zeroed · VMA 0x200[0-9a-f]+ · NOBITS, no initial file bytes/);
    }
    if(id==='clock-reset'){
      for(const [label,value] of Object.entries({'GPOUT0 control while enabled':'0x10000900','Programmed 16.16 divider':'0x00048000','Hardwired SELECTED':'1','PWM TOP before reset':'123','PWM RESET_DONE while held':'0','PWM RESET_DONE after release':'1','PWM TOP after reset':'65535','Divider retained after reset':'0x00048000','GPOUT0 control after disable':'0x00000100'}))await expect(metric(label)).toHaveText(value);
    }
    if(id==='memory-layout')await expect(metric('Zeroed SRAM word after update')).toContainText('5 @');
    if(id==='led-c')await expect(metric('SIO output latch')).toHaveText('0x02000000');
    // Annotated original starter still matches the learner's unedited source.
    const editorName=l.language==='assembly'?'Editable RISC-V assembly':'Editable C program',editor=page.getByRole('textbox',{name:editorName,exact:true});
    const original=await editorValue(page);expect(original).toBe(l.source);
    const challenge=page.locator('#challenge');await challenge.getByText('Show exact edit hint').click();
    const [from,to]=await challenge.locator('code').allTextContents();expect([from,to]).toEqual([l.challenge.from,l.challenge.to]);
    await challenge.getByRole('button',{name:'Go to '+editorName}).click();await expect(editor).toBeFocused();
    if(id==='clock-reset'){for(const _ of from)await editor.press('Shift+ArrowRight');await page.keyboard.insertText(to);await expect.poll(()=>editorValue(page)).toBe(original.replace(from,to));}
    else await editor.fill(original.replace(from,to));await expect(check).toBeDisabled();
    await build.click();await expect(metric(name)).toHaveText(edited);await check.click();await expect(page.locator('#feedback')).toContainText('Challenge passed');
    if(id==='clock-reset'){
      await expect(metric('Programmed 16.16 divider')).toHaveText('0x00088000');
      await expect(metric('Divider retained after reset')).toHaveText('0x00088000');
      await expect(metric('PWM TOP after reset')).toHaveText('65535');
    }
    await expect(prediction).toHaveValue(/I predict/);
    // Show the actual instructional card and actual executed observation in evidence.
    await guide.locator('.starter-notes').screenshot({path:info.outputPath(id+'-annotated-code.png')});
    await page.locator('#reference-results').screenshot({path:info.outputPath(id+'-executed-observation.png')});
    await page.getByRole('button',{name:'Build physical candidate UF2'}).click();
    await expect(page.locator('#status')).toContainText('Connected-board execution unverified');
    await expect(page.locator('#physical-uf2')).toHaveAttribute('href',/^blob:/);
    await expect(page.locator('#physical-build-evidence')).toContainText('not evidence of transfer or execution');
    if(id==='sections-layout'){
      await expect(page.locator('#physical-build-evidence')).toContainText(/initialized · VMA 0x200[0-9a-f]+ · LMA 0x100[0-9a-f]+ · initial file word 12/);
      await expect(page.locator('#physical-build-evidence')).toContainText(/zeroed · VMA 0x200[0-9a-f]+ · NOBITS, no initial file bytes/);
    }
    records.push({id,starter,edited,physicalBoardTested:false});
  });
  expect(records).toHaveLength(8);expect(remote).toEqual([]);
  expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([]);
  await info.attach('foundation-learner-journey.json',{body:JSON.stringify({commit:process.env.GITHUB_SHA??'local',originDenied:true,physicalBoardTested:false,records},null,2),contentType:'application/json'});
  await context.setOffline(false);
});
