import fs from 'node:fs';
import vm from 'node:vm';

// Rebuild the exchange catalog from the same pack definitions and prices as the game.
const root = new URL('../games/odd-atlas/', import.meta.url);
const world = {addEventListener() {}, URL, Intl, console};
world.window = world;
const context = vm.createContext(world);
const page = fs.readFileSync(new URL('index.html', root), 'utf8');
for (const [,name] of page.matchAll(/data-game="([^"]+)"/g)) {
  vm.runInContext(fs.readFileSync(new URL(name, root), 'utf8'), context, {filename:name});
  if (name === 'exchange.js') break;
}
const retail = new Set(world.OddMerch.editions.map(pack => pack.id));
const catalog = Object.fromEntries(world.ODD_PACKS.map(pack => [pack.id, {
  seconds:pack.seconds || 60, unit:world.OddExchange.buyPrice(pack),
  retail:retail.has(pack.id), mountFirst:!pack.atlas
}]));
const target = new URL('../supabase/functions/wikitcg-live-exchange/pack-catalog.json', import.meta.url);
fs.writeFileSync(target, '{\n' + Object.entries(catalog).map(([id,row]) =>
  '  ' + JSON.stringify(id) + ': ' + JSON.stringify(row)).join(',\n') + '\n}\n');
