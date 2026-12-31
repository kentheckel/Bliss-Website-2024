// node --test tests/odd-atlas-night-packs.cjs
// Real catalog, engine, night market, purchases and reload. No external requests.
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const read=f=>fs.readFileSync(__dirname+'/../games/odd-atlas/'+f,'utf8');
const monday=Date.UTC(2026,11,28);
class Element {
  constructor(tag){
    this.tag=tag;this.children=[];this.dataset={};this.style={setProperty(){}};
    this.classes=new Set();
    this.classList={contains:k=>this.classes.has(k),add:k=>this.classes.add(k),remove:k=>this.classes.delete(k)};
  }
  set className(s){this.classes=new Set(s.split(' '));}
  setAttribute(k,v){this[k]=v;}
  focus(){} addEventListener(){}
  showModal(){this.open=true;}
  append(...items){for(const x of items){x.parent=this;this.children.push(x);}}
  replaceChildren(...items){this.children=[];this.append(...items);}
  replaceWith(x){const i=this.parent.children.indexOf(this);this.parent.children[i]=x;x.parent=this.parent;}
  closest(){return this;}
  *walk(){yield this;for(const x of this.children)yield* x.walk();}
}
function guest(disk=new Map()){
  let now=monday,inspected;
  class Clock extends Date {
    constructor(...args){super(...(args.length?args:[now]));}
    static now(){return now;}
  }
  const body=new Element('body');
  const g=vm.createContext({
    Date:Clock,crypto,console,URL,structuredClone,TextEncoder,TextDecoder,Event,AbortController,atob,btoa,
    navigator:{},addEventListener(){},dispatchEvent(){},OddAccount:{paused:false,changed(){}},
    localStorage:{getItem:key=>disk.get(key)??null,setItem:(k,v)=>disk.set(k,v)},
    document:{body,addEventListener(){},createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t)}
  });
  g.window=g;
  for(const [,name] of read('index.html').matchAll(/data-game="([^"]+)"/g)){
    vm.runInContext(read(name),g,{filename:name});
    if(name==='engine.js')break;
  }
  g.OddBinder={cardFace(subject,finish,opts){return Object.assign(new Element('card'),{subject,finish,...opts});}};
  g.WikiInspectCard={open:(copies,copy)=>{inspected={copy,copies};}};
  vm.runInContext(read('night.js'),g,{filename:'night.js'});
  const reactions=[],register=g.WikiNight.register;
  g.WikiNight.register=(id,page)=>register(id,{...page,render:ctx=>page.render({...ctx,react:deal=>reactions.push(deal)})});
  for(const file of ['night-clues.js','night-packs.js'])vm.runInContext(read(file),g,{filename:file});
  const engine=g.OddEngine,state=engine.state;
  if(!state.story.redLink){
    state.story.redLink={found:true,trust:1};
    state.wallet.cents=100000;
    assert.equal(engine.save(),true);
  }
  const find=fn=>[...body.walk()].filter(fn);
  const all=cls=>find(e=>e.classList.contains('np-'+cls));
  const pick=id=>{
    g.WikiNight.open('packs');
    const row=find(e=>e.dataset.lot===id)[0];
    assert.ok(row,'Missing lot '+id);row.onclick();
  };
  return {g,disk,state,engine,all,find,pick,reactions,open:()=>g.WikiNight.open('packs'),
    go:w=>{now=monday+w*604800000;},day:n=>{now=monday+n*86400000;},inspected:()=>inspected};
}
test('all seven weekly designs file seven bought cards, never double-charge and survive reload',()=>{
  const {state,disk,engine,go,pick,all,find,inspected,reactions}=guest();
  const prices={rejects:650,evidence:800,links:900,wreck:750,sheet:325,regret:425,stock:250};
  const known=new Set();
  let total=0;
  for(const [i,id] of Object.keys(prices).entries()){
    go(Math.floor(i/3));pick(id);
    if(id==='links')for(let hop=0;hop<6;hop++)all('pick')[hop%2].onclick();
    const silhouettes=find(e=>e.tag==='card');
    const buy=all('buy')[0];
    assert.ok(buy&&!buy.disabled,id);
    const title=all('heading')[0].textContent;
    assert.equal(reactions.length,i,'preview is not a sale');
    const before=state.wallet.cents;
    buy.onclick();buy.onclick();
    assert.equal(reactions.length,i+1);
    const deal=reactions[i];
    assert.deepEqual([deal.kind,deal.id,deal.title,deal.cost,deal.first],['pack',id,title,prices[id],true]);
    const slip=state.story.redLink.packs[id];
    for(const pull of slip.cards)assert.match(pull.id,/^q[0-9]+$/);
    const saved=JSON.stringify(state);
    for(const replay of [false,true]){
      const pack=engine.revealNight(id,JSON.parse(JSON.stringify(slip)),replay);
      assert.ok(pack?.night&&pack.replay===replay);
      assert.equal(engine.revealNight(id,slip),null);
      assert.equal(engine.file(pack.ticket),null);
      engine.tear(pack.ticket,'bottom','left');
      engine.extract(pack.ticket);engine.flip(pack.ticket);
      for(let index=0;index<7;index++){
        assert.equal(pack.cards[pack.index].serial,slip.cards[index].serial);
        if(index<6)engine.next(pack.ticket);
      }
      assert.equal(engine.file(pack.ticket),pack);
      assert.equal(engine.opening,null);
      assert.equal(JSON.stringify(state),saved);
    }
    assert.equal(engine.revealNight(id,{...slip,week:slip.week-1},true),null);
    assert.equal(engine.revealNight(id,{...slip,cards:slip.cards.slice().reverse()},true),null);
    assert.equal(slip.cards.length,7);
    assert.equal(state.packsOpened,++total);
    assert.equal(state.story.redLink.trust,1+total);
    assert.equal(state.story.redLink.trustStamps.length,1+Math.floor(i/3));
    assert.equal(state.wallet.cents,before-prices[id]+Object.entries(state.wallet.deckHonors||{})
      .filter(([key])=>!known.has(key)).reduce((sum,[key,v])=>{known.add(key);return sum+v.cents;},0));
    assert.equal(new Set(slip.cards.map(c=>c.id)).size,7);
    assert.ok(engine.parseSave(JSON.stringify(state)));
    for(const [idx,c] of slip.cards.entries()){
      assert.ok(engine.origin(c.serial)?.pack,'Night pack provenance survives 3D inspection');
      const counts=state.collection[c.id];
      assert.equal(counts.serials[c.finish].at(-1),c.serial);
      assert.equal(counts.prints[c.finish].at(-1),c.condition);
      assert.ok(counts.purchased[c.finish]>0);
      assert.ok(state.story.myPackPrints.includes(c.serial));
      if(id==='evidence'){
        assert.equal(c.id,silhouettes[idx].subject);
        assert.equal(c.serial.slice(20),silhouettes[idx].serial.slice(20));
        assert.equal(c.condition,silhouettes[idx].condition);
      }
    }
    if(id==='rejects')assert.ok(slip.cards.some(c=>c.serial.endsWith('zstruck')));
    if(id==='wreck')assert.ok(slip.cards.filter(c=>c.serial.endsWith('zsalt')&&c.condition>=800000).length>=6);
    if(id==='links')assert.equal(slip.cards.at(-1).finish,'Holographic');
    assert.equal(all('print').length,7);
    if(id==='sheet'){
      assert.equal(all('joined').length,7);
      for(const tile of all('joined'))tile.onclick();
      assert.equal(all('torn').length,7);
    }
    all('print')[2].onclick();
    assert.equal(inspected().copy.serial,slip.cards[2].serial);
    assert.equal(inspected().copies.length,7);
    pick(id);assert.equal(all('print').length,7);
  }
  const other=guest(disk);
  assert.equal(other.state.packsOpened,7);
  other.go(7);other.pick('rejects');other.all('buy')[0].onclick();
  assert.equal(other.reactions.length,1);
  assert.equal(other.reactions[0].first,false);
  assert.equal(other.state.story.redLink.trust,8);
  assert.deepEqual([...other.state.story.redLink.trustStamps],[monday,monday+604800000,monday+2*604800000]);
  assert.equal(other.state.packsOpened,8);
});
test('the clerk reacts to a saved pack once, even if the wrapper or its receipt is reopened',()=>{
  const {g,pick,all,reactions}=guest(),openings=[];
  g.WikiOpenNightPack=(id,art,slip,replay)=>openings.push([id,replay]);
  pick('rejects');all('buy')[0].onclick();
  all('replay')[0].onclick();
  pick('rejects');all('replay')[0].onclick();
  assert.deepEqual(openings,[['rejects',false],['rejects',true],['rejects',true]]);
  assert.equal(reactions.length,1);
  assert.equal(reactions[0].id,'rejects');
});
test('See Also offers 64 free, distinct, valid seven-subject routes before checkout',()=>{
  const {g,pick,all,state,engine}=guest();
  const names=new Set(g.ODD_CARDS.filter(c=>c.source==='catalog'&&engine.drawable(c.id)).map(c=>c.title));
  const routes=new Set(),before=JSON.stringify(state);
  for(let branch=0;branch<64;branch++){
    pick('links');
    for(let hop=0;hop<6;hop++){
      assert.match(all('source')[0].href,/^https:\/\/en\.wikipedia\.org\/wiki\//);
      assert.equal(all('pick').length,2);
      const next=all('pick')[(branch>>hop)&1];
      assert.ok(names.has(next.textContent));
      next.onclick();
    }
    const path=all('trail')[0].textContent;
    assert.equal(new Set(path.split(' → ')).size,7);
    routes.add(path);assert.ok(all('buy')[0]);
  }
  assert.equal(routes.size,64);assert.equal(JSON.stringify(state),before);
});
test('entry, funds, clock rollover, interrupted saves and stale receipts are guarded',()=>{
  const {g,state,engine,open,pick,all,go,reactions}=guest();
  state.story.redLink.trust=0;open();assert.equal(all('row').length,0);
  state.story.redLink.trust=1;state.wallet.cents=1;pick('evidence');assert.ok(all('buy')[0].disabled);
  state.wallet.cents=10000;engine.save();
  pick('evidence');go(1);all('buy')[0].onclick();assert.equal(state.packsOpened,0);
  go(0);pick('evidence');
  const write=g.localStorage.setItem;
  g.localStorage.setItem=()=>{throw Error('Storage full');};
  all('buy')[0].onclick();g.localStorage.setItem=write;
  assert.equal(state.wallet.cents,10000);assert.equal(state.packsOpened,0);assert.equal(state.story.redLink.packs,undefined);
  assert.equal(state.story.redLink.trustStamps,undefined);
  assert.equal(reactions.length,0);
  pick('evidence');const stale=all('buy')[0];pick('evidence');all('buy')[0].onclick();
  stale.onclick();assert.equal(state.wallet.cents,9200);assert.equal(state.packsOpened,1);
  assert.equal(reactions.length,1);
});

test('all 42 weekly rotations can be previewed without buying, including six retired checklists',()=>{
  const {go,open,pick,all,find,state}=guest();
  const issues=new Set(),cuts=new Set();
  for(let w=0;w<42;w++){
    go(w);open();
    const ids=all('row').map(el=>el.dataset.lot);
    assert.equal(new Set(ids).size,3);
    for(const id of ids){
      pick(id);
      if(id==='links')continue;
      assert.ok(all('buy')[0]&&!all('buy')[0].disabled,id+' · week '+w);
      if(id==='stock')issues.add(all('wrapper')[0].src);
      if(id==='evidence')cuts.add(find(el=>el.tag==='card'&&el.finish==='Full Art')[0].subject);
    }
  }
  assert.equal(issues.size,6);
  assert.equal(cuts.size,4);
  assert.equal(state.packsOpened,0);
  assert.equal(state.story.redLink.packs,undefined);
});

test('36 singles use unique drawable catalog articles and named conditions across 12 days',()=>{
  const {g,engine,find,day}=guest();
  const catalog=new Set(g.ODD_CARDS.filter(c=>c.source==='catalog'&&engine.drawable(c.id)).map(c=>c.id));
  const seen=new Set();
  for(let i=0;i<12;i++){
    day(i);g.WikiNight.open('singles');
    const cards=find(e=>e.tag==='card');
    assert.equal(cards.length,3);
    const keys=new Set();
    for(const card of cards){
      assert.ok(catalog.has(card.subject),'Not an eligible print: '+card.subject);
      assert.ok(!seen.has(card.subject));seen.add(card.subject);
      keys.add(card.serial.slice(21));
      assert.ok(Number.isInteger(card.condition)&&card.condition>=0&&card.condition<1e6);
    }
    assert.equal(keys.size,3);
  }
  assert.equal(seen.size,36);
});
test('extra paper is scheduled once, reaches light players by day six and never becomes an eighth inventory item',async()=>{
  const {g,engine,state,day}=guest(),clues=g.WikiNightClues;
  for(let seed=0;seed<13;seed++){
    const s={story:{nightPost:{first:monday/86400000,draws:0,seed}}};
    const hits=[];
    for(let i=1;i<80;i++)if(clues.deal(s))hits.push(i);
    assert.deepEqual(hits,[3+seed]);
  }
  const s={story:{nightPost:{first:monday/86400000,draws:0,seed:12}}};
  day(4);assert.ok(!clues.deal(s));
  day(5);assert.ok(clues.deal(s));
  assert.ok(!clues.deal(state)); // Already inside.
  state.story.redLink.requestedPost=true;
  assert.ok(clues.deal(state));
  assert.ok(!state.story.redLink.requestedPost);
  assert.ok(!clues.deal(state));
  delete state.story.redLink;
  state.story.nightPost={first:monday/86400000,draws:2,seed:0};
  g.navigator.locks={request:async(k,fn)=>fn()};
  assert.ok(engine.save());
  const before=state.packsOpened;
  const pack=await engine.deal('midnight');
  assert.ok(pack.invitation);
  assert.equal(pack.cards.length,7);
  assert.equal(state.story.myPackPrints.length,7);
  assert.equal(state.packsOpened,before+1);
  assert.ok(engine.parseSave(JSON.stringify(state)).story.nightPost.sent);
  engine.dismissOpening();
  assert.ok(!(await engine.deal('midnight')).invitation);
});
test('merchant and withdrawn listing have distinct weekly appearances, then retire',()=>{
  const {g,state,day}=guest(),clues=g.WikiNightClues;
  delete state.story.redLink;
  let visits=0;
  for(let i=0;i<7;i++){
    day(i);
    const host={querySelector(){return null;},prepend(n){visits++;assert.match(n.innerHTML,/404/);}};
    clues.whisper(host);clues.dealer(host);
  }
  assert.equal(visits,2);
  const hits=[];
  for(let i=0;i<100;i++)clues.stamp({dataset:{},append:()=>hits.push(i)},String(i),950000);
  assert.ok(hits.length>1&&hits.length<15);
  state.story.redLink={found:true};
  for(let i=0;i<7;i++){
    day(i);clues.whisper({});clues.dealer({});
    clues.stamp({},String(i),950000);
  }
});
