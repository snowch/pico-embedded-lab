import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {lessons} from '../../site/course/lessons.mjs';
import {armLessons} from '../../site/arm/lessons.mjs';
import {rvCases} from '../assembly-physical-cases.mjs';

test('qualification inventory, routes, preview labels and responsive shell remain consistent',async({page},info)=>{
  await page.goto('/coverage/');
  const total=lessons.length+armLessons.length+rvCases.length;
  await expect(page.getByRole('heading',{name:'Lab qualification'})).toBeVisible();
  await expect(page.getByRole('button',{name:'App status and offline access'})).toBeVisible();
  await expect(page.getByRole('button',{name:/Switch to (dark|light) theme/})).toBeVisible();
  await expect(page.locator('#summary')).toHaveText(lessons.length+' RV32 course labs + '+armLessons.length+' ARM labs + '+rvCases.length+' standalone assembly experiments = '+total+' profiles; '+total+' of '+total+' SDK-linked physical candidate profiles, zero connected-board passes.');
  const rows=page.locator('#rows tr, #baseline-rows tr');
  await expect(rows).toHaveCount(total);
  const actual=await rows.evaluateAll(rs=>rs.map(r=>({href:r.querySelector('a').getAttribute('href'),status:r.cells[3].textContent,candidate:r.cells[2].textContent})));
  expect(actual.map(x=>x.href)).toEqual([...lessons.map(l=>'../course/?lab='+l.id),...armLessons.map(l=>'../arm/?lab='+l.id),...rvCases.map(l=>'../assembly/?profile='+l.id)]);
  expect(new Set(actual.map(x=>x.href)).size).toBe(total);
  expect(actual.every(x=>x.status==='Not tested'&&x.candidate.startsWith('SDK-linked candidate'))).toBe(true);
  await expect(page.getByRole('link',{name:'Physical qualification queue (NOT TESTED)'})).toHaveAttribute('href',/docs\/physical-validation-plan\.md$/);
  async function checkGeometry(){
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    for(const region of await page.locator('.coverage-table').all()){
      await expect(region).toHaveAttribute('tabindex','0');
      const g=await region.evaluate(e=>({client:e.clientWidth,scroll:e.scrollWidth,columns:[...e.querySelectorAll('th')].map(t=>t.getBoundingClientRect().width)}));
      expect(g.columns[1]).toBeGreaterThanOrEqual(120);expect(g.columns[3]).toBeGreaterThanOrEqual(100);
      if(g.scroll>g.client){
        await region.focus();await expect(region).toBeFocused();await page.keyboard.press('ArrowRight');
        await expect.poll(()=>region.evaluate(e=>e.scrollLeft)).toBeGreaterThan(0);
        // Keyboard scrolling can animate. Wait for its real position to
        // settle before moving to the far column and returning for screenshots.
        await region.evaluate(e=>new Promise(resolve=>{
          let last=e.scrollLeft,stable=0;
          const tick=()=>{const now=e.scrollLeft;stable=now===last?stable+1:0;last=now;
            if(stable>=6)resolve();else requestAnimationFrame(tick);};
          requestAnimationFrame(tick);
        }));
        await region.evaluate(e=>e.scrollTo({left:e.scrollWidth,behavior:'instant'}));
        expect(await region.evaluate(e=>e.querySelector('thead th:last-child').getBoundingClientRect().right<=e.getBoundingClientRect().right+1)).toBe(true);
        await region.evaluate(e=>e.scrollTo({left:0,behavior:'instant'}));
        await expect.poll(()=>region.evaluate(e=>e.scrollLeft)).toBe(0);
      }
    }
  }
  await checkGeometry();
  if(info.project.name==='desktop-light'){
    const original=page.viewportSize();await page.setViewportSize({width:320,height:844});
    await checkGeometry();await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:info.outputPath('qualification-320.png')});
    await page.setViewportSize(original);
  }
  expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([]);
  await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:info.outputPath('qualification.png')});
  for(const [href,label,id] of [
    ['../course/?lab=clock-reset','Choose a lab','clock-reset'],
    ['../arm/?lab=arm-memory','Choose an ARM comparison','arm-memory'],
    ['../assembly/?profile=timer','Program / model','timer']
  ]){
    await page.locator('a[href="'+href+'"]').click();
    await expect(page.getByLabel(label)).toHaveValue(id);
    await expect(page.locator('#hardware')).toContainText('Not tested on connected physical hardware');
    await page.goBack();await expect(page.locator('#summary')).toContainText(total+' of '+total);
  }
  await info.attach('qualification-inventory.json',{body:JSON.stringify({commit:process.env.GITHUB_SHA??'local',physicalBoardTested:false,records:actual},null,2),contentType:'application/json'});
});
