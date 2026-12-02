import {readFile} from 'node:fs/promises';
import {tool,factories,bytes} from './build-fixture.mjs';
import {buildFirmware} from '../site/firmware/build.mjs';
const root=new URL('../site/vendor/',import.meta.url);
const data=async p=>readFile(new URL(p,root));
const assets={...bytes,objdump:await data('binutils/objdump.wasm'),
  script:await readFile(new URL('pico2/runtime.ld',root),'utf8'),runtime:await data('pico2/runtime.o')};
const tools={...factories,objdump:await tool('objdump')};
export const program=await readFile(new URL('../site/firmware/program.S',import.meta.url),'utf8');
export const buildPhysical=(source,options)=>buildFirmware(source,assets,tools,options);
