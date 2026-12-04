// Independent deterministic application scenarios for WASM and native GCC.
// Inputs and packed record values are hand-calculated, not inferred from source.
function sentence(body){
  let x=0;for(const c of body)x^=c.charCodeAt(0);
  return '$'+body+'*'+x.toString(16).toUpperCase().padStart(2,'0')+'\r\n';
}
const rmc=(time,status='A')=>sentence('GPRMC,'+time+','+status+',4807.038,N,01131.000,E,0,0,010126');
const base={adc:[2080,3000,1024,0,876],uart:rmc('120000'),modem:{registration:[2,1],dropSend:1}};
const c=(name,patch,expected,telemetry,sourceEdit)=>({name,fixture:{...base,...patch},expected,telemetry,sourceEdit});
export const stationCases=[
 c('zero sample and midnight',{adc:[0,0,0,0,0],uart:rmc('000000')},{result:1,stationRaw:0,stationUtc:0,stationReadback:0,stationPending:0,stationSends:2,stationStatus:4,spiTransactions:8},[0]),
 c('max sample and last UTC second',{adc:[4095,0,0,0,0],uart:rmc('235959')},{result:1,stationRaw:4095,stationUtc:86399,stationReadback:25586399,stationPending:0,stationSends:2,stationStatus:4,spiTransactions:8},[25586399]),
 c('void fix',{uart:rmc('120000','V')},{result:0,stationRaw:2080,stationUtc:99999,stationReadback:0,stationPending:1,stationSends:0,stationStatus:1,spiTransactions:0,modemCommands:0},[]),
 c('bad checksum',{uart:rmc('120000').replace('120000','120001')},{result:0,stationUtc:99999,stationPending:1,stationStatus:1,spiTransactions:0,modemCommands:0},[]),
 c('valid checksum but impossible UTC',{uart:rmc('246000')},{result:0,stationUtc:99999,stationPending:1,stationStatus:1,spiTransactions:0,modemCommands:0},[]),
 c('truncated frame',{uart:rmc('120000').slice(0,-2)},{result:0,stationUtc:99999,stationPending:1,stationStatus:1,spiTransactions:0,modemCommands:0},[]),
 c('never registered',{modem:{registration:[2]}},{result:0,stationReadback:13043200,stationPending:1,stationSends:0,stationStatus:3,spiTransactions:8,modemCommands:3},[]),
 c('all sends rejected',{modem:{registration:[1],dropSend:3}},{result:0,stationReadback:13043200,stationPending:1,stationSends:3,stationStatus:3,spiTransactions:8,modemCommands:9},[]),
 c('wrong read address',{}, {result:0,stationReadback:0,stationPending:1,stationSends:0,stationStatus:2,spiTransactions:8,modemCommands:0},[],['load_byte(i)<<(8*i)','load_byte(i+4)<<(8*i)']),
 c('mismatching ACK comparison',{}, {result:0,stationReadback:13043200,stationPending:1,stationSends:2,stationStatus:3,spiTransactions:8,modemCommands:7},[13043200],['acknowledged(b,readback)','acknowledged(b,readback+1)'])
];
