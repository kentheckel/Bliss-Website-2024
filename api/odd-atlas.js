import { exchange, gameEnvironment } from '../server/wikitcg.js';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';

const game='/games/odd-atlas/';
const site='https://odd-atlas-midnight-collection.kentheckel.chatgpt.site';
const canonicalOrigin='https://www.antisocialfriendsclub.com';
const endpoint=site+'/api/arcade?op=';
const loginCookie='__Host-odd-atlas-login';
const token=()=>randomBytes(32).toString('base64url');
const valid=s=>typeof s==='string' && /^[A-Za-z0-9_-]{43}$/.test(s);
const cookie=(name,value,seconds)=>name+'='+value+'; Max-Age='+seconds+'; Path=/; Secure; HttpOnly; SameSite=Lax';
const readCookie=(req,key)=>(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(key+'='))?.slice(key.length+1);
const same=(a,b)=>valid(a)&&valid(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
export default async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store');res.setHeader('Referrer-Policy','no-referrer');
  const {op='save',state,code}=req.query;
  const env = gameEnvironment(req);
  const {preview:isPreview, origin, cookie:sessionCookie} = env;
  if (!env.trusted) return res.status(403).end();
  if (op === 'save') return exchange(req, res, true, env);
  if (isPreview && (op==='connect' || op==='callback')) return res.status(403).send('Private preview accounts use an independent username and password.');
  const accountEndpoint = endpoint + (isPreview ? 'preview-' : '');
  if((op==='connect'||op==='callback') && req.headers.host!==new URL(canonicalOrigin).host) return res.status(400).send('Open WikiTCG on www.antisocialfriendsclub.com to sign in.');
  if(op==='connect' && req.method==='GET'){
    const state=token(),verifier=token(),challenge=createHash('sha256').update(verifier).digest('base64url');
    res.setHeader('Set-Cookie',cookie(loginCookie,state+'.'+verifier,600));
    return res.redirect(303,endpoint+'authorize&state='+state+'&challenge='+challenge);
  }
  try {
    if(op==='callback' && req.method==='GET'){
      const [expected,verifier]=(readCookie(req,loginCookie)||'').split('.');
      if(!same(state,expected)||!valid(verifier)||!valid(code))return res.status(400).send('This sign-in has expired. Open WikiTCG and choose Sign in again.');
      const exchange=await fetch(endpoint+'exchange',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,verifier}),signal:AbortSignal.timeout(10000)});
      if(!exchange.ok)return res.status(401).send('Sign-in could not be completed. Return to WikiTCG and try again.');
      const data=await exchange.json();if(!valid(data.session))throw Error('Invalid session response');
      res.setHeader('Set-Cookie',[cookie(loginCookie,'',0),cookie(sessionCookie,data.session,90*86400)]);
      return res.redirect(303,game);
    }
    const session=readCookie(req,sessionCookie);
    if (['register','login','recover','recovery-code'].includes(op)) {
      if (req.method !== 'POST') return res.status(405).end();
      if (req.headers.origin !== origin || req.headers.host !== new URL(origin).host) return res.status(403).end();
      if (!req.headers['content-type']?.startsWith('application/json')) return res.status(415).end();
      const body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
      if (!body || Buffer.byteLength(body) > 2048) return res.status(400).json({error:'Invalid sign-in details.'});
      const headers = {'Content-Type':'application/json'};
      if (op === 'recovery-code' && !valid(session)) return res.status(401).json({error:'Sign in before replacing a recovery code.'});
      if ((op === 'register' || op === 'recovery-code') && valid(session)) headers.Authorization = 'Bearer ' + session;
      const response = await fetch(accountEndpoint + op, {method:'POST', headers, body, signal:AbortSignal.timeout(15000)});
      if (!response.headers.get('content-type')?.includes('application/json')) throw Error('Account service unavailable');
      const data = await response.json();
      if (!response.ok) {
        const failure = op === 'recover' ? 'The username or recovery code could not be verified. Check your details and try again.' :
          op === 'recovery-code' ? 'The recovery code could not be replaced. Check your password and try again.' : data.error || 'Sign-in failed.';
        return res.status(response.status).json({error:response.status===429 ? 'Too many attempts. Please try again later.' : failure});
      }
      const recoveryCode = typeof data.recoveryCode === 'string' && data.recoveryCode.length >= 12 && data.recoveryCode.length <= 256 ? data.recoveryCode : undefined;
      if (op === 'recover' || op === 'recovery-code') {
        if (!recoveryCode || data.ok !== true) throw Error('Invalid recovery response');
        if (op === 'recover') res.setHeader('Set-Cookie',cookie(sessionCookie,'',0));
        return res.status(200).json({ok:true,recoveryCode});
      }
      if (!valid(data.session)) throw Error('Invalid session response');
      res.setHeader('Set-Cookie',cookie(sessionCookie,data.session,90*86400));
      return res.status(200).json(op === 'register' && recoveryCode ? {ok:true,recoveryCode} : {ok:true});
    }
    if(op==='logout'){
      if(req.method!=='POST' || req.headers.origin!==origin)return res.status(403).end();
      if(valid(session))await fetch(accountEndpoint+'logout',{method:'POST',headers:{Authorization:'Bearer '+session},signal:AbortSignal.timeout(8000)});
      res.setHeader('Set-Cookie',cookie(sessionCookie,'',0));return res.redirect(303,game);
    }
    return res.status(405).end();
  } catch {return res.status(503).json({error:'Cloud save is temporarily unavailable. Your device keeps its copy.'});}
}
