import {hasSession} from '../server/access.js';
async function rpc(op,item='',idx=0,payload=''){
  const {ASFC_LIBRARY_PUBLIC_KEY:apikey,ASFC_LIBRARY_TOKEN:token}=process.env;
  if(!token||!apikey)throw Error('Library configuration missing');
  const r=await fetch('https://aupolmxluoewdcpamqqm.supabase.co/rest/v1/rpc/asfc_library_v1',{method:'POST',headers:{apikey,'Content-Type':'application/json'},body:JSON.stringify({token,op,item,idx,payload}),signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw Error('Library storage unavailable');
  return r.json();
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(!hasSession(req.headers.cookie))return res.status(401).end();
  const {id='',part='0'}=req.query;
  try{
    if(req.method==='GET'){
      if(!id)return res.json(await rpc('list'));
      if(!/^(thumb-[\w-]{1,80}|[0-9a-f]{64})$/.test(id)||!/^\d{1,3}$/.test(part))return res.status(400).end();
      const data=await rpc('get',id,Number(part));
      if(!data)return res.status(404).end();
      res.setHeader('Content-Type',id.startsWith('thumb-')?'image/webp':'application/octet-stream');
      return res.end(Buffer.from(data,'base64'));
    }
    if(req.method!=='POST')return res.status(405).end();
    if(req.headers.origin!=='https://'+req.headers.host||!req.headers['content-type']?.startsWith('application/json'))return res.status(403).end();
    const {op,item,idx,data,title,ext}=req.body||{};
    if(!/^[0-9a-f]{64}$/.test(item)||!Number.isInteger(idx)||idx<0||idx>200)return res.status(400).end();
    if(op==='put'&&typeof data==='string'&&data.length<=400000&&/^[a-zA-Z0-9+/]+=*$/.test(data))
      return res.json(await rpc(op,item,idx,data));
    if(op==='finish'&&['html','pdf','pptx'].includes(ext)&&typeof title==='string'&&title.trim())
      return res.json(await rpc(op,item,idx,JSON.stringify({title:title.trim().slice(0,100),ext,group:'Inbox',status:'Internal'})));
    return res.status(400).end();
  }catch(e){console.error('Deck storage request failed');return res.status(503).json({error:'Storage unavailable'});}
}