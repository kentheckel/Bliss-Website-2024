// Exercise the real marketplace and Card Finder with an offline, in-memory listing book.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const settle=()=>new Promise(resolve=>setImmediate(resolve));
class Element extends EventTarget {
  constructor(tag){
    super();this.tag=tag;this.children=[];this.dataset={};this.className='';this.scrollTop=0;
    this.classList={add:name=>this.className+=' '+name,toggle(){}};
  }
  get childElementCount(){return this.children.length;}
  get firstChild(){return this.children[0];}
  get isConnected(){return this.tag==='body'||!!this.parent?.isConnected;}
  setAttribute(key,value){this[key]=value;}
  getBoundingClientRect(){return {top:160};}
  showModal(){this.open=true;}
  close(){this.open=false;this.dispatchEvent(new Event('close'));}
  focus(){this.focused=true;}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(el=>el!==this);this.parent=null;}
  place(i,children){
    for(let child of children){
      if(typeof child==='string')child=Object.assign(new Element('text'),{textContent:child});
      child.remove();child.parent=this;this.children.splice(i++,0,child);
      if(this.tag==='select'&&!this.value)this.value=child.value;
    }
  }
  append(...items){this.place(this.children.length,items);}
  prepend(...items){this.place(0,items);}
  insertBefore(item,ref){this.place(this.children.indexOf(ref),[item]);}
  after(...items){this.parent.place(this.parent.children.indexOf(this)+1,items);}
  replaceWith(...items){this.after(...items);this.remove();}
  replaceChildren(...items){for(const child of this.children)child.remove();this.append(...items);}
  *walk(){for(const child of this.children){yield child;yield*child.walk();}}
  matches(sel){
    if(sel==='dialog[open]')return this.tag==='dialog'&&this.open;
    if(sel==='[data-bounty]')return !!this.dataset.bounty;
    if(sel==='[data-find-bounty]')return !!this.dataset.findBounty;
    if(sel.startsWith('.'))return this.className.split(' ').includes(sel.slice(1));
    return sel===this.tag;
  }
  closest(sel){return this.matches(sel)?this:this.parent?.closest(sel);}
  querySelectorAll(s){return [...this.walk()].filter(el=>s.split(',').some(part=>el.matches(part)));}
  querySelector(s){return this.querySelectorAll(s)[0];}
  find(label){return [...this.walk()].find(el=>el.textContent===label);}
  click(label){const b=this.find(label);assert.ok(b,label);assert.ok(!b.disabled);return b.onclick();}
}

const card={id:'nautilus',title:'Nautilus'},pack={id:'ocean',title:'Ocean',art:'ocean.png'};
const serial='1'.repeat(20)+'zinside';
const bounty={id:'one',dealer:'Aquarium',subject:card.id,stamp:'inside',finish:'Full Art',amount:45000,
  maxGrade:100000,originalOnly:true,expires:'2099-01-01T00:00:00Z'};
