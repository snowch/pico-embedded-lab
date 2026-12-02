import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {build} from './build-fixture.mjs';
import {BoardMachine} from '../site/board-machine.mjs';
import {RESETS,IO_BANK0,PADS_BANK0,SIO} from '../site/board-bus.mjs';
import {ADC,PWM,UART0,I2C0,SPI0,ADC_RESET,PWM_RESET,UART_RESET,I2C_RESET,SPI_RESET} from '../site/peripherals.mjs';
const root=new URL('../.reference-sdk/src/rp2350/hardware_regs/include/hardware/regs/',import.meta.url);
const hdr=n=>readFile(new URL(n+'.h',root),'utf8');
const [map,reset,adc,pwm,uart,i2c,spi]=await Promise.all(['addressmap','resets','adc','pwm','uart','i2c','spi'].map(hdr));
const macro=(s,name)=>{const m=s.match(new RegExp('^#define\\s+'+name+'\\s+_u\\((0x[0-9a-f]+)\\)','mi'));assert.ok(m,name);return Number(m[1]);};
async function fresh(){return build('.text\n.globl main\nmain: j main',BoardMachine);}
test('SDK peripheral addresses/reset masks and reset-value comparison',async()=>{
  const m=await fresh();
  for(const [name,base,mask] of [['ADC',ADC,ADC_RESET],['PWM',PWM,PWM_RESET],['UART0',UART0,UART_RESET],['I2C0',I2C0,I2C_RESET],['SPI0',SPI0,SPI_RESET]]){
    assert.equal(base,macro(map,name+'_BASE'));assert.equal(mask,macro(reset,'RESETS_RESET_'+name+'_BITS'));
    assert.throws(()=>m.memory(base,4),/held in reset/);
    m.memory(RESETS+0x3000,4,true,mask);
  }
  for(const [base,header,name] of [[ADC,adc,'ADC_CS'],[ADC,adc,'ADC_RESULT'],[PWM,pwm,'PWM_CH0_DIV'],[PWM,pwm,'PWM_CH0_TOP'],[UART0,uart,'UART_UARTFR'],[UART0,uart,'UART_UARTCR'],[I2C0,i2c,'I2C_IC_CON'],[I2C0,i2c,'I2C_IC_TAR'],[SPI0,spi,'SPI_SSPSR']])
    assert.equal(m.memory(base+macro(header,name+'_OFFSET'),4),macro(header,name+'_RESET'));
});
test('ADC conversion ready after modeled ticks, limits and reset',async()=>{
  const m=await fresh();m.bus.devices.configure({adc:[4095,0,1024,0,876]});
  m.memory(RESETS+0x3000,4,true,ADC_RESET);
  m.memory(ADC,4,true,5);assert.equal(m.memory(ADC,4)&0x100,0);
  m.run(3);assert.equal(m.memory(ADC,4)&0x100,0);
  m.run(1);assert.equal(m.memory(ADC+4,4),4095);
  assert.ok(m.memory(ADC,4)&0x100);
  assert.throws(()=>m.memory(ADC,4,true,9),/Unsupported ADC mode/);
  assert.throws(()=>m.memory(ADC,2,true,5),/width/);
  m.memory(RESETS+0x2000,4,true,ADC_RESET);m.memory(RESETS+0x3000,4,true,ADC_RESET);
  assert.equal(m.memory(ADC+4,4),0);
});
test('PWM actual modeled waveform responds to TOP, CC and divider',async()=>{
  const m=await fresh();m.memory(RESETS+0x3000,4,true,PWM_RESET|0x240);
  m.memory(IO_BANK0+0xcc,4,true,4);m.memory(PADS_BANK0+0x68,4,true,0x56);
  const slice=PWM+4*20;
  m.memory(slice+0x10,4,true,3);m.memory(slice+0xc,4,true,2<<16);m.memory(slice,4,true,1);
  const samples=[];for(let i=0;i<8;i++){m.step();samples.push(m.led);}
  assert.equal(samples.filter(Boolean).length,4);
  m.memory(PADS_BANK0+0x68,4,true,0x156);assert.equal(m.led,false);
  assert.throws(()=>m.memory(slice,4,true,3),/Only edge-aligned/);
});
test('UART, I2C, SPI reject unconfigured access instead of inventing results',async()=>{
  const m=await fresh();m.memory(RESETS+0x3000,4,true,UART_RESET|I2C_RESET|SPI_RESET);
  assert.throws(()=>m.memory(UART0,4,true,65),/requires enabled/);
  assert.throws(()=>m.memory(I2C0+0x10,4,true,0),/I2C disabled/);
  assert.throws(()=>m.memory(SPI0+8,4,true,3),/SPI requires/);
});
