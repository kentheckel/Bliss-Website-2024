// Offline authoring tool. Requires sharp 0.35.6 on the artist's workstation.
// node scripts/photo-wrappers.mjs [edition-id ...] writes standalone wrappers for <img> and canvas.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
import {createHash} from 'node:crypto';
import {game} from './art-catalog.mjs';
const sharp=createRequire(import.meta.url)('sharp');
const window={};
for(const name of ['article-photos','pack-photos'])runInNewContext(readFileSync(new URL('data/'+name+'.js',game),'utf8'),{window});
const photos=new Map(window.WikiArticlePhotos.map(p=>[p.path||'atlas/'+p.asset,p]));
const dir=new URL('assets/packs/photos/',game);
mkdirSync(dir,{recursive:true});
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const digest=data=>createHash('sha256').update(data).digest('hex');
const palette=['#eae7da','#ea623f','#bcd4e6','#e8bd4d','#a3c6ad','#eab5a8','#e6e6de','#b4bfda'];
const colors={'midnight':'#f26043','merch-flight-hardware':'#f3eadd','merch-deep-sea-encounters':'#a6d9f4','collector-edition':'#e6bf60'};
const linesFor=title=>{
  const width=s=>[...s].reduce((sum,ch)=>sum+(/[ .,ilI'’]/.test(ch)?.29:/[ftrj]/.test(ch)?.4:/[mWM&@]/.test(ch)?.93:/[A-Z]/.test(ch)?.73:.59),0);
  const options=[[title]];
  for(let i=1;i<title.length;i++)if(title[i]===' '){
    options.push([title.slice(0,i),title.slice(i+1)]);
    for(let j=i+1;j<title.length;j++)if(title[j]===' ')options.push([title.slice(0,i),title.slice(i+1,j),title.slice(j+1)]);
  }
  const best=options.map(lines=>{
    const lengths=lines.map(width),long=Math.max(...lengths),short=Math.min(...lengths);
    const size=Math.floor(Math.min([0,83,74,51][lines.length],423/long));
    return {size,lines,weight:size-(long-short)*1.2-(lines.some(s=>s.endsWith(' &'))?3:0)};
  }).sort((a,b)=>b.weight-a.weight)[0];
  return best.lines.map((line,i)=>'<text x="23" y="'+Math.round(634+(i-(best.lines.length-1)/2)*best.size*.98+best.size*.33)+'" font-size="'+best.size+'">'+escape(line)+'</text>').join('');
};
// Portrait photographs with a face or other subject above the midpoint.
const upper=new Set([
  "atlas/prints/q34670a.jpg",
  "atlas/prints/q90.jpg",
  "atlas/prints/q4636a.jpg",
  "atlas/prints/q312.jpg",
  "atlas/prints/q48806.jpg",
  "atlas/prints/q358519b.jpg",
  "atlas/prints/q272855a.jpg",
  "atlas/prints/q1514b.jpg",
  "atlas/prints/q124873a.jpg",
  "atlas/prints/q18097a.jpg",
  "atlas/prints/q5a.jpg",
  "atlas/prints/q42604b.jpg",
  "atlas/prints/q529.jpg",
  "atlas/prints/q480b.jpg",
  "atlas/q183337-article.jpg",
  "atlas/prints/q4636b.jpg",
  "atlas/prints/q43512.jpg",
  "atlas/prints/q183492a.jpg",
  "atlas/prints/q170596b.jpg",
  "atlas/prints/q234888a.jpg",
  "atlas/prints/q41421.jpg",
  "atlas/prints/q103767a.jpg",
  "atlas/prints/q2277a.jpg",
  "atlas/prints/q80596a.jpg",
  "atlas/prints/q5603.jpg",
  "atlas/prints/q474045b.jpg",
  "atlas/prints/q45765a.jpg",
  "atlas/prints/q11459.jpg",
  "atlas/prints/q49108a.jpg",
  "atlas/prints/q471379a.jpg",
  "atlas/prints/q272566b.jpg",
  "atlas/prints/q230744a.jpg",
  "atlas/prints/q237883a.jpg",
  "atlas/prints/q843a.jpg",
  "atlas/prints/q9358a.jpg",
  "atlas/prints/q170596a.jpg",
  "atlas/prints/q805807b.jpg"
]);
async function make(id,[path,title],no){
  const p=photos.get(path);
  if(!p?.credit||!p.file||!/^[a-z0-9-]+$/.test(id))throw Error('Uncredited or invalid source for '+id);
  const bytes=readFileSync(new URL('assets/'+path,game));
  const image=await sharp(bytes).rotate().resize(420,357,{fit:'cover',position:upper.has(path)?'north':'centre'}).jpeg({quality:74,mozjpeg:true}).toBuffer();
  const source='https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(p.file.replaceAll(' ','_'));
  const terms=p.terms==='#Licensing'?source+p.terms:'https://creativecommons.org/'+(p.terms||'publicdomain/mark/1.0/');
  const accent=colors[id]||(id.startsWith('night-')?'#f5b4a8':palette[parseInt(digest(id).slice(0,4),16)%palette.length]);
  const ink='#161714',paper='#f6f4ea';
  const barcode=[...digest(id).slice(0,31)].map((c,i)=>'<rect x="'+(316+4.5*i)+'" y="756" width="'+(Number.parseInt(c,16)%3+1)+'" height="27"/>').join('');
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="480" height="840" viewBox="0 0 480 840" role="img">
<title>WikiTCG · ${escape(title)}</title>
<desc>Photograph · ${escape(p.file)} · ${escape(p.credit)} · ${p.license||'Public domain'} · ${escape(source)} · ${escape(terms)} · Cropped and resized. The photograph retains its stated license.</desc>
<metadata data-source="${digest(bytes)}" data-photo="${digest(image)}"/>
<defs><pattern id="seal" width="6" height="40" patternUnits="userSpaceOnUse"><rect width="1.8" height="40" fill="#fff" opacity=".19"/><rect x="3" width="2" height="40" opacity=".34"/></pattern></defs>
<path fill="${ink}" d="M0 0h480v840H0z"/>
<path fill="url(#seal)" d="M0 0h480v35H0zM0 805h480v35H0z"/>
<g fill="${paper}"><text x="22" y="110" font-family="Georgia,'Times New Roman',serif" font-size="77" letter-spacing="-4">WikiTCG</text>
<text x="455" y="104" text-anchor="end" font-size="31" font-family="monospace">Nº ${String(no).padStart(3,'0')}</text></g>
<image x="0" y="136" width="480" height="408" xlink:href="data:image/jpeg;base64,${image.toString('base64')}"/>
<path fill="${accent}" d="M0 544h480v261H0z"/>
<g fill="${ink}" font-family="Arial,Helvetica,sans-serif" font-weight="700" letter-spacing="-1.8">${linesFor(title)}</g>
<g fill="${ink}"><path d="M24 734h432v2H24z"/><text x="24" y="782" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="32" letter-spacing="2">7 CARDS</text>${barcode}</g>
</svg>\n`;
  writeFileSync(new URL(id+'.svg',dir),svg);
}
const args=process.argv.slice(2), specs=Object.entries(window.WikiPackPhotos);
for(const id of args)if(!Object.hasOwn(window.WikiPackPhotos,id))throw Error('No photograph selected for '+id);
for(let i=0;i<specs.length;i+=6)await Promise.all(specs.slice(i,i+6).map(([id,row],n)=>!args.length||args.includes(id)?make(id,row,i+n+1):null));
const worker=new URL('sw.js',game);
const manifest=specs.map(([id])=>'  "assets/packs/photos/'+id+'.svg",').join('\n');
const old=readFileSync(worker,'utf8');
const next=old.replace(/  \/\/ Photo wrappers[\s\S]*?  \/\/ End photo wrappers/,'  // Photo wrappers\n'+manifest+'\n  // End photo wrappers');
if(old!==next)writeFileSync(worker,next);
