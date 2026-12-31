// node --test tests/odd-atlas-night-bounties.cjs
// Exercise the real dealer, filing rules, collection and save validator offline.
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const read=f=>require('node:fs').readFileSync(__dirname+'/../games/odd-atlas/'+f,'utf8');
class Element {
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};}
  append(...items){for(const item of items){item.parent=this;this.children.push(item);}}
  replaceChildren(...items){this.children=[];this.append(...items);}
  replaceWith(item){item.parent=this.parent;this.parent.children[this.parent.children.indexOf(this)]=item;}
  showModal(){this.open=true;}
  setAttribute(k,v){this[k]=v;}
  closest(){return this;}
  addEventListener(){} focus(){}
  *walk(){yield this;for(const child of this.children)yield* child.walk();}
}
const wood='q219803',puck='q508918';
const content=element=>[...element.walk()].map(n=>n.textContent||'').join(' ');
const slots=article=>[...article.walk()].filter(n=>n.className==='nw-slot');
function guest(){
  const body=new Element('body'),disk=new Map();
  let clock=Date.UTC(2026,11,28),preview;
  class Clock extends Date {static now(){return clock;}}
  const g=vm.createContext({
    Date:Clock,console,crypto,structuredClone,TextEncoder,TextDecoder,Event,navigator:{},matchMedia:()=>({matches:true}),
    addEventListener(){},dispatchEvent(){},OddAccount:{paused:false,changed(){}},
    localStorage:{getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)},
    document:{body,addEventListener(){},querySelector:()=>null,createElement:t=>new Element(t)}
  });
  g.window=g;
  const load=file=>vm.runInContext(read(file),g,{filename:file});
  for(const [,name] of read('index.html').matchAll(/data-game="([^"]+)"/g)){
    if(!name.startsWith('night'))load(name);
    if(name==='binder-sales.js')break;
  }
  g.WikiInspectCard.open=(list,copy)=>{preview=copy;};
  g.OddBinder.cardFace=()=>new Element('div');
  load('night.js');
  const reactions=[],register=g.WikiNight.register;
  g.WikiNight.register=(id,page)=>register(id,{...page,render:ctx=>page.render({...ctx,react:deal=>reactions.push(deal)})});
  load('night-bounties.js');
  const engine=g.OddEngine,s=engine.state;
  s.story.redLink={found:true,trust:0};
  const find=fn=>[...body.walk()].filter(fn);
  function issue(...rows){
    const ids=[];
    assert.ok(engine.campaignTransaction((state,credit)=>{
      for(const [subject,grade,{finish='Standard',purchased=false,stamp='',loose=true,star=false}={}] of rows){
        const serial=crypto.randomUUID().replaceAll('-','').slice(0,20)+stamp;
        credit(subject,finish,grade,purchased,serial);ids.push(serial);
        if(loose)(state.story.binderFiles??={books:{},loose:[]}).loose.push(serial);
        if(star)(state.story.printStars??={})[serial]=true;
        (state.story.myPackPrints??=[]).push(serial);
      }
      return true;
    },true));
    return ids;
  }
  function offer(id){
    g.WikiNight.open('bounties');
    return find(n=>n.dataset.job===id)[0].children.at(-1);
  }
  function review(id){
    const button=offer(id);assert.ok(!button.disabled,button.textContent);button.onclick();
    return find(n=>n.tag==='button' && /^Trade /.test(n.textContent))[0];
  }
  return {g,s,engine,issue,offer,review,find,reactions,job:id=>find(n=>n.dataset.job===id)[0],rows:()=>find(n=>n.className==='nr-copy'),
    preview:()=>preview,next:()=>{clock+=604800000;}};
}

test('weekly trust unlocks accurate previews without consuming stock or issuing rewards',()=>{
  const {g,s,find,offer,next,job}=guest(),red=s.story.redLink;
  const advance=()=>find(n=>n.className==='nr-muted nr-advance')[0];
  g.WikiNight.awardTrust(red,60);
  offer('wood');assert.ok(!advance());
  g.WikiNight.open('singles');assert.equal(advance().children.filter(n=>n.tag==='p').length,3);
  next();g.WikiNight.awardTrust(red,1);
  offer('wood');
  assert.match(content(advance()),/Lookout.*Three of a kind.*3 Standards/);
  next();offer('wood');
  assert.ok(job('dots'));
  assert.match(content(advance()),/Folded corners.*1 Standard/);
  g.WikiNight.awardTrust(red,1);next();g.WikiNight.awardTrust(red,1);
  const before=JSON.stringify(red);
  g.WikiNight.open('singles');
  assert.match(content(advance()),/Confidant/);
  assert.equal(advance().children.filter(n=>n.tag==='p').length,9);
  assert.equal(JSON.stringify(red),before);
});

