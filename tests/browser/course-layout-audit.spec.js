import {openWalkthrough} from './walkthrough.mjs';
import {test,expect} from '@playwright/test';
import {lessons} from '../../site/course/lessons.mjs';
import {armLessons} from '../../site/arm/lessons.mjs';
import {referenceDesigns} from '../../site/course/reference-design.mjs';
import {armDesigns,baselineDesigns} from '../../site/shared/assembly-designs.mjs';

// Exact-course geometry checks, not a claim of human learning effectiveness.
test('all 664 course configurations retain focused layout and actionable challenge hints',async({browser,baseURL},info)=>{
  test.skip(info.project.name!=='desktop-light','Complete layout matrix runs once, at explicit viewports and color schemes.');
  test.setTimeout(360000);
  const jobs=[320,390,820,1440].flatMap(width=>['light','dark'].map(theme=>({width,theme})));
  const records=[];
  async function inspect(page,id,width,theme,design,editor,led,manual=false){
    await expect(page.getByRole('button',{name:'App status and offline access'})).toBeVisible();
    if(editor){
      await expect(page.getByRole('textbox',{name:editor,exact:true})).toBeVisible();
      await expect(page.locator('#hardware')).toBeVisible();
      if(id==='pio-capture'){
        const frame=page.locator('#digital-model svg');await expect(frame).toBeVisible();
        expect(await frame.evaluate(e=>e.getBoundingClientRect().width<=e.parentElement.getBoundingClientRect().width+1)).toBe(true);
      }
      if(id==='i2c-display'){
        const frame=page.locator('#display-panel svg');
        await expect(frame).toBeVisible();
        const geometry=await frame.evaluate(e=>{const b=e.getBoundingClientRect(),p=e.parentElement.getBoundingClientRect();return {width:b.width,height:b.height,inside:b.right<=p.right+1&&b.left>=p.left-1};});
        expect(geometry.inside).toBe(true);expect(geometry.width).toBeGreaterThan(100);
        expect(Math.abs(geometry.width/geometry.height-2)).toBeLessThan(.05);
      }
    }
    if(design){
      await openWalkthrough(page);
      if(id==='boot-first'){
        await expect(page.locator('.boot-path li')).toHaveCount(5);
        const physical=await page.locator('.boot-path li').evaluateAll(es=>es.map(e=>{const b=e.getBoundingClientRect(),r=document.createRange();r.selectNodeContents(e);return [...r.getClientRects()].every(t=>t.left>=b.left-1&&t.right<=b.right+1&&t.top>=b.top-1&&t.bottom<=b.bottom+1);}));
        expect(physical.every(Boolean),id+' physical boot diagram text bounds').toBe(true);
      }
      const flow=page.locator('.concept-flow');
      await expect(flow.locator('li')).toHaveCount(design.stages.length);
      const boxes=await flow.locator('li').evaluateAll(es=>es.map(e=>{
        const r=e.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(e);
        return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,text:[...range.getClientRects()].map(t=>({left:t.left,right:t.right,top:t.top,bottom:t.bottom}))};
      }));
      for(let i=0;i<boxes.length;i++){
        const b=boxes[i];
        expect(b.text.every(t=>t.left>=b.left-1&&t.right<=b.right+1&&t.top>=b.top-1&&t.bottom<=b.bottom+1),id+' stage '+i+' label bounds').toBe(true);
        if(i)expect(width<=600?b.top-boxes[i-1].bottom:b.left-boxes[i-1].right,id+' stage gap').toBeGreaterThanOrEqual(18);
      }
      if(led)await expect(page.locator('#led-label')).toBeVisible();else await expect(page.locator('#led-label')).toBeHidden();
      const starterGuide=page.locator('#foundation-guide');
      await expect(starterGuide.getByRole('heading',{name:'Read the starter'})).toBeVisible();
      await expect(starterGuide.getByRole('heading',{name:'Predict and compare'})).toBeVisible();
      expect(await starterGuide.evaluate(e=>e.compareDocumentPosition(document.querySelector('#source'))&Node.DOCUMENT_POSITION_FOLLOWING),id+' starter guide precedes editor').toBeTruthy();
      expect(await starterGuide.locator('.starter-notes code').count(),id+' has original starter excerpts').toBeGreaterThan(0);
      for(const code of await page.locator('.starter-notes code').all()){
        expect(await code.evaluate(e=>e.scrollWidth<=e.clientWidth+1),id+' annotation code overflow').toBe(true);
      }
      const guide=page.locator(manual?'#experiment':'#challenge');
      await expect(guide).toBeVisible();
      if(!manual){
        await guide.locator('summary').click();
        await expect(guide.locator('code')).toHaveCount(2);
        for(const code of await guide.locator('code').all())await expect(code).toBeVisible();
        await expect(page.locator('#check-state')).toContainText('generate model evidence');
        await expect(page.locator('#check')).toBeDisabled();
      }
      const targets=await guide.locator('button').evaluateAll(bs=>bs.map(b=>b.getBoundingClientRect().height));
      expect(targets.every(h=>h>=48),id+' challenge target size').toBe(true);
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id+' document overflow').toBe(true);
    const heights=await page.locator('header button').evaluateAll(bs=>bs.map(b=>b.getBoundingClientRect().height));
    expect(heights.every(h=>h>=48),id+' header target size').toBe(true);
    records.push({id,width,theme,pass:true});
    if(['home','boot-first','boot-stack','sections-layout','uf2-transfer','c-return','scope-dma','arm-memory','baseline:timer'].includes(id)){
      await page.screenshot({path:info.outputPath(id.replace(':','-')+'-'+width+'-'+theme+'.png')});
      if(design)await page.locator(manual?'#experiment':'#challenge').screenshot({path:info.outputPath(id.replace(':','-')+'-challenge-'+width+'-'+theme+'.png')});
    }
  }
  async function worker(){
    while(jobs.length){
      const {width,theme}=jobs.shift(),context=await browser.newContext({viewport:{width,height:900},colorScheme:theme,baseURL}),page=await context.newPage();
      try{
        await page.goto('/');await inspect(page,'home',width,theme);
        await page.goto('/course/');
        for(const l of lessons){
          await page.getByLabel('Choose a lab').selectOption(l.id);
          await inspect(page,l.id,width,theme,referenceDesigns[l.id],l.language==='assembly'?'Editable RISC-V assembly':'Editable C program',!!referenceDesigns[l.id].gpio);
        }
        await page.goto('/arm/');
        for(const l of armLessons){
          await page.getByLabel('Choose an ARM comparison').selectOption(l.id);
          await inspect(page,l.id,width,theme,armDesigns[l.id],'Editable Thumb assembly',!!armDesigns[l.id].gpio);
        }
        await page.goto('/assembly/');
        for(const [id,d] of Object.entries(baselineDesigns)){
          await page.getByLabel('Program / model').selectOption(id);
          await inspect(page,'baseline:'+id,width,theme,d,'RISC-V assembly',true,true);
        }
      }finally{await context.close();}
    }
  }
  try{await Promise.all([worker(),worker(),worker()]);expect(records).toHaveLength(664);}
  finally{await info.attach('course-layout-audit.json',{body:JSON.stringify({commit:process.env.GITHUB_SHA??'local',physicalBoardTested:false,records},null,2),contentType:'application/json'});}
});
