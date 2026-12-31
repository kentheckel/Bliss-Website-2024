import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const game = vm.createContext({});
game.window = game;
for (const file of ['catalog.js','sorting-questions.js','sorting-room.js']) {
  const url = new URL('../games/odd-atlas/'+file,import.meta.url);
  vm.runInContext(readFileSync(url,'utf8'),game,{filename:file});
}

// Solve the evidence as printed. No seed, unshuffled options or answer key
// enters a solver. A full tour and a hanging order must each be unique.
function requestedPosition(prompt,order) {
  const [,position] = prompt.match(/\b(first|second|third|fourth|last)\b/);
  return position==='last' ? order.at(-1) : order[['first','second','third','fourth'].indexOf(position)];
}

function museum({prompt,clue}) {
  const [,start] = prompt.match(/Start in ([^.]+)\./);
  const exits = new Map();
  for (const line of clue.split('\n').slice(1)) {
    const [room,destinations] = line.split(' → ');
    exits.set(room,destinations.split(' or '));
  }
  assert.equal(exits.size,5);
  assert.ok(exits.has(start));
  for (const [room,adjacent] of exits) {
    assert.equal(new Set(adjacent).size,2);
    assert.ok(adjacent.every(next=>next!==room && exits.has(next)));
  }
  const tours = [];
  function walk(path) {
    if (path.length===exits.size) tours.push(path);
    for (const next of exits.get(path.at(-1))) {
      if (!path.includes(next)) walk([...path,next]);
    }
  }
  walk([start]);
  assert.equal(tours.length,1,clue);
  return requestedPosition(prompt,tours[0]);
}

function hanging({prompt,clue,choices}) {
  const prints = choices.map(c=>c.article);
  const rules = clue.split(/\.\s*/).filter(Boolean).map(line=>{
    let match = line.match(/^(.+) hangs to the left of (.+)$/);
    if (match) return {a:match[1],b:match[2],check:(x,y)=>x<y};
    match = line.match(/^(.+) and (.+) hang side by side$/);
    if (match) return {a:match[1],b:match[2],check:(x,y)=>Math.abs(x-y)===1};
    match = line.match(/^Exactly one print separates (.+) and (.+)$/);
    assert.ok(match,line);
    return {a:match[1],b:match[2],check:(x,y)=>Math.abs(x-y)===2};
  });
  for (const {a,b} of rules) assert.ok(prints.includes(a) && prints.includes(b),clue);
  const layouts = [];
  function place(row) {
    for (const {a,b,check} of rules) {
      if (row.includes(a) && row.includes(b) && !check(row.indexOf(a),row.indexOf(b))) return;
    }
    if (row.length===4) layouts.push(row);
    for (const print of prints) if (!row.includes(print)) place([...row,print]);
  }
  place([]);
  assert.equal(layouts.length,1,clue);
  return requestedPosition(prompt,layouts[0]);
}

function ledger({prompt,clue}) {
  const [,target] = prompt.match(/value (.+) at\?/);
  const quotes = clue.split('\n').slice(1).map(line=>{
    const [,a,b,sum] = line.match(/^(.+) \+ (.+) = \$(\d+)$/);
    return {a,b,sum:Number(sum)};
  });
  assert.equal(quotes.length,3);
  // Try every affordable value, derive the remaining prices and check all three bills.
  const solutions = [];
  for (let value=0;value<=Math.max(...quotes.map(q=>q.sum));value++) {
    const prices = new Map([[target,value]]);
    for (const {a,b,sum} of quotes) {
      if (a===target) prices.set(b,sum-value);
      if (b===target) prices.set(a,sum-value);
    }
    if (prices.size===3 && [...prices.values()].every(n=>n>=0) &&
        quotes.every(({a,b,sum})=>prices.get(a)+prices.get(b)===sum)) solutions.push(value);
  }
  assert.equal(solutions.length,1,clue);
  return '$'+solutions[0];
}

function doubleEntries({clue}) {
  const triples = Number(clue.match(/(\d+) binders with all three/)[1]);
  const pairs = new Map();
  const subjects = new Set();
  for (const [,total,a,b] of clue.matchAll(/(\d+) (?:binders )?with ([^,]+?) and ([^,.]+)/g)) {
    assert.ok(a!==b && Number(total)>=triples,clue);
    subjects.add(a).add(b);
    pairs.set([a,b].sort().join('/'),Number(total)-triples);
  }
  assert.equal(subjects.size,3,clue);
  assert.equal(pairs.size,3,clue);
  return String([...pairs.values()].reduce((sum,n)=>sum+n,0));
}