test('a collector can set a matched spare aside before a bulk sale',()=>{
  const {g,s,issue,offer,find}=guest();
  const [id]=issue([wood,970000],[wood,200000]);
  assert.ok(!offer('wood').disabled);
  find(n=>n.dataset.hold==='wood')[0].onclick();
  g.document.querySelectorAll=()=>[];
  find(n=>n.dataset.copyStar===id)[0].onclick();
  assert.ok(g.WikiFavorites.protected(id));
  assert.ok(offer('wood').disabled);
  assert.equal(s.collection[wood].Standard,2);
});

test('last copy, assigned, favorite and below-threshold copies stay protected',()=>{
  const {g,s,issue,offer}=guest();
  issue([wood,999999]);assert.ok(offer('wood').disabled);
  const [assigned,star]=issue(['luna',980001,{loose:false}],['luna',990001,{star:true}],['luna',799999]);
  assert.ok(g.WikiFiling.index(s).bySerial.has(assigned));
  assert.ok(s.story.printStars[star]);
  assert.match(offer('creases').textContent,/Still need 1 Standard/);
  issue(['luna',800000]);assert.match(offer('creases').textContent,/Review trade · 1 card/);
});

test('exact reviewed serial, float, purchased tail and first-owner tracking survive a single redemption',()=>{
  const {s,issue,offer,review,rows,preview,engine,reactions}=guest();
  const [earned,bought,spare]=issue([wood,899999],[wood,960001,{purchased:true}],[wood,900000,{purchased:true}]);
  const submit=review('wood');
  assert.equal(rows().length,1);
  assert.ok(rows()[0].textContent.includes('0.960001'));
  assert.ok(rows()[0].textContent.includes(bought.slice(0,12).toUpperCase()));
  rows()[0].onclick();assert.equal(preview().serial,bought);
  assert.equal(reactions.length,0);
  submit.onclick();
  const gift=preview().serial;
  assert.ok(gift.endsWith('zsplinter'));
  submit.onclick();
  assert.equal(reactions.length,1);
  const deal=reactions[0];
  assert.deepEqual([deal.kind,deal.id,deal.grade,deal.finish,deal.count,deal.key],['trade','wood',960001,'Standard',1,'splinter']);
  const c=s.collection[wood];
  assert.equal(c.Standard,2);
  assert.deepEqual([...c.serials.Standard],[earned,spare]);
  assert.deepEqual([...c.prints.Standard],[899999,900000]);
  assert.equal(c.purchased.Standard,1);
  assert.equal(c.purchased['Full Art'],1);
  assert.deepEqual([...c.serials['Full Art']],[gift]);
  assert.deepEqual([...s.story.myPackPrints],[earned,spare]);
  assert.ok(offer('wood').disabled);
  assert.equal(s.story.redLink.trust,3);
  assert.ok(engine.parseSave(JSON.stringify(s)));
});

test('a changed selection, changed grade, rollover or failed save cancels the entire trade',()=>{
  const {g,s,issue,review,engine,next,reactions}=guest();
  const [a]=issue([wood,990000],[wood,940000],[wood,100000]);
  const stale=review('wood');
  s.story.printStars={[a]:true};engine.save();
  stale.onclick();
  const changed=review('wood');
  s.collection[wood].prints.Standard[1]=940001;engine.save();
  changed.onclick();
  const expired=review('wood');next();expired.onclick();
  const failed=review('wood');
  g.localStorage.setItem=()=>{throw Error('Disk full');};
  failed.onclick();
  assert.equal(reactions.length,0);
  assert.equal(s.story.redLink.trust,0);
  assert.equal(s.story.redLink.bounties,undefined);
  assert.equal(s.collection[wood].Standard,3);
  assert.equal(s.collection[wood]['Full Art'],0);
});

test('47 matching commons are traded only with a 48th held back, preserving the best copy',()=>{
  const {g,s,issue,offer,review,rows,reactions,job}=guest();
  const [best]=issue(...Array.from({length:47},(_,i)=>['paperclip',i*10000]));
  assert.match(offer('stack').textContent,/Still need 1 more copy$/);
  assert.equal(slots(job('stack')).length,47);
  assert.equal(slots(job('stack')).filter(n=>n.dataset.state==='matched').length,46);
  issue(['paperclip',900000]);
  const submit=review('stack');assert.equal(rows().length,47);
  assert.match(rows()[0].textContent,/0\.900000/);
  submit.onclick();
  assert.deepEqual([...s.collection.paperclip.serials.Standard],[best]);
  assert.ok(s.collection.q159964.serials['Full Art'][0].endsWith('zstruck'));
  const title=id=>g.ODD_CARDS.find(c=>c.id===id).title;
  assert.equal(reactions.length,1);
  const deal=reactions[0];
  assert.deepEqual([deal.id,deal.count,deal.given,deal.title],['stack',47,title('paperclip'),title('q159964')]);
  assert.equal(s.story.redLink.trust,4);
});

