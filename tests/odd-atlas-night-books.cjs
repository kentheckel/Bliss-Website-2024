// node --test tests/odd-atlas-night-books.cjs
// Execute the real game ledger and binder module with an in-memory dealer desk.
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');
const read=name=>readFileSync(__dirname+'/../games/odd-atlas/'+name,'utf8');

class Element {
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={setProperty(){}};this.classList={add(){}};}
  append(...items){for(const item of items)if(item instanceof Element){item.parent=this;this.children.push(item);}}
  replaceWith(item){item.parent=this.parent;this.parent.children[this.parent.children.indexOf(this)]=item;}
  addEventListener(){}
  showModal(){this.open=true;}
  focus(){}
  scrollIntoView(){}
  closest(){return this;}
  add(item){this.append(item);}
  replaceChildren(...items){this.children=items;}
  setAttribute(key,val){this[key]=val;}
  *walk(){yield this;for(const child of this.children)if(child instanceof Element)yield* child.walk();}
}

function guest(){
  const data=new Map(),body=new Element('body');
  let now=Date.UTC(2026,11,28);
  class Clock extends Date {
    constructor(...args){super(...(args.length?args:[now]));}
    static now(){return now;}
  }
  const g=vm.createContext({
    Date:Clock,console,crypto,structuredClone,TextEncoder,TextDecoder,Event,
    navigator:{},requestAnimationFrame:fn=>fn(),addEventListener(){},dispatchEvent(){},Option:class {},OddAccount:{storageKey:'odd-atlas.guest',paused:false,changed(){}},
    localStorage:{getItem:key=>data.get(key)??null,setItem:(key,v)=>data.set(key,v)},
    document:{body,addEventListener(){},querySelector:()=>null,createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t)}
  });
  g.window=g;
  for(const [,name] of read('index.html').matchAll(/data-game="([^"]+)"/g)){
    if(name.startsWith('night-'))continue;
    vm.runInContext(read(name),g,{filename:name});
    if(name==='binder-sales.js')break;
  }
  const engine=g.OddEngine,state=engine.state;
  let preview;
  g.OddWorldAtlas.attachImage=(img,card)=>{assert.equal(card.source,'catalog');img.dataset.atlasArtId=card.id;};
  const routes=[];
  g.OddCatalogBrowser.showCardRoutes=(card,api,onPack,deck,back)=>routes.push({card,api,onPack,deck,back});
  g.OddBinder.cardFace=(id,finish,opts)=>Object.assign(new Element('span'),{id,finish,...opts});
  g.WikiMarketHistory.prices=(card,finish,serial)=>Object.assign(new Element('div'),{quote:serial});
  g.WikiInspectCard.open=(list,copy)=>{preview=copy;};
  vm.runInContext(read('night.js'),g,{filename:'night.js'});
  const reactions=[],register=g.WikiNight.register;
  g.WikiNight.register=(id,page)=>register(id,{...page,render:ctx=>page.render({...ctx,react:deal=>reactions.push(deal)})});
  vm.runInContext(read('night-books.js'),g,{filename:'night-books.js'});
  state.story.redLink={found:true,trust:0};
  const find=fn=>[...body.walk()].find(fn);
  const button=label=>{
    const b=find(el=>el.tag==='button'&&label.test(el.textContent||''));
    assert.ok(b,'Missing button '+label);
    return b;
  };
  const press=label=>button(label).onclick();
  const lookup=value=>{
    const input=find(e=>e.tag==='input'),form=find(e=>e.className==='nk-lookup');
    assert.ok(input&&form);
    input.value=value;input.oninput();
    assert.ok(!find(e=>e.className==='nk-choice'),'typing alone does not show results');
    let prevented=false;
    form.onsubmit({preventDefault(){prevented=true;}});
    assert.ok(prevented);
    return find(e=>e.role==='status'&&e.className==='nk-sub')?.textContent;
  };
  const select=i=>{
    const nav=find(el=>el.className==='nk-jump');
    const leaf=String(Math.floor(i/4));
    if(nav&&nav.value!==leaf){nav.value=leaf;nav.onchange();}
    find(el=>el.dataset.slot===String(i)).onclick();
  };
  function issue(subject,grade=240512,stamp='',loose=true,finish='Standard'){
    const serial=crypto.randomUUID().replaceAll('-','').slice(0,20)+stamp;
    assert.equal(engine.campaignTransaction((s,credit)=>{
      credit(subject,finish,grade,false,serial);
      if(loose)(s.story.binderFiles??={books:{},loose:[]}).loose.push(serial);
      return true;
    }),true);
    return serial;
  }
  return {g,state,engine,reactions,open:g.WikiNightBooks.open,find,all:fn=>[...body.walk()].filter(fn),button,press,select,issue,lookup,routes,day:n=>{now=Date.UTC(2026,11,28+n);},notice:()=>find(e=>e.className==='nr-status').textContent,preview:()=>preview};
}

