// Local collectors only. Exercise the real ledger and the paired desk against
// synthetic Friends responses. No network or shared test accounts.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');
const read=file=>readFileSync(__dirname+'/../games/odd-atlas/'+file,'utf8');
const settle=()=>new Promise(resolve=>setImmediate(resolve));
class Element {
  constructor(tag){this.tag=tag;this.children=[];this.classList={add(){}};}
  append(...els){this.children.push(...els);}
  add(el){this.append(el);}
  setAttribute(k,v){this[k]=v;}
  replaceChildren(...els){this.children=els;}
  get isConnected(){return true;}
  closest(){return null;}
  *walk(){yield this;for(const el of this.children)if(el instanceof Element)yield* el.walk();}
}
function fixture(name='Ada',trust=1){
  const storage=new Map(),body=new Element('section'),clock={now:'2026-12-30T12:00:00Z'};
  class Clock extends Date{
    constructor(...args){super(...(args.length?args:[clock.now]));}
    static now(){return Date.parse(clock.now);}
  }
  const g=vm.createContext({
    console,crypto,structuredClone,Event,TextDecoder,TextEncoder,Date:Clock,
    navigator:{},dispatchEvent(){},addEventListener(){},Option:class {},
    localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)},
    document:{addEventListener(){},querySelector(){return null;},createElement:tag=>new Element(tag)}
  });
  g.window=g;
  for(const [,name] of read('index.html').matchAll(/data-game="([^"]+)"/g)){
    if(name.startsWith('night-'))continue;
    vm.runInContext(read(name),g,{filename:name});
    if(name==='binder-sales.js')break;
  }
  const e=g.OddEngine,s=e.state;
  s.story.redLink={found:true,trust};
  s.wallet.cents=5000;
  e.save();
  const id=name[0].toLowerCase().repeat(32);
  const me={id,name,relation:'friend',code:id.slice(0,8)};
  const peer={me,visible:true,friend:true,copies:()=>{
    const list=[];
    for(const [subject,group] of Object.entries(s.collection))for(const [finish,ids] of Object.entries(group.serials||{})){
      ids.forEach((serial,i)=>list.push({subject,serial,finish,grade:group.prints[finish][i]}));
    }
    return list;
  }};
  g.OddAccount={signedIn:false,storageKey:id,changed(){}};
  function partner(other){
    g.OddAccount.signedIn=true;
    g.WikiSocial={call:async(op,input)=>{
      if(op==='home')return {me,friends:other.friend?[other.me]:[]};
      assert.equal(op,'profile');assert.equal(input.id,other.me.id);
      return {...other.me,pins:other.pins||[],collection:other.visible?other.copies():null,
        relation:other.friend?'friend':'none'};
    }};
  }
  let desk,notice;
  const reactions=[];
  const elements=()=>[...body.walk()],find=predicate=>elements().find(predicate);
  function refresh(){
    const red=s.story.redLink;
    desk.render({body,state:s,red,trust:red.trust,rank:g.WikiNight.rank(),
      card:copy=>Object.assign(new Element('span'),{copy}),inspect(){},
      cash:g.OddExchange.cash,refresh,notice:msg=>{notice=msg;},react:deal=>reactions.push(deal),
      mint:(id,f,key)=>crypto.randomUUID().replaceAll('-','').slice(0,20)+'z'+key,
      transact:fn=>e.campaignTransaction((state,credit)=>fn(state,state.story.redLink,credit)&&!!e.parseSave(JSON.stringify(state)),true)
    });
    for(const el of elements())Object.defineProperty(el,'isConnected',{configurable:true,get:()=>elements().includes(el)});
  }
  vm.runInContext(read('night.js'),g);
  g.WikiNight.register=(id,section)=>{if(id==='club')desk=section;};
  vm.runInContext(read('night-club.js'),g);
  const has=regex=>find(el=>regex.test(el.textContent||''));
  function button(regex){
    const b=find(el=>el.tag==='button'&&regex.test(el.textContent||''));
    assert.ok(b,'Missing button '+regex);return b;
  }
  const tap=regex=>button(regex).onclick();
  const enroll=async()=>{await tap(/^Choose a friend/);tap(/^Pair with/);tap(/^Claim my free/);await settle();};
  function bid(amount){
    const field=find(el=>el.tag==='input');field.value=amount;field.oninput();
    find(el=>el.tag==='form').onsubmit({preventDefault(){}});
  }
  const issue=()=>s.story.redLink.club.issues['2026-12'];
  function stock(){
    e.campaignTransaction((_,credit)=>{
      const checklist='q182324 q313742 q14371 q2307829 q48584 q41207 q11254 q161258 q179430 q3387426 q37930 q581730 q376 q1172965 q46335 q510 q219803 q173350 q174923 q184296 q768575 q384071 q43010 q435 q179904 q204221 q972417 q16629185 q1078201 q1975704 q12004 q856 q446 q159964 q10464 q11469'.split(' ');
      for(const id of checklist){
        assert.ok(e.drawable(id));credit(id,'Standard',80000,false);
      }
      return true;
    });
  }
  return {s,e,g,peer,partner,refresh,button,tap,has,enroll,find,bid,issue,clock,stock,reactions,notice:()=>notice};
}
test('Solo issues survive reload, credit once, count real scans and preserve old issues',()=>{
  const a=fixture();
  a.refresh();
  const free=a.button(/^Play with/);
  free.onclick();free.onclick();
  assert.ok(a.issue().catalog);
  assert.equal(a.g.ODD_CARDS.find(c=>c.id===a.issue().subject).source,"catalog");
  const half=a.issue().half;
  assert.match(half,/^t[a-z0-9]{18}1zhalf$/);
  assert.equal(a.peer.copies().length,1);
  assert.equal(a.e.applySnapshot(JSON.stringify(a.s)),true);
  a.refresh();
  const join=a.button(/^Join the halves/);
  join.onclick();join.onclick();
  assert.equal(a.s.story.redLink.trust,2);
  assert.equal(a.s.story.redLink.trustStamps.length,1);
  assert.equal(a.peer.copies().length,2);
  assert.ok(a.e.parseSave(JSON.stringify(a.s)));
  a.tap(/^Open Traveling/);
  assert.ok(!a.has(/^Seal binder/));
  a.stock();a.refresh();assert.ok(a.has(/^20 \/ 20/));
  const count=a.peer.copies().length;
  const seal=a.button(/^Seal binder/);
  seal.onclick();seal.onclick();
  assert.equal(a.s.story.redLink.trust,5);
  assert.equal(a.peer.copies().length,count);
  a.clock.now='2027-01-01T00:00:00Z';a.refresh();a.tap(/^The Other/);a.tap(/^Play with/);
  assert.ok(a.s.story.redLink.club.issues['2027-01']);
  assert.equal(a.issue().half,half);
  const history=a.find(el=>el.tag==='select');history.value='2026-12';history.onchange();
  assert.ok(a.has(/^Restored/));
});
test('Two friends earn consecutive editions, recheck permissions and never copy a collection into story',async()=>{
  const a=fixture(),b=fixture('Bea');
  a.partner(b.peer);b.partner(a.peer);
  a.refresh();b.refresh();await a.enroll();
  assert.ok(!a.has(/^Join the halves/));
  await b.enroll();a.refresh();await settle();
  b.peer.visible=false;await a.tap(/^Join the halves/);
  assert.equal(a.issue().restored,undefined);
  assert.ok(!a.has(/^Join the halves/));
  b.peer.pins=b.peer.copies();a.refresh();await settle();
  await a.tap(/^Join the halves/);
  b.peer.visible=true;await b.tap(/^Join the halves/);
  assert.equal(a.issue().restored.slice(0,19),b.issue().restored.slice(0,19));
  assert.match(a.issue().restored,/ab1zrestored$/);assert.match(b.issue().restored,/ab2zrestored$/);
  assert.ok(!JSON.stringify(a.s.story.redLink).includes('Bea'));
  a.stock();b.stock();
  a.tap(/^Traveling Binder/);await settle();
  assert.ok(a.has(/^Bea · 10\/10/));
  assert.ok(a.has(/^You · 10\/10/));
  const seal=a.button(/^Seal binder/);
  b.peer.friend=false;
  await seal.onclick();assert.equal(a.issue().sealed,undefined);
  assert.ok(!a.has(/^Bea/));assert.ok(!a.has(/^Seal binder/));
  a.tap(/^Partner unavailable/);a.tap(/^Switch to clerk/);a.tap(/^Seal binder/);
  assert.equal(a.s.story.redLink.trust,5);
  assert.equal(a.peer.copies().filter(c=>c.serial.endsWith('zrestored')).length,1);
});
test('The auction validates balance, rolls UTC issues, settles once and never charges a losing bidder',()=>{
  const a=fixture('Ada',12);
  a.refresh();a.tap(/^Auction/);
  for(const amount of ['-1','1.001','1e1','50.01','0']){
    a.bid(amount);assert.ok(!a.has(/^Submit sealed/));
  }
  a.bid('1.00');a.tap(/^Submit sealed/);
  assert.equal(a.s.wallet.cents,5000);assert.equal(a.peer.copies().length,0);
  assert.ok(a.has(/^Outbid/));
  a.clock.now='2027-01-01T00:00:00Z';a.refresh();a.bid('25.00');
  const bid=a.button(/^Submit sealed/);
  a.s.wallet.cents=10;a.e.save();bid.onclick();
  assert.equal(a.peer.copies().length,0);
  assert.equal(a.reactions.length,0,'neither outbid nor missing funds buys a print');
  a.s.wallet.cents=5000;a.e.save();a.refresh();a.bid('25.00');
  const ok=a.button(/^Submit sealed/);ok.onclick();ok.onclick();
  const sale=a.s.story.redLink.club.bids['2027-01'];
  assert.ok(sale.won&&sale.paid>0&&sale.paid<=2500);
  assert.equal(a.reactions.length,1);
  const deal=a.reactions[0];
  assert.deepEqual([deal.kind,deal.subject,deal.key,deal.cost],['auction',sale.subject,'hammer',sale.paid]);
  assert.equal(a.s.wallet.cents,5000-sale.paid);
  assert.equal(a.peer.copies().length,1);
  assert.match(a.peer.copies()[0].serial,/zhammer$/);
  assert.ok(a.e.parseSave(JSON.stringify(a.s)));
});

