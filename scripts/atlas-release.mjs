// Validate the static output against the install manifest before it can
// replace the previous offline edition. No browser account or network access.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';

const root=new URL('../public/games/odd-atlas/',import.meta.url);
const worker=readFileSync(new URL('sw.js',root),'utf8');
const paths=runInNewContext(worker+'\nfiles;',{
  URL,self:{registration:{scope:'https://game.invalid/games/odd-atlas/'},addEventListener(){}}
});
const assets=new Set([...paths.map(path=>path==='./'?'index.html':path),'sw.js']);
for(const file of ['save-codec.js','data/open-stacks.js','open-stacks.js'])
  assert.ok(assets.has(file),'Incomplete WikiTCG worker: '+file);
const hash=createHash('sha256');
for(const path of [...assets].sort()){
  const url=new URL(path,root);
  assert.ok(url.href.startsWith(root.href));
  const bytes=readFileSync(url);
  assert.ok(bytes.length>0,'Empty game asset: '+path);
  hash.update(path+'\0'+bytes.length+'\0').update(bytes);
}
console.log('WikiTCG offline assets',assets.size,'SHA256',hash.digest('hex'));

if(process.env.VERCEL_ENV==='preview'){
  // Exercise full-size saves and both sides of the new transport on the build
  // host with synthetic credentials and isolated in-memory dependencies.
  const stdout=execFileSync(process.execPath,['--test','--test-reporter=tap',
    'tests/odd-atlas-capacity.test.js','tests/wikitcg-compact-exchange.test.js',
    'tests/wikitcg-social-wire.test.js'],{encoding:'utf8',env:{TZ:'UTC'},timeout:90000});
  for(const line of stdout.split('\n')){
    if(/^# (?:\{"subjects"|(?:tests|pass|fail|skipped) \d+)/.test(line))console.log('WikiTCG',line);
  }
}

const {verifyPackPhotos}=await import('./verify-pack-photos.mjs');
console.log('WikiTCG credited cover photographs',verifyPackPhotos(root,assets));