test('Estate is a one-time purchase with 11 bound prints that never enter trade stock',()=>{
  const {g,state,engine,open,find,button,press,select,preview,reactions}=guest();
  open('estate');
  assert.ok(button(/Need/).disabled);
  state.wallet.cents=1000;
  open('estate');
  const buy=button(/Buy binder/);
  assert.equal(reactions.length,0);
  buy.onclick();
  buy.onclick(); // Double-tap or stale checkout.
  assert.equal(reactions.length,1);
  const deal=reactions[0];
  assert.deepEqual([deal.kind,deal.id,deal.title,deal.cost,deal.bound],['binder','estate','The Estate Sale',450,11]);
  assert.equal(state.wallet.cents,550);
  assert.equal(state.story.redLink.trust,1);
  const book=state.story.redLink.books.estate;
  const originals=Object.values(book.starters);
  assert.equal(originals.length,11);
  assert.equal(new Set(originals.map(p=>p.serial)).size,11);
  assert.ok(originals.every(p=>engine.drawable(p.subject)));
  assert.equal(Object.keys(state.collection).length,0);
  assert.equal(g.WikiNightBooks.assignments(state).size,0);
  assert.deepEqual({...g.WikiNightBooks.progress(state).get('The Estate Sale')},{total:24,filled:11});
  select(0);
  press(/Inspect in 3D/);
  assert.equal(preview().serial,originals[0].serial);
  assert.ok(!find(e=>e.textContent==='Return to My Cards'));
  const parsed=engine.parseSave(JSON.stringify(state));
  assert.equal(parsed.story.redLink.books.estate.starters[0].serial,preview().serial);
});

test('Estate refuses missing or reserved serials and pays once, including after a refill',()=>{
  const {g,state,engine,open,find,press,button,select,issue,notice}=guest();
  state.wallet.cents=450;
  open('estate');press(/Buy binder/);
  // A regular binder already has the first Polar bear.
  const filed=issue('q33609',20000,'',false);
  assert.ok(g.WikiFiling.index(state).bySerial.has(filed));
  select(1);
  assert.ok(button(/Manage/));
  assert.ok(!find(e=>e.textContent==='File'));
  const missing=issue('q33609');
  open('estate');select(1);
  const stale=button(/^File$/);
  const c=state.collection.q33609;
  c.Standard--;c.prints.Standard.pop();c.serials.Standard.pop();
  assert.equal(engine.save(),true);
  stale.onclick();
  assert.match(notice(),/Couldn’t save/);
  assert.ok(!g.WikiNightBooks.assignments(state).has(missing));
  open('estate');
  const needs={1:'q33609',3:'q47568',5:'q45776',6:'q72751',8:'q223',11:'q26800',
    13:'q104437',15:'q181388',16:'q44725',18:'q25587',20:'q5428',21:'q39624',23:'q69564'};
  for(const [i,subject] of Object.entries(needs)){
    const serial=issue(subject);
    select(+i);press(/^File$/);
    assert.equal(g.WikiNightBooks.assignments(state).get(serial),'The Estate Sale');
    assert.equal(g.WikiFiling.index(state).bySerial.get(filed).deck.night,undefined);
  }
  const paid=state.wallet.cents;
  assert.equal(paid,5000);
  assert.equal(state.story.redLink.trust,3);
  assert.ok(find(e=>e.textContent?.includes?.('deposited')));
  assert.equal(g.WikiNightBooks.assignments(engine.parseSave(JSON.stringify(state))).size,13);
  const last=state.story.redLink.books.estate.slots[23].serial;
  const filing=g.WikiFiling.index(state);
  assert.equal(filing.count(filing.bySerial.get(last).deck),24);
  assert.equal(state.story.binderFiles.loose.includes(last),false);
  assert.equal(state.story.binderFiles.books['night:reserved']['p'+last],last);
  assert.equal(g.WikiNightBooks.openPrint(last),true);
  press(/Return to My Cards/);
  assert.ok(!g.WikiNightBooks.assignments(state).has(last));
  assert.ok(!g.WikiFiling.index(state).bySerial.has(last));
  assert.deepEqual({...g.WikiNightBooks.progress(state).get('The Estate Sale')},{total:24,filled:23});
  assert.ok(state.story.binderFiles.loose.includes(last));
  assert.equal(state.story.binderFiles.books['night:reserved']['p'+last],undefined);
  select(23);press(/^File$/);
  assert.equal(state.wallet.cents,paid);
  assert.equal(state.story.redLink.trust,3);
  assert.ok(find(e=>e.textContent?.includes?.('already paid')));
});

