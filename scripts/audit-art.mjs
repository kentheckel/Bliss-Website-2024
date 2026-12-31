// Run with node scripts/audit-art.mjs <checkpoint-directory>. Uses the gstack
// browse CLI for read-only public MediaWiki requests. Reuse the same directory
// to resume an interrupted sweep. Use a new directory to take a fresh snapshot.
import {withBrowser} from './art-browser.mjs';
import {readFileSync,appendFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {setTimeout as pause} from 'node:timers/promises';
import {catalog,loadGame,norm,baseline} from './art-catalog.mjs';

const folder=resolve(process.argv[2] || 'art-checkpoints');
mkdirSync(folder,{recursive:true});
let browse;
const db={};
for(const table of ['wiki','commons','options']){
  const dest=folder+'/'+table+'.jsonl';
  db[table]=new Map(existsSync(dest)?readFileSync(dest,'utf8').trim().split('\n').filter(Boolean).map(s=>JSON.parse(s)):[]);
}
const ctx=loadGame();
const cards=catalog(ctx).filter(c=>!c.local);

async function lookup(table,names) {
  const todo=[...new Set(names.filter(Boolean).map(norm))].filter(k=>!db[table].has(k));
  const commons=table==='commons',domain=commons?'commons.wikimedia.org':'en.wikipedia.org';
  if(todo.length)browse('goto','https://'+domain+'/w/api.php?action=query&format=json&meta=siteinfo');
  for(let i=0;i<todo.length;) {
    let batch=todo.slice(i,i+50);
    const url=()=> 'https://'+domain+'/w/api.php?'+new URLSearchParams({
      action:'query',format:'json',formatversion:'2',origin:'*',redirects:'1',maxlag:'5',
      titles:batch.map(k=>commons?'File:'+k:k).join('|'),
      ...(commons ? {prop:'imageinfo',iiprop:'url|extmetadata|mime',iiurlwidth:'480',
        iiextmetadatafilter:'LicenseShortName|LicenseUrl|Artist|Credit'}
        : {prop:'pageimages|pageprops',ppprop:'wikibase_item|disambiguation',piprop:'name',pilicense:'free'})
    });
    while(url().length>7000 && batch.length>1)batch.pop();
    let query;
    for(let attempt=0;attempt<4;attempt++){
      try{
        // Strip credit markup in an inert template, just as the game does.
        const expression=`return (async()=>{
          const r=await fetch(${JSON.stringify(url())},{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000),
            headers:{'Api-User-Agent':'WikiTCG/1.0 (card artwork metadata audit)'}});
          if(!r.ok)return {error:r.status};
          const d=await r.json(); if(!d.query)return {error:d.error?.code||'no query'};
          for(const p of d.query.pages){
            const info=p.imageinfo?.[0];if(!info)continue;
            const clean=k=>{const t=document.createElement('template');t.innerHTML=String(info.extmetadata?.[k]?.value||'');return t.content.textContent.trim().replace(/\\s+/g,' ')};
            p.file={src:info.thumburl||info.url,license:clean('LicenseShortName'),licenseUrl:clean('LicenseUrl'),
              credit:clean('Artist')||clean('Credit')||'Wikimedia Commons',mime:info.mime};
            delete p.imageinfo;
          }
          return d.query;
        })()`;
        const result=JSON.parse(browse('js',expression));
        if(!result.pages) throw Error(String(result.error));
        query=result;break;
      }catch(err){
        console.warn(table,i,'attempt',attempt+1,err.stderr?.toString().slice(-200)||err.message.slice(0,140));
        if(attempt===3)throw Error('Metadata query failed. Checkpoints saved.');
        await pause([3000,9000,30000][attempt]);
      }
    }
    const alias=new Map([...(query.normalized||[]),...(query.redirects||[])].map(a=>[norm(a.from),norm(a.to)]));
    const pages=new Map(query.pages.map(p=>[norm(p.title),p]));
    const out=[];
    for(const key of batch){
      let k=commons?'File:'+key:key;
      for(let hop=0;alias.has(k)&&hop<10;hop++)k=alias.get(k);
      const p=pages.get(k);
      if(!p)throw Error('Unmatched API title: '+key);
      const row=commons?{title:p.title,...p.file}:{title:p.title,filename:p.pageimage,
        qid:p.pageprops?.wikibase_item,missing:!!p.missing,disambiguation:p.pageprops?.disambiguation!==undefined};
      db[table].set(key,row);out.push(JSON.stringify([key,row]));
    }
    appendFileSync(folder+'/'+table+'.jsonl',out.join('\n')+'\n');
    i+=batch.length;
    if(i%500===0 || i===todo.length)console.log(table,db[table].size);
    await pause(240);
  }
}
// Look for specific Wikidata image, logo, flag, map, heraldry, and
// signature statements, never the first hit from a free text search.
async function alternatives(gaps) {
  const ids=gaps.map(c=>c.qid).filter(id=>/^Q\d+$/.test(id)&&!db.options.has(id));
  const properties=['P18','P154','P41','P94','P242','P109','P1846','P14','P15','P158'];
  for(let i=0;i<ids.length;i+=70) {
    const batch=ids.slice(i,i+70);
    const query='SELECT ?item ?prop ?file WHERE { VALUES ?item { '+batch.map(id=>'wd:'+id).join(' ')+
      ' } VALUES ?prop { '+properties.map(id=>'wdt:'+id).join(' ')+' } ?item ?prop ?file. }';
    const url='https://query.wikidata.org/sparql?format=json&query='+encodeURIComponent(query);
    let rows;
    for(let tries=0;tries<3;tries++) {
      try{
        browse('goto',url);
        rows=JSON.parse(browse('js','JSON.parse(document.body.innerText).results.bindings.map(r=>[r.item.value.split("/").pop(),r.prop.value.split("/").pop(),r.file.value])'));
        break;
      }catch(error){
        if(tries===2)throw error;
        await pause(5000*(tries+1));
      }
    }
    const out=[];
    for(const id of batch){
      const options=rows.filter(r=>r[0]===id && /^https?:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\//.test(r[2]))
        .sort((a,b)=>properties.indexOf(a[1])-properties.indexOf(b[1]))
        .map(r=>[r[1],norm(decodeURIComponent(r[2].split('FilePath/')[1]))])
        .filter(r=>/\.(?:png|jpe?g|webp|svg)$/i.test(r[1])).slice(0,8);
      db.options.set(id,options);out.push(JSON.stringify([id,options]));
    }
    appendFileSync(folder+'/options.jsonl',out.join('\n')+'\n');
    console.log('Checked Wikidata for',db.options.size);
    await pause(700);
  }
  await lookup('commons',gaps.flatMap(c=>db.options.get(c.qid)?.map(([,name])=>name)||[]));
}

await withBrowser(folder,async cli=>{
  browse=cli;
  for(let t=10;t>0;t--){
    const list=cards.filter(c=>c.tier===t);
    await lookup('wiki',list.map(c=>c.title));
    await lookup('commons',list.flatMap(c=>[c.hint,db.wiki.get(norm(c.title))?.filename]));
    console.log('Tier',t,'checked',list.length);
  }
  const gaps=cards.filter(c=>['no-file','rejected'].includes(baseline(c,db,ctx.OddWorldAtlas.acceptsArt).status));
  console.log('Gaps before repairs:',gaps.length);
  await alternatives(gaps);
  await lookup('commons',Object.values(ctx.OddArtSupplements));
  if(process.argv[3])await lookup('commons',Object.values(JSON.parse(readFileSync(process.argv[3],'utf8'))).flat());
});
