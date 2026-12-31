import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import vm from 'node:vm';
import {catalog,loadGame,game} from '../scripts/art-catalog.mjs';

const ctx=loadGame(), atlas=ctx.OddWorldAtlas;
const all=catalog(ctx);
test('the full catalog has an offline picture, preserving founder prints and all tiers',async()=>{
  assert.equal(all.filter(c=>c.core).length,10000);
  assert.equal(all.length,11333+ctx.WikiOpenStacks.cards.length);
  assert.equal(all.filter(c=>!atlas.byId.get(c.id).folio && c.tier===10).length,108);
  assert.equal(atlas.byId.size,all.length);
  ctx.navigator={onLine:false};
  try{
    for(const card of atlas.cards){
      const asset=card.source==='catalog' ? await atlas.art(card) : {src:card.image};
      if(asset.fallback)assert.match(asset.src,/^data:image\/svg\+xml,/,card.id);
      else assert.ok(existsSync(new URL(asset.src,game)),card.id);
      assert.equal(atlas.byId.get(card.id),card);
    }
    assert.equal(atlas.artCache.size,0);
  }finally{delete ctx.navigator;}
});

test('bundled art, scripts and credits are present in the offline edition',()=>{
  const files=vm.runInNewContext(readFileSync(new URL('sw.js',game),'utf8')+'\nfiles',{
    URL,self:{registration:{scope:'https://example.test/game/'},addEventListener(){}}
  });
  for(const name of ['atlas-illustrations.js','data/art-supplements.js'])assert.ok(files.includes(name));
  for(const card of atlas.cards){
    const asset=atlas.localArt(card);
    if(!asset) continue;
    assert.ok(files.includes(asset.src),asset.src);
    assert.ok(asset.credit&&asset.license);
    if(asset.url)assert.match(asset.url,/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
  }
  assert.equal(atlas.localArt(atlas.byId.get('q355')).src,'assets/atlas/q355.webp');
  assert.equal(atlas.localArt(atlas.byId.get('q183337')).license,'CC BY-SA 4.0');
  for(const [id,file] of Object.entries(ctx.OddArtSupplements)){
    assert.equal(atlas.byId.get(id)?.source,'catalog',id);
    assert.equal(atlas.localArt(atlas.byId.get(id)),null,id);
    assert.match(file,/^[^|\n]+\.(?:png|jpe?g|webp|svg)$/i,id);
  }
});

test('unknown, unavailable and non-Commons media cannot weaken the existing license filter',()=>{
  const src='https://thumb.wikimedia.org/wikipedia/commons/thumb/file.png';
  assert.ok(atlas.acceptsArt({src,license:'CC BY-SA 4.0'}));
  for(const license of [undefined,'','Fair use','CC BY-NC 4.0','CC BY-ND 4.0','GFDL'])
    assert.equal(atlas.acceptsArt({src,license}),false);
  for(const url of [undefined,'https://example.com/file.jpg','https://upload.wikimedia.org/wikipedia/en/logo.png'])
    assert.equal(atlas.acceptsArt({src:url,license:'Public domain'}),false);
});

test('failed lookups are retried, definite misses are cached, approved alternate filenames take priority',async()=>{
  const g=loadGame(),a=g.OddWorldAtlas,card=a.byId.get('q612');
  Object.assign(g,{AbortController,URL,URLSearchParams,setTimeout,clearTimeout});
  g.document={createElement(){return {set innerHTML(v){this.content={textContent:v}}}}};
  let calls=0;
  g.fetch=async()=>{calls++;throw Error('temporary outage')};
  const [one,two]=await Promise.all([a.art(card),a.art(card)]);
  assert.ok(one.fallback&&two.fallback);
  assert.equal(calls,1);
  assert.equal(a.artCache.has(card.id),false);
  const response=page=>({ok:true,json:async()=>({query:{pages:[page]}})});
  const urls=[];
  g.fetch=async url=>{
    urls.push(url);
    return response({title:'File:Skyline.jpg',imageinfo:[{
      thumburl:'https://upload.wikimedia.org/wikipedia/commons/thumb/Skyline.jpg',
      extmetadata:{LicenseShortName:{value:'CC BY-SA 3.0'},Artist:{value:'Test artist'}}
    }]});
  };
  const asset=await a.art(card);
  assert.equal(urls.length,1);
  assert.equal(urls[0].searchParams.get('titles'),'File:'+g.OddArtSupplements[card.id]);
  assert.equal(asset.credit,'Test artist');
  assert.equal(asset.license,'CC BY-SA 3.0');
  assert.equal((await a.art(card)).src,asset.src);
  assert.equal(urls.length,1);
  g.fetch=async()=>{calls++;return response({})};
  const missing=a.byId.get('q167');
  assert.ok((await a.art(missing)).fallback);
  assert.ok((await a.art(missing)).fallback);
  assert.equal(calls,2);
  assert.equal(a.artCache.get(missing.id),null);
});

test('Open Stacks requires an author and terms on BY photographs and keeps its verified file choice',async()=>{
  const g=loadGame(),a=g.OddWorldAtlas;
  Object.assign(g,{AbortController,URL,URLSearchParams,setTimeout,clearTimeout});
  g.document={createElement(){return {set innerHTML(v){this.content={textContent:v}}}}};
  const terms='https://creativecommons.org/licenses/by-sa/4.0/';
  const cards=g.WikiOpenStacks.cards;
  for(const [i,[artist,url,expected]] of [
    ['',terms,false],['Unknown author',terms,false],['Test artist','',false],['Test artist',terms,true],
    ['No machine-readable author provided. User assumed (based on copyright claims).',terms,false]
  ].entries()){
    let calls=0;
    g.fetch=async urlObject=>{
      calls++;
      assert.equal(urlObject.hostname,'commons.wikimedia.org');
      assert.equal(urlObject.searchParams.get('titles'),'File:'+cards[i].atlas.filename);
      return {ok:true,json:async()=>({query:{pages:[{title:'File:Subject.jpg',imageinfo:[{
        thumburl:'https://upload.wikimedia.org/wikipedia/commons/thumb/Subject.jpg',
        extmetadata:{LicenseShortName:{value:'CC BY-SA 4.0'},Artist:{value:artist},Credit:{value:'Own work'},LicenseUrl:{value:url}}
      }]}]}})};
    };
    const result=await a.art(cards[i]);
    assert.equal(calls,1);
    assert.equal(!result.fallback,expected);
    if(expected)assert.equal(result.credit,artist);
  }
});

test('illustration-only Open Stacks subjects never attempt a remote lookup',async()=>{
  const g=loadGame(),a=g.OddWorldAtlas;
  let calls=0;
  g.fetch=async()=>{calls++;throw Error('Unexpected image request')};
  const local=g.WikiOpenStacks.cards.filter(c=>!c.atlas.filename);
  assert.ok(local.some(c=>c.id==='en18841931'));
  assert.ok(local.some(c=>c.id==='en19629283'));
  for(const c of local){
    const result=await a.art(c);
    assert.ok(result.fallback);
    assert.match(result.src,/^data:image\/svg\+xml,/);
  }
  assert.equal(calls,0);
});