test('Double Life checks both exact grade boundaries and a stale reputation quote',()=>{
  const {g,state,open,button,press,select,issue,reactions}=guest();
  const red=state.story.redLink;
  red.trust=5;state.wallet.cents=1200;
  open('twins');
  const old=button(/Buy binder/);
  red.trust=4;old.onclick();
  assert.equal(reactions.length,0);
  assert.equal(state.wallet.cents,1200);
  assert.ok(button(/trust required/).disabled);
  state.story.redLink.trust=5;
  open('twins');press(/Buy binder/);
  const grades=[49999,50000,899999,900000];
  const ids=grades.map(grade=>issue('q753',grade));
  for(const i of [0,1]){select(i);press(/^File$/);}
  const held=g.WikiNightBooks.assignments(state);
  assert.deepEqual([...held.keys()],[ids[0],ids[3]]);
  const s=structuredClone(state);
  s.collection.q753.prints.Standard[0]++;
  assert.equal(g.WikiNightBooks.assignments(s).size,1);
});

const restricted='q46335 q11472 q43812 q102626 q721587 q165950 q150758 q124425 q5086 q128160 q177397 q47528 q26540 q34777 q8475 q176763 q221836 q691823 q6293 q601413'.split(' ');
const original='paperclip lighthouse ammonite fortunecookie chladni slinky labyrinth bubblewrap moai astrolabe curling sailingstones theremin discoball lavalamp jackalope pulsar wombat dodo camera'.split(' ');
test('Redacted pockets require a typed lead and a real print. Only filing lifts the next seal',()=>{
  const {g,state,open,press,select,issue,find,all,routes,lookup,preview}=guest();
  state.wallet.cents=800;state.story.redLink.trust=5;
  open('redacted');press(/Buy binder/);
  assert.equal(find(e=>e.dataset.slot==='3')['aria-label'],'Pocket 04 · File 04 · Sealed');
  select(3);
  assert.match(find(e=>e.className==='nk-note').textContent,/1 more print /);
  assert.ok(!find(e=>e.tag==='input'||e.className==='nk-lead'));
  press(/Back to checklist/);press(/Flip through pages/);
  assert.ok(!find(e=>/Reveal|Typewriter|Binoculars/.test(e['aria-label']||e.textContent)));
  select(0);
  assert.ok(find(e=>e.className==='nk-lead'));
  assert.deepEqual(all(e=>e.tag==='button'&&e.className?.startsWith('nk-')).map(e=>e.className),['nk-back','nk-back','nk-primary']);
  const wrong=lookup('Pinball');
  assert.match(wrong,/No matching print/);
  assert.equal(lookup('Typewriter'),wrong,'unowned answers stay unconfirmed');
  assert.equal(lookup('q46335'),wrong);
  assert.ok(!find(e=>e.className==='nk-choice'||/copies & packs|Typewriter/i.test(e.textContent)));
  issue('q11472');
  const serial=issue('q46335');
  assert.equal(lookup('Paper'),wrong,'a different owned print is not a solution');
  assert.equal(lookup('Type'),wrong);
  assert.match(lookup('  TYPE-writer '),/matched/);
  find(e=>e.className==='nk-thumb').onclick();
  assert.equal(preview().serial,serial);
  assert.ok(!find(e=>/copies & packs/i.test(e.textContent)));
  assert.equal(g.WikiNightBooks.assignments(state).size,0);
  press(/Page 1/);
  assert.match(find(e=>e.dataset.slot==='3')['aria-label'],/Sealed/);
  select(0);assert.ok(!find(e=>e.className==='nk-choice'));
  lookup('Typewriter');press(/^File$/);
  assert.ok(g.WikiNightBooks.assignments(state).has(serial));
  assert.match(find(e=>e.dataset.slot==='3')['aria-label'],/Read clue/);
  assert.ok(!find(e=>/Reveal|Binoculars/.test(e['aria-label']||e.textContent)));
  select(19);assert.equal(routes.length,0);
});

