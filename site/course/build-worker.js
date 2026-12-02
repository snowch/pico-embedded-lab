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
    const result=await buildC(source,{c,as,ld,objdump,pio},{c:cb,as:ab,ld:lb,objdump:ob,pio:pb});
    postMessage(result,[result.elf.buffer,result.object.buffer]);
  }catch(e){postMessage({error:String(e.message||e)});}
};
