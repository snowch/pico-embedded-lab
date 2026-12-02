// Validated firmware capture contract, shared by SRAM and serial transport.
export function decodeCapture(words){
  const [count,interval,threshold,falling,rawTrigger,min,max,elapsed,mode]=words;
  if(count===0)return null;
  if(!Number.isInteger(count)||count<2||count>64||!Number.isInteger(interval)||interval<100||interval>1000||
    !Number.isInteger(threshold)||threshold<0||threshold>4095||![0,1].includes(falling)||![0,1].includes(mode)||
    !Number.isInteger(elapsed)||elapsed<0||elapsed>1000000)return null;
  const samples=words.slice(9,9+count),times=words.slice(73,73+count);
  if(samples.length!==count||times.length!==count||!samples.every(x=>Number.isInteger(x)&&x>=0&&x<=4095)||
     !times.every((t,i)=>Number.isInteger(t)&&t>=0&&t<=elapsed&&(!i||t>times[i-1])))return null;
  const trigger=rawTrigger===0xffffffff?null:rawTrigger;
  if(trigger!==null&&(!Number.isInteger(trigger)||trigger<1||trigger>=count))return null;
  if(min!==Math.min(...samples)||max!==Math.max(...samples))return null;
  const crossing=samples.findIndex((v,i)=>i>0&&(falling?samples[i-1]>=threshold&&v<threshold:samples[i-1]<threshold&&v>=threshold));
  if((crossing<0?null:crossing)!==trigger)return null;
  return {count,interval,threshold,falling:!!falling,trigger,min,max,elapsed,mode,samples,times};
}
export function parseSerialCapture(text){
  if(typeof text!=='string'||text.length>16384)throw Error('Paste a bounded SCOPE1 serial record.');
  const lines=text.split(/[\r\n]+/).filter(x=>x.startsWith('SCOPE1,')).reverse();
  for(const line of lines){
    const fields=line.split(',').slice(1);
    if(!fields.every(x=>/^\d{1,10}$/.test(x)))continue;
    const values=fields.map(Number),count=values[0];
    if(!Number.isInteger(count)||count<2||count>64||values.length!==9+2*count)continue;
    const words=Array(137).fill(0);words.splice(0,9,...values.slice(0,9));
    for(let i=0;i<count;i++){words[9+i]=values[9+2*i];words[73+i]=values[10+2*i];}
    const capture=decodeCapture(words);if(capture)return capture;
  }
  throw Error('No complete valid SCOPE1 capture. Copy the entire serial record and try again.');
}
