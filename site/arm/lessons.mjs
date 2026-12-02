const prefix='.syntax unified\n.cpu cortex-m33\n.thumb\n.text\n.global main\n.thumb_func\nmain:\n';
export const armLessons=[
{id:'arm-add',title:'Compare integer return registers',outcome:'ARM r0 and RISC-V a0 hold the same integer result; compare Thumb encodings and RV32 disassembly.',compare:'c-return',source:prefix+`    movs r0,#21
    adds r0,#21
hold: b hold
`,expect:{result:42},challenge:{task:'Change the second addend to 9; observe r0 = 30.',from:'adds r0,#21',to:'adds r0,#9',expect:{result:30}}},
{id:'arm-loop',title:'Compare condition flags and loop branches',outcome:'Thumb SUBS updates NZCV; BNE checks Z rather than comparing two explicit registers.',compare:'compare-loop',source:prefix+`    movs r0,#0
    movs r1,#5
loop:
    adds r0,r1
    subs r1,#1
    bne loop
hold: b hold
`,expect:{result:15},challenge:{task:'Sum 1 through 4 instead; observe r0 = 10.',from:'movs r1,#5',to:'movs r1,#4',expect:{result:10}}},
{id:'arm-call',title:'Compare calls and stack conventions',outcome:'BL writes LR and a callee returns with BX LR. Save and restore selected registers on the stack; r0/r1 carry arguments.',compare:'abi-mixed',source:prefix+`    movs r0,#52
    movs r1,#10
    bl difference
hold: b hold
.thumb_func
difference:
    push {r4,lr}
    subs r4,r0,r1
    adds r0,r4,#0
    pop {r4,pc}
`,expect:{result:42},challenge:{task:'Change the second argument to 20; observe r0 = 32.',from:'movs r1,#10',to:'movs r1,#20',expect:{result:32}}},
{id:'arm-gpio',title:'Configure the same RP2350 GPIO on ARM',outcome:'Compare the same reset, pad, mux, and SIO addresses against the RISC-V model. This is a post-setup SRAM program, not bootable ARM firmware.',compare:'led-c',source:prefix+`    ldr r1,=0x40023000
    movw r0,#0x240
    str r0,[r1]
    ldr r1,=0x400280cc
    movs r0,#5
    str r0,[r1]
    ldr r1,=0x40038068
    movs r0,#0x56
    str r0,[r1]
    movw r1,#0
    movt r1,#0xd000
    movs r0,#1
    lsls r0,r0,#25
    str r0,[r1,#0x38]
    str r0,[r1,#0x18]
hold: b hold
.ltorg
`,expect:{led:true},challenge:{task:'Use the SIO clear alias instead of set; the modeled LED stays off.',from:'[r1,#0x18]',to:'[r1,#0x20]',expect:{led:false}}},
{id:'arm-memory',title:'Use Thumb SRAM loads and stores',outcome:'A data pointer identifies an SRAM word. Compare real load/store instructions and section sizes in the artifact.',compare:'compare-memory',source:prefix+`    ldr r1,=value
    ldr r0,[r1]
    adds r0,#7
    str r0,[r1]
    ldr r0,[r1]
hold: b hold
.ltorg
.data
.align 2
value: .word 35
`,expect:{result:42},challenge:{task:'Change the initial word to 23; observe 30 after the store and reload.',from:'.word 35',to:'.word 23',expect:{result:30}}}
];
export function observeArm(m){return {result:m.reg[0]>>>0,led:m.bus.led};}