test('a checked lead revalidates its seal and binder ownership at filing time',()=>{
  const {open,state,press,select,issue,button,lookup,find,g}=guest();
  state.wallet.cents=800;state.story.redLink.trust=5;
  open('redacted');press(/Buy binder/);
  issue('q46335');issue('q102626');
  select(0);lookup('Typewriter');press(/^File$/);
  select(3);lookup('Binoculars');
  const stale=button(/^File$/);
  delete state.story.redLink.books.redacted.slots[0];
  stale.onclick();
  assert.deepEqual(Object.keys(state.story.redLink.books.redacted.slots),[]);
  assert.ok(!find(e=>e.className==='nk-lead'));
  // A first printing uses a subject that can also be filed in a regular book.
  state.story.redLink.books.redacted={slots:{},starters:{},paid:0};
  const assigned=issue('paperclip',10000,'',false);
  assert.ok(g.WikiFiling.index(state).bySerial.has(assigned));
  open('redacted');select(0);lookup('Paper Clip');
  assert.ok(find(e=>e.textContent==='Manage'));
  assert.match(find(e=>e.className==='nk-where').textContent,/Filed in/);
  assert.ok(!find(e=>e.textContent==='File'));
  assert.ok(g.WikiFiling.index(state).bySerial.has(assigned));
});

for(const [version,ids] of [[1,original],[2,restricted]])test('all 20 clues can be filed once in printing '+version+', including after a refill',()=>{
  const {g,state,open,press,select,issue,find,all,lookup,engine}=guest();
  state.wallet.cents=800;state.story.redLink.trust=5;
  if(version===1)state.story.redLink.books={redacted:{slots:{},starters:{},paid:0}};
  open('redacted');
  if(version===2)press(/Buy binder/);
  const balance=state.wallet.cents,trust=state.story.redLink.trust;
  const answers=ids.map(id=>g.ODD_CARDS.find(card=>card.id===id).title.replace(/\s*\([^()]*\)$/,''));
  for(const [i,subject] of ids.entries()){
    assert.equal(all(e=>e.dataset.slot&&e['aria-label'].endsWith('Read clue')).length,Math.min(3,20-i));
    const serial=issue(subject);
    select(i);
    assert.ok(find(e=>e.className==='nk-lead'));
    assert.match(lookup(answers[i]),/matched/);
    press(/^File$/);
    assert.equal(state.story.redLink.books.redacted.slots[i].serial,serial);
  }
  assert.equal(state.wallet.cents,balance+10000);
  assert.equal(state.story.redLink.trust,trust+2);
  assert.ok(engine.parseSave(JSON.stringify(state)));
  press(/Open completed book/);select(19);press(/Return to My Cards/);
  select(19);assert.ok(!find(e=>e.textContent==='File'));
  lookup(answers[19]);press(/^File$/);
  assert.equal(state.wallet.cents,balance+10000);
  assert.equal(state.story.redLink.trust,trust+2);
  assert.ok(find(e=>e.textContent?.includes?.('already paid')));
});

