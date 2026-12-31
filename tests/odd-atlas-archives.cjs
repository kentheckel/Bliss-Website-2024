// node --test tests/odd-atlas-archives.cjs   (requires Playwright Chromium)
// Local game assets only. No account requests or trades leave the test browser.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');
const { existsSync } = require('node:fs');
const game = path.resolve(__dirname, '../games/odd-atlas');
const url = 'http://localhost/games/odd-atlas/';
const listings = [
  'cube',
  'aurora',
  'opal',
  'nautilus',
  'greatwave',
  'astrolabe',
  'wombat',
  'amber',
  'pulsar',
  'luna',
  'theremin',
  'origami',
].map((subject, i) => ({
  subject,
  serial: String(40 + i).repeat(10),
  grade: 123456 + i,
  ask: 1000 + i * 100,
  finish: i % 2 ? 'Holographic' : 'Standard',
  dealer: 'Local Dealer',
  seller: 'local',
}));
const market = {
  listings,
  profile: 'test',
  profiles: { test: { name: 'Local Collector' } },
  sales: [],
  notices: [],
  bounties: [],
  auctions: [],
};

test('All eight Archive cases pay once and preserve collectible prints', async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  t.after(() => browser.close());
  for (const [width, height] of [[375, 812]]) {
    await t.test(width + 'px', async (t) => {
      const page = await browser.newPage({
        viewport: { width, height },
        hasTouch: width < 800,
        serviceWorkers: 'block',
      });
      t.after(() => page.close());
      const errors = [];
      page.on('pageerror', (error) => {
        console.log(error.message);
        errors.push(error.message);
      });
      page.setDefaultTimeout(10000);
      let raceTarget;
      await page.route('**/*', (route) => {
        const request = route.request(),
          u = new URL(request.url());
        if (u.host === 'en.wikipedia.org') {
          if (u.searchParams.get('action') === 'query') {
            raceTarget = u.searchParams.get('titles');
            return route.fulfill({ json: { query: { pages: [{ns: 0, pageid: 999, title: u.searchParams.get('titles')}] } } });
          }
          const title = u.searchParams.get('page');
          const routeMap = { Banana: 'Fruit', Fruit: 'Water', Water: 'Jet ski', Animal: raceTarget };
          const next = routeMap[title] || 'Animal';
          const links = [{title: next, ns: 0, exists: true}];
          const text = '<p>Read this article about ' + title + '. Follow <a href="/wiki/' + next.replaceAll(' ', '_') + '">' + next + '</a> to continue.</p>';
          return route.fulfill({ json: { parse: { title, links, text } } });
        }
        if (u.host !== 'localhost') return route.abort();
        if (u.pathname === '/api/odd-market') {
          if (u.searchParams.get('op') === 'save') return route.fulfill({ status: 401, json: {} });
          if (request.method() === 'POST') {
            if (request.postDataJSON().action !== 'interest') errors.push('Unexpected trade');
            return route.fulfill({ json: { count: 1 } });
          }
          return route.fulfill({ json: market });
        }
        const file = path.resolve(game, u.pathname.slice('/games/odd-atlas/'.length) || 'index.html');
        if (!file.startsWith(game + path.sep) || !existsSync(file)) return route.abort();
        return route.fulfill({ path: file });
      });
      const click = (selector) => page.locator(selector).first().click();
      const byText = (text) => page.getByText(text, { exact: true }).first().click();
      const checkWidth = async () =>
        assert.equal(
          await page.evaluate(() => {
            const view = [...document.querySelectorAll('dialog[open]')].at(-1) || document.documentElement;
            return view.scrollWidth - view.clientWidth;
          }),
          0,
        );
      await page.goto(url);
      await page.waitForSelector('.shop-header', { timeout: 20000 });
      const go = async (k) => {
        await page.evaluate((key) => (location.hash = 'story' + (key ? '/' + key : '')), k);
        await page.waitForSelector(k ? '.ar-room[data-room="' + k + '"] .cabinet' : '.cases');
        await page.waitForTimeout(80);
      };
      const win = () => page.waitForSelector('.cabinet>small:text("CASE CLOSED")');
      const reload = async selector => {
        await page.reload();
        await page.locator(selector).first().waitFor();
      };
      await go('');
      await go(1);
      assert.equal(await page.locator('.case-1 .ar-progress').innerText(),'0/9 in place');
      const tiles = [4, 2, 8, 6, 0, 1, 7, 3, 5];
      for (let i = 0; i < 9; i++)
        if (tiles[i] !== i) {
          const j = tiles.indexOf(i);
          await click('.mosaic button:nth-child(' + (i + 1) + ')');
          if (i === 0) {
            await reload('.mosaic');
            assert.equal(await page.locator('.mosaic [aria-pressed=true]').getAttribute('aria-label'),'Tile 1');
          }
          await click('.mosaic button:nth-child(' + (j + 1) + ')');
          [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
        }
      await reload('.case-1');
      await byText('Lift the frame');
      await page.locator('[aria-label="Angle of light"]').fill('67');
      assert.equal(await page.getByText('Remove hidden seal').isDisabled(),true);
      await page.locator('[aria-label="Angle of light"]').fill('71');
      await reload('.plate');
      assert.equal(await page.getByLabel('Angle of light').inputValue(),'71');
      await byText('Remove hidden seal');
      await win();
      await go(2);
      await page.locator('[aria-label="Three digits"]').fill('416');
      await byText('Transmit');
      await page.locator('.dispatch').getByText(/Tune each station/).waitFor();
      await page.locator('.case-2 input[type=range]').fill('17');
      await page.getByLabel('Three digits').fill('4');
      await go('');
      await checkWidth();
      await click('.ar-continue');
      await page.getByText(/1\/3 tuned/).waitFor();
      assert.equal(await page.getByLabel('Frequency').inputValue(),'17');
      assert.equal(await page.getByLabel('Three digits').inputValue(),'4');
      for (const n of [49, 83]) await page.locator('.case-2 input[type=range]').fill(String(n));
      assert.match(await page.locator('.case-2 .ar-progress').innerText(),/3\/3 tuned.*91.4 MHz.*97.8 MHz.*104.6 MHz/);
      await page.locator('[aria-label="Three digits"]').fill('416');
      await byText('Transmit');
      await win();
      await go(3);
      for (const topic of ['Fruit', 'Water', 'Jet ski']) {
        await page
          .locator('.race-article a')
          .filter({ hasText: new RegExp('^' + topic + '$') })
          .first()
          .click();
        if (topic === 'Fruit') {
          await page.getByText('1 click',{exact:true}).waitFor();
          await reload('.race-article a');
          assert.equal(await page.locator('.race-trail').textContent(),'Banana → Fruit');
          assert.equal(await page.locator('.race-clicks').textContent(),'1 click');
        }
      }
      await win();
      await go(4);
      assert.ok(await page.getByText('Develop corrected print').isDisabled());
      for (const id of ['cube', 'slinky', 'lavalamp']) await click('[data-id=' + id + ']');
      await reload('.evidence');
      assert.equal(await page.locator('.evidence [aria-pressed=true]').count(),3);
      await click('[data-id=origami]');
      assert.equal(await page.locator('.evidence [aria-pressed=true]').count(),3);
      assert.match(await page.locator('.case-4 .ar-progress').innerText(),/Deselect/);
      await byText('Develop corrected print');
      await win();
      await go(5);
      await byText('My Files');
      assert.match(await page.locator('.desktop').innerText(),/Trash/);
      await byText('Navigator');
      await page.getByLabel('Local address').fill('file:///cache/77.htm');
      await byText('Go');
      await page.locator('.desktop h2').getByText('Bubble Club').waitFor();
      await byText('Trash');
      await byText('Restore guestbook.zip');
      await byText('My Files');
      await page.getByLabel('Archive key').fill('Bubble');
      await reload('.desktop');
      assert.equal(await page.getByLabel('Archive key').inputValue(),'Bubble');
      await page.getByLabel('Archive key').fill('Bubble Club');
      await byText('Unzip');
      await win();
      await go(6);
      assert.equal(await page.locator('.case-6 > button:disabled').count(),2);
      assert.match(await page.locator('.case-6 > small').textContent(),/blocked/);
      await click('.vault button:nth-child(4)');
      await byText('Down ↓');
      await reload('.vault');
      await page.getByText(/Bar 3.*1 move/).waitFor();
      await byText('Reset');
      await reload('.vault');
      await page.getByText(/Red card.*0 moves/).waitFor();
      for (const [i, d] of [
        [3, 1],
        [4, -1],
        [1, -1],
        [5, -1],
        [6, -1],
        [3, 1],
        [6, -1],
        [2, 1],
        [6, -1],
        [5, 1],
        [0, 1],
        [0, 1],
        [0, 1],
      ]) {
        await click('.vault button:nth-child(' + (i + 1) + ')');
        await click('.case-6>button:nth-of-type(' + (d === 1 ? 2 : 1) + ')');
        if (i===5 && d===-1) await reload('.vault');
      }
      await win();
      await go(7);
      const sealEstate = page.getByRole('button', { name: 'Seal the estate', exact: true });
      assert.ok(await sealEstate.isDisabled());
      await byText('A receipt');
      for (const i of [3, 4, 2]) await click('.drawers button:nth-child(' + i + ')');
      await reload('.drawers');
      await page.getByText(/One parcel to the eldest/).waitFor();
      await page.getByText(/1\/3 placed.*Astrolabe/).waitFor();
      for (const i of [5, 1, 6]) await click('.drawers button:nth-child(' + i + ')');
      await sealEstate.click();
      await win();
      await go('gallery');
      await page.locator('[aria-label="Exhibit name"]').fill('Beach');
      await byText('Create exhibit');
      await byText('Add a card');
      await click('.wf-card');
      await click('.ex-view');
      await click('.club-record summary');
      await page.waitForSelector('.club-record strong');
      await checkWidth();
      assert.match(await page.locator('.club-record').textContent(), /The Archives/);
      await click('.club-record button');
      await page.keyboard.press('Escape');
      await go(8);
      const target = await page.evaluate(() => {
        const ids = Object.keys(OddEngine.state.collection).sort(), d = Math.floor(Date.now() / 86400000);
        return ODD_CARDS.find(c=>c.id===ids[d % ids.length]).title;
      });
      await page.getByRole('searchbox', {name:'Search my cards'}).fill(target);
      await click('.case-8 .pick-list button');
      await click('.club-record summary');
      const stamp = await page.locator('.club-record .red-stamp').innerText();
      const code = stamp.split(' · ')[1].split('').reverse().join('');
      await page.keyboard.press('Escape');
      assert.equal(new URL(page.url()).hash, '#story/8');
      await page.locator('[aria-label="Corrected mint mark"]').fill(code);
      await reload('.case-8');
      assert.equal(await page.getByLabel('Corrected mint mark').inputValue(),code);
      assert.equal(await page.getByLabel('Search my cards').inputValue(),target);
      await byText('Reconcile');
      await win();
      assert.equal(await page.evaluate(() => AtlasClub.progress().completed), 8);
      await go(4);
      for (const id of ['cube', 'slinky', 'lavalamp']) await click('[data-id=' + id + ']');
      await byText('Develop corrected print');
      await byText('Already collected');
      await go('watch');
      assert.equal(await page.locator('.pick-list button').first().textContent(), 'The Great Wave');
      await go('mystery');
      const answer = await page.evaluate(() => {
        const pool = ODD_CARDS.filter(c => c.fact && c.desc && c.image && !c.source);
        return pool[(Math.floor(Date.now()/86400000)*17)%pool.length].title;
      });
      assert.notEqual(await page.locator('.case-mystery img').getAttribute('alt'), answer);
      await page.locator('.case-mystery input').fill(answer);
      await reload('.case-mystery');
      assert.equal(await page.locator('.case-mystery input').inputValue(),answer);
      await byText('Identify');
      await byText('$6.00 earned');
      assert.equal(await page.evaluate(() => OddEngine.state.wallet.cents), 4600);
      await page.reload();
      await page.waitForSelector('.club');
      assert.equal(await page.evaluate(() => AtlasClub.progress().completed), 8);
      await go('gallery');
      await click('.ex-library a');
      await page.waitForSelector('.ex-view');
      assert.equal(await page.locator('.ex-view').count(), 1);
      await go('weekly');
      assert.equal(await page.locator('.case-weekly button:enabled').count(),0);
      await page.locator('.case-weekly').getByText('Edit exhibit →').waitFor();
      await go('race');
      await page.waitForSelector('.race-article a');
      assert.match(await page.locator('.race-rules').innerText(),/\$12\.50.*\$1\.50.*\$5/);
      await page.getByText('Finish on the next click for $12.50').waitFor();
      await click('.race-article a');
      await page.getByText('Finish on the next click for $11.00').waitFor();
      await reload('.race-article a');
      await page.getByText('Finish on the next click for $11.00').waitFor();
      await click('.race-article a');
      await page.getByText('$11.00 earned').waitFor();
      await byText('Race again');
      await page.getByText(/Practice round/).waitFor();
      await go('duel');
      await byText('Start my run');
      await click('.race-article a');
      await page.getByText('1 click',{exact:true}).waitFor();
      const trail=await page.locator('.race-trail').textContent();
      await go('');
      await click('.ar-continue');
      await page.locator('.case-duel .race-article a').waitFor();
      assert.equal(await page.locator('.race-trail').textContent(),trail);
      await click('.race-article a');
      await byText('ROUTE COMPLETE');
      await byText('Try again');
      await page.locator('.case-duel .race-article a').waitFor();
      assert.equal(await page.locator('.race-clicks').textContent(),'0 clicks');
      await byText('Change cards');
      await go('');
      assert.equal(await page.locator('.ar-continue').count(),0);
      await checkWidth();
      assert.deepEqual(errors, []);
    });
  }
});
