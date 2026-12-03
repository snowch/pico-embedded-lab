// Original code annotations shared across RV32 C, Thumb and standalone assembly.
const el=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
export function appendStarterGuide(host,notes,{sourceLabel='C editor'}={}){
  host.append(el('h3','Read the starter'),el('p','These excerpts explain the original starter, not the current draft or a measured result.'));
  const list=el('dl','');list.className='starter-notes';
  const labels={source:sourceLabel,startup:'Prepared startup (read-only)',assembly:'Assembly companion',pio:'PIO editor'};
  for(const [origin,code,note] of notes.snippets){
    if(!Object.hasOwn(labels,origin))throw Error('Unknown starter origin: '+origin);
    const dt=el('dt',''),dd=el('dd',note);
    dt.append(el('small',labels[origin]),el('code',code));list.append(dt,dd);
  }
  host.append(list,el('h3','Predict and compare'),el('p',notes.prediction));
}
