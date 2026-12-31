// node --test tests/odd-atlas-torn-prints.cjs (or set WEBKIT=1)
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const path=require('node:path');
const {existsSync,readFileSync}=require('node:fs');
const root=path.resolve(__dirname,'../games/odd-atlas');
const base='/games/odd-atlas/';

const grades={top:999997,bottom:999999,taped:999998,split:999987};
const labels={top:'Bottom half missing',bottom:'Top half missing',taped:'Taped together',split:'Ripped in half'};

test('All 5000 extreme floats keep the intended piece of paper',()=>{
  const node=()=>({style:{setProperty(){}},dataset:{},append(){},setAttribute(){},querySelectorAll:()=>[]});
  const window={WikiEditions:{full:[],authoredFull:[],illustrators:[]},OddCatalogBrowser:{collectingDecks:()=>[]}};
  vm.runInNewContext(readFileSync(path.join(root,'binder.js'),'utf8'),{window,document:{createElement:node}});
  const {tearKind,applyWear}=window.OddBinder,counts={};
  for(const g of [undefined,null,-1,0,994999,'995000',995000.5,1000000,NaN])assert.equal(tearKind(g),'');
  for(let grade=995000;grade<=999999;grade++){
    const kind=tearKind(grade),face=node();
    applyWear(face,'cube',grade);
    counts[kind]=(counts[kind]||0)+1;
    assert.equal(face.dataset.wear,labels[kind]);
    assert.equal(face.dataset.tear,kind);
    const ys=Array.from(face.style.clipPath.matchAll(/% ([0-9.]+)%/g),m=>Number(m[1]));
    assert.ok(ys.length>10);
    assert.equal(Math.max(...ys)<56,kind==='top');
    assert.equal(Math.min(...ys)>=48,kind==='bottom');
  }
  assert.deepEqual(counts,{top:1749,bottom:1751,taped:1001,split:499});
});

