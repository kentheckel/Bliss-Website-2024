// node --test tests/odd-atlas-binders.cjs   (WEBKIT=1 for WebKit)
// Local guest saves only. No live account, card, or marketplace requests.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const path = require('node:path');
const { existsSync } = require('node:fs');
const game = path.resolve(__dirname, '../games/odd-atlas');
const url = 'http://localhost/games/odd-atlas/';

test('One binder library keeps existing pins and freely discovers new sets', async t => {
  const browser = await (process.env.WEBKIT ? webkit.launch({executablePath:process.env.WEBKIT_PATH || undefined}) :
    chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined}));
  t.after(() => browser.close());
  for (const [width,height] of [[375,812],[768,1024]]) {
    await t.test(width+'px', async t => {
      const page = await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,
        reducedMotion:'reduce',serviceWorkers:'block'});
      const errors = [];
      page.on('pageerror',error => errors.push(error.message));
      t.after(async () => { await page.close(); assert.deepEqual(errors,[]); });
      page.setDefaultTimeout(12000);
      await page.route('**/*',route => {
        const u = new URL(route.request().url());
        if (u.host !== 'localhost') return route.abort();
        if (u.pathname.startsWith('/api/')) return route.fulfill({json:{guest:true}});
        const file = path.resolve(game,u.pathname.slice('/games/odd-atlas/'.length) || 'index.html');
        if (!file.startsWith(game+path.sep) || !existsSync(file)) return route.abort();
        return route.fulfill({path:file});
      });

      const nav = page.locator('.nav-link[href="#binder"]:visible');
      const discover = page.locator('.binder-tabs a[href="#binder/discover"]');
      const search = page.locator('.deck-tools input');
      const tiles = page.locator('.binder-tile[data-ob-set]');
      const open = id => page.locator('.binder-tile[data-ob-set="'+id+'"] .binder-open').tap();
      const pin = page.locator('[data-set-pin]');
      const fits = async () => assert.ok(await page.evaluate(() =>
        document.documentElement.scrollWidth <= innerWidth+1));
      const pins = async expected => {
        await tiles.first().waitFor();
        const actual = await tiles.evaluateAll(items => items.map(item => item.dataset.obSet));
        assert.deepEqual(actual.sort(),[...expected].sort());
        await fits();
      };
      const detail = async (title,pinned) => {
        await page.locator('.binder-cover h2').filter({hasText:title}).waitFor();
        assert.equal(await page.locator('.binder-cover h2').textContent(),title);
        await page.locator('[data-set-pin][aria-pressed="'+pinned+'"]').waitFor();
        await page.locator('.ob-filters [data-ob-filter="starred"]').waitFor();
        assert.equal(await page.locator('.cabinet-routes').count(),1);
        await page.locator('.ob-grid').waitFor();
        await fits();
        return page.locator('.ob-grid [data-pocket]').evaluateAll(items =>
          items.map(item => [item.dataset.pocket,item.dataset.serial || null]));
      };

      await page.goto(url+'#binder');
      await discover.waitFor();
      await nav.waitFor();
      assert.equal(await nav.count(),1);
      assert.equal(await nav.textContent(),'Binders');
      assert.equal(await page.locator('.nav-link[href="#decks"]').count(),0);
      const fixture = await page.evaluate(() => {
        const decks = OddCatalogBrowser.collectingDecks();
        const atlas = decks.filter(d => !d.binder && !d.edition);
        const keys = ['after-dark','edition:wood',...atlas.slice(0,10).map(d => d.rewardKey)];
        for (const key of keys) if (!OddEngine.setPinned(key,true)) throw Error('Cannot pin '+key);
        OddEngine.grant('luna');
        OddEngine.state.wallet.cents = 0;
        OddEngine.save();
        return {keys,serial:OddEngine.state.story.binderFiles.books['set:after-dark'].luna,
          id:atlas[10].rewardKey,title:atlas[10].title};
      });
      await page.reload();
      await pins(fixture.keys);
      await discover.tap();
      await search.fill(fixture.title);
      await fits();
      await open(fixture.id);
      const preview = await detail(fixture.title,false);
      await page.goBack();
      assert.equal(await search.inputValue(),fixture.title);
      await open(fixture.id);
      await pin.tap();
      assert.deepEqual(await detail(fixture.title,true),preview);
      await nav.tap();
      await page.locator('.binder-tabs a[href="#binder/completed"]').waitFor();
      await page.reload();
      await pins([...fixture.keys,fixture.id]);
      await open(fixture.id);
      assert.deepEqual(await detail(fixture.title,true),preview);
      await pin.tap();
      await detail(fixture.title,false);
      await nav.tap();
      await pins(fixture.keys);

      await open('after-dark');
      const pockets = await detail('After Dark',true);
      assert.ok(pockets.some(([id,serial]) => id === 'luna' && serial === fixture.serial));
      await page.goto(url+'#decks');
      await search.waitFor();
      await page.goto(url+'#decks/set%3Aafter-dark');
      assert.deepEqual(await detail('After Dark',true),pockets);
      assert.equal(await page.locator('.nav-link[aria-current="page"]:visible').textContent(),'Binders');
      await page.reload();
      await page.locator('.binder-cover').waitFor();
      assert.deepEqual(await page.evaluate(() => [OddEngine.state.pinnedSets,OddEngine.state.wallet.cents]),
        [fixture.keys,0]);
    });
  }
});
