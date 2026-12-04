importScripts('../vendor/binutils/riscv64-linux-gnu-as.js');
const as=Module;
importScripts('../vendor/binutils/riscv64-linux-gnu-ld.js');
const ld=Module;
importScripts('../vendor/binutils/riscv64-linux-gnu-objdump.js');
const objdump=Module;
async function load(path,format='arrayBuffer'){
  const response=await fetch(path);
  if(!response.ok)throw Error('Toolchain unavailable: '+path+' ('+response.status+')');
  return response[format]();
}
self.onmessage=async({data})=>{
  const {source,inspectionSymbol}=typeof data==='string'?{source:data,inspectionSymbol:'main'}:data;
  let loading=true,initialisationFailed=false;
  try{
    const {trackToolFactories}=await import('../shared/tool-source.mjs');
    const [{buildFirmware},ab,lb,ob,script,runtime]=await Promise.all([
      import('./build.mjs'),load('../vendor/binutils/as-new.wasm'),load('../vendor/binutils/ld-new.wasm'),
      load('../vendor/binutils/objdump.wasm'),load('../vendor/pico2/runtime.ld','text'),load('../vendor/pico2/runtime.o')
    ]);
    loading=false;const result=await buildFirmware(source,{as:ab,ld:lb,objdump:ob,script,runtime},trackToolFactories({as,ld,objdump},()=>initialisationFailed=true),{inspectionSymbol});
    postMessage(result,[result.elf.buffer,result.object.buffer,result.firmware.buffer]);
  }catch(e){postMessage({error:String(e.message||e),errorKind:(loading||initialisationFailed)?"runner-load":undefined});}
};
