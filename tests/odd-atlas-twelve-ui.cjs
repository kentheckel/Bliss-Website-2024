// No real account, market calls or inventory. The fixture supplies server time
// and separate press receipts and owned prints, as the live app does.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const code=require('node:fs').readFileSync(__dirname+'/../games/odd-atlas/night-twelve.js','utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve)),day=86400000;
const opens=Date.UTC(2027,0,1),serial='t000001abcdef1234507ztwelve';
function status(extra={}){
  return {issue:1,subject:'q48584',finish:'Full Art',grade:12,price:1200,firstOpens:opens,opens,
    closes:opens+2*day,ends:opens+7*day,now:opens,until:opens+2*day,entered:false,entrants:14,
    issued:0,phase:'entry',number:null,purchased:false,serial:null,...extra};
}
const draw={phase:'draw',entered:true,now:opens+2*day,until:opens+4*day};
class Element {
  constructor(tag){this.tag=tag;this.children=[];this.textContent='';}
  setAttribute(k,v){this[k]=v;}
  append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
  replaceChildren(...nodes){for(const n of this.children)n.parent=null;this.children=[];this.append(...nodes);}
  get isConnected(){return this.tag==='body'||!!this.parent?.isConnected;}
  contains(n){return n===this||!!n?.parent&&this.contains(n.parent);}
  focus(){} closest(){return null;}
  *walk(){yield this;for(const x of this.children)yield* x.walk();}
}
function fixture(initial,signedIn=true){
  const body=new Element('body'),seen=[],calls=[],trades=[];
  const f={body,calls,trades,seen,s:initial,refreshes:0,synced:true,syncs:0};
  const state={wallet:{cents:1500},collection:{}};
  const ctx={body,state,cash:n=>'$'+(n/100).toFixed(2),card:()=>new Element('card'),inspect:c=>seen.push(c),
    refresh:()=>{f.refreshes++;f.open();}};
  const g=vm.createContext({
    document:{createElement:t=>new Element(t)},AbortSignal,
    ODD_CARDS:[{id:'q48584',title:'Rosetta Stone'},{id:'q48475',title:'Voyager 2'}],
    WikiNight:{register:(key,section)=>{assert.equal(key,'twelve');f.section=section;}},
    OddAccount:{signedIn,syncNow:async()=>{f.syncs++;return f.synced;},
      trade:async(action,input)=>{trades.push([action,{...input}]);return f.trade();}},
    fetch:async(url,options)=>{
      calls.push([url,options]);
      return {ok:!!f.s,json:async()=>f.s};
    }
  });
  g.window=g;vm.runInContext(code,g);
  f.open=()=>{body.replaceChildren();f.section.render(ctx);};
  f.text=()=>[...body.walk()].map(n=>n.textContent).join(' ');
  f.button=label=>[...body.walk()].find(n=>n.tag==='button'&&n.textContent===label);
  f.click=label=>{const b=f.button(label);assert.ok(b&&!b.disabled,label+' in '+f.text());b.onclick();};
  f.state=state;
  return f;
}
test('registration is idle, guests can inspect the proof without seeing a serial in their collection',async()=>{
  const f=fixture(status(),false);
  assert.equal(f.calls.length,0);f.open();await tick();
  assert.equal(f.calls[0][0],'/api/odd-market?op=twelveStatus');
  assert.match(f.text(),/Sign in to enter/);assert.match(f.text(),/0 of 12 issued worldwide/);
  assert.ok(!f.button('Enter for free'));
  f.click('');assert.equal(f.seen[0].preview,true);
  assert.equal(f.seen[0].serial,'t000001'+'0'.repeat(13)+'ztwelve');
  assert.deepEqual(f.state.collection,{});
});
test('free entry is explicit, cannot double-submit and never charges',async()=>{
  const f=fixture(status());f.open();await tick();
  const enter=f.button('Enter for free');
  f.s=status({entered:true,entrants:15});enter.onclick();enter.onclick();await tick();
  assert.equal(f.syncs,1);
  assert.equal(f.calls.length,2);
  assert.deepEqual(JSON.parse(f.calls[1][1].body),{action:'twelveEnter',input:{issue:1}});
  assert.match(f.text(),/You’re in the draw/);assert.ok(!f.button('Enter for free'));
  assert.equal(f.trades.length,0);assert.equal(f.state.wallet.cents,1500);
});
test('a collector with an unsynced market discovery does not enter until account sync succeeds',async()=>{
  const f=fixture(status());f.synced=false;f.open();await tick();
  f.click('Enter for free');await tick();
  assert.equal(f.calls.length,1);assert.match(f.text(),/Finish syncing/);
  f.synced=true;f.click('Refresh status');await tick();
  f.s=status({entered:true});f.click('Enter for free');await tick();
  assert.equal(f.calls.length,3);assert.equal(f.syncs,2);
});
test('a held number requires review and confirmation and inspects the exact print after wallet refresh',async()=>{
  const f=fixture(status({...draw,number:7}));f.open();await tick();
  f.click('Review purchase · $12.00');assert.match(f.text(),/\$15.00 → \$3.00/);
  const canceled=f.button('Buy 07/12 for $12.00');f.click('Cancel');canceled.onclick();
  assert.equal(f.trades.length,0);
  f.trade=async()=>{
    f.s=status({...draw,number:7,purchased:true,issued:1,serial});
    f.state.collection.q48584={serials:{'Full Art':[serial]},prints:{'Full Art':[12]}};
    f.state.wallet.cents=300;
  };
  f.click('Review purchase · $12.00');
  const confirm=f.button('Buy 07/12 for $12.00');confirm.onclick();confirm.onclick();await tick();
  assert.deepEqual(f.trades,[['twelveBuy',{issue:1,ask:1200}]]);
  assert.equal(f.refreshes,1);assert.equal(f.calls.at(-1)[0],'/api/odd-market?op=twelveStatus&issue=1');
  assert.equal(f.seen.length,1);assert.equal(f.seen[0].serial,serial);
  assert.match(f.text(),/Purchased · 07\/12/);assert.equal(f.state.wallet.cents,300);
  f.state.collection={};f.open();await tick();f.click('');
  assert.ok(f.seen.at(-1).preview);assert.match(f.text(),/receipt/);
});
test('insufficient funds, waitlist waves, expired and sold issues do not offer checkout',async()=>{
  const f=fixture(status({...draw,number:7}));f.state.wallet.cents=10;f.open();await tick();
  assert.match(f.text(),/Need \$11.90/);
  for(const [values,match] of [[draw,/Waitlist/],[{...draw,now:opens+6*day,until:opens+7*day},/Final wave/],
    [{phase:'sold',issued:12},/Sold out/],[{phase:'closed'},/Issue closed/],[{phase:'upcoming',until:opens},/Coming up/]]){
    f.s=status(values);f.open();await tick();
    assert.match(f.text(),match);assert.ok(!f.button('Review purchase · $12.00'));
  }
});
test('history is read-only and retry after an ambiguous checkout never resubmits a charge',async()=>{
  const f=fixture(status({issue:2,subject:'q48475'}));f.open();await tick();
  f.s=status({phase:'closed'});f.click('‹ Earlier');await tick();
  assert.match(f.calls.at(-1)[0],/issue=1$/);assert.match(f.text(),/Rosetta Stone/);
  assert.ok(!f.button('Enter for free'));assert.ok(f.button('Latest issue'));
  f.s=status({...draw,number:7});f.open();await tick();
  f.trade=()=>{f.s=null;throw Error('Lost receipt');};
  f.click('Review purchase · $12.00');f.click('Buy 07/12 for $12.00');await tick();
  f.s=status({...draw,purchased:true,issued:1,number:7,serial});
  f.click('Refresh status');await tick();
  assert.equal(f.trades.length,1);assert.match(f.text(),/receipt/);assert.equal(f.seen.length,0);
});
