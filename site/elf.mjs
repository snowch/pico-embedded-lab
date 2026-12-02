// Program-entry harness only: ELF32 little-endian RV32I executables in SRAM.
// No flash, boot ROM, dynamic linking, relocation, or ELF permission enforcement.
export function loadElf(elf, ramBase, memory, {allowRvc=false,architecture='riscv'}={}) {
  const arm=architecture==='arm';
  if(!arm&&architecture!=='riscv')throw Error('Unsupported architecture');
  if (!(elf instanceof Uint8Array)) throw Error('Expected ELF bytes.');
  const d = new DataView(elf.buffer, elf.byteOffset, elf.byteLength);
  const h = (p) => d.getUint16(p, true);
  const w = (p) => d.getUint32(p, true);
  if (d.byteLength < 52 || w(0) !== 0x464c457f ||
      d.getUint8(4) !== 1 || d.getUint8(5) !== 1 || d.getUint8(6) !== 1 ||
      h(16) !== 2 || h(18) !== (arm?40:243) || w(20) !== 1 || h(40) !== 52)
    throw Error(arm?'Expected little-endian executable ARM ELF32.':'Expected little-endian executable RISC-V ELF32.');
  // The current CPU implements only the base integer ISA and ILP32 ABI.
  if (!arm && w(36) !== 0 && !(allowRvc && w(36) === 1)) throw Error('Unsupported RISC-V ELF flags (soft-float ILP32 required).');
  if(arm&&(![0x05000000,0x05000200].includes(w(36))||!(w(24)&1)))throw Error('ARM ELF requires EABI5 Thumb entry and soft-float.');
  const alignment=arm||w(36)===1?2:4;
  const ph = w(28), n = h(44), sz = h(42), pc = arm?(w(24)&~1)>>>0:w(24);
  if (!n || sz !== 32 || ph < 52 || ph + n * sz > d.byteLength)
    throw Error('Invalid ELF header table.');
  const segments = [];
  let entry = false;
  for (let i = 0; i < n; i++) {
    const p = ph + i * sz;
    if (w(p) !== 1) continue;
    const off = w(p + 4), addr = w(p + 8), physical = w(p + 12);
    const files = w(p + 16), size = w(p + 20), flags = w(p + 24), align = w(p + 28);
    if (files > size || off + files > d.byteLength || addr !== physical ||
        addr < ramBase || addr + size > ramBase + memory.length)
      throw Error('ELF segment is outside model SRAM or has invalid file bounds.');
    if (align > 1 && ((align & (align - 1)) !== 0 || addr % align !== off % align))
      throw Error('Invalid ELF segment alignment.');
    if (!size) continue;
    if (segments.some(s => addr < s.addr + s.size && s.addr < addr + size))
      throw Error('Overlapping ELF load segments.');
    segments.push({off, addr, files, size});
    if ((flags & 1) && pc >= addr && pc + alignment <= addr + files) entry = true;
  }
  if (!entry || pc % alignment) throw Error('ELF entry is not an aligned executable instruction.');
  // Validate all segments before mutating the memory; zero-fill BSS.
  memory.fill(0);
  for (const {off, addr, files} of segments)
    memory.set(elf.subarray(off, off + files), addr - ramBase);
  return pc;
}

// Resolve named symbols for the explicit core entry and scope buffer.
export function findElfSymbol(elf,name,minSize=0){
  const d=new DataView(elf.buffer,elf.byteOffset,elf.byteLength),w=p=>d.getUint32(p,true),h=p=>d.getUint16(p,true);
  const base=w(32),size=h(46),count=h(48);
  if(size!==40||base+size*count>elf.length)throw Error('Invalid ELF symbol table');
  for(let i=0;i<count;i++){
    const p=base+i*40;if(w(p+4)!==2)continue;
    const start=w(p+16),length=w(p+20),link=w(p+24),ent=w(p+36);
    if(link>=count||ent!==16||start+length>elf.length)throw Error('Invalid ELF symbol table');
    const q=base+link*40,str=w(q+16),strend=str+w(q+20);
    if(strend>elf.length)throw Error('Invalid ELF strings');
    for(let j=start;j+16<=start+length;j+=16){
      const n=str+w(j);if(n>=strend)continue;
      let end=n;while(end<strend&&elf[end])end++;
      if(new TextDecoder().decode(elf.subarray(n,end))===name){if(w(j+8)<minSize||!h(j+14))throw Error('Invalid '+name+' symbol size or section');return w(j+4);}
    }
  }
  throw Error('Missing '+name+' symbol');
}
