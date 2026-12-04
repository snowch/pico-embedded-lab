import {lessons} from '../course/lessons.mjs';
import {armHardware} from '../course/hardware.mjs';
import {armLessons} from '../arm/lessons.mjs';
const rows=document.getElementById('rows');
const profiles={scope:'SDK-linked candidate · one-channel time-series',concurrency:'SDK-linked candidate · actual IRQ / multicore launch',serial:'SDK-linked candidate · real peripheral transport',shared:'SDK-linked candidate',analog:'SDK-linked candidate · physical input variable',replay:'SDK-linked candidate · local CPU replay',none:'Not implemented'};
for(const [list,route,arch] of [[lessons,'course','RV32'],[armLessons,'arm','ARM']]){
  for(const l of list){
    const row=rows.insertRow(),link=document.createElement('a');
    link.href='../'+route+'/?lab='+encodeURIComponent(l.id);link.textContent=l.title;row.insertCell().append(link);
    row.insertCell().textContent=arch+' · functional model checks';
    row.insertCell().textContent=l.id==='station-location'?'SDK-linked candidate · ADC/SPI + local CPU replay':profiles[arch==='ARM'?armHardware(l).profile:l.hardware?.profile??'none'];
    row.insertCell().textContent='Not tested';
  }
}
document.getElementById('summary').textContent=lessons.length+' RV32 course labs + '+armLessons.length+' ARM labs; '+(lessons.filter(l=>l.hardware.profile!=='none').length+armLessons.filter(l=>armHardware(l).profile!=='none').length)+' SDK-linked physical candidate profiles, zero connected-board passes.';

const baselineRows=document.getElementById('baseline-rows');
for(const [id,title] of [['baseline','SIO-only LED'],['led','GPIO mux and pad'],['input','GPIO3 button'],['timer','Timer polling']]){
  const row=baselineRows.insertRow(),link=document.createElement('a');
  link.href='../assembly/?profile='+id;link.textContent=title;row.insertCell().append(link);
  row.insertCell().textContent='RV32 · functional model checks';
  row.insertCell().textContent='SDK-linked candidate'+(id==='timer'?' · visible physical delay scaling':'');
  row.insertCell().textContent='Not tested';
}
