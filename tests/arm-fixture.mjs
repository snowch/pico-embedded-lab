import {createRequire} from 'node:module';
import fs from 'node:fs';
import vm from 'node:vm';
import {buildArm} from '../site/arm/build.mjs';
import {buildPhysicalArm} from '../site/arm/physical.mjs';
const req=createRequire(import.meta.url),factories={},bytes={};
for(const [key,name] of [['as','as-new'],['ld','ld-new'],['objdump','objdump']]){
  const context={require:req,module:{exports:{}},exports:{},process:{...process,exitCode:0,exit(code){throw Error('Tool exited '+code)}},console,__dirname:'/tmp'};
  vm.runInNewContext(fs.readFileSync(new URL('../tools/arm-assets/'+name+'.cjs',import.meta.url),'utf8'),context);factories[key]=context.module.exports;
  bytes[key]=fs.readFileSync(new URL('../site/vendor/arm/'+name+'.wasm',import.meta.url));
}
export const buildArmModel=s=>buildArm(s,factories,bytes);
export const buildArmFirmware=s=>buildPhysicalArm(s,factories,{...bytes,runtime:fs.readFileSync(new URL('../site/vendor/arm-sdk/runtime.o',import.meta.url)),script:fs.readFileSync(new URL('../site/vendor/arm-sdk/runtime.ld',import.meta.url),'utf8')});
