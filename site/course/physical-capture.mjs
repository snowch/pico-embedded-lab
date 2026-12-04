// Report actual firmware SRAM, not intended source bits or modeled timing.
export const digitalCaptureReport=`
extern int stdio_put_string(const char *,int,int,int);
static void physical_report(void){
    char line[92]="PIOCAP1";unsigned count=capture_meta[0],n=7,i,k,v;
    const unsigned fields[]={capture_meta[3],count,capture_meta[1],capture_meta[2]};
    if(count>32){stdio_put_string("PIOCAP1 invalid capture count",-1,1,1);return;}
    for(i=0;i<count;i++)if(capture_bits[i]>1){stdio_put_string("PIOCAP1 invalid captured word",-1,1,1);return;}
    for(i=0;i<4;i++){
        char rev[10];v=fields[i];k=0;
        do{rev[k++]='0'+v%10;v/=10;}while(v);
        line[n++]=',';while(k)line[n++]=rev[--k];
    }
    line[n++]=',';
    for(i=0;i<count;i++)line[n++]='0'+capture_bits[i];
    line[n]=0;stdio_put_string(line,n,1,1);
}
`;
