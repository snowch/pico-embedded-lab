import {openWalkthrough} from './walkthrough.mjs';
import {test,expect} from './origin-denial.mjs';
import {editorValue} from './editors.mjs';
import {gpioEventNotes} from '../../site/course/gpio-event-notes.mjs';
import {lessons} from '../../site/course/lessons.mjs';
import AxeBuilder from '@axe-core/playwright';

const cases={
  'pad-isolation':{field:'Modeled LED state',starter:'Off',edit:'On'},
  'button-c':{field:'Modeled LED state',starter:'On',edit:'Off'},
  'counter':{field:'Low four latch bits',starter:'0b0101',edit:'0b1001'},
  'traffic-state':{field:'Decoded modeled state',starter:'Green',edit:'Amber'},
  'timer-c':{field:'Modeled LED state',starter:'On',edit:'Off'},
  'debounce-fixture':{field:'Accepted transition count',starter:'2',edit:'6'},
  'machine-timer-irq':{field:'Returned integer',starter:'1',edit:'2'},
  'machine-ecall':{field:'Returned restored MIE bit',starter:'0',edit:'1'}
};
test('fresh Module 2/3 learner predicts, observes and edits all eight labs offline',async({page,context,originGate},info)=>{
  test.setTimeout(180000);
  const remote=[];
  page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))remote.push(r.url());});
  await page.goto(originGate.url('/course/?lab=pad-isolation'));
  await page.getByRole('button',{name:'App status and offline access'}).click();
  await page.getByRole('button',{name:'Prepare offline use'}).click();
  await expect(page.locator('#offline-status')).toContainText('Offline ready',{timeout:30000});
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await page.locator('#offline-dialog').getByRole('button',{name:'Close'}).click();
  originGate.deny();await context.setOffline(true);await page.reload();
  const select=page.getByLabel('Choose a lab'),build=page.getByRole('button',{name:'Build & run'}),check=page.getByRole('button',{name:'Check challenge'}),guide=page.locator('#foundation-guide');
  const metric=label=>page.locator('#reference-results dt').filter({hasText:label}).locator('..').locator('dd').first();
  const records=[];
  async function extra(id,edited){
    if(id==='pad-isolation'){
      await expect(metric('GPIO25 isolation')).toHaveText(edited?'ISO clear':'Isolated');
      await expect(metric('SIO output latch')).toHaveText('0x02000000');await expect(metric('SIO output enable')).toHaveText('0x02000000');
    }
    if(id==='button-c'){await expect(metric('Model GPIO3 input')).toHaveText('High');await expect(metric('Returned input test')).toHaveText('1');}
    if(id==='counter'){await expect(metric('Returned low-bit count')).toHaveText(edited?'9':'5');await expect(page.locator('#led-label')).toBeHidden();}
    if(id==='traffic-state'){await expect(metric('Actual low-three mask')).toHaveText(edited?'0b010':'0b100');await expect(metric('Returned mask')).toHaveText(edited?'2':'4');await expect(page.locator('#led-label')).toBeHidden();}
    if(id==='timer-c'){
      await expect(metric('Returned delay constant')).toHaveText('64');
      const ticks=Number(await metric('Release → OUT write (model ticks)').textContent());expect(ticks).toBeGreaterThanOrEqual(64);
    }
    if(id==='machine-ecall'){
      await expect(metric('Machine trap count')).toHaveText('1');
      await expect(metric('Last model trap cause')).toHaveText('0x0000000b');
      await expect(metric('Actual handler count')).toHaveText('1');
      await expect(metric('Handler MSTATUS (MPP/MPIE/MIE)')).toHaveText(edited?'0x00001880':'0x00001800');
      await expect(metric('MIE before ECALL (mask)')).toHaveText(edited?'0x00000008':'0x00000000');
      await expect(metric('MSTATUS after MRET (mask)')).toHaveText(edited?'0x00000088':'0x00000080');
      await expect(metric('Resume delta (bytes)')).toHaveText('4');
      await expect(metric('Actual resume count')).toHaveText('1');
      const saved=Number(await metric('Saved ECALL PC').textContent()),target=Number(await metric('Programmed return PC').textContent()),resumed=Number(await metric('Actual resumed PC').textContent());
      expect(saved).toBeGreaterThanOrEqual(0x20000000);expect(target).toBe(saved+4);expect(resumed).toBe(target);
    }
    if(id==='machine-timer-irq'){
      await expect(metric('Machine trap count')).toHaveText('1');await expect(metric('Actual ISR count in SRAM')).toContainText('1 @');
      await expect(metric('Last model trap cause')).toHaveText('0x80000007');
    }
  }
  for(const [i,[id,c]] of Object.entries(cases).entries())await test.step(id,async()=>{
    if(i)await page.getByRole('link',{name:/^Next lesson/}).click();
    await expect(select).toHaveValue(id);
    const l=lessons.find(x=>x.id===id),notes=gpioEventNotes[id],prediction=page.getByLabel('Prediction (optional)');
    await openWalkthrough(page);
    await expect(guide.getByRole('heading',{name:'Read the starter'})).toBeVisible();
    await expect(guide.locator('.starter-notes dt')).toHaveCount(notes.snippets.length);
    for(const [,code] of notes.snippets)await expect(guide.locator('.starter-notes code').filter({hasText:code}).first()).toBeVisible();
    expect(await guide.evaluate(e=>e.compareDocumentPosition(document.querySelector('#prediction'))&Node.DOCUMENT_POSITION_FOLLOWING)).toBeTruthy();
    await expect(prediction).toBeEmpty();await expect(page.locator('#hardware')).toBeVisible();await expect(check).toBeDisabled();
    await prediction.fill('I predict '+c.field+' will be '+c.starter+' from the code.');
    if(id==='button-c'){
      const input=page.getByLabel('Virtual GPIO3 level');
      await input.selectOption('low');await build.click();await expect(metric('Model GPIO3 input')).toHaveText('Low');
      await expect(metric('Returned input test')).toHaveText('0');await expect(metric('Modeled LED state')).toHaveText('Off');
      await input.selectOption('high');await expect(check).toBeDisabled();
    }
    if(id==='machine-ecall'){
      const editor=page.getByRole('textbox',{name:'Editable C program',exact:true});
      await editor.fill(l.source.replace('enable=0','enable=2'));
      await build.click();await expect(metric('Returned restored MIE bit')).toHaveText('4294967295');
      await expect(metric('Machine trap count')).toHaveText('0');await expect(metric('Saved ECALL PC')).toHaveText('—');
      await page.getByRole('button',{name:'Restore starter'}).click();await expect.poll(()=>editorValue(page)).toBe(l.source);
      await prediction.fill('I predict '+c.field+' will be '+c.starter);
    }
    await build.click();await expect(metric(c.field)).toHaveText(c.starter);await expect(check).toBeEnabled();await extra(id,false);
    const original=await editorValue(page),editor=page.getByRole('textbox',{name:'Editable C program',exact:true});
    expect(original).toBe(l.source);
    const challenge=page.locator('#challenge');await challenge.getByText('Show exact edit hint').click();
    const [from,to]=await challenge.locator('code').allTextContents();expect([from,to]).toEqual([l.challenge.from,l.challenge.to]);
    await challenge.getByRole('button',{name:'Go to Editable C program'}).click();await expect(editor).toBeFocused();
    await editor.fill(original.replace(from,to));await expect(check).toBeDisabled();
    await build.click();await expect(metric(c.field)).toHaveText(c.edit);await extra(id,true);await check.click();await expect(page.locator('#feedback')).toContainText('Challenge passed');
    await expect(prediction).toHaveValue(/I predict/);
    await guide.locator('.starter-notes').screenshot({path:info.outputPath(id+'-annotations.png')});
    await page.locator('#reference-results').screenshot({path:info.outputPath(id+'-observations.png')});
    await page.getByRole('button',{name:'Build physical candidate UF2'}).click();
    await expect(page.locator('#status')).toContainText('Connected-board execution unverified');
    await expect(page.locator('#physical-uf2')).toHaveAttribute('href',/^blob:/);
    if(id==='machine-ecall')await expect(page.locator('#physical-inspection')).toContainText('<isr_riscv_machine_exception>:');
    records.push({id,field:c.field,starter:c.starter,edited:c.edit,physicalBoardTested:false});
  });
  expect(records).toHaveLength(8);expect(remote).toEqual([]);
  expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([]);
  await info.attach('gpio-event-learner-journey.json',{body:JSON.stringify({commit:process.env.GITHUB_SHA??'local',originDenied:true,physicalBoardTested:false,records},null,2),contentType:'application/json'});
  await context.setOffline(false);
});
