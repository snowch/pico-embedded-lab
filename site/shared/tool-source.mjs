// GNU as requires a terminating line feed. Add only a missing final LF at
// the tool-file boundary; leave editor drafts, CRLF and internal bytes alone.
export function withFinalNewline(source){
  if(typeof source!=='string')throw TypeError('Expected text source');
  return source.endsWith('\n')?source:source+'\n';
}

// Track rejection at the actual WASM factory boundary, before build helpers
// wrap exceptions into learner-facing diagnostic strings. Do not classify
// a nonzero compiler exit or source validation error as infrastructure failure.
export function trackToolFactories(factories,onFailure){
  return Object.fromEntries(Object.entries(factories).map(([name,factory])=>[
    name,typeof factory==='function'?async (...args)=>{
      try{return await factory(...args);}
      catch(error){onFailure(name);throw error;}
    }:factory
  ]));
}