const copy={subject:card.id,serial,finish:'Full Art',grade:99999,ask:2400};
const collectionOf=(c=copy)=>({[c.subject]:{prints:{[c.finish]:[c.grade]},serials:{[c.finish]:[c.serial]}}});
async function fixture({bounties=[bounty],listings=[],collection={},sales=[],signedIn=true,filed=new Map(),stars=[]}={}){
  const book={profile:'me',bounties,listings,sales,offers:[]},events=new EventTarget();
  const create=tag=>new Element(tag),body=create('body'),state={collection,wallet:{cents:50000},pocket:{unlocked:[pack.id]}};
  const calls=[],chances=[],inspected=[],stock={};
  function modal(){const d=create('dialog');body.append(d);d.showModal();return d;}
  const g=vm.createContext({
    AbortSignal,AbortController,CustomEvent,queueMicrotask,location:{href:'#packs'},setInterval(){},clearInterval(){},
    document:{body,createElement:create,querySelector:s=>body.querySelector(s),querySelectorAll:s=>body.querySelectorAll(s)},
    addEventListener:events.addEventListener.bind(events),removeEventListener:events.removeEventListener.bind(events),
    dispatchEvent:events.dispatchEvent.bind(events),
    Option:function(textContent,value){return Object.assign(create('option'),{textContent,value});},
    fetch:async()=>({ok:true,json:async()=>structuredClone(book)}),
    ODD_CARDS:[card],OddAccount:{signedIn},OddExchange:{cash:n=>'$'+n/100,buyPrice:()=>250},
    OddBinder:{cardFace:()=>create('div')},WikiInspectCard:{trigger:()=>create('button'),open:items=>inspected.push(items),stage:()=>create('div')},
    WikiMarketHistory:{prices:()=>Object.assign(create('div'),{className:'mh-prices'})},
    WikiPrintTreatment:(_id,_finish,_grade,id)=>id?.endsWith('zinside')?'Cutaway':'',
    WikiSpecialPrints:{byKey:key=>key==='inside'?{key,name:'Cutaway'}:undefined},
    WikiBinderSales:{locks:()=>({filed,blocks:(_subject,id)=>filed.has(id)}),plan:()=>({skipped:false})},
    WikiFavorites:{protected:id=>stars.includes(id)},OddMerch:{editions:[pack]},
    OACampaignCollection:{subjectCount:()=>1},OddPocket:{unlockAt:{}},
    OddEngine:{state,poolFor:()=>[card],owned:id=>!!state.collection[id],stock:()=>({stock}),
      gear:{pack:()=>pack,offerSlots:()=>1},editionChance:(id,c)=>{chances.push(c);return 0.01;}},
    OddSelectPack:(id,opts)=>{calls.push([id,opts.preview]);modal();}
  });
  g.window=g;
  for(const file of ['collector-market.js','catalog-browser.js']){
    vm.runInContext(readFileSync(new URL('../games/odd-atlas/'+file,import.meta.url),'utf8'),g,{filename:file});
  }
  g.WikiMarket.open(()=>calls.push('close'),null,false,id=>{calls.push([id,'shop']);modal();},null,'bounties');
  await settle();
  return {body,board:body.querySelector('dialog'),book,state,calls,chances,inspected,stock,g};
}

test('An original-only request finds the stamped pack, never a purchase, and resumes the exact bounty after a pull',async()=>{
  const {body,board,chances,calls,state,stock}=await fixture({bounties:[{...bounty,id:'first',filled:true},bounty]});
  stock.ocean=1;board.scrollTop=280;
  board.click('Find this print');
  const finder=body.querySelector('.card-finder');
  assert.equal(chances[0].id,'nautilus');
  assert.deepEqual([...chances[0].editionKeys],['inside']);
  assert.equal(chances[0].editionLabel,'Cutaway');
  assert.ok(finder.find('Required print · Full Art · Cutaway · Float under 0.100000'));
  assert.match(finder.querySelectorAll('p')[1].textContent,/Pull this print yourself/);
  assert.equal(finder.querySelector('.finder-market'),undefined);
  finder.querySelector('.finder-sealed').onclick();await settle();
  assert.deepEqual(calls,[['ocean',true]]);
  const wrapper=body.querySelectorAll('dialog[open]').at(-1);
  assert.notEqual(wrapper,board);
  state.collection=collectionOf();wrapper.close();await settle();
  assert.equal(board.scrollTop,280);
  const [first,second]=board.querySelectorAll('[data-bounty]');
  assert.ok(first.find('Filled'));assert.equal(second.querySelector('select').focused,true);
  assert.equal(second.querySelector('select').value,serial);
  second.click('Review sale for $450');
  assert.ok(board.find('Review bounty sale'));
});

