// Shared native DOM and the sister course's official Material header controls.
import {mountHeaderControls} from './header-controls.mjs';
import {mountCodeEditors} from './editor.mjs';
const root=new URL('../',import.meta.url);
const $=id=>document.getElementById(id);
const system=matchMedia('(prefers-color-scheme: dark)');
const themeKey=root.pathname+':pico-theme';
let preference='system';
try{preference=localStorage.getItem(themeKey)||'system';}catch{}
if(!['light','dark','system'].includes(preference))preference='system';
function applyTheme(){
  document.documentElement.dataset.theme=preference==='system'?(system.matches?'dark':'light'):preference;
  document.documentElement.style.colorScheme=document.documentElement.dataset.theme;
}
applyTheme();system.addEventListener('change',()=>{if(preference==='system')applyTheme();});
function create(tag,props={},text=''){const el=document.createElement(tag);Object.assign(el,props);el.textContent=text;return el;}
export function dialog(title,id){
  const d=create('dialog',{id});d.setAttribute('aria-labelledby',id+'-title');
  const close=create('button',{type:'button',className:'close-dialog'},'Close');close.onclick=()=>d.close();
  d.append(close,create('h2',{id:id+'-title'},title));
  d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});
  document.body.append(d);return d;
}
export function setupShell(){
  const header=document.querySelector('header');if(!header)return;
  const wrap=create('div',{className:'wrap'}),brand=create('a',{className:'lab-brand',href:root.href});
  const word=create('span');word.append(create('span',{},'Pico Embedded Systems Lab'),create('small',{},'RISC-V · ARM · embedded systems'));
  brand.append(create('span',{className:'lab-mark'},'P2'),word);
  const controls=create('nav',{className:'lab-controls'});controls.setAttribute('aria-label','App controls');
  if($('source')){
    const runner=create('button',{type:'button',id:'code-runner-open'});
    runner.append(create('span',{className:'lab-runner-label'},'Code runner'));controls.append(runner);
    const d=dialog('Code runner','runner-dialog'),body=create('p',{id:'runner-detail'},'Ready to compile locally.');
    d.append(create('p',{},'The compiler and model execute in this browser. Physical candidate builds are separate SDK-linked artifacts. Opening this panel does not start or change a program.'),body);
    runner.onclick=()=>d.showModal();const status=$('status');
    const availability=create('p',{id:'runner-availability'},'Runner not yet checked.');availability.setAttribute('role','status');d.insertBefore(availability,body);runner.setAttribute('aria-describedby','runner-availability');
    if(status){
      const sync=()=>{const t=status.textContent.trim(),state=status.dataset.runnerState||'neutral';
        body.textContent=t||'Ready to compile locally.';
        runner.dataset.runnerState=state;
        const detail={neutral:'Runner not yet checked.',busy:'Runner busy.',ready:'Runner available.',unavailable:'Runner unavailable; see the local diagnostics and retry.'}[state];
        if(availability.textContent!==detail)availability.textContent=detail;};
      new MutationObserver(sync).observe(status,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-runner-state']});sync();
    }
  }
  const offline=create('button',{type:'button',id:'app-status-open',disabled:true},'Offline');controls.append(offline);
  const theme=create('select',{id:'theme'});for(const v of ['system','light','dark'])theme.append(new Option(v[0].toUpperCase()+v.slice(1),v));
  theme.value=preference;theme.onchange=()=>{preference=theme.value;applyTheme();try{localStorage.setItem(themeKey,preference);}catch{}};
  const themeLabel=create('label',{},'Theme preference ');themeLabel.append(theme);controls.append(themeLabel);
  wrap.append(brand,controls);header.replaceChildren(wrap);
  // Preserve the original runtime, and keep textarea fallback if the enhancement fails.
  try{mountCodeEditors();}catch(e){console.warn('Editor enhancement unavailable',e);}
}
export function decorateHeader(){mountHeaderControls();}
