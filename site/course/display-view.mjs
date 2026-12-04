// Render only actual SSD1306 RAM from a worker snapshot, not source or fixtures.
// Logical page coordinates, not a measured panel orientation/brightness.
export function displayPath(ram){
  if(ram.length!==1024)throw Error('Expected 1024 OLED RAM bytes');
  const pixel=(x,y)=>!!(ram[(y>>3)*128+x]&(1<<(y&7)));
  let path='';
  for(let y=0;y<64;y++)for(let x=0;x<128;){
    if(!pixel(x,y)){x++;continue;}
    const start=x;while(x<128&&pixel(x,y))x++;
    path+='M'+start+' '+y+'h'+(x-start)+'v1h-'+(x-start)+'z';
  }
  return path;
}
export function renderDisplay(host,snapshot){
  host.replaceChildren();
  const status=document.createElement('p');
  status.textContent=!snapshot?'Build & run to observe the OLED RAM.':snapshot.on?
    'Display on · '+snapshot.setBits+' set RAM bits · '+snapshot.writes+' data bytes written.':
    'Display off · '+snapshot.setBits+' set RAM bits retained · '+snapshot.writes+' data bytes written.';
  host.append(status);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 128 64');svg.setAttribute('role','img');
  svg.setAttribute('aria-label',snapshot?.on?'Logical 128 by 64 OLED frame, '+snapshot.setBits+' set pixels':'Logical 128 by 64 OLED frame, display off or not built');
  svg.classList.add('oled-frame');
  const bg=document.createElementNS(svg.namespaceURI,'rect');bg.setAttribute('width','128');bg.setAttribute('height','64');bg.setAttribute('fill','#142326');svg.append(bg);
  const pixels=document.createElementNS(svg.namespaceURI,'path');pixels.setAttribute('fill','#d9fff4');pixels.setAttribute('d',snapshot?.on?displayPath(snapshot.ram):'');
  pixels.setAttribute('data-display-pixels','');svg.append(pixels);host.append(svg);
}
