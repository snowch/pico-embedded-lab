import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {concurrencyProfiles} from '../site/course/physical-concurrency.mjs';
import {serialProfiles} from '../site/course/physical-peripherals.mjs';
import {factories,bytes,tool} from './build-fixture.mjs';
import createPio from '../site/vendor/pioasm/pioasm.mjs';
import createTcc from '../site/vendor/compiler/tcc-rv32.mjs';
import {buildPhysicalC,physicalSource} from '../site/course/build-physical.mjs';
import {lessons} from '../site/course/lessons.mjs';
import {elfFacts,uf2Facts,wordImage} from '../site/course/foundation-info.mjs';
const tools={...factories,c:createTcc,pio:createPio,objdump:await tool('objdump')};
const read=n=>readFile(new URL('../site/vendor/'+n,import.meta.url));
const assets={...bytes,c:await read('compiler/tcc-rv32.wasm'),objdump:await read('binutils/objdump.wasm'),pio:await read('pioasm/pioasm.wasm'),runtime:await read('pico2/runtime.o'),script:(await read('pico2/runtime.ld')).toString(),extendedRuntime:await read('pico2-extended/runtime.o'),extendedScript:(await read('pico2-extended/runtime.ld')).toString()};
for(const l of lessons.filter(x=>x.hardware.profile!=='none'))test('actual physical C candidate '+l.id,async()=>{
  for(const edited of [false,true]){
    const source=edited&&l.challenge.target!=='pio'?l.source.replace(l.challenge.from,l.challenge.to):l.source;
    const pioSource=edited&&l.challenge.target==='pio'?l.pio.replace(l.challenge.from,l.challenge.to):l.pio;
    const x=await buildPhysicalC({id:l.id,source,assembly:l.assembly,pioSource},tools,assets);
    const d=new DataView(x.elf.buffer,x.elf.byteOffset,x.elf.byteLength);
    assert.equal(d.getUint16(18,true),243);assert.ok(d.getUint32(24,true)>=0x10000000&&d.getUint32(24,true)<0x10400000);
    assert.match(x.inspection,/<lab_main>:/);
    const u=new DataView(x.firmware.buffer,x.firmware.byteOffset,x.firmware.byteLength);
    assert.equal(u.getUint32(0,true),0x0a324655);assert.equal(x.firmware.length%512,0);
    assert.match(x.fullSource,/unsigned result=\(unsigned\)lab_main\(\)/);
    if(l.id==='machine-ecall'){
      assert.match(x.physicalAssembly,/isr_riscv_machine_exception:/);
      assert.match(x.physicalAssembly,/lab_ecall:\n    ecall/);
      assert.match(x.physicalAssembly,/csrw mepc,t0/);
      assert.match(x.inspection,/<isr_riscv_machine_exception>:/);
      assert.doesNotMatch(x.physicalAssembly,/csrw mtvec/);
    }
    if(['boot-first','boot-stack','sections-layout','uf2-transfer'].includes(l.id)){
      const f=elfFacts(x.elf),u=uf2Facts(x.firmware);
      assert.ok(f.sections.some(s=>s.address>=0x10000000&&s.address<0x10400000));
      assert.ok(u.families.includes(0xe48bff5a));assert.ok(u.firstFlash>=0x10000000);
      assert.ok(x.linkerScript.includes('FLASH'));
      if(l.id==='sections-layout'){
        const init=wordImage(x.elf,f,'initialized'),zeroed=wordImage(x.elf,f,'zeroed');
        assert.equal(init.value,12);assert.ok(init.vma>=0x20000000&&init.vma<0x20082000);
        assert.ok(init.lma>=0x10000000&&init.lma<0x10400000);
        assert.equal(zeroed.type,'NOBITS');assert.equal(zeroed.lma,null);assert.equal(zeroed.value,null);
        // Compare original bytes to the actual UF2 target address, not a
        // prediction based on the source or assumption about flash startup.
        let actual;
        for(let p=0;p<x.firmware.length;p+=512){
          const view=new DataView(x.firmware.buffer,x.firmware.byteOffset,x.firmware.byteLength);
          const flags=view.getUint32(p+8,true),addr=view.getUint32(p+12,true),size=view.getUint32(p+16,true);
          if(!(flags&1)&&init.lma>=addr&&init.lma+4<=addr+size)actual=view.getUint32(p+32+init.lma-addr,true);
        }
        assert.equal(actual,12);
      }
      if(l.id==='boot-first'){
        assert.match(x.physicalAssembly,/boot_first:/);assert.match(x.inspection,/<boot_first>:/);
        assert.doesNotMatch(x.physicalAssembly,/_start:|j hold/);
      }
      if(l.id==='boot-stack')assert.doesNotMatch(x.fullSource,/lui sp/);
    }
  }
});
for(const id of serialProfiles)test('physical transport source and actual changed UF2 '+id,async()=>{
  const l=lessons.find(x=>x.id===id);
  const args={id,assembly:l.assembly};
  const a=await buildPhysicalC({...args,source:l.source},tools,assets);
  const b=await buildPhysicalC({...args,source:l.source.replace(l.challenge.from,l.challenge.to)},tools,assets);
  assert.notDeepEqual(a.firmware,b.firmware);
  assert.equal(l.hardware.profile,'serial');
  assert.ok(l.hardware.wiring.length>=2);
  if(id==='uart-terminal'||id==='station-sensor'){
    assert.match(a.fullSource,/uart_init\(\(void \*\)UART,115200\)/);
    assert.match(a.fullSource,/int v=get\(\)/);
    assert.match(a.fullSource,/UART RX:/);
  }else if(id==='fram-log'){
    assert.match(a.fullSource,/i2c_deinit\(&i2c0_inst\)/);
    assert.match(a.fullSource,/i2c_write_timeout_per_char_us\(&i2c0_inst,0x50,ptr,2,1,20000\)/);
    assert.match(a.fullSource,/i2c_read_timeout_per_char_us\(&i2c0_inst,0x50,data,n,0,20000\)/);
  }else if(id==='i2c-display'){
    assert.match(a.fullSource,/i2c_write_timeout_per_char_us\(&i2c0_inst,oled_address,data,n,0,20000\)/);
    assert.match(a.fullSource,/oled_init\(0x3d\)/);
  }else if(id.startsWith('i2c')){
    assert.match(a.fullSource,/i2c_write_timeout_per_char_us\(&i2c0_inst/);
    assert.match(a.fullSource,/i2c_read_timeout_per_char_us\(&i2c0_inst,sensor_address,data,2/);
  }else{
    assert.match(a.fullSource,/spi_write_read_blocking\(SPI/);
    assert.match(a.fullSource,/xfer\(3\);xfer\(0\);xfer\(/);
  }
  assert.throws(()=>physicalSource(id,'int main(){return 0;}'),/unmodified starter support helper/);
});
for(const id of concurrencyProfiles)test('physical concurrency source, assembly and actual changed UF2 '+id,async()=>{
  const l=lessons.find(x=>x.id===id),args={id,assembly:l.assembly};
  const a=await buildPhysicalC({...args,source:l.source},tools,assets);
  const b=await buildPhysicalC({...args,source:l.source.replace(l.challenge.from,l.challenge.to)},tools,assets);
  assert.notDeepEqual(a.firmware,b.firmware);
  assert.equal(l.hardware.profile,'concurrency');
  assert.match(a.fullSource,/1000000u\)return 0xffffffffu/);
  assert.notEqual(a.physicalAssembly,l.assembly);
  if(id==='machine-timer-irq'){
    assert.match(a.physicalAssembly,/\.section \.time_critical\.machine_timer/);
    assert.match(a.physicalAssembly,/isr_riscv_machine_timer:/);
    assert.match(a.physicalAssembly,/mret/);
    assert.doesNotMatch(a.physicalAssembly,/csrw mtvec/);
  }else{
    assert.match(a.fullSource,/multicore_launch_core1\(physical_core1_entry\)/);
    assert.match(a.fullSource,/physical_peer=\*\(volatile unsigned \*\)0xd0000000u/);
    assert.match(a.physicalAssembly,/fence rw,rw/);
    assert.doesNotMatch(a.physicalAssembly,/_core1_start/);
    if(id==='multicore-atomic')assert.match(a.physicalAssembly,/amoadd\.w/);
  }
});
test('unsupported physical target and modified replay helper fail explicitly',()=>{
  assert.throws(()=>physicalSource('nonexistent','int main(){return 0;}'),/unavailable/);
  assert.throws(()=>physicalSource('gnss-utc','int main(){return 0;}'),/unmodified UART/);
});
import {physicalBody} from '../site/course/build-physical.mjs';
import {buildCourse} from './c-fixture.mjs';
for(const l of lessons.filter(x=>x.hardware.profile==='replay'))test('physical offline replay algorithm '+l.id,async()=>{
  for(const [source,expected] of [[l.source,l.expect],[l.source.replace(l.challenge.from,l.challenge.to),l.challenge.expect]]){
    const {machine}=await buildCourse(physicalBody(l.id,source));
    machine.run(Math.min(100000,Math.max(30000,l.budget??0)*2));
    assert.equal(machine.reg[10]>>>0,expected.result>>>0);
    assert.equal(machine.pc,0x20000008);
  }
});

test('physical SDK pairs normalize missing companion/PIO final newlines without changing actual UF2 bytes',async()=>{
  for(const id of ['abi-mixed','pio-wave','boot-first']){
    const l=lessons.find(x=>x.id===id),base={id,source:l.source,assembly:l.assembly,pioSource:l.pio};
    const raw={...base,...(l.assembly?{assembly:l.assembly.replace(/\n$/,'')}:{}),...(l.pio?{pioSource:l.pio.replace(/\n$/,'')}:{}),...(id==='boot-first'?{source:l.source.replace(/\n$/,'')}:{})};
    const normal=await buildPhysicalC(base,tools,assets),draft=await buildPhysicalC(raw,tools,assets);
    assert.deepEqual(draft.firmware,normal.firmware,id);
    if(draft.physicalAssembly)assert.equal(draft.physicalAssembly,normal.physicalAssembly);
    if(draft.physicalAssembly)assert.ok(draft.physicalAssembly.endsWith('\n'));
    if(l.pio)assert.equal(draft.physicalPioSource,l.pio);
    assert.doesNotMatch(draft.diagnostics,/end of file not at end of a line|newline inserted/i);
  }
});
