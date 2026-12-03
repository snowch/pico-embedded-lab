// GNU as requires a terminating line feed. Add only a missing final LF at
// the tool-file boundary; leave editor drafts, CRLF and internal bytes alone.
export function withFinalNewline(source){
  if(typeof source!=='string')throw TypeError('Expected text source');
  return source.endsWith('\n')?source:source+'\n';
}
