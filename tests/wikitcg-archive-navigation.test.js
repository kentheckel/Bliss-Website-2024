// Offline regression tests for Archive navigation. All storage and profile calls stay in the fixture.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

class Element {
  constructor(tag) {
    this.tag=tag; this.children=[]; this.dataset={}; this.value=''; this.isConnected=true;
    this.classList={add:name=>{this.className=[this.className,name].filter(Boolean).join(' ');}};
  }
  append(...children){for(let child of children){
    if(typeof child==='string')child=Object.assign(new Element('#text'),{textContent:child});
    child.parent=this;this.children.push(child);}}
  insertBefore(child,next){child.parent=this;this.children.splice(this.children.indexOf(next),0,child);}
  replaceChildren(...children){this.children=[];this.append(...children);}
  replaceWith(...children){for(const c of children)c.parent=this.parent;this.parent.children.splice(this.parent.children.indexOf(this),1,...children);}
  remove(){if(this.parent)this.replaceWith();}
  setAttribute(k,v){this[k]=v;}
  addEventListener(){} focus(){}
  getBoundingClientRect(){return {top:0};}
  showModal(){this.open=true;}
  close(){this.open=false;}
  *walk(){yield this;for(const child of this.children)yield* child.walk();}
  matches(s){return s===this.tag||('.'+this.className)===s;}
  querySelectorAll(s){return [...this.walk()].filter(n=>n.matches(s));}
  querySelector(s){return [...this.walk()].find(n=>n.matches(s));}
  closest(s){return this.matches(s)?this:this.parent?.closest(s);}
  find(label){return [...this.walk()].find(n=>n.textContent===label);}
  click(label){const el=this.find(label);assert.ok(el,label);assert.ok(!el.disabled);return el.onclick();}
}

const print={id:'g',finish:'Full Art',serial:'1'.repeat(20)+'zguitarcut',grade:12345};
const book={name:'Six strings',cover:'Pine',items:[print],public:true};
function fixture(disk=new Map()) {
  const card={article:'Guitar',id:print.id,title:'Guitar'};
  const state={story:{club:{books:[structuredClone(book)]}},collection:{
    g:{serials:{'Full Art':[print.serial]},prints:{'Full Art':[print.grade]}}
  },wallet:{}};
  const main=new Element('main'),body=new Element('body'),location={};
  const api={toast(){},openPacks(){location.hash='#packs';}};
  const g=vm.createContext({
    structuredClone,AbortSignal,Event,dispatchEvent(){},location,getComputedStyle:()=>({overflowY:'auto'}),
    history:{replaceState(_s,_t,hash){location.hash=hash;}},
    document:{body,createElement:t=>new Element(t)},sessionStorage:{
      getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)
    },
    OddAccount:{storageKey:'local-A'},OddEngine:{state,owned:()=>true,campaignTransaction:fn=>fn(state)},
    ODD_CARDS:[card],OddExchange:{cash:String},OddCatalogBrowser:{collectingDecks:()=>[]},
    OACampaignCollection:{rewardDecks:[]},WikiSpecialPrints:{edition:()=>({})},
    WikiInspectCard:{trigger:face=>face},OddBinder:{cardFace:()=>new Element('div'),editionFamily:()=>print.finish,editionLabel:()=>print.finish}
  });
  g.window=g;
  for(const file of ['story.js','campaign.js','club.js','press.js','museum.js']){
    vm.runInContext(readFileSync(new URL('../games/odd-atlas/'+file,import.meta.url),'utf8'),g,{filename:file});
  }
  function go(key='gallery/0'){location.hash='#story/'+key;return g.AtlasClub.render(main,api);}
  return {g,main,body,state,go,location};
}

test('Locked and invalid chapter links recover to the campaign with a working next step and stable story titles',async()=>{
  const {g,main,state,location}=fixture();
  state.story.niCleared1=true;
  for(const id of [24,99,'unknown']){
    location.hash='#story/campaign/'+id;
    await g.OACampaign.render(main);
    assert.equal(location.hash,'#story/campaign');
    assert.ok(main.find(id===24?'Chapter 24 is locked. Complete chapter 23 to unlock it.':'That chapter is unavailable. Night Inventory has 36 chapters.'));
    assert.equal(main.find('Continue chapter 2').href,'#story/campaign/2');
  }
  location.hash='#story/chapters';
  await g.OACampaign.render(main);
  assert.ok(main.querySelector('.cw-originals').open);
  for(const [i,title] of g.OddStory.originals.entries())assert.equal(main.find(title).parent.href,'#story/original/'+(i+1));
});

