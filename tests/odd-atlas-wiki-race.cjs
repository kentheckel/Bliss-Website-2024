// Run with: CHROMIUM_PATH=/usr/bin/chromium node --test tests/odd-atlas-wiki-race.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const game = path.resolve(__dirname, '../games/odd-atlas');

test('Live article reader counts successful mainspace navigation, resolves redirects, and rewards once', async (t) => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined});
  t.after(() => browser.close());
  const page = await browser.newPage({viewport: {width: 375, height: 812}, hasTouch: true});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const requested = [];
  let fail = true;
  const chain = ['Banana', 'Fruit', 'Water', 'Ocean', 'Boat', 'Engine', 'Personal watercraft', 'Jet ski'];
  await page.route('https://en.wikipedia.org/w/api.php?**', route => {
    const params = new URL(route.request().url()).searchParams;
    if (params.get('action') === 'query') {
      const goal = params.get('titles');
      return route.fulfill({json: {query: {pages: [{ns: 0, title: goal, pageid: 999}]}}});
    }
    const title = params.get('page');
    requested.push(title);
    if (title === 'Fruit' && fail) {
      fail = false;
      return route.fulfill({status: 503});
    }
    const canonical = title === 'Watercraft' ? 'Jet ski' : title;
    const next = chain[chain.indexOf(canonical) + 1];
    const href = next === 'Jet ski' ? 'Watercraft' : next;
    const links = href ? [{title: href, ns: 0, exists: true}] : [];
    const text = '<p>This is real article structure with <a href="#History">a section</a>. ' +
      '<a href="/wiki/Category:Race">Category</a> <a href="https://example.com/">External</a> ' +
      '<a href="javascript:window.bad=true">Bad</a></p><script>window.bad=true</script>' +
      '<h2 id="History">History</h2><p>' + 'Details. '.repeat(300) + '</p>' +
      (href ? '<p>Continue to <a href="/wiki/' + href.replaceAll(' ', '_') + '">' + href + '</a>.</p>' : '');
    return route.fulfill({json: {parse: {title: canonical, pageid: canonical === 'Jet ski' ? 999 : 42, text, links}}});
  });
  await page.route('http://localhost/**', route => route.fulfill({
    contentType: 'text/html',
    body: '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
      fs.readFileSync(path.join(game, 'club.css'), 'utf8') +
      '</style></head><body><main id="main"></main></body></html>'
  }));
  await page.goto('http://localhost/#story/3');
  await page.evaluate(() => {
    window.ODD_CARDS = [{id:'labyrinth',title:'Labyrinth'}];
    window.OddExchange = {cash: n => '$' + (n/100).toFixed(2)};
    window.OddEngine = {
      state: {story: {}, wallet: {cents: 0}, collection: {}},
      campaignTransaction(fn) {
        return fn(this.state, () => { window.foils = (window.foils || 0) + 1; });
      }
    };
  });
  await page.addScriptTag({path: path.join(game, 'club.js')});
  await page.evaluate(() => window.AtlasClub.render(document.querySelector('main'), {toast(){}}));
  const clicks = () => page.locator('.race-clicks').textContent();
  const article = page.locator('.race-article');
  const choose = name => article.getByRole('link', {name, exact: true}).click();
  await article.getByRole('heading', {name: 'Banana', exact: true}).waitFor();
  assert.equal(await clicks(), '0 clicks');
  assert.equal(await article.getByRole('link', {name:'External'}).count(), 0);
  assert.equal(await article.getByRole('link', {name:'Category'}).count(), 0);
  assert.equal(await article.getByRole('link', {name:'Bad'}).count(), 0);
  assert.equal(await page.evaluate(() => Boolean(window.bad)), false);
  await choose('a section');
  assert.equal(await clicks(), '0 clicks');
  assert.deepEqual(requested, ['Banana']);
  await choose('Fruit');
  await page.getByRole('button', {name:'Retry article'}).waitFor();
  assert.equal(await clicks(), '0 clicks');
  await page.getByRole('button', {name:'Retry article'}).click();
  await article.getByRole('heading',{name:'Fruit',exact:true}).waitFor();
  assert.equal(await clicks(), '1 click');
  for (const next of chain.slice(2,-1)) {
    await choose(next);
    await article.getByRole('heading',{name:next,exact:true}).waitFor();
  }
  assert.equal(await clicks(), '6 clicks');
  assert.equal(await page.locator('.race-address').textContent(), 'https://en.wikipedia.org/wiki/Personal_watercraft');
  await choose('Watercraft');
  await page.getByText('CASE CLOSED',{exact:true}).waitFor();
  assert.match(await page.locator('.race-result').textContent(), /^7 clicks/);
  assert.match(await page.locator('.race-result-path').textContent(), /Banana → Fruit.*→ Jet ski/);
  assert.deepEqual(await page.evaluate(() => [OddEngine.state.wallet.cents, foils]), [500,1]);
  await page.getByRole('button',{name:'Race again'}).click();
  await article.getByRole('heading',{name:'Banana',exact:true}).waitFor();
  assert.equal(await clicks(), '0 clicks');
  for (const next of chain.slice(1,-1)) {
    await choose(next);
    await article.getByRole('heading',{name:next,exact:true}).waitFor();
  }
  await choose('Watercraft');
  await page.getByText('Already collected',{exact:true}).waitFor();
  assert.deepEqual(await page.evaluate(() => [OddEngine.state.wallet.cents, foils]), [500,1]);
  assert.deepEqual(errors, []);
});