test('Roughest spare scans a loose duplicate once per month without moving, paying or filing it',()=>{
  const a=fixture('Ada',12);
  const serial=i=>String(i).padStart(20,'0');
  a.e.campaignTransaction((s,credit)=>{
    s.story.printStars={[serial(2)]:true};
    credit('luna','Standard',990000,false,serial(1)); // Automatic binder pocket.
    credit('luna','Standard',980000,false,serial(2)); // Favorite.
    credit('luna','Standard',920000,false,serial(3));
    credit('luna','Standard',900000,false,serial(4));
    credit('luna','Standard',899999,false,serial(5));
    credit('opal','Standard',999999,false,serial(6)); // Only copy, held loose.
    (s.story.binderFiles??={books:{},loose:[]}).loose.push(...[2,3,4,5,6].map(serial));return true;
  });
  a.refresh();a.tap(/^Auction/);
  const picker=()=>a.find(el=>el['aria-label']==='Choose a battered spare');
  assert.equal(picker().children.length,2);
  const stale=a.button(/^Stamp this scan/);
  a.s.story.printStars[serial(3)]=true;a.e.save();stale.onclick();
  assert.equal(a.s.story.redLink.club?.stamps,undefined);
  delete a.s.story.printStars[serial(3)];a.e.save();a.refresh();
  const before=JSON.stringify(a.s.collection);
  picker().selectedIndex=1;picker().onchange();
  const stamp=a.button(/^Stamp this scan/);stamp.onclick();stamp.onclick();
  assert.equal(a.s.story.redLink.club.stamps['2026-12'].serial,serial(4));
  assert.equal(a.s.story.redLink.trust,12);assert.equal(a.s.wallet.cents,5000);
  assert.equal(JSON.stringify(a.s.collection),before);
  assert.ok(a.has(/Battered & proud/));assert.ok(!a.has(/^Stamp this scan/));
  a.clock.now='2027-01-01T00:00:00Z';a.refresh();
  a.tap(/^Stamp this scan/);
  assert.equal(a.s.story.redLink.club.stamps['2027-01'].serial,serial(3));
  assert.ok(a.e.parseSave(JSON.stringify(a.s)));
});

test('A friend holding the previous December half can finish a new pairing',async()=>{
  const a=fixture(),b=fixture('Bea');
  a.partner(b.peer);b.partner(a.peer);
  a.refresh();b.refresh();await a.enroll();await b.enroll();
  const half=b.peer.copies()[0];
  b.peer.visible=false;
  b.peer.pins=[{...half,subject:'origami'}]; // wrong month
  a.refresh();await settle();
  assert.ok(!a.has(/^Join the halves/));
  b.peer.pins=[{...half,subject:'luna'}];
  a.refresh();await settle();
  await a.tap(/^Join the halves/);
  assert.ok(a.issue().restored);
  assert.equal(a.peer.copies().at(-1).subject,'q187483');
});
