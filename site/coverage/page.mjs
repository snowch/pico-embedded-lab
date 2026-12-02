import {lessons} from '../course/lessons.mjs';
import {armLessons} from '../arm/lessons.mjs';
const rows=document.getElementById('rows');
const profiles={shared:'SDK-linked candidate',analog:'SDK-linked candidate · physical input variable',replay:'SDK-linked candidate · local CPU replay',none:'Not implemented'};
for(const [list,route,arch] of [[lessons,'course','RV32'],[armLessons,'arm','ARM']]){
  for(const l of list){
    const row=rows.insertRow(),link=document.createElement('a');
    link.href='../'+route+'/?lab='+encodeURIComponent(l.id);link.textContent=l.title;row.insertCell().append(link);
    row.insertCell().textContent=arch+' · functional model checks';
    row.insertCell().textContent=profiles[l.hardware?.profile??'none'];
    row.insertCell().textContent='Not tested';
  }
}
document.getElementById('summary').textContent=lessons.length+' RV32 course labs + '+armLessons.length+' ARM labs; '+lessons.filter(l=>l.hardware.profile!=='none').length+' SDK-linked physical candidate profiles, zero connected-board passes.';
