// Exercise the real counter router with a private in-memory collection.
// No browser storage, clock-dependent puzzles, remote calls or posted measurements.
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),vm=require('node:vm');
const code=readFileSync(__dirname+'/../games/odd-atlas/night.js','utf8');
const clerk=readFileSync(__dirname+'/../games/odd-atlas/night-clerk.js','utf8');
function fixture(known=true,realStock=false){
  const story=known?{redLink:{found:true,trust:1,welcome:true,letter:99999}}:{};
  const state={story,collection:{},wallet:{cents:1000}};
  const events=new EventTarget(),entries=[],visits=[];
  let active,modalCount=0,overlay;
  class El extends EventTarget {
    constructor(tag){
      super();this.tag=tag;this.children=[];this.dataset={};this.scrollTop=0;
      this.style={setProperty(){}};
      this.classList={contains:k=>this.className?.split(' ').includes(k),add:k=>{this.className=(this.className||'')+' '+k;}};
    }
    append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
    prepend(n){n.parent=this;this.children.unshift(n);}
    replaceWith(el){el.parent=this.parent;this.parent.children[this.parent.children.indexOf(this)]=el;this.parent=null;}
    remove(){if(this.parent)this.parent.children=this.parent.children.filter(e=>e!==this);this.parent=null;}
    setAttribute(k,v){this[k]=v;}
    focus(){active=this;}
    click(){this.focus();this.onclick({target:this,detail:0});}
    showModal(){this.open=true;modalCount++;}
    close(){if(this.open){this.open=false;this.dispatchEvent(new Event('close'));}}
    *walk(){yield this;for(const n of this.children)yield* n.walk();}
    contains(node){return [...this.walk()].includes(node);}
    get isConnected(){return body.contains(this);}
    querySelector(selector){
      const id=selector.match(/\[data-shelf=["']?([\w-]+)/)?.[1];
      return [...this.walk()].find(n=>id?n.dataset.shelf===id:n.classList.contains(selector.slice(1)));
    }
  }
  const body=new El('body');
  const g=vm.createContext({
    Date:class extends Date{static now(){return Date.UTC(2026,11,30);}},
    Event,crypto,ODD_CARDS:[
      {id:'q435',title:'Library of Alexandria'},{id:'q313742',title:'Pinhole camera'},{id:'q3387426',title:'Atolla jellyfish'}
    ],OddAccount:{paused:false},OddExchange:{cash:String,finishes:['Full Art']},
    OddBinder:{cardFace:()=>new El('card')},WikiSpecialPrints:{byKey:key=>({name:key})},
    OddEngine:{state,owned:()=>false,parseSave:JSON.parse,campaignTransaction:fn=>fn(state,()=>{})},
    document:{body,createElement:tag=>new El(tag),get activeElement(){return active;},querySelector:()=>overlay?.open?overlay:null},
    addEventListener:events.addEventListener.bind(events),dispatchEvent:events.dispatchEvent.bind(events),
    matchMedia:()=>({matches:true}),requestAnimationFrame:fn=>fn(),
    WikiDiscovery:{enter:(_,route)=>entries.push(route)},
    MutationObserver:class{constructor(fn){this.fn=fn;}observe(el){el.change=this.fn;}disconnect(){}},
    WikiInspectCard:{bind(){},open(){overlay=new El('dialog');overlay.showModal();},create(){
      const element=new El('div'),mirror=new El('div');
      mirror.className='wi-mirror';mirror.firstElementChild=new El('div');element.append(mirror);
      return {element,flip(){element.dataset.side='back';element.change();}};
    }}
  });
  g.window=g;
  vm.runInContext(clerk,g,{filename:'night-clerk.js'});
  vm.runInContext(code,g,{filename:'night.js'});
  const night=g.WikiNight;
  g.WikiNightBooks={open:()=>night.open('books')};
  // Shelf modules own their content. Keep the real router, modal and links between modules.
  for(const id of ['singles','bounties','packs','books','club']){
    if(realStock&&id==='singles')continue;
    night.register(id,{title:id,description:'test',render:ctx=>visits.push({id,ctx})});
  }
  const find=selector=>body.querySelector(selector);
  return {state,events,night,entries,visits,find,room:()=>find('.nr-room'),g,viewer:()=>overlay,
    back:()=>find('.nr-nav').querySelector('.nr-back'),active:()=>active,count:()=>modalCount};
}

test('a direct shelf request cannot skip the red door, and only a knock enters',()=>{
  const f=fixture(false);
  f.night.open('packs',undefined,'friend');
  const room=f.room();
  assert.equal(room.tag,'dialog');assert.ok(room.open);
  assert.equal(room.dataset.page,'door');assert.ok(f.back().hidden);
  assert.equal(f.visits.length,0);assert.ok(!f.find('.nr-shelf'));
  const flip=f.find('.nr-entry').querySelector('.nr-btn');
  flip.click();assert.deepEqual(f.entries,[]);
  flip.click();assert.deepEqual(f.entries,['friend']);
  assert.equal(room.dataset.page,'home');assert.ok(f.find('.nr-letter'));
  assert.equal(f.count(),1);
});

test('every counter destination reuses one modal, starts at the top and restores the counter',()=>{
  const f=fixture(),initial=JSON.stringify(f.state);
  f.night.open();
  const room=f.room();
  for(const id of ['singles','bounties','packs','books','club','drawer']){
    const target=id==='drawer'?'.nr-drawer':'[data-shelf="'+id+'"]';
    assert.equal(room.dataset.page,'home');assert.ok(f.back().hidden);
    room.scrollTop=270;
    f.find(target).click();
    assert.equal(room.dataset.page,id);assert.equal(room.scrollTop,0);
    assert.ok(!f.back().hidden);assert.ok(room.contains(f.active()));
    room.scrollTop=120;
    f.back().click();
    assert.equal(room.dataset.page,'home');assert.equal(room.scrollTop,270);
    assert.equal(f.active(),f.find(target),'focus returned to the original shelf');
  }
  assert.equal(f.count(),1);assert.equal(JSON.stringify(f.state),initial);
});

test('the clerk can offer another tip without movement, new rewards or navigation',()=>{
  const f=fixture(),initial=JSON.stringify(f.state);
  f.night.open();
  const line=f.find('.nr-line'),first=line.textContent;
  f.find('.nr-talk').click();
  assert.notEqual(line.textContent,first);
  assert.equal(f.room().dataset.page,'home');
  assert.equal(JSON.stringify(f.state),initial);
});

test('a binder source link returns to its book, then the counter, without leaking history',()=>{
  const f=fixture();
  for(const id of ['packs','singles']){
    f.night.open('books');
    f.visits.at(-1).ctx.visit(id);
    assert.equal(f.room().dataset.page,id);
    f.back().click();assert.equal(f.room().dataset.page,'books');
    f.back().click();assert.equal(f.room().dataset.page,'home');
    f.night.open(id);f.back().click();assert.equal(f.room().dataset.page,'home');
  }
});

test('exit, account restore, and navigation dismiss only the current room and notify the shop once',()=>{
  const f=fixture(),closed=[];
  for(const kind of ['button','atlas:restored','hashchange']){
    const previous=closed.length;
    f.night.open('home',()=>closed.push(kind));
    const room=f.room();
    f.night.open('books');
    if(kind==='button')f.find('.nr-close').click();
    else f.events.dispatchEvent(new Event(kind));
    assert.ok(!room.open);assert.ok(!f.room());
    room.close();
    assert.equal(closed.length,previous+1);assert.equal(closed.at(-1),kind);
  }
  assert.equal(f.count(),3);
});

test('the rank shortcut returns focus to trust, not to the bottom drawer off screen',()=>{
  const f=fixture();f.night.open();
  f.find('.nr-trust').click();
  assert.equal(f.room().dataset.page,'drawer');
  f.back().click();
  assert.equal(f.active(),f.find('.nr-trust'));
});

test('an exact print has a reaction only after checkout and inspection, including with reduced motion',()=>{
  const f=fixture(true,true);
  f.night.open('singles');
  f.find('.nr-print').click();f.viewer().close();
  assert.ok(!f.find('.nr-response'));
  f.find('.nr-lot').querySelector('.nr-btn').click();
  assert.ok(!f.find('.nr-response'));
  f.find('.nr-bill').querySelector('.nr-btn').click();
  assert.equal(f.state.wallet.cents,390);
  assert.ok(f.viewer().open);assert.ok(!f.find('.nr-response'));
  f.viewer().close();
  const line=f.find('.nr-response').querySelector('.nr-line').textContent;
  assert.match(line,/Library of Alexandria/);
  assert.ok(!f.find('.nr-owl'));
  f.back().click();
  assert.equal(f.find('.nr-line').textContent,line);
  f.find('.nr-talk').click();assert.notEqual(f.find('.nr-line').textContent,line);
  assert.equal(f.state.story.redLink.trust,2);
});

test('a deal is specific to the trade and its room, even when an old viewer closes late',()=>{
  const f=fixture();
  f.night.open('bounties');
  const ctx=f.visits.at(-1).ctx;
  ctx.react({kind:'trade',id:'stack',given:'Plywood',count:47});
  assert.match(f.find('.nr-line').textContent,/47 copies of Plywood/);
  ctx.refresh();
  f.g.WikiInspectCard.open();
  f.visits.at(-1).ctx.react({kind:'trade',id:'wood',grade:912345});
  f.room().close();f.night.open();
  const before=f.find('.nr-line').textContent;
  f.viewer().close();
  assert.equal(f.find('.nr-line').textContent,before);
  assert.ok(!f.find('.nr-response'));
});

test('letter, key, all the lots, six trades and five binders have distinct lines and playable gestures',()=>{
  const {reply}=fixture().g.WikiNightClerk,lines=new Set();
  const families={pack:'evidence rejects links wreck sheet regret stock',trade:'wood stack dots ice creases photos',
    single:'salt invisible struck splinter deleted wrongback',binder:'estate twins errors redacted black',letter:'_',key:'_',auction:'_'};
  for(const [kind,choices] of Object.entries(families))for(const id of choices.split(' ')){
    const [motion,line]=reply({kind,id,key:id,title:'Plywood',grade:900001,count:47,given:'Paper',first:true,bound:11,cost:253},String);
    assert.match(motion,/^(shuffle|nod|study|delight|shiver|wink)$/);
    assert.doesNotMatch(line,/undefined|NaN/);
    assert.ok(!lines.has(line));lines.add(line);
  }
  assert.notEqual(reply({kind:'trade',id:'wood',grade:999990})[0],reply({kind:'trade',id:'wood',grade:900001})[0]);
});

test('the clerk shuffles, rests between beats and stops when hidden, reduced or off the counter',()=>{
  const f=fixture(),{g}=f,motion=new EventTarget(),clock=new Map(),positions=[];
  let seq=0,art;
  const queue=fn=>{clock.set(++seq,fn);return seq;};
  const step=t=>{
    assert.equal(clock.size,1);
    const [id,fn]=clock.entries().next().value;
    clock.delete(id);fn(t);
  };
  const ctx=new Proxy({translate:(x,y)=>positions.push([x,y])},{get:(obj,k)=>obj[k]||(()=>({addColorStop(){}}))});
  const create=g.document.createElement;
  Object.assign(g,{
    Image:class{constructor(){art=this;}},Path2D:class{},matchMedia:()=>motion,
    setTimeout:queue,requestAnimationFrame:queue,clearTimeout:id=>clock.delete(id),cancelAnimationFrame:id=>clock.delete(id)
  });
  g.document=Object.assign(new EventTarget(),g.document,{createElement(tag){
    const node=create(tag);
    if(tag==='canvas')node.getContext=()=>ctx;
    return node;
  }});
  f.night.open();art.onload();
  assert.ok(f.find('.nr-owl'));
  const rest=positions.splice(0);
  step(461);step(478);positions.length=0;
  step(1230);assert.notDeepEqual(positions.splice(0),rest);
  step(2350);assert.equal(clock.size,1);
  g.document.hidden=true;g.document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(clock.size,0);
  g.document.hidden=false;g.document.dispatchEvent(new Event('visibilitychange'));
  motion.matches=true;motion.dispatchEvent(new Event('change'));
  assert.ok(f.find('.nr-owl').hidden);assert.equal(clock.size,0);
  motion.matches=false;motion.dispatchEvent(new Event('change'));
  assert.equal(clock.size,1);
  f.find('.nr-drawer').click();
  assert.equal(clock.size,0);
  f.back().click();f.room().close();
  assert.equal(art.onload,null);
  motion.dispatchEvent(new Event('change'));
  assert.equal(clock.size,0);
});
