importScripts('../vendor/arm/as-new.js');const as=Module;
importScripts('../vendor/arm/ld-new.js');const ld=Module;
importScripts('../vendor/arm/objdump.js');const objdump=Module;
self.onmessage=async({data:source})=>{
  try{
    const {buildArm}=await import('./build.mjs');
    const get=async n=>{const r=await fetch('../vendor/arm/'+n+'.wasm');if(!r.ok)throw Error('ARM tool unavailable');return r.arrayBuffer();};
    const [ab,lb,db]=await Promise.all(['as-new','ld-new','objdump'].map(get));
    const artifact=await buildArm(source,{as,ld,objdump},{as:ab,ld:lb,objdump:db});
    postMessage(artifact,[artifact.elf.buffer]);
  }catch(e){postMessage({error:String(e.message||e)});}
};
