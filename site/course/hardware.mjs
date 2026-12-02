// Non-wireless Pico 2 pinout: https://datasheets.raspberrypi.com/pico/Pico-2-Pinout.pdf
// Only explicitly selected physical-candidate profiles are enabled. Nothing here
// represents measured hardware evidence. Synthetic model inputs require a
// separately engineered physical fixture/replay profile.
const cpu=new Set(['c-return','abi-mixed','memory-layout','compare-loop','compare-memory','debounce-fixture','ring-buffer','logger-checksum','cooperative-ticks','deadline-budget','runtime-state','fixed-point-filter','mixed-kernel','audio-table','ml-features','ml-quantized','ml-classifier','dma-copy','dma-fill','dma-capture']);
const gpio=new Set(['led-c','pad-isolation','button-c','counter','traffic-state','pwm-dimmer','pwm-period','servo-counts','synth-pwm','pio-wave','pio-fifo','pio-input','timer-c']);
const analog={ 'adc-one-shot':2,'adc-scale':1,'photo-threshold':1,'temperature-fixed':0,'scope-buffer':3 };
const replay=new Set(['uart-parser','gnss-checksum','gnss-frame-boundary','gnss-fix','gnss-utc','gnss-position','gnss-stream','modem-attention','modem-retry','modem-timeout','telemetry-auth','telemetry-interruption','station-location']);
const common={board:'Raspberry Pi Pico 2 (non-wireless, RP2350). Pico 2 W is not qualified.',virtual:'No physical hardware required. All controls and fixtures are local.',evidence:'Not tested on connected physical hardware.'};
const baseParts=['1 × Raspberry Pi Pico 2 (non-wireless)','1 × compatible USB data cable','1 × host with mass-storage and USB serial terminal support'];
const ledNote='GPIO25 is the non-wireless Pico 2 onboard LED; no external LED or breadboard is required.';
const button={parts:['1 × normally-open momentary push button','1 × 1 kΩ resistor','1 × 10 kΩ resistor','1 × breadboard, jumper wires and suitable installed headers'],wiring:[['3V3(OUT)','36','Button contact 1'],['Button contact 2','—','1 kΩ resistor → GPIO3, physical pin 5'],['GPIO3','5','10 kΩ resistor → GND, physical pin 3'],['GND','3','10 kΩ resistor return']]};
export function hardwareFor(l){
  const id=l.id;
  let profile=Object.hasOwn(analog,id)?'analog':cpu.has(id)||gpio.has(id)?'shared':replay.has(id)?'replay':'none';
  const parts=[...baseParts],wiring=[];let wiringKind="";
  let setup=profile==='shared'?'With USB unplugged, prepare the board. Use BOOTSEL and a supported offline host to copy the candidate UF2. Open USB serial for the actual result.':'A matching physical-target build and verified circuit/replay are not yet available. Do not wire an external device based on the virtual fixture.';
  let additional=cpu.has(id)||gpio.has(id)||replay.has(id)?'No additional components required.':'Physical extra components and circuit/replay have not been qualified for this lab.';
  let note=cpu.has(id)?'Results are reported by the SDK-backed USB serial wrapper; no extra component is needed.':gpio.has(id)?ledNote:replay.has(id)?'A board-side synthetic serial replay or modem fixture replaces UART input/output; the same parser/state machine runs on the physical CPU. Chunk gaps use bounded poll counts. No real UART, receiver, network, credentials or encryption is tested.':'Use the synthetic virtual device and observe the executed firmware state.';
  if(id==='button-c'||id==='pio-input'){wiringKind='button';parts.push(...button.parts);wiring.push(...button.wiring);additional='Additional components required for the physical GPIO3 button.';setup='With USB disconnected, connect the normally-open switch and resistors as listed. Inspect connections; use only the Pico 2 regulated 3.3 V output, never VBUS/5 V on GPIO. Connect USB for BOOTSEL. Hold the button while resetting after copying the candidate UF2; the program samples once. Read actual USB serial result and LED.';note='GPIO3 high when pressed, low with external pull-down; virtual high/low maps to this signal. '+ledNote;}
  if(id==='counter'||id==='traffic-state'){
    wiringKind='led';const n=id==='counter'?4:3;const pins=[1,2,4,5];
    additional='No additional components required to read the latch in USB serial. Optional visual output components:';
    parts.push('Optional: '+n+' × ordinary low-current indicator LEDs (for traffic: red, amber, green), '+n+' × 330 Ω resistors, breadboard, suitable headers and jumpers');
    for(let i=0;i<n;i++)wiring.push(['GPIO'+i,String(pins[i]),'330 Ω → LED '+(i+1)+' anode; cathode → GND pin 3']);
    setup='If using LEDs, disconnect USB first. Connect each GPIO through its own 330 Ω series resistor to the LED anode; connect cathodes to GND; inspect polarity. Otherwise leave GPIO pins unconnected. Transfer the candidate UF2 via BOOTSEL and read the latch result in USB serial.';
    note='The output latch changes on GPIO0–'+(n-1)+'. These are GPIO header pins, not the onboard LED. Physical outputs remain untested.';
  }
  if(['pwm-dimmer','pwm-period','servo-counts','synth-pwm'].includes(id))note=ledNote+' The physical candidate configures PWM on the LED. Do not connect a servo or speaker; actual frequency, intensity and audio output are unverified.';
  if(id==='pio-wave'||id==='pio-fifo')note=ledNote+' The SDK pioasm output is linked; waveform timing remains unverified.';
  if(profile==='analog'){
    wiringKind='analog';const n=analog[id];
    additional=n?'Additional components required for physical adjustable voltage inputs.':'No additional components required; this uses the internal sensor.';
    if(n){
      parts.push(n+' × 10 kΩ linear potentiometer',n+' × 1 kΩ resistor','1 × breadboard, jumper wires and suitable installed headers');
      const pins=[31,32,34];
      for(let i=0;i<n;i++){
        wiring.push(['3V3(OUT)','36','Potentiometer '+(i+1)+' outer terminal'],['AGND','33','Potentiometer '+(i+1)+' other outer terminal'],['ADC'+i+' / GPIO'+(26+i),String(pins[i]),'Potentiometer '+(i+1)+' wiper through 1 kΩ']);
      }
      setup='Disconnect USB. Wire each pot outer terminal to 3.3 V and AGND; the wiper passes through a series 1 kΩ resistor to the listed ADC pin. Inspect connections. Never connect 5 V to ADC. Set midrange, reconnect USB, transfer the candidate UF2 and observe the actual serial result. Adjust the pot and reset to sample again.';
      note='Virtual slider and channel fixtures represent digital counts, not measured voltage. Physical voltage comes from the potentiometer; '+(id==='scope-buffer'?'ADC3 uses the board VSYS/3 connection, not an external pin. No physical time-series or scope timing.':'physical readings are variable and need calibration.');
    }else{setup='No wiring. Transfer the candidate UF2 and observe the output from the actual internal sensor.';note='Illustrative fixed-point slope is not a calibrated temperature equation.';}
  }
  if(profile==='replay')setup='No external UART/GNSS/cellular module, SIM or internet required. Flash the locally linked replay firmware and open USB serial while disconnected from the network.';
  return {...common,profile,parts,wiring,wiringKind,additional,setup,note,expected:profile==='analog'?'Expected physical result depends on actual ADC input and reference, not the virtual fixture count. No physical value has been measured.':profile==='none'?'Virtual behavior only; physical result not qualified.':'Expected only (physical serial result; virtual peripherals are not physical evidence): '+JSON.stringify(l.expect.result===undefined?{led:l.expect.led}:{result:l.expect.result})+'. Actual physical observation is pending.'};
}
export function armHardware(l){return {...common,profile:'shared',parts:[...baseParts],wiring:[],additional:'No additional components required for the integer or onboard LED comparison.',setup:'Build the separate ARM Secure candidate UF2, save existing firmware, use BOOTSEL on the non-W Pico 2 and an offline host to copy it. Open USB serial for the repeated hexadecimal result. Never flash the model ELF.',note:(l.id==='arm-gpio'?ledNote+' ':'' )+'The physical SDK adapter replaces the model hold loop with an ABI-safe return, preserving the edited instruction body and reporting the actual return register over USB serial.',expected:'Expected only: '+JSON.stringify(l.expect)+'. Actual physical observation pending.'};}
export function assemblyHardware(profile){
  const input=profile==='input';
  return {...common,profile:'shared',parts:[...baseParts,...(input?button.parts:[])],wiring:input?button.wiring:[],additional:input?'Additional components required for the physical GPIO3 switch.':'No additional components required.',setup:(input?'Disconnect USB before wiring. Connect the 3.3 V switch and pull-down as listed. ':'No external wiring. ')+'Build the matched physical candidate UF2, save existing firmware, and copy it using BOOTSEL on an offline host. Observe the onboard LED; never flash the model ELF.',note:ledNote+(profile==='timer'?' The generated physical source scales the edited delay by 10,000 hardware microseconds per model delay unit; nominal 640 ms versus 1,280 ms for 64/128. This is a target-specific visibility adapter, not an equivalence between modeled ticks and physical time.':''),expected:'Expected only: '+({baseline:'onboard LED turns on (off with clear edit).',led:'onboard LED follows the pad/mux changes; isolation prevents drive.',input:'LED follows the GPIO3 switch.',timer:'onboard LED toggles nominally every 640 ms (64), or 1,280 ms (128).'}[profile])+' Physical observation pending.'};
}
export function renderHardware(container,h){
  container.replaceChildren();
  const create=(tag,value,parent=container)=>{const el=document.createElement(tag);el.textContent=value;parent.append(el);return el;};
  create('h3','Hardware needed');create('p','Virtual: '+h.virtual);create('p','Physical: '+h.board);create('p',h.additional);
  const list=create('ul','');for(const p of h.parts)create('li',p,list);
  create('p',h.note);
  if(h.wiring.length){
    create('h4','Connection diagram');
    const diagram=create('pre',h.wiringKind==='led'?'GPIO pin ── 330 Ω ── LED anode\nLED cathode ── GND pin 3\nRepeat for each output.':h.profile==='analog'?'3V3(OUT) pin 36 ──┐\n                 pot\nAGND pin 33 ──────┘\n                  ↳ wiper ─ 1 kΩ ─ ADC pin\nRepeat for each listed channel.':'3V3(OUT) pin 36\n      │\n    switch\n      │\n     1 kΩ\n      │\nGPIO3 pin 5 ── 10 kΩ ── GND pin 3');
    diagram.tabIndex=0;diagram.setAttribute('aria-label',h.wiringKind==='led'?'Each GPIO drives an LED through its own 330 ohm resistor; LED cathode to ground.':h.profile==='analog'?'Each potentiometer is connected between 3.3 volts and analog ground, with its wiper through a one kiloohm resistor to the ADC input.':'Button wiring: 3.3 volts through switch and one kiloohm to GPIO3, ten kiloohm pull-down to ground.');
    const table=create('table','');const head=create('thead','',table);const row=create('tr','',head);for(const title of ['Signal','Header pin','Connect to'])create('th',title,row).scope='col';
    const body=create('tbody','',table);for(const w of h.wiring){const tr=create('tr','',body);for(const cell of w)create('td',cell,tr);}
  }
  create('h4','Setup');const steps=create('ol','');create('li',h.setup,steps);if(h.profile!=='none')create('li','Compare the actual serial result and any supported onboard LED state to the expected result below. Check board variant, cable, selected architecture and wiring if it differs.',steps);create('p',h.expected);create('p','Hardware evidence: '+h.evidence);
}
