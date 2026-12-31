// One row per base card. Only proof-art.mjs results count as observations.
// Earlier Commons metadata and decoded candidate URLs do not prove page use.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {catalog,loadGame} from './art-catalog.mjs';

const folder=resolve(process.argv[2]),out=resolve(process.argv[3]||resolve(folder,'report'));
const ctx=loadGame(),atlas=ctx.OddWorldAtlas;
function results(mode){
  const path=resolve(folder,'article-'+mode+'.jsonl');
  return new Map(existsSync(path)?readFileSync(path,'utf8').split('\n').filter(Boolean).map(s=>JSON.parse(s)):[]);
}
const online=results('online'),offline=results('offline');
if(!online.size&&!offline.size)throw Error('Run proof-art.mjs for the current article layout first');

function status(result){
  if(!result)return 'Not checked';
  if(result.text){
    const text=result.lead?'Article text':'Article text (lead missing)';
    return result.error?text+' · '+result.error:text;
  }
  if(result.error)return result.error;
  if(result.width>0&&result.height>0)return result.source+' · decoded';
  return 'Incomplete check';
}
// Quote spreadsheet formula prefixes and CSV delimiters, including in Commons filenames.
function csv(value){
  const str=String(value??'').replace(/[\r\n\t]+/g,' ');
  return '"'+(/^[ ]*[=+@-]/.test(str)?"'":'')+str.replaceAll('"','""')+'"';
}
const headers=['Tier','Catalog','Card ID','Article','Category','Filename hint (unverified)',
  'Supplement hint (unverified)','Bundled base asset','Online result','Offline result',
  'Observed file or source','Credit','License'];
const table=[headers],tiers=new Map();
for(const card of catalog(ctx)){
  const local=card.local||atlas.localArt(card)?.src;
  const network=online.get(card.id),saved=offline.get(card.id);
  const observed=network?.src?network:saved;
  table.push([card.tier,card.core?'Original':'Expansion',card.id,card.title,card.category,
    card.hint,ctx.OddArtSupplements?.[card.id],local,status(network),status(saved),
    observed?.url||observed?.src,observed?.credit,observed?.license]);
  const tier=tiers.get(card.tier)||{tier:card.tier,cards:0,onlineDecoded:0,onlineText:0,
    onlineUnchecked:0,offlineDecoded:0,offlineText:0,offlineUnchecked:0,retry:0};
  tier.cards++;
  for(const [mode,result] of [['online',network],['offline',saved]]){
    if(result?.text)tier[mode+'Text']++;
    else if(result?.width>0&&result.height>0)tier[mode+'Decoded']++;
    else tier[mode+'Unchecked']++;
  }
  if(network?.error||saved?.error)tier.retry++;
  tiers.set(card.tier,tier);
}
mkdirSync(out,{recursive:true});
const path=resolve(out,'card-article-media-audit.csv');
writeFileSync(path,'\uFEFF'+table.map(row=>row.map(csv).join(',')).join('\n')+'\n');
console.table([...tiers.values()]);
console.log('Retries overlap the text and unchecked counts. Bundled files are not rechecked against live pages.');
console.log('Base cards only. Wrote',path);
