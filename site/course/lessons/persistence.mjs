// Physical adapter replaces only this controller-specific support prefix.
// The record algorithm is identical in both targets.
export const framSetup=`#define REG(a) (*(volatile unsigned *)(a))
#define I2C 0x40090000u
static void fram_init(void){
    REG(0x40023000u)=0x240;
    REG(0x40028000u+4+8*4)=3;REG(0x40028000u+4+8*5)=3;
    REG(0x40038000u+4+4*4)=0x56;REG(0x40038000u+4+4*5)=0x56;
    REG(0x40022000u)=0x10; // assert I2C0 reset
    REG(0x40023000u)=0x10; // release I2C0 reset
    REG(I2C+0x6c)=0;REG(I2C+4)=0x50;REG(I2C+0x6c)=1;
}
static unsigned command(unsigned v){
    REG(I2C+0x10)=v;
    return !(REG(I2C+0x34)&0x40);
}
static unsigned fram_write(unsigned a,const unsigned char *data,unsigned n){
    unsigned i;
    if(!n||n>5||a>10-n)return 0;
    REG(I2C+0x60);REG(I2C+0x54);
    if(!command(a>>8)||!command(a&255))return 0;
    for(i=0;i<n;i++)if(!command(data[i]|(i+1==n?0x200:0)))return 0;
    return !!(REG(I2C+0x34)&0x200);
}
static unsigned fram_read(unsigned a,unsigned char *data,unsigned n){
    unsigned i;
    if(!n||n>5||a>10-n)return 0;
    REG(I2C+0x60);REG(I2C+0x54);
    if(!command(a>>8)||!command(a&255))return 0;
    for(i=0;i<n;i++){
        if(!command(0x100|(i==0?0x400:0)|(i+1==n?0x200:0)))return 0;
        data[i]=REG(I2C+0x10)&255;
    }
    return !!(REG(I2C+0x34)&0x200);
}
`;
export const persistence=[{id:'fram-log',module:7,title:'Recover a committed record from I²C FRAM',
outcome:'Write two bounded records, reset the I²C controller, and recover the newest valid committed data from external memory.',
explanation:'The external FRAM byte array survives modeled I²C controller reset, unlike transaction state. Each five-byte record contains version, sequence, sample, checksum and commit marker. Write the marker last; a missing marker or bad checksum rejects that slot. Sequence 1 and 2 only, no wrap or general crash-consistency guarantee. Fresh browser runs are isolated fixtures, not persistent browser storage. Physical nonvolatile retention and power-loss behavior remain untested.',
fixture:{framPresent:true,i2cPresent:false},budget:30000,source:framSetup+`
// Dedicated FRAM bytes 0–9 only. No writes to Pico flash.
#define COMMITTED 0xa5
static unsigned checksum(const unsigned char *r){
    return (r[0]+r[1]+r[2])&255;
}
static unsigned save(unsigned a,unsigned seq,unsigned sample,unsigned commit){
    unsigned char marker=0, r[4]={1,seq,sample,0};
    r[3]=checksum(r);
    // Invalidate old marker before replacing any payload.
    if(!fram_write(a+4,&marker,1)||!fram_write(a,r,4))return 0;
    marker=COMMITTED;
    return !commit||fram_write(a+4,&marker,1);
}
static unsigned valid(const unsigned char *r,unsigned seq){
    return r[0]==1&&r[1]==seq&&r[3]==checksum(r)&&r[4]==COMMITTED;
}
int main(void){
    unsigned char old[5],newer[5];
    unsigned mode=1; // 0 = read-only recovery, no writes
    unsigned commitNew=1;
    fram_init();
    if(mode){
        if(!save(0,1,42,1)||!save(5,2,99,commitNew))return 65535;
    }
    // Reset controller, NOT external memory or whole system.
    fram_init();
    if(!fram_read(0,old,5)||!fram_read(5,newer,5))return 65535;
    if(valid(newer,2))return newer[2];
    if(valid(old,1))return old[2];
    return 65534; // no valid committed record
}`,challenge:{from:'commitNew=1',to:'commitNew=0',task:'Omit the newer commit marker. Recover the older sample 42 from actual FRAM reads, rather than accepting the uncommitted 99.',expect:{result:42,framWrites:11,framReads:10}},expect:{result:99,framWrites:12,framReads:10}}];
