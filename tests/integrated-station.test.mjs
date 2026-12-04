import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lessons,observe,matches} from '../site/course/lessons.mjs';
import {buildCourse} from './c-fixture.mjs';
import {physicalSource} from '../site/course/build-physical.mjs';
import {stationCases} from './station-cases.mjs';
const l=lessons.find(l=>l.id==='station-location');
for(const c of stationCases)test('integrated station: '+c.name,async()=>{
  const source=c.sourceEdit?l.source.replace(...c.sourceEdit):l.source;
  const {machine}=await buildCourse(source,'','',l.machine,l.id);
  machine.bus.devices.configure(c.fixture);machine.run(l.budget);
  const o=observe(machine);
  assert.equal(machine.pc,machine.holdAddress,c.name+' completed rather than budget stop');
  assert.ok(matches(o,c.expected),JSON.stringify({expected:c.expected,actual:o}));
  assert.deepEqual(machine.bus.devices.modem.telemetry,c.telemetry);
  if(o.spiTransactions===8){
    const count=c.fixture.adc[0],utc=o.stationUtc;
    const expected=Math.floor(count/16)*100000+utc;
    const bytes=machine.bus.devices.spi.mem.slice(0,4);
    assert.equal(new DataView(bytes.buffer).getUint32(0,true),expected,'real modeled SRAM bytes');
  }
});
test('same station body uses actual SDK SPI and ADC with local replay only in candidate',()=>{
  const source=physicalSource(l.id,l.source);
  assert.match(source,/Offline physical CPU replay/);
  assert.match(source,/spi_write_read_blocking\(SPI/);
  assert.match(source,/select_device\(\);xfer\(2\);xfer\(0\);xfer\(addr\)/);
  assert.match(source,/select_device\(\);xfer\(3\);xfer\(0\);xfer\(addr\)/);
  assert.match(source,/pin=26;pin<=28;pin\+\+/);
  assert.match(source,/STATION1/);
  assert.match(source,/unsigned v=station_state\[i\]/);
  assert.doesNotMatch(source,/gpio_set_function\(0,2\)|uart_init\(\(void \*\)UART/);
});
