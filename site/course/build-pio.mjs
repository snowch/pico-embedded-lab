import {withFinalNewline} from '../shared/tool-source.mjs';
// SDK pioasm JSON is the source of the actual instruction words and wrap fields.
export function pioHeader(json){
  if(json?.programs?.length!==1)throw Error('Enter exactly one PIO program.');
  const p=json.programs[0];
  if(p.origin!==-1&&p.origin!==0||p.pioVersion!==0||p.sideset||p.instructions.length>32||!p.instructions.length)
    throw Error('This PIO model accepts one origin-zero PIO v0 program, without side-set.');
  if(!Number.isInteger(p.wrap)||!Number.isInteger(p.wrapTarget)||p.wrap<0||p.wrap>=p.instructions.length||p.wrapTarget<0||p.wrapTarget>p.wrap)
    throw Error('Invalid PIO wrap metadata');
  const words=p.instructions.map(i=>{
    if(!/^[0-9a-f]{4}$/i.test(i.hex))throw Error('Invalid pioasm instruction');
    return '0x'+i.hex.toLowerCase();
  });
  return '#define PIO_LEN '+words.length+'u\n#define PIO_WRAP '+p.wrap+'u\n#define PIO_WRAP_TARGET '+p.wrapTarget+'u\nstatic const unsigned pio_program[]={'+words.join(', ')+'};\n';
}
export async function assemblePio(source,factory,bytes){
  let diagnostics='';const log=line=>{if(diagnostics.length<16000)diagnostics+=line+'\n';};
  try{
    const p=await factory({noInitialRun:true,wasmBinary:bytes,print:log,printErr:log});
    const assembledSource=withFinalNewline(source);
    p.FS.writeFile('program.pio',assembledSource);
    if(p.callMain(['-o','json','program.pio','program.json']))throw Error('PIO assembly failed');
    const json=JSON.parse(p.FS.readFile('program.json',{encoding:'utf8'}));
    return {header:pioHeader(json),json,assembledSource,diagnostics};
  }catch(e){throw Error(diagnostics.trim()||String(e.message||e));}
}
