// Independently build all matching ARM and baseline RV32 physical starters and edits
// with native Pico SDK and compare official picotool packaging of the actual browser ELF.
// A firmware artifact comparison is NOT connected-board evidence.
import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {rvCases,armCases} from '../tests/assembly-physical-cases.mjs';
import {buildArmFirmware} from '../tests/arm-fixture.mjs';
import {buildPhysical} from '../tests/firmware-fixture.mjs';
import {physicalRvAssembly} from '../site/firmware/assembly-profiles.mjs';
const dir=resolve(process.argv[2]??'firmware-evidence/physical-assembly');
const native=resolve(process.env.PICO_NATIVE_TOOLS??'.native-tools'),armTools=resolve(process.env.ARM_GCC_TOOLS??'.native-tools/arm-gcc');
const pico=join(native,'picotool','picotool'),sdk=resolve('.reference-sdk');
const sha=b=>createHash('sha256').update(b).digest('hex');
const run=(file,args)=>execFileSync(file,args,{encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:16*1024*1024});
const records=[];
await mkdir(dir,{recursive:true});
for(const arm of [false,true]){
  const list=arm?armCases:rvCases,arch=arm?'arm':'riscv',family=arm?'0xe48bff59':'0xe48bff5a';
  const toolchain=arm?armTools:native,prefix=join(toolchain,'bin',arm?'arm-none-eabi-':'riscv32-pico-elf-');
  const sourceDir=join(dir,arch+'-source'),nativeBuild=join(dir,arch+'-native-build'),name=arm?'arm_physical_candidate':'pico_embedded_demo';
  await mkdir(sourceDir,{recursive:true});
  await copyFile(arm?'tools/arm-sdk-reference/CMakeLists.txt':'site/firmware/CMakeLists.txt',join(sourceDir,'CMakeLists.txt'));
  const program=join(sourceDir,'program.S');
  await writeFile(program,arm?(await buildArmFirmware(list[0].source)).fullSource:physicalRvAssembly(list[0].id,list[0].source));
  run('cmake',['-S',sourceDir,'-B',nativeBuild,'-DPICO_SDK_PATH='+sdk,'-DPICO_TOOLCHAIN_PATH='+toolchain,'-Dpicotool_DIR='+join(native,'picotool'),'-DCMAKE_BUILD_TYPE=Release']);
  for(const l of list){
    const caseHashes=[];
    for(const edited of [false,true]){
      const id=l.id+'-'+(edited?'edit':'starter');
      const input=edited?l.source.replace(l.from,l.to):l.source;
      const x=arm?await buildArmFirmware(input):await buildPhysical(physicalRvAssembly(l.id,input),{inspectionSymbol:'lab_main'});
      const fullSource=arm?x.fullSource:physicalRvAssembly(l.id,input),caseDir=join(dir,id);
      await mkdir(caseDir,{recursive:true});await writeFile(program,fullSource);
      await writeFile(join(caseDir,'physical.S'),fullSource);
      await writeFile(join(caseDir,'browser.elf'),x.elf);await writeFile(join(caseDir,'browser.uf2'),x.firmware);
      run('cmake',['--build',nativeBuild,'-j','4']);
      await copyFile(join(nativeBuild,name+'.elf'),join(caseDir,'native.elf'));
      await copyFile(join(nativeBuild,name+'.uf2'),join(caseDir,'native.uf2'));
      run(pico,['uf2','convert',join(caseDir,'browser.elf'),join(caseDir,'packaged.uf2'),'--family',family,'--platform','rp2350','--abs-block']);
      if(!Buffer.from(x.firmware).equals(await readFile(join(caseDir,'packaged.uf2'))))throw Error(id+' picotool mismatch');
      for(const kind of ['browser','native']){
        const elf=join(caseDir,kind+'.elf'),uf2=join(caseDir,kind+'.uf2');
        const info=run(pico,['info','-a',uf2]),headers=run(prefix+'readelf',['-h','-l','-S',elf]),body=run(prefix+'objdump',['--disassemble=lab_main',elf]),entry=run(prefix+'objdump',['--disassemble=main',elf]);
        for(const [pattern,txt] of [
          [/target chip:\s*RP2350/,info],
          [/sdk version:\s*2\.3\.1/,info],
          [/pico_board:\s*pico2/,info],
          [/USB stdin \/ stdout/,info],
          [arm?/family ID 'rp2350-arm-s'/ : /family ID 'rp2350-riscv'/,info],
          [arm?/image type:\s*ARM Secure/ : /image type:\s*RISC-V/,info],
          [arm?/Machine:\s*ARM/ : /Machine:\s*RISC-V/,headers],
          [arm?/Entry point address:\s*0x1000014d/ : /Entry point address:\s*0x10000034/,headers],
          [/<lab_main>:/,body],[/<lab_main>/,entry],[/<stdio_init_all>/,entry]
        ])if(!pattern.test(txt))throw Error(id+' '+kind+' missing '+pattern);
        if(arm)for(const symbol of ['stdio_put_string','sleep_ms'])if(!entry.includes('<'+symbol+'>'))throw Error(id+' missing SDK serial wrapper '+symbol);
        await writeFile(join(caseDir,kind+'-metadata.txt'),info);
        await writeFile(join(caseDir,kind+'-sections.txt'),headers);
        await writeFile(join(caseDir,kind+'-lesson.txt'),body);
        await writeFile(join(caseDir,kind+'-wrapper.txt'),entry);
      }
      const browserHash=sha(x.firmware),nativeHash=sha(await readFile(join(caseDir,'native.uf2')));
      caseHashes.push({browserHash,nativeHash});
      records.push({id,arch,source:sha(fullSource),browserElf:sha(x.elf),browserUf2:browserHash,nativeUf2:nativeHash,picotoolExact:true,physical:false});
      console.log(id+': SDK metadata and disassembly, exact picotool candidate packaging');
    }
    if(caseHashes[0].browserHash===caseHashes[1].browserHash||caseHashes[0].nativeHash===caseHashes[1].nativeHash)throw Error(l.id+' edited firmware unchanged');
  }
}
await writeFile(join(dir,'assembly-candidate-results.json'),JSON.stringify({physical:false,records},null,2));
console.log('PASS: '+records.length+' native SDK comparisons and byte-identical picotool candidate UF2 files (no board execution).');
