// node --test tests/odd-atlas-shop.cjs — route all traffic to local files and a disposable market.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {existsSync}=require('node:fs');
const path=require('node:path');
const game=path.resolve(__dirname,'../games/odd-atlas');
const listings=['luna','aurora','cube','opal','nautilus','amber','wombat','origami'].map((subject,i)=>({
  subject,serial:String(40+i).repeat(10),grade:123456+i,ask:1000+i*100,
  finish:i%2?'Holographic':'Standard',dealer:'Local Dealer',seller:'local'
}));

test('Shop switches departments without stacking dialogs or buying previews',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  for(const [width,height] of [[320,670],[375,812],[820,1180],[1024,768],[1366,856]])await t.test(width+'px',async t=>{
    const touch=width<=1024,errors=[];
    const p=await browser.newPage({viewport:{width,height},hasTouch:touch,serviceWorkers:'block',reducedMotion:'reduce'});
    t.after(()=>p.close());
    p.setDefaultTimeout(10000);
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',route=>{
      const req=route.request(),u=new URL(req.url());
      if(u.host!=='localhost')return route.abort();
      if(u.pathname==='/api/odd-market'){
        if(u.searchParams.get('op')==='save')return route.fulfill({json:{guest:true}});
        if(req.method()==='POST'){
          const {action,input}=req.postDataJSON();
          if(action==='social'&&input.op==='summary')return route.fulfill({json:{incoming:0,unread:0}});
          if(action!=='interest')errors.push('Unexpected trade: '+action);
          return route.fulfill({json:{count:1}});
        }
        return route.fulfill({json:{listings,profile:'test',profiles:{},sales:[],notices:[],bounties:[],auctions:[]}});
      }
      const file=path.resolve(game,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
      return file.startsWith(game+path.sep)&&existsSync(file)?route.fulfill({path:file}):route.abort();
    });
    await p.goto('http://localhost/games/odd-atlas/');
    await p.locator('.shop-header').waitFor();
    await p.evaluate(()=>{
      Object.defineProperty(OddAccount,'signedIn',{value:true});
      OddEngine.state.wallet.cents=1500;
    });
    const shop=p.locator('dialog[open]'),packs=shop.locator('[data-search]'),cards=shop.locator('.mx-query input');
    const press=el=>touch?el.tap():el.click();
    const tab=id=>shop.locator('.shop-switch button[data-store-'+id+']');
    async function enter(button,department){
      await press(button);
      await p.locator(department==='boosters'?'#guide-dialog[open] [data-search]':'.collector-market-room[open] .mx-query input').waitFor();
      assert.equal(await shop.count(),1);
      assert.ok(await shop.evaluate(d=>d.scrollWidth<=d.clientWidth));
      const boxes=[];
      for(const id of ['boosters','market']){
        const el=tab(id),box=await el.boundingBox();
        assert.equal(await el.getAttribute('aria-pressed'),String(id===department));
        assert.ok(box&&box.height>=44&&box.y>=0&&box.y+box.height<=height&&box.x>=0&&box.x+box.width<=width,id+' must be visible');
        assert.ok(await el.evaluate(b=>b.scrollWidth<=b.clientWidth),id+' must fit');
        boxes.push(box);
      }
      assert.ok(Math.abs(boxes[0].width-boxes[1].width)<=1,'equal destinations');
    }
    async function close(){
      await press(shop.locator('.store-close'));
      await shop.waitFor({state:'detached'});
    }
    async function capture(name){
      if(process.env.SHOP_SHOTS)await p.screenshot({path:path.join(process.env.SHOP_SHOTS,name+'-'+width+'.png')});
    }
    const mast=p.locator('.mast-shop');
    await enter(mast,'boosters');
    const first=shop.locator('.travel-wares [data-product], .market-tile').first();
    assert.ok((await first.boundingBox()).y<height/2,'first pack above halfway');
    await capture('boosters');
    await packs.fill('No results zzz987654');
    assert.equal(await shop.locator('[data-lucky]').count(),0);
    await packs.fill('Midnight Edition');
    await press(shop.locator('.market-section [data-lucky]'));
    assert.equal(await shop.locator('[data-buy]').getAttribute('data-buy'),'midnight');
    await press(shop.locator('[data-back]'));
    assert.equal(await packs.inputValue(),'Midnight Edition');
    await enter(tab('market'),'market');
    await capture('market');
    const covers=shop.locator('.mx-cover');
    assert.equal(await covers.count(),listings.length);
    for(const id of ['afford','missing']){
      const toggle=shop.locator('.mx-quick [data-quick="'+id+'"]');
      await press(toggle);
      assert.equal(await toggle.getAttribute('aria-pressed'),'true');
      if(id==='afford')assert.equal(await covers.count(),listings.filter(l=>l.ask<=1500).length);
      await press(toggle);
      assert.equal(await toggle.getAttribute('aria-pressed'),'false');
      assert.equal(await covers.count(),listings.length);
    }
    await cards.fill('No results zzz987654');
    assert.equal(await shop.locator('[data-lucky]').isDisabled(),true);
    await cards.fill('Luna Moth');
    await press(shop.locator('.mx-quick [data-lucky]'));
    assert.equal(await shop.locator('.mx-detail h2').innerText(),'Luna Moth');
    await press(shop.getByRole('button',{name:'← Back',exact:true}));
    assert.equal(await cards.inputValue(),'Luna Moth');
    await enter(tab('boosters'),'boosters');
    assert.equal(await packs.inputValue(),'Midnight Edition');
    await enter(tab('market'),'market');
    assert.equal(await cards.inputValue(),'Luna Moth');
    await close();
    await enter(mast,'market');
    await close();
    await enter(p.locator('[data-shop]'),'boosters');
    await close();
    assert.equal(await p.evaluate(()=>OddEngine.state.wallet.cents),1500);
    assert.deepEqual(errors,[]);
  });
});
