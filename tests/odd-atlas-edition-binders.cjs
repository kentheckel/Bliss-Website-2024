// Run against a disposable guest profile. CHROMIUM_PATH can override the browser.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {existsSync}=require('node:fs');
const path=require('node:path');
const game=path.resolve(__dirname,'../games/odd-atlas');

test('the edition shelf, exact finish finder and interactive samples work on touch screens',async t=>{
  const browser=await (process.env.WEBKIT?webkit.launch({executablePath:webkit.executablePath()}):
    chromium.launch({executablePath:process.env.CHROMIUM_PATH}));
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,serviceWorkers:'block'});
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.host!=='localhost')return r.abort();
    if(u.pathname.startsWith('/api/'))return r.fulfill({json:{guest:true}});
    const file=path.resolve(game,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    return file.startsWith(game+path.sep)&&existsSync(file)?r.fulfill({path:file}):r.abort();
  });
  async function check(name){
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' fits the viewport');
    if(process.env.SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,name+'.png')});
  }
  await page.goto('http://localhost/games/odd-atlas/#binder');
  const discover=page.locator('.binder-tabs a[href="#binder/discover"]');
  const edition=id=>page.locator('.binder-tile[data-ob-set="edition:'+id+'"] .binder-open');
  await discover.tap();
  await page.locator('.edition-door').waitFor();
  await check('binder');
  await page.locator('.edition-door').tap();
  await edition('animated').waitFor();
  assert.equal(await page.locator('.binder-tile[data-ob-set^="edition:"]').count(),12);
  await check('shelf');
  await edition('animated').tap();
  const finish=page.getByLabel('Required edition');
  await finish.selectOption('snowglobe');
  assert.ok(await page.locator('.edition-gap').count()>=6);
  await check('animated');
  await page.locator('.edition-gap').filter({hasText:'Snow Globe'}).last().tap();
  await page.locator('.finder-routes').waitFor();
  assert.match(await page.locator('.edition-need').textContent(),/Snow Globe/);
  assert.match(await page.locator('[data-route-pack]').first().textContent(),/1 in .*Snow Globe/);
  assert.ok(await page.locator('.finder-art [data-press=snowglobe]').isVisible());
  await check('finder');
  await page.getByRole('button',{name:/Preview Snow Globe in 3D/}).tap();
  await page.locator('.wi-body [data-press=snowglobe]').first().waitFor();
  await check('preview');
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Close card finder'}).tap();
  await page.locator('.binder-back').tap();
  await edition('wood').tap();
  await page.getByRole('button',{name:'Pin to My Binders'}).tap();
  await page.locator('[data-set-pin="edition:wood"][aria-pressed=true]').waitFor();
  await page.locator('.binder-tabs a[href="#binder"]').tap();
  await edition('wood').tap();
  await page.locator('[data-set-pin="edition:wood"]').waitFor();
  assert.ok(await page.locator('.edition-gap').count()>=20);
  await page.setViewportSize({width:820,height:1180});
  await check('pinned');
  await discover.tap();
  await edition('wood').waitFor();
  await check('tablet');
  await page.locator('.binder-tools summary').tap();
  await page.getByRole('button',{name:'Full Art gallery'}).tap();
  for(const [group,count] of [['Materials',17],['Animated',20]]){
    await page.locator('.full-art-gallery select').selectOption(group);
    assert.equal(await page.locator('.full-art-grid [data-press]').count(),count);
    await page.locator('.full-art-grid figure').last().scrollIntoViewIfNeeded();
    await check('gallery-'+group);
  }
  assert.deepEqual(errors,[]);
});
