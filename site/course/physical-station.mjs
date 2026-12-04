// Actual generated firmware reports the learner's six SRAM state words.
// Replay responses are local CPU data; no UART modem or network is connected.
export const stationReport=`
extern int stdio_put_string(const char *,int,int,int);
static void physical_report(void){
    char line[90]="STATION1";unsigned i,n=8;
    for(i=0;i<6;i++){
        char rev[10];unsigned v=station_state[i],k=0;
        do{rev[k++]='0'+v%10;v/=10;}while(v);
        line[n++]=',';
        while(k)line[n++]=rev[--k];
    }
    line[n]=0;stdio_put_string(line,n,1,1);
}
`;
