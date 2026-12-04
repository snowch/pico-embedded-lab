// Bounded SSD1306 GDDRAM teaching subset (128x64, I2C write-only).
// Datasheet Rev 1.1 §§8.1.5, 10.1.3–5. Not a panel, electrical or timing model.
const fixed=new Map([[0xd5,0x80],[0xa8,0x3f],[0xd3,0],[0x8d,0x14],[0xda,0x12],[0x81,0xcf],[0xd9,0xf1],[0xdb,0x20]]);
const noArgs=new Set([0xae,0xaf,0x40,0xa1,0xc8,0xa4,0xa6,0x2e]);
const fail=message=>{throw Error('Unsupported SSD1306 '+message);};
const popcount=b=>{let n=0;while(b){n+=b&1;b>>>=1;}return n;};
export class Ssd1306 {
  constructor(){this.ram=new Uint8Array(1024);this.on=false;this.horizontal=false;this.colStart=0;this.colEnd=127;this.pageStart=0;this.pageEnd=7;this.col=0;this.page=0;this.writes=0;this.cancel();}
  // Controller reset/disable ends a bus transaction, not the external RAM.
  cancel(){this.control=null;this.command=null;this.args=[];}
  write(byte){
    if(this.control===null){
      if(byte!==0&&byte!==0x40)fail('control byte (only Co=0 command/data streams)');
      this.control=byte;return;
    }
    if(this.control===0x40){
      if(!this.horizontal)fail('data before horizontal addressing mode');
      this.ram[this.page*128+this.col]=byte;this.writes++;
      if(this.col===this.colEnd){this.col=this.colStart;this.page=this.page===this.pageEnd?this.pageStart:this.page+1;}else this.col++;
      return;
    }
    if(this.command===null){
      if(noArgs.has(byte)){if(byte===0xae||byte===0xaf)this.on=byte===0xaf;return;}
      if(!fixed.has(byte)&&![0x20,0x21,0x22].includes(byte))fail('command 0x'+byte.toString(16));
      this.command=byte;this.args=[];return;
    }
    this.args.push(byte);
    const cmd=this.command;
    if(this.args.length<(cmd===0x21||cmd===0x22?2:1))return;
    const [a,b]=this.args;
    if(fixed.has(cmd)){if(a!==fixed.get(cmd))fail('initialization parameter for 0x'+cmd.toString(16));}
    else if(cmd===0x20){if(a!==0)fail('addressing mode (horizontal only)');this.horizontal=true;}
    else if(cmd===0x21){if(!this.horizontal||a>127||b>127||a>b)fail('column range');this.colStart=this.col=a;this.colEnd=b;}
    else if(cmd===0x22){if(!this.horizontal||a>7||b>7||a>b)fail('page range');this.pageStart=this.page=a;this.pageEnd=b;}
    this.command=null;this.args=[];
  }
  end(){if(this.control===null||this.command!==null)fail('incomplete transaction');this.cancel();}
  snapshot(){return {on:this.on,writes:this.writes,setBits:this.ram.reduce((n,b)=>n+popcount(b),0),ram:Array.from(this.ram)};}
}
