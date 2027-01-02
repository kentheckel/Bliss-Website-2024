// Read-only. Run from a trusted checkout: node scripts/wikitcg-art-inventory.mjs > /tmp/art.json
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { basename, extname, relative, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { game, loadGame } from './art-catalog.mjs';

const read = path => readFileSync(new URL(path, game), 'utf8');
const sha = data => createHash('sha256').update(data).digest('hex');
const artwork = /\.(?:png|jpe?g|webp|svg|gif|avif|ico|apng|bmp|tiff?|jxl|webm|mp4|mov)$/i;
// Explicit labels in binder.js 1709–1711, routed by 494–501 and app.js 125–127
// on 0dca171. Match exact bytes so future replacements never inherit the label.
const labelled = new Set([
  '33879e9b0c804172249f73a7a2263e664fffd27bb9f9279d60165b252c37143d', // fullart/discoball
  '19bec7bf4df188ea28688c3965ad70c01f9581bc5a6d1ae008fead8261c39ded', // fullart/dodo
  '7950a9a2e430069b6ab493d02db954ea073433cf5926fe5a1aa39ce63d7868fe', // fullart/hotair
  '6362f36ec4ac2d5da5bc9df34d995cbe88058f881cbc11ee16663a45be6420a8', // fullart/opal
  '55d0aee505c403e0edd1e904455691ae86f62682733f750f86d4cb2c1f4b901c', // fullart/pulsar
  'bdba78ddcd8f3af04b50524642104006f0fa8919a2501b2f3881937ada30d4e8', // fullart/slinky
  '83855a9dffb143984e195bdd55482cc6c57df56f066a12cb7390340c867980cd', // illustrator/aurora
  '7f9c602f5a5643555915ab5c8308b2b34bcf12e3bd5f4d25afbdce6684b4dca3', // illustrator/luna
  '3362ae032652222a4ad117d23337b4251cd4a65245fce7aad7fca0c4a0480d86', // illustrator/nautilus
  'a639a5501929b239b8cc353cd63aa28ca29cf062d90062b47d11cf2e1a5a44d3', // illustrator/orrery
  '5f60f946f533e2403cad1ccf70463ee51fbfc9965d3db34266ce1b0567085ba1', // illustrator/q193
  '62c0ac6d2e4ac25d07fdfef91e8d9c734d75d7ef14faa1db79eb189fefea812b', // illustrator/q2191516
  '5300f91f64b704a21ed2f6aba03a9d84935136998927ac89f0cba612cfaa168b', // illustrator/q243
  '75b8415373495eb929af8602568fece4f3b05961a8b7361028b06846177c7d41', // illustrator/q30178
  'ef075401335dae8df9290c6a7839f85434428860294ef879b7550254b73d1e9e', // illustrator/q30535
  '3943e2010e961bcf2f8776195d7e19a25792bf3410d31f1943fa9adf7c0b9d72', // illustrator/q74363
]);

export function inspectSVG(svg, byHash) {
  const embedded = Array.from(svg.matchAll(/data:image\/([\w.+-]+);base64,([a-z0-9+/=\s]+)/gi),
    ([,type,data]) => {
      const digest = sha(Buffer.from(data, 'base64'));
      return {type, sha256:digest, copies:byHash.get(digest) || []};
    });
  const links = [...svg.matchAll(/(?:href\s*=\s*["']|url\(\s*["']?)(?!#|data:)([^"'\s)]+)/gi)].map(m=>m[1]);
  const hasImage = /<(?:[\w-]+:)?(?:image|feImage|foreignObject|script)\b|data:image\//i.test(svg);
  return {embedded,links,vector:!hasImage && !links.length};
}

function offlineFiles() {
  const scope = 'https://example.invalid/games/odd-atlas/';
  const self = {registration:{scope},addEventListener(){}};
  return new Set(vm.runInNewContext(read('sw.js')+'\n;files', {self,URL}, {timeout:2000}));
}

