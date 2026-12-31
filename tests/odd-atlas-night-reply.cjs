// Real catalog, save path, receiver, 3D pose and Night Clerk. No external calls.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const read=name=>require('node:fs').readFileSync(__dirname+'/../games/odd-atlas/'+name,'utf8');
const source='q384071',serial='abcdef0123456789abcdzinvisible',foil='Full Art',reward='q181508';
const day=86400000,start=Date.UTC(2026,11,31,19,30);
class Element {
  constructor(tag){
    this.tag=tag;this.children=[];this.dataset={};this.style={setProperty(){}};
    this.classList={contains:c=>this.className?.split(' ').includes(c),add:c=>{this.className+=' '+c;}};
  }
  setAttribute(k,v){this[k]=v;}
  get firstChild(){return this.children[0];}
  addEventListener(){} focus(){} showModal(){this.open=true;}
  append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
  replaceChildren(...nodes){this.children=[];this.append(...nodes);}
  replaceWith(n){n.parent=this.parent;n.parent.children.splice(n.parent.children.indexOf(this),1,n);}
  *walk(){yield this;for(const n of this.children)yield* n.walk();}
  querySelector(css){return [...this.walk()].find(n=>n.classList.contains(css.slice(1)));}
}
function guest(disk=new Map(),now=start){
  const body=new Element('body'),inspections=[],routes=[];
  const g=vm.createContext({crypto,console,URL,structuredClone,TextEncoder,TextDecoder,Event,navigator:{},atob,btoa,
    Date:class extends Date{static now(){return now;}constructor(...args){super(...(args.length?args:[now]));}},
    addEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false}),cancelAnimationFrame(){},
    document:{body,addEventListener(){},createElement:t=>new Element(t),querySelector(){return null;}},
    OddAccount:{paused:false,changed(){}},localStorage:{getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)}
  });
  g.window=g;
  for(const [,file] of read('index.html').matchAll(/data-game="([^"]+)"/g)){
    vm.runInContext(read(file),g,{filename:file});
    if(file==='engine.js')break;
  }
  for(const file of ['inspect-card.js','night.js'])vm.runInContext(read(file),g,{filename:file});
  g.WikiInspectCard.open=(_,c)=>inspections.push(c);
  g.OddCatalogBrowser.showCardRoutes=card=>routes.push(card.id);
  const engine=g.OddEngine,s=engine.state;
  s.story.redLink??={found:true,welcome:true,trust:1,letter:99999};
  const find=cls=>body.querySelector('.ns-'+cls);
  const open=()=>{g.WikiNight.open();return find('receiver');};
  const press=title=>[...body.walk()].find(n=>n.tag==='button'&&n.textContent===title).onclick;
  const enter=value=>{find('entry').value=value;find('tuner').onsubmit({preventDefault(){}});};
  function signal(num=serial,subject=source){
    const face=new Element('div');Object.assign(face.dataset,{subject,press:'invisible',finish:foil});
    const model=g.WikiInspectCard.create(face,{serial:num,grade:1679});
    model.element.clientWidth=320;
    if(!g.matchMedia().matches)assert.ok(!face.querySelector('.ns-dial'));
    model.drag(30,0);model.drag(0,0);
    return face.querySelector('.ns-dial')?.textContent;
  }
  const add=(id,num)=>engine.campaignTransaction((s,credit)=>{
    credit(id,num?foil:'Standard',1679,true,num);return true;
  },true);
  return {g,disk,s,engine,open,press,enter,signal,find,add,inspections,routes,at:t=>{now=t;}};
}
test('only a print held seven full days answers, and transfer resets its clock',()=>{
  const f=guest();
  f.add(source,serial);assert.equal(f.s.story.nightReceiver[serial],start);
  f.at(start+7*day-1);assert.ok(!f.signal());assert.ok(!f.open());
  const h=guest(f.disk,start+7*day);
  assert.ok(h.open());assert.match(h.signal(),/^\d{4}$/);
  assert.ok(!h.signal('a'.repeat(20)+'zinvisible'));assert.ok(!h.signal(serial,'q401'));
  h.g.matchMedia=()=>({matches:true});assert.ok(h.signal());
  h.press('Inspect Arecibo message')();assert.equal(h.inspections[0].serial,serial);
  const code=h.signal();
  const replacement=JSON.parse(JSON.stringify(h.s));delete replacement.collection[source];
  assert.ok(h.engine.applySnapshot(JSON.stringify(replacement)));
  h.enter(code);assert.equal(h.s.story.redLink.reply,undefined);
  h.add(source,serial);assert.ok(!h.signal());
  assert.equal(h.s.story.nightReceiver[serial],start+7*day);
});
test('the legacy UTC receipt must match the Arecibo rotation and only one surviving proof',()=>{
  const f=guest(undefined,start+20*day);
  const receipt=Math.floor(start/day);
  for(const [purchase,count,expected] of [[receipt,1,(receipt+1)*day],[receipt+3,1,start+20*day],[receipt,2,start+20*day]]){
    const s={story:{redLink:{buys:{invisible:purchase}}},collection:{[source]:{
      serials:{[foil]:[serial,'b'.repeat(20)+'zinvisible'].slice(0,count)},prints:{[foil]:[1679,1679]}}}};
    f.g.WikiNightReply.track(s);assert.equal(s.story.nightReceiver[serial],expected);
  }
  f.s.story.redLink.buys={invisible:receipt};f.engine.save();
  f.add(source,serial);
  assert.equal(f.s.story.nightReceiver[serial],start+20*day,'a sale before the update cannot backdate a new copy');
});
test('solve three real subjects, save progress, keep the originals and collect only one Reply',()=>{
  const f=guest();f.add(source,serial);
  f.at(start+7*day);f.open();f.enter('0000');assert.equal(f.s.story.redLink.reply,undefined);
  f.enter(f.signal());f.enter('Telescope');
  assert.equal(f.s.story.redLink.reply.scans.length,0);
  f.enter('Radio telescope');assert.equal(f.s.story.redLink.reply.known,true);
  f.press('Find copies & packs')();assert.deepEqual(f.routes,['q184356']);
  const h=guest(f.disk,start+8*day);h.open();
  h.press('Scan my copy')();assert.equal(h.s.story.redLink.reply.scans.length,0);
  const ids=['q184356','q412','q116434'];
  for(const id of [...ids,reward])assert.equal(h.engine.drawable(id),true);
  for(const id of ids)h.add(id);
  const before=JSON.stringify(h.s.collection);
  h.press('Scan my copy')();h.enter('the Pioneer Plaque');h.enter('PHONOGRAPH');
  assert.equal(JSON.stringify(h.s.collection),before);
  assert.deepEqual([...h.s.story.redLink.reply.scans],ids);
  const claim=h.press('Collect The Reply · Full Art');
  const write=h.g.localStorage.setItem;
  h.g.localStorage.setItem=()=>{throw Error('storage full');};claim();
  assert.equal(h.s.story.redLink.reply.reward,undefined);assert.equal(h.s.collection[reward],undefined);
  h.g.localStorage.setItem=write;claim();claim();
  assert.equal(h.inspections.length,1);
  const k=guest(h.disk,start+9*day);k.open();
  const id=k.s.story.redLink.reply.reward;
  assert.deepEqual([...k.s.collection[reward].serials[foil]],[id]);
  assert.equal(k.s.collection[reward].prints[foil][0],1679);
  assert.equal(k.g.WikiSpecialPrints.edition(id).name,'The Reply');
  assert.ok(!k.g.WikiSpecialPrints.pool(k.g.ODD_CARDS.find(c=>c.id===reward)).some(p=>p.key==='reply'));
  k.press('Inspect Extraterrestrial life')();assert.equal(k.inspections[0].serial,id);
});
