// Board-side synthetic serial endpoint for physical offline *algorithm* exercises.
// This intentionally bypasses UART hardware. The learner's parser/state machine is
// shared; transport support changes with the target.
export function replayHelper(fixture={}){
  const initial=Array.from(fixture.uart??'',c=>c.charCodeAt(0));
  const chunks=fixture.uartChunks??[];
  const chunkBytes=chunks.map(x=>Array.from(x.data,c=>c.charCodeAt(0)));
  const schedules=chunks.map((_,i)=>i*100);
  const registration=fixture.modem?.registration??[0];
  const arrays=chunkBytes.map((b,i)=>'static const unsigned char chunk'+i+'[]={'+(b.length?b.join(','):'0')+'};').join('\n');
  return `/* Offline physical CPU replay. No external UART, radio or network. */
static const unsigned char initial[]={${initial.length?initial.join(','):'0'}};
${arrays}
static const unsigned char registration[]={${registration.join(',')}};
static unsigned char rx[1024];
static char command_buf[96];
static unsigned head,tail,idx,polls,chunk,cmdlen,regidx,attention,sends,registered,authorized;
static void push(unsigned b){if(tail<sizeof(rx))rx[tail++]=b;}
static void queue(const char *s){while(*s)push(*s++);}
static int same(const char *a,const char *b){while(*a&&*a==*b){a++;b++;}return *a==*b;}
static int prefix(const char *a,const char *b){while(*b){if(*a++!=*b++)return 0;}return 1;}
static void uart_init(void){
    unsigned i;head=tail=idx=polls=chunk=cmdlen=regidx=attention=sends=registered=authorized=0;
    for(i=0;i<${initial.length};i++)push(initial[i]);
}
static int get(void){
    polls++;
    ${chunkBytes.map((bytes,i)=>`if(chunk==${i} && polls>=${schedules[i]}){unsigned j;for(j=0;j<${bytes.length};j++)push(chunk${i}[j]);chunk++;}`).join('\n    ')}
    return head<tail?rx[head++]:-1;
}
static void put(unsigned c){
    if(!${fixture.modem?1:0})return;
    if(c==10)return;
    if(c!=13){if(cmdlen<95)command_buf[cmdlen++]=c;return;}
    command_buf[cmdlen]=0;cmdlen=0;
    if(same(command_buf,"AT")){
        attention++;if(attention<=${fixture.modem?.dropAttention??0})return;
        queue("OK\\r\\n");return;
    }
    if(same(command_buf,"AT+CREG?")){
        unsigned code=registration[regidx];
        if(regidx+1<sizeof(registration))regidx++;
        registered=code==1||code==5;
        queue("+CREG: 0,");push('0'+code);queue("\\r\\nOK\\r\\n");return;
    }
    if(same(command_buf,"AT+AUTH=LAB")&&registered){authorized=1;queue("OK\\r\\n");return;}
    if(prefix(command_buf,"AT+AUTH="))authorized=0;
    if(prefix(command_buf,"AT+SEND=")){
        sends++;if(sends<=${fixture.modem?.dropSend??0}){registered=0;authorized=0;}
        const char *p=command_buf+8;unsigned n=0;
        while(p[n]>='0'&&p[n]<='9')n++;
        if(registered&&authorized&&n>=1&&n<=8&&!p[n]){queue("+ACK:");queue(p);queue("\\r\\nOK\\r\\n");return;}
    }
    queue("ERROR\\r\\n");
}
`;
}
