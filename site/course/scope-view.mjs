// Draw only firmware-captured values; never draw the generator fixture itself.
const ns='http://www.w3.org/2000/svg';
function node(svg,tag,attrs={},label=''){
  const el=document.createElementNS(ns,tag);
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));
  if(label)el.textContent=label;svg.append(el);return el;
}
export function renderScope(container,capture,{physical=false,volts=false}={}){
  container.replaceChildren();
  if(!capture){container.textContent=physical?'No physical serial record imported.':'Build and run to capture actual samples from the virtual ADC.';return;}
  const {count,interval,threshold,trigger,min,max,elapsed,mode,samples,times,falling}=capture;
  const unit=physical?'µs':'model ticks',axis=physical?'Time (µs)':'Time (modeled ticks)';
  const end=Math.max(1,times[count-1]),left=48,right=342,top=14,bottom=148;
  const x=t=>left+(right-left)*t/end,y=v=>bottom-(bottom-top)*v/4095;
  const fmt=v=>volts?(v*3.3/4095).toFixed(2):String(v);
  const s=document.createElementNS(ns,'svg');s.setAttribute('viewBox','0 0 360 184');s.setAttribute('role','img');
  s.setAttribute('aria-label',(physical?'Imported serial':'Model SRAM')+' waveform: '+count+' samples, peak-to-peak '+(max-min)+' counts, '+(trigger===null?'no trigger':'trigger sample '+trigger));s.classList.add('scope-plot');container.append(s);
  for(const v of [0,1024,2048,3072,4095]){
    node(s,'line',{x1:left,x2:right,y1:y(v),y2:y(v),class:'scope-grid'});
    node(s,'text',{x:left-5,y:y(v)+4,'text-anchor':'end'},fmt(v));
  }
  for(let i=0;i<=4;i++){
    const t=Math.round(end*i/4);
    node(s,'line',{x1:x(t),x2:x(t),y1:top,y2:bottom,class:'scope-grid'});
    node(s,'text',{x:x(t),y:bottom+13,'text-anchor':i===0?'start':i===4?'end':'middle'},String(t));
  }
  node(s,'text',{x:(left+right)/2,y:182,'text-anchor':'middle'},axis);
  node(s,'text',{x:8,y:10},volts?'V*':'counts');
  node(s,'line',{x1:left,x2:right,y1:y(threshold),y2:y(threshold),class:'scope-threshold'});
  if(trigger!==null)node(s,'line',{x1:x(times[trigger]),x2:x(times[trigger]),y1:top,y2:bottom,class:'scope-trigger'});
  node(s,'polyline',{points:samples.map((v,i)=>x(times[i])+','+y(v)).join(' '),class:'scope-trace'});
  for(let i=0;i<count;i++)node(s,'circle',{cx:x(times[i]),cy:y(samples[i]),r:1.7,class:'scope-dot'});
  const p=document.createElement('p');p.className='scope-stats';
  p.textContent=count+' samples · '+(mode?'ADC FIFO → DMA':'CPU polling')+' · programmed interval '+interval+' '+unit+
    ' · acquisition elapsed '+elapsed+' '+unit+' · min/max '+min+'/'+max+' · peak-to-peak '+(max-min)+' counts ('+((max-min)*3.3/4095).toFixed(2)+' nominal V)';container.append(p);
  const t=document.createElement('p');t.textContent=(falling?'Falling':'Rising')+' trigger at '+threshold+' counts: '+(trigger===null?'no crossing found': 'sample '+trigger+' at '+times[trigger]+' '+unit)+'. Dashed horizontal = threshold; vertical = first crossing. '+(mode?'DMA timestamps use nominal sample positions.':'Polling timestamps are firmware TIMER0 reads.')+' *Voltage scale assumes a 3.3 V reference, not calibration.';container.append(t);
  const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Captured sample table';details.append(summary);
  const table=document.createElement('table'),head=table.createTHead().insertRow();
  for(const title of ['Sample','Time ('+unit+')','ADC count']){const th=document.createElement('th');th.scope='col';th.textContent=title;head.append(th);}
  const body=table.createTBody();for(let i=0;i<count;i++){const r=body.insertRow();for(const v of [i,times[i],samples[i]])r.insertCell().textContent=v;}
  details.append(table);container.append(details);
}
