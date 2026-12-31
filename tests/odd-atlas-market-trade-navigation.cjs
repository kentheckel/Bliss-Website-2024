// node --test tests/odd-atlas-market-trade-navigation.cjs
// Exercise both marketplace scripts with an in-memory listing book and no network.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const read=file=>require('node:fs').readFileSync(__dirname+'/../games/odd-atlas/'+file,'utf8');
const settle=()=>new Promise(resolve=>setImmediate(resolve));
class Element {
  constructor(tag){
    this.tag=tag;this.children=[];this.dataset={};this.events={};this.className='';this.scrollTop=0;
    this.classList={add:s=>this.className+=' '+s,toggle(){}};
  }
  setAttribute(k,v){this[k]=v;}
  addEventListener(k,fn){this.events[k]=fn;}
  showModal(){this.open=true;}
  close(value){this.returnValue=value;this.open=false;this.events.close();}
  get isConnected(){return this.tag==='body'||!!this.parent?.isConnected;}
  get childElementCount(){return this.children.length;}
  getBoundingClientRect(){return {top:200};}
  focus(){this.focused=true;}
  scrollIntoView(){}
  click(){assert.ok(!this.disabled,this.textContent);return this.onclick({currentTarget:this});}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null;}
  place(index,items){
    for(let item of items){
      if(typeof item==='string')item=Object.assign(new Element('text'),{textContent:item});
      item.remove();item.parent=this;this.children.splice(index++,0,item);
    }
  }
  append(...items){this.place(this.children.length,items);}
  prepend(...items){this.place(0,items);}
  insertBefore(item,ref){this.place(this.children.indexOf(ref),[item]);}
  after(...items){this.parent.place(this.parent.children.indexOf(this)+1,items);}
  replaceChildren(...items){for(const child of this.children)child.remove();this.append(...items);}
  *walk(){for(const c of this.children){yield c;yield* c.walk();}}
  querySelectorAll(selector){
    return [...this.walk()].filter(c=>selector.split(',').some(s=>
      s==='[data-offer-trade]'?c.dataset.offerTrade!==undefined:
      s==='input[type=search]'?c.tag==='input'&&c.type==='search':
      s.startsWith('.')?c.className.split(' ').includes(s.slice(1)):c.tag===s));
  }
  querySelector(s){return this.querySelectorAll(s)[0];}
}
const target={subject:'red',serial:'wanted-12345678',seller:'dealer1',ask:800,grade:115,finish:'Foil'};
const mine={...target,subject:'blue',serial:'own-00000001',seller:'me',mine:true};
async function market(listings=[target]){
  const body=new Element('body'),book={profile:'me',swaps:[],listings};
  const node=t=>new Element(t),query=s=>body.querySelector(s);
  const g=vm.createContext({
    document:{body,createElement:node,querySelector:query,querySelectorAll:s=>body.querySelectorAll(s)},
    CustomEvent,AbortSignal,addEventListener(){},removeEventListener(){},dispatchEvent(){},
    requestAnimationFrame:fn=>fn(),setInterval(){},clearInterval(){},
    fetch:async()=>({ok:!book.offline,json:async()=>structuredClone(book)}),
    ODD_CARDS:[{id:'red',title:'Red fox'},{id:'blue',title:'Blue bird'}],
    OddAccount:{signedIn:true},OddExchange:{cash:n=>'$'+n/100},OddMerch:{editions:[]},
    OddEngine:{state:{wallet:{cents:10000},collection:{},pinnedSets:[]}},
    WikiPrintTreatment:()=>'',WikiMarketHistory:{prices:()=>Object.assign(node('div'),{className:'mh-prices'})},
    WikiFavorites:{control:()=>node('div')},WikiBinderSales:{locks:()=>({}),control:()=>node('div')},
    WikiInspectCard:{stage:()=>node('div'),trigger:()=>node('button')},
    WikiFiling:{index:()=>({targets:()=>[]})},
    OddBinder:{cardFace:()=>node('div'),openCards:opts=>{g.filed=opts;}}
  });
  g.window=g;
  for(const file of ['trades.js','collector-market.js'])vm.runInContext(read(file),g,{filename:file});
  g.WikiMarket.open();await settle();
  const button=text=>body.querySelectorAll('button').find(b=>b.textContent===text);
  function click(text){const b=button(text);assert.ok(b,'Missing '+text);return b.click();}
  function choose(){
    const search=query('input');search.value='Fox';search.oninput();
    click('Filters');
    const [edition,sort]=body.querySelectorAll('select');
    edition.value='Foil';edition.onchange();sort.value='high';sort.onchange();
    query('dialog').scrollTop=314;query('.mx-cover').click();
  }
  function offer(){query('dialog').scrollTop=58;click('Offer a trade');}
  function verifyResults(){
    assert.equal(query('input').value,'Fox');
    assert.deepEqual(body.querySelectorAll('select').map(s=>s.value),['Foil','high','']);
    assert.equal(query('.mx-filter-toggle')['aria-expanded'],'true');
    assert.equal(query('dialog').scrollTop,314);
  }
  return {g,book,query,button,click,choose,offer,verifyResults};
}