test('Gazette progress opens the Pack Room without claiming and a successful claim offers the same shortcut',async()=>{
  const {g,go,main,location}=fixture();
  g.fetch=async()=>({ok:true,json:async()=>({issue:{publication:'2026-12-28',stories:[{id:'g',views:1200,gain:400}]}})});
  g.OddMerch={editions:[{id:'test',title:'Music'}]};
  g.OddEngine.featuredFor=()=>g.ODD_CARDS;
  let claims=0;
  g.OddEngine.claimPress=async()=>++claims===1;
  for(const packs of [0,2,3]){
    g.OddEngine.fieldwork=()=>({day:10,packs});
    g.OddEngine.pressStatus=()=>packs>=3?'ready':'opening';
    await go('press');
    if(packs===3)await main.click('Claim this issue’s booster');
    else assert.ok(main.find(packs+'/3 packs opened today'));
    main.click('Go to Pack Room');
    assert.equal(location.hash,'#packs');
  }
  g.fetch=async()=>({ok:false});
  await go('press');
  main.click('Go to Pack Room');
  assert.equal(location.hash,'#packs');
  assert.equal(claims,1);
});

test('Foundry inspects the claimed serial, never a replacement, and the empty notebook picker exits to Binders',async()=>{
  const {g,main,state,body,go}=fixture();
  state.story.foundryGuitar=print.serial;
  let opened;
  g.OddBinder.inspect=(id,api,finish,{serial})=>{opened=[id,finish,serial];};
  go('foundry');
  main.click('Inspect my Guitar Silhouette');
  assert.deepEqual(opened,[print.id,print.finish,print.serial]);
  state.collection={};
  go('foundry');
  assert.ok(!main.find('Inspect my Guitar Silhouette'));
  assert.ok(main.find('Find this card'));
  await go('museum');
  main.click('+ Place a piece');
  const dialog=body.querySelector('dialog');
  dialog.click('Notebooks');
  const link=dialog.find('Open My Binders');
  assert.equal(link.href,'#binder');
  link.onclick();
  assert.equal(dialog.open,false);
});

test('An exhibit containing all held prints links to packs without changing its contents',()=>{
  const {main,go,state,location}=fixture();
  state.story.club.books[0].public=false;
  go();main.click('Add a card');main.click('Go to Pack Room');
  assert.equal(location.hash,'#packs');
  assert.deepEqual(state.story.club.books[0].items,book.items);
});

test('Public drafts survive navigation and reload, retain pending names, and cancel cleanly',()=>{
  const disk=new Map();
  const {main,go,state}=fixture(disk);
  go();main.click('Edit exhibit');main.click('Claret');main.click('Rename');
  const input=main.querySelector('input');
  input.value='Four strings';input.oninput();
  go('weekly');go();
  assert.equal(main.querySelector('input').value,'Four strings');
  assert.deepEqual(state.story.club.books[0],book);
  const next=fixture(disk);
  next.go();
  assert.equal(next.main.find('Claret')['aria-pressed'],'true');
  assert.equal(next.main.querySelector('input').value,'Four strings');
  next.main.click('Cancel edits');next.go();
  assert.ok(next.main.find('Edit exhibit'));
  assert.equal(disk.size,0);
});

test('Storage failure keeps edits in memory, scoped to one account and the exact source exhibit',()=>{
  const {main,go,g,state}=fixture();
  delete g.sessionStorage;
  go();main.click('Edit exhibit');main.click('Ochre');
  g.OddAccount.storageKey='local-B';go();
  assert.ok(main.find('Edit exhibit'));
  g.OddAccount.storageKey='local-A';go();
  assert.equal(main.find('Ochre')['aria-pressed'],'true');
  state.story.club.books[0].name='Newer version';go();
  assert.ok(main.find('Edit exhibit'));
  assert.ok(main.find('Newer version'));
  assert.equal(state.story.club.books[0].cover,'Pine');
});

test('Updating a public exhibit clears its tab draft only after a successful local commit',async()=>{
  const disk=new Map(),{main,go,g,state}=fixture(disk);
  g.OddAccount.signedIn=true;
  g.WikiMarket={book:async()=>({profile:'fixture'})};
  g.WikiIdentity={named:()=>true};
  g.OddAccount.syncNow=async()=>true;
  g.OddAccount.trade=async()=>({profile:'fixture',profiles:{fixture:{stats:{exhibits:state.story.club.books}}}});
  go();main.click('Edit exhibit');main.click('Claret');
  const save=g.OddEngine.campaignTransaction;
  g.OddEngine.campaignTransaction=()=>false;
  await main.click('Update public exhibit');
  assert.equal(disk.size,1);
  assert.equal(state.story.club.books[0].cover,'Pine');
  g.OddEngine.campaignTransaction=save;
  await main.click('Update public exhibit');
  assert.equal(disk.size,0);
  assert.equal(state.story.club.books[0].cover,'Claret');
  assert.ok(main.find('Edit exhibit'));
});
