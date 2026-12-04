// Independent sample-index expectations for native and WASM executions.
export const capturePattern=n=>Array.from({length:32},(_,i)=>Math.floor(i/n)%2);
const ok=(edges)=>({result:edges,captureCount:32,captureEdges:edges,captureMismatch:0,captureStatus:1});
const mismatch={result:0,captureCount:32,captureEdges:0,captureMismatch:16,captureStatus:2};
const stop=status=>({result:0xffffffff,captureCount:0,captureEdges:0,captureMismatch:0,captureStatus:status});
export const captureCases=[
 {name:'one sample per level',edit:['runLength=4','runLength=1'],expected:ok(31),bits:capturePattern(1)},
 {name:'full-length low level',edit:['runLength=4','runLength=32'],expected:ok(0),bits:capturePattern(32)},
 {name:'invalid zero run length',edit:['runLength=4','runLength=0'],expected:stop(4),bits:[]},
 {name:'invalid large run length',edit:['runLength=4','runLength=33'],expected:stop(4),bits:[]},
 {name:'missing link',fixture:{captureLoopback:false},expected:mismatch,bits:Array(32).fill(0)},
 {name:'isolated source pad',edit:['4*15)=0x56','4*15)=0x156'],expected:mismatch,bits:Array(32).fill(0)},
 {name:'missing PUSH times out',pioEdit:['push block','pull block'],expected:stop(3),bits:[]}
];
