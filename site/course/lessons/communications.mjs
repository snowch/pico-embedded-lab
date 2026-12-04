import {uartSetup,adcSetup,spiSetup,pwmSetup} from './peripherals.mjs';
import {dmaSetup} from './advanced.mjs';
// These are synthetic fixtures, not collected user location or modem data.
function nmea(body){
  let check=0;for(const c of body)check^=c.charCodeAt(0);
  return '$'+body+'*'+check.toString(16).toUpperCase().padStart(2,'0')+'\r\n';
}
const valid=nmea('GPRMC,120000,A,4807.038,N,01131.000,E,0,0,010126');
const missing=nmea('GPRMC,120001,V,0000.000,N,00000.000,E,0,0,010126');
const invalid=valid.slice(0,-4)+'00\r\n';
const nextFix=nmea('GPRMC,120010,A,4807.038,N,01131.000,E,0,0,010126');
export const stationSpiSetup=spiSetup.slice(spiSetup.indexOf('#define SPI'));
const nmeaParser=uartSetup+`
static int hex(unsigned c){
    if(c>='0' && c<='9')return c-'0';
    if(c>='A' && c<='F')return c-'A'+10;
    if(c>='a' && c<='f')return c-'a'+10;
    return -1;
}
// Returns 1 for a valid sentence, 0 for incomplete/end, -1 for malformed.
static int receive(char *buf){
    int c;unsigned n=0;
    while((c=get())>=0){
        if(c=='$')n=0;
        if(!n && c!='$')continue;
        if(n>=95)return -1;
        buf[n++]=c;
        if(c=='\\n'){
            buf[n]=0;
            if(n<6||buf[n-2]!='\\r'||buf[n-5]!='*')return -1;
            int hi=hex(buf[n-4]),lo=hex(buf[n-3]);
            if(hi<0||lo<0)return -1;
            unsigned i,x=0;
            for(i=1;i<n-5;i++)x^=(unsigned char)buf[i];
            if(x!=(unsigned)(hi*16+lo))return -1;
            buf[n-5]=0;
            return 1;
        }
    }
    return 0;
}
static char *field(char *buf,unsigned index){
    while(*buf && index){if(*buf==',')index--;buf++;}
    return buf;
}
static unsigned number(char *p,unsigned digits){
    unsigned v=0,i;
    for(i=0;i<digits;i++){if(p[i]<'0'||p[i]>'9')return 0;v=v*10+p[i]-'0';}
    return v;
}
`;
const modemCode=uartSetup+`
static void send(const char *s){while(*s){put(*s);s++;}put('\\r');}
static unsigned response(char *b,unsigned limit){
    unsigned n=0,i;int c;
    for(i=0;i<limit;i++){
        c=get();
        if(c<0){if(n)break;continue;}
        if(n<95)b[n++]=c;
    }
    b[n]=0;return n;
}
static int has(char *b,const char *needle){
    unsigned i,j;
    for(i=0;b[i];i++){
        for(j=0;needle[j]&&b[i+j]&&b[i+j]==needle[j];j++){}
        if(!needle[j])return 1;
    }
    return 0;
}
static int command(const char *s,char *b){
    send(s);
    return response(b,100);
}
`;
const modemFixture={registration:[2,1],dropAttention:0};
export const communications=[
{id:'gnss-checksum',module:13,title:'Validate NMEA checksums from UART',outcome:'Frame received sentences and XOR body bytes before interpreting fields.',explanation:'UART0 delivers valid and deliberately invalid synthetic NMEA messages. The firmware locates the delimiter and checks the checksum. No real GNSS module or personal location is involved.',fixture:{uart:valid+invalid+invalid},budget:16000,source:nmeaParser+`int main(void){
    uart_init();char b[96];int r;unsigned good=0,bad=0;
    while((r=receive(b))!=0){if(r==1)good++;else bad++;}
    return good;
}`,challenge:{from:'return good;',to:'return bad;',task:'Count rejected frames instead; there are two damaged checksums.',expect:{result:2}},expect:{result:1}},
{id:'gnss-frame-boundary',module:13,title:'Handle fragmented serial messages',outcome:'Reject an incomplete record and avoid treating a partial fix as valid.',explanation:'A finite UART byte stream contains a complete frame followed by a truncated frame. receive stops without accepting the tail; a real nonblocking parser would retain its state across chunks.',fixture:{uart:valid+nextFix.slice(0,18)},budget:16000,source:nmeaParser+`int main(void){
    uart_init();char b[96];unsigned complete=0;
    int r;
    while((r=receive(b))!=0)if(r==1)complete++;
    return complete;
}`,challenge:{from:'return complete;',to:'return complete==2;',task:'Check whether two complete fixes were available; the incomplete tail must not count.',expect:{result:0}},expect:{result:1}},
{id:'gnss-stream',module:13,title:'Preserve parser state across receive gaps',outcome:'Keep checksum and frame state while UART has no bytes ready.',explanation:'The fixture delivers three chunks at modeled instruction counts, not physical serial timing. The parser polls without discarding state and handles a complete checksum-valid frame.',fixture:{uartChunks:[{after:0,data:valid.slice(0,16)},{after:3000,data:valid.slice(16,35)},{after:6000,data:valid.slice(35)}]},budget:60000,source:nmeaParser+`int main(void){
    uart_init();unsigned state=0,x=0,seen=0,n=0,i;int c,h;
    for(i=0;i<1600;i++){
        c=get();
        if(c<0)continue;
        if(c=='$'){state=1;x=0;continue;}
        if(state==1){if(c=='*')state=2;else x^=c;}
        else if(state==2){h=hex(c);if(h<0)state=0;else{seen=h*16;state=3;}}
        else if(state==3){h=hex(c);if(h<0)state=0;else{seen+=h;state=4;}}
        else if(state==4){state=c=='\\r'?5:0;}
        else if(state==5){if(c=='\\n'&&seen==x){n++;break;}state=0;}
    }
    return n;
}`,challenge:{from:'if(c<0)continue;',to:'if(c<0)break;',task:'Stop polling on the first empty receive; the partial frame must not pass.',expect:{result:0}},expect:{result:1}},
{id:'gnss-fix',module:13,title:'Distinguish a valid fix from no fix',outcome:'Read the RMC status field only after checksum validation.',explanation:'A checksum-valid message can still contain status V (void fix). The synthetic fixtures exercise the validity check, not a real receiver.',fixture:{uart:valid+valid+missing},budget:18000,source:nmeaParser+`int main(void){
    uart_init();char b[96];unsigned fixes=0;int r;
    while((r=receive(b))!=0){if(r==1 && *field(b,2)=='A')fixes++;}
    return fixes;
}`,challenge:{from:"*field(b,2)=='A'",to:"*field(b,2)=='V'",task:'Count void fixes instead; confirm one V record.',expect:{result:1}},expect:{result:2}},
{id:'gnss-utc',module:13,title:'Extract UTC without floating point',outcome:'Parse HHMMSS from a checksum-valid message into elapsed seconds.',explanation:'RMC UTC is a field of ASCII digits. The fixture represents UTC 12:00:00; time zone conversion is not needed.',fixture:{uart:valid},budget:12000,source:nmeaParser+`int main(void){
    uart_init();char b[96];
    if(receive(b)!=1||*field(b,2)!='A')return 0;
    char *t=field(b,1);
    return number(t,2)*3600 + number(t+2,2)*60 + number(t+4,2);
}`,challenge:{from:'number(t,2)*3600 + number(t+2,2)*60 + number(t+4,2)',to:'number(t,2)*60 + number(t+2,2)',task:'Return minutes since midnight rather than seconds; observe 720.',expect:{result:720}},expect:{result:43200}},
{id:'gnss-position',module:13,title:'Convert synthetic NMEA position to fixed point',outcome:'Convert ddmm.mmm latitude into thousandths of a degree.',explanation:'The example coordinates are synthetic. Degrees plus minutes/60 are converted using integer millidegrees; precision and hemisphere handling matter in full receivers.',fixture:{uart:valid},budget:12000,source:nmeaParser+`int main(void){
    uart_init();char b[96];
    if(receive(b)!=1||*field(b,2)!='A')return 0;
    char *lat=field(b,3);
    unsigned degrees=number(lat,2);
    unsigned milli_minutes=number(lat+2,2)*1000+number(lat+5,3);
    return degrees*1000+milli_minutes/60;
}`,challenge:{from:'return degrees*1000+milli_minutes/60;',to:'return milli_minutes;',task:'Inspect the raw minute component; observe 7038 thousandths of a minute.',expect:{result:7038}},expect:{result:48117}},
{id:'modem-attention',module:14,title:'Exchange an AT command with a virtual modem',outcome:'Send a command terminator and wait for a bounded response.',explanation:'A deterministic modem fixture responds to actual UART bytes. It is not a specific cellular module or live network.',fixture:{modem:modemFixture},budget:12000,source:modemCode+`int main(void){
    uart_init();char b[96];
    command("AT",b);
    return has(b,"OK");
}`,challenge:{from:'command("AT",b)',to:'command("AT+UNKNOWN",b)',task:'Send an unsupported command; the modem returns ERROR, not OK.',expect:{result:0,modemCommands:1}},expect:{result:1,modemCommands:1}},
{id:'modem-retry',module:14,title:'Poll registration with bounded retries',outcome:'Distinguish searching from registered and bound attempts.',explanation:'The scripted registration fixture replies to actual AT+CREG? commands with searching then registered. The model has no cellular radio, SIM or network.',fixture:{modem:{registration:[2,1]}},budget:20000,source:modemCode+`int main(void){
    uart_init();char b[96];unsigned i;
    for(i=0;i<3;i++){
        command("AT+CREG?",b);
        if(has(b,"0,1"))return i+1;
    }
    return 0;
}`,challenge:{from:'i<3',to:'i<1',task:'Allow only one attempt; registration remains unavailable.',expect:{result:0,modemCommands:1}},expect:{result:2,registered:true}},
{id:'modem-timeout',module:14,title:'Recover after a missing modem response',outcome:'Distinguish no received bytes from an explicit error.',explanation:'The virtual modem drops the first AT response. Poll bounds are modeled software budgets, not milliseconds; a physical implementation requires timeout and backoff design.',fixture:{modem:{registration:[1],dropAttention:1}},budget:30000,source:modemCode+`int main(void){
    uart_init();char b[96];unsigned i;
    for(i=0;i<2;i++){
        if(command("AT",b)&&has(b,"OK"))return i+1;
    }
    return 0;
}`,challenge:{from:'i<2',to:'i<1',task:'Disable the retry; timeout returns zero.',expect:{result:0,modemCommands:1}},expect:{result:2,modemCommands:2}},
{id:'telemetry-auth',module:14,title:'Authenticate a synthetic telemetry session',outcome:'Gate practice telemetry on an explicit authentication state.',explanation:'AT+AUTH and AT+SEND are lab-only practice commands, not a vendor modem API or real secure transport. The token LAB is public fixture data, not a credential. Real telemetry needs authenticated encrypted transport and consent.',fixture:{modem:{registration:[1]}},budget:30000,source:modemCode+`int main(void){
    uart_init();char b[96];
    command("AT+CREG?",b);
    command("AT+AUTH=LAB",b);
    command("AT+SEND=42",b);
    return has(b,"+ACK:42");
}`,challenge:{from:'AT+AUTH=LAB',to:'AT+AUTH=BAD',task:'Use an invalid practice token; verify telemetry is rejected.',expect:{result:0,telemetryCount:0}},expect:{result:1,telemetryCount:1}},
{id:'telemetry-interruption',module:14,title:'Retain unsent telemetry during an outage',outcome:'Keep a buffered record when the virtual network rejects it.',explanation:'This fixture changes registration from registered to unavailable at submission. The firmware must retain its pending record; no actual cellular service or encrypted transport is accessed.',fixture:{modem:{registration:[1],dropSend:1}},budget:30000,source:modemCode+`int main(void){
    uart_init();char b[96];unsigned pending=42;
    command("AT+CREG?",b);command("AT+AUTH=LAB",b);
    command("AT+SEND=42",b);
    if(has(b,"+ACK:42"))pending=0;
    return pending;
}`,challenge:{from:'return pending;',to:'return pending!=0;',task:'Return a Boolean pending flag; the unsent record remains queued.',expect:{result:1,telemetryCount:0}},expect:{result:42,telemetryCount:0}},
 {id:'scope-buffer',module:15,title:'Scope project: sample, transfer and measure a buffer',outcome:'Acquire four modeled ADC readings, copy the SRAM buffer with DMA and report its span.',
explanation:'The four readings are synthetic channel values, not a time-series from a physical scope. DMA performs actual word transfers; no ADC FIFO pacing, physical sample rate or trigger timing is claimed.',fixture:{adc:[1000,2000,3000,1500,876]},budget:12000,source:adcSetup+dmaSetup+`unsigned samples[4],capture[4];
int main(void){
    unsigned i,hi=0,lo=4095;
    for(i=0;i<4;i++)samples[i]=sample(i);
    copy(samples,capture,4);
    for(i=0;i<4;i++){
        unsigned x=capture[i];
        if(x>hi)hi=x;
        if(x<lo)lo=x;
    }
    return hi-lo;
}`,challenge:{from:'return hi-lo;',to:'return hi;',task:'Return maximum amplitude instead of peak-to-peak; observe 3000.',expect:{result:3000,dmaCount:4}},expect:{result:2000,dmaCount:4}},
{id:'synth-pwm',module:15,title:'Synth project: drive PWM from an amplitude table',outcome:'Map quantized sample values to successive PWM compare writes.',
explanation:'The PWM register writes and final modeled duty are actual observations. This exercise does not model a DAC, paced audio sampling, speaker, filter, power or acoustic output.',budget:12000,source:pwmSetup+`unsigned wave[]={8,12,15,12,8,4,0,4};
int main(void){
    unsigned i;
    pwm(15,8);
    for(i=0;i<8;i++)REG(PWM+12)=wave[i]<<16;
    return REG(PWM+12)>>16;
}`,challenge:{from:'8,12,15,12,8,4,0,4',to:'8,12,15,12,8,4,0,12',task:'Change the last amplitude to 12 and observe a final 75% programmed duty.',expect:{result:12,pwmDuty:750}},expect:{result:4,pwmDuty:250}},
{id:'station-sensor',module:15,title:'Environmental station: sample and report',outcome:'Integrate ADC sampling, a raw-count threshold, and an actual UART report.',explanation:'A synthetic ADC count is compared with a raw-count threshold, then actual UART writes transmit a threshold category. Physical sensor accuracy remains untested.',fixture:{adc:[2500,3000,1024,0,876]},adcInput:true,budget:12000,source:uartSetup+adcSetup+`int main(void){
    uart_init();unsigned raw=sample(0);
    if(raw>=2000)put('H');else put('L');
    return raw;
}`,challenge:{from:'raw>=2000',to:'raw>=3000',task:'Raise the reporting threshold; model UART transmits L.',expect:{result:2500,uartTx:'L'}},expect:{result:2500,uartTx:'H'}},
{id:'station-storage',module:15,title:'Environmental logger with storage readback',outcome:'Save a bounded sensor sample and retrieve it over a second SPI transaction.',explanation:'The ADC uses synthetic input; SPI0 performs real modeled writes to a volatile memory fixture. This is not a physical persistent flash logger.',fixture:{adc:[2080,3000,1024,0,876]},budget:12000,source:spiSetup+adcSetup+`int main(void){
    unsigned raw=sample(0),quantized=raw/16;
    spi_init();select_device();xfer(2);xfer(9);xfer(quantized);deselect_device();
    select_device();xfer(3);xfer(9);unsigned readback=xfer(0);deselect_device();
    return readback;
}`,challenge:{from:'raw/16',to:'raw/32',task:'Use a coarser quantization; read back 65 from the virtual storage.',expect:{result:65,spiTransactions:2}},expect:{result:130,spiTransactions:2}},
{id:'station-location',module:15,title:'Integrated environmental station: sample, log and submit',outcome:'Acquire ADC0, validate a synthetic fix, read back a bounded stored record and retain it until an exact practice acknowledgment.',explanation:'One compiled application combines an ADC sample, checksum-valid synthetic RMC time, eight actual SPI byte transactions to volatile SRAM and bounded local UART registration/submission attempts. The same-board physical candidate uses a potentiometer and 23K256 SRAM; the navigation and modem exchange are board-side replay. Nothing is sent to a network and no real location or credentials are used.',fixture:{adc:[2080,3000,1024,0,876],uart:valid,modem:{registration:[2,1],dropSend:1}},adcInput:true,budget:100000,machine:{inspectWords:[{name:'station_state',count:6}]},source:uartSetup+stationSpiSetup+nmeaParser.slice(uartSetup.length)+adcSetup+`
/* One pending record; SRAM is volatile. Return 1 only after matching ACK.
 * Record = quantized ADC byte * 100000 + UTC seconds (no coordinates).
 * UTC 99999 means no valid synthetic fix. Status: 1 bad fix, 2 storage
 * mismatch, 3 attempts exhausted, 4 acknowledged. 0 = not completed. */
enum { RAW, UTC, READBACK, PENDING, SENDS, STATUS };
volatile unsigned station_state[6];
static void send(const char *s){while(*s){put(*s);s++;}put('\\r');}
static int equal_reply(const char *a,const char *b){
    while(*a&&*a==*b){a++;b++;}
    return *a==*b;
}
static void reply(char *b){
    unsigned i,n=0;int c;
    for(i=0;i<120;i++){
        c=get();if(c<0){if(n)break;continue;}
        if(n==95){b[0]=0;return;}
        b[n++]=c;
    }
    b[n]=0;
}
static unsigned decimal(char *out,unsigned v){
    char rev[8];unsigned n=0,i;
    do{rev[n++]='0'+v%10;v/=10;}while(v&&n<8);
    for(i=0;i<n;i++)out[i]=rev[n-1-i];
    out[n]=0;return n;
}
static void submit(unsigned v){
    char digits[9];decimal(digits,v);
    const char *p="AT+SEND=";while(*p)put(*p++);
    p=digits;while(*p)put(*p++);put('\\r');
}
static int acknowledged(const char *b,unsigned v){
    char digits[9],ack[20];unsigned n=decimal(digits,v),i;
    ack[0]='+';ack[1]='A';ack[2]='C';ack[3]='K';ack[4]=':';
    for(i=0;i<n;i++)ack[5+i]=digits[i];
    ack[5+n]='\\r';ack[6+n]='\\n';ack[7+n]='O';ack[8+n]='K';
    ack[9+n]='\\r';ack[10+n]='\\n';ack[11+n]=0;
    return equal_reply(b,ack);
}
static unsigned fix_seconds(char *b){
    unsigned i,h,m,s;char *t;
    if(receive(b)!=1)return 99999;
    if(b[0]!='$'||b[1]!='G'||b[2]!='P'||b[3]!='R'||b[4]!='M'||b[5]!='C'||b[6]!=',')return 99999;
    t=field(b,2);if(t[0]!='A'||t[1]!=',')return 99999;
    t=field(b,1);
    for(i=0;i<6;i++)if(t[i]<'0'||t[i]>'9')return 99999;
    if(t[6]!=',')return 99999;
    h=number(t,2);m=number(t+2,2);s=number(t+4,2);
    if(h>=24||m>=60||s>=60)return 99999;
    return h*3600+m*60+s;
}
static void store_byte(unsigned addr,unsigned byte){
    select_device();xfer(2);xfer(addr);xfer(byte);deselect_device();
}
static unsigned load_byte(unsigned addr){
    select_device();xfer(3);xfer(addr);unsigned b=xfer(0);deselect_device();
    return b;
}
int main(void){
    char b[96];unsigned i,attempt,readback=0,record;
    for(i=0;i<6;i++)station_state[i]=0;
    station_state[RAW]=sample(0);
    station_state[PENDING]=1;
    uart_init();station_state[UTC]=fix_seconds(b);
    if(station_state[UTC]==99999){station_state[STATUS]=1;return 0;}
    record=(station_state[RAW]/16)*100000+station_state[UTC];
    spi_init();
    for(i=0;i<4;i++)store_byte(i,(record>>(8*i))&255);
    for(i=0;i<4;i++)readback|=load_byte(i)<<(8*i);
    station_state[READBACK]=readback;
    if(readback!=record){station_state[STATUS]=2;return 0;}
    for(attempt=0;attempt<3;attempt++){
        send("AT+CREG?");reply(b);
        if(!equal_reply(b,"+CREG: 0,1\\r\\nOK\\r\\n")&&!equal_reply(b,"+CREG: 0,5\\r\\nOK\\r\\n"))continue;
        send("AT+AUTH=LAB");reply(b);if(!equal_reply(b,"OK\\r\\n"))continue;
        station_state[SENDS]++;
        submit(readback);reply(b);
        if(acknowledged(b,readback)){
            station_state[PENDING]=0;station_state[STATUS]=4;return 1;
        }
    }
    station_state[STATUS]=3;return 0;
}`,challenge:{from:'attempt<3',to:'attempt<2',task:'Allow only two registration/submission attempts; observe the same stored record, one failed SEND and a retained pending flag.',expect:{result:0,adc:2080,spiTransactions:8,telemetryCount:0,stationReadback:13043200,stationPending:1,stationSends:1,stationStatus:3}},expect:{result:1,adc:2080,spiTransactions:8,telemetryCount:1,stationReadback:13043200,stationPending:0,stationSends:2,stationStatus:4}},
{id:'ml-features',module:16,title:'Extract bounded integer features',outcome:'Compute mean absolute amplitude from synthetic samples.',explanation:'The feature window is synthetic, and the real C program computes a bounded integer feature. No trained external model or medical/safety prediction is claimed.',source:`int samples[]={-4,2,-6,8};
int main(void){
    unsigned i,total=0;
    for(i=0;i<4;i++){
        int x=samples[i];
        total+=x<0?-x:x;
    }
    return total/4;
}`,challenge:{from:'-4,2,-6,8',to:'-4,2,-6,12',task:'Raise the last amplitude to 12; mean absolute amplitude becomes 6.',expect:{result:6}},expect:{result:5}},
{id:'ml-quantized',module:16,title:'Implement a quantized dot product',outcome:'Multiply small integer inputs by signed weights and add bias.',explanation:'A tiny illustrative classifier kernel uses bounded integer products and an explicit accumulator. It is not a trained model or a claim of ML accuracy.',source:`int x[]={3,5,2},w[]={2,-1,4};
int main(void){
    int i,acc=1;
    for(i=0;i<3;i++)acc+=x[i]*w[i];
    return acc;
}`,challenge:{from:'2,-1,4',to:'2,-1,2',task:'Reduce the third weight to 2; observe accumulator 6.',expect:{result:6}},expect:{result:10}},
{id:'ml-classifier',module:16,title:'Threshold a sensor inference score',outcome:'Separate feature/score computation from the final classification decision.',explanation:'The deterministic fixture and handwritten weights demonstrate the decision pipeline. The class has no real-world meaning or verified model performance.',source:`int x[]={3,5,2},w[]={2,-1,4};
int main(void){
    int i,acc=1;
    for(i=0;i<3;i++)acc+=x[i]*w[i];
    return acc>=8;
}`,challenge:{from:'acc>=8',to:'acc>=12',task:'Raise the threshold; the same score now selects class 0.',expect:{result:0}},expect:{result:1}},
];
