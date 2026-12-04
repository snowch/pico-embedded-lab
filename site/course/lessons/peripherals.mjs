import {gpioSetup} from './early.mjs';
const reg=`#define REG(a) (*(volatile unsigned *)(a))
#define RESET_CLR 0x40023000u
#define IO 0x40028000u
#define PADS 0x40038000u
static void mux(unsigned pin,unsigned fn) {
    REG(RESET_CLR)=0x240;
    REG(IO+4+8*pin)=fn;
    REG(PADS+4+4*pin)=0x56;
}
`;
export const adcSetup=`#define REG(a) (*(volatile unsigned *)(a))
#define ADC 0x400a0000u
static unsigned sample(unsigned channel) {
    REG(0x40023000u)=1; // Release ADC
    unsigned cfg=1 | (channel<<12);
    if(channel==4)cfg=cfg|2;
    REG(ADC)=cfg;
    REG(ADC)=cfg|4; // START_ONCE
    while(!(REG(ADC)&0x100)){}
    return REG(ADC+4)&4095;
}
`;
export const pwmSetup=reg+`#define PWM (0x400a8000u+4*20) // slice 4, GPIO25 channel B
static void pwm(unsigned top,unsigned level) {
    mux(25,4);
    REG(RESET_CLR)=0x10000;
    REG(PWM+4)=16; // divider 1.0 (modeled clock)
    REG(PWM+16)=top;
    REG(PWM+12)=level<<16;
    REG(PWM)=1;
}
`;
export const uartSetup=reg+`#define UART 0x40070000u
static void uart_init(void) {
    mux(0,2); mux(1,2);
    REG(RESET_CLR)=0x4000000;
    REG(UART+0x24)=67; // illustrative divisor; no serial bit timing in model
    REG(UART+0x28)=52;
    REG(UART+0x2c)=0x60; // 8 data bits
    REG(UART+0x30)=0x301;
}
static void put(unsigned c) {
    while(REG(UART+0x18)&0x20){}
    REG(UART)=c;
}
static int get(void) {
    if(REG(UART+0x18)&0x10)return -1;
    return REG(UART)&255;
}
`;
export const i2cSetup=reg+`#define I2C 0x40090000u
static void i2c_init(unsigned addr) {
    mux(4,3); mux(5,3);
    REG(RESET_CLR)=0x10;
    REG(I2C+0x6c)=0;
    REG(I2C+4)=addr;
    REG(I2C+0x6c)=1;
}
static unsigned read_sensor(unsigned ptr) {
    REG(I2C+0x10)=ptr;
    if(REG(I2C+0x34)&0x40)return 0xffff;
    REG(I2C+0x10)=0x700; // READ | RESTART | STOP
    if(REG(I2C+0x34)&0x40)return 0xffff;
    return REG(I2C+0x10)&255;
}
`;
export const oledSetup=reg+`#define I2C 0x40090000u
static void oled_init(unsigned addr){
    mux(4,3);mux(5,3);REG(RESET_CLR)=0x10;
    REG(I2C+0x6c)=0;REG(I2C+4)=addr;REG(I2C+0x6c)=1;
}
static unsigned oled_write(const unsigned char *data,unsigned n){
    unsigned i;
    if(n<2||n>129)return 0;
    REG(I2C+0x60);REG(I2C+0x54); // clear STOP / abort
    for(i=0;i<n;i++){
        REG(I2C+0x10)=data[i]|(i==n-1?0x200:0);
        if(REG(I2C+0x34)&0x40)return 0;
    }
    return (REG(I2C+0x34)&0x200)!=0;
}
`;
export const spiSetup=reg+`#define SPI 0x40080000u
#define SIO 0xd0000000u
#define CS (1u<<5)
static void spi_init(void) {
    mux(4,1);mux(6,1);mux(7,1);mux(5,5);
    REG(SIO+0x18)=CS;REG(SIO+0x38)=CS;
    REG(RESET_CLR)=0x40000;
    REG(SPI)=7;REG(SPI+0x10)=2;REG(SPI+4)=2;
}
static unsigned xfer(unsigned byte) {
    while(!(REG(SPI+0xc)&2)){}
    REG(SPI+8)=byte;
    while(!(REG(SPI+0xc)&4)){}
    return REG(SPI+8)&255;
}
static void select_device(void){REG(SIO+0x20)=CS;}
static void deselect_device(void){REG(SIO+0x18)=CS;}
`;
export const peripherals=[
{id:'adc-one-shot',module:4,title:'Read a 12-bit analogue sample',outcome:'Start an ADC conversion and wait for READY.',explanation:'ADC0 receives a synthetic 12-bit input at the conversion boundary; conversion completes after four modeled instruction ticks. No pad voltage or analogue transfer curve is simulated.',adcInput:true,source:adcSetup+'int main(void){return sample(0);}',fixture:{adc:[2048,3000,1024,0,876]},challenge:{from:'sample(0)',to:'sample(1)',task:'Read channel 1 instead of 0. Observe 3000.',expect:{result:3000,adc:3000}},expect:{result:2048,adc:2048}},
{id:'adc-scale',module:4,title:'Scale counts into millivolt estimates',outcome:'Use integer arithmetic to convert ADC counts.',explanation:'A nominal 3300 mV reference and 4095 full-scale code are an arithmetic example, not a calibrated voltage measurement. The raw sample is produced by the modeled conversion.',adcInput:true,source:adcSetup+`int main(void){
    unsigned raw=sample(0);
    return (raw*3300u)/4095u;
}`,fixture:{adc:[2048,3000,1024,0,876]},challenge:{from:'raw*3300u',to:'raw*3000u',task:'Use a 3000 mV reference; observe the integer estimate 1500.',expect:{result:1500}},expect:{result:1650}},
{id:'photo-threshold',module:4,title:'Light-meter threshold and LED',outcome:'Use the analogue reading to drive a digital decision.',explanation:'A synthetic light sensor reading becomes a threshold decision; the actual SIO latch drives the modeled LED. A real sensor needs independent circuit calibration.',adcInput:true,source:gpioSetup+`#define ADC 0x400a0000u
int main(void){
    init_pin(25,1);
    REG(RESET_CLR)=1;REG(ADC)=5;
    while(!(REG(ADC)&256)){}
    unsigned raw=REG(ADC+4);
    if(raw>=2000)REG(SIO+0x18)=LED;
    return raw;
}`,challenge:{from:'raw>=2000',to:'raw>=2500',task:'Raise the threshold to 2500 with the default synthetic input; LED stays off.',expect:{led:false,result:2048}},expect:{led:true,result:2048}},
{id:'temperature-fixed',module:4,title:'Temperature-channel fixed-point arithmetic',outcome:'Enable the internal sensor channel and compute an illustrative offset.',explanation:'Channel 4 is a synthetic code. The offset formula demonstrates integer units only; it is not the calibrated RP2350 temperature equation.',source:adcSetup+`int main(void){
    int raw=sample(4);
    return 250 + (900-raw)*2; // tenths of a degree, illustrative calibration
}`,challenge:{from:'(900-raw)*2',to:'(900-raw)*3',task:'Change the illustrative slope to 3; observe 322 tenths.',expect:{result:322}},expect:{result:298}},
{id:'pwm-dimmer',module:5,title:'PWM dimming on GPIO25',outcome:'Set TOP and B compare to choose a duty ratio.',explanation:'The pin mux routes PWM slice 4 channel B to GPIO25. Its modeled counter advances with instruction ticks, and the waveform panel shows actual modeled high/low samples. No physical luminous intensity is claimed.',source:pwmSetup+`int main(void){
    pwm(15,4);
    return (REG(PWM+12)>>16)*100/(REG(PWM+16)+1);
}`,challenge:{from:'pwm(15,4)',to:'pwm(15,12)',task:'Choose 12 high counts out of 16; programmed duty becomes 75%.',expect:{result:75,pwmDuty:750}},expect:{result:25,pwmDuty:250}},
{id:'pwm-period',module:5,title:'Change a PWM period',outcome:'Compare programmed period and duty configuration.',explanation:'TOP+1 counts define a period in this model. A real peripheral clock would determine seconds; the virtual output is not a physical frequency meter.',source:pwmSetup+`int main(void){
    pwm(31,8);
    return REG(PWM+16)+1;
}`,challenge:{from:'pwm(31,8)',to:'pwm(15,8)',task:'Halve the period count while preserving compare 8. Observe period 16 and 50% duty.',expect:{result:16,pwmDuty:500}},expect:{result:32,pwmDuty:250}},
{id:'servo-counts',module:5,title:'Clamp a pulse-width command',outcome:'Bound a requested pulse before programming a compare.',explanation:'This deliberately uses normalized PWM counts, not servo microseconds. A real servo must be separately qualified with safe supply/wiring, timing and mechanical limits.',source:pwmSetup+`int main(void){
    unsigned request=40;
    if(request<4)request=4;
    if(request>12)request=12;
    pwm(99,request);
    return request;
}`,challenge:{from:'request=40',to:'request=1',task:'Request below the lower limit. Observe clamping at 4.',expect:{result:4,pwmDuty:40}},expect:{result:12,pwmDuty:120}},
{id:'uart-terminal',module:6,title:'Write a UART console message',outcome:'Configure the UART and wait for transmit space before each byte.',explanation:'A virtual UART0 terminal receives real writes to UARTDR after mux and control setup. Serial timing, baud accuracy and electrical levels are not modeled.',source:uartSetup+`int main(void){
    uart_init();
    const char *s="Pico";
    unsigned n=0;
    while(*s){put(*s);s++;n++;}
    return n;
}`,challenge:{from:'"Pico"',to:'"Lab"',task:'Change the message to Lab; observe three actual transmitted bytes.',expect:{result:3,uartTx:'Lab'}},expect:{result:4,uartTx:'Pico'}},
{id:'uart-parser',module:6,title:'Parse digits from received UART bytes',outcome:'Use RXFE and a nonblocking read to handle a finite buffer.',explanation:'The synthetic UART fixture is an ideal received byte stream; zero available bytes is distinct from NUL. No real external serial link is used.',fixture:{uart:'12x3'},source:uartSetup+`int main(void){
    uart_init();
    unsigned sum=0;
    int c;
    while((c=get())>=0){
        if(c>='0' && c<='9')sum+=c-'0';
    }
    return sum;
}`,challenge:{from:"sum+=c-'0'",to:"sum+=1",task:'Count valid digits rather than summing them; observe 3.',expect:{result:3}},expect:{result:6}},
{id:'i2c-sensor',module:6,title:'Read a virtual I²C register',outcome:'Set a seven-bit target and issue register-pointer/read commands.',explanation:'The virtual read-only sensor at 0x48 has deterministic bytes. Actual controller DATA_CMD writes drive the fixture; bus waveform and pull-up rise time are not modeled.',source:i2cSetup+`int main(void){
    i2c_init(0x48);
    return read_sensor(0);
}`,challenge:{from:'read_sensor(0)',to:'read_sensor(1)',task:'Read register 1, whose fixture byte is 0x80.',expect:{result:128,i2cTransactions:1}},expect:{result:25,i2cTransactions:1}},
{id:'i2c-nack',module:6,title:'Handle an absent I²C device',outcome:'Check a transmit abort before reading the receive FIFO.',explanation:'An unsupported target address raises the modeled TX_ABRT and STOP_DET, not invented sensor data. Return a sentinel from the firmware.',source:i2cSetup+`int main(void){
    i2c_init(0x49);
    return read_sensor(0);
}`,challenge:{from:'i2c_init(0x49)',to:'i2c_init(0x48)',task:'Address the existing sensor; observe a real successful byte.',expect:{result:25,i2cTransactions:1}},expect:{result:65535,i2cAbort:true}},
{id:'i2c-display',module:6,title:'Draw a progress bar on an I²C OLED',outcome:'Send SSD1306 command and data streams, address GDDRAM and redraw a complete visible frame from compiled C.',explanation:'The 128×64 logical OLED frame is derived from actual SSD1306 model RAM written through I2C0. Each data byte holds eight vertical pixels; horizontal addressing advances the column then page. The physical candidate sends the corresponding commands and bytes to the specified Adafruit breakout; no panel or electrical behavior is measured.',display:true,fixture:{oledPresent:true,i2cPresent:false},budget:100000,source:oledSetup+`
int main(void){
    // Display off, fixed 128x64 initialization, horizontal addressing.
    const unsigned char init[]={0x00,0xae,0xd5,0x80,0xa8,0x3f,0xd3,0,
        0x40,0x8d,0x14,0x20,0,0xa1,0xc8,0xda,0x12,0x81,0xcf,
        0xd9,0xf1,0xdb,0x20,0xa4,0xa6,0x2e};
    const unsigned char window[]={0x00,0x21,0,127,0x22,0,7};
    const unsigned char show[]={0x00,0xaf};
    unsigned char frame[129];unsigned page,col;
    unsigned barWidth=32;
    if(barWidth>112)return 0;
    oled_init(0x3d);
    if(!oled_write(init,sizeof(init))||!oled_write(window,sizeof(window)))return 0;
    frame[0]=0x40; // data stream, not a command
    for(page=0;page<8;page++){
        for(col=0;col<128;col++)
            frame[col+1]=(page>=3&&page<5&&col>=16&&col<16+barWidth)?255:0;
        if(!oled_write(frame,sizeof(frame)))return 0;
    }
    if(!oled_write(show,sizeof(show)))return 0;
    return 1; // transfers completed, not a measured pixel check
}`,challenge:{from:'barWidth=32',to:'barWidth=64',task:'Double the bar width to 64 columns. The actual RAM holds a 64×16 bar (1024 set bits); the same 1024 bytes are transferred.',expect:{result:1,i2cTransactions:11,displayWrites:1024,displayPixels:1024,displayOn:true}},expect:{result:1,i2cTransactions:11,displayWrites:1024,displayPixels:512,displayOn:true}},
{id:'spi-read',module:6,title:'Read from a selected SPI memory device',outcome:'Assert chip select, transmit READ and address, then clock a reply.',explanation:'The SPI0 fixture contains 256 volatile bytes. Full-duplex transfers occur on actual writes to SSPDR; no flash erase/write durability or wire timing is claimed.',source:spiSetup+`int main(void){
    spi_init();select_device();
    xfer(3);xfer(0);
    unsigned v=xfer(0);
    deselect_device();
    return v;
}`,challenge:{from:'xfer(3);xfer(0);',to:'xfer(3);xfer(2);',task:'Read address 2; observe byte 0x56.',expect:{result:86,spiTransactions:1}},expect:{result:18,spiTransactions:1}},
{id:'spi-log',module:7,title:'Store and retrieve a logger byte',outcome:'Write a memory address then read the same location in another transaction.',explanation:'The fixture is volatile SPI memory, not physical flash or filesystem persistence. The read must use another real transaction and chip-select assertion.',source:spiSetup+`int main(void){
    spi_init();select_device();
    xfer(2);xfer(8);xfer(42);
    deselect_device();select_device();
    xfer(3);xfer(8);
    unsigned v=xfer(0);deselect_device();
    return v;
}`,challenge:{from:'xfer(42)',to:'xfer(99)',task:'Log byte 99 and confirm it is retrieved by a separate SPI read.',expect:{result:99,spiTransactions:2}},expect:{result:42,spiTransactions:2}},
{id:'ring-buffer',module:7,title:'Bound a circular sample buffer',outcome:'Keep write position bounded and retain the newest values.',explanation:'A four-slot ring buffer in SRAM overwrites the oldest value after wrap. This is actual compiled array access, not a physical storage test.',source:`unsigned buffer[4];
int main(void){
    unsigned head=0,i;
    for(i=1;i<=6;i++){buffer[head]=i;head=(head+1)&3;}
    return buffer[0]*10+buffer[1];
}`,challenge:{from:'i<=6',to:'i<=5',task:'Stop after five writes; slots 0 and 1 contain 5 and 2.',expect:{result:52}},expect:{result:56}},
{id:'logger-checksum',module:7,title:'Reject a damaged log record',outcome:'Compute a byte checksum before accepting a frame.',explanation:'A synthetic SRAM log frame contains payload and stored checksum. A simple sum detects this example error; it is not cryptographic authentication.',source:`unsigned char frame[]={3,10,20,33};
int main(void){
    unsigned sum=frame[0]+frame[1]+frame[2];
    return (sum&255)==frame[3];
}`,challenge:{from:'3,10,20,33',to:'3,11,20,33',task:'Corrupt one data byte and observe checksum rejection.',expect:{result:0}},expect:{result:1}},
];
