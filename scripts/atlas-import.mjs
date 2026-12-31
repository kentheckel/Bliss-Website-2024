// Build Open Stacks offline from the pinned source selection. Selecting new
// input is explicit; a partial download cannot replace an installed edition.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import volumes from './atlas-volumes.mjs';
import {wrapper} from './folio-wrapper.mjs';
import {loadAtlas} from './atlas-fixture.mjs';

const here=new URL('./atlas-source/',import.meta.url);
const game=new URL('../games/odd-atlas/',import.meta.url);
const output=new URL('data/open-stacks.js',game);
const selected=new URL('selected.jsonl',here);
const read=file=>readFileSync(file,'utf8');
const input=name=>JSON.parse(read(new URL(name,here)));
const lines=file=>read(file).trim().split('\n').filter(Boolean).map(JSON.parse);
const number=n=>Number.isSafeInteger(n)&&n>0;
const normalize=title=>title.normalize('NFKC').replaceAll('_',' ').trim().replace(/\s+/g,' ').toLowerCase();
export const legacyFiles=['data/open-stacks.js','open-stacks.js'];
export function legacy(){return loadAtlas(new Map(),{skip:legacyFiles});}
// Keep this edition focused on general-audience subjects and avoid
// explicit or clinical photographs. Every photo is checked again at display.
const excluded=/\b(?:nude|nudity|topless\w*|naturism|porn\w*|erotic\w*|genital\w*|vagin\w*|penis|foreskin|hymen|breast\w*|ejaculation|prostitut\w*|sex\w*|tampon|menstrual|human reproductive|nipple|vulva|g-spot|chippendales|wet nurse|aphrodisiac|mammography|comfort women)\b/i;
const eligible=r=>/^Q[1-9]\d*$/.test(r.qid) && number(r.pageId) && number(r.revision) && number(r.listRevision) &&
  typeof r.source==='string' && r.source.startsWith('Wikipedia:Vital articles/Level 5/') &&
  Number.isSafeInteger(r.views) && r.views>=0 && typeof r.filename==='string' &&
  [r.title,r.summary,r.topic].every(s=>typeof s==='string' && s.trim() && !/[<>\u0000-\u001f]/.test(s)) &&
  !/^(list of |lists of |outline of |index of |category:|wikipedia:|template:)/i.test(r.title) &&
  !excluded.test([r.title,r.filename,r.summary].join(' ').replaceAll('_',' ')) &&
  r.title!=='Survey (human research)' && !/fictional character|fictional superhero|fictional supervillain/i.test(r.summary) &&
  !/disambiguation|wikimedia list article|wikimedia category/i.test(r.summary);

export function deduplicate(g,records){
  const ids=new Set(),titles=new Set(),pages=new Set();
  function remember(title,id,page){
    titles.add(normalize(title));
    if(id)ids.add(id.toLowerCase());
    if(page)pages.add(Number(page));
  }
  for(const c of g.ODD_CARDS)remember(c.article,g.OACampaignCollection.subjectKey(c),c.pageId||c.url?.match(/curid=(\d+)/)?.[1]);
  for(const r of input('legacy.json'))remember(r.canonical,r.qid,r.pageId);
  const result=[];
  for(const r of records){
    if(!eligible(r) || ids.has(r.qid.toLowerCase()) || titles.has(normalize(r.title)) || pages.has(r.pageId))continue;
    remember(r.title,r.qid,r.pageId);
    result.push(r);
  }
  return result;
}

