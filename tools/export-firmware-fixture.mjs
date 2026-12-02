import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {buildPhysical,program} from '../tests/firmware-fixture.mjs';
const output=process.argv[2]??'firmware-evidence';
await mkdir(output,{recursive:true});
const b=await buildPhysical(program);
for(const [name,data] of Object.entries({
  'browser.elf':b.elf,'browser.uf2':b.firmware,'browser.o':b.object,
  'browser-objdump.txt':b.inspection,'program.S':program
}))await writeFile(join(output,name),data);
