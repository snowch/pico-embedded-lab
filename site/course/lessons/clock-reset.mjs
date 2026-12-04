// Shared source: physical SDK startup and USB wrapper remain separate.
// No GPIO clock mux, external signal, processor clock or PLL changes.
export const clockResetLesson={id:'clock-reset',module:1,title:'Configure a clock output and reset a peripheral',
  outcome:'Read a real clock control/divider register and distinguish peripheral reset from the clock generator and system boot.',
  explanation:'Configure the unused GPOUT0 generator from clk_sys; do not connect it to a pin or change the processor clock. The model implements only register state (ENABLED follows ENABLE immediately), not clock frequency, settling or waveform. PWM reset restores its TOP register; RESET_DONE signals release (immediate in the model). The clock configuration survives PWM reset. Physical candidate reads actual registers but no connected board has been observed.',
  machine:{inspectWords:[{name:'clock_state',count:10}]},budget:30000,
  source:`#define REG(a) (*(volatile unsigned *)(a))
#define CLK 0x40010000u
#define RESETS 0x40020000u
#define PWM_TOP 0x400a8010u
#define PWM_RESET 0x10000u
#define ENABLE 0x800u
#define ENABLED 0x10000000u
#define SYS_SOURCE (8u<<5)
#define ERROR 0xffffffffu
volatile unsigned clock_state[10];
static unsigned wait_bit(unsigned addr,unsigned mask,unsigned high){
    unsigned n=10000;
    while(n--)if(!!(REG(addr)&mask)==high)return 1;
    return 0;
}
int main(void){
    unsigned divisor=4;
    if(!divisor||divisor>65535)return ERROR;
    // Only use an inactive GPOUT0; leave GPIO mux and system clock alone.
    unsigned saved_ctrl=REG(CLK),saved_div=REG(CLK+4);
    if(saved_ctrl&(ENABLE|ENABLED|0x400u))return ERROR;
    REG(CLK)=SYS_SOURCE;
    REG(CLK+4)=(divisor<<16)|0x8000; // 16.16: divisor + 1/2
    REG(CLK+0x2000)=ENABLE; // atomic SET
    if(!wait_bit(CLK,ENABLED,1))goto cleanup;
    clock_state[0]=REG(CLK);
    clock_state[1]=REG(CLK+4);
    clock_state[2]=REG(CLK+8); // hardwired SELECTED=1, not AUXSRC

    REG(RESETS+0x3000)=PWM_RESET; // release PWM
    if(!wait_bit(RESETS+8,PWM_RESET,1))goto cleanup;
    REG(PWM_TOP)=123;
    clock_state[3]=REG(PWM_TOP);
    REG(RESETS+0x2000)=PWM_RESET; // assert only PWM reset
    if(!wait_bit(RESETS+8,PWM_RESET,0))goto cleanup;
    clock_state[4]=!!(REG(RESETS+8)&PWM_RESET);
    REG(RESETS+0x3000)=PWM_RESET;
    if(!wait_bit(RESETS+8,PWM_RESET,1))goto cleanup;
    clock_state[5]=!!(REG(RESETS+8)&PWM_RESET);
    clock_state[6]=REG(PWM_TOP);
    clock_state[7]=REG(CLK+4); // independent of PWM reset
    REG(CLK+0x3000)=ENABLE; // atomic CLR
    if(!wait_bit(CLK,ENABLED,0))goto cleanup;
    clock_state[8]=REG(CLK);
    REG(CLK+4)=saved_div;REG(CLK)=saved_ctrl;
    if(clock_state[0]!=(SYS_SOURCE|ENABLE|ENABLED)||
       clock_state[1]!=((divisor<<16)|0x8000)||
       clock_state[2]!=1||clock_state[3]!=123||clock_state[4]!=0||
       clock_state[5]!=1||clock_state[6]!=65535||
       clock_state[7]!=clock_state[1]||clock_state[8]!=SYS_SOURCE)return ERROR;
    clock_state[9]=1; // all readbacks validated
    return clock_state[1]>>16;
cleanup:
    REG(CLK+0x3000)=ENABLE;
    if(wait_bit(CLK,ENABLED,0)){REG(CLK+4)=saved_div;REG(CLK)=saved_ctrl;}
    return ERROR;
}`,
  expect:{result:4,clockDiv:0x48000,clockRetained:0x48000,clockResetTop:65535,clockHeld:0,clockReleased:1,clockControl:0x10000900,clockSelected:1,clockBeforeTop:123,clockDisabled:0x100},
  challenge:{from:'divisor=4',to:'divisor=8',task:'Set the integer part to 8. Read back 8.5 (0x00088000); verify PWM reset still restores TOP without changing the clock divider.',expect:{result:8,clockDiv:0x88000,clockRetained:0x88000,clockResetTop:65535,clockHeld:0,clockReleased:1,clockControl:0x10000900,clockSelected:1,clockBeforeTop:123,clockDisabled:0x100}}
};
