import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('all learner routes resolve the local original favicon under the Pages prefix',()=>{
  const svg=readFileSync('site/favicon.svg');
  assert.match(svg.toString(),/viewBox="0 0 32 32"/);
  assert.ok(svg.length<2048);
  assert.doesNotMatch(svg.toString(),/<script|https?:\/\/(?!www\.w3\.org\/2000\/svg)/i);
  for(const path of ['','course/','assembly/','arm/','firmware/','coverage/']){
    const html=readFileSync('site/'+path+'index.html','utf8');
    const [,href]=html.match(/<link rel="icon" type="image\/svg\+xml" href="([^"]+)">/);
    assert.equal(new URL(href,'https://snowch.github.io/pico-embedded-lab/'+path+'?lab=example').pathname,'/pico-embedded-lab/favicon.svg');
  }
});
