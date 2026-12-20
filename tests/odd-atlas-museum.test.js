import test from 'node:test';
import assert from 'node:assert/strict';
import {publicMuseum} from '../supabase/functions/wikitcg-live-exchange/museum.js';

test('A museum starts private. Only exact held prints and awarded books can go public',()=>{
  const item={id:'luna',serial:'0123456789abcdef0123',finish:'Standard',grade:1};
  const museum={rooms:[{name:'My room',frame:'onyx',slots:[item,{book:'unearned'},{book:'won'}]}]};
  const save={story:{museum},wallet:{deckHonors:{won:{}}},collection:{luna:{serials:{Standard:[item.serial]},prints:{Standard:[910000]}}}};
  assert.equal(publicMuseum(save),null);
  museum.published=true;
  const room=publicMuseum(save).rooms[0];
  assert.equal(room.slots[0].grade,910000);
  assert.equal(room.slots[1],null);
  assert.equal(room.slots[2].book,'won');
  assert.equal(room.frame,'oak');
  save.collection={};
  assert.equal(publicMuseum(save).rooms[0].slots[0],null);
  museum.published=false;
  assert.equal(publicMuseum(save),null);
});