function witnesses({clue,choices}) {
  const [rule,...notes]=clue.split('\n');
  assert.equal(notes.length,4);
  const solutions=choices.filter(({article})=>notes.filter(note=>
    note.includes(article)===note.includes('Either')).length===(rule.includes('three')?3:1));
  assert.equal(solutions.length,1,clue);
  return solutions[0].article;
}

function post({clue}) {
  const [rule,...lines]=clue.split('\n');
  const minutes=time=>{const [h,m]=time.split(':').map(Number);return 60*h+m;};
  const [,boat,buffer]=rule.match(/at (\d\d:\d\d)\. Allow (\d+) minutes/);
  const options=lines.map(line=>{
    const [name,departure,time]=line.split(' · ');
    return {name,leaves:minutes(departure),ready:minutes(departure)+parseInt(time)+Number(buffer)};
  }).filter(option=>option.ready<=minutes(boat)).sort((a,b)=>b.leaves-a.leaves);
  assert.equal(options.length,2,clue);
  assert.notEqual(options[0].leaves,options[1].leaves);
  return options[0].name;
}

function scanner({clue,prompt}) {
  const [,stack,steps]=clue.split('\n');
  const row=stack.split(' → ');
  const [cut,reverse]=steps.match(/\d+/g).map(Number);
  for(let i=0;i<cut;i++)row.push(row.shift());
  for(let i=0;i<reverse/2;i++){
    const j=reverse-1-i;
    [row[i],row[j]]=[row[j],row[i]];
  }
  return requestedPosition(prompt,row);
}

function dates({clue}) {
  const [a,b,rule]=clue.split('\n');
  const [first,second,gap]=rule.match(/\d+ years?/g).map(x=>parseInt(x));
  const possible=[];
  for(let year=1600;year<=2100;year++){
    if(Math.abs(parseInt(a)-year)===first && Math.abs(parseInt(b)-year)===second)possible.push(year);
  }
  assert.equal(possible.length,1,clue);
  return String(possible[0]+(rule.includes('after that event')?gap:-gap));
}

const solvers = new Map([
  ['The missing loan',witnesses],
  ['The last post',post],
  ['The jammed scanner',scanner],
  ['The two faded dates',dates],
  ['The one-way museum',museum],
  ['The curator’s hanging plan',hanging],
  ['The auctioneer’s ledger',ledger],
  ['Double entries',doubleEntries],
]);

for (const scope of ['daily','monthly']) {
  test('Sorting Room · independently solve a year of generated '+scope+' tickets',()=>{
    const seen = new Set();
    const daily = scope==='daily';
    for (let i=0;i<(daily ? 365 : 12*24);i++) {
      const date = daily ? Date.UTC(2027,0,i+1) : Date.UTC(2027,Math.floor(i/24),1);
      const question = game.WikiSortingRoom.ticket(scope,date/86400000,daily ? 0 : i%24);
      const solve = solvers.get(question.title);
      if (!solve) continue;
      seen.add(question.title);
      const label = scope+' ticket '+i+' · '+question.title+' · '+question.clue;
      assert.equal(question.choices.length,4,label);
      assert.equal(new Set(question.choices.map(c=>c.article)).size,4,label);
      const expected = solve(question);
      assert.equal(question.answer.article,expected,label);
      const matching = question.choices.filter(c=>c.id===question.answer.id);
      assert.equal(matching.length,1,label);
      assert.equal(matching[0].article,expected,label);
    }
    assert.deepEqual(seen,new Set(solvers.keys()));
  });
}

test('all daily and monthly clues are distinct throughout 2027',()=>{
  const seen=new Map();
  const check=(scope,date,index=0)=>{
    const q=game.WikiSortingRoom.ticket(scope,date/86400000,index);
    const slot=[scope,new Date(date).toISOString().slice(0,10),index].join(' ');
    assert.ok(!seen.has(q.clue),slot+' repeats '+seen.get(q.clue)+' · '+q.clue);
    seen.set(q.clue,slot);
    assert.equal(new Set(q.choices.map(c=>c.article)).size,4,slot);
    assert.ok(q.reason.length>20 && q.prompt && !q.clue.includes('undefined'),slot);
    assert.ok(q.choices.includes(q.answer),slot);
  };
  for(let day=1;day<=365;day++)check('daily',Date.UTC(2027,0,day));
  for(let month=0;month<12;month++){
    for(let i=0;i<24;i++)check('monthly',Date.UTC(2027,month,1),i);
  }
  assert.equal(seen.size,653);
});
