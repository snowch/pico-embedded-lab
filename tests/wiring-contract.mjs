// Independent expected pin/connection inventory from manufacturer documents;
// see docs/hardware-authoring-qualification.md. Not generated from UI metadata.
const button=[
 ['3V3(OUT)','36','Button contact 1'],['Button contact 2','—','1 kΩ resistor → GPIO3, physical pin 5'],
 ['GPIO3','5','10 kΩ resistor → GND, physical pin 3'],['GND','3','10 kΩ resistor return']
];
const leds=n=>['1','2','4','5'].slice(0,n).map((pin,i)=>['GPIO'+i,pin,'330 Ω → LED '+(i+1)+' anode; cathode → GND pin 3']);
const pots=n=>['31','32','34'].slice(0,n).flatMap((pin,i)=>[
 ['3V3(OUT)','36','Potentiometer '+(i+1)+' outer terminal'],['AGND','33','Potentiometer '+(i+1)+' other outer terminal'],
 ['ADC'+i+' / GPIO'+(26+i),pin,'Potentiometer '+(i+1)+' wiper through 1 kΩ']
]);
const uart=[['UART0 TX / GPIO0','1','1 kΩ resistor → GPIO1 header pin 2'],['UART0 RX / GPIO1','2','Resistor from GPIO0']];
const i2c=[
 ['I2C0 SDA / GPIO4','6','TMP102 SDA pin 6 plus 4.7 kΩ to 3V3'],['I2C0 SCL / GPIO5','7','TMP102 SCL pin 1 plus 4.7 kΩ to 3V3'],
 ['3V3(OUT)','36','TMP102 V+ pin 5, both pull-ups'],['GND','8','TMP102 GND pin 2 and ADD0 pin 4'],
 ['Supply bypass','—','10 nF between V+ pin 5 and GND pin 2'],['ALERT','—','TMP102 pin 3 not connected']
];
const spi=[
 ['SPI0 RX / GPIO4','6','23K256 SO pin 2'],['SPI0 CS / GPIO5 (SIO)','7','23K256 CS pin 1 plus 10 kΩ to 3V3'],
 ['SPI0 SCK / GPIO6','9','23K256 SCK pin 6'],['SPI0 TX / GPIO7','10','23K256 SI pin 5'],
 ['3V3(OUT)','36','23K256 VCC pin 8 and HOLD pin 7, CS pull-up'],['GND','8','23K256 VSS pin 4'],
 ['Supply bypass','—','100 nF between VCC pin 8 and VSS pin 4'],['NC','—','23K256 pin 3 not connected']
];
const scope=[['PWM7B / GPIO15','20','1 kΩ → junction at GPIO26'],['ADC0 / GPIO26','31','Junction of 1 kΩ and 2.2 kΩ'],['AGND','33','2.2 kΩ from ADC junction']];
const stationPot=[['3V3(OUT)','36','Pot outer terminal'],['AGND','33','Pot other outer terminal'],['ADC0 / GPIO26','31','Pot wiper through 1 kΩ']];
export const wired={
 'button-c':button,counter:leds(4),'traffic-state':leds(3),'adc-one-shot':pots(2),'adc-scale':pots(1),'photo-threshold':pots(1),
 'uart-terminal':uart,'i2c-sensor':i2c,'i2c-nack':i2c,'i2c-display':[['I2C0 SDA / GPIO4','6','OLED STEMMA QT SDA'],['I2C0 SCL / GPIO5','7','OLED STEMMA QT SCL'],['3V3(OUT)','36','OLED STEMMA QT V+ (VIN)'],['GND','8','OLED STEMMA QT GND']],'fram-log':[['I2C0 SDA / GPIO4','6','FRAM SDA'],['I2C0 SCL / GPIO5','7','FRAM SCL'],['3V3(OUT)','36','FRAM VCC'],['GND','8','FRAM GND, A0, A1, A2 and WP']],'spi-read':spi,'spi-log':spi,'pio-input':button,'pio-capture':[['GPIO15 (SIO output)','20','1 kΩ resistor → GPIO3, physical pin 5'],['GPIO3 (passive input)','5','Resistor from GPIO15; internal pull-down']],'scope-buffer':pots(3),
 'scope-poll':scope,'scope-dma':scope,'station-sensor':[...uart,...stationPot],'station-storage':[...spi,...stationPot],'station-location':[...spi,...stationPot],'baseline:input':button
};
