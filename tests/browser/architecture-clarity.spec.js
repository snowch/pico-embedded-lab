import {openWalkthrough} from './walkthrough.mjs';
import {test,expect} from './origin-denial.mjs';
import {editorValue} from './editors.mjs';
import {comparisonNotes,armNotes,baselineNotes} from '../../site/shared/architecture-notes.mjs';
import {lessons} from '../../site/course/lessons.mjs';
import {armLessons} from '../../site/arm/lessons.mjs';
import {rvCases} from '../assembly-physical-cases.mjs';
import {baselineGuides} from '../../site/shared/challenge-flow.mjs';
import AxeBuilder from '@axe-core/playwright';
const rvFields={
  'abi-mixed':{'Returned difference':['42','32']},
  'compare-loop':{'Returned sum':['15','10'],'Executed model instructions (including hold loop)':[/^[1-9]\d*$/,/^[1-9]\d*$/]},
  'compare-memory':{'Actual SRAM value':[/^42 @ 0x[0-9a-f]+$/,/^30 @ 0x[0-9a-f]+$/],'Returned a0':['42','30']}
};
const armFields={
  'arm-add':{'Actual r0 integer':['42','30'],'APSR NZCV bits':['0x00000000','0x00000000']},
  'arm-loop':{'Actual r0 sum':['15','10'],'Final r1 loop count':['0','0'],'APSR NZCV bits':['0x60000000','0x60000000']},
  'arm-call':{'Actual r0 difference':['42','32'],'Final stack pointer':['0x20082000','0x20082000'],'Final link register':['0x20000009','0x20000009']},
  'arm-gpio':{'GPIO25 mux':['SIO (5)','SIO (5)'],'GPIO25 isolation':['ISO clear','ISO clear'],'Actual SIO latch':['0x02000000','0x00000000'],'Modeled LED state':['On','Off']},
  'arm-memory':{'Actual SRAM word':[/^42 @ 0x[0-9a-f]+$/,/^30 @ 0x[0-9a-f]+$/],'Actual r0 reload':['42','30']}
};
test('fresh offline learner compares three RV32, five Thumb and four standalone assembly guides',async({page,context,originGate},info)=>{
  test.setTimeout(300000);
  const remote=[];page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))remote.push(r.url());});
  await page.goto(originGate.url('/course/?lab=abi-mixed'));
  await page.getByRole('button',{name:'App status and offline access'}).click();await page.getByRole('button',{name:'Prepare offline use'}).click();
  await expect(page.locator('#offline-status')).toContainText('Offline ready',{timeout:30000});await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await page.locator('#offline-dialog').getByRole('button',{name:'Close'}).click();originGate.deny();await context.setOffline(true);await page.reload();
  const records=[],build=page.getByRole('button',{name:'Build & run'}),check=page.getByRole('button',{name:'Check challenge'}),guide=page.locator('#foundation-guide'),status=page.locator('#status');
  const metric=(host,label)=>page.locator(host+' dt').filter({hasText:label}).locator('..').locator('dd').first();
  async function annotations(notes,sourceLabel){
    await openWalkthrough(page);
    await expect(guide.getByRole('heading',{name:'Read the starter'})).toBeVisible();await expect(guide.getByRole('heading',{name:'Predict and compare'})).toBeVisible();
    await expect(guide.locator('.starter-notes dt')).toHaveCount(notes.snippets.length);await expect(page.locator('#hardware')).toBeVisible();
    for(const [origin,code] of notes.snippets){
      const excerpt=guide.locator('.starter-notes dt').filter({has:page.locator('code').filter({hasText:code})}).first();
      await expect(excerpt).toBeVisible();await expect(excerpt.locator('small')).toHaveText(origin==='assembly'?'Assembly companion':sourceLabel);
    }
    expect(await guide.evaluate(e=>e.compareDocumentPosition(document.querySelector('#source'))&Node.DOCUMENT_POSITION_FOLLOWING)).toBeTruthy();
  }
  async function edit(name,original,from,to,button){
    const editor=page.getByRole('textbox',{name,exact:true});
    expect(await editorValue(page)).toBe(original);
    await button.click();await expect(editor).toBeFocused();
    for(const _ of from)await editor.press('Shift+ArrowRight');
    await page.keyboard.insertText(to);await expect.poll(()=>editorValue(page)).toBe(original.replace(from,to));
  }
  async function candidate(){
    await page.getByRole('button',{name:'Build physical candidate UF2'}).click();
    await expect(status).toContainText('Connected-board execution unverified');await expect(page.locator('#physical-uf2')).toHaveAttribute('href',/^blob:/);
  }
  async function canonical(l,notes,fields,architecture){
    const arm=architecture==='ARM',host=arm?'#arm-focused':'#reference-results',name=arm?'Editable Thumb assembly':'Editable C program';
    await annotations(notes,arm?'Thumb editor':'C editor');await expect(check).toBeDisabled();
    if(!arm)await page.getByLabel('Prediction (optional)').fill('I predict the result using the original source.');
    if(l.assembly)expect(await editorValue(page,'assembly')).toBe(l.assembly);
    const observed={};
    if(l.id==='arm-call'){
      // BL and PUSH actually execute before inspecting the stack. Run more restores it.
      await page.getByRole('button',{name:'Build & step'}).click();await expect(status).toContainText('Paused at entry');
      await expect(metric(host,'Current stack pointer')).toHaveText('0x20082000');
      await expect(metric(host,'Current result register (not completed)')).toHaveText('0');
      for(let i=0;i<4;i++)await page.getByRole('button',{name:'Step',exact:true}).click();
      await expect(metric(host,'Current stack pointer')).toHaveText('0x20081ff8');
      await expect(metric(host,'Current link register')).toHaveText('0x20000009');
      observed.stackDuringCall=await metric(host,'Current stack pointer').textContent();
      await page.getByRole('button',{name:'Run more'}).click();
    }else await build.click();
    for(const [label,v] of Object.entries(fields)){await expect(metric(host,label)).toHaveText(v[0]);observed[label]=[await metric(host,label).textContent()];}
    await expect(check).toBeEnabled();
    const hint=page.locator('#challenge');await hint.getByText('Show exact edit hint').click();const [from,to]=await hint.locator('code').allTextContents();
    expect([from,to]).toEqual([l.challenge.from,l.challenge.to]);await edit(name,l.source,from,to,hint.getByRole('button',{name:'Go to '+name}));
    await expect(check).toBeDisabled();await build.click();
    for(const [label,v] of Object.entries(fields)){await expect(metric(host,label)).toHaveText(v[1]);observed[label].push(await metric(host,label).textContent());}
    await check.click();await expect(page.locator('#feedback')).toContainText('Challenge passed');await expect(page.locator('#inspection')).toContainText(arm?'elf32-littlearm':'elf32-littleriscv');
    await guide.locator('.starter-notes').screenshot({path:info.outputPath(l.id+'-annotations.png')});await page.locator(host).screenshot({path:info.outputPath(l.id+'-observations.png')});
    await candidate();records.push({id:l.id,architecture,observed,physicalBoardTested:false});
  }
  for(const [id,armId] of [['abi-mixed','arm-call'],['compare-loop','arm-loop'],['compare-memory','arm-memory']])await test.step(id+' and '+armId,async()=>{
    await page.getByLabel('Choose a lab').selectOption(id);await canonical(lessons.find(l=>l.id===id),comparisonNotes[id],rvFields[id],'RV32');
    await guide.getByRole('link',{name:'Open the corresponding Thumb exercise'}).click();await expect(page.getByLabel('Choose an ARM comparison')).toHaveValue(armId);
    await canonical(armLessons.find(l=>l.id===armId),armNotes[armId],armFields[armId],'ARM');
    await page.locator('#compare').click();await expect(page.getByLabel('Choose a lab')).toHaveValue(id);
  });
  await page.goto(originGate.url('/arm/?lab=arm-add'));
  for(const id of ['arm-add','arm-gpio'])await test.step(id,async()=>{
    await page.getByLabel('Choose an ARM comparison').selectOption(id);await canonical(armLessons.find(l=>l.id===id),armNotes[id],armFields[id],'ARM');
  });
  expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([]);
  await page.goto(originGate.url('/assembly/?profile=baseline'));
  for(const l of rvCases)await test.step('baseline:'+l.id,async()=>{
    await page.getByLabel('Program / model').selectOption(l.id);await annotations(baselineNotes[l.id],'RISC-V assembly editor');
    const manual=page.locator('#experiment'),g=baselineGuides[l.id],observed={};
    await expect(manual).toContainText('manual comparison');await expect(manual).toContainText(g.from);await expect(manual).toContainText(g.to);await expect(check).toHaveCount(0);
    if(l.id==='input'){
      await page.getByRole('button',{name:'Build & step'}).click();await expect(status).toContainText('Paused at entry');
      const input=page.getByLabel('Virtual GPIO3 level'),run=page.getByRole('button',{name:'Run 2,000 instructions'});
      await input.selectOption('low');await run.click();await expect(page.locator('#led-label')).toHaveText('OFF');
      await input.selectOption('high');await run.click();await expect(page.locator('#led-label')).toHaveText('ON');
      observed.lowBefore='OFF';
    }else{await build.click();await expect(status).toContainText('Paused after 2000 instructions');}
    const out=page.locator('#out'),oe=page.locator('#oe'),led=page.locator('#led-label'),pin=page.locator('#pin-details'),count=page.locator('#timer-transition-count'),interval=page.locator('#timer-last-interval');
    await expect(oe).toHaveText('GPIO 25 SIO OE set');
    if(l.id!=='timer'){await expect(out).toHaveText('0x02000000');await expect(led).toHaveText('ON');}
    if(l.id==='led')await expect(pin).toContainText('pad 0x00000056 · drive enabled');
    if(l.id==='timer'){await expect(count).toHaveText(/^[1-9]\d*$/);expect(Number(await interval.textContent())).toBeGreaterThanOrEqual(64);}
    const snapshot=async()=>({out:await out.textContent(),oe:await oe.textContent(),led:await led.textContent(),pin:await pin.textContent(),count:await count.textContent(),interval:await interval.textContent()});
    observed.starter=await snapshot();
    await edit('RISC-V assembly',l.source,g.from,g.to,manual.getByRole('button',{name:'Go to RISC-V assembly'}));
    await build.click();await expect(status).toContainText('Paused after 2000 instructions');await expect(oe).toHaveText('GPIO 25 SIO OE set');
    if(l.id!=='timer'){
      await expect(led).toHaveText('OFF');await expect(out).toHaveText(l.id==='led'?'0x02000000':'0x00000000');
      if(l.id==='led')await expect(pin).toContainText('pad 0x00000156 · drive disabled');
    }else{
      expect(Number(await interval.textContent())).toBeGreaterThan(Number(observed.starter.interval));
      expect(Number(await interval.textContent())).toBeGreaterThanOrEqual(128);
      expect(Number(await count.textContent())).toBeLessThan(Number(observed.starter.count));
    }
    observed.edited=await snapshot();
    if(l.id==='input'){
      await page.getByLabel('Virtual GPIO3 level').selectOption('low');await page.getByRole('button',{name:'Run 2,000 instructions'}).click();
      await expect(led).toHaveText('ON');observed.lowAfter=await led.textContent();
    }
    await guide.locator('.starter-notes').screenshot({path:info.outputPath('baseline-'+l.id+'-annotations.png')});
    await page.locator(l.id==='timer'?'#timer-observation':'.flow').screenshot({path:info.outputPath('baseline-'+l.id+'-observations.png')});
    await candidate();records.push({id:'baseline:'+l.id,architecture:'RV32',observed,physicalBoardTested:false});
  });
  expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([]);
  expect(records).toHaveLength(12);expect(remote).toEqual([]);
  await info.attach('architecture-learner-journey.json',{body:JSON.stringify({commit:process.env.GITHUB_SHA??'local',originDenied:true,physicalBoardTested:false,records},null,2),contentType:'application/json'});await context.setOffline(false);
});
