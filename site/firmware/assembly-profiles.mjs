// Target-specific entry adapters for the exact editable assembly experiments.
// These produce candidate firmware using the pinned SDK boot/runtime, never a
// re-packaged model ELF; no attached device is observed by this build.
const profiles=new Set(['baseline','led','input','timer']);
function renameMain(source){
  if(!/^\s*main:\s*(?:#.*)?$/m.test(source)||!/^\s*\.globl\s+main\s*(?:#.*)?$/m.test(source))
    throw Error('Physical profile requires the starter main label and .globl main declaration.');
  return source.replace(/\bmain\b/g,'lab_main').replace(/^(\s*\.globl\s+lab_main\s*(?:#.*)?)$/m,'$1\n.type lab_main,@function');
}
export function physicalRvAssembly(profile,source){
  if(!profiles.has(profile))throw Error('Unknown assembly physical profile.');
  if(!source.trim()||new TextEncoder().encode(source).length>65536)throw Error('Enter between 1 and 65536 bytes of assembly.');
  let body=renameMain(source);
  if(profile==='timer'){
    // The raw timer is a hardware microsecond counter, not the model's
    // instruction ticks. Explicitly scale the learner's single delay constant
    // to 10 ms per unit so the onboard LED comparison is visible.
    const matches=[...body.matchAll(/^(\s*li\s+t4,\s*)(\d+)(\s*(?:#.*)?)$/gm)];
    if(matches.length!==1)throw Error('Timer physical profile requires exactly one decimal li t4, delay constant.');
    const delay=Number(matches[0][2]);
    if(!Number.isInteger(delay)||delay<1||delay>100000)throw Error('Timer delay must be 1–100000 for physical scaling.');
    body=body.replace(matches[0][0],matches[0][1]+(delay*10000)+' # physical timer microseconds (10 ms per model delay unit)');
  }
  // Only the SIO-only starter assumes prior GPIO setup; other experiments
  // intentionally perform their own reset, mux and pad writes.
  const setup=profile==='baseline'?'    li a0,25\n    call gpio_init\n':'';
  return '# SDK-backed physical entry, non-wireless Pico 2 / RISC-V.\n'+body+
    '\n.text\n.size lab_main, .-lab_main\n.globl main\n.type main,@function\nmain:\n    call stdio_init_all\n'+setup+
    '    call lab_main\n# Starter loops do not return. If an edit returns, stop here.\n1:  j 1b\n';
}
