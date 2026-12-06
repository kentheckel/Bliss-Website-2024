import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';

const game='/games/odd-atlas/';
const site='https://odd-atlas-midnight-collection.kentheckel.chatgpt.site';
const origin='https://www.antisocialfriendsclub.com';
const endpoint=site+'/api/arcade?op=';
const sessionCookie='__Host-odd-atlas-session';
const loginCookie='__Host-odd-atlas-login';
const token=()=>randomBytes(32).toString('base64url');
const valid=s=>typeof s==='string' && /^[A-Za-z0-9_-]{43}$/.test(s);
const cookie=(name,value,seconds)=>name+'='+value+'; Max-Age='+seconds+'; Path=/; Secure; HttpOnly; SameSite=Lax';
const readCookie=(req,key)=>(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(key+'='))?.slice(key.length+1);
const same=(a,b)=>valid(a)&&valid(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
export default async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store');res.setHeader('Referrer-Policy','no-referrer');
  const {op='save',state,code}=req.query;
  if((op==='connect'||op==='callback') && req.headers.host!==new URL(origin).host) return res.status(400).send('Open Odd Atlas on www.antisocialfriendsclub.com to sign in.');
  if(op==='connect' && req.method==='GET'){
    const state=token(),verifier=token(),challenge=createHash('sha256').update(verifier).digest('base64url');
    res.setHeader('Set-Cookie',cookie(loginCookie,state+'.'+verifier,600));
    return res.redirect(303,endpoint+'authorize&state='+state+'&challenge='+challenge);
  }
  try {
    if(op==='callback' && req.method==='GET'){
      const [expected,verifier]=(readCookie(req,loginCookie)||'').split('.');
      if(!same(state,expected)||!valid(verifier)||!valid(code))return res.status(400).send('This sign-in has expired. Open Odd Atlas and choose Sign in again.');
      const exchange=await fetch(endpoint+'exchange',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,verifier}),signal:AbortSignal.timeout(10000)});
      if(!exchange.ok)return res.status(401).send('Sign-in could not be completed. Return to Odd Atlas and try again.');
      const data=await exchange.json();if(!valid(data.session))throw Error('Invalid session response');
      res.setHeader('Set-Cookie',[cookie(loginCookie,'',0),cookie(sessionCookie,data.session,90*86400)]);
      return res.redirect(303,game);
    }
    const session=readCookie(req,sessionCookie);
    if(op==='logout'){
      if(req.method!=='POST' || req.headers.origin!==origin)return res.status(403).end();
      if(valid(session))await fetch(endpoint+'logout',{method:'POST',headers:{Authorization:'Bearer '+session},signal:AbortSignal.timeout(8000)});
      res.setHeader('Set-Cookie',cookie(sessionCookie,'',0));return res.redirect(303,game);
    }
    if(op!=='save'||!['GET','PUT'].includes(req.method))return res.status(405).end();
    if(!valid(session))return res.status(401).json({error:'Sign in to sync.'});
    if(req.method==='PUT' && req.headers.origin!==origin)return res.status(403).end();
    const opts={method:req.method,headers:{Authorization:'Bearer '+session},signal:AbortSignal.timeout(12000)};
    if(req.method==='PUT'){
      if(!req.headers['content-type']?.startsWith('application/json'))return res.status(415).end();
      const body=typeof req.body==='string'?req.body:JSON.stringify(req.body);
      if(!body||Buffer.byteLength(body)>1600000)return res.status(413).end();
      Object.assign(opts.headers,{'Content-Type':'application/json',Origin:site});opts.body=body;
    }
    const result=await fetch(endpoint+'save',opts);
    if(!result.headers.get('content-type')?.includes('application/json'))throw Error('Account service unavailable');
    return res.status(result.status).json(await result.json());
  } catch {return res.status(503).json({error:'Cloud save is temporarily unavailable. Your device keeps its copy.'});}
}
