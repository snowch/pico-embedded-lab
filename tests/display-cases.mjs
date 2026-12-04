// Independent expected records used by WASM and native GCC checks.
export const displayCases=[
 {name:'zero bar',edit:['barWidth=32','barWidth=0'],fixture:{oledPresent:true,i2cPresent:false},expected:{result:1,displayOn:true,displayPixels:0,displayWrites:1024,i2cTransactions:11},width:0},
 {name:'maximum width',edit:['barWidth=32','barWidth=112'],fixture:{oledPresent:true,i2cPresent:false},expected:{result:1,displayOn:true,displayPixels:1792,displayWrites:1024,i2cTransactions:11},width:112},
 {name:'single bit per byte',edit:[')?255:0',')?1:0'],fixture:{oledPresent:true,i2cPresent:false},expected:{result:1,displayOn:true,displayPixels:64,displayWrites:1024,i2cTransactions:11},width:32,byte:1},
 {name:'display off preserves written RAM',edit:['show[]={0x00,0xaf}','show[]={0x00,0xae}'],fixture:{oledPresent:true,i2cPresent:false},expected:{result:1,displayOn:false,displayPixels:512,displayWrites:1024,i2cTransactions:11},width:32},
 {name:'width rejected',edit:['barWidth=32','barWidth=113'],fixture:{oledPresent:true,i2cPresent:false},expected:{result:0,displayOn:false,displayPixels:0,displayWrites:0,i2cTransactions:0}},
 {name:'wrong address',edit:['oled_init(0x3d)','oled_init(0x3c)'],fixture:{oledPresent:true,i2cPresent:false},expected:{result:0,displayOn:false,displayPixels:0,displayWrites:0,i2cTransactions:0,i2cAbort:true}},
 {name:'missing OLED',fixture:{oledPresent:false,i2cPresent:false},expected:{result:0,displayOn:false,displayPixels:0,displayWrites:0,i2cTransactions:0,i2cAbort:true}}
];
export function expectedFrame(width,byte=255){
  const b=new Uint8Array(1024);
  for(let page=3;page<=4;page++)b.fill(byte,page*128+16,page*128+16+width);
  return b;
}
