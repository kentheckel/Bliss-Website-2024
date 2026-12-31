// Probe ordinary catalog cards through the running game's own media resolver.
// --offline checks every base card. Online checks cover Tier 10 and supplement
// candidates by default. Pass --tier10 for only the top tier or --all for every card. Edition-specific
// photographs are separate from the base printing and are not sampled here.
import {readFileSync,existsSync,appendFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {setTimeout as pause} from 'node:timers/promises';
import {catalog,loadGame} from './art-catalog.mjs';
import {withBrowser} from './art-browser.mjs';

const folder=resolve(process.argv[2]),url=new URL(process.argv[3]);
if(!['127.0.0.1','localhost'].includes(url.hostname))throw Error('Use a local guest preview');
const ctx=loadGame(),offline=process.argv.includes('--offline');
const slow=process.argv.includes('--slow'),all=process.argv.includes('--all');
mkdirSync(folder,{recursive:true});
// Never treat the former illustration and candidate-URL checks as article proof.
const path=resolve(folder,offline?'article-offline.jsonl':'article-online.jsonl');
const previous=new Map(!process.argv.includes('--fresh')&&existsSync(path)?
  readFileSync(path,'utf8').split('\n').filter(Boolean).map(s=>JSON.parse(s)):[]);
const jobs=[];
for(const card of catalog(ctx)){
  if(process.argv.includes('--tier10')&&card.tier!==10)continue;
  if(!offline&&!all&&card.tier!==10&&!ctx.OddArtSupplements?.[card.id])continue;
  const prior=previous.get(card.id);
  if(prior&&(!prior.error||process.argv.includes('--new-only')))continue;
  jobs.push(card.id);
}

// This function runs in the local preview. A filename from an old audit or
// Wikidata is never loaded directly. The game checks the article and Commons.
async function inspectBatch(ids,offline){
  const atlas=window.OddWorldAtlas;
  async function inspect(id){
    const card=atlas.byId.get(id);
    if(!card)throw Error('Preview lacks card '+id);
    const catalogCard=card.source==='catalog';
    function textResult(error){
      if(!catalogCard)return {error};
      const info=window.WikiAlmanac.current(card);
      return {text:true,lead:!!(info?.paragraph||info?.lead||card.desc||'').trim(),error};
    }
    async function check(){
      const art=catalogCard?await atlas.art(card):{src:card.image};
      // Failed requests are not cached. A transient error is not evidence
      // that the article has no usable photograph.
      if(!art)return textResult(offline||atlas.artCache.has(id)?null:'Lookup incomplete');
      const remote=art.src.startsWith('https://');
      if(remote&&(offline||!atlas.acceptsArt(art)))throw Error('Unexpected remote file for '+id);
      const file={source:remote?'Article media':'Bundled',src:art.src,url:art.url,
        license:art.license,credit:art.credit};
      const img=new Image();
      img.referrerPolicy='no-referrer';
      if(remote)img.crossOrigin='anonymous';
      img.src=art.src;
      try{
        try{await img.decode();}
        catch(e){
          if(!remote)throw e;
          // Match the game's second attempt for display-only thumbnails.
          img.removeAttribute('crossorigin');
          img.src=art.src;
          await img.decode();
        }
        if(!img.naturalWidth||!img.naturalHeight)throw Error('Empty image');
        return {...file,width:img.naturalWidth,height:img.naturalHeight};
      }catch{
        return {...file,...textResult('Image decode failed')};
      }finally{img.removeAttribute('src');}
    }
    let timer;
    try{
      const timeout=new Promise(resolve=>{timer=setTimeout(()=>resolve(textResult('Timed out')),22000);});
      return [id,await Promise.race([check(),timeout])];
    }finally{clearTimeout(timer);}
  }
  return Promise.all(ids.map(inspect));
}

console.log('Checking',jobs.length,offline?'offline base cards':'online base cards');
if(jobs.length)await withBrowser(folder,async browse=>{
  browse('goto',url.href);
  const ready=browse('js',`
    for(let i=0;i<100&&(!window.OddWorldAtlas||!window.WikiAlmanac?.current);i++)
      await new Promise(resolve=>setTimeout(resolve,50));
    if(!window.OddWorldAtlas||!window.WikiAlmanac?.current)return false;
    if(${offline})Object.defineProperty(navigator,"onLine",{value:false});
    return navigator.onLine===${!offline};
  `);
  if(!JSON.parse(ready))throw Error('Check the preview version and network status');
  while(jobs.length){
    const batch=jobs.splice(0,offline?300:slow?1:2);
    const rows=JSON.parse(browse('js',`return (${inspectBatch.toString()})(${JSON.stringify(batch)},${offline})`));
    appendFileSync(path,rows.map(r=>JSON.stringify(r)).join('\n')+'\n');
    for(const [id,result] of rows)if(result.error)console.warn('Retry pending',id,result.error);
    if(jobs.length%500<batch.length)console.log(jobs.length,'left');
    if(!offline&&jobs.length)await pause(slow?2300:650);
  }
});
