// Read the compiled Open Stacks selection, including art overrides.
// node scripts/atlas-source/verify-art.mjs <cache> [--metadata] [--fetch] [--retry] [--fallbacks]
// Offline by default. --metadata fetches public credits only. --fetch includes
// metadata and image checks. To retry failed thumbnails add --retry. --fallbacks
// checks article text layouts in an offline gstack browser. The cache contains
// public metadata and decode results, never a player save or image binaries.
import {appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {setTimeout as pause} from 'node:timers/promises';
import {parseArgs} from 'node:util';
import {withBrowser} from '../art-browser.mjs';
import {loadAtlas, read} from '../atlas-fixture.mjs';

const {positionals, values}=parseArgs({allowPositionals:true,options:{
  metadata:{type:'boolean'},fetch:{type:'boolean'},retry:{type:'boolean'},fallbacks:{type:'boolean'}
}});
if(positionals.length!==1 || (values.retry&&!values.fetch))throw Error('Supply a cache directory. --retry requires --fetch.');
const root=resolve(positionals[0]),out=resolve(root,'art-qa');
mkdirSync(out,{recursive:true});
const lines=name=>{
  const path=resolve(root,name);
  return existsSync(path)?readFileSync(path,'utf8').split('\n').filter(Boolean).map(JSON.parse):[];
};
const write=(name,value)=>writeFileSync(resolve(out,name),JSON.stringify(value,null,2)+'\n');
const append=(name,row)=>appendFileSync(resolve(out,name),JSON.stringify(row)+'\n');
const norm=s=>String(s||'').replaceAll('_',' ').trim();
const pathOf=s=>s?new URL(s).pathname:'';
const isBy=license=>/^CC[ -]BY/i.test(license);
const uncertain=/no machine-readable author|assumed \(based|unknown author|author unknown|anonymous|attributed to|author not given/i;
const game=loadAtlas(),world=game.OddWorldAtlas;
const cards=game.ODD_CARDS.filter(c=>c.folio);
if(!cards.length)throw Error('No Open Stacks cards in the compiled game.');
// Guard against a stale build before making a request. Empty choices mean
// the card deliberately shows the article instead of its original filename.
const choices={
  ...JSON.parse(readFileSync(new URL('pilot-art.json',import.meta.url))),
  ...JSON.parse(readFileSync(new URL('art-choices.json',import.meta.url)))
};
for(const {atlas:{qid,filename}} of cards){
  if(Object.hasOwn(choices,qid)&&norm(choices[qid])!==norm(filename))
    throw Error('Rebuild the game before auditing. Art choice differs for '+qid);
}
const files=[...new Set(cards.map(c=>norm(c.atlas.filename)).filter(Boolean))];

// Import original image-selection evidence when available. Fresh captures
// also work with an empty folder. Choose a new folder for a new snapshot.
const metadata=new Map(lines('credits/commons.jsonl'));
const images=new Map();
for(const prefix of ['','alternative-']){
  for(const [key,meta] of lines('decode/'+prefix+'authors.jsonl'))metadata.set(key,meta);
  for(const row of lines('decode/'+prefix+'results.jsonl')){
    images.set(row.filename,{...row,path:pathOf(metadata.get(row.filename)?.src)});
  }
}
for(const [key,meta] of lines('art-qa/metadata.jsonl'))metadata.set(key,meta);
for(const row of lines('art-qa/images.jsonl'))images.set(row.filename,row);
const missing=name=>!metadata.has(name)||(!metadata.get(name).error&&!Object.hasOwn(metadata.get(name),'artist'));
const imageFor=name=>images.get(name)?.path===pathOf(metadata.get(name)?.src)?images.get(name):undefined;

async function queryMetadata(browse){
  const pending=files.filter(missing);
  console.log('Checking',pending.length,'remaining Commons metadata records');
  const url=names=>'https://commons.wikimedia.org/w/api.php?'+new URLSearchParams({
    action:'query',format:'json',formatversion:2,origin:'*',redirects:1,maxlag:5,
    titles:names.map(n=>'File:'+n).join('|'),prop:'imageinfo',iiprop:'url|extmetadata|mime',
    iiurlwidth:480,iiextmetadatafilter:'Artist|Credit|LicenseShortName|LicenseUrl'
  });
  while(pending.length){
    const batch=pending.slice(0,50);
    while(batch.length>1&&url(batch).length>7000)batch.pop();
    const data=JSON.parse(browse('js',`return (async()=>{
      const r=await fetch(${JSON.stringify(url(batch))},{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});
      if(!r.ok)throw Error('Commons HTTP '+r.status+'; retry after '+r.headers.get('retry-after'));
      const json=await r.json();if(!json.query)throw Error(json.error?.code||'No Commons response');
      for(const p of json.query.pages){
        const info=p.imageinfo?.[0];if(!info)continue;
        const clean=key=>{const t=document.createElement('template');t.innerHTML=String(info.extmetadata?.[key]?.value||'');return t.content.textContent.trim().replace(/\\s+/g,' ')};
        p.file={title:p.title,src:info.thumburl||info.url,mime:info.mime,artist:clean('Artist'),credit:clean('Credit'),
          license:clean('LicenseShortName'),licenseUrl:clean('LicenseUrl'),checked:new Date().toISOString()};
        delete p.imageinfo;
      }
      return json.query;
    })()`));
    const redirects=new Map([...(data.normalized||[]),...(data.redirects||[])].map(r=>[norm(r.from),norm(r.to)]));
    const pages=new Map(data.pages.map(p=>[norm(p.title),p]));
    for(const key of batch){
      let title='File:'+key;
      for(let i=0;i<10&&redirects.has(title);i++)title=redirects.get(title);
      const page=pages.get(title);
      if(!page)throw Error('Unmatched Commons title '+key);
      const meta=page.file||{title,error:'Missing file'};
      append('metadata.jsonl',[key,meta]);metadata.set(key,meta);
    }
    pending.splice(0,batch.length);
    if(pending.length%500<batch.length)console.log(pending.length,'metadata records left');
    await pause(1250);
  }
}

async function decodeThumbnails(browse){
  const pending=files.filter(name=>world.acceptsArt(metadata.get(name))&&
    (!imageFor(name)||(values.retry&&!imageFor(name).width)));
  const initial=pending.length;
  while(pending.length){
    const batch=pending.slice(0,values.retry?8:32).map(name=>[name,metadata.get(name).src]);
    const result=JSON.parse(browse('js',`
      const queue=${JSON.stringify(batch)},rows=[];
      let next=performance.now(),stop='';
      async function worker(){
        while(queue.length&&!stop){
          const [filename,src]=queue.shift();
          const due=Math.max(next,performance.now());next=due+${values.retry?550:150};
          await new Promise(r=>setTimeout(r,due-performance.now()));
          if(stop)return;
          const row={filename,path:new URL(src).pathname,checked:new Date().toISOString()};
          let url,timer;
          try{
            const r=await fetch(src,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(${values.retry?17000:8000})});
            row.status=r.status;
            if(!r.ok){
              if(r.status===429||r.status===503)stop='HTTP '+r.status+'; retry after '+(r.headers.get('retry-after')||'a pause');
              throw Error('HTTP '+r.status);
            }
            const blob=await r.blob();row.bytes=blob.size;row.type=blob.type;
            url=URL.createObjectURL(blob);
            const image=new Image();image.src=url;
            await Promise.race([image.decode(),new Promise((_,fail)=>{timer=setTimeout(()=>fail(Error('Decode timeout')),3500)})]);
            if(!image.naturalWidth||!image.naturalHeight)throw Error('Invalid dimensions');
            row.width=image.naturalWidth;row.height=image.naturalHeight;
          }catch(e){row.error=e.name==='TimeoutError'?'Timeout':e.message.slice(0,100)}
          finally{if(url)URL.revokeObjectURL(url);clearTimeout(timer)}
          rows.push(row);
        }
      }
      await Promise.all(Array.from({length:4},worker));
      return {rows,stop};
    `));
    for(const row of result.rows){append('images.jsonl',row);images.set(row.filename,row)}
    if(result.stop)throw Error('Throttled. Checkpoints saved. '+result.stop);
    if(result.rows.every(r=>!r.width)&&!values.retry)throw Error('All files in batch failed. Inspect cached errors before resuming.');
    pending.splice(0,batch.length);
    if(pending.length%500<batch.length)console.log('Checked',initial-pending.length,'of',initial,'thumbnails');
  }
}

// Render the actual Standard card face in an isolated, offline gstack tab.
// The network-backed almanac starts empty, as it would on an offline device.
async function checkFallbacks(browse,script){
  const css=read('binder.css')+'\n'+read('article-prints.css');
  const worldSource=read('world-atlas.js'),binderSource=read('binder.js');
  game.navigator.onLine=false;
  const errors=[];
  let checked=0;
  for(let i=0;i<cards.length;i+=120){
    const batch=cards.slice(i,i+120);
    for(const card of batch){
      if(await world.art(card)!==null)throw Error('Unexpected offline image for '+card.id);
    }
    const data=batch.map(({id,title,article,number,desc,source,atlas,rarity,url,folio,readershipRank})=>
      ({id,title,article,number,desc,source,atlas,rarity,url,folio:!!folio,readershipRank}));
    // Each batch is independent, even if the browser recycled its previous tab.
    // gstack eval takes a file, avoiding operating-system argument size limits.
    writeFileSync(script,`
      Object.defineProperty(navigator,'onLine',{configurable:true,value:false});
      const testCards=${JSON.stringify(data)};
      Object.assign(window,{
        ODD_CARDS:testCards,ODD_SETS:[],ODD_PACKS:[],OddCatalogCategories:[],
        OddCatalogChunks:[],OddDeckIndex:[],OddPackIndex:[],
        WikiEditions:{authoredFull:[],full:[],illustrators:[]},OddCatalogBrowser:{collectingDecks:()=>[]},
        WikiAlmanac:{current:()=>null,attach:()=>{}}
      });
      ${worldSource}
      ${binderSource}
      const style=document.createElement('style');
      style.textContent=${JSON.stringify(css)};
      document.head.replaceChildren(style);
      document.body.style.width='210px';
      const faces=testCards.map(c=>OddBinder.cardFace(c.id,'Standard',{interactive:false}));
      document.body.replaceChildren(...faces);
      await new Promise(r=>setTimeout(r,0));
      const errors=[];
      for(const [i,face] of faces.entries()){
        const card=testCards[i],entry=face.querySelector('.ob-entry');
        const image=face.querySelector('.ob-illustration');
        const title=entry?.querySelector('.entry-title'),lead=entry?.querySelector('.entry-lead');
        const facts=entry?.querySelector('.entry-facts');
        const visible=node=>node&&node.clientWidth&&node.clientHeight&&getComputedStyle(node).visibility==='visible'&&
          node.getBoundingClientRect().top<entry.getBoundingClientRect().bottom;
        const error=!image||image.dataset.fallback!=='true'||image.hasAttribute('src')?'Missing text mode':
          !visible(entry)||!visible(title)||title.textContent!==card.title?'Missing title':
          !visible(lead)||!lead.textContent.trim()?'Missing description':
          !visible(facts)||!facts.textContent.includes(card.atlas.qid)||!facts.textContent.includes(card.rarity)?'Missing article facts':
          face.querySelector('.ob-card-source')?.getAttribute('href')!==card.url?'Missing article link':'';
        if(error)errors.push([card.id,error]);
      }
      return {checked:faces.length,errors};
    `);
    const check=JSON.parse(browse('eval',script));
    errors.push(...check.errors);
    checked+=check.checked;
    if(i===0&&errors.length===batch.length)throw Error('Every text fallback failed: '+JSON.stringify(errors[0]));
  }
  game.navigator.onLine=true;
  write('fallbacks.json',{total:cards.length,checked,rendered:checked-errors.length,errors});
  if(checked!==cards.length||errors.length)throw Error('Article text failures: '+errors.length);
}

if(values.fetch||values.metadata||values.fallbacks)await withBrowser(out,async browse=>{
  browse('useragent','WikiTCG-art-audit/1.0 (https://wikitcg.com/; catalog QA) Chromium');
  if(values.fallbacks){
    const dir=mkdtempSync(resolve(process.platform==='win32'?tmpdir():'/tmp','wikitcg-art-'));
    const script=resolve(dir,'fallback.js');
    try{await checkFallbacks(browse,script)}
    finally{
      if(existsSync(script))unlinkSync(script);
      rmdirSync(dir);
    }
  }
  if(values.fetch||values.metadata)await queryMetadata(browse);
  if(values.fetch)await decodeThumbnails(browse);
});

// Replay the same artist, license and thumbnail checks the browser performs.
// Credits here are already plain text, extracted with an inert HTML template.
let requests=0;
Object.assign(game,{
  URL,URLSearchParams,AbortController,setTimeout,clearTimeout,
  document:{createElement(tag){
    if(tag!=='template')throw Error('Unexpected metadata element');
    return {content:{},set innerHTML(s){this.content.textContent=String(s)}};
  }},
  fetch:async url=>{
    requests++;
    if(url.hostname!=='commons.wikimedia.org')throw Error('Unexpected metadata host');
    const name=norm(url.searchParams.get('titles').slice(5)),meta=metadata.get(name);
    if(!meta)return {ok:false};
    const extmetadata={Artist:{value:meta.artist},Credit:{value:meta.credit},
      LicenseShortName:{value:meta.license},LicenseUrl:{value:meta.licenseUrl}};
    const page={title:meta.title,imageinfo:[{thumburl:meta.src,extmetadata}]};
    return {ok:true,json:async()=>({query:{pages:[page]}})};
  }
});
const rows=[];
for(const card of cards){
  const {qid}=card.atlas,file=norm(card.atlas.filename);
  const row={qid,id:card.id,title:card.article,file};
  const meta=metadata.get(file),image=imageFor(file);
  if(!file){
    const before=requests,result=await world.art(card);
    if(requests!==before||result!==null)throw Error('Expected article text for '+card.id);
    rows.push({...row,status:'Article text'});
    continue;
  }
  if(missing(file)){
    rows.push({...row,status:'Pending metadata'});
    continue;
  }
  const result=await world.art(card);
  const generic=/^(?:unknown|anonymous|uncredited|own work|wikimedia commons|see (?:page|file)|not specified)\b/i.test(meta.artist||'');
  const artist=meta.artist||'';
  const review=isBy(meta.license)&&!generic&&(uncertain.test(artist)||
    /^(?:unknownunknown|self|myself|未知|public domain|https?:\/\/[^/ ]+\/?)$/i.test(artist)||
    /unidentified author|unattributable art|\(assumed\)|^this video, screenshot or audio|\.mw-parser-output|[\w.-]+@[\w.-]+\.\w+/i.test(artist));
  const reason=!world.acceptsArt(meta)?'License, source or availability':
    isBy(meta.license)&&!meta.artist?'No artist':
    isBy(meta.license)&&generic?'Generic artist':
    isBy(meta.license)&&!meta.licenseUrl?.replace(/^http:/,'https:').startsWith('https://creativecommons.org/licenses/')?'Missing license link':
    review?'Review author wording':!result?'Runtime fallback':'';
  const decoded=!!(image?.width&&image.height&&!image.error);
  const status=!result?'Article text':!image?'Pending decode':decoded?'Decoded':'Decode failed';
  rows.push({...row,license:meta.license,status,reason,review,
    decoded,width:image?.width,height:image?.height,error:image?.error,bytes:image?.bytes,checked:image?.checked,
    filePage:result?.url,licenseLink:result?.licenseUrl,credit:result?.credit});
}
const unique=[...new Map(rows.filter(r=>r.file).map(r=>[r.file,r])).values()];
const counts=(list,key)=>Object.fromEntries(Object.entries(Object.groupBy(list,key)).map(([k,v])=>[k,v.length]));
const issues=rows.filter(r=>r.reason).map(({id,qid,title,file,license,reason})=>({id,qid,title,file,license,reason}));
const summary={cards:rows.length,distinctFiles:unique.length,decodedFiles:unique.filter(r=>r.decoded).length,
  failedFiles:unique.filter(r=>r.status==='Decode failed').length,byCard:counts(rows,r=>r.status),byFile:counts(unique,r=>r.status),
  byLicense:counts(unique,r=>isBy(r.license)?'CC BY or CC BY-SA':r.license||'Unknown'),
  decodedBytes:unique.reduce((sum,r)=>sum+(r.decoded?r.bytes:0),0),
  smallFiles:unique.filter(r=>r.decoded&&Math.max(r.width,r.height)<128).length,
  reviewByCard:counts(issues,r=>r.reason),missingCreditLinks:rows.filter(r=>r.status==='Decoded'&&
    isBy(r.license)&&(!r.credit||!r.filePage||!r.licenseLink)).length};
write('by-card.json',rows);
write('credit-issues.json',issues);
write('ambiguous-qids.json',rows.filter(r=>r.review).map(r=>r.qid).sort());
write('summary.json',summary);
console.log(summary);
if(rows.some(r=>r.file&&r.status!=='Decoded')||issues.length||summary.missingCreditLinks)process.exitCode=1;
