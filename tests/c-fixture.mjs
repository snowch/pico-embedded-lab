import {readFile} from 'node:fs/promises';
import createTcc from '../site/vendor/compiler/tcc-rv32.mjs';
import {buildC} from '../site/course/build-c.mjs';
import {factories,bytes,tool} from './build-fixture.mjs';
import {BoardMachine} from '../site/board-machine.mjs';
const assets={...bytes,
  c:await readFile(new URL('../site/vendor/compiler/tcc-rv32.wasm',import.meta.url)),
  objdump:await readFile(new URL('../site/vendor/binutils/objdump.wasm',import.meta.url))};
const tools={...factories,c:createTcc,objdump:await tool('objdump')};
export const compileC=(source,assembly='')=>buildC({source,assembly},tools,assets);
export const buildCourse=async(source,assembly='')=>{
  const result=await compileC(source,assembly);
  return {...result,machine:new BoardMachine(result.elf)};
};
