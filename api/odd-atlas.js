import { approvedTransfer, claimPreviewBinder } from '../server/wikitcg-transfer.js';
import { exchange, gameEnvironment } from '../server/wikitcg.js';

const game='/games/odd-atlas/';
const site='https://odd-atlas-midnight-collection.kentheckel.chatgpt.site';
const endpoint=site+'/api/arcade?op=';
const valid=s=>typeof s==='string' && /^[A-Za-z0-9_-]{43}$/.test(s);
const cookie=(name,value,seconds)=>name+'='+value+'; Max-Age='+seconds+'; Path=/; Secure; HttpOnly; SameSite=Lax';
const readCookie=(req,key)=>(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(key+'='))?.slice(key.length+1);
export default async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store');res.setHeader('Referrer-Policy','no-referrer');
  const {op='save'}=req.query;
  const env = gameEnvironment(req);
  const {preview:isPreview, origin, cookie:sessionCookie} = env;
  if (!env.trusted) return res.status(403).end();
  if (op === 'save') return exchange(req, res, true, env);
  if ((op === 'connect' || op === 'callback') && req.method === 'GET') {
    res.setHeader('Set-Cookie',cookie('__Host-odd-atlas-login','',0));
    return res.redirect(303,game+'player/');
  }
  const accountEndpoint = endpoint + (isPreview ? 'preview-' : '');
  try {
    const session=readCookie(req,sessionCookie);
    if (['register','login','recover','recovery-code'].includes(op)) {
      if (req.method !== 'POST') return res.status(405).end();
      if (req.headers.origin !== origin || req.headers.host !== new URL(origin).host) return res.status(403).end();
      if (!req.headers['content-type']?.startsWith('application/json')) return res.status(415).end();
      const body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
      if (!body || Buffer.byteLength(body) > 2048) return res.status(400).json({error:'Invalid sign-in details.'});
      let input;
      try { input=JSON.parse(body); } catch { return res.status(400).json({error:'Invalid sign-in details.'}); }
      const transfer = !isPreview && ['register','login'].includes(op) && approvedTransfer(input?.username);
      if (transfer && op === 'register') return res.status(409).json({error:'This username already has a binder. Choose Sign in.'});
      if (transfer && input.password === transfer.stagingPassword) return res.status(401).json({error:'Incorrect username or password.'});
      const headers = {'Content-Type':'application/json'};
      if (op === 'recovery-code' && !valid(session)) return res.status(401).json({error:'Sign in before replacing a recovery code.'});
      if ((op === 'register' || op === 'recovery-code') && valid(session)) headers.Authorization = 'Bearer ' + session;
      const response = await fetch(accountEndpoint + op, {method:'POST', headers, body, signal:AbortSignal.timeout(15000)});
      if (!response.headers.get('content-type')?.includes('application/json')) throw Error('Account service unavailable');
      let data = await response.json();
      let status = response.status;
      if (op === 'login' && transfer && status === 401) {
        ({status, data} = await claimPreviewBinder(transfer, input.password));
      }
      if (status < 200 || status >= 300) {
        const failure = op === 'recover' ? 'The username or recovery code could not be verified. Check your details and try again.' :
          op === 'recovery-code' ? 'The recovery code could not be replaced. Check your password and try again.' : data.error || 'Sign-in failed.';
        return res.status(status).json({error:status===429 ? 'Too many attempts. Please try again later.' : failure});
      }
      const recoveryCode = typeof data.recoveryCode === 'string' && data.recoveryCode.length >= 12 && data.recoveryCode.length <= 256 ? data.recoveryCode : undefined;
      if (op === 'recover' || op === 'recovery-code') {
        if (!recoveryCode || data.ok !== true) throw Error('Invalid recovery response');
        if (op === 'recover') res.setHeader('Set-Cookie',cookie(sessionCookie,'',0));
        return res.status(200).json({ok:true,recoveryCode});
      }
      if (!valid(data.session)) throw Error('Invalid session response');
      res.setHeader('Set-Cookie',cookie(sessionCookie,data.session,90*86400));
      return res.status(200).json(data.transferred ? {ok:true,transferred:true,recoveryCode} : op === 'register' && recoveryCode ? {ok:true,recoveryCode} : {ok:true});
    }
    if(op==='logout'){
      if(req.method!=='POST' || req.headers.origin!==origin)return res.status(403).end();
      if(valid(session))await fetch(accountEndpoint+'logout',{method:'POST',headers:{Authorization:'Bearer '+session},signal:AbortSignal.timeout(8000)});
      res.setHeader('Set-Cookie',cookie(sessionCookie,'',0));return res.redirect(303,game);
    }
    return res.status(405).end();
  } catch {return res.status(503).json({error:'Cloud save is temporarily unavailable. Your device keeps its copy.'});}
}
