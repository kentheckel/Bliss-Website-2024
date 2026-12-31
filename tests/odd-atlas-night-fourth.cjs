// Exercise the counter, real save parser, stock, checkout and profile reload in memory.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const read=f=>require('node:fs').readFileSync(__dirname+'/../games/odd-atlas/'+f,'utf8');
const start=Date.UTC(2026,11,31,23,30),day=86400000;
class Element {
  constructor(tag){
    this.tag=tag;this.dataset={};this.children=[];
    this.classList={contains:c=>this.className?.split(' ').includes(c)};
  }
  showModal(){this.open=true;}
  focus(){} addEventListener(){}
  setAttribute(k,v){this[k]=v;}
  append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
  replaceChildren(...nodes){this.children=[];this.append(...nodes);}
  replaceWith(n){n.parent=this.parent;n.parent.children.splice(n.parent.children.indexOf(this),1,n);}
  before(n){n.parent=this.parent;n.parent.children.splice(n.parent.children.indexOf(this),0,n);}
  *walk(){yield this;for(const n of this.children)yield* n.walk();}
  querySelector(css){return [...this.walk()].find(n=>n.classList.contains(css.slice(1)));}
}
function guest(disk=new Map(),time=start){
  const body=new Element('body'),inspections=[];
  const g=vm.createContext({console,crypto,navigator:{},Event,TextEncoder,TextDecoder,structuredClone,atob,btoa,URL,
    Date:class extends Date{static now(){return time;}constructor(...args){super(...(args.length?args:[time]));}},
    document:{body,createElement:t=>new Element(t),addEventListener(){}},addEventListener(){},dispatchEvent(){},
    localStorage:{getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)},OddAccount:{paused:false,changed(){}},
    OddBinder:{cardFace:(subject,finish,opts)=>Object.assign(new Element('card'),{subject,finish,...opts})},
    WikiInspectCard:{open:(all,c)=>inspections.push(c)}
  });
  g.window=g;
  for(const [,file] of read('index.html').matchAll(/data-game="([^"]+)"/g)){
    vm.runInContext(read(file),g,{filename:file});
    if(file==='engine.js')break;
  }
  for(const file of ['night.js','night-fourth.js'])vm.runInContext(read(file),g,{filename:file});
  const engine=g.OddEngine,s=engine.state;
  if(!s.story.redLink){
    s.story.redLink={found:true,trust:1};s.wallet.cents=5000;engine.save();
  }
  const panel=()=>body.querySelector('.nf-fourth');
  return {s,disk,g,engine,panel,body,inspections,at:t=>{time=t;},open:()=>g.WikiNight.open('singles'),
    click:cls=>panel().querySelector('.'+cls).onclick(),receipt:()=>s.story.redLink.fourth};
}
test('a private hold remembers a Wanted trade, crosses midnight and files exactly the inspected copy',()=>{
  const a=guest(),r=a.s.story.redLink;
  r.trust=0;a.open();assert.ok(!a.panel());
  r.trust=5;r.bounties={ice:{week:0,serial:'a'.repeat(20)+'zinvisible'}};a.open();
  assert.match(a.g.WikiNightFourth.hint(r),/fourth/);
  assert.equal(a.receipt(),undefined);assert.equal(a.panel().querySelector('.nr-print'),undefined);
  a.click('nf-slip');a.click('nr-print');
  const c=a.inspections[0];
  assert.ok(['q17241','q1940083','q3139000'].includes(c.subject));
  assert.match(a.receipt().reason,/Cold storage/);
  assert.equal(a.s.wallet.cents,5000);assert.equal(r.trust,5);
  const b=guest(a.disk,start+day-1);
  b.open();b.click('nr-print');assert.equal(JSON.stringify(b.inspections[0]),JSON.stringify(c));
  assert.equal([...b.body.walk()].filter(n=>n.classList.contains('nr-lot')).length,3);
  b.click('nr-btn');b.click('nr-back');assert.equal(b.s.wallet.cents,5000);
  b.click('nr-btn');const confirm=b.panel().querySelector('.nr-btn');
  confirm.onclick();confirm.onclick();
  assert.equal(b.s.wallet.cents,5000-c.cost);assert.equal(b.s.story.redLink.trust,6);
  assert.equal(b.inspections.length,2);assert.ok(!b.panel());
  assert.equal(b.s.story.redLink.buys,undefined);
  const d=guest(a.disk,start+day),copy=d.s.collection[c.subject];
  assert.equal(copy.purchased['Full Art'],1);assert.deepEqual([...copy.serials['Full Art']],[c.serial]);
  assert.deepEqual([...copy.prints['Full Art']],[c.grade]);d.open();assert.ok(!d.panel());
});
test('the exact 24-hour cutoff is enforced on checkout, with a cooldown and no rerolls',()=>{
  const f=guest();
  f.engine.campaignTransaction((s,credit)=>{credit('q384071','Standard');return true;});
  f.open();f.click('nf-slip');const first=f.receipt();
  assert.match(first.reason,/Arecibo/);
  f.click('nr-btn');f.at(start+day);f.click('nr-btn');
  assert.ok(!f.panel());assert.equal(f.s.wallet.cents,5000);assert.equal(f.s.story.redLink.trust,1);
  assert.equal(f.s.collection[first.subject],undefined);
  f.at(start+4*day-1);f.open();assert.ok(!f.panel());
  f.at(start+6*day);f.open();f.click('nf-slip');
  assert.notEqual(f.receipt().subject,first.subject);assert.notEqual(f.receipt().serial,first.serial);
});
test('only drawable catalog prints, never starters, existing editions or numbered issues',()=>{
  const f=guest(),issued=new Set();
  for(let i=0;i<21;i++){
    f.at(start+i*6*day);f.open();f.click('nf-slip');f.click('nr-print');
    const c=f.inspections.at(-1),article=f.g.ODD_CARDS.find(a=>a.id===c.subject);
    assert.equal(article.source,'catalog');assert.ok(f.engine.drawable(c.subject));
    assert.ok(!issued.has(c.subject));issued.add(c.subject);
    assert.match(c.serial,/^[0-9a-f]{20}z(invisible|deleted|salt|struck|splinter)$/);
    assert.ok(f.engine.campaignTransaction((s,credit)=>{credit(c.subject,c.finish,c.grade,true,c.serial);return true;}));
    f.open();assert.ok(f.panel().querySelector('.nr-btn').disabled);
  }
  f.at(start+21*6*day);f.open();assert.ok(!f.panel());
});
