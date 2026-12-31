import { readFileSync } from 'node:fs';
import vm from 'node:vm';

export const game = new URL('../games/odd-atlas/', import.meta.url);
export function loadGame() {
  const ctx = vm.createContext({addEventListener() {}});
  ctx.window = ctx;
  const read = file => readFileSync(new URL(file, game),'utf8');
  for (const [, file] of read('index.html').matchAll(/data-game="([^"]+)"/g)) {
    vm.runInContext(read(file), ctx, {filename:file});
    if (file === 'annual-readership.js') break;
  }
  return ctx;
}
export function catalog(ctx) {
  return Array.from(ctx.OddWorldAtlas.cards, (c,i) => ({
    core:i<10000,
    id:c.id, qid:c.atlas.qid, title:c.article, tier:c.atlas.tier, category:c.atlas.category,
    hint:c.atlas.filename, local:c.source==='catalog' ? null : c.image
  })).sort((a,b)=>b.tier-a.tier);
}

export const norm = s=>s?.replaceAll('_',' ').trim();
export function baseline(card,db,acceptsArt) {
  if(card.local || ['q202833','q171344','q130777'].includes(card.id))return {status:'local'};
  const wiki=db.wiki.get(norm(card.title));
  if(!wiki)throw Error('Missing checkpoint for '+card.id);
  for(const name of [card.hint,wiki.filename]){
    if(!name)continue;
    const file=db.commons.get(norm(name));
    if(!file)throw Error('Missing Commons checkpoint for '+name);
    if(acceptsArt(file))return {status:'commons',file};
  }
  return {status:card.hint||wiki.filename?'rejected':'no-file'};
}

export function checkpoints(folder) {
  return Object.fromEntries(['wiki','commons','options'].map(t=>[t,new Map(
    readFileSync(folder+'/'+t+'.jsonl','utf8').trim().split('\n').filter(Boolean).map(s=>JSON.parse(s))
  )]));
}
