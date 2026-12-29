// CHROMIUM_PATH=/path/to/chromium node --test tests/odd-atlas-foil.cjs
// Actual pack opening with local fixtures, no live inventory, network or player accounts.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const path = require('node:path');
const {existsSync} = require('node:fs');
const game = path.resolve(__dirname, '../games/odd-atlas');

test('foil effects follow the selected wrapper, sound switch and motion preference', async t => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined});
  t.after(() => browser.close());
  for (const [reduced,muted,drag] of [[false,false,false], [true,true,false], [false,true,true], [true,false,true]]) {
    await t.test([reduced ? 'reduced' : 'animated', muted ? 'muted' : 'sound on', drag ? 'drag' : 'tap'].join(' / '), async t => {
      const page = await browser.newPage({viewport:{width:375,height:812}, deviceScaleFactor:2,
        reducedMotion: reduced ? 'reduce' : 'no-preference', serviceWorkers:'block'});
      t.after(() => page.close());
      page.setDefaultTimeout(8000);
      const errors = [];
      page.on('pageerror', err => errors.push(err.message));
      await page.route('**/*', route => {
        const u = new URL(route.request().url());
        if (u.host !== 'localhost') return route.abort();
        if (u.pathname === '/api/odd-market') return route.fulfill({json:u.searchParams.get('op') === 'save'
          ? {guest:true} : {listings:[],sales:[],notices:[],auctions:[]}});
        const file = path.resolve(game, u.pathname.slice('/games/odd-atlas/'.length) || 'index.html');
        return file.startsWith(game + path.sep) && existsSync(file) ? route.fulfill({path:file}) : route.abort();
      });
      await page.goto('http://localhost/games/odd-atlas/');
      await page.waitForSelector('.shop-header');
      await page.evaluate(() => {
        const bag = OddEngine.state.pocket;
        bag.unlocked.push('weekly-string-theory', 'weekly-orchard');
        bag.stock = {'weekly-string-theory':1, 'weekly-orchard':1};
        OddEngine.save();
        OddSelectPack('weekly-string-theory');
        const counts = window.effects = {rasters:[], glints:0, audio:[]};
        const ctx = CanvasRenderingContext2D.prototype;
        const draw = ctx.drawImage, gradient = ctx.createRadialGradient, start = AudioBufferSourceNode.prototype.start;
        ctx.drawImage = function(image,...args) {
          if (image.classList?.contains('ot-print')) counts.rasters.push(image.getAttribute('src'));
          return draw.call(this,image,...args);
        };
        ctx.createRadialGradient = function(...args) {
          if (this.canvas.classList.contains('ot-canvas')) counts.glints++;
          return gradient.apply(this,args);
        };
        AudioBufferSourceNode.prototype.start = function(...args) {
          counts.audio.push(args[2]);
          return start.apply(this,args);
        };
      });
      await page.locator('.shop-order [data-open]').click();
      await page.getByRole('button',{name:'Next pack',exact:true}).click();
      await page.locator('.ot-print[src$="weekly-orchard.svg"]').evaluate(img => img.decode());
      const sound = page.locator('#pack-dialog [data-sound]');
      if ((await sound.getAttribute('aria-pressed') === 'true') === muted) await sound.click();
      assert.deepEqual(await page.evaluate(() => effects.rasters), [], 'No hidden tear frames while browsing');
      const edge = reduced ? 'bottom' : 'top';
      if (drag) {
        const {x,y,width,height} = await page.locator('.ot-hit[data-edge="'+edge+'"]').boundingBox();
        await page.mouse.move(x + width - 8, y + height / 2);
        await page.mouse.down();
        await page.mouse.move(x + 8, y + height / 2, {steps:8});
        await page.mouse.up();
      } else await page.locator('.ot-choices [data-open="'+edge+'"]').click();
      await page.waitForSelector('.os-room');
      const result = await page.evaluate(() => ({...effects, edge:OddEngine.opening.edge, direction:OddEngine.opening.direction, pack:OddEngine.opening.packType,
        count:OddEngine.opening.cards.length, left:OddEngine.stock().stock['weekly-string-theory']}));
      assert.equal(result.edge,edge);
      assert.equal(result.direction,drag ? 'left' : 'right');
      assert.equal(result.pack,'weekly-orchard');
      assert.equal(result.count,7);
      assert.equal(result.left,1);
      assert.equal(result.glints > 0,!reduced);
      assert.equal(result.audio.filter(s => s === .066).length, muted ? 0 : 1);
      if (muted) assert.deepEqual(result.audio,[]);
      if (!reduced) assert.deepEqual(result.rasters,['./assets/packs/press/weekly-orchard.svg']);
      assert.deepEqual(errors,[]);
    });
  }
});
