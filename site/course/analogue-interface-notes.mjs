// Exact excerpts of the original C starters; observations come from execution.
export const analogueInterfaceNotes={
  'adc-one-shot':{
    snippets:[
      ['source','unsigned cfg=1 | (channel<<12);','Bit 0 enables the ADC (analogue-to-digital converter); shifting channel left 12 places the channel number in the input-selection field. The helper also enables the internal sensor for channel 4.'],
      ['source','REG(ADC)=cfg|4; // START_ONCE\n    while(!(REG(ADC)&0x100)){}','Bit 2 starts one conversion. Poll bit 8 (READY) until it becomes nonzero; only then read the result register.'],
      ['source','return REG(ADC+4)&4095;','4095 is 0xfff: keep twelve result bits, representing a code from 0 to 4095, not a voltage.']
    ],
    prediction:'Choose Synthetic ADC channel 0 count, predict ADC conversion code and Returned code, then Build & run. Try another count and rebuild. Restore 2048 before the challenge, which selects channel 1 instead of 0; the channel 1 fixture supplies 3000 independently of the channel 0 slider. No analogue voltage is observed.'
  },
  'adc-scale':{
    snippets:[
      ['source','unsigned raw=sample(0);','Read channel 0 through the same READY-polled conversion helper; raw is the completed twelve-bit integer code.'],
      ['source','return (raw*3300u)/4095u;','Assume full-scale code 4095 corresponds to 3300 millivolts (mV). Multiply before dividing to retain precision; unsigned integer division drops the fractional remainder. This is an assumed conversion, not calibration.']
    ],
    prediction:'Set Synthetic ADC channel 0 count to 2048; predict ADC conversion code and Computed estimate (mV). Build & run, then try full-scale 4095 and compare. Restore 2048 and change only the reference multiplier to 3000 for the challenge. Which field changes at the same code? No reference voltage is measured.'
  },
  'photo-threshold':{
    snippets:[
      ['source','REG(RESET_CLR)=1;REG(ADC)=5;\n    while(!(REG(ADC)&256)){}','Release ADC reset and write enable plus START_ONCE (1 | 4); 256 is READY bit 8. The default channel is zero. The synthetic input substitutes a code for a light sensor.'],
      ['source','unsigned raw=REG(ADC+4);\n    if(raw>=2000)REG(SIO+0x18)=LED;','Read the result and compare it with an inclusive threshold. If true, set the GPIO25 output latch through OUT_SET; otherwise the fresh starter leaves it clear. The return is raw, not the branch result.']
    ],
    prediction:'Predict ADC conversion code, Returned code and Modeled LED state with the default 2048 count. Build & run; compare also a count below 2000. Restore 2048, raise only the threshold to 2500 and predict the LED again. This is a modeled branch, not a light or voltage measurement.'
  },
  'temperature-fixed':{
    snippets:[
      ['source','if(channel==4)cfg=cfg|2;','Channel 4 selects the internal sensor path; bit 1 enables the sensor in the ADC control word. This model supplies an ideal fixed code.'],
      ['source','int raw=sample(4);\n    return 250 + (900-raw)*2; // tenths of a degree, illustrative calibration','Signed int permits negative differences when raw exceeds 900. Add a baseline of 250 tenths to twice the difference; one integer unit represents one tenth in this illustrative formula, not a qualified RP2350 temperature conversion.']
    ],
    prediction:'Predict ADC channel 4 code and Illustrative result (tenths) using the prepared channel 4 count of 876. Build & run, then change only the slope from 2 to 3; does the conversion code change? The result is calculated, not measured temperature.'
  },
  'pwm-dimmer':{
    snippets:[
      ['source','REG(PWM+16)=top;\n    REG(PWM+12)=level<<16;','PWM (pulse-width modulation) counts from 0 through TOP inclusive. The compare word packs A in the low half and B in the high half; shift level left 16 to set channel B high counts. GPIO25 is muxed to this channel.'],
      ['source','pwm(15,4);\n    return (REG(PWM+12)>>16)*100/(REG(PWM+16)+1);','TOP=15 means 16 period counts, not 15. Read B by shifting right 16 and compute integer percent as 100 times high counts divided by TOP+1.']
    ],
    prediction:'Predict Programmed period (counts), Compare B (counts), Programmed duty and Returned integer percent. Build & run, then choose 12 high counts instead of 4 for the challenge. Counts and the functional model waveform are not measured brightness or frequency.'
  },
  'pwm-period':{
    snippets:[
      ['source','REG(PWM+16)=top;\n    REG(PWM+12)=level<<16;','TOP is the last included counter value. Channel B compare occupies the high 16 bits, and fixes the number of high counts for this configuration.'],
      ['source','pwm(31,8);\n    return REG(PWM+16)+1;','TOP=31 yields 32 counts per period. The starter returns the period count; duty is the separate ratio 8/32, not that return value.']
    ],
    prediction:'Predict Programmed period (counts), Compare B (counts) and Programmed duty, then Build & run. Change only TOP from 31 to 15; with B still 8, predict the new high-count fraction. Neither period nor duty here measures physical time or frequency.'
  },
  'servo-counts':{
    snippets:[
      ['source','unsigned request=40;\n    if(request<4)request=4;\n    if(request>12)request=12;','Clamp means limit a requested value to a closed interval: anything below 4 becomes 4, anything above 12 becomes 12, and values in between remain unchanged.'],
      ['source','pwm(99,request);\n    return request;','TOP=99 gives 100 normalized counts; the clamped number is written into compare B and returned. These are deliberately normalized counts, not servo pulse widths in microseconds.']
    ],
    prediction:'Predict Returned clamped count, Actual compare B and Programmed duty for request 40. Build & run. Change only request to 1 for the challenge and compare the lower bound. No servo is connected or safe motion established.'
  },
  'uart-terminal':{
    snippets:[
      ['source','while(REG(UART+0x18)&0x20){}\n    REG(UART)=c;','UART sends and receives serial bytes. The flag bit 0x20 means the transmit FIFO (first-in, first-out queue) is full; wait for space, then write one byte to the data register.'],
      ['source','const char *s="Pico";\n    unsigned n=0;\n    while(*s){put(*s);s++;n++;}','s points to the first character of a NUL-terminated C string. Until the zero terminator, send the current character, advance the pointer and increment the count. The terminator is not sent.']
    ],
    prediction:'Predict UART TX bytes and Returned character count, then Build & run. Replace only the string with Lab for the challenge. Compare the actual modeled byte stream to the returned count; serial bit timing and the physical loopback are unverified.'
  },
  'uart-parser':{
    snippets:[
      ['source','if(REG(UART+0x18)&0x10)return -1;\n    return REG(UART)&255;','RXFE (bit 4) signals an empty receive FIFO. Return -1 as a sentinel when there is no byte; otherwise mask the data register to eight bits (0–255).'],
      ['source',"while((c=get())>=0){\n        if(c>='0' && c<='9')sum+=c-'0';",'Read the finite fixture until the sentinel. ASCII digit codes are contiguous; subtract the code for 0 to obtain the numeric digit. Ignore non-digits, including x.']
    ],
    prediction:'For fixture 12x3, predict RX bytes remaining and Returned sum or count. Build & run; change only the digit accumulation to add 1 for the challenge. Which result counts digits rather than sums them? Physical firmware replays input bytes; external receiver timing is not verified.'
  },
  'i2c-sensor':{
    snippets:[
      ['source','REG(I2C+0x6c)=0;\n    REG(I2C+4)=addr;\n    REG(I2C+0x6c)=1;','Disable the I2C controller, configure the seven-bit target address, then enable it. This address selects the device on the shared bus, not a register within the device.'],
      ['source','REG(I2C+0x10)=ptr;','Write the register pointer to the selected device using the controller data/command register. The pointer selects a byte within the fixture.'],
      ['source','REG(I2C+0x10)=0x700; // READ | RESTART | STOP','Bit 8 requests read, bit 9 stop and bit 10 repeated start. The next check handles abort; read the low eight bits of DATA_CMD for the returned byte.']
    ],
    prediction:'At target 0x48, predict Configured target, Completed modeled transactions and Returned byte for fixture register 0. Build & run, then select register 1 (0x80) without changing the target. These are modeled register transactions, not verified TMP102 wiring or temperature.'
  },
  'i2c-nack':{
    snippets:[
      ['source','i2c_init(0x49);\n    return read_sensor(0);','Select the target 0x49, which is absent from the model fixture, then attempt to read register zero. NACK means the addressed device did not acknowledge.'],
      ['source','if(REG(I2C+0x34)&0x40)return 0xffff;','Check the transmit-abort status bit 6 after the pointer write and again after issuing the read command. Return 0xffff (65535), outside the byte range, as an error sentinel instead of reading invalid sensor data.']
    ],
    prediction:'Predict Configured target, Transmit abort observed and Returned value for absent 0x49. Build & run, then change only the target to 0x48 for the challenge. Does the abort clear and a real modeled byte replace the sentinel? No physical bus acknowledgement is observed.'
  },
  'i2c-display':{
    snippets:[
      ['source','const unsigned char window[]={0x00,0x21,0,127,0x22,0,7};','Command control 0x00, column range 0–127 and page range 0–7. Horizontal addressing advances columns and wraps into the next page.'],
      ['source','frame[0]=0x40; // data stream, not a command','Control byte 0x40 distinguishes GDDRAM data from commands. The 128 following bytes form one page of eight rows.'],
      ['source','frame[col+1]=(page>=3&&page<5&&col>=16&&col<16+barWidth)?255:0;','Set all eight bits in a byte only within the chosen two pages and bar width. Every other byte is zero; the code actually redraws the full 1024-byte frame.'],
      ['source','if(!oled_write(show,sizeof(show)))return 0;','Only turn the display on after the data transfers complete. The return flag is transfer status, not a pixel read or physical display measurement.']
    ],
    prediction:'Predict Configured target, Completed modeled transactions, GDDRAM bytes written, Set RAM bits, Display state, Transmit abort observed and Returned transfer flag for 32 columns. Build & run, then double the bar width to 64. Will the bit count double while the transferred byte count stays 1024?'
  },
  'spi-read':{
    snippets:[
      ['source','static void select_device(void){REG(SIO+0x20)=CS;}\nstatic void deselect_device(void){REG(SIO+0x18)=CS;}','SPI exchanges bytes while a device is selected. Here GPIO5 is active-low chip select (CS): clear its latch to select, set it to end the transaction.'],
      ['source','xfer(3);xfer(0);\n    unsigned v=xfer(0);','Command 3 means READ for this memory fixture; the second byte selects address 0. The third transmitted zero is a dummy byte: its transfer clocks in the reply. SPI sends and receives simultaneously.']
    ],
    prediction:'Predict Completed SPI transactions and Returned byte for fixture address 0. Build & run, then change just the address byte to 2 (fixture value 0x56). The physical counterpart uses its own real device protocol and wiring; modeled bytes do not establish electrical communication.'
  },
  'spi-log':{
    snippets:[
      ['source','xfer(2);xfer(8);xfer(42);\n    deselect_device();select_device();','Command 2 means WRITE for this fixture, followed by address 8 and value 42. Releasing chip select ends that transaction. Select again to begin a genuinely separate transaction.'],
      ['source','xfer(3);xfer(8);\n    unsigned v=xfer(0);deselect_device();','Command 3 reads the same address; dummy transmit clocks in the reply. The returned v comes from a separate actual model read, not from the earlier C literal.']
    ],
    prediction:'Predict Completed SPI transactions and Readback byte, then Build & run. Change only the written value to 99; compare the retrieved byte and transaction count. The fixture is volatile; persistence and physical storage wiring are not verified.'
  },
  'ring-buffer':{
    snippets:[
      ['source','unsigned buffer[4];','Allocate four actual SRAM words indexed 0 through 3. The model ELF loader initially clears this uninitialized array.'],
      ['source','for(i=1;i<=6;i++){buffer[head]=i;head=(head+1)&3;}','Write at head, then increment and mask with binary 11. For a four-slot buffer this is modulo four: after slot 3, wrap to 0 and overwrite the oldest entries. The inclusive bound makes six writes.'],
      ['source','return buffer[0]*10+buffer[1];','Encode the first two single-digit slot values into one decimal integer. The returned value is not the whole buffer; inspect the actual four SRAM words.']
    ],
    prediction:'Predict Actual SRAM slots and Returned encoded value after six writes; Build & run. Stop after five writes for the challenge and predict which slot is no longer overwritten. This is a bounded in-memory example, not persistent storage.'
  },
  'logger-checksum':{
    snippets:[
      ['source','unsigned char frame[]={3,10,20,33};','The first three bytes are data in this example; the last byte is a stored checksum (the sum of data bytes reduced to eight bits). It is not an independent sensor measurement.'],
      ['source','unsigned sum=frame[0]+frame[1]+frame[2];\n    return (sum&255)==frame[3];','Calculate the sum, keep its low eight bits with mask 255, and compare with the stored checksum. Equality returns 1 (true); mismatch returns 0 (false). This simple additive check can miss errors and is not authentication.']
    ],
    prediction:'Predict Checksum comparison and Returned flag, then Build & run. Change data byte 10 to 11 while leaving stored 33 unchanged; predict the comparison. This illustrates error detection, not cryptographic integrity or physical storage reliability.'
  },
  'fram-log':{
    snippets:[
      ['source','if(!fram_write(a+4,&marker,1)||!fram_write(a,r,4))return 0;','Invalidate the marker before writing the new payload; the previous committed slot is independent.'],
      ['source','return !commit||fram_write(a+4,&marker,1);','The commit marker is written last, or deliberately omitted. This models a chosen incomplete record, not a live power failure.'],
      ['source','if(valid(newer,2))return newer[2];\n    if(valid(old,1))return old[2];','After reinitializing I2C0, both slots are read into SRAM; check the fixed sequence, version, checksum and marker before accepting a value.']
    ],
    prediction:'Predict FRAM bytes written, FRAM bytes read, Actual slot 0 bytes, Actual slot 1 bytes and Recovered sample or status. Build & run, then omit the newer commit marker. Will the reader recover 42 instead of 99? The controller reset is not physical power loss.'
  }
};