test('The Counterfeit Collection and The Black Book require the right issued stamps and distinct copies',()=>{
  const {g,state,open,button,press,select,issue,find,engine}=guest();
  state.wallet.cents=6500;state.story.redLink.trust=12;
  const fake=issue('firefly',900000,'zmisprint');
  const foil=issue('firefly',900000,'zmisprint',true,'Holographic');
  const full=key=>issue('lighthouse',450000,'z'+key,true,'Full Art');
  const struck=full('struck'),wrong=full('wrongback'),half=full('half');
  open('errors');press(/Buy binder/);
  select(0);press(/^File$/);
  select(2);press(/^File$/);
  const saved=state.story.redLink.books.errors;
  assert.equal(saved.slots[0].serial,foil);
  assert.notEqual(saved.slots[0].serial,fake);
  assert.equal(saved.slots[2].serial,struck);
  open('black');press(/Buy binder/);
  select(0);press(/^File$/);
  assert.equal(state.story.redLink.books.black.slots[0].serial,wrong);
  assert.ok(engine.parseSave(JSON.stringify(state)));
  assert.equal(g.WikiNightBooks.assignments(state).size,3);
  const repeated=structuredClone(state);
  repeated.story.redLink.books.black.slots[4]=saved.slots[2];
  assert.equal(g.WikiNightBooks.assignments(repeated).size,3);
  select(24);
  assert.ok(button(/Manage/));
  assert.equal(find(e=>e.textContent==='File'),undefined);
  assert.equal(g.WikiFiling.index(state).bySerial.get(struck).deck.night,true);
  assert.equal(engine.filePrint(struck,null,null),false);
  assert.ok(g.WikiBinderSales.locks(state).blocks('lighthouse',struck,'Full Art'));
  const copies=[saved.slots[2]],raw=JSON.stringify(state);
  assert.throws(()=>g.WikiBinderSales.verify('list',{copies},null,raw),/protected/);
  assert.throws(()=>g.WikiBinderSales.verify('friendTrade',{verb:'send',give:copies},null,raw),/protected/);
  assert.ok(!g.WikiNightBooks.assignments(state).has(half));
  // On startup the engine may index a save before the night UI runs.
  delete g.WikiNightBooks;
  assert.ok(g.WikiBinderSales.locks(state).blocks('lighthouse',struck,'Full Art'));
});

test('Daily counter and weekly pack supply can fill both error and black books without duplicate serials',()=>{
  const {g,state,engine,open,press,select,find,day}=guest();
  vm.runInContext(read('night-packs.js'),g,{filename:'night-packs.js'});
  state.wallet.cents=100000;
  state.story.redLink.trust=12;
  // Four weeks include two Factory Rejects rotations and five full cycles of daily stock.
  for(let n=0;n<28;n++){
    day(n);
    g.WikiNight.open('singles');
    for(let j=0;j<3;j++){
      press(/ · Review$/);
      press(/^Buy for/);
    }
    if(n%7===0){
      g.WikiNight.open('packs');
      const rejects=find(e=>e.dataset.lot==='rejects');
      if(rejects){rejects.onclick();press(/Buy & open/);}
    }
  }
  // Simulate the owner choosing Remove on any copies that landed in retail sets.
  for(const entry of g.WikiFiling.index(state).bySerial.values()){
    if(!entry.deck.night)assert.ok(engine.filePrint(entry.serial,null,null));
  }
  for(const [id,size,prize] of [['errors',20,25000],['black',48,60000]]){
    open(id);press(/^Buy binder/);
    const cash=state.wallet.cents;
    for(let i=0;i<size;i++){
      select(i);press(/^File$/);
    }
    assert.equal(state.story.redLink.books[id].paid,prize);
    assert.equal(state.wallet.cents,cash+prize);
  }
  assert.equal(g.WikiNightBooks.assignments(engine.parseSave(JSON.stringify(state))).size,68);
});

test('Absent clerk leaves a skippable puzzle, with one free print and no lockout',()=>{
  const {g,state,engine,find,press,day,preview}=guest();
  const market=g.WikiNight,letter=()=>find(n=>n.className==='nr-letter');
  market.open();
  letter().onclick();
  assert.equal(state.story.redLink.trust,1);
  assert.match(preview().serial,/zdeleted$/);
  day(14);market.open();
  assert.ok(letter());
  assert.ok(!find(n=>n.className==='nr-shelves'));
  press(/Browse the counter/);
  assert.ok(find(n=>n.className==='nr-shelves'));
  letter().onclick();
  const wrong=find(n=>n.dataset.answer==='q219803');
  wrong.onclick();
  assert.ok(wrong.disabled);
  const solve=find(n=>n.dataset.answer==='q405');
  solve.onclick();
  assert.match(preview().serial,/zinvisible$/);
  assert.ok(!letter());
  solve.onclick();
  assert.equal(state.story.redLink.trust,2);
  assert.equal(state.collection.q401['Full Art'],1);
  market.open('singles');
  assert.ok(!find(n=>n.className==='nr-muted nr-advance'));
  state.story.redLink.trust=12;
  market.open('singles');
  assert.equal(find(n=>n.className==='nr-muted nr-advance').children.length,4);
  day(42);market.open();letter().onclick();
  const old=find(n=>n.dataset.answer==='q219803');
  day(50);old.onclick();
  assert.equal(state.story.redLink.trust,12);
  market.open();assert.ok(!letter());
  assert.ok(engine.parseSave(JSON.stringify(state)));
});

