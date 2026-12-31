import test from 'node:test';
import assert from 'node:assert/strict';
import {loadAtlas,storageKey} from '../scripts/atlas-fixture.mjs';

const plain=x=>JSON.parse(JSON.stringify(x));
const backup=(record)=>'ODDATLAS'+record.version+'.'+Buffer.from(JSON.stringify(record)).toString('base64url');

test('a doubled atlas, duplicate pulls, filing and rewards fit local storage, backups and the cloud envelope', t=>{
  const storage=new Map(),g=loadAtlas(storage), e=g.OddEngine, C=g.OACampaignCollection;
  const unique=new Map();
  for(const c of g.ODD_CARDS)if(!unique.has(C.subjectKey(c)))unique.set(C.subjectKey(c),c);
  const cards=[...unique.values()];
  assert.equal(cards.length,22758);
  let sequence=0;
  const serial=()=> 'p1abcd00'+String(++sequence).padStart(12,'0');
  const fill=(dupes)=>e.campaignTransaction((s,credit)=>{
    s.pinnedSets=g.OddCatalogBrowser.collectingDecks().filter(deck=>!deck.edition).map(deck=>deck.binder?deck.id:deck.rewardKey);
    s.story.myPackPrints??=[];
    for(const [i,c] of cards.entries()){
      const special=c.source==='story'||c.source==='mastery';
      if(dupes && special)continue;
      const id=serial();
      const grade=(i*65011)%1000000;
      credit(c.id,special?'Archive':dupes&&i%5===0?'Holographic':'Standard',grade,!special&&dupes&&i%4===0,id);
      if(!special)s.story.myPackPrints.push(id);
    }
    s.packsOpened=Math.ceil(sequence/7);
    s.story.notes=['拡張','archive 🦉'];
    return true;
  },true);
  assert.ok(fill(false));
  const single=storage.get(storageKey).length;
  assert.ok(fill(true));
  assert.ok(e.save());
  const raw=storage.get(storageKey), file=e.exportSave();
  const expanded=JSON.stringify(e.state);
  const slots=Object.values(e.state.story.binderFiles.books).reduce((n,page)=>n+Object.keys(page).length,0);
  const wire=Buffer.byteLength(JSON.stringify({revision:1,owner:'synthetic-collector',snapshot:raw}));
  t.diagnostic(JSON.stringify({subjects:cards.length,seededCopies:sequence,slots,single,expanded:expanded.length,compact:raw.length,backup:file.length,wire}));
  assert.ok(slots>9000);
  assert.ok(raw.length<2_999_900 && expanded.length>3_000_000);
  assert.ok(wire<4_400_000 && file.length<4_100_000);
  assert.ok(file.startsWith('ODDATLAS10.'));
  assert.ok(e.readBackup(file));
  const original=plain(e.state);
  const fresh=loadAtlas(storage).OddEngine;
  assert.deepEqual(plain(fresh.state),original);
  const other=loadAtlas().OddEngine;
  assert.equal(other.importSave(file),true);
  assert.deepEqual(plain(other.state),original);
  assert.equal(other.serializeSave(),raw);
});

test('old backups migrate once with serials, grade order, ungraded counters, substitute pockets and loose copies intact',()=>{
  const g=loadAtlas(), e=g.OddEngine;
  assert.ok(e.campaignTransaction((s,credit)=>{
    credit('cube','Standard',999999,true,'marketcopy000001');
    credit('cube','Standard',0,false,'pulledcopy000001');
    credit('cube','Holographic',77,false,'pulledcopy000002');
    credit('luna','Illustrator',35,false,'pulledcopy000003');
    credit('cube','Full Art',99,false,'abcdefghijklmnopqrstzlights');
    s.story.printStars={marketcopy000001:true};
    s.story.myPackPrints=['pulledcopy000002','soldserial000001','pulledcopy000001'];
    s.story.binderFiles={books:{},loose:['pulledcopy000001']};
    return true;
  }));
  const old={...plain(e.state),version:9};
  old.collection.relic={Standard:1000000,Holographic:0};
  assert.ok(e.importSave(backup(old)));
  assert.equal(e.state.collection.relic.Standard,1000000);
  assert.deepEqual([...e.state.collection.cube.prints.Standard],[0,999999]);
  assert.deepEqual([...e.state.collection.cube.serials.Standard],['pulledcopy000001','marketcopy000001']);
  assert.equal(e.state.collection.cube.purchased.Standard,1);
  const expanded={...plain(e.state),version:10};
  expanded.story.binderFiles.books['night:reserved']={ppulledcopy000002:'pulledcopy000002'};
  const encoded=g.OASaveCodec.encode(expanded);
  assert.deepEqual(plain(g.OASaveCodec.decode(encoded)),expanded);
  assert.deepEqual(plain(e.readBackup(e.exportSave())),plain(e.state));
  const v1={version:1,collection:{cube:{Standard:2,Holographic:0}},packsOpened:2,pending:null,sound:false,story:{legacy:true}};
  assert.ok(e.importSave(backup(v1)));
  assert.equal(e.state.collection.cube.serials.Standard.length,2);
  assert.equal(e.state.story.legacy,true);
});

