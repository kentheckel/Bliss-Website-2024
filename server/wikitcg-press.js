import {readFileSync} from 'node:fs';
import {join} from 'node:path';
const source='https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia.org/all-access/';
let cards, cache, pending;
function catalog(){
  if(cards)return cards;
  // Explicit paths keep the game's article data in the serverless bundle.
  const chunks=[
    readFileSync(join(process.cwd(),'games/odd-atlas/data/articles-01.js'),'utf8'),
    readFileSync(join(process.cwd(),'games/odd-atlas/data/articles-02.js'),'utf8'),
    readFileSync(join(process.cwd(),'games/odd-atlas/data/articles-03.js'),'utf8'),
    readFileSync(join(process.cwd(),'games/odd-atlas/data/articles-04.js'),'utf8'),
    readFileSync(join(process.cwd(),'games/odd-atlas/data/articles-05.js'),'utf8'),
    readFileSync(join(process.cwd(),'games/odd-atlas/data/articles-06.js'),'utf8'),
    readFileSync(join(process.cwd(),'games/odd-atlas/data/articles-07.js'),'utf8'),
    readFileSync(join(process.cwd(),'games/odd-atlas/data/articles-08.js'),'utf8'),
    readFileSync(join(process.cwd(),'games/odd-atlas/data/articles-09.js'),'utf8'),
    readFileSync(join(process.cwd(),'games/odd-atlas/data/articles-10.js'),'utf8'),
    readFileSync(join(process.cwd(),'games/odd-atlas/data/articles-11.js'),'utf8'),
    readFileSync(join(process.cwd(),'games/odd-atlas/data/articles-12.js'),'utf8'),
  ];
  const lookup=new Map();
  for(const file of chunks) {
    const rows=JSON.parse(file.slice(file.indexOf('.push(')+6,file.lastIndexOf(')')));
    for(const [qid,title,,origin] of rows)if(origin!=='Founder')lookup.set(title.replaceAll(' ','_'),qid.toLowerCase());
  }
  return cards=lookup;
}
export function rising(current,previous,index=catalog()){
  const prior=new Map(previous.map(r=>[r.article,r.views]));
  return current.flatMap(row=>{
    const id=index.get(row.article),before=prior.get(row.article);
    if(!id||!Number.isSafeInteger(row.views)||!Number.isSafeInteger(before)||before<1||row.views<=before)return [];
    return [{id,views:row.views,before,gain:row.views-before}];
  }).sort((a,b)=>b.gain-a.gain).slice(0,12);
}
export async function issue(request=fetch,now=Date.now()) {
  const dates=[1,2,3,4].map(offset=>new Date(now-offset*86400000).toISOString().slice(0,10));
  let newer;
  for(const date of dates){
    const url=source+date.replaceAll('-','/');
    try {
      const resp=await request(url,{headers:{'User-Agent':'WikiTCG/1.0 (https://www.antisocialfriendsclub.com/games/odd-atlas/)'},signal:AbortSignal.timeout(3200)});
      if(!resp.ok){newer=null;continue;}
      const [item]=(await resp.json()).items;
      if([item.year,item.month,item.day].join('-')!==date||!Array.isArray(item.articles))throw Error();
      if(newer){
        const stories=rising(newer.rows,item.articles);
        if(stories.length)return {publication:newer.date,stories,url:newer.url,previous:url};
      }
      newer={date,url,rows:item.articles};
    }catch{newer=null;}
  }
  return null;
}
async function publish(env){
  const news=await issue();
  let active=false;
  if(news&&!env.preview&&process.env.WIKITCG_EXCHANGE_ACCESS){
    try{
      const result=await fetch('https://aupolmxluoewdcpamqqm.supabase.co/functions/v1/wikitcg-live-exchange',{
        method:'POST',signal:AbortSignal.timeout(4500),headers:{'Content-Type':'application/json',
          'x-wiki-gateway':process.env.WIKITCG_EXCHANGE_ACCESS},
        body:JSON.stringify({action:'press',publication:news.publication,subjects:news.stories.map(s=>s.id)})
      });
      active=result.ok&&(await result.json()).active===true;
    }catch{ /* The newspaper is readable even when the market is unavailable. */ }
  }
  return news?{...news,active}:null;
}
export async function newspaper(req,res,env){
  if(!env.trusted||req.method!=='GET')return res.status(403).end();
  if(!cache||Date.now()>=cache.until){
    pending??=publish(env).then(news=>cache={news,until:Date.now()+(news?.active?1800000:180000)}).finally(()=>pending=null);
    await pending;
  }
  res.setHeader('Cache-Control','public, s-maxage='+(cache.news?.active?1800:180));
  return res.status(200).json({issue:cache.news});
}
