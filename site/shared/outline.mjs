import {lessons,modules} from '../course/lessons.mjs';
import {armLessons} from '../arm/lessons.mjs';
import {completed,toggleComplete,getPrediction,savePrediction} from './progress.mjs';
import {icon} from './icons.mjs';
import {focusEditor} from './challenge-flow.mjs';
const root=new URL('../',import.meta.url);
const entries=(list,category,route,param='lab')=>list.map(l=>({...l,key:category+':'+l.id,url:new URL(route+'?'+param+'='+encodeURIComponent(l.id),root).href}));
export const rvEntries=entries(lessons,'rv','course/');
export const armEntries=entries(armLessons,'arm','arm/');
export const baselineEntries=entries([{id:'baseline',title:'Light an LED using CPU instructions'},{id:'led',title:'GPIO mux and pad'},{id:'input',title:'GPIO3 button'},{id:'timer',title:'Timer polling'}],'baseline','assembly/','profile');
export const groups=[...modules.map((name,i)=>({name:i+'. '+name,items:rvEntries.filter(l=>l.module===i)})),{name:'ARM comparisons',items:armEntries},{name:'Assembly experiments',items:baselineEntries}];
const allLessons=groups.flatMap(group=>group.items);
const total=allLessons.length;
const lastLessonKey=root.pathname+':last-lesson';
function el(tag,props={},text=''){let x=document.createElement(tag);Object.assign(x,props);x.textContent=text;return x;}
export function buildOutline(host,{current=null,onSelect=null,openGroupKey=current}={}){
  const state=completed();host.replaceChildren();
  for(const [i,g] of groups.entries()){
    const d=document.createElement('details');d.dataset.group=String(i);
    d.open=g.items.some(l=>l.key===openGroupKey);
    const sum=el('summary'),arrow=el('span',{className:'outline-arrow'});
    arrow.append(el('span',{className:'module-count'},g.items.filter(l=>state.has(l.key)).length+' / '+g.items.length));
    arrow.insertAdjacentHTML('beforeend',icon('expand_more'));sum.append(el('span',{},g.name),arrow);
    const ul=el('ul',{className:'module-links'});
    for(const l of g.items){
      const li=el('li'),a=el('a',{href:l.url},l.module!==undefined?l.module+'.'+(g.items.indexOf(l)+1)+' · '+l.title:l.title);a.dataset.entry=l.key;
      if(l.key===current)a.setAttribute('aria-current','page');
      if(state.has(l.key)){const m=el('span',{className:'completion-mark'});m.innerHTML=icon('check');m.setAttribute('aria-label','Completed');a.append(m);}
      if(onSelect)a.addEventListener('click',e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&e.button===0&&onSelect(l)){e.preventDefault();}});
      li.append(a);ul.append(li);
    }
    d.append(sum,ul);host.append(d);
  }
}
function progressText(){const state=completed();return groups.flatMap(g=>g.items).filter(l=>state.has(l.key)).length+' / '+total+' lessons and assembly experiments complete';}
export function setupHome(){
  function refreshHome(){
    let lastKey;
    try{lastKey=localStorage.getItem(lastLessonKey);}catch{}
    const marks=completed();
    const lastIndex=allLessons.findIndex(lesson=>lesson.key===lastKey);
    const last=allLessons[lastIndex];
    const firstUnmarked=allLessons.find(lesson=>!marks.has(lesson.key));
    let target=allLessons[0], label='Start the course';
    if(!firstUnmarked){
      label='Review course';
    }else if(last&&!marks.has(last.key)){
      target=last;
      label='Resume lesson';
    }else if(last||allLessons.some(lesson=>marks.has(lesson.key))){
      target=allLessons.slice(lastIndex+1).find(lesson=>!marks.has(lesson.key))||firstUnmarked;
      label='Continue course';
    }
    const start=document.getElementById('course-start');
    start.href=target.url;
    start.textContent=label==='Start the course'?label:label+' · '+target.title;
    buildOutline(document.getElementById('home-modules'),{openGroupKey:target.key});
    document.getElementById('home-progress').textContent=progressText();
  }
  refreshHome();
  window.addEventListener('pageshow',event=>{if(event.persisted)refreshHome();});
}
// Shared lesson navigation and learner-owned completion. This does not modify
// source or execution state when the outline is opened, closed or browsed.
export function createLessonChrome({list,current,onSelect,host,before,lessonJump,routeParam='lab'}){
  const row=el('div',{className:'course-row'}),toggle=el('button',{type:'button',id:'contents-toggle'},'Course contents');
  toggle.insertAdjacentHTML('beforeend',icon('expand_more'));toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','course-outline');
  const crumb=el('span',{className:'crumbs',id:'course-crumbs'});
  row.append(toggle,crumb);
  const outline=el('nav',{className:'course-outline',id:'course-outline',hidden:true});
  outline.setAttribute('aria-label','Course contents');
  const progress=el('span',{className:'course-progress',id:'course-progress'});
  const outlineHeader=el('div',{className:'outline-header'});
  outlineHeader.append(el('a',{href:root.href},'Course home'),progress);
  const outlineGroups=el('div');
  outline.append(outlineHeader,outlineGroups);
  host.before(row,outline);
  const openEditor=document.getElementById('open-editor');
  openEditor.onclick=()=>focusEditor('source');
  openEditor.disabled=false;
  const prediction=el('div',{className:'prediction'}),label=el('label',{htmlFor:'prediction'},'Prediction (optional)'),input=el('input',{id:'prediction',type:'text',maxLength:2000,placeholder:'What do you expect to observe?'});
  prediction.append(label,input);before.before(prediction);
  const end=el('section',{className:'lesson-end'}),h=el('h3',{},'Lesson completion'),complete=el('button',{className:'complete',type:'button'}),cards=el('div',{className:'lesson-nav-cards'});
  complete.setAttribute('aria-pressed','false');end.append(h,complete,cards);lessonJump.before(end);
  let active=current, initialized=false;
  const heading=document.querySelector('main h1');
  heading.tabIndex=-1;
  function showLessonStart(){
    heading.focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  const get=()=>list.find(l=>l.id===active)||list[0];
  function navigate(entry){
    close();
    if(entry.id===active)showLessonStart();
    else onSelect(entry.id);
  }
  function close(){outline.hidden=true;toggle.setAttribute('aria-expanded','false');}
  function open(){outline.hidden=false;toggle.setAttribute('aria-expanded','true');buildOutline(outlineGroups,{current:get().key,onSelect:l=>{if(list.some(i=>i.key===l.key)){navigate(l);return true;}return false;}});}
  toggle.onclick=()=>outline.hidden?open():close();
  outline.addEventListener('keydown',e=>{if(e.key==='Escape'){close();toggle.focus();}});
  input.oninput=()=>savePrediction(get().key,input.value);
  complete.onclick=()=>{toggleComplete(get().key);refresh(active);};
  function refresh(id){
    const changed=initialized&&active!==id;
    active=id;const l=get(),i=list.indexOf(l),g=groups.find(x=>x.items.some(x=>x.key===l.key));
    progress.textContent=progressText();
    if(!initialized||changed){
      try{localStorage.setItem(lastLessonKey,l.key);}catch{}
    }
    const position=g.items.indexOf(l)+1;
    crumb.textContent=g.name+' · Lesson '+position+' of '+g.items.length;
    document.title=l.title+' · Pico Embedded Systems Lab';
    const url=new URL(location.href);
    if(url.searchParams.get(routeParam)!==id){
      url.searchParams.set(routeParam,id);
      if(changed)url.hash='';
      if(initialized)history.pushState(null,'',url);
      else history.replaceState(null,'',url);
    }
    initialized=true;
    if(changed)showLessonStart();
    input.value=getPrediction(l.key);
    const done=completed().has(l.key);complete.textContent=done?'Completed · mark incomplete':'Mark lesson complete';complete.setAttribute('aria-pressed',String(done));
    cards.replaceChildren();
    for(const [label,n] of [['Previous lesson',list[i-1]],['Next lesson',list[i+1]]]){
      const a=el('a',{href:n?.url||root.href});a.append(el('small',{},label),el('strong',{},n?.title||'Course home'));
      if(n&&onSelect)a.addEventListener('click',e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&e.button===0){e.preventDefault();navigate(n);}});cards.append(a);
    }
    if(!outline.hidden)open();
  }
  window.addEventListener('popstate',()=>{
    const id=new URL(location.href).searchParams.get(routeParam)||list[0].id;
    if(id!==active&&list.some(l=>l.id===id))onSelect(id);
  });
  return {refresh,close};
}
