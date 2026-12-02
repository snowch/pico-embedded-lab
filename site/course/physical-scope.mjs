// Same acquisition C on both targets. Physical-only safe on-board PWM test
// source and serial formatter; no synthesized measurements are substituted.
export const scopeSetup=`
    // GPIO15/PWM7B -> 1k -> GP26; 2.2k from GP26 to AGND.
    // Nominal 250 Hz at SDK default 150 MHz system clock, not measured.
    REG(0x40023000u)=0x10240;
    REG(0x40028000u+4+8*15)=4;
    REG(0x40038000u+4+4*15)=0x56;
    REG(0x400a8000u+7*20)=0;
    REG(0x400a8000u+7*20+4)=40*16;
    REG(0x400a8000u+7*20+16)=14999;
    REG(0x400a8000u+7*20+12)=7500u<<16;
    REG(0x400a8000u+7*20)=1;
`;
export const scopeReport=`
extern int stdio_put_string(const char *,int,int,int);
static char scope_line[1800];
static unsigned scope_pos;
static void scope_decimal(unsigned v){
    char digits[10];unsigned n=0;
    do{digits[n++]='0'+v%10;v/=10;}while(v);
    scope_line[scope_pos++]=',';
    while(n)scope_line[scope_pos++]=digits[--n];
}
static void physical_report(void){
    unsigned i,n=scope_capture[0];
    if(n<2||n>CAPACITY){
        stdio_put_string("SCOPE1 capture failed; no valid samples",-1,1,1);
        return;
    }
    scope_pos=0;
    const char *tag="SCOPE1";
    while(*tag)scope_line[scope_pos++]=*tag++;
    for(i=0;i<9;i++)scope_decimal(scope_capture[i]);
    for(i=0;i<n;i++){scope_decimal(SAMPLE(i));scope_decimal(TIME(i));}
    scope_line[scope_pos]=0;
    stdio_put_string(scope_line,scope_pos,1,1);
}
`;