test('Cold storage always reserves the fourth slot for the puck and separates the reward',()=>{
  const {issue,offer,preview,job,s,find}=guest();
  const [worn]=issue([puck,800000],[puck,799999]);
  assert.equal(offer('ice').textContent,'Still need 3 Ice');
  const board=job('ice'),row=slots(board);
  assert.deepEqual(row.map(n=>n.dataset.slot),['0','1','2','3']);
  assert.deepEqual(row.map(n=>n.dataset.state),['empty','empty','empty','matched']);
  assert.match(content(board),/3 Ice editions · Different subjects/);
  assert.match(content(row[3]),/Hockey puck.*Standard.*0.800000 or higher/);
  row[3].onclick();assert.equal(preview().serial,worn);
  const gift=[...board.walk()].find(n=>n.className==='nr-prize');
  assert.match(content(gift),/You get.*5 trust.*Hockey puck.*Invisible Ink/);
  gift.onclick();assert.ok(preview().serial.endsWith('zinvisible'));
  assert.equal(s.collection[puck].Standard,2);
  row[0].onclick();
  assert.ok(find(n=>n.className==='nw-options')[0].children.length>=3);
  assert.ok(!find(n=>n.className==='nw-reason').length);
});

test('a sole filed puck names its binder, leaves the Ice slots alone and gives a useful next step',()=>{
  const {g,s,issue,offer,job,find}=guest();
  const [only]=issue([puck,830000,{loose:false}]);
  const {deck}=g.WikiFiling.index(s).bySerial.get(only);
  assert.equal(offer('ice').textContent,'Still need 3 Ice + 1 puck');
  const board=job('ice'),row=slots(board);
  assert.deepEqual(row.map(n=>n.dataset.state),['empty','empty','empty','held']);
  assert.ok(content(board).includes(deck.title));
  assert.match(content(board),/Find another copy/);
  row[3].onclick();
  assert.equal(find(n=>n.textContent==='Manage in binder').length,0);
  assert.ok(find(n=>n.textContent==='Find Hockey puck copies & packs').length);
  assert.ok(g.WikiFiling.index(s).bySerial.has(only));
});

test('a near miss on wear explains the float, and repeated Ice titles only fill one slot',()=>{
  const {issue,offer,job}=guest();
  const ice={finish:'Full Art',stamp:'zice'};
  issue([puck,799999],[puck,799998],['curling',800000,ice],['curling',850000,ice],['curling',50000]);
  assert.equal(offer('ice').textContent,'Still need 2 Ice + 1 puck');
  const board=job('ice');
  assert.deepEqual(slots(board).map(n=>n.dataset.state),['matched','empty','empty','empty']);
  assert.match(content(board),/0.799999.*more worn/);
  assert.match(content(board),/same title fill just one slot/);
});

test('the rotating offers draw one, two or three slots and use the correct float limits',()=>{
  const {issue,offer,job,next}=guest();
  issue(['luna',800000],['luna',200000],['curling',199999],['curling',400000]);
  assert.equal(offer('creases').disabled,false);
  assert.equal(slots(job('creases')).length,1);next();
  assert.equal(offer('photos').disabled,true);
  assert.deepEqual(slots(job('photos')).map(n=>n.dataset.state),['matched','empty']);next();
  assert.equal(offer('dots').disabled,true);
  assert.deepEqual(slots(job('dots')).map(n=>n.dataset.state),['matched','matched','empty']);
});

test('ice bounty needs three distinct stamped subjects and a worn puck',()=>{
  const {s,issue,offer,review,rows,engine}=guest();
  const ice={finish:'Full Art',stamp:'zice'};
  issue(['curling',10000],['curling',950000,ice],['curling',905000,ice],['q23392',10],['q23392',910000,ice],
    [puck,799999],[puck,800000]);
  assert.match(offer('ice').textContent,/Still need 1 Ice/);
  issue(['cube',25000],['cube',890000,ice]);
  const submit=review('ice');assert.equal(rows().length,4);
  submit.onclick();
  assert.deepEqual([...s.collection.curling.prints['Full Art']],[905000]);
  assert.deepEqual([...s.collection[puck].prints.Standard],[799999]);
  assert.ok(s.collection[puck].serials['Full Art'][0].endsWith('zinvisible'));
  assert.equal(s.story.redLink.trust,5);
  assert.equal(s.story.redLink.trustStamps.length,1);
  assert.ok(engine.parseSave(JSON.stringify(s)));
});

