// Run with node --test tests/odd-atlas-archive-directory.cjs. Browser traffic stays local.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {existsSync}=require('node:fs');
const game=path.resolve(__dirname,'../games/odd-atlas');
const url='http://localhost/games/odd-atlas/';

test('Archive directory, private collection progress and navigation',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  for (const [width,height] of [[320,640],[375,812],[768,1024],[1024,768],[1366,856]]) {
    await t.test(width+'px',async t=>{
      const page=await browser.newPage({viewport:{width,height},hasTouch:width<1100,serviceWorkers:'block'});
      t.after(()=>page.close());
      page.setDefaultTimeout(8000);
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*',route=>{
        const u=new URL(route.request().url());
        if (u.host!=='localhost') return route.abort();
        if (u.pathname==='/api/odd-market') {
          if (u.searchParams.get('op')==='save') return route.fulfill({json:{guest:true}});
          return route.fulfill({json:{listings:[],sales:[],auctions:[],notices:[]}});
        }
        const file=path.resolve(game,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
        if (file.startsWith(game+path.sep)&&existsSync(file)) return route.fulfill({path:file});
        return route.abort();
      });
      const fits=async()=>assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('.ar-index,.ar-room,.ar-play,.cases')]
        .filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className)),[]);
      await page.goto(url+'#story');
      await page.waitForSelector('.ar-index');
      await fits();
      const initial=await page.locator('.club-home a').evaluateAll(links=>links.map(a=>a.hash));
      for (const key of ['race','duel','mystery','press','weekly','gallery','museum','watch','trails','foundry','campaign','original/1','original/2','original/3']) {
        assert(initial.includes('#story/'+key),key);
      }
      assert.equal(await page.locator('.cases a').count(),8);
      assert.equal(await page.locator('.ar-route').textContent(), await page.evaluate(()=>WikiDuel.daily().join(' → ')));
      if (process.env.ARCHIVE_SHOTS) await page.screenshot({path:path.join(process.env.ARCHIVE_SHOTS,'archive-'+width+'.png'),fullPage:true});
      await page.locator('.ar-duel').click();
      await page.waitForSelector('.wd-builder');
      await fits();
      await page.locator('.ar-subnav a[href="#story"]').click();
      await page.waitForSelector('.ar-index');
      await page.getByRole('button',{name:'Cases',exact:true}).click();
      assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Case files');
      await page.locator('.cases a[href="#story/4"]').click();
      await page.waitForSelector('.case-4');
      await fits();
      await page.locator('.ar-subnav a[href="#story"]').click();
      await page.waitForSelector('.cases a[href="#story/4"]:focus');
      await page.locator('.ar-contents').click();
      await page.waitForSelector('.oa-campaign');
      await page.locator('.cw-nav a[href="#story"]').click();
      await page.locator('a[href="#story/original/1"]').click();
      await page.waitForSelector('.oa-story');
      const before=await page.evaluate(()=>{
        const day=Math.floor(Date.now()/86400000),s=OddEngine.state.story;
        s.club={wins:{case1:true,case5:true,['race'+day]:true},lastDailyRace:{day,clicks:4}};
        s.goldTickets=1;s.niCleared1=true;
        return OddEngine.state.wallet.cents;
      });
      await page.locator('.os-chapters a[href="#story"]').click();
      await page.waitForSelector('.ar-gold');
      assert.match(await page.locator('.ar-lead').textContent(),/4 clicks/);
      assert.match(await page.locator('.ar-resume').textContent(),/Continue chapter 2/);
      await page.locator('.ar-toggle').click();
      assert.equal(await page.locator('.cases a:visible').count(),6);
      await page.locator('.ar-toggle').click();
      assert.equal(await page.locator('.cases a:visible').count(),8);
      await page.locator('.ar-gold').click();
      const credit=await page.evaluate(()=>OddEngine.state.wallet.cents)-before;
      assert(credit>=500&&credit<=2000);
      assert.equal(await page.locator('.ar-gold').count(),0);
      await fits();
      await page.goto(url+'#story/2');
      await page.getByLabel('Frequency').fill('17');
      await page.goto(url+'#story/4');
      await page.locator('.evidence [data-id=cube]').click();
      await page.goto(url+'#story/foundry');
      await page.getByLabel(/Six notes/).fill('E A D');
      await page.goto(url+'#story');
      const saves=page.getByRole('region',{name:'Unfinished puzzles (3)'});
      await saves.waitFor();
      await fits();
      assert.equal(await saves.getByRole('link',{name:/Resume/}).count(),3);
      if (process.env.ARCHIVE_SHOTS) await saves.screenshot({path:path.join(process.env.ARCHIVE_SHOTS,'unfinished-'+width+'.png')});
      await saves.getByRole('link',{name:/The Numbers Station/}).click();
      assert.equal(await page.getByLabel('Frequency').inputValue(),'17');
      assert.deepEqual(errors,[]);
    });
  }
});
