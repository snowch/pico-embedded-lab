// Generate a content-addressed manifest from the exact prepared site release.
// Corresponding-source archives are intentionally not part of the offline runtime.
import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,relative} from 'node:path';
const root='site',files=[];
async function visit(dir){
  for(const e of await readdir(dir,{withFileTypes:true})){
    const path=join(dir,e.name),name=relative(root,path).replaceAll('\\','/');
    if(name==='sources'||name==='release-manifest.js'||name==='sw.js'||name.endsWith('.cjs'))continue;
    if(e.isDirectory())await visit(path);
    else if(e.isFile())files.push(name);
  }
}
await visit(root);files.sort();
const assets={};let total=0;
for(const name of files){const b=await readFile(join(root,name));total+=b.length;assets[name]='sha256-'+createHash('sha256').update(b).digest('base64');}
// Include service worker logic in the release version; changing caching semantics creates a new cache.
const version=createHash('sha256').update(JSON.stringify(assets)).update(await readFile(join(root,'sw.js'))).digest('hex').slice(0,24);
await writeFile(join(root,'release-manifest.js'),'self.RELEASE='+JSON.stringify({version,total,assets})+';\n');
console.log('Offline release '+version+': '+files.length+' assets, '+Math.ceil(total/1024/1024)+' MiB');
