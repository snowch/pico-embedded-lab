import {lessons} from './lessons.mjs';
export const schema='pico-embedded-lab-project-v1';
const encoder=new TextEncoder();
export function parseProject(text){
  if(typeof text!=='string'||encoder.encode(text).length>400000)throw Error('Project file exceeds size limit.');
  let p;try{p=JSON.parse(text);}catch{throw Error('Not a valid project JSON file.');}
  if(!p||p.schema!==schema||!lessons.some(l=>l.id===p.lesson))throw Error('Unknown project format or lab.');
  const l=lessons.find(l=>l.id===p.lesson);
  if(!['source','assembly','pio'].every(k=>typeof p[k]==='string')||!p.source.trim()||
    ['source','assembly','pio'].reduce((n,k)=>n+encoder.encode(p[k]).length,0)>65536)
    throw Error('Project source must be between 1 and 65536 bytes.');
  if((p.assembly&&!l.assembly)||(p.pio&&!l.pio))throw Error('Project contains an unsupported companion editor.');
  if(!['low','high'].includes(p.input)||!Number.isInteger(p.adc)||p.adc<0||p.adc>4095)throw Error('Invalid virtual input value.');
  if(p.scopeWave!==undefined&&(!l.scope||!['square','triangle','dc'].includes(p.scopeWave)))throw Error('Invalid scope waveform');
  return {...(l.scope?{scopeWave:p.scopeWave??'square'}:{}),lesson:p.lesson,source:p.source,assembly:p.assembly,pio:p.pio,input:p.input,adc:p.adc};
}
export function serializeProject(lesson,draft){
  const project={schema,lesson,...draft};
  parseProject(JSON.stringify(project));return JSON.stringify(project,null,2);
}
