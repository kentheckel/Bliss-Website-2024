// Separate from account sync and exchange. Only anonymous game milestones
// reach this endpoint. A dropped reading must never hold up a save or a trade.
const endpoint='https://aupolmxluoewdcpamqqm.supabase.co/functions/v1/wikitcg-discovery';
const routes=new Set(['none','search','friend','note','fallback','other']);
const clues=new Set(['none','eighth','note','fallback','merchant','dealer','stamp','friend','gazette','receipt']);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;

function reading(body){
  if(!body||typeof body!=='object'||Array.isArray(body))return null;
  if(body.check===true)return {check:true};
  const {id,start,limit,entry,route,clue,sent,opened,packs}=body;
  if(typeof id!=='string'||!uuid.test(id)||!integer(limit,9,21)||!integer(packs,0,1000)||
     !integer(start,0,8640000000000000)||!integer(entry,0,8640000000000000)||
     !routes.has(route)||!clues.has(clue)||typeof sent!=='boolean'||typeof opened!=='boolean')return null;
  // Legacy collections have no start time and only report an actual first entry.
  if(entry===0?(!start||route!=='none'):(entry<start||route==='none'))return null;
  return {id,start,limit,entry,route,clue,sent,opened,packs};
}

export async function discovery(req,res,env){
  res.setHeader('Cache-Control','private, no-store');
  if(!env.trusted||env.preview)return res.status(403).end();
  // A deployment probe exercises both hops without accepting input or writing a row.
  if(req.method==='GET'&&req.query?.check==='1')return forward({check:true},res,true);
  if(req.headers.origin!==env.origin)return res.status(403).end();
  if(req.method!=='POST')return res.status(405).end();
  if(req.headers['content-type']?.split(';')[0].trim().toLowerCase()!=='application/json')return res.status(415).end();
  let event;
  try{
    const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body);
    if(!raw||Buffer.byteLength(raw)>768)return res.status(413).end();
    event=reading(JSON.parse(raw));
  }catch{return res.status(400).end();}
  if(!event)return res.status(400).end();
  return forward(event,res,false);
}

async function forward(event,res,check){
  const gate=process.env.WIKITCG_EXCHANGE_ACCESS;
  if(!gate)return res.status(503).end();
  try{
    const response=await fetch(endpoint,{
      method:'POST',headers:{'Content-Type':'application/json','x-wiki-gateway':gate},
      body:JSON.stringify(event),signal:AbortSignal.timeout(6000),redirect:'error'
    });
    if(response.status!==204)return res.status(503).end();
    if(check)return res.status(200).end('OK');
    return res.status(204).end();
  }catch{return res.status(503).end();}
}