test('Eligible marketplace requests constrain both availability and the nested listings by stamp, finish and strict float',async()=>{
  const {board,body,calls}=await fixture({bounties:[{...bounty,originalOnly:false}],listings:[
    copy,{...copy,grade:100000,ask:1},{...copy,serial:'2'.repeat(20)+'zxray',ask:2},
    {...copy,finish:'Standard',ask:3},{...copy,subject:'other',ask:4}
  ]});
  board.click('Find this print');await settle();
  const finder=body.querySelector('.card-finder');
  assert.ok(finder.find('1 copy for sale at '));assert.ok(finder.find('$24'));
  assert.ok(!finder.find('Make an offer'));
  finder.click('View listings');await settle();
  const market=body.querySelectorAll('dialog[open]').at(-1);
  assert.equal(market.querySelectorAll('.mx-cover').length,1);
  assert.ok(market.find('$24'));
  market.close();finder.click('‹ Back to bounty');await settle();
  assert.deepEqual(calls,[]);assert.ok(board.querySelector('[data-find-bounty]').focused);
  board.close();assert.deepEqual(calls,['close']);
});

test('Any Full Art keeps the requested finish even when only a Standard copy is listed, and shop dismissal returns to the request',async()=>{
  const {board,body,calls,chances}=await fixture({bounties:[{...bounty,stamp:null,originalOnly:false,maxGrade:1000000}],
    listings:[{...copy,finish:'Standard',serial:'2'.repeat(20)}]});
  board.click('Find this print');await settle();
  const finder=body.querySelector('.card-finder');
  assert.equal(chances[0].editionKeys,undefined);
  assert.equal(chances[0].finish,'Full Art');
  assert.ok(finder.find('Required print · Full Art · Any float'));
  assert.ok(finder.find('No matching editions listed'));
  finder.click('Check market');await settle();
  const market=body.querySelectorAll('dialog[open]').at(-1);
  assert.equal(market.querySelector('input').value,'Nautilus');
  assert.equal(market.querySelectorAll('.mx-cover').length,0);
  market.close();
  finder.querySelector('.finder-booster').onclick();await settle();
  assert.deepEqual(calls,[['ocean','shop']]);
  body.querySelectorAll('dialog[open]').at(-1).close();await settle();
  assert.ok(board.querySelector('[data-find-bounty]').focused);
});

test('Protected copies can be inspected without offering a sale, and purchased prints cannot satisfy an original request',async()=>{
  for(const opts of [{filed:new Map([[serial,{deck:{title:'Shells'}}]])},{stars:[serial]}]){
    const {board,inspected}=await fixture({...opts,collection:collectionOf()});
    if(opts.filed)assert.ok(board.find('Filed in Shells · Protected'));
    assert.ok(board.find('Find this print'));assert.ok(!board.find('Review sale for $450'));
    board.click('Inspect protected print');assert.equal(inspected[0][0].serial,serial);
  }
  const {board}=await fixture({collection:collectionOf(),sales:[copy]});
  assert.ok(board.find('Find this print'));assert.ok(!board.find('Review sale for $450'));
});

test('Existing sale, sign-in, filled and expired states stay separate from the finder',async()=>{
  const {board}=await fixture({listings:[{...copy,mine:true}]});
  assert.ok(board.find('Review sale for $450'));assert.ok(!board.find('Find this print'));
  const guest=await fixture({signedIn:false});
  assert.ok(guest.board.find('Sign in to your player account'));assert.ok(!guest.board.find('Find this print'));
  const closed=await fixture({bounties:[{...bounty,filled:true},{...bounty,id:'two',expires:'2001-01-01'}]});
  assert.ok(closed.board.find('Expired'));assert.ok(closed.board.find('Filled'));
  assert.ok(!closed.board.find('Find this print'));
});

test('Closing a finder launched outside bounties preserves its normal marketplace and offer choices',async()=>{
  const {g,body,board}=await fixture();
  board.close();
  g.OddCatalogBrowser.showCardRoutes(card,g.OddEngine);await settle();
  const finder=body.querySelector('.card-finder');
  assert.ok(finder.find('Browse market'));assert.ok(finder.find('Make an offer'));
  assert.ok(!finder.find('‹ Back to bounty'));
  finder.close();await settle();assert.equal(body.querySelector('dialog'),undefined);
});
