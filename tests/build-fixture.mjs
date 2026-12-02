import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {assemble} from '../site/assemble.mjs';
import {RP2350} from '../site/rp2350.mjs';
const require=createRequire(import.meta.url);
const root=new URL('../site/vendor/binutils/',import.meta.url);
export async function tool(name){
  const context={require,module:{exports:{}},exports:{},process:{...process,exitCode:0},console,__dirname:'/tmp'};
  vm.runInNewContext(await readFile(new URL('riscv64-linux-gnu-'+name+'.js',root),'utf8'),context);
  return context.module.exports;
}
export const factories={as:await tool('as'),ld:await tool('ld')};
export const bytes={as:await readFile(new URL('as-new.wasm',root)),ld:await readFile(new URL('ld-new.wasm',root))};
export const build=async (source,Machine=RP2350,options)=>new Machine((await assemble(source,factories,bytes,options)).elf);
