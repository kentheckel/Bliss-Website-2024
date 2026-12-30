// CHROMIUM_PATH=/path/to/chromium node --test tests/odd-atlas-workshop.cjs
// Synthetic guests only. Serve the real catalog locally and intercept every request.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const {existsSync}=require('node:fs');
const root=path.resolve(__dirname,'../games/odd-atlas');
const url='http://localhost/games/odd-atlas/';
const monday=Date.UTC(2026,11,28);

async function guest(browser,t,width,height){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<1000,
    reducedMotion:'reduce',serviceWorkers:'block',locale:'en-US'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  t.after(async()=>{await page.close();assert.deepEqual(errors,[]);});
  page.setDefaultTimeout(12000);
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.host!=='localhost')return route.abort();
    if(u.pathname.startsWith('/api/')){
      if(route.request().method()!=='GET')errors.push('Unexpected write '+u.pathname);
      return route.fulfill({json:{guest:true}});
    }
    const file=path.resolve(root,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    return file.startsWith(root+path.sep)&&existsSync(file)?route.fulfill({path:file}):route.abort();
  });
  await page.clock.setFixedTime(new Date(monday+2*86400000));
  await page.goto(url);
  await page.locator('.shop-header').waitFor();
  return page;
}
test('Workshop phone and tablet',async t=>{
  const browser=await (process.env.WEBKIT?webkit.launch({executablePath:webkit.executablePath()}):chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})); t.after(()=>browser.close());
  for(const w of [375,820,320])await t.test('device '+w,async t=>{
    const p=await guest(browser,t,w,w===820?1024:812);
    const click=s=>p.locator(s).first().click();
    const fits=async()=>{assert.ok(await p.evaluate(()=>[...document.querySelectorAll('.wkshop-dialog,.wkshop-inner,.wkshop-grid,.wkshop-door')].every(node=>node.scrollWidth<=node.clientWidth+1)));};
    await p.evaluate(()=>{const e=OddEngine;e.state.packsOpened=1800;e.state.wallet.cents=300000;e.save();});
    await fits();
    await click('.wkshop-door');await fits();
    await p.fill('[data-limit]','2');
    await click('[data-w="limits"]');
    await p.waitForFunction(()=>OddEngine.stock().limit===2);
    await p.fill('[data-limit]','5');
    await click('[data-w="limits"]');
    await p.waitForFunction(()=>OddEngine.stock().limit===5);
    await click('[data-w="see-research"]');await click('[data-w="build-0"]');await fits();
    await p.selectOption('[data-focus]','set:after-dark');await click('[data-w="install"]');
    await fits();
    await p.waitForFunction(()=>OddEngine.state.pocket.workshop.focus==='set:after-dark');
    await click('[data-w="slot-0"]');await click('[data-w="back"]');await click('[data-w="exit"]');
    await p.reload();await p.waitForSelector('.wkshop-door');
    assert.equal(await p.evaluate(()=>OddEngine.state.pocket.workshop.machines[0]),'research');
});});
