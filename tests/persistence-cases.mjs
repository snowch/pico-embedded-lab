// Independent literal images for a five-byte [version, sequence, sample,
// checksum, commit] record. No expected values computed by learner code.
export const committed=[1,1,42,44,165,1,2,99,102,165];
export const incomplete=[1,1,42,44,165,1,2,99,102,0];
const erased=Array(10).fill(255);
const corrupt=[1,1,42,44,165,1,2,99,103,165];
const badVersion=[1,1,42,44,165,2,2,99,103,165];
const badSequence=[1,1,42,44,165,1,3,99,103,165];
const fixture={framPresent:true,i2cPresent:false};
const readonly=['mode=1','mode=0'];
export const persistenceCases=[
 {name:'starter',fixture,expected:{result:99,framWrites:12,framReads:10},bytes:committed},
 {name:'challenge',fixture,edit:['commitNew=1','commitNew=0'],expected:{result:42,framWrites:11,framReads:10},bytes:incomplete},
 {name:'read-only blank',fixture,edit:readonly,expected:{result:65534,framWrites:0,framReads:10},bytes:erased},
 ...[['read-only committed',committed,99],['read-only incomplete',incomplete,42],['read-only bad checksum',corrupt,42],['read-only bad version',badVersion,42],['read-only bad sequence',badSequence,42]].map(([name,bytes,result])=>({name,fixture:{...fixture,framImage:bytes},edit:readonly,expected:{result,framWrites:0,framReads:10},bytes})),
 {name:'absent device',fixture:{...fixture,framPresent:false},expected:{result:65535,framReads:0,framWrites:0,i2cAbort:true},bytes:erased}
];