test('damaged rows, unknown versions and invalid references never overwrite the local record',()=>{
  const storage=new Map(),g=loadAtlas(storage),e=g.OddEngine;
  assert.ok(e.grant('cube'));
  const initial=storage.get(storageKey);
  for(const mutate of [
    r=>r.version=11, r=>r.collection={}, r=>r.collection.rows.push(r.collection.rows[0]),
    r=>r.collection.rows[0][1]='0:zzzzbad',r=>r.collection.rows[0][0]='__proto__',
    r=>r.story.myPackPrints=[2],r=>r.story.binderFiles.books={'set:test':[9000]},
    r=>r.collection.rows[0].push(r.collection.rows[0][1]),r=>r.collection.rows[0][1]='09:0001abcdefghijkl'
  ]){
    const broken=JSON.parse(initial);
    mutate(broken);
    assert.equal(e.applySnapshot(JSON.stringify(broken)),false);
    assert.equal(e.importSave(backup(broken)),false);
    assert.equal(storage.get(storageKey),initial);
    const disk=new Map([[storageKey,JSON.stringify(broken)]]);
    const bad=loadAtlas(disk).OddEngine;
    assert.equal(bad.storageAvailable,false);
    assert.equal(bad.grant('luna'),false);
    assert.equal(disk.get(storageKey),JSON.stringify(broken));
  }
});

test('capacity, device quota and storage races leave the last committed collection available',async()=>{
  const storage=new Map(), g=loadAtlas(storage),e=g.OddEngine;
  const empty=storage.get(storageKey);
  assert.ok(e.grant('cube'));
  const prior=storage.get(storageKey), before=plain(e.state);
  for(const pad of ['a'.repeat(3_000_000),'表'.repeat(1_050_000),'"'.repeat(1_180_000)]){
    assert.equal(e.campaignTransaction((s,credit)=>{s.story.pad=pad;credit('luna','Standard');return true;}),false);
    assert.deepEqual(plain(e.state),before);
    assert.equal(storage.get(storageKey),prior);
  }
  e.state.collection.luna={Standard:1,Holographic:0,prints:{Standard:[1]},serials:{Standard:['bad']}};
  assert.equal(e.save(),false);
  assert.equal(storage.get(storageKey),prior);
  e.state.story.pad='a'.repeat(3_000_000);
  assert.equal(e.save(),false);
  assert.deepEqual(plain(e.state),before);
  g.localStorage.setItem=()=>{throw Error('quota');};
  assert.equal(e.applySnapshot(empty),false);
  assert.equal(e.importSave(backup(JSON.parse(empty))),false);
  assert.equal(await e.deal('midnight'),null);
  assert.deepEqual(plain(e.state),before);
  assert.equal(storage.get(storageKey),prior);
  const tab=loadAtlas(storage).OddEngine;
  assert.equal(tab.campaignTransaction((s,credit)=>{
    credit('luna','Standard');
    storage.set(storageKey,empty);
    return true;
  }),false);
  assert.equal(storage.get(storageKey),empty);
});

test('legacy counter repair preserves the grade and serial of a purchased copy and every edition counter',()=>{
  const g=loadAtlas(), e=g.OddEngine;
  const legacy=plain(e.state);
  legacy.pulledEditions=Object.fromEntries(Array.from({length:300},(_,i)=>['edition'+i,i+1]));
  legacy.collection.luna={Standard:2,Holographic:0,prints:{Standard:[222222]},
    serials:{Standard:['purchased0000001']},purchased:{Standard:1}};
  assert.ok(e.importSave(backup(legacy)));
  const normalized=e.readBackup(e.exportSave());
  const c=normalized.collection.luna;
  assert.equal(c.serials.Standard.length,2);
  assert.equal(c.serials.Standard[1],'purchased0000001');
  assert.equal(c.prints.Standard[1],222222);
  assert.equal(c.purchased.Standard,1);
  assert.deepEqual(plain(normalized.pulledEditions),legacy.pulledEditions);
});

test('invalid finishes and competing snapshot installs never replace a readable save',()=>{
  const storage=new Map(),g=loadAtlas(storage),e=g.OddEngine;
  const first=storage.get(storageKey);
  assert.equal(e.campaignTransaction((s,credit)=>{
    credit('luna','Archive',123,false,'wrongarchive00000001');
    return true;
  }),false);
  assert.equal(storage.get(storageKey),first);
  const tab=loadAtlas(storage).OddEngine;
  assert.ok(tab.grant('cube'));
  const latest=storage.get(storageKey);
  assert.notEqual(first,latest);
  assert.equal(e.applySnapshot(first,undefined,first),false);
  assert.equal(storage.get(storageKey),latest);
});

test('large legacy counters stay stable over successive restarts',()=>{
  const legacy={version:1,collection:{},packsOpened:0,pending:null,sound:false,story:{}};
  for(const id of ['luna','cube','voyager'])legacy.collection[id]={Standard:50000,Holographic:0};
  const storage=new Map([[storageKey,JSON.stringify(legacy)]]);
  const first=loadAtlas(storage).OddEngine;
  assert.ok(first.storageAvailable);
  const raw=storage.get(storageKey);
  for(let i=0;i<2;i++){
    const e=loadAtlas(storage).OddEngine;
    assert.ok(e.storageAvailable);
    assert.equal(storage.get(storageKey),raw);
    for(const id of Object.keys(legacy.collection))assert.equal(e.state.collection[id].Standard,50000);
  }
});
