importScripts('./vendor/binutils/riscv64-linux-gnu-as.js');
const as = Module;
importScripts('./vendor/binutils/riscv64-linux-gnu-ld.js');
const ld = Module;
self.onmessage = async ({data:source}) => {
  let loading=true,initialisationFailed=false;
  try {
    const {trackToolFactories}=await import('./shared/tool-source.mjs');
    const {assemble} = await import('./assemble.mjs');
    const load = async name => {
      const r = await fetch('./vendor/binutils/'+name);
      if (!r.ok) throw Error('Toolchain unavailable: '+r.status);
      return r.arrayBuffer();
    };
    const [ab,lb] = await Promise.all([load('as-new.wasm'),load('ld-new.wasm')]);
    loading=false;const {elf,diagnostics} = await assemble(source,trackToolFactories({as,ld},()=>initialisationFailed=true),{as:ab,ld:lb});
    postMessage({elf,diagnostics},[elf.buffer]);
  } catch (e) { postMessage({error:String(e.message||e),errorKind:(loading||initialisationFailed)?"runner-load":undefined}); }
};
