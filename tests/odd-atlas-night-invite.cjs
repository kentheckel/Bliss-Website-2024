// Exercise the real Friends and sign-in router. No network, sharing or OS clipboard.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const read=file=>require('node:fs').readFileSync(__dirname+'/../games/odd-atlas/'+file,'utf8');
const route='#friends/envelope',url='https://game.example/games/odd-atlas/'+route;
class El{
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.classList={add(){}};}
  append(...nodes){this.children.push(...nodes);}
  prepend(...nodes){this.children.unshift(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  get isConnected(){return true;}
  setAttribute(k,v){this[k]=v;}
  querySelector(){return null;}
  focus(){} select(){this.selected=true;}
  addEventListener(){} remove(){}
  *walk(){yield this;for(const c of this.children)yield* c.walk();}
}
async function room({found=false,hash='#friends',signedIn=false}={}){
  const main=new El('main'),log=[],session=new Map([['wiki.social.return',JSON.stringify({hash:'#friends/me',time:Date.now()})]]);
  const location={origin:'https://game.example',pathname:'/games/odd-atlas/',hash,search:'?secret=private'};
  const g=vm.createContext({
    ODD_CARDS:[],OddAccount:{signedIn},Event,dispatchEvent(){},getComputedStyle:()=>({overflowY:'auto'}),
    document:{createElement:t=>new El(t),querySelectorAll:()=>[]},location,
    sessionStorage:{getItem:k=>session.get(k),removeItem:k=>session.delete(k),setItem:(k,v)=>session.set(k,v)},
    history:{replaceState:(_s,_t,hash)=>{location.hash=hash;}},
    WikiNight:{entered:()=>found,open:()=>log.push('door')},
    navigator:{share:async payload=>log.push(payload),clipboard:{writeText:async t=>log.push(t)}}
  });
  g.window=g;
  for(const file of ['social.js','friends.js'])vm.runInContext(read(file),g,{filename:file});
  g.WikiSocial.call=async(op)=>{
    log.push(op);assert.equal(op,'home');
    return {me:{id:'x'.repeat(32),name:'Private account'},friends:[],events:[],incoming:[],outgoing:[]};
  };
  g.WikiSocial.route(true);
  g.WikiFriends.render(main);
  await new Promise(r=>setImmediate(r));
  const find=test=>[...main.walk()].find(test);
  return {g,log,find,cls:c=>find(n=>n.className===c),text:t=>find(n=>n.textContent===t)};
}
test('the postbox is hidden until discovery and sending shares only the envelope link',async()=>{
  for(const signedIn of [false,true]){
    const fresh=await room({signedIn});
    assert.ok(!fresh.cls('wf-postbox'));
    const {g,log,text,find}=await room({found:true,signedIn});
    assert.deepEqual(log,signedIn?['home']:[]);
    await text('Share envelope').onclick();
    const data=log.at(-1);
    assert.equal(data.url,url);
    assert.doesNotMatch(JSON.stringify(data),/private|xxxxxxx|404/i);
    await text('Copy envelope link').onclick();
    assert.equal(log.at(-1),url);
    g.navigator.clipboard=null;
    await text('Copy envelope link').onclick();
    assert.equal(find(n=>n.selected).value,url);
  }
});
test('explicit invitation takes priority over stale sign-in returns and shows the door only after two taps',async()=>{
  for(const signedIn of [false,true]){
    const {g,log,cls,find,text}=await room({hash:route,signedIn});
    assert.equal(g.location.hash,route);
    assert.equal(text('Back to the pack room').href,'#packs');
    assert.ok(!cls('wf-slip'));
    cls('wf-envelope').onclick();
    assert.ok(find(n=>/Booster Shop for 404/.test(n.textContent)));
    assert.deepEqual(log,[]);
    text('Inspect the removed listing').onclick();
    assert.deepEqual(log,['door']);
  }
  assert.ok(!(await room({hash:route+'/anything'})).cls('wf-envelope'));
});
