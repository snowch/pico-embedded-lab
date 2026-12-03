import {readFile} from 'node:fs/promises';
import createPio from '../site/vendor/pioasm/pioasm.mjs';
import createTcc from '../site/vendor/compiler/tcc-rv32.mjs';
import {buildC} from '../site/course/build-c.mjs';
import {factories,bytes,tool} from './build-fixture.mjs';
import {BoardMachine} from '../site/board-machine.mjs';
const assets={...bytes,pio:await readFile(new URL('../site/vendor/pioasm/pioasm.wasm',import.meta.url)),
  c:await readFile(new URL('../site/vendor/compiler/tcc-rv32.wasm',import.meta.url)),
  objdump:await readFile(new URL('../site/vendor/binutils/objdump.wasm',import.meta.url))};
const tools={...factories,c:createTcc,pio:createPio,objdump:await tool('objdump')};
export const compileC=(source,assembly='',pioSource='',id)=>buildC({id,source,assembly,pioSource},tools,assets);
export const buildCourse=async(source,assembly='',pioSource='',options,id)=>{
  const result=await compileC(source,assembly,pioSource,id);
  return {...result,machine:new BoardMachine(result.elf,options)};
};
