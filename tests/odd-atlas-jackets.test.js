import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readdirSync,readFileSync} from 'node:fs';
import vm from 'node:vm';
import {loadAtlas,read} from '../scripts/atlas-fixture.mjs';

const game=new URL('../games/odd-atlas/',import.meta.url);
const ctx=loadAtlas();
const {WikiJackets:jackets,WikiBinderPhotos:plates}=ctx;
const photos=new Map(ctx.WikiArticlePhotos.map(p=>[p.path||'atlas/'+p.asset,p]));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const night=['estate','twins','redacted','errors','black'];

test('every catalog, edition, campaign, personal and night binder has a numbered jacket',()=>{
  const catalog=ctx.OddCatalogBrowser.collectingDecks();
  const campaigns=ctx.OACampaignCollection.rewardDecks;
  assert.equal(campaigns.length,6);
  assert.deepEqual(catalog.filter(d=>d.edition).map(d=>d.rewardKey),
    ctx.WikiSpecialPrints.binders().map(d=>d.rewardKey));
  const keys=[...catalog,...campaigns].map(d=>d.rewardKey);
  keys.push('personal',...night.flatMap(id=>['night:'+id,'night:'+id+':paid']));
  assert.deepEqual(Object.keys(plates).sort(),keys.sort());
  for(const [i,key] of Object.keys(plates).entries()){
    assert.equal(jackets.number(key),String(i+1).padStart(3,'0'),key);
    assert.match(jackets.photo(key),/^assets\/jackets\/[\w-]+\.svg$/,key);
  }
  for(const id of night)assert.notEqual(jackets.photo('night:'+id),jackets.photo('night:'+id+':paid'),id);
  assert.equal(jackets.photo('unknown'),null);
});

test('the offline worker and jacket folder contain exactly the thumbnails in use',()=>{
  const files=vm.runInNewContext(read('sw.js')+'\nfiles',{
    URL,self:{registration:{scope:'https://example.test/game/'},addEventListener(){}}
  });
  for(const file of ['data/article-photos.js','data/binder-photos.js','binder-jackets.js'])
    assert.ok(files.includes(file),file);
  const expected=[...new Set(Object.keys(plates).map(jackets.photo))].sort();
  assert.deepEqual([...files].filter(path=>path.startsWith('assets/jackets/')).sort(),expected);
  assert.deepEqual(readdirSync(new URL('assets/jackets/',game)).map(name=>'assets/jackets/'+name).sort(),expected);
});

test('each jacket contains just one JPEG with current source, thumbnail and attribution records',()=>{
  ctx.document={createElement(tag){return {tag,children:[],append(...nodes){this.children.push(...nodes);}};}};
  const checked=new Map();
  for(const [key,path] of Object.entries(plates)){
    const photo=photos.get(path),file=jackets.photo(key);
    assert.ok(photo?.file&&photo.credit?.trim(),key);
    const art=ctx.OddWorldAtlas.localArt({id:photo.id},{photo});
    assert.equal(art.src,'assets/'+path,key);
    assert.match(art.url,/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/,key);
    assert.match(art.licenseUrl,/^https:\/\/creativecommons\.org\/(licenses|publicdomain)\//,key);
    const {children}=jackets.credit(key);
    const links=children.filter(node=>node.tag==='a');
    assert.deepEqual(links.map(a=>a.href),[art.url,art.licenseUrl],key);
    assert.equal(links[1].textContent,art.license,key);
    assert.ok(children.some(text=>typeof text==='string'&&text.includes(photo.credit)),key);

    // Several binders can share a photograph, but never a thumbnail for two different originals.
    if(checked.has(file)){
      assert.equal(checked.get(file),path,file);
      continue;
    }
    checked.set(file,path);
    const svg=read(file);
    const match=svg.match(/^<svg [^>]+>\s*<desc>([^<]+)<\/desc>\s*<image width="\d+" height="\d+" href="data:image\/jpeg;base64,([A-Za-z0-9+/=]+)"\/>\s*<\/svg>\s*$/);
    assert.ok(match,'Expected one embedded JPEG in '+file);
    const jpeg=Buffer.from(match[2],'base64');
    assert.equal(jpeg.readUInt16BE(0),0xffd8,file);
    assert.equal(jpeg.readUInt16BE(jpeg.length-2),0xffd9,file);
    const source=readFileSync(new URL(art.src,game));
    const metadata=[photo.file,photo.credit,art.license,art.url,path,hash(source),hash(jpeg)].join(' · ');
    assert.equal(match[1],metadata.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),file);
  }
});