function section(path) {
  if (path.startsWith('assets/jackets/')) return 'Binder jackets';
  if (path.startsWith('assets/night/')) return 'The Red Link';
  if (/^(assets\/pack[-s.]|campaign-art\/wrapper-)/.test(path)) return 'Packs';
  if (/^assets\/[^/]+$/.test(path)) return 'Interface';
  if (path.startsWith('campaign-art/')) return 'Story prints';
  if (/^assets\/(cards|fullart|illustrator|portraits|atlas)\//.test(path)) return 'Cards';
  return 'Unclassified';
}

function indexByArt(packs) {
  const map = new Map();
  for (const {id,title,art} of packs) {
    if (!map.has(art)) map.set(art,[]);
    map.get(art).push({id,title});
  }
  return map;
}

// Several related issues can display the same photograph. Keep the complete
// issue list on the one file the service worker actually installs.
function indexJackets(ctx) {
  const map = new Map();
  for (const [key,path] of Object.entries(ctx.WikiBinderPhotos)) {
    const target = ctx.WikiJackets.photo(key), photograph = 'assets/'+path;
    if (!target) throw Error('Unregistered binder photograph for '+key+': '+path);
    if (!map.has(target)) map.set(target,{photograph,binders:[]});
    const jacket = map.get(target);
    if (jacket.photograph !== photograph) throw Error('Conflicting sources for '+target);
    jacket.binders.push({key,number:ctx.WikiJackets.number(key)});
  }
  return map;
}

// Named decoration sites only. Actual card displays and changing collections are
// intentionally separate. Revisit when the selectors or the catalog change.
function borrowedArt(ctx,jackets) {
  const uses = new Map();
  function add(path, label) {
    if (!uses.has(path)) uses.set(path, new Set());
    uses.get(path).add(label);
  }
  const card = (id,label) => add('assets/cards/'+id+'.webp',label);
  for (const id of ctx.OddMerch.featuredWrappers) add(ctx.OddMerch.canonical(id).art,'Shop entrance');
  for (const file of ['app.js','club.css','campaign.css','archives.css']) {
    for (const [,path] of read(file).matchAll(/(assets\/cards\/[\w-]+\.webp)/g)) add(path,file);
  }
  for (const [target,{binders}] of jackets) {
    for (const {key} of binders) {
      const label = key.startsWith('night:') ? 'Night binder' :
        key==='personal' ? 'Reading list' : key.startsWith('campaign:') ? 'Story notebook' : 'Binder cover';
      add(target,label);
    }
  }
  for (const [,block] of read('counter.js').matchAll(/const (?:art|caseArt)\s*=\s*\{([^}]+)\}/g)) {
    for (const [,id] of block.matchAll(/:\s*'([a-z]+)'/g)) card(id,'Challenge');
  }
  card('orrery','Challenge fallback');
  card('cardcatalog','Lost & Found');
  for(const [,id] of read('club.js').split('];')[0].matchAll(/',\s*'([a-z]+)',/g)) card(id,'Archive case');
  for(const [,id] of (read('archives.js').match(/const guest\s*=\s*\[([^\]]+)/)?.[1]||'').matchAll(/'([a-z]+)'/g)) card(id,'Archive story');
  return uses;
}

function photoCredits(ctx,jackets) {
  const credits = new Map();
  for (const photo of ctx.WikiArticlePhotos) {
    const {src,credit,license,url,licenseUrl}=ctx.OddWorldAtlas.localArt({id:photo.id},{photo});
    credits.set(src,{
      source:'data/article-photos.js', author:credit, license:photo.license||license+' (game default)',
      url,licenseUrl
    });
  }
  for (const row of JSON.parse(read('campaign-collection.js').match(/const companionRows\s*=\s*(\[[\s\S]*?\]);/)[1].replace(/,\s*\]$/,']'))) {
    if(row.artist && row.creditUrl) credits.set('campaign-art/'+row.image,{
      source:'campaign-collection.js',author:row.artist, license:row.lic, url:row.creditUrl
    });
  }
  for(const [id,[path]] of Object.entries(ctx.WikiPackPhotos)) {
    const record=credits.get('assets/'+path);
    if(record) credits.set(ctx.WikiWrappers.cover(id),{...record,source:'data/pack-photos.js',photograph:'assets/'+path});
  }
  for (const [target,{photograph}] of jackets) {
    const record=credits.get(photograph);
    if (!record?.author || !record.url) throw Error('Missing binder credit for '+photograph);
    credits.set(target,{...record,source:'data/binder-photos.js',photograph});
  }
  // Superseded thumbnail credits retained in docs/card-art.md.
  credits.set('assets/atlas/q355.webp',{source:'docs/card-art.md',author:'ALFAA',
    license:'Public domain',url:'https://commons.wikimedia.org/wiki/File:Facebook_icon.svg'});
  credits.set('assets/atlas/q183337.jpg',{source:'docs/card-art.md',author:'Nick.Thirteen',
    license:'CC BY-SA 4.0',url:'https://commons.wikimedia.org/wiki/File:David_Attenborough_2019.jpg'});
  return credits;
}

export function audit() {
  const ctx=loadGame(), retail=indexByArt(ctx.OddMerch.editions), catalog=indexByArt(ctx.ODD_PACKS);
  const files = readdirSync(game,{recursive:true,withFileTypes:true}).filter(f=>f.isFile())
    .map(f=>relative(fileURLToPath(game),join(f.parentPath,f.name)).replaceAll('\\','/')).sort();
  const paths = files.filter(p=>artwork.test(p));
  const cached=offlineFiles(), jackets=indexJackets(ctx);
  const uses=borrowedArt(ctx,jackets), credits=photoCredits(ctx,jackets);
  const byHash=new Map(), items=[], inline=[];
  for (const path of paths) {
    const bytes=readFileSync(new URL(path,game));
    const sha256=sha(bytes);
    if (!byHash.has(sha256)) byHash.set(sha256,[]);
    byHash.get(sha256).push(path);
    const cache=cached.has(path)?'Install':/^assets\/atlas\/prints\/q\d{1,11}[abc]?\.jpg$/.test(path)?'On demand':'Outside cache list';
    items.push({path, area:section(path), sha256, bytes:bytes.length, cache});
  }
  for (const item of items) {
    const {path,sha256}=item;
    const svg=extname(path)==='.svg'?inspectSVG(read(path),byHash):null;
    if(svg) item.svg=svg;
    const source=credits.get(path);
    if(source) item.credit=source;
    if(path==='assets/illustrator/cube.webp') item.note='binder.js credits an original isometric illustration. Production method unspecified.';
    item.status=labelled.has(sha256)?'AI credit':source?'Source recorded':svg?.vector?'Vector only':'Unknown';
    if(uses.has(path)) item.ui=[...uses.get(path)];
    if(retail.has(path)) item.editions=retail.get(path);
    if(catalog.has(path)) item.catalog=catalog.get(path);
    if(jackets.has(path)) item.binders=jackets.get(path).binders;
    if(byHash.get(sha256).length>1) item.duplicates=byHash.get(sha256).filter(p=>p!==path);
    if(item.area==='Cards') {
      const id=basename(path,extname(path));
      const card=ctx.ODD_CARDS.find(c=>c.id===id);
      if(card) item.subject=card.title||card.article;
    }
  }
  const missing = [...new Set([...cached].filter(p=>artwork.test(p)).concat(
    [...retail.keys()],[...catalog.keys()],[...uses.keys()],[...credits.keys()]
  ))].filter(p=>!paths.includes(p));
  for(const path of files.filter(p=>/\.(?:html|js|css|webmanifest)$/.test(p))) {
    const matches=[];
    read(path).split('\n').forEach((line,i)=>{
      const tokens=[...new Set(line.match(/<svg\b|<canvas\b|createElementNS\b|getContext\(|data:image\/[\w.+-]+|createElement\(['"]canvas/gi))];
      if(tokens.length) matches.push({line:i+1,tokens});
    });
    if(matches.length) inline.push({path,matches});
  }
  const subjects=ctx.OddWorldAtlas.cards.map(c=>({
    id:c.id,title:c.article,policy:c.folio?'Pinned file or text':'Live article lookup or local fallback',
    hint:c.atlas?.filename||'',alternate:ctx.OddArtSupplements?.[c.id]||''
  }));
  return {items,inline,subjects,missing,retailCount:ctx.OddMerch.editions.length,catalogCount:ctx.ODD_PACKS.length};
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const result=audit();
  console.log(JSON.stringify(result));
  if(result.missing.length) process.exitCode=1;
}
