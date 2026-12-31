// One row per game identity, including records with no prefilled filename.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {baseline,catalog,checkpoints,loadGame,norm} from './art-catalog.mjs';

const folder=resolve(process.argv[2]),out=resolve(process.argv[3]||'docs');
const db=checkpoints(folder),ctx=loadGame(),atlas=ctx.OddWorldAtlas;
function results(name){
  return new Map(readFileSync(folder+'/'+name+'.jsonl','utf8').trim().split('\n')
    .filter(Boolean).map(s=>JSON.parse(s)).map(([id,w,h])=>[id,w>0&&h>0]));
}
const online=results('decoded'),offline=results('offline');
// Quote spreadsheet formula prefixes and CSV delimiters, including in Commons filenames.
function csv(value){
  const str=String(value??'').replace(/[\n\t]+/g,' ');
  return '"'+(/^[ ]*[=+@-]/.test(str)?"'":'')+str.replaceAll('"','""')+'"';
}
const headers=['Tier','Catalog','Card ID','Article','Category','Before','After','File or illustration','License or credit','Network check','Offline check'];
const table=[headers],tiers=new Map();
for(const card of catalog(ctx)){
  const base=baseline(card,db,atlas.acceptsArt);
  const local=atlas.localArt(card);
  const extra=ctx.OddArtSupplements[card.id];
  const file=extra?db.commons.get(norm(extra)):base.file;
  if(extra&&!atlas.acceptsArt(file))throw Error('Recheck supplement '+card.id);
  const prior={local:'Bundled',commons:'Commons','no-file':'No image returned',rejected:'No eligible Commons file'}[base.status];
  const method=base.status==='local'?'Existing local':local?'New local':extra?'New Commons':file?'Existing Commons':'Category illustration';
  const network=local||card.local?'Local':!file?'No matching file':!online.has(card.id)?'Metadata only':online.get(card.id)?'Decoded':'Retry pending';
  const source=card.local || local?.src || file?.title || 'WikiTCG';
  table.push([card.tier,card.core?'Original':'Expansion',card.id,card.title,card.category,prior,method,source,
    local?.license || file?.license || (!card.local?'Category illustration':''),network,offline.get(card.id)?'Decoded':'Check required']);
  const tier=tiers.get(card.tier)||{tier:card.tier,original:0,expansion:0,existing:0,bundled:0,commons:0,category:0,pending:0};
  tier[card.core?'original':'expansion']++;
  tier[method.startsWith('Existing')?'existing':local?'bundled':extra?'commons':'category']++;
  if(network==='Retry pending')tier.pending++;
  tiers.set(card.tier,tier);
  if(!offline.get(card.id))throw Error('Offline decode missing for '+card.id);
}
mkdirSync(out,{recursive:true});
writeFileSync(out+'/card-art-audit.csv','\uFEFF'+table.map(row=>row.map(csv).join(',')).join('\n')+'\n');
console.table([...tiers.values()]);
for(const scope of ['Original','Expansion']){
  const subset=table.filter(row=>row[1]===scope);
  const counts=i=>Object.fromEntries([...new Set(subset.map(row=>row[i]))].map(key=>[key,subset.filter(row=>row[i]===key).length]));
  console.log(scope,subset.length,counts(6),counts(9));
}
