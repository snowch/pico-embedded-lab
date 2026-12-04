// A synchronous M-mode exception, distinct from the machine timer profile.
// The physical adapter replaces only the vector setup and handler placement.
import {withFinalNewline} from '../../shared/tool-source.mjs';
const modelVector=`.text
.option norvc
.globl exception_setup
exception_setup:
    la t0,lab_exception_handler
    csrw mtvec,t0
    ret
`;
const request=`.text
.option norvc
.globl exception_request
exception_request:
    addi sp,sp,-16
    csrrci t0,mstatus,8
    andi t0,t0,8
    sw t0,0(sp)              # preserve caller's MIE
    beqz a0,1f
    csrsi mstatus,8
1:  csrr t0,mstatus
    andi t0,t0,8
    la t1,exception_state
    sw t0,24(t1)
.globl lab_ecall
lab_ecall:
    ecall
.globl lab_resume
lab_resume:
    auipc t0,0              # actual resumed PC, not the expected label
    la t1,exception_state
    sw t0,20(t1)
    csrr t0,mstatus
    li t2,0x1888
    and t0,t0,t2
    sw t0,28(t1)
    lw t0,32(t1)
    addi t0,t0,1
    sw t0,32(t1)
    lw t0,0(sp)
    beqz t0,2f
    csrsi mstatus,8
    j 3f
2:  csrci mstatus,8
3:  addi sp,sp,16
    ret
`;
const handlerBody=`    addi sp,sp,-16
    sw t0,0(sp)
    sw t1,4(sp)
    sw t2,8(sp)
    csrr t0,mcause
    li t1,11
    bne t0,t1,unexpected_exception
    csrr t1,mepc
    la t2,lab_ecall
    bne t1,t2,unexpected_exception
    la t2,exception_state
    sw t0,4(t2)
    sw t1,8(t2)
    csrr t0,mstatus
    li t1,0x1888
    and t0,t0,t1
    sw t0,12(t2)
    csrr t0,mepc
    addi t0,t0,4             # skip exactly the known 32-bit ECALL
    csrw mepc,t0
    csrr t0,mepc
    sw t0,16(t2)
    lw t0,0(t2)
    addi t0,t0,1
    sw t0,0(t2)
    lw t2,8(sp)
    lw t1,4(sp)
    lw t0,0(sp)
    addi sp,sp,16
    mret
unexpected_exception:
    j unexpected_exception   # fail-stop; do not skip an arbitrary fault
`;
export const exceptionAssembly=modelVector+request+`.align 2
lab_exception_handler:
`+handlerBody;
export function physicalExceptionAssembly(assembly){
  if(withFinalNewline(assembly)!==exceptionAssembly)throw Error('Physical ECALL requires the original bounded assembly companion; edit the C request in the learner body.');
  // SDK's vectored table slot zero branches to this strong RAM handler.
  // The real SDK vector table and other interrupt slots remain intact.
  return `.text
.option norvc
.globl exception_setup
exception_setup:
    ret
`+request+`.section .time_critical.machine_exception,"ax",@progbits
.align 2
.globl isr_riscv_machine_exception
.type isr_riscv_machine_exception,@function
isr_riscv_machine_exception:
`+handlerBody+`.size isr_riscv_machine_exception,.-isr_riscv_machine_exception
`;
}
export const exceptionLesson={id:'machine-ecall',module:3,title:'Handle a synchronous machine ECALL',
  outcome:'Compare an exception with the timer interrupt: observe cause, saved PC, MIE/MPIE/MPP and actual MRET resumption.',
  explanation:'ECALL is a synchronous 32-bit machine instruction, not an interrupt or an operating-system service in this lab. It enters the handler even when MIE is clear. The bounded model permits only this machine-mode direct-vector exception; the handler records actual CSR values and advances mepc by four for the known ECALL. MRET restores the prior MIE and resumes at the next instruction. Other causes, nesting, user privilege and the external interrupt controller are not qualified. Physical SDK candidate uses the existing exception vector slot, not a modeled ROM or SDK startup.',
  machine:{machineTrap:true,inspectWords:[{name:'exception_state',count:10}]},assembly:exceptionAssembly,budget:10000,
  source:`volatile unsigned exception_state[10];
extern void exception_setup(void);
extern void exception_request(unsigned enable);
int main(void){
    unsigned enable=0; // prior global MIE during ECALL
    if(enable>1)return 0xffffffffu;
    exception_setup();
    exception_request(enable);
    // Verify actual handler state and actual resume address.
    if(exception_state[0]!=1||exception_state[1]!=11||
       exception_state[3]!=(0x1800u|(enable?0x80u:0))||
       exception_state[4]!=exception_state[2]+4||
       exception_state[5]!=exception_state[4]||
       exception_state[6]!=(enable?8u:0)||
       exception_state[7]!=(enable?0x88u:0x80u)||
       exception_state[8]!=1)return 0xffffffffu;
    exception_state[9]=1;
    return (exception_state[7]>>3)&1;
}`,
  expect:{result:0,traps:1,exceptionCause:11,exceptionCount:1,exceptionEntryStatus:0x1800,exceptionBeforeMie:0,exceptionAfterStatus:0x80,exceptionResumeDelta:4,exceptionResumes:1},
  challenge:{from:'enable=0',to:'enable=1',task:'Enable MIE before ECALL. Compare MPIE in the handler and restored MIE after MRET. Cause 11 and exactly one synchronous trap remain unchanged.',expect:{result:1,traps:1,exceptionCause:11,exceptionCount:1,exceptionEntryStatus:0x1880,exceptionBeforeMie:8,exceptionAfterStatus:0x88,exceptionResumeDelta:4,exceptionResumes:1}}
};
