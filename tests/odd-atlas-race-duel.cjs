// Run with node --test tests/odd-atlas-race-duel.cjs. The Archive browser suite
// covers the live article reader. Here two isolated players exchange the actual
// links without a network, browser clipboard, shared storage, or live wallet.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const game = __dirname + '/../games/odd-atlas/';
const source = fs.readFileSync(game + 'race-duel.js', 'utf8');

class Element {
  children = [];
  textContent = '';
  constructor(tag) { this.tag = tag; }
  append(...els) { this.children.push(...els); }
  replaceChildren(...els) { this.children = els; }
  setAttribute(k,v) { this[k] = v; }
  focus() { this.focused = true; }
  select() { this.selected = true; }
  scrollIntoView() {}
  flat() { return [this, ...this.children.flatMap(n => n.flat())]; }
}

function player() {
  const board = new Element('section'), storage = new Map();
  const location = {hash:'#story/duel',origin:'https://example.org',pathname:'/games/odd-atlas/'};
  const g = vm.createContext({
    TextEncoder, TextDecoder, atob, btoa, location,
    document: {createElement:tag => new Element(tag)},
    navigator: {clipboard:{writeText:async url => { g.copied = url; }}},
    localStorage: {getItem:k => storage.get(k),setItem:(k,v) => storage.set(k,v)},
    OddAccount: {storageKey:'private-player-key'},
    OddEngine: {owned:() => false},
    ODD_CARDS: ['Plywood','Moon','Café','Ice hockey'].map(article => ({id:article,article,title:article})),
  });
  g.window = g;
  vm.runInContext(source, g);
  function open(hash) {
    board.replaceChildren();
    location.hash = hash;
    g.playing = undefined;
    g.WikiDuel.open(board, (stage,pair,rival,finish) => {
      g.playing = {pair:Array.from(pair),rival,finish};
    });
  }
  const elements = (tag) => board.flat().filter(el => el.tag === tag);
  const find = label => elements('button').find(el => el.textContent === label);
  function click(label) {
    const el = find(label);
    assert.ok(el && !el.disabled, label);
    return el.onclick();
  }
  const text = () => board.flat().map(el => el.textContent).join(' ');
  return {board, g, click, open, text, find, elements};
}

test('one player sets a route, the other wins, and a reply challenges the original player', async () => {
  const a = player(), b = player();
  a.open('#story/duel');
  a.click('Start my run');
  assert.deepEqual(a.g.playing.pair,['Plywood','Moon']);
  a.g.playing.finish({trail:['Plywood','Café','Paris','Moon'],time:'1:01'});
  await a.click('Copy challenge link');
  assert.match(a.g.copied,/^https:\/\/example\.org\/games\/odd-atlas\/#story\/duel\/[A-Za-z0-9_-]+$/);
  b.open(new URL(a.g.copied).hash);
  assert.equal(b.g.playing,undefined);
  assert.match(b.text(), /3 clicks · 1:01/);
  assert.doesNotMatch(b.text(), /Paris|Caf/);
  b.click('Race my friend');
  assert.deepEqual(b.g.playing.pair,['Plywood','Moon']);
  b.g.playing.finish({trail:['Plywood','Earth','Moon'],time:'2:33'});
  assert.match(b.text(),/You win!/); // clicks take priority over time
  assert.deepEqual(b.elements('li').map(n => n.textContent),
    ['Plywood','Café','Paris','Moon','Plywood','Earth','Moon']);
  await b.click('Copy result link');
  a.open(new URL(b.g.copied).hash);
  assert.match(a.text(),/Chaser wins/);
  a.click('Rematch');
  assert.deepEqual(Array.from(a.g.playing.rival.trail),['Plywood','Earth','Moon']);
  a.g.playing.finish({trail:['Plywood','Mars','Moon'],time:'1:00'});
  assert.match(a.text(),/A tie!/);
});

test('daily receipt can be shared, pasted into a home-screen app and opened again', async () => {
  const a = player(), b = player();
  const pair = a.g.WikiDuel.daily(1);
  assert.deepEqual(Array.from(pair),['Ice hockey','Pacific Ocean']);
  a.g.WikiDuel.challenge(a.board,{time:'0:54',trail:[pair[0],'Canada',pair[1]],clicks:999});
  await a.click('Copy challenge link');
  b.open('#story/duel');
  b.elements('input').find(n => n.type === 'url').value = a.g.copied;
  b.click('Open race');
  b.open(b.g.location.hash);
  assert.match(b.text(),/2 clicks/);
  assert.doesNotMatch(b.text(),/999|Canada/);
  a.open('#story/duel');
  assert.match(a.text(),/Last race here/);
  b.open('#story/duel');
  assert.doesNotMatch(b.text(),/Last race here/);
});

test('invalid or mismatched links cannot start a race or expose a share action', () => {
  const guest = player();
  const encode = obj => Buffer.from(JSON.stringify(obj)).toString('base64url');
  for (const code of ['','bad!','w'.repeat(17000),encode([]),encode([null]),
    encode([['0:07','Moon','Moon']]),encode([['0:12','A','B','B','C']]),
    encode([['0:66','A','B']]),encode([['0:07','<img>','Moon']]),
    encode([['0:07','Moon','Earth'],['0:01','Moon','Sun']])]) {
    guest.open('#story/duel/' + code);
    assert.match(guest.text(),/Incomplete race link/);
    assert.equal(guest.elements('button').length,0);
    assert.equal(guest.g.playing,undefined);
  }
});

test('search matches accented titles, blocks same endpoints, and fallback offers a selectable URL', async () => {
  const a = player();
  a.g.navigator.clipboard = undefined;
  a.open('#story/duel');
  const [start] = a.elements('input');
  start.value = 'moon'; start.oninput();
  assert.ok(a.find('Start my run').disabled);
  start.value = 'cafe'; start.oninput();
  a.click('Café');
  a.click('Start my run');
  assert.deepEqual(a.g.playing.pair,['Café','Moon']);
  a.g.playing.finish({trail:['Café','Moon'],time:'0:33'});
  await a.click('Copy challenge link');
  const [field] = a.elements('input');
  assert.ok(field.selected && field.readOnly && !field.hidden);
  assert.match(field.value,/#story\/duel\//);
});

test('daily courses preserve the old rotation then deal 1,024 different pairs', () => {
  const {g}=player(),start=Date.UTC(2027,0,1)/86400000;
  assert.equal(g.WikiDuel.daily(start-1).join(' → '),'Penguin → Australia');
  const pairs=new Set();
  for(let pass=0;pass<32;pass++){
    const from=new Set(),to=new Set();
    for(let i=0;i<32;i++){
      const date=start+pass*32+i;
      const [a,b]=g.WikiDuel.daily(date);
      assert.notEqual(a,b);
      from.add(a);to.add(b);pairs.add(a+' → '+b);
      assert.equal(g.WikiDuel.daily(date+1024).join(' → '),a+' → '+b);
    }
    assert.equal(from.size,32);
    assert.equal(to.size,32);
  }
  assert.equal(pairs.size,1024);
});
