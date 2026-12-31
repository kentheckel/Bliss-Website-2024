// Local, disposable profiles. Neither the viewer nor the tests need a real account.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {existsSync}=require('node:fs');
const path=require('node:path');
const game=path.resolve(__dirname,'../games/odd-atlas');
const url='http://localhost/games/odd-atlas/';
const pins=[
  {subject:'luna',finish:'Holographic',grade:37,serial:'a'.repeat(20)},
  {subject:'cube',finish:'Full Art',grade:32123,serial:'b'.repeat(20)+'zice'},
  {subject:'cube',finish:'Full Art',grade:32123,serial:'c'.repeat(20)+'zwood'}
];

async function fixture(page) {
  await page.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.host!=='localhost')return r.abort();
    if(u.pathname==='/api/odd-market')return r.fulfill({json:{guest:true}});
    if(!u.href.startsWith(url))return r.abort();
    const file=path.resolve(game,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    return file.startsWith(game+path.sep)&&existsSync(file)?r.fulfill({path:file}):r.abort();
  });
  await page.goto(url);
  await page.waitForSelector('.shop-header');
  await page.evaluate(pins=>{
    const person={id:'a'.repeat(32),name:'Collector',relation:'friend',pins,collection:null,forTrade:[pins[2]],reactions:{}};
    window.actions=[];
    Object.defineProperty(OddAccount,'signedIn',{value:true});
    WikiSocial.call=async(op,args)=>{
      if(op==='profile')return person;
      if(op==='shared')return {name:person.name,copy:pins[1]};
      if(op!=='summary')actions.push([op,args?.serial]);
      return {};
    };
    WikiPrivateTrades.open=(_,c)=>actions.push(['trade',c.serial]);
    WikiFriends.open(person.id);
  },pins);
}

test('The display case turns exact prints and only browses the visible shelf',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  for(const [width,height] of [[375,812],[820,1180]])await t.test(width+'px',async t=>{
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,serviceWorkers:'block'});
    t.after(()=>page.close());
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(6000);
    await page.context().route('https://en.wikipedia.org/**',r=>r.fulfill({contentType:'text/html',body:'Article'}));
    await fixture(page);
    const viewer=page.locator('.wf-inspector');
    const surface=page.locator('.wi-surface');
    const model=page.locator('.wi-model:not(.wi-out)');
    const serial=()=>viewer.locator('.wf-serial').textContent();
    const touch=await page.context().newCDPSession(page);
    const send=(type,touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints});
    async function drag(xDistance,yDistance,hold=false){
      const box=await surface.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
      await send('touchStart',[{x,y}]);
      if(hold)await page.waitForTimeout(300);
      for(const k of [.25,.5,1])await send('touchMove',[{x:x+xDistance*k,y:y+yDistance*k}]);
    }
    const pin=page.locator('.wi-pin').first();
    const [article]=await Promise.all([page.waitForEvent('popup'),pin.locator('.ob-card-source').tap()]);
    await article.waitForLoadState();
    assert.equal(article.url(),'https://en.wikipedia.org/wiki/Luna_moth');
    await article.close();
    assert.equal(await viewer.isVisible(),false);
    await pin.tap();
    assert.equal(await serial(),'#'+pins[0].serial);
    assert.ok(await viewer.locator('.wi-prev').isDisabled());
    assert.equal(await viewer.locator('.wi-left .ob-card').count(),0);
    await page.keyboard.press('ArrowLeft');
    assert.equal(await serial(),'#'+pins[0].serial);
    await drag(-104,2);
    await send('touchEnd',[]);
    await viewer.getByText('#'+pins[1].serial).waitFor();
    await page.locator('.wi-out').waitFor({state:'detached'});
    assert.equal(await model.getAttribute('data-stock'),'ice');
    assert.equal(await model.locator('.wi-frost').count(),2);
    assert.equal(await model.locator('.wi-reverse').isVisible(),false);
    const transform=()=>model.locator('.wi-body').evaluate(n=>n.style.transform);
    const rest=await transform();
    await drag(32,65);
    assert.notEqual(await transform(),rest);
    await send('touchCancel',[]);
    assert.equal(await serial(),'#'+pins[1].serial);
    await page.waitForTimeout(340);
    await drag(170,0,true);
    // Let the synthetic finger stop before the next tap on the zoom control.
    await page.waitForTimeout(160);
    await send('touchEnd',[]);
    await page.locator('.wi-model[data-side=back]').waitFor();
    assert.equal(await serial(),'#'+pins[1].serial);
    await page.waitForFunction(()=>document.querySelector('.wi-model:not(.wi-out) .wi-body').style.transform.includes('rotateY(168deg)'));
    assert.equal(await model.locator('.wi-body > .ob-card').isVisible(),false);
    const size=(await model.boundingBox()).width;
    await viewer.locator('.wi-zoom').tap();
    await page.locator('.wi-focus .wi-model[data-side=back]').waitFor();
    assert.ok((await model.boundingBox()).width>size);
    const [art,nav]=await Promise.all([model.boundingBox(),page.locator('.wi-focus .wi-next').boundingBox()]);
    assert.ok(nav.y>=art.y+art.height-1);
    await page.keyboard.press('Escape');
    await viewer.locator('.wi-model[data-side=back]').waitFor();
    await viewer.locator('.wi-next').tap();
    assert.equal(await serial(),'#'+pins[2].serial);
    assert.equal(await model.getAttribute('data-stock'),'wood');
    assert.equal(await viewer.locator('.wi-right .ob-card').count(),0);
    await page.keyboard.press('ArrowRight');
    assert.equal(await serial(),'#'+pins[2].serial);
    await viewer.getByText('Offer a trade').tap();
    await viewer.getByText('🔥').tap();
    assert.deepEqual(await page.evaluate(()=>actions),[['trade',pins[2].serial],['react',pins[2].serial]]);
    await viewer.locator('.wf-close').tap();
    await viewer.waitFor({state:'detached'});
    assert.equal(await page.getByText('Browse collection').count(),0);
    await page.locator('.wf-room .wf-close').tap();
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.evaluate(()=>WikiShare.visit('11111111-1111-1111-1111-111111111111'));
    await page.locator('.ws-stage .wi-surface').tap();
    await page.locator('.ws-stage [data-side=back]').waitFor();
    assert.equal(await page.locator('.ws-stage .wi-next').count(),0);
    await drag(0,48);
    assert.match(await transform(),/rotateX\(-/);
    await send('touchEnd',[]);
    assert.deepEqual(errors,[]);
  });
});
