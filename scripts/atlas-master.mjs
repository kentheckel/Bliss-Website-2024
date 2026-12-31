// From the repository root: node scripts/atlas-master.mjs --out .context/master.json
// Offline, headerless Cards and Deck hunts rows. A fresh game has no pinned deck
// or first-pack guarantee in its displayed odds. Seasonal press odds follow today.
import assert from 'node:assert/strict';
import {mkdirSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {loadAtlas} from './atlas-fixture.mjs';

const {values:{out}}=parseArgs({options:{out:{type:'string',default:'.context/master.json'}}});
const game=loadAtlas(new Map(),{extra:['binder.js']});
const {ODD_CARDS:catalog, OddEngine:engine, WikiEditions:editions,
  WikiSpecialPrints:press, OACampaignCollection:campaign}=game;
const books=[...game.OddCatalogBrowser.collectingDecks(),...campaign.rewardDecks];
const retail=game.OddMerch.editions;
const byId=new Map(catalog.map(card=>[card.id,card]));
const routes=new Map(catalog.map(card=>[card.id,[]]));
const memberships=new Map(catalog.map(card=>[card.id,[]]));
const join=values=>[...new Set(values)].join(' | ');
const percent=p=>Number((100*p).toFixed(6));
const best=options=>Math.max(0,...options.map(option=>option.chance));
assert.equal(byId.size,catalog.length,'Duplicate card ID');
assert.equal(new Set(books.map(book=>book.rewardKey)).size,books.length,'Duplicate checklist');
assert.equal(new Set(retail.map(pack=>pack.title)).size,retail.length,'Duplicate booster name');

// Index the shop's actual pools once. Wrappers with temporary locks still count.
for(const pack of retail){
  let expected=0;
  for(const card of engine.poolFor(pack.id)){
    const chance=engine.pullChance(pack.id,card.id);
    assert(chance>=0 && chance<=1,pack.title+' invalid probability');
    if(chance)routes.get(card.id).push({pack,chance});
    expected+=chance;
  }
  assert(Math.abs(expected-7)<1e-8,pack.title+' has an incomplete draw pool');
}

// Every retail pocket must be hit by at least one selected booster type.
// A subset of another pocket's options satisfies both. After removing such
// redundant constraints, branch on every choice for the narrowest pocket.
function minimumTypes(pockets){
  const minimal=[];
  for(const options of pockets.map(p=>p.options.map(o=>o.pack.id)).sort((a,b)=>a.length-b.length)){
    if(!minimal.some(row=>row.every(id=>options.includes(id))))minimal.push(options);
  }
  function cover(rows){
    if(!rows.length)return 0;
    return 1+Math.min(...rows[0].map(id=>cover(rows.filter(row=>!row.includes(id)))));
  }
  return cover(minimal);
}

function hunt(book){
  const shelf=book.campaign?'Campaign':book.shelf;
  const pockets=[];
  for(const card of book.cards){
    // Record the checklist's actual ID, not alternative prints allowed at filing.
    memberships.get(card.id).push(book.title+' ['+shelf+']');
    if(game.OddCatalogBrowser.earnedOnly(card))continue;
    const options=book.edition
      ? routes.get(card.id).map(({pack})=>({pack,chance:engine.editionChance(pack.id,card)})).filter(o=>o.chance>0)
      : routes.get(card.id);
    assert(options.length,book.title+' has no route to '+card.id);
    pockets.push({card,options,chance:best(options)});
  }
  const row=[book.title,shelf,book.cards.length];
  if(!pockets.length)return [...row,'Earned only','','',''];
  // Resolve equal chase odds by checklist order and retain every tied booster.
  const chase=pockets.reduce((a,b)=>a.chance<=b.chance?a:b);
  const packs=chase.options.filter(o=>Math.abs(o.chance-chase.chance)<1e-12);
  return [...row,'At least '+minimumTypes(pockets),chase.card.title,
    join(packs.map(o=>o.pack.title)),percent(chase.chance)];
}

const full=new Set([...editions.authoredFull,...editions.full]);
const illustrator=new Set(['luna','aurora','nautilus','orrery',...editions.illustrators]);
const archiveStory=new Set(['chladni','camera','voyager']);
const months=Array.from({length:12},(_,i)=>new Date(2026,11-i,15));
function printOptions(card){
  const {id}=card;
  if(card.campaignFinish)return ['Archive ('+card.campaignFinish+')',''];
  if(card.source==='story'||card.source==='mastery')return ['Archive',''];
  const finishes=card.campaignCompanion?['Standard']:['Standard','Holographic'];
  const treatments=['Black & White','Sepia','Cyanotype','Color Negative'];
  const section=game.WikiSectionEdition(id);
  if(section)treatments.push(section);
  for(const key of editions.styles[id]||[])treatments.push(editions.names[key]);
  if(illustrator.has(id))finishes.push('Illustrator');
  if(full.has(id)){
    finishes.push('Full Art');
    treatments.push('Gilded',card.featurePrint||'Newspaper');
    if(!card.featurePrint)for(const date of months)for(const item of press.pool(card,date)){
      const suffix=item.month?' ('+date.toLocaleString('en',{month:'long'})+')':'';
      treatments.push(item.name+suffix);
    }
  }
  if(id==='cube'||archiveStory.has(id))finishes.push('Archive');
  return [join(finishes),join(treatments)];
}

// The Act pack grants four fixed companions plus the act finale. Its two
// random bonuses come from ordinary pre-finale clear subjects (choosePack).
const bonuses=new Map();
for(const card of catalog){
  if(card.campaignTrigger!=='clear'||card.campaignChapter%12===0)continue;
  const base=byId.get(card.canonicalId);
  if(!base||base.chartEdition||base.atlas?.tier>7||game.OddCatalogBrowser.earnedOnly(base))continue;
  bonuses.set(base.id,Math.ceil(card.campaignChapter/12));
}
for(const act of [1,2,3]){
  // Fewer than two subjects would make the campaign's reserve pool relevant.
  assert([...bonuses.values()].filter(n=>n===act).length>=2,'Review Act '+act+' reserve');
}
function earned(card){
  const sources=[];
  if(bonuses.has(card.id))sources.push('Act '+bonuses.get(card.id)+' pack (possible)');
  if(card.campaignCompanion)sources.push('Act '+card.campaignAct+' pack (fixed)');
  if(card.campaignFinish){
    if(card.campaignTrigger==='clear'&&card.campaignChapter%12===0)
      sources.push('Act '+(card.campaignChapter/12)+' pack (fixed)');
    sources.push('Campaign chapter '+card.campaignChapter+' '+card.campaignTrigger);
  }else if(card.source==='mastery')sources.push('Mastery: '+card.completesSet);
  else if(card.source==='story'||archiveStory.has(card.id))sources.push('Archive story reward');
  return join(sources);
}

const decks=books.map(hunt);
const cards=catalog.map(card=>{
  const options=routes.get(card.id), labels=memberships.get(card.id), sources=earned(card);
  assert(options.length||sources,card.id+' has no acquisition route');
  assert(labels.length,card.id+' has no collecting deck');
  const packs=options.map(o=>o.pack.title).sort((a,b)=>a.localeCompare(b,'en'));
  return [card.id,card.title,...printOptions(card),join(packs),join(labels),
    options.length?percent(best(options)):'',sources];
});
const target=resolve(out);
mkdirSync(dirname(target),{recursive:true});
writeFileSync(target,JSON.stringify({cards,decks})+'\n');
console.log(JSON.stringify({target,cards:cards.length,uniqueSubjects:campaign.subjectCount(catalog),
  portraits:catalog.filter(c=>c.set==='portrait-archive').length,folio:catalog.filter(c=>c.folio).length,
  earnedOnly:cards.filter(row=>!row[4]).length,retailPacks:retail.length,decks:decks.length,
  campaignDecks:campaign.rewardDecks.length,editionDecks:books.filter(d=>d.edition).length}));
