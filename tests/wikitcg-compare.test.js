import test from 'node:test';
import {readWikipedia} from './helpers/card-wikipedia.cjs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';

const {chromium}=createRequire(import.meta.url)('playwright');
const file=name=>fileURLToPath(new URL('../games/odd-atlas/'+name,import.meta.url));

test('real catalog comparison uses exact prints, physical pockets, substitutes and friend permissions',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000);
  await p.route('**/*',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body></body>'}));
  await p.goto('https://game.example/games/odd-atlas/');
  for(const f of ['base','binder','world-atlas','campaign-collection','print-editions','inspect-card','friends','compare'])
    await p.addStyleTag({path:file(f+'.css')});
  const assets=[...readFileSync(file('index.html'),'utf8').matchAll(/data-game="([^"]+)"/g)].map(m=>m[1]);
  for(const name of [...assets.slice(0,assets.indexOf('engine.js')+1),'card-almanac.js','binder.js','inspect-card.js','friends.js','compare.js'])
    await p.addScriptTag({path:file(name)});
  assert.deepEqual(errors,[]);
  const stats=await p.evaluate(()=>{
    const state=OddEngine.state;
    const deck=OddCatalogBrowser.collectingDecks().find(d=>!d.binder&&d.cards.some(c=>WikiFiling.subjects(d,c).length>1));
    const gap=deck.cards.find(c=>WikiFiling.subjects(deck,c).length>1);
    const alternate=WikiFiling.subjects(deck,gap)[1];
    const slot={};let serial=0;
    function copy(subject,grade=1200,finish='Standard',stamp=''){
      return {subject,grade,finish,serial:'c'+String(++serial).padStart(19,'0')+stamp};
    }
    function add(c){
      const row=(state.collection[c.subject]??={serials:{},prints:{}});
      (row.serials[c.finish]??=[]).push(c.serial);
      (row.prints[c.finish]??=[]).push(c.grade);
      row[c.finish]=row.serials[c.finish].length;
      return c.serial;
    }
    for(const card of deck.cards)if(card.id!==gap.id)slot[card.id]=add(copy(card.id));
    state.story.binderFiles={books:{[deck.rewardKey]:slot},loose:[]};
    const foil=(id,grade,stamp='zwood')=>copy(id,grade,'Full Art',stamp);
    add(foil('cube',50));add(foil('cube',450));add(copy('luna'));
    const wanted=foil('cube',12),other=foil('cube',95);
    const duplicate=copy('firefly',150),marked=copy('firefly',920);
    const sub=copy(alternate,5,'Archive');
    const profile=window.friend={
      name:'Fellow collector',relation:'friend',pins:[],wishlist:['luna'],forTrade:[marked,wanted],
      collection:[duplicate,marked,wanted,other,foil('cube',3,'zstone'),foil('orrery',8),sub]
    };
    window.WikiPrivateTrades={open(p,c){window.request=c.serial;}};
    window.WikiShare={open(c){window.mine=c.serial;}};
    const before=JSON.stringify(state);
    const groups=WikiCompare.compare(profile);
    const last=groups.last.find(g=>g.deck===deck);
    const hidden=!WikiCompare.open({...profile,collection:null})&&!WikiCompare.open({...profile,relation:'none'});
    WikiCompare.open(profile);
    return {
      hidden,unchanged:before===JSON.stringify(state),missing:groups.missing.filter(g=>g.matches[0].card.id==='firefly').map(g=>g.matches.length),
      wish:groups.wanted[0].matches[0].card.id,better:groups.better.map(g=>[g.best.copy.grade,...g.matches.map(m=>m.copy.grade)]),
      full:groups.full.length,newStyles:groups.full.filter(g=>g.novel).length,
      last:last?.matches.some(m=>m.copy.serial===sub.serial)&&last.pocket.id===gap.id,
      pocket:gap.title,deck:deck.title,wanted:wanted.serial,marked:marked.serial
    };
  });
  assert.equal(stats.hidden,true);assert.equal(stats.unchanged,true);
  assert.deepEqual(stats.missing,[2]);assert.equal(stats.wish,'luna');
  assert.deepEqual(stats.better,[[50,12]]);
  assert.equal(stats.full,2);assert.equal(stats.newStyles,1);assert.equal(stats.last,true);
  const tap=name=>p.getByRole('button',{name,exact:true}).last().click();
  const tab=id=>p.locator('.wc-filter[data-id='+id+']').click();
  const fits=async()=>assert.ok(await p.locator('.wc-room .wf-content').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  await fits();
  await p.setViewportSize({width:320,height:568});
  await fits();
  await p.locator('.wc-lead').click();await fits();
  assert.equal(await p.locator('.wc-filter[aria-pressed=true]').getAttribute('data-id'),'last');
  await tab('missing');
  await p.setViewportSize({width:375,height:812});
  await tap('For trade');await tap('Offer a trade');
  assert.equal(await p.evaluate(()=>request),stats.marked);
  await tab('better');await fits();await tap('Offer a trade');
  assert.equal(await p.evaluate(()=>request),stats.wanted);
  await tap('Yours 0.000050');
  assert.ok(await p.evaluate(()=>mine===OddEngine.state.collection.cube.serials['Full Art'][0]));
  await readWikipedia(p.locator('.wc-art .ob-card'));
  await p.locator('.wc-art').click();
  assert.equal(await p.locator('.wf-inspector .wf-serial').innerText(),'#'+stats.wanted);
  await tap('Close');
  await tab('last');await fits();
  const results=await p.locator('.wc-grid').innerText();
  assert.ok(results.includes(stats.deck));assert.ok(results.includes(stats.pocket));
  await tab('wanted');await tap('Wishlist only');await fits();
  assert.equal(await p.locator('.wc-title').first().innerText(),'Luna Moth');
  await tab('full');await tap('New styles only');await fits();
  assert.equal(await p.locator('.wc-row').count(),1);
  await p.setViewportSize({width:820,height:1180});
  await p.getByRole('searchbox').fill('zzz no matches');
  assert.equal(await p.locator('.wc-row').count(),0);await fits();
  await tap('Clear filters');
  assert.equal(await p.locator('.wc-row').count(),2);
  await fits();assert.deepEqual(errors,[]);
});