test('Every preview has a full grid, including locked volumes. Unsolved files stay hidden',()=>{
  const {open,state,all,find,select,press,preview}=guest();
  for(const [id,total] of [['estate',24],['twins',24],['black',48],['errors',20],['redacted',20]]){
    open(id);
    assert.equal(all(e=>e.className==='ob-pocket').length,total);
    assert.equal(all(e=>e.dataset.slot!=null).length,total);
    assert.ok(!find(e=>e.className==='nk-paper'));
  }
  assert.ok(!find(e=>e.textContent==='Typewriter'));
  assert.ok(!find(e=>e.src?.includes('q46335')));
  assert.ok(!find(e=>/reveal|darkroom|typewriter/i.test(e.textContent)||restricted.includes(e.dataset.atlasArtId)));
  select(0);assert.ok(find(e=>e.className==='nk-lead'));
  assert.ok(!find(e=>e.tag==='input'||/Typewriter|Reveal|Find copies/.test(e.textContent)));
  open('estate');
  select(0);press(/Inspect in 3D/);
  assert.equal(preview().preview,true);
  assert.ok(!preview().serial);
  assert.deepEqual(Object.keys(state.collection),[]);
  assert.equal(state.story.redLink.books,undefined);
});

test('The grid preserves filters, opens the finder, offers page view and swaps exact prints without a second payment',()=>{
  const {state,g,open,all,find,press,select,issue,routes,preview}=guest();
  const size=()=>all(e=>e.className==='ob-pocket').length;
  state.wallet.cents=450;
  open('estate');press(/Buy binder/);
  assert.equal(size(),24);
  press(/^Missing$/);assert.equal(size(),13);
  select(1);
  assert.equal(routes[0].card.id,'q33609');
  assert.equal(routes[0].deck.filled,11);
  assert.equal(routes[0].deck.night,true);
  assert.ok(routes[0].back);
  const a=issue('q33609',10000),b=issue('q33609',18000);
  select(1);press(/^File$/);
  assert.equal(size(),12);
  press(/^Collected$/);
  assert.equal(size(),12);
  assert.ok(find(e=>e.quote===a));
  find(e=>e.dataset.serial===a).children[0].children[0].onclick();
  assert.equal(preview().serial,a);
  select(1);press(/^Swap copy$/);press(/^Swap$/);
  assert.ok(!g.WikiFiling.index(state).bySerial.has(a));
  assert.equal(g.WikiNightBooks.assignments(state).get(b),'The Estate Sale');
  assert.equal(state.wallet.cents,0);
  assert.equal(size(),12);
  (state.story.printStars??={})[b]=true;
  press(/Favorites/);assert.equal(size(),1);
  press(/Flip through pages/);
  assert.equal(all(e=>e.className==='nk-slot').length,4);
  press(/Next ›/);
  assert.ok(find(e=>e.dataset.slot==='7'));
  press(/View all cards/);assert.equal(size(),1);
  press(/^All$/);assert.equal(size(),24);
});

test('Double Life checkout tests the requested float and subject, including exact threshold values',()=>{
  const {state,open,select,press,routes}=guest();
  state.story.redLink.trust=5;state.wallet.cents=1200;
  open('twins');press(/Buy binder/);
  select(0);press(/Find copies/);
  const line=routes[0].deck.previewLine;
  assert.match(line({subject:'q753',grade:49999}),/File this copy in Double Life at checkout/);
  assert.match(line({subject:'q753',grade:50000}),/Doesn’t fit/);
  assert.match(line({subject:'q33609',grade:100}),/Doesn’t fit/);
  press(/Back to checklist/);
  select(1);press(/Find copies/);
  assert.match(routes[1].deck.previewLine({subject:'q753',grade:900000}),/File this copy in Double Life at checkout/);
  assert.match(routes[1].deck.previewLine({subject:'q753',grade:899999}),/Doesn’t fit/);
});

// Build a trade response without saving it first: automatic filing must see
// the selected pocket on its very first pass over the new serial.
function checkout(engine,{card,deck},grade){
  const state=JSON.parse(JSON.stringify(engine.state)),id=card.id;
  const serial=crypto.randomUUID().replaceAll('-','').slice(0,20);
  const c=state.collection[id]??={Standard:0,Holographic:0,prints:{Standard:[]},serials:{Standard:[]}};
  c.Standard++;c.prints.Standard.push(grade);c.serials.Standard.push(serial);
  assert.ok(engine.applySnapshot(JSON.stringify(state),{key:deck.rewardKey,id,nightPocket:deck.nightPocket,serial}));
  return serial;
}

