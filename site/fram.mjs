// Bounded MB85RC256V functional protocol: two address bytes, sequential
// data, and explicit pointer + repeated START reads. No electrical timing,
// WP-high, device-ID, implicit current-address read or power-fail model.
export class Fram {
  constructor(image=[]){
    this.bytes=new Uint8Array(32768).fill(255);
    this.bytes.set(image);
    this.writes=0;this.reads=0;
    this.cancel();
  }
  cancel(){this.phase=0;this.pointer=0;}
  command(v){
    const read=!!(v&0x100),restart=!!(v&0x400),stop=!!(v&0x200),byte=v&255;
    let result;
    if(read){
      if(restart?this.phase!==2:this.phase!==3)throw Error('FRAM read requires two-byte pointer and repeated START');
      this.phase=3;result=this.bytes[this.pointer];this.reads++;
      this.pointer=(this.pointer+1)&32767;
    }else{
      if(restart||this.phase===3)throw Error('Unsupported FRAM write framing');
      if(this.phase===0){
        if(byte>127)throw Error('FRAM address high bit must be zero');
        this.pointer=byte<<8;this.phase=1;
      }else if(this.phase===1){this.pointer|=byte;this.phase=2;}
      else{this.bytes[this.pointer]=byte;this.pointer=(this.pointer+1)&32767;this.writes++;}
    }
    if(stop)this.cancel();
    return result;
  }
}
