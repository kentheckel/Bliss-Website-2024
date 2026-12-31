import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const read = file => readFileSync(new URL('../games/odd-atlas/' + file, import.meta.url), 'utf8');
const game = vm.createContext({
  crypto, console, structuredClone, AbortSignal, TextEncoder, TextDecoder, navigator:{}, addEventListener(){},
  localStorage:{getItem:()=>null, setItem(){}}, document:{addEventListener(){}, querySelector:()=>null}
});
game.window = game;
for (const [,file] of read('index.html').matchAll(/data-game="([^"]+)"/g)) {
  vm.runInContext(read(file), game, {filename:file});
  if (file === 'binder-sales.js') break;
}
vm.runInContext(read('social.js'), game);
const {OddEngine, WikiBinderSales: sales} = game;
const finish = 'Full Art', subject = 'luna';
const trophy = {subject,finish,grade:990000,serial:'0123456789abcdef0123zmonth202704'};
const regular = {subject,finish,grade:500000,serial:'0123456789abcdef0124'};
const best = {subject,finish,grade:100000,serial:'0123456789abcdef0125'};
const prints = [trophy,regular,best];
const cards = new Map(game.ODD_CARDS.map(c=>[c.id,c]));
function fixture() {
  const state = structuredClone(OddEngine.state);
  state.collection[subject] = {
    Standard:0,Holographic:0,Illustrator:0,Archive:0,[finish]:prints.length,
    serials:{[finish]:prints.map(p=>p.serial)},
    prints:{[finish]:prints.map(p=>p.grade)}
  };
  state.story.binderFiles = {books:{},loose:prints.map(p=>p.serial)};
  state.story.excludePrintStars = false;
  return state;
}

test('a loose monthly trophy stays protected when ordinary copies of the same card can be sold', () => {
  const state = fixture(), guard = sales.locks(state);
  assert.ok(!guard.filed.has(trophy.serial));
  assert.ok(guard.locked.has(trophy.serial));
  assert.ok(guard.blocks(subject,trophy.serial,finish));
  assert.ok(!guard.blocks(subject,regular.serial,finish));
  assert.deepEqual(Array.from(sales.plan(prints,{state}).allowed), [regular,best]);
  const all = sales.listingPlan(cards,'all',state);
  assert.deepEqual(Array.from(all.allowed,p=>p.serial), [regular.serial,best.serial]);
  assert.ok(!all.redeemable.has(trophy.serial));
  const loose = game.OddExchange.eligibleCopies(state.collection[subject],finish,false,new Set(),()=>false);
  assert.deepEqual(Array.from(loose,p=>p.serial), [regular.serial,best.serial]);
  const rows = game.OddExchange.offers([cards.get(subject)],state.collection,'each',guard);
  assert.deepEqual(Array.from(rows[0].copies,p=>p.serial), [regular.serial]);
  delete state.collection[subject];
  assert.ok(sales.locks(state).blocks(subject,trophy.serial,finish),'a stale listing is protected too');
});

test('the last check before submission blocks all trophy transfers and still permits display and returns', () => {
  const raw = OddEngine.serializeSave(fixture());
  const verify = (op,input,reviewed) => sales.verify(op,input,reviewed,raw);
  for (const op of ['list','auction','batchList','bulk','fillOffer','bounty']) {
    assert.throws(()=>verify(op,{copies:[trophy]}),/Monthly/);
    verify(op,{copies:[regular]});
  }
  assert.throws(()=>verify('relist',{}, {lot:trophy}),/Monthly/);
  assert.throws(()=>verify('bounty',{listed:true,serial:trophy.serial}),/Monthly/);
  assert.throws(()=>verify('buy',{serial:trophy.serial}),/Monthly/);
  assert.throws(()=>verify('friendTrade',{verb:'send',wanted:best,give:[regular,trophy]}),/protected/);
  assert.throws(()=>verify('friendTrade',{verb:'send',wanted:trophy,give:[regular]}),/Monthly/);
  assert.throws(()=>verify('friendTrade',{verb:'accept',wanted:trophy}),/Monthly/);
  assert.throws(()=>verify('swap',{verb:'send',wanted:trophy.serial,give:[regular.serial]}),/Monthly/);
  assert.throws(()=>verify('swap',{verb:'counter',wanted:best.serial,give:[trophy.serial]}),/Monthly/);
  verify('showcase',{copies:[trophy]});
  verify('cancel',{serial:trophy.serial});
  verify('friendTrade',{verb:'withdraw'});
});

test('the Friends action rejects a trade mark before making a request', async () => {
  game.OddAccount = {signedIn:true,phase:'saved'};
  let requests = 0;
  game.fetch = async () => { requests++; return {ok:true,json:async()=>({})}; };
  await assert.rejects(game.WikiSocial.call('mark',{serial:trophy.serial,enabled:true}),/Monthly/);
  assert.equal(requests,0);
  await game.WikiSocial.call('mark',{serial:trophy.serial,enabled:false});
  await game.WikiSocial.call('mark',{serial:regular.serial,enabled:true});
  assert.equal(requests,2);
});
