// A release must never fall back to an illustration or an unrelated pack title.
// Inspect the actual image payload as well as the authoring register.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {loadGame} from './art-catalog.mjs';

const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const specials=['night-rejects','night-evidence','night-links','night-wreck','night-sheet','night-regret',
  'campaign-1','campaign-2','campaign-3','collector-edition'];
export function verifyPackPhotos(root,installed,ctx=loadGame()){
  const {OddMerch:merch,WikiPackPhotos:specs,WikiWrappers:wrappers}=ctx;
  const read=path=>readFileSync(new URL(path,root));
  const sources=new Set(),photos=new Set();
  for(const id of specials)assert.ok(specs[id],'Missing special cover '+id);
  for(const p of merch.editions){
    assert.equal(specs[p.id]?.[1],p.title,'Register a photograph for '+p.id);
    assert.equal(p.art,wrappers.cover(p.id),'Wrong retail cover '+p.id);
  }
  for(const p of ctx.ODD_PACKS){
    assert.equal(p.art,merch.canonical(p)?.art,'Wrong historical cover '+p.id);
  }
  for(const [id,[path,title]] of Object.entries(specs)){
    const credit=wrappers.credit(id),file=wrappers.cover(id);
    assert.ok(credit?.credit&&credit.url&&credit.license&&credit.licenseUrl,'Missing photograph attribution '+id);
    assert.match(path,/^atlas\/(prints\/)?[\w-]+\.jpg$/);
    assert.equal(file,'assets/packs/photos/'+id+'.svg');
    assert.ok(installed.has(file),'Missing offline cover '+file);
    const svg=read(file).toString('utf8');
    assert.ok(svg.includes('<title>WikiTCG · '+title.replaceAll('&','&amp;')+'</title>'),file);
    assert.equal((svg.match(/<image\b/g)||[]).length,1,file);
    const data=svg.match(/<image [^>]*xlink:href="data:image\/jpeg;base64,([A-Za-z0-9+/=]+)"/);
    assert.ok(data,'Missing photographic image '+file);
    const jpeg=Buffer.from(data[1],'base64'),original=hash(read('assets/'+path)),print=hash(jpeg);
    assert.equal(jpeg.readUInt16BE(0),0xffd8,file);
    assert.ok(svg.includes('data-source="'+original+'" data-photo="'+print+'"'),'Stale photo or crop '+file);
    assert.ok(svg.includes(credit.url)&&svg.includes(credit.licenseUrl),'Stale photograph credits '+file);
    assert.ok(!sources.has(original)&&!photos.has(print),'Repeated cover photograph '+file);
    sources.add(original);photos.add(print);
  }
  return photos.size;
}