test('Extreme wear follows the print from pack to thumbnail to 3D reverse',async t=>{
  const {chromium,webkit}=require('playwright');
  const browser=await (process.env.WEBKIT
    ?webkit.launch({executablePath:process.env.WEBKIT_PATH||undefined})
    :chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined}));
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,
    reducedMotion:'reduce',serviceWorkers:'block'});
  const errors=[];
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const request=route.request(),u=new URL(request.url());
    if(u.host!=='localhost')return route.abort();
    if(u.pathname.startsWith('/api/')){
      if(request.method()!=='GET')errors.push('Unexpected write '+u.pathname);
      return route.fulfill({json:{guest:true}});
    }
    if(!u.pathname.startsWith(base))return route.abort();
    const file=path.resolve(root,u.pathname.slice(base.length)||'index.html');
    return file.startsWith(root+path.sep)&&existsSync(file)?route.fulfill({path:file}):route.abort();
  });
  await page.goto('http://localhost'+base);
  await page.locator('.shop-header').waitFor();
  const save=()=>page.evaluate(()=>JSON.stringify(OddEngine.state));
  const before=await save();
  await page.locator('.mast-more summary').tap();
  await page.getByRole('button',{name:'What’s new'}).tap();
  await page.locator('.desk-release summary').filter({hasText:'Half a card still counts'}).tap();
  await page.getByRole('button',{name:'Inspect four torn prints'}).tap();
  const preview=page.getByRole('dialog',{name:'Half a card · Samples'});
  for(const kind of ['bottom','top','taped','split']){
    if(kind!=='bottom')await preview.getByRole('button',{name:'Next card'}).tap();
    assert.equal(await preview.locator('.wi-model').getAttribute('data-tear'),kind);
  }
  await preview.getByRole('button',{name:'Close',exact:true}).tap();
  assert.equal(await save(),before);
  for(const kind of Object.keys(grades)){
    const result=await page.evaluate(grade=>{
      const serial='1'.repeat(20);
      const render=compact=>OddBinder.cardFace('cube','Standard',{condition:grade,serial,compact,interactive:false});
      const face=render(false),small=render(true),model=WikiInspectCard.create(face,{grade,serial});
      Object.assign(small.style,{position:'fixed',top:'10px',left:'10px',width:'200px',zIndex:99999});
      document.body.append(small,model.element);
      const back=model.element.querySelector('.wi-mirror');
      const shape=node=>[getComputedStyle(node).clipPath,getComputedStyle(node).maskImage];
      const taped=node=>!!node.querySelector('.wear-tape');
      const rect=small.getBoundingClientRect();
      const hits=[.25,.75].map(y=>small.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height*y)));
      model.flip();
      const result={hits,kind:face.dataset.tear,label:face.dataset.wear,side:model.element.dataset.side,
        face:shape(face),small:shape(small),back:shape(back),tape:[taped(face),taped(back)]};
      small.remove();model.element.remove();
      return result;
    },grades[kind]);
    assert.equal(result.kind,kind);
    assert.deepEqual(result.hits,[kind!=='bottom',kind!=='top']);
    assert.equal(result.label,labels[kind]);
    assert.equal(result.side,'back');
    assert.deepEqual(result.face,result.small);
    assert.deepEqual(result.face,result.back);
    assert.deepEqual(result.tape,[kind==='taped',kind==='taped']);
  }

  // An apple silhouette must survive the tear, including on the back.
  for(const grade of [grades.top,grades.bottom]){
    const shapes=await page.evaluate(grade=>{
      const serial='1'.repeat(20)+'zapplecut';
      const render=condition=>OddBinder.cardFace('cube','Full Art',{serial,condition,interactive:false});
      const clean=render(1),face=render(grade),model=WikiInspectCard.create(face,{grade,serial});
      document.body.append(clean,model.element);
      const shapes=[clean,face,model.element.querySelector('.wi-mirror')].map(node=>{
        const style=getComputedStyle(node);
        return {clip:style.clipPath,mask:style.maskImage};
      });
      clean.remove();model.element.remove();
      return shapes;
    },grade);
    const [clean,front,back]=shapes;
    assert.match(clean.clip,/^polygon/);
    assert.equal(front.clip,clean.clip);
    assert.match(front.mask,/url\(/);
    assert.deepEqual(front,back);
  }

  // The rest of the pack stays fanned out, but an unrevealed article
  // must never fill in the missing half, even on consecutive torn pulls.
  const title=await page.evaluate(grades=>{
    const host=document.createElement('div');
    host.className='opening-wrap';
    host.style.cssText='position:fixed;inset:0;z-index:99999';
    document.body.append(host);
    const wear=[grades.top,grades.bottom,123456,grades.split,grades.taped,123456,grades.bottom];
    const cards=['cube','luna','aurora','slinky','axolotl','opal','firefly'].map((id,i)=>({id,finish:'Standard',
      serial:String(i+1).repeat(20),condition:wear[i]}));
    const pack={ticket:'test',cards,index:0,torn:true,extracted:true,faceUp:false};
    OddStack.mount(host,{pack,cardFace:OddBinder.cardFace,
      onFlip:()=>{pack.faceUp=true;return pack},onNext:()=>{pack.index++;return pack}});
    return ODD_CARDS.find(c=>c.id==='cube').title;
  },grades);
  const action=page.locator('.os-action'),sheets=page.locator('.os-sheet');
  const checkFan=async (remaining,covered)=>{
    const fan=await sheets.evaluateAll(nodes=>nodes.filter(n=>n.getClientRects().length).map(n=>{
      const front=n.querySelector('.os-front'),style=getComputedStyle(front);
      return {visible:style.visibility==='visible'&&front.getClientRects().length>0,
        angle:new DOMMatrix(getComputedStyle(n).transform).b,
        active:n.getAttribute('aria-hidden')==='false'&&!front.inert,
        paper:style.backgroundColor!=='rgba(0, 0, 0, 0)',
        art:front.firstElementChild&&getComputedStyle(front.firstElementChild).visibility==='visible',
        centered:style.translate!=='none'};
    }));
    assert.equal(fan.length,remaining);
    assert.ok(fan.every(f=>f.visible));
    assert.equal(new Set(fan.map(f=>f.angle)).size,remaining);
    assert.ok(fan[0].active&&fan[0].art);
    assert.equal(fan[0].centered,remaining===1);
    assert.ok(fan.slice(1).every(f=>!f.active&&!f.centered));
    if(remaining>1){
      assert.equal(fan[1].art,!covered);
      if(covered)assert.ok(fan.slice(1).every(f=>f.paper&&!f.art));
    }
  };
  const reverse=await sheets.first().locator('.wi-mirror').evaluate(n=>n.style.clipPath);
  assert.equal(await sheets.locator('.ob-card').count(),0);
  await action.tap();
  assert.equal(await sheets.first().locator('.ob-card').evaluate(n=>n.style.clipPath),reverse);
  assert.ok((await page.locator('.os-hint').innerText()).includes(title));
  await checkFan(7,true);
  await action.tap();
  await checkFan(6,true);
  await page.locator('.os-previous').tap();
  await checkFan(7,true);
  for(const [remaining,covered] of [[6,true],[5,false],[4,true],[3,false],[2,false],[1,true]]){
    await action.tap();
    await checkFan(remaining,covered);
  }
  await page.locator('.os-previous').tap();
  await checkFan(2,false);
  assert.deepEqual(errors,[]);
});
