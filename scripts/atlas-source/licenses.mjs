// Read-only Commons metadata check for the candidate pool. Nothing is embedded
// here. The game checks the file's current license again before display.
import {existsSync,mkdirSync,readFileSync,appendFileSync,writeFileSync,renameSync} from 'node:fs';
import {resolve} from 'node:path';
import {setTimeout as pause} from 'node:timers/promises';
import {withBrowser} from '../art-browser.mjs';
import {loadAtlas} from '../atlas-fixture.mjs';

const dir=resolve(process.argv[2]);
const cache=resolve(dir,'credits');
const checkpoint=resolve(cache,'commons.jsonl');
const lines=file=>readFileSync(file,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
const norm=s=>s.replaceAll('_',' ').trim();
const overrides=JSON.parse(readFileSync(new URL('pilot-art.json',import.meta.url)));
const records=['articles','animals'].flatMap(name=>lines(resolve(dir,name+'.jsonl')));
const hints=records.map(r=>[r.qid,norm(overrides[r.qid]||r.filename)]).filter(([,file])=>file);
const meta=new Map(existsSync(checkpoint)?lines(checkpoint):[]);
const missing=[...new Set(hints.map(([,file])=>file).filter(f=>!meta.has(f)))];
const origin='https://commons.wikimedia.org/w/api.php';
const url=names=>origin+'?'+new URLSearchParams({
  action:'query',format:'json',formatversion:2,redirects:1,maxlag:5,prop:'imageinfo',
  titles:names.map(n=>'File:'+n).join('|'),iiprop:'url|extmetadata',iiurlwidth:480,
  iiextmetadatafilter:'LicenseShortName|LicenseUrl|Artist|Credit'
});
if(missing.length && process.argv.includes('--fetch')){
  mkdirSync(cache,{recursive:true});
  await withBrowser(cache,async browse=>{
    browse('goto',origin+'?action=query&format=json&meta=siteinfo');
    for(let i=0;i<missing.length;){
      const batch=missing.slice(i,i+50);
      while(batch.length>1 && url(batch).length>7000)batch.pop();
      const query=JSON.parse(browse('js',`return (async()=>{
        const response=await fetch(${JSON.stringify(url(batch))},{credentials:'omit',referrerPolicy:'no-referrer',
          signal:AbortSignal.timeout(20000),headers:{'Api-User-Agent':'WikiTCG/1.0 (Open Stacks metadata audit)'}});
        if(!response.ok)throw Error('Commons HTTP '+response.status);
        const data=await response.json();
        if(!data.query)throw Error(data.error?.code||'Commons query failed');
        return data.query;
      })()`));
      const aliases=new Map([...(query.normalized||[]),...(query.redirects||[])].map(r=>[norm(r.from),norm(r.to)]));
      const pages=new Map(query.pages.map(p=>[norm(p.title),p]));
      for(const file of batch){
        let name='File:'+file;
        for(let n=0;n<10 && aliases.has(name);n++)name=aliases.get(name);
        const page=pages.get(name);
        if(!page)throw Error('No Commons response for '+file);
        const info=page.imageinfo?.[0];
        const row=[file,{title:page.title,src:info?.thumburl||info?.url,
          license:info?.extmetadata?.LicenseShortName?.value?.trim()}];
        meta.set(...row);
        appendFileSync(checkpoint,JSON.stringify(row)+'\n');
      }
      i+=batch.length;
      await pause(1200);
    }
  });
}
const remaining=missing.filter(f=>!meta.has(f));
if(remaining.length)throw Error(remaining.length+' hints need metadata. Resume with --fetch.');
const {acceptsArt}=loadAtlas().OddWorldAtlas;
const pass=[...new Set(hints.filter(([,file])=>acceptsArt(meta.get(file))).map(([qid])=>qid))].sort();
const output=resolve(dir,'commons-pass.json');
writeFileSync(output+'.pending',JSON.stringify(pass)+'\n');
renameSync(output+'.pending',output);
console.log(records.length,'candidates,',hints.length,'hints,',pass.length,'accepted by the game.');
