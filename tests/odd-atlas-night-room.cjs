// Exercise the real counter router with a private in-memory collection.
// No browser storage, clock-dependent puzzles, remote calls or posted measurements.
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),vm=require('node:vm');
const code=readFileSync(__dirname+'/../games/odd-atlas/night.js','utf8');
const clerk=readFileSync(__dirname+'/../games/odd-atlas/night-clerk.js','utf8');
function fixture(known=true,realStock=false){
  const story=known?{redLink:{found:true,trust:1,welcome:true,letter:99999}}:{};
  const state={story,collection:{},wallet:{cents:1000}};
  const events=new EventTarget(),entries=[],visits=[],credits=[];
  let active,modalCount=0,overlay,now=Date.UTC(2026,11,30);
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
    Date:class extends Date{
      constructor(...args){super(...(args.length?args:[now]));}
      static now(){return now;}
    },
    Event,crypto,ODD_CARDS:[
      {id:'q435',title:'Library of Alexandria'},{id:'q313742',title:'Pinhole camera'},{id:'q3387426',title:'Atolla jellyfish'},
      {id:'q228039',title:'Key'}
    ],OddAccount:{paused:false},OddExchange:{cash:String,finishes:['Full Art']},
    OddBinder:{cardFace:()=>new El('card')},WikiSpecialPrints:{byKey:key=>({name:key})},
    OddEngine:{state,owned:()=>false,parseSave:JSON.parse,campaignTransaction:fn=>fn(state,(...args)=>credits.push(args))},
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
    credits,at:time=>{now=time;},claim:()=>[...body.walk()].find(n=>n.tag==='button'&&n.textContent==='Take the master key'),
    back:()=>find('.nr-nav').querySelector('.nr-back'),active:()=>active,count:()=>modalCount};
}

test('The Splinter reveals its engraving by light alone as the whole card turns',()=>{
  const {g}=fixture();
  g.performance=performance;
  g.cancelAnimationFrame=()=>{};
  const make=g.document.createElement;
  g.document.createElement=tag=>{
    const node=make(tag);
    node.style.setProperty=(key,val)=>{node.style[key]=val;};
    return node;
  };
  vm.runInContext(readFileSync(__dirname+'/../games/odd-atlas/inspect-card.js','utf8'),g);
  const face=g.document.createElement('div');
  Object.assign(face.dataset,{press:'splinter',finish:'Full Art',subject:'q239788'});
  face.style.clipPath='polygon(0% 0%, 100% 0%, 100% 90%, 90% 100%, 0% 100%)';
  const model=g.WikiInspectCard.create(face,{serial:'a'.repeat(20)+'zsplinter',grade:944701});
  model.element.clientWidth=320;
  const style=model.element.querySelector('.wi-body').style;
  assert.equal(style['--nr-ink-light'],'0.000');
  for(const x of [-40,40,160,220]){
    model.drag(x,0);
    assert.equal(style['--nr-ink-light'],'1.000');
    assert.equal(style['--nr-tilt'],undefined);
  }
  model.release();
  assert.equal(model.element.dataset.side,'back');
  assert.equal(model.element.querySelector('.wi-mirror').style.clipPath,face.style.clipPath);
  model.reset();
  assert.equal(model.element.dataset.side,'front');
  assert.equal(style['--nr-ink-light'],'0.000');
});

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

