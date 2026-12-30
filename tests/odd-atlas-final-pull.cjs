// The real filing index, reveal and reward timers run with a disposable save.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const read=file=>require('node:fs').readFileSync(__dirname+'/../games/odd-atlas/'+file,'utf8');

class Element {
  children=[]; isConnected=true; style={setProperty(){}};
  classList={add:c=>this.className+=' '+c,toggle:(c,on)=>on&&this.classList.add(c)};
  setAttribute(k,v){this[k]=v;}
  prepend(child){this.children.unshift(child);}
  append(...items){this.children.push(...items);}
  replaceChildren(...items){this.children=items;}
  contains(item){return this.children.includes(item);}
  remove(){}
}

for(const reduced of [false,true])test('Only the closing print gets the final pocket reveal, reduced motion '+reduced,()=>{
  const timers=[],disk=new Map();
  const g=vm.createContext({
    crypto,structuredClone,TextEncoder,TextDecoder,console,navigator:{},addEventListener(){},
    document:{createElement:()=>new Element(),addEventListener(){}},
    localStorage:{getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)},
    matchMedia:()=>({matches:reduced}),setTimeout:(fn,ms)=>timers.push({fn,ms})
  });
  g.window=g;
  for(const [,file] of read('index.html').matchAll(/data-game="([^"]+)"/g)){
    vm.runInContext(read(file),g,{filename:file});
    if(file==='engine.js')break;
  }
  vm.runInContext(read('celebration.js'),g);
  const progress=g.WikiPackProgress,deck=g.OddCatalogBrowser.collectingDecks().find(d=>d.rewardKey==='edition:wood');
  const state=structuredClone(g.OddEngine.state),finish='Full Art';
  state.pinnedSets=[deck.rewardKey];
  const prints=deck.cards.map(({id,editionKeys},i)=>{
    const serial=String(i+1).padStart(20,'0')+'z'+editionKeys[0];
    state.collection[id]={[finish]:1,prints:{[finish]:[100]},serials:{[finish]:[serial]}};
    return {id,serial,finish};
  });
  const end=prints.at(-2),early=prints.at(-1);
  const extra=(serial)=>{
    const c=state.collection[end.id];
    c[finish]++;c.serials[finish].unshift(serial);c.prints[finish].unshift(0);
    return {...end,serial};
  };
  const wrong=extra('1'.repeat(20)),loose=extra('2'.repeat(20)+'zwood');
  state.story.binderFiles={books:{},loose:[loose.serial]};
  const pack={faceUp:true,cards:[early,wrong,loose,end,end]};
  const before=JSON.stringify(state);
  let rewards=0;
  const api={state,showRewards(){rewards++;}};
  const {hints,rows}=progress.changes(pack.cards,api);
  const forBook=h=>h.find(r=>r.deck===deck);
  assert.equal(forBook(rows).lastPull,end);
  assert.equal(forBook(hints[0]).count,deck.cards.length-1);
  assert.equal(forBook(hints[1]),undefined);
  assert.equal(forBook(hints[2]),undefined);
  assert.equal(forBook(hints[4]),undefined);
  const strip=new Element(),stage=new Element();
  stage.closest=()=>stage;
  stage.querySelector=q=>q==='.os-stage'?stage:q==='.os-hint'?strip:strip.children[0];
  function turn(index){
    pack.index=index;
    strip.replaceChildren();
    strip.textContent=progress.hint(hints[index]);
    progress.reveal({pull:pack.cards[index],pack,api,anchor:stage,progress:hints[index][0]});
    return strip.children[0]?.className?.includes('wp-final-pull')||false;
  }
  g.OddEngine={opening:pack};
  for(const i of [0,1,2])assert.equal(turn(i),false);
  assert.equal(timers.some(t=>t.ms===700),false);
  assert.equal(turn(3),true);
  assert.equal(strip.children[0].children[0]['aria-hidden'],'true');
  assert.equal(stage.children.length>0,!reduced);
  assert.equal(turn(4),false);
  pack.replay=true;
  assert.equal(turn(3),false);
  timers.filter(t=>t.ms===700).forEach(t=>t.fn());
  assert.equal(rewards,1);
  const receipt=progress.receipt([{cards:[early]},{cards:[wrong,loose,end]}],api);
  const row=receipt.children.find(el=>el.className?.includes('wp-finished'));
  assert.ok(row.children[0].children[1].textContent.endsWith(deck.cards.at(-2).title));
  assert.equal(JSON.stringify(state),before);
});
