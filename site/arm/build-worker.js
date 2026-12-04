importScripts('../vendor/arm/as-new.js');const as=Module;
importScripts('../vendor/arm/ld-new.js');const ld=Module;
importScripts('../vendor/arm/objdump.js');const objdump=Module;
self.onmessage=async({data})=>{
  const {source,target}=typeof data==='string'?{source:data,target:'virtual'}:data;
  let loading=true,initialisationFailed=false;
  try{
    const {trackToolFactories}=await import('../shared/tool-source.mjs');
    const {buildArm}=await import('./build.mjs');
    const get=async n=>{const r=await fetch('../vendor/arm/'+n+'.wasm');if(!r.ok)throw Error('ARM tool unavailable');return r.arrayBuffer();};
    const [ab,lb,db]=await Promise.all(['as-new','ld-new','objdump'].map(get));
    if(target==='physical'){
      const {buildPhysicalArm}=await import('./physical.mjs');
      const asset=async(name,format)=>{const r=await fetch('../vendor/arm-sdk/'+name);if(!r.ok)throw Error('ARM SDK runtime unavailable');return r[format]();};
      const [runtime,script]=await Promise.all([asset('runtime.o','arrayBuffer'),asset('runtime.ld','text')]);
      loading=false;const artifact=await buildPhysicalArm(source,trackToolFactories({as,ld,objdump},()=>initialisationFailed=true),{as:ab,ld:lb,objdump:db,runtime,script});
      postMessage(artifact,[artifact.elf.buffer,artifact.object.buffer,artifact.firmware.buffer]);return;
    }
    loading=false;const artifact=await buildArm(source,trackToolFactories({as,ld,objdump},()=>initialisationFailed=true),{as:ab,ld:lb,objdump:db});
    postMessage(artifact,[artifact.elf.buffer]);
  }catch(e){postMessage({error:String(e.message||e),errorKind:(loading||initialisationFailed)?"runner-load":undefined});}
};
