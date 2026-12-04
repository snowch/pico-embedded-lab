// Derive physical *test queue*, never physical evidence, from independently
// archived browser + native software artifacts and exact lesson metadata.
// Run on the matching source revision, in a new evidence directory.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {lessons} from '../site/course/lessons.mjs';
import {armLessons} from '../site/arm/lessons.mjs';
import {armHardware,assemblyHardware} from '../site/course/hardware.mjs';
import {rvCases} from '../tests/assembly-physical-cases.mjs';

export const groups=[
  ['01-smoke-onboard','Standalone RV32 and onboard LED/PWM/PIO/timer; no external connections'],
  ['02-rv32-core','RV32 boot/ELF/integer/clock/ECALL/storage-algorithm/DMA/runtime/inference; no external connections'],
  ['03-arm','Separate ARM Secure candidates; no external connections'],
  ['04-concurrency','Machine timer and multicore; no external connections'],
  ['05-replay','Local CPU replay only; no attached GNSS/modem/network'],
  ['06-button','GPIO3 button/resistors; one isolated fixture'],
  ['07-leds','Optional current-limited indicator LEDs (three/four); serial latch first'],
  ['08-analog','Potentiometers and internal temperature sensor; wire only required channels'],
  ['09-uart','UART0 GP0–GP1 resistor loopback; add station pot only when required'],
  ['10-tmp102','TMP102 0x48; designated absence at 0x49'],
  ['11-oled','Exact Adafruit #326 STEMMA QT SSD1306 only'],
  ['12-spi-sram','23K256 SPI SRAM; add pot only for station storage/location'],
  ['13-fram','Dedicated Adafruit #1895 Rev B FRAM; read-only retention check separately'],
  ['14-pio-loopback','GP15 → 1 kΩ → GP3; passive receiver; no external signal'],
  ['15-scope','Same-board low-voltage PWM divider to ADC0; no external signal']
].map(([id,title])=>({id,title}));
const explicit={
  '01-smoke-onboard':['baseline:baseline','baseline:led','baseline:timer','led-c','pad-isolation','timer-c','pwm-dimmer','pwm-period','servo-counts','pio-wave','pio-fifo','synth-pwm'],
  '06-button':['button-c','pio-input','baseline:input'],
  '07-leds':['counter','traffic-state'],
  '09-uart':['uart-terminal','station-sensor'],
  '10-tmp102':['i2c-sensor','i2c-nack'],
  '11-oled':['i2c-display'],
  '12-spi-sram':['spi-read','spi-log','station-storage','station-location'],
  '13-fram':['fram-log'],
  '14-pio-loopback':['pio-capture'],
  '15-scope':['scope-poll','scope-dma']
};
const groupFor=(id,architecture,h)=>{
  for(const [group,ids] of Object.entries(explicit))if(ids.includes(id))return group;
  if(architecture==='ARM')return '03-arm';
  if(h.profile==='concurrency')return '04-concurrency';
  if(h.profile==='replay')return '05-replay';
  if(h.profile==='analog')return '08-analog';
  if(h.profile==='shared'&&!h.wiring.length)return '02-rv32-core';
  throw Error('No explicit safe fixture group for '+id);
};
const sha=s=>createHash('sha256').update(s).digest('hex');
export const currentProfiles=()=>[
  ...lessons.map(l=>({id:l.id,title:l.title,architecture:'RV32',kind:'canonical',route:'course/?lab='+l.id,lesson:l,hardware:l.hardware})),
  ...armLessons.map(l=>({id:l.id,title:l.title,architecture:'ARM',kind:'canonical',route:'arm/?lab='+l.id,lesson:l,hardware:armHardware(l)})),
  ...rvCases.map(l=>({id:'baseline:'+l.id,title:({baseline:'SIO-only LED',led:'GPIO mux and pad',input:'GPIO3 button',timer:'Timer polling'})[l.id],architecture:'RV32',kind:'standalone',route:'assembly/?profile='+l.id,lesson:{...l,challenge:{from:l.from,to:l.to}},hardware:assemblyHardware(l.id)}))
];
export async function makeQueue(dir){
  const read=async name=>JSON.parse(await readFile(join(dir,name),'utf8'));
  const p=await read('provenance.json'),matrix=await read('offline-starter-challenge-matrix.json');
  const nativeC=await read('candidate-results.json'),nativeAsm=await read('assembly-candidate-results.json');
  if(!matrix.originDenied||matrix.physicalBoardTested!==false||matrix.commit!==p.commit||nativeC.physical!==false||nativeAsm.physical!==false)throw Error('Unexpected evidence scope');
  const pair=new Map(matrix.records.map(r=>[r.id,r]));
  const all=currentProfiles();
  if(pair.size!==matrix.records.length||pair.size!==all.length)throw Error('Evidence/inventory mismatch');
  const records=all.map(({id,title,architecture,kind,route,lesson:l,hardware:h})=>{
    const evidence=pair.get(id);
    if(!evidence||evidence.architecture!==architecture||evidence.physicalBoardTested!==false||h.profile==='none')throw Error('Missing candidate '+id);
    const target=l.challenge.target??'source',from=l.challenge.from,to=l.challenge.to;
    if(!l[target]||l[target].split(from).length!==2||from===to)throw Error('Invalid authored edit '+id);
    const starterHashes=Object.fromEntries(['source','assembly','pio'].filter(k=>l[k]).map(k=>[k,sha(l[k])]));
    const editedSourceSha256=sha(l[target].replace(from,to));
    const variants=['starter','edited'].map(variant=>{
      const browserUf2=variant==='starter'?evidence.uf2:evidence.uf2Edit;
      let native;
      if(kind==='canonical'&&architecture==='RV32'){
        native=nativeC.records.find(r=>r.name===id+'-'+(variant==='starter'?'starter':'challenge'));
        if(!native||native.physical!==false||native.uf2!==browserUf2)throw Error('Native RV32 candidate mismatch '+id);
        return {variant,browserUf2,nativeCheckedElf:native.elf,sameElfPicotoolExact:true,physicalObservation:null};
      }
      const candidateId=id.replace(/^baseline:/,'')+'-'+(variant==='starter'?'starter':'edit');
      native=nativeAsm.records.find(r=>r.id===candidateId);
      if(!native||native.physical!==false||native.browserUf2!==browserUf2||!native.picotoolExact)throw Error('Native assembly candidate mismatch '+id);
      return {variant,browserUf2,nativeCheckedElf:native.browserElf,sameElfPicotoolExact:true,physicalObservation:null};
    });
    if(variants[0].browserUf2===variants[1].browserUf2)throw Error('Unchanged candidate '+id);
    const extra=id==='fram-log'?nativeC.records.find(r=>r.name==='fram-log-read-only'):null;
    if(id==='fram-log'&&!extra)throw Error('Missing read-only FRAM candidate');
    return {id,title,architecture,kind,module:l.module??null,route,group:groupFor(id,architecture,h),
      profile:h.profile,board:h.board,parts:h.parts,wiring:h.wiring,setup:h.setup,expectedPhysical:h.expected,physicalNote:h.note,
      starterHashes,editTarget:target,editFrom:from,editTo:to,editedSourceSha256,softwareObservations:{starter:evidence.starter,edited:evidence.challenge},
      variants,...(extra?{additionalCandidate:{variant:'read-only retention',editFrom:'mode=1',editTo:'mode=0',nativeUf2:extra.uf2,nativeCheckedElf:extra.elf,physicalObservation:null}}:{}),
      physicalBoardTested:false,status:'NOT TESTED'};
  });
  return {commit:p.commit,workflowRun:p.workflowRun,browserArtifact:p.browserArtifact,nativeArtifact:p.nativeArtifact,
    status:'Test queue only — no connected-board observations',physicalBoardTested:false,
    groups:groups.map(g=>({...g,profiles:records.filter(r=>r.group===g.id).map(r=>r.id)})),records};
}
if(process.argv[1]?.endsWith('build-physical-queue.mjs')){
  const dir=resolve(process.argv[2]);
  const queue=await makeQueue(dir);
  await writeFile(join(dir,'physical-queue.json'),JSON.stringify(queue,null,2)+'\n',{flag:'wx'});
  console.log('Created '+queue.records.length+' NOT TESTED queue entries');
}