test('a two-copy puck cannot fill both requirements if it would leave no puck',()=>{
  const {issue,offer}=guest();
  const ice={finish:'Full Art',stamp:'zice'};
  issue(['curling',10000],['curling',980000,ice],['cube',12000],['cube',910000,ice],
    [puck,970000,ice],[puck,860000]);
  assert.ok(offer('ice').disabled);
  issue([puck,20000]);
  assert.equal(offer('ice').disabled,false);
});

test('all six current Wanted rewards come from the catalog, with no starter prizes',()=>{
  const {g,offer,find,preview,next}=guest(),seen=new Set();
  for(let i=0;i<3;i++){
    offer('wood');
    for(const prize of find(n=>n.className==='nr-prize')){
      prize.onclick();
      const card=g.ODD_CARDS.find(c=>c.id===preview().subject);
      assert.equal(card.source,'catalog',card.title);
      assert.ok(g.OddEngine.drawable(card.id));
      seen.add(card.id);
    }
    next();
  }
  assert.equal(seen.size,6);
});

test('protected reasons, binder location and loose serial are distinct before a trade',()=>{
  const {g,s,issue,offer,review,find,rows}=guest();
  const [bound,star,free]=issue(['luna',980001,{loose:false}],['luna',990001,{star:true}],['luna',900001],[wood,960001]);
  const {deck}=g.WikiFiling.index(s).bySerial.get(bound);
  offer('creases');
  find(n=>n.dataset.protected==='creases')[0].onclick();
  const reasons=find(n=>n.className==='nw-reason').map(n=>n.textContent).join(' ');
  assert.ok(reasons.includes(deck.title));
  assert.match(reasons,/Favorite/);
  assert.match(reasons,/Last copy/);
  let called;
  g.WikiFilingDialog={open:request=>{called=request;return true;}};
  find(n=>n.textContent==='Manage in binder')[0].onclick();
  assert.equal(called.serial,bound);called.onChange();
  const submit=review('creases');
  const info=[...find(n=>n.className==='nw-safe')[0].walk()].map(e=>e.textContent).join(' ');
  assert.ok(info.includes('Stays in '+deck.title));
  assert.ok(info.includes('No binder loses a card.'));
  assert.equal(rows().length,1);
  assert.ok(rows()[0].textContent.includes(free.toUpperCase()));
  submit.onclick();
  assert.ok(g.WikiFiling.index(s).bySerial.has(bound));
  assert.ok(s.collection.luna.serials.Standard.includes(star));
  assert.ok(!s.collection.luna.serials.Standard.includes(free));
});

test('a loose serial filed after review is never traded, even if a second spare exists',()=>{
  const {g,s,issue,review,engine}=guest();
  const [free,second]=issue(['luna',981111],['luna',980001],['luna',400000]);
  const submit=review('creases');
  const place=g.WikiFiling.index(s).targets('luna')[0];
  assert.ok(engine.filePrint(free,place.deck,place.card));
  submit.onclick();
  assert.ok(g.WikiFiling.index(s).bySerial.has(free));
  assert.ok(s.collection.luna.serials.Standard.includes(second));
  assert.equal(s.story.redLink.trust,0);
});

test('a completed binder and optional completed-book extra lock are explained',()=>{
  const {g,s,issue,offer,find}=guest();
  const deck=g.WikiFiling.index(s).targets('luna').find(t=>t.deck.binder&&t.deck.cards.every(c=>g.OddEngine.drawable(c.id))).deck;
  s.pinnedSets=[deck.id];
  issue(...deck.cards.map(c=>[c.id,930000,{loose:false}]),['luna',980000]);
  assert.equal(g.WikiFiling.index(s).count(deck),deck.cards.length);
  s.story.binderSalePolicy='all';
  assert.ok(offer('creases').disabled);
  find(n=>n.dataset.protected==='creases')[0].onclick();
  for(const more of find(n=>n.textContent==='Show more'))while(!more.hidden)more.onclick();
  const reasons=find(n=>n.className==='nw-reason').map(n=>n.textContent);
  assert.ok(reasons.some(x=>x.includes(deck.title)&&x.includes(' · Complete')));
  assert.ok(reasons.some(x=>x.includes('Protected extras')&&x.includes(deck.title)));
});

test('only twelve protected results render at once and a serial finds an off-screen print',()=>{
  const {issue,find,offer}=guest();
  const ids=issue(...Array.from({length:35},(_,i)=>[wood,910000+i,{star:true}]));
  offer('wood');
  find(n=>n.dataset.protected==='wood')[0].onclick();
  const rows=()=>find(n=>n.className==='nr-copy');
  assert.equal(rows().length,12);
  const box=find(n=>n.className==='nw-search')[0];
  box.value=ids[0].toUpperCase();box.oninput();
  assert.equal(rows().length,1);
  assert.ok(rows()[0].textContent.includes(box.value));
  box.value='';box.oninput();
  find(n=>n.textContent==='Show more')[0].onclick();
  assert.equal(rows().length,24);
});