test('desk notes cycle without movement, new rewards or navigation',()=>{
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

const week=7*86400000,first=Date.UTC(2027,0,3,23,59,59);
test('day-one trust is banked but stock rollovers and extra deals cannot accelerate stamps',()=>{
  const f=fixture(),red=f.state.story.redLink;
  red.trust=0;
  f.at(first);
  assert.equal(f.night.rank(),0);
  for(const [points,level] of [[1,1],[4,2],[7,3],[12,3],[60,3]]){
    f.night.awardTrust(red,points);
    assert.equal(f.night.rank(),level);
  }
  f.at(first+1000); // Monday's rotation a second after the first deal
  f.night.awardTrust(red,1);
  f.at(first+week-1);f.night.awardTrust(red,1);
  assert.equal(red.trust,86);
  assert.deepEqual([...red.trustStamps],[first]);
  f.night.open('drawer');assert.ok(!f.claim());
  for(const [i,level] of [4,4,5,5,5,6].entries()){
    f.at(first+(i+1)*week-1);f.night.awardTrust(red,1);
    assert.equal(red.trustStamps.length,i+1);
    f.at(first+(i+1)*week);f.night.awardTrust(red,1);
    assert.equal(red.trustStamps.length,i+2);
    assert.equal(f.night.rank(),level);
    f.night.open('drawer');assert.equal(!!f.claim(),i===5);
  }
});

test('weekly stamps never replace the point requirement at 24, 48 or 84 trust',()=>{
  const f=fixture(),red=f.state.story.redLink;
  red.trust=0;
  for(const [i,points] of [5,18,1,23,1,1,34].entries()){
    f.at(first+i*week);f.night.awardTrust(red,points);
    assert.equal(f.night.rank(),[2,3,4,4,5,5,5][i]);
  }
  assert.equal(red.trust,83);
  assert.equal(red.trustStamps.length,7);
  f.night.open('drawer');assert.ok(!f.claim());
  f.at(first+7*week);f.night.awardTrust(red,1);
  assert.equal(red.trustStamps.length,7);
  assert.equal(f.night.rank(),6);
});

test('legacy points and earned stamps survive inactivity, without passive or backfilled stamps',()=>{
  const f=fixture(),red=f.state.story.redLink;
  red.trust=90;
  const original=JSON.stringify(red);
  f.at(first);f.night.open();f.find('.nr-drawer').click();
  assert.equal(f.night.rank(),3);assert.ok(!f.claim());
  assert.equal(JSON.stringify(red),original);
  f.night.awardTrust(red,1);
  f.at(first+10*week+5000);f.night.open('drawer');
  assert.deepEqual([...red.trustStamps],[first]);
  f.night.awardTrust(red,1);
  assert.equal(red.trust,92);
  assert.equal(red.trustStamps.length,2);
  assert.equal(f.night.rank(),4);
  f.at(first+week);f.night.awardTrust(red,1);
  assert.equal(red.trustStamps.length,2,'an older device clock cannot fill in a skipped week');
  f.at(first+11*week);f.night.awardTrust(red,1);
  assert.equal(red.trustStamps.length,3,'future weeks stay anchored to the first stamp');
});

test('a stale key button checks the latest ledger and cannot issue a second print',()=>{
  const f=fixture(),red=f.state.story.redLink;
  for(let i=0;i<7;i++){f.at(first+i*week);f.night.awardTrust(red,12);}
  f.night.open('drawer');
  const stale=f.claim(),seventh=red.trustStamps.pop();
  stale.click();assert.equal(f.credits.length,0);assert.ok(!red.drawer);
  red.trustStamps.push(seventh);
  f.night.open('drawer');
  const claim=f.claim();claim.click();claim.click();
  assert.match(red.drawer,/zmasterkey$/);
  assert.deepEqual(f.credits,[['q228039','Full Art',404,true,red.drawer]]);
  assert.ok(!f.claim());
});

test('an already-issued master key retains its rank and cannot be claimed again',()=>{
  const f=fixture(),red=f.state.story.redLink;
  red.trust=24;red.drawer='a'.repeat(20)+'zmasterkey';
  const original=JSON.stringify(red);
  f.night.open('drawer');assert.equal(f.night.rank(),6);
  assert.ok(!f.claim());assert.equal(f.credits.length,0);
  assert.equal(JSON.stringify(red),original);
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
  assert.deepEqual([...f.state.story.redLink.trustStamps],[f.g.Date.now()]);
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

test('letter, key, all the lots, six trades and five binders have distinct receipt notes and cues',()=>{
  const {reply}=fixture().g.WikiNightClerk,lines=new Set();
  const families={pack:'evidence rejects links wreck sheet regret stock',trade:'wood stack dots ice creases photos',
    single:'salt invisible struck splinter deleted wrongback',binder:'estate twins errors redacted black',letter:'_',key:'_',auction:'_'};
  for(const [kind,choices] of Object.entries(families))for(const id of choices.split(' ')){
    const [motion,line]=reply({kind,id,key:id,title:'Plywood',grade:900001,count:47,given:'Paper',first:true,bound:11,cost:253},String);
    assert.match(motion,/^(shuffle|nod|study|delight|shiver|wink)$/);
    assert.doesNotMatch(line,/undefined|NaN|owl|talons|wing|feathers|claws/i);
    assert.ok(!lines.has(line));lines.add(line);
  }
  assert.notEqual(reply({kind:'trade',id:'wood',grade:999990})[0],reply({kind:'trade',id:'wood',grade:900001})[0]);
});

test('the index puts the limited draw first and keeps the six regular departments numbered',()=>{
  const f=fixture();
  f.night.register('twelve',{title:'Last twelve off the press',description:'Free draw'});
  f.night.open();
  const rows=f.find('.nr-shelves').children;
  assert.deepEqual(rows.map(n=>n.dataset.shelf),['twelve','singles','bounties','packs','books','club','drawer']);
  assert.deepEqual(rows.map(n=>n.querySelector('.nr-index').textContent),['XII','01','02','03','04','05','06']);
  assert.ok(!f.find('.nr-owl')&&!f.find('.nr-painting'));
});

test('a note moves only on a cue and stops on reduced motion, tab hide, navigation or leaving',()=>{
  const f=fixture(),{g}=f,motion=new EventTarget(),active=new Set();
  const create=g.document.createElement;
  let plays=0;
  g.matchMedia=()=>motion;
  g.document=Object.assign(new EventTarget(),g.document,{createElement(tag){
    const node=create(tag);
    node.animate=()=>{
      assert.equal(node.className,'nr-line');
      const id=++plays;
      active.add(id);
      return {cancel:()=>active.delete(id)};
    };
    return node;
  }});
  f.night.open();
  assert.equal(active.size,1);
  f.find('.nr-talk').click();
  assert.deepEqual([...active],[2]);
  g.document.hidden=true;g.document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(active.size,0);
  f.find('.nr-talk').click();
  assert.equal(plays,2);
  g.document.hidden=false;g.document.dispatchEvent(new Event('visibilitychange'));
  f.find('.nr-talk').click();
  assert.equal(active.size,1);
  motion.matches=true;motion.dispatchEvent(new Event('change'));
  assert.equal(active.size,0);
  const before=f.find('.nr-line').textContent;
  f.find('.nr-talk').click();
  assert.notEqual(f.find('.nr-line').textContent,before);
  assert.equal(plays,3);
  motion.matches=false;motion.dispatchEvent(new Event('change'));
  f.find('.nr-talk').click();
  assert.equal(active.size,1);
  f.find('.nr-drawer').click();
  assert.equal(active.size,0);
  f.back().click();f.room().close();
  assert.equal(active.size,0);
});
