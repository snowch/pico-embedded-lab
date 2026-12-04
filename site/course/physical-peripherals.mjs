// Physical-target adapters replace only the virtual controller setup helpers.
// They issue actual SDK-backed transfers on pins, not host-side device replay.
import {framSetup} from './lessons/persistence.mjs';
import {concurrencyProfiles} from './physical-concurrency.mjs';
import {uartSetup,i2cSetup,spiSetup,oledSetup} from './lessons/peripherals.mjs';
export const serialProfiles=new Set(['uart-terminal','i2c-sensor','i2c-nack','i2c-display','fram-log','spi-read','spi-log','station-sensor','station-storage','station-location']);
export const hasPhysicalAdc=id=>id==='station-sensor'||id==='station-storage'||id==='station-location';
export const requiresExtendedRuntime=id=>serialProfiles.has(id)||concurrencyProfiles.has(id);
const uartIds=new Set(['uart-terminal','station-sensor']);
const i2cIds=new Set(['i2c-sensor','i2c-nack']);
const uartPhysical=`/* Physical UART0, 115200 8N1: GP0 TX -> 1k resistor -> GP1 RX.
 * Receive bytes from the real wire and report them over the separate USB stdio.
 * No virtual UART data is used here. */
#define REG(a) (*(volatile unsigned *)(a))
#define UART 0x40070000u
#define TICK 0x400b0028u
extern unsigned uart_init(void *,unsigned);
extern void gpio_set_function(unsigned,unsigned);
extern int stdio_put_string(const char *,int,int,int);
static char received[128];
static unsigned received_count, uart_errors;
static void lab_uart_init(void){
    uart_init((void *)UART,115200);
    gpio_set_function(0,2);gpio_set_function(1,2);
}
static int get(void){
    if(REG(UART+0x18)&0x10)return -1;
    unsigned v=REG(UART);
    if(v&0xf00){uart_errors++;REG(UART+4)=0xffffffffu;return -1;}
    return v&255;
}
static void put(unsigned c){
    unsigned start=REG(TICK);
    while(REG(UART+0x18)&0x20){
        if((unsigned)(REG(TICK)-start)>20000){uart_errors++;return;}
    }
    REG(UART)=c&255;
    start=REG(TICK);
    while(REG(UART+0x18)&0x10){
        if((unsigned)(REG(TICK)-start)>20000){uart_errors++;return;}
    }
    int v=get();
    if(v<0)return;
    if((unsigned)v!=(c&255))uart_errors++;
    if(received_count<sizeof(received))received[received_count++]=(char)v;
    else uart_errors++;
}
static void physical_report(void){
    stdio_put_string("UART RX: ",-1,0,0);
    stdio_put_string(received,received_count,1,1);
    if(uart_errors)stdio_put_string("UART loopback error or buffer limit",-1,1,1);
}
`;
const i2cPhysical=`/* Physical TMP102 at seven-bit address 0x48, ADD0 grounded.
 * SDK configures actual I2C0 clocks; both write/read are bounded transactions. */
struct i2c_inst;
extern struct i2c_inst i2c0_inst;
extern unsigned i2c_init(struct i2c_inst *,unsigned);
extern int i2c_write_timeout_per_char_us(struct i2c_inst *,unsigned char,const unsigned char *,unsigned,_Bool,unsigned);
extern int i2c_read_timeout_per_char_us(struct i2c_inst *,unsigned char,unsigned char *,unsigned,_Bool,unsigned);
extern void gpio_set_function(unsigned,unsigned);
extern int stdio_put_string(const char *,int,int,int);
static unsigned char sensor_address;
static int i2c_status;
static void lab_i2c_init(unsigned addr){
    sensor_address=(unsigned char)addr;
    i2c_init(&i2c0_inst,100000);
    gpio_set_function(4,3);gpio_set_function(5,3);
}
static unsigned read_sensor(unsigned ptr){
    unsigned char reg=(unsigned char)ptr,data[2];
    i2c_status=i2c_write_timeout_per_char_us(&i2c0_inst,sensor_address,&reg,1,1,20000);
    if(i2c_status!=1)return 0xffff;
    /* The TMP102 register is two bytes: read both, then return the first. */
    i2c_status=i2c_read_timeout_per_char_us(&i2c0_inst,sensor_address,data,2,0,20000);
    return i2c_status==2?data[0]:0xffff;
}
static void physical_report(void){
    if(i2c_status==2)stdio_put_string("I2C two-byte read completed",-1,1,1);
    else if(i2c_status==-2)stdio_put_string("I2C timeout",-1,1,1);
    else stdio_put_string("I2C transaction aborted or incomplete",-1,1,1);
}
`;
const oledPhysical=`/* Adafruit product 326 STEMMA QT SSD1306, I2C0 100 kHz.
 * Same command/data buffers as model, actual SDK I2C writes. */
struct i2c_inst;
extern struct i2c_inst i2c0_inst;
extern unsigned i2c_init(struct i2c_inst *,unsigned);
extern int i2c_write_timeout_per_char_us(struct i2c_inst *,unsigned char,const unsigned char *,unsigned,_Bool,unsigned);
extern void gpio_set_function(unsigned,unsigned);
extern void sleep_ms(unsigned);
static unsigned char oled_address;
static void oled_init(unsigned addr){
    oled_address=(unsigned char)addr;
    i2c_init(&i2c0_inst,100000);
    gpio_set_function(4,3);gpio_set_function(5,3);
    sleep_ms(200); // allow breakout auto-reset; not measured panel timing
}
static unsigned oled_write(const unsigned char *data,unsigned n){
    if(n<2||n>129)return 0;
    return i2c_write_timeout_per_char_us(&i2c0_inst,oled_address,data,n,0,20000)==(int)n;
}
`;
const framPhysical=`/* Dedicated Adafruit #1895 MB85RC256V, I2C0 100 kHz. */
struct i2c_inst;
extern struct i2c_inst i2c0_inst;
extern unsigned i2c_init(struct i2c_inst *,unsigned);
extern void i2c_deinit(struct i2c_inst *);
extern int i2c_write_timeout_per_char_us(struct i2c_inst *,unsigned char,const unsigned char *,unsigned,_Bool,unsigned);
extern int i2c_read_timeout_per_char_us(struct i2c_inst *,unsigned char,unsigned char *,unsigned,_Bool,unsigned);
extern void gpio_set_function(unsigned,unsigned);
static unsigned initialized;
static void fram_init(void){
    if(initialized)i2c_deinit(&i2c0_inst);
    i2c_init(&i2c0_inst,100000);
    gpio_set_function(4,3);gpio_set_function(5,3);
    initialized=1;
}
static unsigned fram_write(unsigned a,const unsigned char *data,unsigned n){
    unsigned char buf[7];unsigned i;
    if(!n||n>5||a>10-n)return 0;
    buf[0]=a>>8;buf[1]=a;
    for(i=0;i<n;i++)buf[i+2]=data[i];
    return i2c_write_timeout_per_char_us(&i2c0_inst,0x50,buf,n+2,0,20000)==(int)n+2;
}
static unsigned fram_read(unsigned a,unsigned char *data,unsigned n){
    unsigned char ptr[2]={a>>8,a};
    if(!n||n>5||a>10-n)return 0;
    if(i2c_write_timeout_per_char_us(&i2c0_inst,0x50,ptr,2,1,20000)!=2)return 0;
    return i2c_read_timeout_per_char_us(&i2c0_inst,0x50,data,n,0,20000)==(int)n;
}
`;
function spiPhysical(seed){return `/* Physical Microchip 23K256 SRAM, 3.3 V, SPI0 mode 0 at nominal 1 MHz.
 * Unlike the simplified virtual device, each command uses a 16-bit address. */
#define REG(a) (*(volatile unsigned *)(a))
#define SIO 0xd0000000u
#define CS (1u<<5)
#define SPI ((void *)0x40080000u)
extern unsigned spi_init(void *,unsigned);
extern int spi_write_read_blocking(void *,const unsigned char *,unsigned char *,unsigned);
extern void gpio_set_function(unsigned,unsigned);
extern void gpio_init(unsigned);
static void select_device(void){REG(SIO+0x20)=CS;}
static void deselect_device(void){REG(SIO+0x18)=CS;}
static unsigned xfer(unsigned byte){
    unsigned char tx=(unsigned char)byte,rx=0;
    spi_write_read_blocking(SPI,&tx,&rx,1);
    return rx;
}
static void lab_spi_init(void){
    gpio_init(5);REG(SIO+0x18)=CS;REG(SIO+0x38)=CS;
    spi_init(SPI,1000000);
    gpio_set_function(4,1);gpio_set_function(6,1);gpio_set_function(7,1);
    select_device();xfer(1);xfer(0);deselect_device(); /* byte mode */
    ${seed?'/* Seed actual SRAM cells through actual SPI writes before the read exercise. */\n    unsigned i;const unsigned char bytes[]={0x12,0x34,0x56,0x78};\n    for(i=0;i<4;i++){select_device();xfer(2);xfer(0);xfer(i);xfer(bytes[i]);deselect_device();}':''}
}
`;}
export function physicalSerialBody(id,source){
  if(!serialProfiles.has(id))throw Error('Unknown physical serial profile.');
  if(uartIds.has(id)){
    if(!source.startsWith(uartSetup))throw Error('Physical UART requires the unmodified starter support helper; edit the learner body below it.');
    return uartPhysical+source.slice(uartSetup.length).replace(/\buart_init\b/g,'lab_uart_init');
  }
  if(id==='fram-log'){
    if(!source.startsWith(framSetup))throw Error('Physical FRAM requires the unmodified starter support helper; edit the learner body below it.');
    return framPhysical+source.slice(framSetup.length);
  }
  if(id==='i2c-display'){
    if(!source.startsWith(oledSetup))throw Error('Physical OLED requires the unmodified starter support helper; edit the learner body below it.');
    return oledPhysical+source.slice(oledSetup.length);
  }
  if(i2cIds.has(id)){
    if(!source.startsWith(i2cSetup))throw Error('Physical I2C requires the unmodified starter support helper; edit the learner body below it.');
    return i2cPhysical+source.slice(i2cSetup.length).replace(/\bi2c_init\b/g,'lab_i2c_init');
  }
  if(!source.startsWith(spiSetup))throw Error('Physical SPI requires the unmodified starter support helper; edit the learner body below it.');
  // Expose the actual high-address byte explicitly in the exported physical
  // source, after each canonical READ/WRITE transaction begins.
  const body=source.slice(spiSetup.length).replace(/\bspi_init\b/g,'lab_spi_init')
    .replace(/(\bselect_device\(\);\s*xfer\(\s*[23]\s*\);)(?=\s*xfer\()/g,'$1xfer(0);');
  return spiPhysical(id==='spi-read')+body;
}
export const hasPhysicalReport=id=>uartIds.has(id)||i2cIds.has(id);