// Keep the source selection independent of display-time review. An empty
// choice is an explicit instruction to render only the local illustration.
const art={...input('pilot-art.json'),...input('art-choices.json')};
const specimens=[
  ['mammals','Night Tracks','Follow the thylacine, the red fox and the giant otter.'],
  ['birds','Wingspan','From the Andean condor to the flightless kākāpō.'],
  ['reptiles','Sun Scales','Find sea turtles, desert lizards and prehistoric giants.'],
  ['fishes','Below the Tide','Look past the sharks for a leafy seadragon.'],
  ['insects','Under Glass','A close look at butterflies, beetles, bees and their kin.'],
  ['amphibians','Rain Chorus','Listen for frogs and toads, then look for newts and salamanders.']
];
// Slots refer only to the frozen pilot.json lists, never the changing catalog.
const notebooks=[
  ['Lost Worlds',[[0,4,6,7,14,17],[3],[0,4,5,8,12,20,21,23],[0,4,19],[],[10,16]]],
  ['Field Marks',[[1,3,8,9,14,15,20,23,24],[4,7,17,19],[14],[14,23],[0,11],[4,20,22]]],
  ['By the Water',[[6,13,21],[13,19,21,22],[2,3,9,13,19,24],[1,2,3,5,9,13,15],[17,24],[2,6,8,14,15]]],
  ['Small Wonders',[[9,10,11,12,22],[16],[11],[],[0,5,8,10,11,12,14,16,17,18,20,23],[1,5,14,24]]],
  ['Teeth and Talons',[[0,1,7,8,15,20],[0,2,4,15],[1,2,3,4,5,8,12,22],[0,2,3,6,14]]],
  ['Wings and Wingbeats',[[],[0,2,4,5,6,7,8,9,10,11,13,14,15,16,17,18,19,20,21,22,23,24],[0],[],[1,3,4,5,9,12,14]]],
  ['Strange Silhouettes',[[3,4,10,11,12,16,17],[0,3,12,22],[0,16,17,20],[7,10,16,21],[15,19,22],[2,5,10]]],
  ['A Study in Scales',[[],[],[1,2,3,6,7,9,10,11,13,14,15,16,17,18,19,22,24],[5,8,11,12,15,17,18],[1,9]]],
  ['Larger Than Life',[[4,6,13,16,17,23],[0,3,22],[3,4,8,12,15,23],[0,1,4,19],[3,21],[6,8,11,12]]],
  ['Earth, Air and Water',[[2,5,18,19,24],[6,9,11,18,24],[2,6,9,15,21],[8,11,12,17,18],[2,6,7,13,24],[3,7,9,13,23]]],
  ['The Naturalist’s Notebook',[[0,5,12,21,23],[1,4,10,17,23],[1,7,10,18,22],[0,10,20,22,24],[1,4,15,19,21],[0,1,12,18,19,21]]]
];

function pilot(records){
  const byName=new Map(records.map(r=>[r.title,r]));
  const packs=input('pilot.json').map((names,i)=>{
    const [slug,title,description]=specimens[i];
    const rows=names.map(name=>{
      const r=byName.get(name);
      if(!r || r.topic!=='Animals')throw Error('Missing verified animal: '+name);
      return r;
    });
    return {slug,title,description,category:'Animals',rows};
  });
  const decks=notebooks.map(([title,groups])=>[title,groups.flatMap((indices,i)=>indices.map(n=>packs[i].rows[n]))]);
  return {slug:'natural-history',title:'Natural History',packs,decks};
}

// Existing 30-day Discovery bands. No reranking of the annual legacy catalog.
const cutoffs=[0,2500,6500,14000,28000,55000,100000,200000,400000,1000000];
const cents=[5,8,12,20,35,65,120,250,800,5000];
export const grade=views=>cutoffs.findLastIndex(v=>views>=v)+1;
function compile({slug,title,packs,decks}){
  const chase=new Set();
  const best=rows=>rows.reduce((a,b)=>a.views>=b.views?a:b);
  const packByRow=new Map();
  for(const p of packs){
    if(p.rows.length<10)throw Error('Small pack '+p.title);
    for(const r of p.rows)packByRow.set(r,p.slug);
    chase.add(best(p.rows));
  }
  const books=decks.map(([title,rows])=>{
    const sources=new Set(rows.map(r=>packByRow.get(r)));
    if(sources.has(undefined)||sources.size<3||rows.length<20||new Set(rows).size!==rows.length)throw Error('Invalid checklist '+title);
    chase.add(best(rows));
    return [title,rows.map(r=>r.pageId)];
  });
  return {slug,title,packs:packs.map(({slug,title,description,category,rows})=>({
    slug,title,description,category,rows:rows.map(r=>{
      const tier=grade(r.views);
      return [r.pageId,r.qid,r.title,r.summary,art[r.qid]??r.filename,r.views,tier,cents[tier-1],Number(chase.has(r))];
    })
  })),books};
}

const slugify=s=>s.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const extras=11229;

function groupsFor(rows){
  const byTopic=new Map();
  const batches=volumes.map(([topic,title,category,rules])=>{
    const packs=rules.map(([name,pattern])=>({title:name,slug:slugify(name),pattern,category,topic,rows:[]}));
    byTopic.set(topic,packs);
    return {slug:slugify(title),title,packs};
  });
  for(const r of rows){
    const pack=byTopic.get(r.topic)?.find(p=>p.pattern.test(r.section));
    if(pack)pack.rows.push(r);
  }
  return batches;
}

// Every pack contributes one page to each round. Keep related packs
// balanced and prefer independently license-checked photographs.
function selectAdditional(candidates,verified){
  const packs=groupsFor(candidates.filter(r=>verified.has(r.qid))).flatMap(b=>b.packs);
  const pool=[];
  for(const p of packs){
    p.rows.sort((a,b)=>b.views-a.views || a.pageId-b.pageId);
    if(p.rows.length<12)throw Error('Insufficient candidates for '+p.title+' ('+p.rows.length+')');
    for(const [rank,r] of p.rows.entries())pool.push({r,rank});
  }
  if(pool.length<extras)throw Error('Need '+(extras-pool.length)+' more verified articles');
  pool.sort((a,b)=>a.rank-b.rank || a.r.pageId-b.r.pageId);
  return pool.slice(0,extras).map(item=>item.r);
}

