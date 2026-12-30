// Exercise the actual visible clues. No browser storage, telemetry or network.
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const read=file=>require('node:fs').readFileSync(__dirname+'/../games/odd-atlas/'+file,'utf8');
class El{
  constructor(){this.children=[];this.dataset={};this.classList={add(){}};}
  append(...nodes){this.children.push(...nodes);for(const n of nodes)n.parent=this;}
  prepend(...nodes){this.children.unshift(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  replaceWith(node){this.parent.children[this.parent.children.indexOf(this)]=node;node.parent=this.parent;}
  addEventListener(){}
  setAttribute(){}
  showModal(){this.open=true;}
  focus(){}
  querySelector(name){return name==='.rail'?this:null;}
  *walk(){yield this;for(const c of this.children)yield* c.walk();}
}
function fixture(){
  const hints=[],watched=[],routes=[],story={},body=new El();
  const g=vm.createContext({
    Event,ODD_CARDS:[],OddEngine:{state:{story,wallet:{cents:0}}},OddExchange:{cash:String},
    document:{body,createElement:()=>new El()},addEventListener(){},dispatchEvent(){},
    WikiDiscovery:{hint:id=>hints.push(id),observe:(node,id)=>watched.push([node,id])},
    WikiNight:{entered:()=>!!story.redLink?.found,open:(_key,_after,route)=>routes.push(route)}
  });
  g.window=g;
  const load=file=>vm.runInContext(read(file),g,{filename:file});
  load('night-clues.js');load('friends.js');
  const find=cls=>[...body.walk()].find(n=>n.className===cls);
  return {g,body,story,hints,watched,routes,load,find,clues:g.WikiNightClues};
}
function readAndClose(el){
  el.open=true;el.ontoggle();
  el.open=false;el.ontoggle();
}
test('Rendering a clue does not tag a reader. Opening the matching details does.',()=>{
  const {body,story,hints,clues}=fixture();
  clues.slip();
  for(let seed=0;seed<7;seed++){
    story.nightPost={seed};
    clues.dealer(body);clues.whisper(body);
  }
  assert.equal(body.children.length,2);
  assert.deepEqual(hints,[]);
  for(const n of body.children)readAndClose(n);
  assert.deepEqual(hints.sort(),['dealer','merchant']);
  story.redLink={found:true};
  for(const n of body.children)readAndClose(n);
  assert.equal(hints.length,2);
});
test('The shelf distinguishes a folded pack note from the fallback envelope, even if another tab deals a card',()=>{
  for(const sent of [false,true]){
    const {body,story,hints,routes,clues}=fixture();
    story.nightPost={first:0,sent};clues.shelf(body);
    const [mail]=body.children;
    assert.deepEqual(hints,[]);
    story.nightPost.sent=true;
    readAndClose(mail);
    const source=sent?'note':'fallback';
    assert.deepEqual(hints,[source]);
    assert.deepEqual(routes,[]);
    mail.children.at(-1).onclick();
    assert.deepEqual(routes,[source]);
  }
});
test('A friend referral requires unsealing and choosing the listing. The same link is only a shortcut once inside.',()=>{
  const {g,hints,routes,find,story}=fixture();
  g.WikiFriends.open(null,null,'envelope');
  assert.deepEqual(hints,[]);
  find('wf-envelope').onclick();
  assert.deepEqual(hints,['friend']);assert.deepEqual(routes,[]);
  find('wf-btn').onclick();
  assert.deepEqual(routes,['friend']);
  story.redLink={found:true};
  g.WikiFriends.open(null,null,'envelope');
  find('wf-envelope').onclick();
  assert.deepEqual(hints,['friend']);
});
test('A passive Gazette or stamp clue requests visibility tracking without claiming a read',()=>{
  const {g,load,watched,hints,clues}=fixture();
  load('night.js');
  const ad=g.WikiNight.classified();
  assert.equal(watched[0][0],ad);
  const face=new El();
  for(let n=0;!face.children.length&&n<100;n++)clues.stamp(face,String(n),950000);
  assert.equal(watched[1][0],face.children[0]);
  assert.deepEqual(watched.map(([,name])=>name),['gazette','stamp']);
  assert.deepEqual(hints,[]);
});
test('Only a successful knock records a route. A previously opened door cannot count twice.',()=>{
  for(const route of ['search','note','fallback','friend','other']){
    const {body,g,load,story,find,clues}=fixture(),entries=[];
    g.OddAccount={paused:false};
    g.OddEngine.campaignTransaction=update=>update(g.OddEngine.state);
    g.OddEngine.parseSave=JSON.parse;
    g.WikiDiscovery.enter=(state,via)=>{entries.push([state.story.redLink.found,via]);};
    let onFlip;
    g.MutationObserver=class {
      constructor(fn){onFlip=fn;}
      observe(){} disconnect(){}
    };
    g.WikiInspectCard={
      create(){
        const element=new El();
        element.querySelector=()=>({firstElementChild:new El()});
        return {element,flip(){element.dataset.side='back';onFlip();}};
      },
      bind(){}
    };
    load('night.js');
    if(route==='search'){
      const results=new El();
      assert.ok(!g.WikiNight.listing(results,'40'));
      g.WikiNight.listing(results,'404');
      results.children.at(-1).onclick();
    }else if(route==='friend'){
      g.WikiFriends.open(null,null,'envelope');
      find('wf-envelope').onclick();find('wf-btn').onclick();
    }else if(route==='other')g.WikiNight.open();
    else{
      story.nightPost={first:0,sent:route==='note'};
      clues.shelf(body);
      const mail=find('nr-mail');
      readAndClose(mail);mail.children.at(-1).onclick();
    }
    const flip=find('nr-btn');
    assert.equal(flip.textContent,'Flip card');
    flip.onclick();
    assert.equal(flip.textContent,'Open the red door');
    assert.deepEqual(entries,[]);
    g.OddAccount.paused=true;flip.onclick();
    assert.deepEqual(entries,[]);
    g.OddAccount.paused=false;
    flip.onclick();flip.onclick();
    assert.deepEqual(entries,[[true,route]]);
  }
});
