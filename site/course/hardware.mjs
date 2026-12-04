import {scopeIds} from './lessons/scope.mjs';
import {concurrencyProfiles} from './physical-concurrency.mjs';
import {serialProfiles,hasPhysicalAdc} from './physical-peripherals.mjs';
// Non-wireless Pico 2 pinout: https://datasheets.raspberrypi.com/pico/Pico-2-Pinout.pdf
// Only explicitly selected physical-candidate profiles are enabled. Nothing here
// represents measured hardware evidence. Synthetic model inputs require a
// separately engineered physical fixture/replay profile.
const cpu=new Set(['boot-first','boot-stack','sections-layout','uf2-transfer','c-return','abi-mixed','memory-layout','compare-loop','compare-memory','clock-reset','machine-ecall','debounce-fixture','ring-buffer','logger-checksum','cooperative-ticks','deadline-budget','runtime-state','fixed-point-filter','mixed-kernel','audio-table','ml-features','ml-quantized','ml-classifier','dma-copy','dma-fill','dma-capture']);
const gpio=new Set(['led-c','pad-isolation','button-c','counter','traffic-state','pwm-dimmer','pwm-period','servo-counts','synth-pwm','pio-wave','pio-fifo','pio-input','pio-capture','timer-c']);
const analog={ 'adc-one-shot':2,'adc-scale':1,'photo-threshold':1,'temperature-fixed':0,'scope-buffer':3 };
const replay=new Set(['uart-parser','gnss-checksum','gnss-frame-boundary','gnss-fix','gnss-utc','gnss-position','gnss-stream','modem-attention','modem-retry','modem-timeout','telemetry-auth','telemetry-interruption']);
const common={board:'Raspberry Pi Pico 2 (non-wireless, RP2350). Pico 2 W is not qualified.',virtual:'No physical hardware required. All controls and fixtures are local.',evidence:'Not tested on connected physical hardware.'};
const baseParts=['1 × Raspberry Pi Pico 2 (non-wireless)','1 × compatible USB data cable','1 × host with mass-storage and USB serial terminal support'];
const ledNote='GPIO25 is the non-wireless Pico 2 onboard LED; no external LED or breadboard is required.';
const button={parts:['1 × normally-open momentary push button','1 × 1 kΩ resistor','1 × 10 kΩ resistor','1 × breadboard, jumper wires and suitable installed headers'],wiring:[['3V3(OUT)','36','Button contact 1'],['Button contact 2','—','1 kΩ resistor → GPIO3, physical pin 5'],['GPIO3','5','10 kΩ resistor → GND, physical pin 3'],['GND','3','10 kΩ resistor return']]};
export function hardwareFor(l){
  const id=l.id;
  let profile=scopeIds.has(id)?'scope':concurrencyProfiles.has(id)?'concurrency':serialProfiles.has(id)?'serial':Object.hasOwn(analog,id)?'analog':cpu.has(id)||gpio.has(id)?'shared':replay.has(id)?'replay':'none';
  const parts=[...baseParts],wiring=[];let wiringKind="",diagram='',physicalExpected='';
  let setup=profile==='shared'?'With USB unplugged, prepare the board. Use BOOTSEL and a supported offline host to copy the candidate UF2. Open USB serial for the actual result.':'A matching physical-target build and verified circuit/replay are not yet available. Do not wire an external device based on the virtual fixture.';
  let additional=cpu.has(id)||gpio.has(id)||replay.has(id)?'No additional components required.':'Physical extra components and circuit/replay have not been qualified for this lab.';
  let note=cpu.has(id)?'Results are reported by the SDK-backed USB serial wrapper; no extra component is needed.':gpio.has(id)?ledNote:replay.has(id)?'A board-side synthetic serial replay or modem fixture replaces UART input/output; the same parser/state machine runs on the physical CPU. Chunk gaps use bounded poll counts. No real UART, receiver, network, credentials or encryption is tested.':'Use the synthetic virtual device and observe the executed firmware state.';
  if(['boot-first','boot-stack','c-return','sections-layout','memory-layout','uf2-transfer','clock-reset','led-c'].includes(id)){
    setup='No external wiring. Save existing firmware/data before transfer. Build and download the physical candidate UF2 while offline. Unplug USB, hold BOOTSEL while connecting a data USB cable to a prepared host, then release when the RP2350 mass-storage volume appears. Copy only the matching candidate UF2 to RP2350; wait for automatic eject and reboot. Open the newly enumerated USB serial port in a previously installed terminal (e.g. 115200 8N1). Compare the actual repeated result=0x… line with the expected value. Never transfer the model ELF.';
    note+=(id==='boot-first'?' The SDK boots normally and calls the learner assembly as an ordinary ABI routine; the model entry and hold are adapted to a function entry and ret.':id==='boot-stack'?' The physical SDK establishes its own valid stack; the model-only stack setup is not run on the board.':id==='led-c'?' The onboard LED comparison needs no extra wiring; Pico 2 W uses a different LED connection.':'');
  }
  if(id==='machine-ecall'){setup+=' Standalone Pico 2 only, no extra components or GPIO connections. Build and transfer using BOOTSEL; the SDK vector slot handles the controlled ECALL. Expected repeated USB result is 0 (edit 1); unexpected failure reports 0xffffffff or a fail-stop (no result).';note='The SDK machine exception slot points to the real RAM handler; USB and other IRQ dispatch are not replaced. MIE is temporarily changed then restored. No real exception latency, boot observation or board evidence.';}
  if(id==='clock-reset'){setup+=' Use a stand-alone Pico 2 with no external devices or GPIO connections. Only the unused clock-output generator is configured; no GPIO is muxed to it, and PWM is intentionally reset.';note='Actual RP2350 GPOUT0 and PWM register accesses and bounded status polls; the returned divisor is verified by register readback, not frequency or timing. No clock output pin, PLL or processor/system clock changes.';}
  if(id==='button-c'||id==='pio-input'){wiringKind='button';parts.push(...button.parts);wiring.push(...button.wiring);additional='Additional components required for the physical GPIO3 button.';setup='With USB disconnected, connect the normally-open switch and resistors as listed. Inspect connections; use only the Pico 2 regulated 3.3 V output, never VBUS/5 V on GPIO. Connect USB for BOOTSEL. Hold the button while resetting after copying the candidate UF2; the program samples once. Read actual USB serial result and LED.';note='GPIO3 high when pressed, low with external pull-down; virtual high/low maps to this signal. '+ledNote;if(id==='pio-input'){setup=setup.replace('result and LED','captured bit (the onboard LED is not the observation)');note='GPIO3 high when pressed, low with external pull-down. PIO samples this input once for the returned bit; no LED state or sampling rate is qualified.';}}
  if(id==='pio-capture'){
    parts.push('1 × 1 kΩ resistor','Short jumper wires, breadboard and installed Pico 2 headers');
    wiring.push(['GPIO15 (SIO output)','20','1 kΩ resistor → GPIO3, physical pin 5'],['GPIO3 (passive input)','5','Resistor from GPIO15; internal pull-down']);
    diagram='GP15 / pin 20 (OUT) ── 1 kΩ ── GP3 / pin 5 (IN)\nSame-board digital loopback only.';
    additional='Additional components required for same-board digital capture: one resistor and jumpers.';
    setup='Disconnect USB. Connect only GP15 to GP3 through the 1 kΩ resistor; inspect orientation and pin positions. Do not connect external signals, supply, 5 V, mains or unknown equipment. Build the candidate and copy using BOOTSEL. Open local USB serial; copy the complete PIOCAP1 record into the capture panel. Firmware drives GP15 low after capture.';
    note='GP15 SIO drives the same-board signal. GP3 remains a passive input with pull-down, sampled by actual PIO IN/PUSH after each CPU token. No synchronizer bypass. Physical sampling rate, transitions and pin voltage are unverified.';
  }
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
  if(profile==='scope'){
    additional='Additional components required: safe on-board low-voltage test waveform.';
    parts.push('1 × 1 kΩ resistor','1 × 2.2 kΩ resistor','Breadboard, installed headers and jumpers');
    wiring.push(['PWM7B / GPIO15','20','1 kΩ → junction at GPIO26'],['ADC0 / GPIO26','31','Junction of 1 kΩ and 2.2 kΩ'],['AGND','33','2.2 kΩ from ADC junction']);
    diagram='GP15/pin 20 PWM ── 1 kΩ ──┬── GP26/pin 31 ADC0\n                           │\n                         2.2 kΩ\n                           │\n                       AGND/pin 33';
    setup='Disconnect USB. Wire only the three connections above, inspect resistor values and board orientation. Use no external supply or unknown signal. The Pico generates its own nominal 250 Hz square wave; the divider limits its high level to about 2.3 V. Transfer the candidate UF2 via BOOTSEL and open a local USB serial terminal. Copy a complete SCOPE1 line and paste it into the physical trace panel. Back up existing firmware first.';
    note='GP26 ADC0 is a 0–3.3 V nominal input, not a protected probe. Never connect 5 V, mains, high voltage, unknown circuits or external equipment. This divider is for the same-board GPIO signal only; not general input protection or calibration. The exact rate, amplitude and ADC reference depend on the actual board. Model waveforms are synthetic counts, not measurements.';
    physicalExpected='Expected only: a repeated two-level trace with a threshold crossing near the programmed level, variable counts and actual timer-derived elapsed time. The physical firmware repeats the same captured record over USB. Connected-board observation pending.';
  }
  if(profile==='concurrency'){
    additional='No additional components required.';
    setup='No external wiring. Transfer the physical candidate UF2 with BOOTSEL and open USB serial to inspect the actual result. The full physical C and assembly companion are downloadable.';
    note=id==='machine-timer-irq'?'Real SIO mtime comparator and machine-timer interrupt, using the SDK vector slot rather than replacing mtvec. The handler increments fired, disables MTIE, acknowledges the comparator and executes MRET. No physical interrupt latency has been measured.':'SDK multicore launch starts the actual second hart; a fence orders shared-memory publication/consumption, and USB serial reports hardware core IDs and completion. No native throughput or memory consistency claim.';
    physicalExpected='Expected only: '+l.expect.result+' (challenge '+l.challenge.expect.result+'); '+(id==='machine-timer-irq'?'one actual machine timer ISR':'actual core 1 completion')+'. Timeout returns 0xffffffff. Connected-board observation pending.';
  }
  if(profile==='serial'){
    additional='Additional components required for real peripheral transport.';
    const pot=hasPhysicalAdc(id);
    setup='Disconnect USB before wiring. Use only Pico 2 3.3 V signals and supply. Inspect every connection and polarity. Transfer the generated candidate via BOOTSEL on the offline host, then open the Pico USB serial port. ';
    if(id==='uart-terminal'||id==='station-sensor'){
      parts.push('1 × 1 kΩ resistor','Jumper wires and installed Pico 2 headers/breadboard');
      wiring.push(['UART0 TX / GPIO0','1','1 kΩ resistor → GPIO1 header pin 2'],['UART0 RX / GPIO1','2','Resistor from GPIO0']);
      diagram='GP0 / pin 1 (TX) ── 1 kΩ ── GP1 / pin 2 (RX)\nActual UART wire loopback; USB serial is separate.';
      note='SDK initializes real UART0 at 115200 8N1. Each transmit is read back through the physical jumper with bounded polling; USB serial prints captured RX, not the virtual TX fixture.';
      physicalExpected=id==='uart-terminal'?'Expected only: actual UART RX Pico (edit: Lab); return count 4 or 3. If loopback fails, USB reports an error.':'Expected only: actual ADC input determines H or L on the UART wire, captured by the loopback. USB reports actual raw count and RX category.';
      setup+='Check the TX-to-RX jumper; the USB serial output includes UART RX and a loopback error message if applicable. ';
    }else if(id==='fram-log'){
      parts.push('1 × dedicated Adafruit product 1895 Rev B MB85RC256V 32 KiB I²C FRAM breakout','Breadboard, installed headers and short jumpers');
      wiring.push(['I2C0 SDA / GPIO4','6','FRAM SDA'],['I2C0 SCL / GPIO5','7','FRAM SCL'],['3V3(OUT)','36','FRAM VCC'],['GND','8','FRAM GND, A0, A1, A2 and WP']);
      diagram='GP4/pin 6 SDA ── FRAM SDA\nGP5/pin 7 SCL ── FRAM SCL\n3V3(OUT)/pin 36 ── FRAM VCC\nGND/pin 8 ── FRAM GND, A0, A1, A2, WP\nBreakout 10 kΩ pull-ups to 3.3 V.';
      setup+='Use a dedicated blank product 1895 breakout, no other I²C devices. Ground address and write-protect pins; verify 3.3 V polarity. This lab overwrites only external FRAM bytes 0–9: do not use a device containing needed data. Inspect USB serial result; to check retention separately, build a read-only variant by changing mode=1 to mode=0, transfer it, disconnect and reconnect USB with the same FRAM. Record actual observations, not expected results. ';
      note='The physical SDK uses actual I2C0 100 kHz, two address bytes, repeated START, bounded transactions and controller deinit/init. The FRAM is nonvolatile by component design; the model only retains bytes across controller reset, not across fresh browser runs. No Pico flash erase, full-chip reset, physical retention or power-failure guarantee.';
      physicalExpected='Expected only: result 0x00000063 (99), or 0x0000002a (42) when the newer marker is omitted; 0x0000ffff transfer failure, 0x0000fffe no valid record. Read-only variant should report the previously committed sample on the same device. Physical power-cycle observation pending.';
    }else if(id==='i2c-display'){
      parts.push('1 × Adafruit product 326 0.96-inch 128×64 SSD1306 STEMMA QT revision (I²C default)','1 × short labelled STEMMA QT-to-header cable and suitable installed Pico 2 headers');
      wiring.push(['I2C0 SDA / GPIO4','6','OLED STEMMA QT SDA'],['I2C0 SCL / GPIO5','7','OLED STEMMA QT SCL'],['3V3(OUT)','36','OLED STEMMA QT V+ (VIN)'],['GND','8','OLED STEMMA QT GND']);
      diagram='GP4/pin 6 SDA ── OLED SDA\nGP5/pin 7 SCL ── OLED SCL\n3V3(OUT)/pin 36 ── OLED V+\nGND/pin 8 ── OLED GND\nBreakout has pull-ups; no RST wire.';
      setup+='Use product 326 STEMMA QT revision only, J1/J2 default closed for I²C, SA0 default high (0x3D); no jumper modification. Confirm labelled cable pins and V+ polarity, no other I²C devices. Power cycle the OLED for its auto-reset. Compare actual visible bar and USB result; 1 means all SDK writes completed, not pixel readback. ';
      note='Actual SDK I2C0 writes use 100 kHz and bounded per-character timeout. The documented breakout has on-board 10 kΩ I²C pull-ups, level shifting and auto-reset. No extra pull-ups or reset lead needed for this exact board on short wiring. Model GDDRAM is a logical frame, not measured brightness, orientation or timing.';
      physicalExpected='Expected only: one 32×16 pixel bar (edit 64×16); USB result=0x00000001 if all writes complete, 0 on transfer failure. No actual visible panel or bus observation yet.';
    }else if(id==='i2c-sensor'||id==='i2c-nack'){
      parts.push('1 × TI TMP102 on a pre-soldered 6-pin SOT-563 breakout adapter','2 × 4.7 kΩ pull-up resistors','1 × 10 nF decoupling capacitor','Breadboard, headers and jumpers');
      wiring.push(['I2C0 SDA / GPIO4','6','TMP102 SDA pin 6 plus 4.7 kΩ to 3V3'],['I2C0 SCL / GPIO5','7','TMP102 SCL pin 1 plus 4.7 kΩ to 3V3'],['3V3(OUT)','36','TMP102 V+ pin 5, both pull-ups'],['GND','8','TMP102 GND pin 2 and ADD0 pin 4'],['Supply bypass','—','10 nF between V+ pin 5 and GND pin 2'],['ALERT','—','TMP102 pin 3 not connected']);
      diagram='GP4/pin 6 SDA ───── TMP102 pin 6 SDA\nGP5/pin 7 SCL ───── TMP102 pin 1 SCL\nEach line: 4.7 kΩ pull-up to 3V3.\nV+ pin 5 → 3V3; GND 2 & ADD0 4 → GND.\n10 nF between V+ and GND; ALERT unused.';
      setup+='Confirm ADD0 is grounded and only this sensor is on the bus. Wait for power-up, then inspect the SDK I2C report and raw result. ';
      note='The actual TMP102 supplies two bytes per register; the physical helper reads both and returns the upper byte. 0x48 is selected by grounded ADD0; 0x49 is unpopulated. See TI TMP102 SBOS397I. Model fixture bytes are not actual temperature/configuration values.';
      physicalExpected=id==='i2c-nack'?'Expected only: absent 0x49 yields 0x0000ffff and aborted/incomplete report (or timeout), while changing to 0x48 should read the device.':'Expected only: actual upper byte of register 0 (edit: register 1); depends on temperature/configuration. 0xffff indicates false/failed read.';
    }else{
      parts.push('1 × Microchip 23K256-I/P 8-pin PDIP SPI SRAM (2.7–3.6 V)','1 × 10 kΩ CS pull-up resistor','1 × 100 nF decoupling capacitor','Breadboard, headers and jumpers');
      wiring.push(['SPI0 RX / GPIO4','6','23K256 SO pin 2'],['SPI0 CS / GPIO5 (SIO)','7','23K256 CS pin 1 plus 10 kΩ to 3V3'],['SPI0 SCK / GPIO6','9','23K256 SCK pin 6'],['SPI0 TX / GPIO7','10','23K256 SI pin 5'],['3V3(OUT)','36','23K256 VCC pin 8 and HOLD pin 7, CS pull-up'],['GND','8','23K256 VSS pin 4'],['Supply bypass','—','100 nF between VCC pin 8 and VSS pin 4'],['NC','—','23K256 pin 3 not connected']);
      diagram='GP4/pin 6 RX ←── SRAM pin 2 SO\nGP5/pin 7 CS ──→ SRAM pin 1 CS\nGP6/pin 9 SCK ─→ SRAM pin 6 SCK\nGP7/pin 10 TX ─→ SRAM pin 5 SI\nVCC 8 & HOLD 7 → 3V3; VSS 4 → GND.\n10 kΩ CS pull-up; 100 nF VCC to VSS; NC unused.';
      setup+='Orient the PDIP notch and pin 1 correctly, tie HOLD high and use the CS pull-up. The device is volatile SRAM, not a flash or persistent log. ';
      note='Actual SPI0 uses mode 0 at nominal 1 MHz. Physical source adds a visible high-address byte (16-bit address). For the read exercise it first seeds cells 0–3 via real SPI writes. Manufacturer reference: Microchip DS22100F / AN1245.';
      physicalExpected=id==='spi-read'?'Expected only: read seeded actual address 0 = 0x12 (edit address 2 = 0x56).':id==='spi-log'?'Expected only: actual separate SPI readback of written 42 (edit 99).':'Expected only: actual readback of knob-derived quantized sample (raw/16 or raw/32); volatile storage.';
    }
    if(pot){
      parts.push('1 × 10 kΩ linear potentiometer','1 × 1 kΩ resistor');
      wiring.push(['3V3(OUT)','36','Pot outer terminal'],['AGND','33','Pot other outer terminal'],['ADC0 / GPIO26','31','Pot wiper through 1 kΩ']);
      diagram+='\n3V3 ── pot ── AGND; wiper via 1 kΩ → GP26 / pin 31.';
      setup+='Set knob midrange and reset after adjustments. Never drive an ADC pin outside 0–3.3 V. ';
    }
    if(id==='station-location'){
      note='The same 23K256 SPI SRAM/pot circuit as station-storage is reused. Navigation and modem inputs are synthetic board-side CPU replay; no external UART jumper, GNSS, radio, network or credential is needed. The actual ADC count and SRAM readback will be reported over USB serial. The one pending record is volatile, not durable.';
      setup+='Reset to take one sample; look for the repeated STATION1 line (raw ADC, UTC seconds, packed readback, pending flag, SEND attempts, status). No real location or network is involved. ';
      physicalExpected='Expected only: actual ADC raw/16 × 100000 + 43200 read back from SPI SRAM, then local replay acknowledgement (pending 0, two SEND attempts, status 4); two-attempt edit retains the record (pending 1, one SEND, status 3). Counts depend on the pot; status 2 indicates readback mismatch.';
    }
    physicalExpected+=' Actual connected-board observation pending.';
  }
  if(profile==='replay')setup='No external UART/GNSS/cellular module, SIM or internet required. Flash the locally linked replay firmware and open USB serial while disconnected from the network.';
  return {...common,profile,parts,wiring,wiringKind,diagram,additional,setup,note,expected:id==='pio-capture'?'Expected only: 32 captured bits, 7 edges (edit: 15), zero mismatches if the link works. Result and PIOCAP1 are actual firmware report fields; disconnected link may retain low input. Connected-board observation pending.':profile==='serial'||profile==='concurrency'||profile==='scope'?physicalExpected:profile==='analog'?'Expected physical result depends on actual ADC input and reference, not the virtual fixture count. No physical value has been measured.':profile==='none'?'Virtual behavior only; physical result not qualified.':'Expected only (physical serial result; virtual peripherals are not physical evidence): '+JSON.stringify(l.expect.result===undefined?{led:l.expect.led}:{result:l.expect.result})+'. Actual physical observation is pending.'};
}
export function armHardware(l){return {...common,profile:'shared',parts:[...baseParts],wiring:[],additional:'No additional components required for the integer or onboard LED comparison.',setup:'Build the separate ARM Secure candidate UF2, save existing firmware, use BOOTSEL on the non-W Pico 2 and an offline host to copy it. Open USB serial for the repeated hexadecimal result. Never flash the model ELF.',note:(l.id==='arm-gpio'?ledNote+' ':'' )+'The physical SDK adapter replaces the model hold loop with an ABI-safe return, preserving the edited instruction body and reporting the actual return register over USB serial.',expected:'Expected only: '+JSON.stringify(l.expect)+'. Actual physical observation pending.'};}
export function assemblyHardware(profile){
  const input=profile==='input';
  return {...common,profile:'shared',comparison:'Compare the actual onboard LED behavior to the expected result below. These standalone programs loop; no repeated USB serial result is expected. Check board variant, cable, architecture and wiring if it differs.',parts:[...baseParts,...(input?button.parts:[])],wiring:input?button.wiring:[],additional:input?'Additional components required for the physical GPIO3 switch.':'No additional components required.',setup:(input?'Disconnect USB before wiring. Connect the 3.3 V switch and pull-down as listed. ':'No external wiring. ')+'Build the matched physical candidate UF2, save existing firmware, and copy it using BOOTSEL on an offline host. Observe the onboard LED; never flash the model ELF.',note:ledNote+(profile==='timer'?' The generated physical source scales the edited delay by 10,000 hardware microseconds per model delay unit; nominal 640 ms versus 1,280 ms for 64/128. This is a target-specific visibility adapter, not an equivalence between modeled ticks and physical time.':''),expected:'Expected only: '+({baseline:'onboard LED turns on (off with clear edit).',led:'onboard LED follows the pad/mux changes; isolation prevents drive.',input:'LED follows the GPIO3 switch.',timer:'onboard LED toggles nominally every 640 ms (64), or 1,280 ms (128).'}[profile])+' Physical observation pending.'};
}
export function renderHardware(container,h){
  container.replaceChildren();
  const create=(tag,value,parent=container)=>{const el=document.createElement(tag);el.textContent=value;parent.append(el);return el;};
  create('h3','Hardware needed');create('p','Virtual: '+h.virtual);create('p','Physical: '+h.board);create('p',h.additional);
  const list=create('ul','');for(const p of h.parts)create('li',p,list);
  create('p',h.note);
  if(h.wiring.length){
    create('h4','Connection diagram');create('p','Scroll the diagram sideways if needed; every connection is also listed in the table.');
    const diagram=create('pre',h.diagram|| (h.wiringKind==='led'?'GPIO pin ── 330 Ω ── LED anode\nLED cathode ── GND pin 3\nRepeat for each output.':h.profile==='analog'?'3V3(OUT) pin 36 ──┐\n                 pot\nAGND pin 33 ──────┘\n                  ↳ wiper ─ 1 kΩ ─ ADC pin\nRepeat for each listed channel.':'3V3(OUT) pin 36\n      │\n    switch\n      │\n     1 kΩ\n      │\nGPIO3 pin 5 ── 10 kΩ ── GND pin 3'));
    diagram.tabIndex=0;diagram.setAttribute('aria-label',h.diagram?'Connection diagram; pin assignments and details in the table below.':h.wiringKind==='led'?'Each GPIO drives an LED through its own 330 ohm resistor; LED cathode to ground.':h.profile==='analog'?'Each potentiometer is connected between 3.3 volts and analog ground, with its wiper through a one kiloohm resistor to the ADC input.':'Button wiring: 3.3 volts through switch and one kiloohm to GPIO3, ten kiloohm pull-down to ground.');
    const table=create('table','');const head=create('thead','',table);const row=create('tr','',head);for(const title of ['Signal','Header pin','Connect to'])create('th',title,row).scope='col';
    const body=create('tbody','',table);for(const w of h.wiring){const tr=create('tr','',body);for(const cell of w)create('td',cell,tr);}
  }
  create('h4','Setup');const steps=create('ol','');create('li',h.setup,steps);if(h.profile!=='none')create('li',h.comparison??'Compare the actual serial result and any supported onboard LED state to the expected result below. Check board variant, cable, selected architecture and wiring if it differs.',steps);create('p',h.expected);create('p','Hardware evidence: '+h.evidence);
}