test('old checkout links cannot bypass an open or sealed Redacted clue',()=>{
  const {state,engine,open,press}=guest();
  state.wallet.cents=800;state.story.redLink.trust=5;
  open('redacted');press(/Buy binder/);
  for(const index of [0,3]){
    const id=restricted[index];
    const serial=checkout(engine,{card:{id},deck:{rewardKey:'night:The Redacted Files',nightPocket:{bookId:'redacted',index}}},550000);
    assert.ok(state.collection[id].serials.Standard.includes(serial));
    assert.deepEqual(Object.keys(state.story.redLink.books.redacted.slots),[]);
  }
});

test('Night purchases recheck the delivered grade and never replace a filled pocket',()=>{
  const {state,engine,open,select,press,routes}=guest();
  state.story.redLink.trust=5;state.wallet.cents=1200;
  open('twins');press(/Buy binder/);
  select(0);press(/Find copies/);
  const slots=()=>state.story.redLink.books.twins.slots;
  checkout(engine,routes[0],900000);
  assert.deepEqual(Object.keys(slots()),[]);
  const pristine=checkout(engine,routes[0],49999);
  assert.equal(slots()[0].serial,pristine);
  checkout(engine,routes[0],100);
  assert.equal(slots()[0].serial,pristine);
  press(/Back to checklist/);select(1);press(/Find copies/);
  const ruined=checkout(engine,routes[1],900000);
  assert.equal(slots()[1].serial,ruined);
  assert.equal(slots()[0].serial,pristine);
});

test('The last Night purchase pays once and a refill keeps the original reward',()=>{
  const {state,engine,open,select,press,routes,issue,find,day}=guest();
  state.wallet.cents=450;
  open('estate');press(/Buy binder/);
  select(1);
  const book=routes[0].deck;
  const bound=state.story.redLink.books.estate.starters;
  for(const [i,slot] of book.cards.entries()){
    if(i===1||bound[i])continue;
    issue(slot.subject);select(i);press(/^File$/);
  }
  select(1);
  find(n=>n.className==='nk-books').isConnected=true;
  day(7);
  const serial=checkout(engine,routes.at(-1),100000);
  routes.at(-1).back();
  assert.ok(find(n=>n.textContent?.includes?.('deposited')));
  assert.equal(state.story.redLink.books.estate.slots[1].serial,serial);
  assert.equal(state.wallet.cents,5000);
  assert.equal(state.story.redLink.trust,3);
  assert.equal(state.story.redLink.trustStamps.length,2);
  day(14);
  press(/Open completed book/);select(1);press(/Return to My Cards/);
  select(1);press(/Find copies/);
  const next=checkout(engine,routes.at(-1),200000);
  assert.equal(state.story.redLink.books.estate.slots[1].serial,next);
  assert.equal(state.wallet.cents,5000);
  assert.equal(state.story.redLink.trust,3);
  assert.equal(state.story.redLink.trustStamps.length,2);
});

