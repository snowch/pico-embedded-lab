import {test} from 'node:test';
import assert from 'node:assert/strict';
import {serializeProject,parseProject} from '../site/course/project.mjs';
import {lessons} from '../site/course/lessons.mjs';
test('all canonical projects round-trip actual source and valid virtual inputs',()=>{
  for(const l of lessons){
    const draft={source:l.source,assembly:l.assembly??'',pio:l.pio??'',input:l.inputLevel?'high':'low',adc:l.fixture?.adc?.[0]??2048,...(l.scope?{scopeWave:'triangle'}:{})};
    assert.deepEqual(parseProject(serializeProject(l.id,draft)),{lesson:l.id,...draft});
  }
});
test('invalid projects fail before any editor mutation',()=>{
  const valid=JSON.parse(serializeProject('c-return',{source:'int main(){return 1;}',assembly:'',pio:'',input:'low',adc:0}));
  for(const p of [{...valid,schema:'bad'},{...valid,lesson:'bad'},{...valid,source:''},{...valid,source:'a'.repeat(65537)},{...valid,adc:4096},{...valid,pio:'set pins,1'}])assert.throws(()=>parseProject(JSON.stringify(p)));
  assert.throws(()=>parseProject('not JSON'));
});
