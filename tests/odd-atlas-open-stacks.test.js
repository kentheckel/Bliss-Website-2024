import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {legacy,deduplicate,grade,build} from '../scripts/atlas-import.mjs';
import {loadAtlas,read,storageKey} from '../scripts/atlas-fixture.mjs';

const before=legacy(), after=loadAtlas(), C=after.OACampaignCollection;
const {cards,packs}=after.WikiOpenStacks;
const decks=after.OddCatalogBrowser.collectingDecks().filter(d=>d.folio);
const source=readFileSync(new URL('../scripts/atlas-source/selected.jsonl',import.meta.url),'utf8').trim().split('\n').map(JSON.parse);
const ids=rows=>Array.from(rows,r=>r.id);

test('legacy subjects, edition checklists, shop odds and the reserved counter calendar are unchanged',()=>{
  assert.equal(before.OACampaignCollection.subjectCount(before.ODD_CARDS),11379);
  assert.equal(before.OddWorldAtlas.cards.length,11333);
  assert.deepEqual(ids(after.ODD_CARDS.filter(c=>!c.folio)),ids(before.ODD_CARDS));
  const current=new Map(after.ODD_CARDS.map(c=>[c.id,c]));
  for(const old of before.ODD_CARDS){
    const c=current.get(old.id);
    assert.equal(C.subjectKey(c),before.OACampaignCollection.subjectKey(old));
    assert.equal(c.number,old.number);
    assert.equal(c.rarity,old.rarity);
    assert.equal(after.OddExchange.price(c,'Standard'),before.OddExchange.price(old,'Standard'));
  }
  for(const p of before.ODD_PACKS){
    const pool=before.OddEngine.poolFor(p.id);
    assert.deepEqual(ids(after.OddEngine.poolFor(p.id)),ids(pool),p.id);
    for(const c of pool)assert.equal(after.OddEngine.pullChance(p.id,c.id),before.OddEngine.pullChance(p.id,c.id),p.id);
  }
  for(let d=20800;d<21200;d++)assert.equal(after.OddEngine.gear.pick(d).pack.id,before.OddEngine.gear.pick(d).pack.id);
  const active=new Map(after.OddCatalogBrowser.collectingDecks().map(d=>[d.rewardKey,d]));
  for(const old of before.OddCatalogBrowser.collectingDecks()){
    const d=active.get(old.rewardKey);
    assert.deepEqual(ids(d.cards),ids(old.cards),old.rewardKey);
    assert.equal(after.OddEngine.deckPrize(d),before.OddEngine.deckPrize(old),old.rewardKey);
  }
});

test('each article has a unique identity, measured rarity, source, text fallback, checklist, route and positive odds',()=>{
  assert.equal(source.length,11379);
  assert.equal(packs.length,160);
  assert.equal(decks.length,199);
  assert.equal(new Set(packs.map(p=>p.family)).size,34);
  assert.equal(cards.length,source.length);
  assert.equal(C.subjectCount(after.ODD_CARDS),11379+source.length);
  assert.equal(after.OddWorldAtlas.cards.length,11333+source.length);
  const first=source[0];
  assert.equal(deduplicate(before,[...source,first,{...first,qid:'Q9999999999',pageId:9999999999},
    {...first,title:'Replacement',pageId:9999999998},{...first,title:'Another',qid:'Q9999999998'}]).length,source.length);
  const files=new Set(vm.runInNewContext(read('sw.js')+'\nfiles',{URL,self:{registration:{scope:'https://local.test/'},addEventListener(){}}}));
  for(const file of ['save-codec.js','data/open-stacks.js','open-stacks.js'])assert.ok(files.has(file));
  const available=new Set(),booked=new Set(decks.flatMap(d=>ids(d.cards)));
  const names=new Set(before.OddMerch.editions.map(p=>p.title));
  for(const p of packs){
    assert.equal(names.has(p.title),false,p.title);
    names.add(p.title);
    assert.equal(after.OddMerch.canonical(p),p);
    assert.equal(after.OddPocket.unlockAt[p.id],0);
    assert.ok(files.has(p.art),p.art);
    assert.match(read(p.art),/<svg/);
    assert.ok(after.OddExchange.buyPrice(p)>0);
    let sum=0;
    for(const c of p.articles){
      const odds=after.OddEngine.pullChance(p.id,c.id);
      assert.ok(odds>0 && odds<=1,c.article);
      sum+=odds;
      assert.ok(booked.has(c.id) && after.OddWorldAtlas.sources.get(c.id).includes(p),c.article);
      assert.ok(!available.has(c.id));
      available.add(c.id);
    }
    assert.ok(Math.abs(sum-7)<1e-7,p.id);
  }
  assert.equal(available.size,source.length);
  for(const [i,c] of cards.entries()){
    const r=source[i];
    assert.equal(c.id,'en'+r.pageId);
    assert.equal(c.atlas.qid,r.qid);
    assert.equal(c.article,r.title);
    assert.equal(c.desc,r.summary);
    assert.equal(c.readership,r.views);
    assert.equal(c.atlas.tier,grade(r.views));
    assert.equal(c.url,'https://en.wikipedia.org/?curid='+r.pageId);
    assert.equal(after.OddWorldAtlas.byId.get(c.id),c);
    assert.ok(available.has(c.id));
    assert.ok(c.desc.trim());
  }
});

