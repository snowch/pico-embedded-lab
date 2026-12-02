import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
test('sister course fonts, header and CodeMirror bundle are exact pinned assets',async()=>{
  const manifest=(await readFile('tools/shared-ui.sha256','utf8')).trim().split('\n');
  assert.ok(manifest.length>=10);
  for(const row of manifest){const [sha,path]=row.split(/\s+/);assert.equal(createHash('sha256').update(await readFile(path)).digest('hex'),sha,path);}
});
