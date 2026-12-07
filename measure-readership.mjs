import fs from 'node:fs';
import {setTimeout as pause} from 'node:timers/promises';
const list=JSON.parse(fs.readFileSync('subjects.json','utf8'));
const counts={};let next=0,blockedUntil=0;
async function measure(title){
 const url='https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia.org/all-access/user/'+encodeURIComponent(title.replaceAll(' ','_'))+'/monthly/20251201/20261130';
 for(let attempt=0;attempt<12;attempt++){
   await pause(Math.max(0,blockedUntil-Date.now()));
   try{
     const r=await fetch(url,{headers:{'User-Agent':'WikiTCG/1.0 (https://www.antisocialfriendsclub.com/games/odd-atlas/; annual readership)'},signal:AbortSignal.timeout(25000)});
     if(r.status===404)return null;
     if(r.status===429){blockedUntil=Math.max(blockedUntil,Date.now()+1000*(Number(r.headers.get('retry-after'))||60));continue}
     if(!r.ok)throw Error('HTTP '+r.status);
     const {items}=await r.json();return items.length?items.reduce((s,x)=>s+x.views,0):null;
   }catch(e){if(attempt===11)throw e;await pause(1000*(attempt+1))}
 }
 throw Error('Rate-limited: '+title);
}
async function worker(){
 while(next<list.length){
  const [id,title]=list[next++];counts[id]=await measure(title);
  if(Object.keys(counts).length%500===0)console.log('Measured',Object.keys(counts).length,'of',list.length);
  await pause(400);
 }
}
await Promise.all(Array.from({length:4},worker));
if(Object.values(counts).filter(Number.isSafeInteger).length<list.length*.97)throw Error('Insufficient coverage');
fs.writeFileSync('games/odd-atlas/annual-readership.js','('+"function annualReadership(counts) {\n  const period='December 2025–November 2026';\n  const ranked=Object.entries(counts).filter(([,views])=>Number.isSafeInteger(views)&&views>=0).sort((a,b)=>b[1]-a[1]);\n  const percentiles=[.01,.04,.10,.18,.28,.40,.55,.70,.85];\n  const positions=new Map();\n  let lastViews=-1, rank=0;\n  for(let i=0;i<ranked.length;i++){\n    const [id,views]=ranked[i];\n    if(views!==lastViews)rank=i+1;\n    lastViews=views;\n    const band=percentiles.findIndex(cut=>rank<=Math.ceil(cut*ranked.length));\n    positions.set(id,{views,rank,tier:band<0?1:10-band});\n  }\n  window.WikiAnnualCount=ranked.length;\n  for(const card of window.ODD_CARDS){\n    const id=String(card.atlas?.qid||card.id).toUpperCase();\n    const metric=positions.get(id);\n    if(!metric)continue;\n    card.readership=metric.views;\n    card.readershipPeriod=period;\n    card.readershipRank=metric.rank;\n    if(card.source==='story'||card.source==='mastery')continue;\n    card.popularityTier=metric.tier;\n    card.originalRarity=card.rarity;\n    card.rarity='Tier '+metric.tier;\n    if(card.atlas){\n      card.atlas.poolTier=card.atlas.tier;\n      card.atlas.tier=metric.tier;\n    }\n  }\n}"+')('+JSON.stringify(counts)+');\n');