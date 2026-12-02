// Real RP2350 RISC-V machine timer and SDK core-1 boot adaptations.
export const concurrencyProfiles=new Set(['machine-timer-irq','multicore-mailbox','multicore-atomic','multicore-reduce']);
const timerId='machine-timer-irq';
const tick='(*(volatile unsigned *)0x400b0028u)';
export function concurrencyBody(id,source){
  const timer=id===timerId, flag=timer?'fired':id==='multicore-mailbox'?'ready':'done';
  const wait='while(!'+flag+'){}';
  if(!source.includes(wait))throw Error('Physical concurrency requires the starter wait loop; edit the learner body around it.');
  const pre='extern int stdio_put_string(const char *,int,int,int);\n';
  const bounded='unsigned physical_start='+tick+';\n    while(!'+flag+'){if((unsigned)('+tick+'-physical_start)>1000000u)return 0xffffffffu;}';
  if(timer)return pre+source.replace(wait,bounded)+`
static void physical_report(void){
    stdio_put_string(fired==1?"Machine timer ISR count: 1":fired?"Unexpected ISR count":"Machine timer interrupt timeout",-1,1,1);
}
`;
  if(!source.includes(flag+'=1;'))throw Error('Physical multicore requires the starter flag publication.');
  const body=source.replace(flag+'=1;', 'physical_fence();'+flag+'=1;')
    .replace(wait,bounded+'\n    physical_fence();');
  return pre+`extern void multicore_launch_core1(void (*entry)(void));
extern void physical_fence(void);
static volatile unsigned physical_peer=0xffffffffu;
static void physical_core1_entry(void);
`+body+`
static void physical_core1_entry(void){
    physical_peer=*(volatile unsigned *)0xd0000000u;
    physical_fence();
    core1_main();
    for(;;){} /* Do not return from SDK core-1 entry. */
}
static void physical_report(void){
    if(!${flag})stdio_put_string("Core 1 completion timeout",-1,1,1);
    else if(physical_peer==1 && *(volatile unsigned *)0xd0000000u==0)
        stdio_put_string("Core 0 consumed actual core 1 result",-1,1,1);
    else stdio_put_string("Unexpected physical core ID",-1,1,1);
}
`;
}
// Keep the SDK vector table (including external USB IRQ dispatch). Override
// its weak machine-timer slot with a strong RAM-resident ISR. The vector's
// JAL encoding cannot reach distant flash.
const timerPhysical=`.text
.option norvc
.globl timer_setup
timer_setup:
    li t0,0xd0000000
    lw t1,0x1a4(t0)
    ori t1,t1,1
    sw t1,0x1a4(t0)         # enable shared mtime, retain clock mode
1:  lw t2,0x1b4(t0)
    lw t1,0x1b0(t0)
    lw t3,0x1b4(t0)
    bne t2,t3,1b
    add t3,t1,a0
    sltu t1,t3,t1
    add t2,t2,t1            # handle 32-bit low-word carry
    li t1,-1
    sw t1,0x1bc(t0)
    sw t3,0x1b8(t0)
    sw t2,0x1bc(t0)
    li t1,128
    csrs mie,t1             # enable MTIE, leave all other enables unchanged
    csrsi mstatus,8
    ret
.section .time_critical.machine_timer,"ax",@progbits
.align 2
.globl isr_riscv_machine_timer
.type isr_riscv_machine_timer,@function
isr_riscv_machine_timer:
    addi sp,sp,-16
    sw t0,0(sp)
    sw t1,4(sp)
    sw t2,8(sp)
    li t0,0xd0000000
    li t1,128
    csrc mie,t1             # one-shot; other IRQs remain enabled
    li t1,-1
    sw t1,0x1bc(t0)
    sw t1,0x1b8(t0)
    la t0,fired
    lw t1,0(t0)
    addi t1,t1,1
    sw t1,0(t0)
    lw t2,8(sp)
    lw t1,4(sp)
    lw t0,0(sp)
    addi sp,sp,16
    mret
.size isr_riscv_machine_timer,.-isr_riscv_machine_timer
`;
const modelStub=`.text
.globl _core1_start
_core1_start:
    call core1_main
1: j 1b
`;
export function concurrencyAssembly(id,assembly,starter){
  if(id===timerId){
    if(assembly!==starter)throw Error('Physical machine timer requires the original virtual trap-vector helper. The generated physical assembly uses the SDK vector slot.');
    return timerPhysical;
  }
  if(!assembly.startsWith(modelStub))throw Error('Physical multicore requires the unmodified model entry stub.');
  return '.text\n'+assembly.slice(modelStub.length)+`
.globl physical_fence
physical_fence:
    fence rw,rw
    ret
`;
}
export const concurrencySetup=id=>id===timerId?'':'multicore_launch_core1(physical_core1_entry);';
