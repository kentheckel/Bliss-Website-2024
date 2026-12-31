// Build a self-contained Deno upload from the same save codec shipped to browsers.
// Run from the repository root. Only upload the files named in the manifest.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const input='supabase/functions/wikitcg-live-exchange';
const output='.context/exchange';
const codec='games/odd-atlas/save-codec.js';
const files=['index.ts','collector.ts','friend-trades.ts','museum.js','owl.js',
  'press.js','sealed.js','snapshots.js','social.js','swap.js','pack-catalog.json',
  'prices.json','save-codec.js'];
mkdirSync(output,{recursive:true});
for(const name of files){
  let content=readFileSync(name==='save-codec.js'?codec:join(input,name),'utf8');
  if(name==='snapshots.js'){
    const reference="'../../../"+codec+"'";
    if(!content.includes(reference))throw Error('Unexpected save codec reference');
    content=content.replace(reference,"'./save-codec.js'");
  }
  writeFileSync(join(output,name),content);
}
writeFileSync('.context/exchange-manifest.json',JSON.stringify(files));
console.log('Staged '+files.length+' files in '+output);
