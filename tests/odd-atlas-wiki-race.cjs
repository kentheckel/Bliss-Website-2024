// Run with: CHROMIUM_PATH=/usr/bin/chromium node --test tests/odd-atlas-wiki-race.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const game = path.resolve(__dirname, '../games/odd-atlas');

const date = new Date('2026-12-31T02:00:00Z');
const day = Math.floor(date.getTime()/86400000);
const link = (...runs) => 'http://localhost/games/odd-atlas/#story/duel/' + Buffer.from(JSON.stringify(runs)).toString('base64url');
const friend = ['0:30','Penguin','Bird','House of the Sun','Australia'];

async function sharedRace(t) {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined});
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:375,height:812}, hasTouch:true, serviceWorkers:'block'});
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  t.after(() => assert.deepEqual(errors, []));
  await page.clock.setFixedTime(date);
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.hostname === 'en.wikipedia.org') {
      const params = url.searchParams;
      if (params.get('action') === 'query') {
        return route.fulfill({json:{query:{pages:[{ns:0,title:params.get('titles')}]}}});
      }
      const title = params.get('page');
      const links = ['Penguin','Oceania','House of the Sun','Australia'].map(title => ({title,ns:0,exists:true}));
      const text = links.map(l => '<a href="/wiki/'+l.title.replaceAll(' ','_')+'">'+l.title+'</a>').join(' ');
      return route.fulfill({json:{parse:{title,links,text}}});
    }
    if (url.host !== 'localhost') return route.abort();
    if (url.pathname === '/api/odd-market') return route.fulfill({json:{guest:true,listings:[],sales:[],auctions:[],notices:[]}});
    const file = path.resolve(game, url.pathname.slice('/games/odd-atlas/'.length) || 'index.html');
    return file.startsWith(game+path.sep) && fs.existsSync(file) ? route.fulfill({path:file}) : route.abort();
  });
  const button = name => page.getByRole('button', {name,exact:true}).click();
  const visit = name => page.locator('.race-article').getByRole('link', {name,exact:true}).click();
  const balance = () => page.evaluate(() => OddEngine.state.wallet.cents);
  const receipt = () => page.evaluate(() => OddEngine.state.story.club?.lastDailyRace ?? null);
  return {page, button, visit, balance, receipt};
}

test('a shared daily route counts only the local finish and shares one prize with the solo race', async t => {
  const {page, button, visit, balance, receipt} = await sharedRace(t);
  await page.goto(link(friend,['0:01','Penguin','Australia']));
  await page.locator('.wd-result').waitFor();
  const before = await balance();
  assert.equal(await receipt(), null, 'viewing completed results grants nothing');

  await page.goto(link(['0:10','Australia','Penguin']));
  await button('Race my friend');
  await visit('Penguin');
  await page.locator('.wd-result').waitFor();
  assert.equal(await receipt(), null, 'the reverse route is a friendly race only');
  assert.equal(await balance(), before);

  await page.goto(link(friend));
  await button('Race my friend');
  await visit('Oceania');
  await page.getByText('1 click',{exact:true}).waitFor();
  await page.reload();
  await page.locator('.race-article a').first().waitFor();
  assert.equal(await page.locator('.race-clicks').textContent(),'1 click');
  assert.equal(await receipt(), null, 'starting the route is insufficient');
  await visit('Australia');
  await page.getByRole('heading',{name:'You win!'}).waitFor();
  assert.deepEqual(await receipt(), {day,clicks:2});
  assert.equal(await balance(), before+1100);
  assert.match(await page.locator('.wd-result').innerText(), /Daily complete.*\$11\.00/);
  assert.equal(await page.getByLabel('Results link').count(), 1);
  const detour = () => page.evaluate(() => OddEngine.state.wallet.daily.stunt || []);
  assert.deepEqual(await detour(), [], 'the friend’s four-word stop cannot complete our detour');

  await button('Rematch');
  await visit('House of the Sun');
  await page.locator('.race-twist[data-met=true]').waitFor();
  await visit('Australia');
  await page.locator('.wd-result .job-strip').waitFor();
  assert.deepEqual(await detour(), ['race'], 'our own rematch can complete the detour');
  assert.equal(await balance(), before+1100);

  await button('Rematch');
  await visit('Australia');
  await page.locator('.wd-result').waitFor();
  assert.deepEqual(await receipt(), {day,clicks:2}, 'a shorter rematch preserves the first finish');
  await page.locator('.ar-subnav a[href="#story"]').click();
  await page.locator('.ar-index').waitFor();
  await page.reload();
  await page.locator('.ar-start').waitFor();
  assert.match(await page.locator('.ar-lead').innerText(), /Daily complete.*2 clicks/i);
  assert.equal(await page.locator('.ar-start').textContent(), 'Race again');
  await page.locator('.ar-start').click();
  await visit('Australia');
  await page.getByRole('heading',{name:'Already collected'}).waitFor();
  assert.equal(await balance(), before+1100);
  assert.deepEqual(await receipt(), {day,clicks:2});
});

test('losing still earns the daily prize and a failed save can be retried without racing again', async t => {
  const {page, button, visit, balance, receipt} = await sharedRace(t);
  await page.goto(link(['0:01','Penguin','Australia']));
  await button('Race my friend');
  await visit('Oceania');
  const before = await balance();
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key !== OddAccount.storageKey) return setItem.call(this, key, value);
      Storage.prototype.setItem = setItem;
      throw new Error('No storage available');
    };
  });
  await visit('Australia');
  await page.getByRole('heading',{name:'Your friend wins'}).waitFor();
  assert.equal(await receipt(), null);
  assert.equal(await balance(), before);
  await button('Retry reward');
  assert.deepEqual(await receipt(), {day, clicks:2});
  assert.equal(await balance(), before+1100);
  assert.equal(await page.getByLabel('Results link').count(), 1);
});

test('the daily reset ends prize eligibility without breaking the friend race', async t => {
  const {page, button, visit, balance, receipt} = await sharedRace(t);
  await page.goto(link(friend));
  await button('Race my friend');
  await visit('Oceania');
  const before = await balance();
  await page.clock.setFixedTime(new Date('2027-01-01T00:00:01Z'));
  await visit('Australia');
  await page.getByRole('heading',{name:'You win!'}).waitFor();
  assert.match(await page.locator('.wd-result').innerText(), /daily race reset/);
  await button('Rematch');
  await visit('Australia');
  await page.locator('.wd-result').waitFor();
  assert.equal(await receipt(), null);
  assert.equal(await balance(), before);
});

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