function additional(rows){
  if(rows.length!==extras)throw Error('Incomplete expansion');
  const batches=groupsFor(rows);
  for(const batch of batches){
    const {packs}=batch;
    // A notebook covers a whole chapter plus a short reading list from
    // the neighboring chapters. The volume binder covers every chapter.
    batch.decks=packs.map((p,i)=>{
      const left=packs[(i+packs.length-1)%packs.length],right=packs[(i+1)%packs.length];
      const examples=p.rows.slice(0,3).map(r=>r.title);
      p.description=batch.title+' · '+p.rows.length+' subjects including '+examples.join(', ')+'.';
      return [p.title+' · Fieldbook',[...p.rows,...left.rows.slice(-5),...right.rows.slice(0,5)]];
    });
  }
  return batches;
}

export function build(records){
  const first=pilot(records);
  const batches=[first];
  if(records.length>150)batches.push(...additional(records.slice(150)));
  const manifest=batches.map(compile);
  const ordered=batches.flatMap(b=>b.packs.flatMap(p=>p.rows));
  if(new Set(ordered).size!==ordered.length || ordered.length!==records.length)throw Error('Selection does not match the release');
  return {manifest,ordered};
}

function run(){
  const g=legacy();
  if(g.OACampaignCollection.subjectCount(g.ODD_CARDS)!==11379||g.OddWorldAtlas.cards.length!==11333)throw Error('Review baseline before changing the release');
  const args=process.argv.slice(2), source=args.indexOf('--source'), check=args.includes('--check');
  let records;
  if(source>=0){
    const folder=args[source+1];
    const period=JSON.parse(read(join(folder,'snapshot.json')));
    if(period.start!=='2026-11-01'||period.end!=='2026-11-30')throw Error('This release requires November 2026 view counts');
    const candidates=deduplicate(g,['articles','animals'].flatMap(name=>{
      const file=join(folder,name+'.jsonl');
      return existsSync(file)?lines(file):[];
    }));
    records=pilot(candidates).packs.flatMap(p=>p.rows);
    const verified=new Set(JSON.parse(read(join(folder,'commons-pass.json'))));
    if(records.length!==150 || records.some(r=>!verified.has(r.qid)))throw Error('Incomplete pilot or missing image metadata');
    if(!args.includes('--pilot')){
      const already=new Set(records.map(r=>r.qid));
      records.push(...selectAdditional(candidates.filter(r=>!already.has(r.qid)),verified));
      records=build(records).ordered;
      console.log(records.filter(r=>verified.has(r.qid)).length,'current Commons matches');
    }
    if(existsSync(selected)){
      const prior=lines(selected);
      if(prior.some((r,i)=>records[i]?.qid!==r.qid || records[i]?.pageId!==r.pageId))throw Error('Refusing to replace issued identities');
    }
  }else records=lines(selected);
  if(deduplicate(g,records).length!==records.length)throw Error('Duplicate or unverified source record');
  const {manifest,ordered}=build(records);
  const generated='// Generated by scripts/atlas-import.mjs from enwiki. See docs/open-stacks.md.\nwindow.WikiFolioBatches=[\n'+manifest.map(b=>JSON.stringify(b)).join(',\n')+'\n];\n';
  const files=[[selected,ordered.map(r=>JSON.stringify(r)).join('\n')+'\n'],[output,generated]];
  const slugs=[];
  const names=new Set(g.OddMerch.editions.map(p=>p.title));
  for(const [i,b] of manifest.entries())for(const pack of b.packs){
    if(names.has(pack.title)||slugs.includes(pack.slug))throw Error('Duplicate wrapper '+pack.title);
    names.add(pack.title);
    slugs.push(pack.slug);
    const topic=i?volumes[i-1][0]:'Animals';
    files.push([new URL('assets/packs/press/folio-'+pack.slug+'.svg',game),wrapper({...pack,topic})]);
  }
  const worker=new URL('sw.js',game);
  const entry='files.push(...'+JSON.stringify(slugs)+".map(slug=>'assets/packs/press/folio-'+slug+'.svg')); // Open Stacks";
  const sw=read(worker).replace(/^files.push.*\/\/ Open Stacks$/m,entry);
  if(!sw.includes(entry))throw Error('Missing offline manifest');
  files.push([worker,sw]);
  for(const [file,text] of files){
    if(existsSync(file)&&read(file)===text)continue;
    if(check)throw Error('Regenerate '+file.pathname);
    writeFileSync(file,text);
  }
  console.log('Verified',records.length,'new articles in',manifest.length,'volumes.');
}
if(import.meta.main)run();