test('Both printings use five distinct photographs and five different completion jackets',()=>{
  const {open,state,all,g}=guest();
  const volumes=['estate','twins','redacted','errors','black'];
  const photos=new Set();
  for(const version of [1,2])for(const paid of [0,5000]){
    state.story.redLink.books=Object.fromEntries(volumes.map(id=>[id,{
      ...(version===2?{version}:{}),starters:{},slots:{},paid
    }]));
    open();
    const covers=all(e=>e.className==='nk-cover');
    assert.deepEqual(covers.map(c=>c.dataset.volume),volumes);
    for(const cover of covers){
      assert.equal(cover.dataset.print,String(version));
      const img=cover.children.find(n=>n.className==='nk-photo');
      assert.equal(img.src,g.WikiJackets.photo('night:'+cover.dataset.volume+(paid?':paid':'')));
      assert.match(img.src,/^assets\/jackets\/.+\.svg$/);
      assert.match(read(img.src),/<image [^>]+href="data:image\/jpeg;base64,/);
      photos.add(img.src);
    }
  }
  assert.equal(photos.size,10);
});

test('New volumes use drawable catalogue prints. All regular slots have a real source',()=>{
  const {open,state,all,find,press,engine,g}=guest();
  state.wallet.cents=20000;state.story.redLink.trust=12;
  const subjects=new Set();
  for(const id of ['estate','twins','redacted','black','errors']){
    open(id);
    assert.equal(find(e=>e.className==='nk-photo').src,g.WikiJackets.photo('night:'+id));
    const credit=find(e=>e.className==='jacket-credit');
    assert.equal(credit.children.filter(e=>e.tag==='a'&&e.href).length,2);
    if(id==='redacted')for(const subject of restricted){
      assert.ok(engine.drawable(subject));
      assert.ok(g.OddWorldAtlas.sources.get(subject)?.length);
      subjects.add(subject);
    }
    for(const n of all(e=>e.className!=='nk-photo'&&e.dataset.atlasArtId||e.preview||e.id&&e.tag==='span')){
      const subject=n.dataset.atlasArtId||n.id;
      assert.match(subject,/^q\d+$/);
      assert.ok(engine.drawable(subject));
      assert.ok(g.OddWorldAtlas.sources.get(subject)?.length);
      subjects.add(subject);
    }
    press(/Buy binder/);
    assert.equal(state.story.redLink.books[id].version,2);
  }
  assert.equal(subjects.size,56);
});

test('An unversioned save keeps its bound prints, assignments, notes and awards beside new purchases',()=>{
  const {open,issue,select,find,press,g,state,engine}=guest();
  const ids='camera aurora lighthouse firefly funicular sailingstones hotair astrolabe nautilus coelacanth ammonite greatwave luna opal amber origami cyanotype labyrinth chladni orrery pulsar theremin discoball voyager'.split(' ');
  const estate={starters:{},slots:{},paid:5000},books={estate};
  const stored=[];
  ids.forEach((subject,i)=>{
    if([0,2,4,7,9,10,12,14,17,19,22].includes(i)){
      estate.starters[i]={subject,finish:i===12?'Illustrator':'Standard',grade:34242,serial:crypto.randomUUID().replaceAll('-','').slice(0,20)};
    }else{
      const serial=issue(subject);
      estate.slots[i]={serial,subject,finish:'Standard'};stored.push(serial);
    }
  });
  for(const [id,subject] of [['twins','paperclip'],['redacted','paperclip']]){
    const serial=issue(subject,10000);
    books[id]={starters:{},slots:{0:{serial,subject,finish:'Standard'}},paid:0};
    stored.push(serial);
  }
  state.story.redLink.books=books;state.story.redLink.trust=12;state.wallet.cents=3000;
  assert.ok(engine.save());
  const copy=engine.parseSave(JSON.stringify(state));
  assert.ok(copy);
  const before=JSON.stringify(books);
  const shelf=g.WikiNightBooks.assignments(copy);
  assert.equal(shelf.size,15);
  for(const serial of stored)assert.ok(shelf.has(serial));
  assert.deepEqual({...g.WikiNightBooks.progress(copy).get('The Estate Sale')},{total:24,filled:24});
  open();
  assert.ok(find(e=>e.className==='nk-imprint'&&e.textContent==='Pacific sunset'));
  for(const key of ['night:estate:paid','night:twins','night:redacted']){
    assert.ok(find(e=>e.src===g.WikiJackets.photo(key)));
  }
  open('estate');press(/Flip through pages/);
  assert.ok(find(e=>e.textContent?.includes?.('Keep the Aurora')));
  open('redacted');select(1);
  assert.ok(find(e=>e.className==='nk-lead'&&e.textContent.includes('concentric steps')));
  assert.equal(JSON.stringify(books),before);
  open('errors');press(/Buy binder/);
  assert.equal(state.story.redLink.books.errors.version,2);
  assert.equal(state.wallet.cents,1500);
  assert.equal(state.story.redLink.books.estate.version,undefined);
  assert.equal(JSON.stringify(state.story.redLink.books.estate),JSON.stringify(estate));
  assert.equal(g.WikiNightBooks.assignments(state).size,15);
  open('estate');select(23);press(/Return to My Cards/);
  select(23);press(/^File$/);
  assert.ok(find(e=>e.textContent?.includes?.('already paid')));
  assert.equal(state.wallet.cents,1500);
  assert.equal(state.story.redLink.books.estate.slots[23].serial,stored[12]);
});
