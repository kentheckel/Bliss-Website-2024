import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';

const game=new URL('../games/odd-atlas/',import.meta.url);

// A new call site needs a real interaction check, even if it reuses the same
// card renderer. The figures count calls, not the number of cards in a view.
// Keep this inventory independent of selectors so a missing link can't hide it.
const views={
  // Packs, ordinary binders, copy selection, readers and 3D controls
  'app.js':3, 'binder.js':4, 'campaign-collection.js':1, 'celebration.js':1,
  'filing-dialog.js':3, 'inspect-card.js':1, 'notebooks.js':1, 'pack-room.js':1,
  'pack-stack.js':1, 'print-viewer.js':1, 'registry-viewer.js':2,
  // Finder, galleries, profiles, trades, sale drafts and purchases
  'bulk-list.js':1, 'catalog-browser.js':4, 'club.js':6, 'collector-market.js':7,
  'compare.js':1, 'counter.js':2, 'decks.js':2, 'friend-trades.js':2, 'friends.js':3,
  'hunts.js':1, 'monthly.js':2, 'museum.js':2, 'press.js':2, 'share-print.js':4,
  // The Night Clerk passes the card renderer to each room as ctx.card.
  'night.js':3, 'night-books.js':4, 'night-bounties.js':1, 'night-club.js':1,
  'night-fourth.js':1, 'night-packs.js':2, 'night-twelve.js':1
};

test('New card views require a Wikipedia interaction test',()=>{
  const actual={};
  const call=/\b(?:cardFace|ctx\.card|WikiInspectCard\.(?:create|open|showcase|stage|trigger))\s*\(/g;
  for(const name of readdirSync(game,{recursive:true})){
    if(!name.endsWith('.js'))continue;
    const source=readFileSync(new URL(name,game),'utf8').replace(/\bfunction\s+cardFace\s*\(/g,'');
    const count=source.match(call)?.length;
    if(count)actual[name]=count;
  }
  assert.deepEqual(actual,views,
    'Card rendering changed. Cover the new view with readWikipedia() or verify an existing test exercises it, then update the inventory.');
});
