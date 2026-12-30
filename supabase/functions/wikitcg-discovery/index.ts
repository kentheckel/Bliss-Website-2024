// Only the production WikiTCG gateway may submit readings. No player session
// is required or forwarded. The database RPC is restricted to the service role.
const gatewayDigest='998d6d6d89bd0ff2a062ccd7f63bc4fe7146888e344babfcdcdca2bb6e1c9599';
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const db=Deno.env.get('SUPABASE_URL');
const encoder=new TextEncoder();
const reply=(status:number)=>new Response(null,{status,headers:{'Cache-Control':'private, no-store'}});

Deno.serve(async req=>{
  if(req.method!=='POST')return reply(405);
  const gate=req.headers.get('x-wiki-gateway');
  if(!gate)return reply(403);
  const hash=await crypto.subtle.digest('SHA-256',encoder.encode(gate));
  if(Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')!==gatewayDigest)return reply(403);
  if(!service||!db)return reply(503);
  let reading;
  try{
    const raw=await req.text();
    if(encoder.encode(raw).length>768)return reply(413);
    const data=JSON.parse(raw);
    const {id,start,limit,entry,route,clue,sent,opened,packs}=data;
    reading=data.check===true?{check:true}:{id,start,limit,entry,route,clue,sent,opened,packs};
  }catch{return reply(400);}
  try{
    const r=await fetch(db+'/rest/v1/rpc/wikitcg_record_discovery',{
      method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},
      body:JSON.stringify({reading}),signal:AbortSignal.timeout(4000),redirect:'error'
    });
    return reply(r.ok?204:503);
  }catch{return reply(503);}
});
