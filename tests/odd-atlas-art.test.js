import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import vm from 'node:vm';
import {catalog,loadGame,game} from '../scripts/art-catalog.mjs';

const ctx=loadGame(), atlas=ctx.OddWorldAtlas;
const all=catalog(ctx);
test('every article has a real offline image or readable text, preserving founder prints and tiers',async()=>{
  assert.equal(all.filter(c=>c.core).length,10000);
  assert.equal(all.length,11333+ctx.WikiOpenStacks.cards.length);
  assert.equal(all.filter(c=>!atlas.byId.get(c.id).folio && c.tier===10).length,108);
  assert.equal(atlas.byId.size,all.length);
  ctx.navigator={onLine:false};
  try{
    for(const card of atlas.cards){
      const asset=card.source==='catalog' ? await atlas.art(card) : {src:card.image};
      if(asset){
        assert.ok(!asset.src.startsWith('data:'));
        assert.ok(existsSync(new URL(asset.src,game)),card.id);
      }else assert.ok(card.desc?.trim(),card.id);
      assert.equal(atlas.byId.get(card.id),card);
    }
    assert.equal(atlas.artCache.size,0);
  }finally{delete ctx.navigator;}
});

test('bundled art, scripts and credits are present in the offline edition',()=>{
  const files=vm.runInNewContext(readFileSync(new URL('sw.js',game),'utf8')+'\nfiles',{
    URL,self:{registration:{scope:'https://example.test/game/'},addEventListener(){}}
  });
  for(const name of ['article-prints.css','data/article-photos.js','data/article-leads.js','data/art-supplements.js'])assert.ok(files.includes(name));
  for(const card of atlas.cards){
    const asset=atlas.localArt(card);
    if(!asset) continue;
    assert.ok(files.includes(asset.src),asset.src);
    assert.ok(asset.credit&&asset.license);
    if(asset.url)assert.match(asset.url,/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
  }
  assert.ok(!files.includes('atlas-illustrations.js'));
  assert.ok(!ctx.OddAtlasIllustrations);
  // The first twelve gallery prints ship with the game. The larger library
  // can be cached as each photograph is opened, without bloating installation.
  const originalViews=['q5604-home','q5604-gale','q405-view','q111-view','q193-view','q2-view',
    'q118841-view','q351-view','q33609-view','q33741-view','q26685-view','q7343-view'];
  for(const name of originalViews){
    const asset=name+'.jpg';
    assert.ok(files.includes('assets/atlas/'+asset),asset);
    assert.ok(ctx.WikiArticlePhotos.some(p=>p.key&&p.asset===asset),asset);
  }
  assert.equal(atlas.localArt(atlas.byId.get('q355')).src,'assets/atlas/q355-article.png');
  assert.equal(atlas.localArt(atlas.byId.get('q183337')).license,'CC BY-SA 3.0');
  for(const [id,file] of Object.entries(ctx.OddArtSupplements)){
    assert.equal(atlas.byId.get(id)?.source,'catalog',id);
    assert.equal(atlas.localArt(atlas.byId.get(id)),null,id);
    assert.match(file,/^[^|\n]+\.(?:png|jpe?g|webp|svg)$/i,id);
  }
});

test('the offline worker can retrieve each visited photo without preloading the expanded gallery',async()=>{
  const scope='https://example.test/game/',handlers={};
  const worker={
    URL,self:{registration:{scope},addEventListener(type,fn){handlers[type]=fn;}},
    fetch:async()=>{throw Error('offline');},
    caches:{open:async()=>({match:async key=>({url:key})})}
  };
  const installed=vm.runInNewContext(readFileSync(new URL('sw.js',game),'utf8')+'\nnew Set(urls)',worker);
  function request(url){
    let result;
    handlers.fetch({request:new Request(url),respondWith:response=>{result=response;}});
    return result;
  }
  const root=scope+'assets/atlas/prints/';
  for(const photo of ctx.WikiArticlePhotos.filter(p=>p.asset?.startsWith('prints/'))){
    const url=scope+'assets/atlas/'+photo.asset;
    assert.ok(!installed.has(url),photo.asset);
    assert.equal((await request(url))?.url,url,photo.asset);
  }
  for(const file of ['q123.jpg?preview=1','q123.js','private.jpg','other/q123.jpg']){
    assert.equal(request(root+file),undefined,file);
  }
});

test('each photo resolves to a distinct local image with Commons attribution and license terms',()=>{
  const assets=new Set(), titles=new Set(), contents=new Set();
  for(const photo of ctx.WikiArticlePhotos){
    const card=atlas.byId.get(photo.id);
    assert.ok(card,photo.id);
    const edition=photo.key?ctx.WikiSpecialPrints.byKey(photo.key):null;
    const art=atlas.localArt(card,edition);
    assert.ok(art,photo.key||photo.id);
    assert.equal(art.src,'assets/'+(photo.path||'atlas/'+photo.asset));
    const path=new URL(art.src,game);
    assert.ok(path.href.startsWith(new URL('assets/',game).href),art.src);
    const bytes=readFileSync(path);
    assert.ok(bytes.length>0,art.src);
    const digest=createHash('sha256').update(bytes).digest('hex');
    const title=photo.file.replaceAll(' ','_');
    assert.ok(title&&!titles.has(title),title);
    assert.ok(!assets.has(art.src)&&!contents.has(digest),art.src);
    assets.add(art.src);titles.add(title);contents.add(digest);
    assert.ok(art.credit.trim(),title);
    assert.equal(art.credit,photo.credit);
    assert.equal(decodeURIComponent(art.url),'https://commons.wikimedia.org/wiki/File:'+title);
    if(photo.key==='wrighthome'){
      assert.equal(art.license,'Attribution');
      assert.equal(art.licenseUrl,art.url+'#Licensing');
    }else{
      assert.ok(atlas.acceptsArt({src:'https://upload.wikimedia.org/wikipedia/commons/'+title,license:art.license}),title);
      const terms=new URL(art.licenseUrl);
      assert.equal(terms.origin,'https://creativecommons.org');
      if(/^CC[ -]BY/i.test(art.license)){
        const license=art.license.toLowerCase().replace(/^cc[ -]/,'').replace('by sa','by-sa');
        assert.equal(terms.pathname.replace(/\/$/,''),'/licenses/'+license.split(' ').join('/'),title);
      }else assert.match(terms.pathname,/^\/publicdomain\/(mark|zero)\/1\.0\/?$/);
    }
    if(!photo.key)continue;
    assert.equal(art.caption,photo.caption);
    assert.notEqual(art.src,atlas.localArt(card)?.src,photo.key);
    const other=atlas.byId.get(photo.id==='q5604'?'q355':'q5604');
    assert.deepEqual(atlas.localArt(other,edition),atlas.localArt(other),photo.key);
  }
});

test('moved article cards retain their catalog names while linking to the correct subjects',()=>{
  for(const [id,target] of [['q290','Biological sex'],['q146481','Domain (taxonomy)'],['q152727','Frederick William, the Great Elector']]){
    const card=atlas.byId.get(id);
    assert.equal(card.atlas.sourceArticle,target);
    assert.notEqual(card.article,target);
    assert.equal(decodeURIComponent(new URL(card.url).pathname),'/wiki/'+target.replaceAll(' ','_'));
    assert.doesNotMatch(card.atlas.intro,/may refer to|most commonly refers to/i);
    assert.ok(card.atlas.intro.length>80);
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

test('article images take priority, off-page suggestions never appear, failed requests can retry',async()=>{
  const g=loadGame(),a=g.OddWorldAtlas,card=a.byId.get('q612');
  Object.assign(g,{AbortController,URL,URLSearchParams,setTimeout,clearTimeout});
  g.document={createElement(){return {set innerHTML(v){this.content={textContent:v}}}}};
  let calls=0;
  g.fetch=async()=>{calls++;throw Error('temporary outage')};
  const [one,two]=await Promise.all([a.art(card),a.art(card)]);
  assert.equal(one,null);assert.equal(two,null);
  assert.equal(calls,1);
  assert.equal(a.artCache.has(card.id),false);
  const response=page=>({ok:true,json:async()=>({query:{pages:[page]}})});
  const urls=[];
  g.fetch=async url=>{
    urls.push(url);
    if(url.hostname==='en.wikipedia.org')return response({pageimage:'On_page.jpg'});
    return response({title:'File:Skyline.jpg',imageinfo:[{
      thumburl:'https://upload.wikimedia.org/wikipedia/commons/thumb/Skyline.jpg',
      extmetadata:{LicenseShortName:{value:'CC BY-SA 3.0'},Artist:{value:'Test artist'}}
    }]});
  };
  const asset=await a.art(card);
  assert.equal(urls.length,2);
  assert.equal(urls[0].searchParams.get('titles'),card.article);
  assert.equal(urls[1].searchParams.get('titles'),'File:On page.jpg');
  assert.equal(asset.credit,'Test artist');
  assert.equal(asset.license,'CC BY-SA 3.0');
  assert.equal((await a.art(card)).src,asset.src);
  assert.equal(urls.length,2);
  g.fetch=async()=>{calls++;return response({})};
  const missing=a.byId.get('q842');
  assert.ok(g.OddArtSupplements[missing.id]);
  assert.equal(await a.art(missing),null);
  assert.equal(await a.art(missing),null);
  assert.equal(calls,2);
  assert.equal(a.artCache.get(missing.id),null);
});

test('Open Stacks requires an author and terms on BY photographs and keeps its verified file choice',async()=>{
  const g=loadGame(),a=g.OddWorldAtlas;
  Object.assign(g,{AbortController,URL,URLSearchParams,setTimeout,clearTimeout});
  g.document={createElement(){return {set innerHTML(v){this.content={textContent:v}}}}};
  const terms='https://creativecommons.org/licenses/by-sa/4.0/';
  const cards=g.WikiOpenStacks.cards.filter(c=>c.atlas.filename);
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
    assert.equal(Boolean(result),expected);
    if(expected)assert.equal(result.credit,artist);
  }
});

test('text-only Open Stacks subjects never attempt a remote lookup',async()=>{
  const g=loadGame(),a=g.OddWorldAtlas;
  let calls=0;
  g.fetch=async()=>{calls++;throw Error('Unexpected image request')};
  const local=g.WikiOpenStacks.cards.filter(c=>!c.atlas.filename);
  assert.ok(local.some(c=>c.id==='en18841931'));
  assert.ok(local.some(c=>c.id==='en19629283'));
  for(const c of local){
    const result=await a.art(c);
    assert.equal(result,null);
    assert.ok(c.desc.trim());
  }
  assert.equal(calls,0);
});