test('the first volume reproduces the standalone 150-subject pilot exactly',()=>{
  const pilot=build(source.slice(0,150)).manifest;
  assert.equal(pilot.length,1);
  assert.equal(pilot[0].packs.length,6);
  assert.equal(pilot[0].books.length,11);
  assert.deepEqual(build(source).manifest[0],pilot[0]);
  assert.throws(()=>build(source.slice(0,-1)),/Incomplete expansion/);
});

test('pilot boosters can be bought, torn, filed, checked by serial, and restored in a new device slot',async()=>{
  const disk=new Map(),g=loadAtlas(disk),e=g.OddEngine;
  const pilot=g.WikiOpenStacks.packs.filter(p=>p.family==='Natural History');
  assert.equal(pilot.length,6);
  assert.equal(new Set(pilot.flatMap(p=>ids(p.articles))).size,150);
  const books=g.OddCatalogBrowser.collectingDecks().filter(d=>d.folio && d.cards[0].set==='folio-natural-history');
  assert.equal(books.length,12);
  const target=books.find(d=>!d.binder);
  assert.ok(e.setPinned(target.rewardKey,true));
  e.state.wallet.cents=100000;
  assert.ok(e.save());
  const pulled=[];
  for(const p of pilot){
    const cash=e.state.wallet.cents;
    assert.ok(await e.buy(p.id,1));
    assert.equal(e.state.wallet.cents,cash-g.OddExchange.buyPrice(p));
    const pack=await e.deal(p.id);
    const {ticket}=pack;
    assert.equal(new Set(ids(pack.cards)).size,7);
    e.tear(ticket);e.extract(ticket);e.flip(ticket);
    for(let i=1;i<7;i++)e.next(ticket);
    assert.ok(e.file(ticket));
    for(const pull of pack.cards){
      const c=e.state.collection[pull.id];
      assert.equal(c.serials[pull.finish][0],pull.serial);
      assert.equal(c.prints[pull.finish][0],pull.condition);
      assert.equal(c.purchased[pull.finish],1);
      assert.equal(e.origin(pull.serial).pack,p.title);
      pulled.push(pull);
    }
  }
  assert.equal(C.subjectCount(cards,e.owned),42);
  assert.equal(g.WikiFiling.index(e.state).bySerial.size,42);
  assert.ok(e.campaignTransaction((s,credit)=>{
    for(const c of target.cards)if(!e.owned(c.id))credit(c.id,'Standard');
    return true;
  }));
  assert.equal(e.state.wallet.deckHonors[target.rewardKey].cents,e.deckPrize(target));
  const cash=e.state.wallet.cents;
  const copy=pulled[0], entry=g.WikiFiling.index(e.state).bySerial.get(copy.serial);
  assert.equal(g.OddExchange.eligibleCopies(e.state.collection[copy.id],copy.finish,false).length,0);
  assert.ok(e.filePrint(copy.serial,null,null));
  assert.ok(e.state.story.binderFiles.loose.includes(copy.serial));
  assert.ok(e.filePrint(copy.serial,entry.deck,entry.card));
  assert.equal(e.state.wallet.cents,cash);
  assert.equal(JSON.parse(disk.get(storageKey)).version,10);
  const restored=loadAtlas().OddEngine;
  assert.ok(restored.importSave(e.exportSave()));
  assert.equal(restored.serializeSave(),e.serializeSave());
  const code=e.exportSave();
  assert.ok(await e.equip(pilot[0].id));
  assert.ok(e.readBackup(code));
});

