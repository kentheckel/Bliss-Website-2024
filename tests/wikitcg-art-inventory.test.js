import { game } from '../scripts/art-catalog.mjs';
import { verifyPackPhotos } from '../scripts/verify-pack-photos.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { audit, inspectSVG } from '../scripts/wikitcg-art-inventory.mjs';
import { createHash } from 'node:crypto';

test('distinguish vector fragments, linked art and embedded bitmap duplicates', () => {
  const bytes=Buffer.from('test');
  const digest=createHash('sha256').update(bytes).digest('hex');
  const files=new Map([[digest,['original.webp']]]);
  assert.equal(inspectSVG('<svg><use href="#badge" fill="url(#ink)"/></svg>',files).vector,true);
  assert.equal(inspectSVG('<svg><image href="external.png"/></svg>',files).vector,false);
  const embedded=inspectSVG('<svg><image xlink:href="data:image/webp;base64,dGVzdA=="/></svg>',files);
  assert.equal(embedded.vector,false);
  assert.deepEqual(embedded.embedded,[{type:'webp',sha256:digest,copies:['original.webp']}]);
  assert.equal(inspectSVG('<svg><image href="data:image/png;base64,dGVzdDI="/></svg>',files).embedded[0].copies.length,0);
});

test('actual pack mappings and offline image references resolve without any player data', () => {
  const {items,missing,retailCount,catalogCount,inline,subjects}=audit();
  assert.deepEqual(missing,[]);
  assert.ok(items.length && retailCount && catalogCount && inline.length && subjects.length);
  assert.equal(new Set(items.map(i=>i.path)).size,items.length);
  const featured=items.filter(i=>i.ui?.includes('Shop entrance'));
  assert.deepEqual(featured.flatMap(i=>i.editions.map(e=>e.id)).sort(),['merch-deep-sea-encounters','merch-flight-hardware','midnight']);
  const covers=items.filter(i=>i.path.startsWith('assets/packs/photos/'));
  assert.equal(covers.length,retailCount+10);
  assert.equal(verifyPackPhotos(game,new Set(items.filter(i=>i.cache==='Install').map(i=>i.path))),covers.length);
  for(const item of covers){
    assert.ok(item.credit.photograph && item.status==='Source recorded');
    assert.deepEqual(item.svg.embedded.map(img=>img.type),['jpeg']);
    assert.deepEqual(item.svg.links,[]);
  }
  assert.ok(items.filter(i=>i.editions).every(i=>covers.includes(i)));
  for(const [key,expected] of [['editions',retailCount],['catalog',catalogCount]]) {
    const linked=items.flatMap(i=>i[key]||[]);
    assert.equal(linked.length,expected);
    assert.equal(new Set(linked.map(p=>p.id)).size,expected);
  }
  for(const item of items){
    assert.match(item.sha256,/^[a-f0-9]{64}$/);
    if(item.status==='Source recorded') assert.ok(item.credit.author && item.credit.url && item.credit.license);
    if(item.status==='Vector only') assert.ok(item.svg.vector && !item.svg.embedded.length);
    if(item.status==='AI credit') assert.notEqual(item.path,'assets/illustrator/cube.webp');
  }
});