test('Back to listing restores the exact copy, comparison and filtered shelf from review',async()=>{
  const {query,click,choose,offer,verifyResults}=await market([target,{...target,ask:50,serial:'other-87654321'},mine]);
  choose();
  query('dialog').scrollTop=109;query('.mx-cover').click();offer();
  query('.wt-picker').querySelector('button').click();click('Review offer');
  await click('Back to listing');
  assert.equal(query('.mx-notes').querySelectorAll('dd').at(-1).textContent,'…12345678');
  assert.equal(query('[data-offer-trade]').focused,true);
  assert.equal(query('dialog').scrollTop,58);
  click('← Back');assert.equal(query('dialog').scrollTop,109);
  click('← Back to results');verifyResults();
});

test('Sell and filed-print round trip rechecks both sides before resuming the same offer',async()=>{
  const {g,book,query,click,choose,offer,verifyResults}=await market([target,{...target,ask:50,serial:'second'}]);
  choose();query('dialog').scrollTop=88;query('.mx-cover').click();offer();click('List a card');
  const search=query('input');search.value='bird';search.oninput();
  click('Manage filed prints in My Cards');assert.equal(g.filed.scope,'filed');
  g.filed.onReturn();await settle();
  assert.equal(query('input').value,'bird');
  book.listings=[mine,{...target,ask:900}];
  await click('Return to offer');
  assert.equal(query('.wt-copy').querySelectorAll('small').at(-1).textContent,'#12345678');
  assert.match(query('.wt-picker').querySelector('button').textContent,/Blue bird/);
  await click('Back to listing');assert.equal(query('.mx-price').textContent,'$9');
  click('← Back');assert.equal(query('dialog').scrollTop,88);
  assert.equal(query('.mx-gallery').querySelectorAll('.mx-cover').length,1);
  assert.match(query('.mx-cover')['aria-label'],/\$9/);
  click('← Back to results');verifyResults();
});

test('Unavailable listings cannot silently switch to another copy or seller',async()=>{
  for(const replacement of [{serial:'another'},{seller:'another'},{mine:true},{expires_at:'2000-01-01'}]){
    const {book,query,click,choose,offer,verifyResults}=await market();
    choose();offer();click('List a card');
    book.listings=[{...target,...replacement}];
    await click('Return to offer');
    assert.match(query('.mx-status').textContent,/no longer available/);
    assert.equal(query('.wt-desk'),undefined);verifyResults();
  }
});

test('A failed recheck can be retried and a different seller profile cannot inherit a trade',async()=>{
  const {g,book,button,click,choose,offer}=await market();
  choose();offer();click('List a card');click('My listings');
  book.offline=true;await click('Return to offer');assert.equal(button('Return to offer').disabled,false);
  book.offline=false;await click('Return to offer');click('List a card');
  click('Manage filed prints in My Cards');
  book.profile='other';g.filed.onReturn();await settle();
  assert.equal(button('Return to offer'),undefined);
});

test('Completing a bulk listing keeps the offer shortcut on My listings',async()=>{
  const {g,book,query,click,choose,offer}=await market();
  // Exercise the real market batch callback with a stubbed bulk editor and account.
  let submit;
  g.WikiBulkList={createDraft:()=>({scope:'extras'}),draw:editor=>{submit=editor.submit;}};
  g.OddAccount.trade=async(op,body)=>{
    assert.equal(op,'batchList');book.listings.push(...body.copies);return {listed:1};
  };
  choose();offer();click('List a card');click('Bulk list cards');
  await submit([mine]);assert.equal(query('h2').textContent,'My listings');
  await click('Return to offer');
  assert.match(query('.wt-picker').querySelector('button').textContent,/Blue bird/);
});

test('Navigating away during a recheck leaves the new page alone and forgets the old offer',async()=>{
  const {g,query,button,click,choose,offer}=await market();
  const previous=g.fetch;
  let release;
  g.fetch=()=>new Promise(resolve=>{release=()=>resolve(previous());});
  choose();offer();click('List a card');
  const pending=click('Return to offer');
  click('Browse');release();await pending;
  assert.ok(query('.mx-query'));click('Sell');
  assert.equal(button('Return to offer'),undefined);
});

test('A print sold while reviewing an offer leads back to the original filtered results',async()=>{
  const {book,query,click,choose,offer,verifyResults}=await market([target,mine]);
  choose();offer();query('.wt-picker').querySelector('button').click();click('Review offer');
  book.listings=[mine];await click('Back to listing');
  assert.match(query('.mx-status').textContent,/no longer available/);
  assert.equal(query('.wt-desk'),undefined);verifyResults();
});

test('A pinned suggestion keeps its target through Sell and returns to Trades without a fake listing link',async()=>{
  const {g,book,query,button,click}=await market();
  g.OddEngine.state.pinnedSets=['book'];
  g.WikiFiling.index=()=>({targets:()=>[{deck:{binder:true,id:'book'}}],slot:()=>null,candidates:()=>[]});
  click('Trades');click('Red fox · Foil');click('List a card');
  book.listings.push(mine);await click('Return to offer');
  assert.equal(query('.wt-copy').querySelectorAll('small').at(-1).textContent,'#12345678');
  assert.equal(button('Back to listing'),undefined);
  click('← Trades');assert.ok(button('Refresh trades'));
  click('Sell');assert.equal(button('Return to offer'),undefined);
});