test('retail and collector wrapper serial codes preserve provenance for every added pack',()=>{
  const hash=id=>{
    let n=2166136261;
    for(const c of id)n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;
    return n.toString(36).padStart(7,'0').slice(-4);
  };
  for(const p of packs)for(const id of [p.id,'ce-'+p.id]){
    assert.ok(id.length<=64);
    assert.equal(after.OddEngine.origin('p123'+hash(id)+'000000000000').pack,after.OddEngine.gear.pack(id).title,id);
  }
});

test('all 160 expansions can be mounted, bought, opened and reloaded with their purchased serials',async t=>{
  const disk=new Map(),g=loadAtlas(disk),e=g.OddEngine;
  e.state.wallet.cents=100000;
  assert.ok(e.save());
  const issued=new Map();
  for(const p of g.WikiOpenStacks.packs){
    assert.ok(await e.equip(p.id),p.title);
    assert.ok(await e.buy(p.id,1),p.title);
    const pack=await e.deal(p.id);
    assert.equal(pack?.packType,p.id);
    assert.equal(pack.purchased,true);
    assert.equal(new Set(ids(pack.cards)).size,7);
    for(const c of pack.cards){
      assert.ok(p.articles.some(a=>a.id===c.id));
      assert.equal(e.origin(c.serial)?.pack,p.title);
      issued.set(c.id,c);
    }
    e.dismissOpening();
  }
  const recovered=loadAtlas(disk).OddEngine;
  assert.equal(issued.size,1120);
  for(const [id,pull] of issued){
    const held=recovered.state.collection[id];
    assert.equal(held.serials[pull.finish][0],pull.serial);
    assert.equal(held.prints[pull.finish][0],pull.condition);
    assert.equal(held.purchased[pull.finish],1);
  }
  t.diagnostic(issued.size+' purchased prints restored from '+g.WikiOpenStacks.packs.length+' distinct wrappers');
});

test('shop, wrapper picker, articles and checklists share established subjects and retain issued keys',()=>{
  const world=after.OddWorldAtlas;
  const topics=new Set(before.OddMerch.editions.map(p=>before.OddMerch.topic(p)));
  const shelves=new Map(before.OddWorldAtlas.cards.map(c=>[c.atlas.category,c.atlas.shelf]));
  const registered=new Set(after.OddMerch.editions);
  assert.equal(world.shelves.has('Open Stacks'),false);
  for(const [name,list] of before.OddWorldAtlas.shelves){
    assert.deepEqual(ids(world.shelves.get(name).filter(p=>!p.folio)),ids(list),name);
  }
  for(const pack of packs){
    const topic=after.OddMerch.topic(pack);
    assert.ok(registered.has(pack)&&topics.has(topic),pack.title);
    assert.ok(world.shelves.get(topic).includes(pack),pack.title);
    assert.doesNotMatch(read(pack.art),/open stacks/i);
    for(const c of pack.articles){
      assert.equal(c.atlas.shelf,shelves.get(c.atlas.category),c.article);
      assert.equal(c.atlas.shelf,topic,c.article);
    }
  }
  for(const d of decks){
    assert.ok(d.cards.every(c=>c.atlas.shelf===d.shelf),d.title);
    assert.equal(d.rewardKey,d.binder?'set:'+d.id:'atlas:Open Stacks/'+d.title);
  }
});
