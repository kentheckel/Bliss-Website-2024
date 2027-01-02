// Offline authoring tool, like photo-wrappers.mjs. Run with sharp 0.35.6.
// Keep one small, credited facsimile per source. CSS handles the different crops.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
import {createHash} from 'node:crypto';
import {game} from './art-catalog.mjs';
const sharp=createRequire(import.meta.url)('sharp');
const window={};
for(const name of ['data/article-photos','data/binder-photos','binder-jackets'])
  runInNewContext(readFileSync(new URL(name+'.js',game),'utf8'),{window});
const photos=new Map(window.WikiArticlePhotos.map(p=>[p.path||'atlas/'+p.asset,p]));
const paths=new Map();
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const digest=data=>createHash('sha256').update(data).digest('hex');
mkdirSync(new URL('assets/jackets/',game),{recursive:true});
for(const [key,path] of Object.entries(window.WikiBinderPhotos)){
  const target=window.WikiJackets.photo(key), p=photos.get(path);
  if(!target||!p.file||!p.credit)throw Error('Missing photograph or attribution for '+key);
  if(paths.has(target)){
    if(paths.get(target)!==path)throw Error('Duplicate file name '+path);
    continue;
  }
  paths.set(target,path);
  const raw=readFileSync(new URL('assets/'+path,game));
  const {data,info:{width,height}}=await sharp(raw).rotate()
    .resize(344,350,{fit:'inside',withoutEnlargement:true})
    .jpeg({quality:69,mozjpeg:true}).toBuffer({resolveWithObject:true});
  const url='https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(p.file.replaceAll(' ','_'));
  const metadata=[p.file,p.credit,p.license||'Public domain',url,path,digest(raw),digest(data)].join(' · ');
  writeFileSync(new URL(target,game),'<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'">\n<desc>'+escape(metadata)+'</desc>\n<image width="'+width+'" height="'+height+'" href="data:image/jpeg;base64,'+data.toString('base64')+'"/>\n</svg>\n');
}
const sw=new URL('sw.js',game), start='  // Binder photographs\n', end='  // Photo wrappers\n';
const text=readFileSync(sw,'utf8');
if(!text.includes(end))throw Error('Cannot locate offline photo manifest');
const before=text.split(text.includes(start)?start:end)[0];
writeFileSync(sw,before+start+[...paths.keys()].sort().map(f=>'  "'+f+'",\n').join('')+end+text.split(end)[1]);
console.log(paths.size+' binder photographs');
