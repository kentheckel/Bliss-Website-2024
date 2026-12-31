// node --test tests/odd-atlas-illustrations.test.js
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const game = new URL('../games/odd-atlas/', import.meta.url);
const ctx = vm.createContext({window:{}});
function load(file) {
  vm.runInContext(readFileSync(new URL(file,game),'utf8'),ctx,{filename:file});
}
load('atlas-illustrations.js');
const {draw} = ctx.window.OddAtlasIllustrations;
const prefix = 'data:image/svg+xml,';

test('illustrations are stable across display contexts and vary by subject and ID', () => {
  const card = {id:'q1',atlas:{qid:'Q1',category:'Astronomy'}};
  const art = draw(card);
  assert.equal(art,draw({...card,id:'alternate-print',number:10,rarity:'Tier 10'}));
  assert.notEqual(art,draw({id:'q2',atlas:{category:'Astronomy'}}));
  assert.notEqual(art,draw({id:'q1',atlas:{qid:'Q1',category:'Technology'}}));
  const hostile = '"><image href="https://example.invalid"/>';
  const unknown = decodeURIComponent(draw({id:hostile,title:hostile,atlas:{category:hostile}}));
  assert.ok(unknown.startsWith(prefix+'<svg '));
  assert.ok(!unknown.includes(hostile));
});

test('gaming, music, performance, and math motifs follow the topic across sets', () => {
  // Fix the ID so differences here come from the motif alone.
  const render = (category,title='',desc='') => draw({id:'q9',title,desc,atlas:{category}});
  const arcade = render('At the Arcade'), dice = render('Around the Board');
  const record = render('One Name'), mask = render('Rogues’ Gallery'), pi = render('Mathematics');
  assert.equal(new Set([arcade,dice,record,mask,pi,render('Culture')]).size,6);
  assert.equal(render('Technology','Example (video game)'),arcade);
  assert.equal(render('Sports, games and recreation','Chess'),dice);
  assert.equal(render('Who’s Under There?'),mask);
  assert.equal(render('Alter Egos'),mask);
  assert.equal(render('Arts','Example (comics)'),mask);
  assert.equal(render('One Name','Singer (musician)'),record);
  assert.equal(render('Artists, musicians, and composers','','A jazz singer'),record);
  assert.equal(render('Arts','Example (2023 film)'),render('Film Before Sound'));
  assert.equal(render('Miscellaneous','0'),pi);
  assert.equal(render('Miscellaneous','Pi'),pi);
  assert.notEqual(render('Mathematics','Triangle'),pi);
  assert.notEqual(render('Cabinet Editions'),render('Culture'));
  ctx.window.OddWorldAtlas = {sources:new Map([['q9',[{id:'cabinet-blue-line-supply'}]]])};
  assert.equal(render('Cabinet Editions'),render('Sports figures'));
  delete ctx.window.OddWorldAtlas;
});

test('every original article has a self-contained illustration without text or remote assets', () => {
  load('data/categories.js');
  for (let i=1; i<=12; i++) load('data/articles-'+String(i).padStart(2,'0')+'.js');
  const rows = ctx.window.OddCatalogChunks.flat();
  assert.equal(rows.length,10000);
  for (const [qid,title,index] of rows) {
    const category = ctx.window.OddCatalogCategories[index];
    const url = draw({id:qid.toLowerCase(),title,atlas:{qid,category}});
    assert.ok(url.startsWith(prefix),qid);
    const svg = decodeURIComponent(url.slice(prefix.length));
    assert.match(svg,/^<svg .*<\/svg>$/,qid);
    assert.doesNotMatch(svg,/<(?:image|script|text|foreignObject)|href=|url\((?!#)|NaN|undefined|Infinity/i,qid);
  }
});
