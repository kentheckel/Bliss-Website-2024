// Verify the audit against a running local build. Run with the same checkpoint
// folder used by audit-art.mjs and a localhost URL for games/odd-atlas/.
import {readFileSync,existsSync,appendFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {baseline,catalog,checkpoints,loadGame,norm} from './art-catalog.mjs';
import {withBrowser} from './art-browser.mjs';

const folder=resolve(process.argv[2]),url=new URL(process.argv[3]);
if(!['127.0.0.1','localhost'].includes(url.hostname))throw Error('Use a local guest preview');
const ctx=loadGame(),db=checkpoints(folder),atlas=ctx.OddWorldAtlas;
const offline=process.argv.includes('--offline');
const slow=process.argv.includes('--slow');
const path=folder+(offline?'/offline':'/decoded')+'.jsonl';
const previous=new Map(!process.argv.includes('--fresh')&&existsSync(path)?
  readFileSync(path,'utf8').trim().split('\n').filter(Boolean).map(s=>JSON.parse(s)):[]);
const jobs=[];
for(const card of catalog(ctx)){
  if(previous.get(card.id)>0 || (process.argv.includes('--new-only') && previous.has(card.id)))continue;
  if(offline){jobs.push([card.id]);continue;}
  const replacement=ctx.OddArtSupplements[card.id];
  const file=replacement?db.commons.get(norm(replacement)):baseline(card,db,atlas.acceptsArt).file;
  if((replacement||card.tier===10) && atlas.acceptsArt(file))jobs.push([card.id,file.src]);
}
console.log('Checking',jobs.length,offline?'local illustrations and assets':'remote images');
if(jobs.length)await withBrowser(folder,async browse=>{
  browse('goto',url.href);
  browse('js','Object.keys(window.OddWorldAtlas.byId)');
  if(offline)browse('js','Object.defineProperty(navigator,"onLine",{value:false}); true');
  while(jobs.length){
    const batch=jobs.splice(0,offline?100:slow?2:12);
    const rows=JSON.parse(browse('js',`
      const queue=${JSON.stringify(batch)}, rows=[];
      async function inspect(){
        while(queue.length){
          const [id,src]=queue.shift();
          const card=OddWorldAtlas.byId.get(id);
          const img=new Image();
          img.referrerPolicy="no-referrer";img.crossOrigin="anonymous";
          const url=src || (card.source==='catalog'?(await OddWorldAtlas.art(card)).src:card.image);
          img.src=url;
          let timer;
          try{
            await Promise.race([img.decode(),new Promise((_,fail)=>{timer=setTimeout(fail,9000)})]);
            rows.push([id,img.naturalWidth,img.naturalHeight]);
          }catch{rows.push([id,0,0]);}
          finally{clearTimeout(timer);img.removeAttribute('src');}
          if(src)await new Promise(r=>setTimeout(r,${slow?2300:650}));
        }
      }
      await Promise.all(Array.from({length:${offline?3:slow?1:2}},inspect));
      return rows;
    `));
    appendFileSync(path,rows.map(r=>JSON.stringify(r)).join('\n')+'\n');
    const fails=rows.filter(r=>!r[1]);
    if(fails.length)console.warn('Could not decode',fails);
    if(jobs.length%500<batch.length)console.log(jobs.length,'left');
  }
});
