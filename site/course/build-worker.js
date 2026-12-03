importScripts('../vendor/binutils/riscv64-linux-gnu-as.js');
const as=Module;
importScripts('../vendor/binutils/riscv64-linux-gnu-ld.js');
const ld=Module;
importScripts('../vendor/binutils/riscv64-linux-gnu-objdump.js');
const objdump=Module;
const load=async path=>{
  const r=await fetch(path);if(!r.ok)throw Error('Toolchain unavailable: '+path+' ('+r.status+')');
  return r.arrayBuffer();
};
self.onmessage=async({data:source})=>{
  try{
    const [{buildC},{default:c},cb,ab,lb,ob]=await Promise.all([
      import('./build-c.mjs'),import('../vendor/compiler/tcc-rv32.mjs'),
      load('../vendor/compiler/tcc-rv32.wasm'),load('../vendor/binutils/as-new.wasm'),
      load('../vendor/binutils/ld-new.wasm'),load('../vendor/binutils/objdump.wasm'),
    ]);
    let pio,pb;
    if(source.pioSource){const module=await import('../vendor/pioasm/pioasm.mjs');pio=module.default;pb=await load('../vendor/pioasm/pioasm.wasm');}
    if(source.target==='physical'){
      const [{buildPhysicalC},runtime,script]=await Promise.all([import('./build-physical.mjs'),load('../vendor/pico2/runtime.o'),fetch('../vendor/pico2/runtime.ld').then(r=>{if(!r.ok)throw Error('SDK linker script unavailable');return r.text();})]);
      const {requiresExtendedRuntime}=await import('./physical-peripherals.mjs');
      let extendedRuntime,extendedScript;
      if(requiresExtendedRuntime(source.id)){
        [extendedRuntime,extendedScript]=await Promise.all([load('../vendor/pico2-extended/runtime.o'),fetch('../vendor/pico2-extended/runtime.ld').then(r=>{if(!r.ok)throw Error('Extended SDK linker script unavailable');return r.text();})]);
      }
      const result=await buildPhysicalC(source,{c,as,ld,objdump,pio},{c:cb,as:ab,ld:lb,objdump:ob,pio:pb,runtime,script,extendedRuntime,extendedScript});
      postMessage(result,[result.elf.buffer,result.object.buffer,result.firmware.buffer]);return;
    }
    const result=await buildC(source,{c,as,ld,objdump,pio},{c:cb,as:ab,ld:lb,objdump:ob,pio:pb});
    postMessage(result,[result.elf.buffer,result.object.buffer,...(result.assemblyObject?[result.assemblyObject.buffer]:[])]);
  }catch(e){postMessage({error:String(e.message||e)});}
};
