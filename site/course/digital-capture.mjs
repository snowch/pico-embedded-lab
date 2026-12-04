// Bounded shared contract for actual PIO SRAM samples and user-pasted serial.
// No timestamps: each bit represents one completed TX/RX token exchange.
export const digitalStatuses={0:'In progress',1:'Complete · matches stimulus',2:'Complete · input mismatch',3:'Stopped · timeout or invalid word',4:'Invalid run length'};
export function decodeDigitalCapture(meta,bits){
  if(!Array.isArray(meta)||meta.length!==4||!Array.isArray(bits))return null;
  const [count,edges,mismatch,status]=meta;
  if(![count,edges,mismatch,status].every(Number.isInteger)||count<0||count>32||
    edges<0||edges>Math.max(0,count-1)||mismatch<0||mismatch>count||status<0||status>4)return null;
  const samples=bits.slice(0,count);
  if(samples.length!==count||!samples.every(v=>v===0||v===1))return null;
  if(edges!==samples.reduce((n,v,i)=>n+ +(i>0&&v!==samples[i-1]),0))return null;
  if((status===1&&(count!==32||mismatch!==0))||(status===2&&(count!==32||mismatch===0))||
     (status===4&&count!==0)||(status===3&&count===32))return null;
  return {count,edges,mismatch,status,samples};
}
export function digitalFromWords(words){return decodeDigitalCapture(words?.capture_meta?.values,words?.capture_bits?.values);}
export function parseDigitalSerial(text){
  if(typeof text!=='string'||text.length>16384)throw Error('Paste a bounded PIOCAP1 serial record.');
  for(const line of text.split(/[\r\n]+/).reverse()){
    const m=/^PIOCAP1,([0-4]),(\d{1,2}),(\d{1,2}),(\d{1,2}),([01]{0,32})$/.exec(line);
    if(!m)continue;
    const [,status,count,edges,mismatch,bits]=m;
    if(+status===0||bits.length!==+count)continue;
    const capture=decodeDigitalCapture([+count,+edges,+mismatch,+status],[...bits].map(Number));
    if(capture)return capture;
  }
  throw Error('No complete valid PIOCAP1 record. Copy the entire serial line.');
}
export function digitalPath(samples){
  // 32 fixed-width sample cells; horizontal extent is index, not seconds.
  let path='';
  for(let i=0;i<samples.length;i++){
    const x=32+i*8.5,y=samples[i]?22:60;
    path+=(i?'V'+y:'M'+x+' '+y)+'H'+(x+8.5);
  }
  return path;
}
export function renderDigitalCapture(host,capture,{physical=false}={}){
  host.replaceChildren();
  const summary=document.createElement('p');
  summary.textContent=capture?capture.count+' samples · '+capture.edges+' transitions · '+capture.mismatch+' mismatches · '+digitalStatuses[capture.status]:physical?'Paste an actual serial line to view the supplied record.':'Build & run to capture samples.';
  host.append(summary);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 320 100');svg.setAttribute('role','img');
  svg.setAttribute('aria-label',capture?'Digital waveform: '+capture.count+' samples, '+capture.edges+' transitions. Horizontal axis sample index.':'Digital waveform: no captured samples');
  svg.classList.add('digital-frame');
  const add=(tag,attrs,text)=>{
    const e=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
    if(text!==undefined)e.textContent=text;svg.append(e);return e;
  };
  for(const [y,label] of [[22,'1'],[60,'0']]){
    add('path',{d:'M32 '+y+'H304',stroke:'currentColor','stroke-opacity':'.28',fill:'none'});
    add('text',{x:11,y:y+3,fill:'currentColor','font-size':'11'},label);
  }
  add('path',{d:digitalPath(capture?.samples??[]),fill:'none',stroke:'var(--accent)','stroke-width':'2','stroke-linejoin':'round','data-capture-wave':''});
  for(const i of [0,8,16,24,31])add('text',{x:32+i*8.5+4.25,y:78,fill:'currentColor','text-anchor':'middle','font-size':'10'},String(i));
  add('text',{x:168,y:94,fill:'currentColor','text-anchor':'middle','font-size':'11'},'Sample index (not time)');
  host.append(svg);
  if(capture){const bits=document.createElement('p');bits.className='digital-bits';bits.textContent='Captured bits: '+(capture.samples.join('')||'none');host.append(bits);}
}
