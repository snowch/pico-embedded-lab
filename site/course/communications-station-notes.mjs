// Original starter excerpts with local fixtures, not live network or receiver evidence.
export const communicationsStationNotes={
  'gnss-checksum':{
    snippets:[
      ['source',"if(c=='$')n=0;\n        if(!n && c!='$')continue;\n        if(n>=95)return -1;\n        buf[n++]=c;",'Start a new sentence at the dollar delimiter; discard bytes before the start. Bound the write index to leave space in the 96-byte buffer for a zero terminator. This is a small fixture parser, not full NMEA validation.'],
      ['source',"if(n<6||buf[n-2]!='\\r'||buf[n-5]!='*')return -1;\n            int hi=hex(buf[n-4]),lo=hex(buf[n-3]);",'After newline, require carriage return and the asterisk in the expected framing positions. Convert the following two hexadecimal characters into high and low nibble values; reject invalid hex.'],
      ['source','for(i=1;i<n-5;i++)x^=(unsigned char)buf[i];\n            if(x!=(unsigned)(hi*16+lo))return -1;','XOR combines the bytes between the dollar and asterisk delimiters; compare the computed eight-bit checksum with the two decoded hex digits. A checksum detects the supplied damage, not all possible errors or authenticity.'],
      ['source','while((r=receive(b))!=0){if(r==1)good++;else bad++;}\n    return good;','The helper returns 1 for a complete accepted sentence, -1 for malformed and 0 for incomplete/end. Count the two outcomes separately; the starter returns the good count.']
    ],
    prediction:'For the fixture with one valid and two damaged sentences, predict RX bytes remaining and Returned frame count. Build & run, then change only the return from good to bad. Compare accepted/rejected counts from executed parsing. No live GNSS or robust general parser qualification is established.'
  },
  'gnss-frame-boundary':{
    snippets:[
      ['source',"if(c=='\\n'){\n            buf[n]=0;\n            if(n<6||buf[n-2]!='\\r'||buf[n-5]!='*')return -1;",'The newline starts completion checks: terminate the string, require the expected CR and checksum delimiter. Without the ending bytes, a partial tail never reaches the successful return.'],
      ['source','while((r=receive(b))!=0)if(r==1)complete++;\n    return complete;','Count only accepted complete sentences. This finite-stream helper returns zero on incomplete/end, so the partial second sentence is not counted even if all currently available bytes have been consumed.']
    ],
    prediction:'Predict RX bytes remaining and Returned count or check for one complete frame followed by a truncated tail. Build & run; change the return to test equality with two. An empty receive queue is not evidence of two complete fixes, and this is not a live position observation.'
  },
  'gnss-stream':{
    snippets:[
      ['source','for(i=0;i<1600;i++){\n        c=get();\n        if(c<0)continue;','Poll a bounded number of times. A negative return from get means the receive FIFO is currently empty. Continue preserves parser variables across empty polls; it does not mean the message has ended.'],
      ['source',"if(c=='$'){state=1;x=0;continue;}\n        if(state==1){if(c=='*')state=2;else x^=c;}",'A start delimiter resets the checksum and moves to body state; XOR each payload byte until the asterisk moves to checksum parsing. The following two states decode the two hex digits.'],
      ['source',"else if(state==4){state=c=='\\r'?5:0;}\n        else if(state==5){if(c=='\\n'&&seen==x){n++;break;}state=0;}",'Require carriage return, then newline and matching checksum before increasing n. Missing or incomplete data cannot reach this increment. The loop exits on success or on its poll bound.']
    ],
    prediction:'Predict Complete frames returned and consider RX bytes remaining for the three delayed chunks. Build & run; then change only continue to break for the first empty poll. The remaining queue reports bytes presently arrived, not completeness of a sentence or elapsed physical time.'
  },
  'gnss-fix':{
    snippets:[
      ['source',"while(*buf && index){if(*buf==',')index--;buf++;}\n    return buf;",'Walk the string until the requested number of comma separators has been encountered. Index 0 starts at the sentence identifier; index 1 is time and index 2 is the status in these prepared RMC messages.'],
      ['source',"while((r=receive(b))!=0){if(r==1 && *field(b,2)=='A')fixes++;}",'Only a complete checksum-accepted frame reaches the status comparison. A is the active status; V is void, even when the checksum is valid. The status is a field in supplied bytes, not proof of a physical navigation fix.']
    ],
    prediction:'The fixture has two A and one V records. Predict Selected fix-status count and RX bytes remaining. Build & run; change only the selected status to V and compare the counter. No validation of a real position or receiver is implied.'
  },
  'gnss-utc':{
    snippets:[
      ['source',"if(receive(b)!=1||*field(b,2)!='A')return 0;\n    char *t=field(b,1);",'Require a checksum-accepted frame with A status, then point to the time field. The synthetic RMC value is 120000 (12:00:00); this is not the browser or board clock.'],
      ['source',"for(i=0;i<digits;i++){if(p[i]<'0'||p[i]>'9')return 0;v=v*10+p[i]-'0';}",'Convert a bounded run of decimal characters into an integer: multiply the accumulated value by ten, then add the next digit value. This small helper is used with known fixture field widths, not a general date/time validator.'],
      ['source','return number(t,2)*3600 + number(t+2,2)*60 + number(t+4,2);','Read two digits each for hours, minutes and seconds. Multiply hours by 3600 and minutes by 60 to express seconds since midnight. The challenge changes the units, not the input time.']
    ],
    prediction:'Predict Returned time (starter s; challenge min) from the 12:00:00 fixture. Build & run, then replace the expression with the displayed minutes calculation. Compare in their different units, not as two measurements of time.'
  },
  'gnss-position':{
    snippets:[
      ['source',"if(receive(b)!=1||*field(b,2)!='A')return 0;\n    char *lat=field(b,3);",'Read the latitude field only after the prepared sentence passes its checksum and A-status test. The local fixture supplies 4807.038 in the RMC degrees/minutes format, not an observed location.'],
      ['source','unsigned degrees=number(lat,2);\n    unsigned milli_minutes=number(lat+2,2)*1000+number(lat+5,3);','Extract the first two digits as whole degrees, then the two minute digits and three decimal digits as thousandths of a minute. The decimal point separates the minute parts.'],
      ['source','return degrees*1000+milli_minutes/60;','There are 60 minutes per degree; dividing thousandths of a minute by 60 gives truncated thousandths of a degree. Add to the degree component multiplied by 1000. This unsigned demonstration omits hemisphere/sign and full precision.']
    ],
    prediction:'Predict Returned coordinate quantity (see source units) from the prepared field, then Build & run. Change the return to milli_minutes; compare the raw minute component in thousandths of a minute with the earlier millidegree quantity. Neither is a real location measurement.'
  },
  'modem-attention':{
    snippets:[
      ['source',"static void send(const char *s){while(*s){put(*s);s++;}put('\\r');}",'Send characters through actual UART data-register writes until the C string terminates; append carriage return to delimit the command for the local practice modem.'],
      ['source','for(i=0;i<limit;i++){\n        c=get();\n        if(c<0){if(n)break;continue;}\n        if(n<95)b[n++]=c;','The receive helper polls a finite number of times, waits through empty polls before any byte, and stops on an empty poll after bytes arrive. Limit stored bytes to 95; the following zero terminator makes a C string. The bound is not elapsed hardware time.'],
      ['source','command("AT",b);\n    return has(b,"OK");','Send the attention command, then search the local response string for OK. This returns a Boolean and is deliberately a small fixture substring check, not a robust modem response parser.']
    ],
    prediction:'Predict Observed modem commands and Returned OK flag for AT. Build & run, then replace the command with the displayed unsupported practice command. Does the response check still pass? No real modem, SIM, radio or network is used.'
  },
  'modem-retry':{
    snippets:[
      ['source','for(i=0;i<3;i++){\n        command("AT+CREG?",b);','Each iteration sends a registration query to the local fixture and collects a bounded response. The exclusive bound permits at most three attempts; the fixture supplies searching then registered.'],
      ['source','if(has(b,"0,1"))return i+1;\n    }\n    return 0;','For this prepared response format, the substring 0,1 indicates the registered state. Return the one-based successful attempt number; zero means no success within the bound. This is not a complete real network registration parser.']
    ],
    prediction:'Predict Observed command log, Simulated registration and Returned successful attempt or zero. Build & run; change only the attempt bound from three to one. Compare how many actual modeled queries ran and the resulting state. No physical cellular registration or RF latency is verified.'
  },
  'modem-timeout':{
    snippets:[
      ['source','static int command(const char *s,char *b){\n    send(s);\n    return response(b,100);','Send one command and return the number of response bytes received during at most 100 polls. Zero bytes means no response was collected, not an explicit ERROR reply.'],
      ['source','for(i=0;i<2;i++){\n        if(command("AT",b)&&has(b,"OK"))return i+1;\n    }\n    return 0;','Try up to two times. The short-circuit AND tests the OK substring only if some response bytes arrived. The fixture drops the first reply; success returns the one-based attempt, otherwise zero.']
    ],
    prediction:'Predict Observed command log and Returned successful attempt or zero. Build & run, then remove the retry by reducing the bound to one. Compare the actual command count and result. Poll counts do not establish physical timeout duration, backoff or network behavior.'
  },
  'telemetry-auth':{
    snippets:[
      ['source','command("AT+CREG?",b);\n    command("AT+AUTH=LAB",b);','The local learning fixture models registration and a toy authorization state. LAB is a public practice token, not a real credential or security mechanism. The commands are not a real authenticated service.'],
      ['source','command("AT+SEND=42",b);\n    return has(b,"+ACK:42");','Submit a constant practice record through the local UART fixture, then check for its expected acknowledgement substring. The return is the Boolean response check; the actual accepted-record list is separate model state.']
    ],
    prediction:'Predict Observed command log, Accepted practice records and Returned ACK flag. Build & run; make the exact displayed invalid-token challenge edit and observe rejection. This deliberately local acceptance/rejection example establishes neither real authentication nor secure transport or server delivery.'
  },
  'telemetry-interruption':{
    snippets:[
      ['source','uart_init();char b[96];unsigned pending=42;','Keep an illustrative pending record value in a local variable. The record is not a durable queue; resetting or ending a program does not persist it.'],
      ['source','if(has(b,"+ACK:42"))pending=0;\n    return pending;','Clear pending only when the toy expected ACK substring is found. The fixture drops the submission so the starter returns the retained record. The challenge changes the returned representation to a Boolean, not the storage or send logic.']
    ],
    prediction:'Predict Accepted practice records, Returned record or pending flag and Simulated registration during the scripted interruption. Build & run, then change only the return to the pending nonzero test. Does the actual accepted list change? No real server, delivery or durable retry queue is verified.'
  },
  'station-sensor':{
    snippets:[
      ['source','uart_init();unsigned raw=sample(0);','Prepare UART, then use the earlier ADC one-shot helper to capture channel 0. The virtual slider supplies an ideal input code; the returned raw count is not millivolts.'],
      ['source',"if(raw>=2000)put('H');else put('L');\n    return raw;",'Compare the raw integer with the inclusive threshold and send exactly one category character through the UART data register. The return remains the captured count, independent of which branch sends its byte.']
    ],
    prediction:'Select the default Synthetic ADC channel 0 count of 2500; predict ADC conversion code, UART TX category and Returned raw count. Build & run; try 1000 and restore 2500. Raise the threshold to 3000 for the challenge. Actual physical ADC and UART loopback remain unverified.'
  },
  'station-storage':{
    snippets:[
      ['source','unsigned raw=sample(0),quantized=raw/16;','Capture a twelve-bit ADC code, then divide by 16 to reduce it to one byte (0–255). Integer division drops the remainder; dividing by 32 instead produces a coarser code with fewer distinct levels.'],
      ['source','spi_init();select_device();xfer(2);xfer(9);xfer(quantized);deselect_device();','Select the volatile SPI memory fixture, issue WRITE command 2, address 9 and quantized byte, then release chip select to complete the transaction.'],
      ['source','select_device();xfer(3);xfer(9);unsigned readback=xfer(0);deselect_device();\n    return readback;','Start a separate READ command at the same address, transmit a dummy byte to clock in the reply, and return that actual readback. This is not durable storage or physical SPI qualification.']
    ],
    prediction:'For the prepared input code 2080, predict ADC conversion code, Completed SPI transactions and Readback value. Build & run; change only the divisor to 32. Does the ADC count or number of completed transfers change? No voltage or storage durability is measured.'
  },
  'station-location':{
    snippets:[
      ['source','station_state[RAW]=sample(0);\n    station_state[PENDING]=1;','Acquire one actual ADC conversion and reserve the one-slot pending record. The raw sample remains in SRAM even if a fix is unavailable.'],
      ['source','uart_init();station_state[UTC]=fix_seconds(b);','Read a checksum-valid prepared RMC frame with active status and valid UTC digits/ranges. A void/damaged fix stops before transmission; no coordinates are sent.'],
      ['source','record=(station_state[RAW]/16)*100000+station_state[UTC];','Pack a quantized sample and seconds since midnight into one numeric record. With 2080 counts and UTC 43200 the value is 13043200, within the fixture’s eight-digit bound.'],
      ['source','for(i=0;i<4;i++)store_byte(i,(record>>(8*i))&255);\n    for(i=0;i<4;i++)readback|=load_byte(i)<<(8*i);','Write four bytes to volatile SPI SRAM, then read back four separate bytes. The recovered value, not the original computed value, is submitted only after comparison.'],
      ['source','for(attempt=0;attempt<3;attempt++){','Bound registration/submission attempts. First registration searches, second registers but SEND fails; third registers and acknowledges. Reduce the bound to two to retain the record.'],
      ['source','if(acknowledged(b,readback)){\n            station_state[PENDING]=0;station_state[STATUS]=4;return 1;','Only an exact ACK for the read-back number clears the pending flag. This is an educational local reply, not secure delivery or durable storage.']
    ],
    prediction:'Predict ADC conversion code (2080), Stored UTC seconds, SPI readback record, Completed SPI transactions, Pending flag (1 = retained), SEND attempts and Final station status. Build & run; compare Observed practice commands, Accepted practice records and Returned ACK flag. Reduce the bound to two; the same record remains pending after interruption. Change the ADC control to see a new record; restore 2080 for the challenge.'
  }
};
