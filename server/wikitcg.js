const canonical = 'www.antisocialfriendsclub.com';
const edgeRoot = 'https://aupolmxluoewdcpamqqm.supabase.co/functions/v1/wikitcg-';

export function gameEnvironment(req) {
  const preview = process.env.VERCEL_ENV === 'preview' || process.env.VERCEL_ENV === 'development' || process.env.ODD_ATLAS_PRIVATE_PREVIEW === '1';
  const host = req.headers.host;
  const trusted = preview
    ? [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, 'odd-atlas-v1-preview-kent-heckels-projects.vercel.app'].includes(host) && Boolean(host)
    : host === canonical;
  return { preview, trusted, origin: trusted ? 'https://' + host : '', cookie: preview ? '__Host-odd-atlas-preview-session' : '__Host-odd-atlas-session' };
}

export async function exchange(req, res, save, env) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!env.trusted) return res.status(403).end();
  const read = req.method === 'GET';
  if (!read && req.method !== (save ? 'PUT' : 'POST')) return res.status(405).end();
  if (!read && req.headers.origin !== env.origin) return res.status(403).end();
  const session = (req.headers.cookie || '').split(';').map(value => value.trim())
    .find(value => value.startsWith(env.cookie + '='))?.slice(env.cookie.length + 1);
  const signedIn = typeof session === 'string' && /^[A-Za-z0-9_-]{43}$/.test(session);
  if ((save || !read) && !signedIn) return res.status(401).json({error:'Sign in to sync or trade.'});
  let message = {action:save ? 'read' : req.query?.op === 'packs' ? 'packBrowse' : 'browse'};
  if (!read) {
    if (!req.headers['content-type']?.startsWith('application/json')) return res.status(415).end();
    try {
      const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
      if (!raw || Buffer.byteLength(raw) > 4400000) return res.status(413).end();
      const body = JSON.parse(raw);
      if (save) message = {action:'write', data:body};
      else {
        if (!['packRetail','packList','packBuy','packWithdraw','bounty','auction','bid','deliver','seen','interest','bulk','buy','list','claim','cancel','showcase','profile'].includes(body?.action)) return res.status(400).json({error:'Unknown trade.'});
        message = {action:body.action, input:body.input, revision:body.revision};
      }
    } catch { return res.status(400).json({error:'Invalid request.'}); }
  }
  const gate = process.env.WIKITCG_EXCHANGE_ACCESS;
  if (!gate) return res.status(503).json({error:'Exchange unavailable.'});
  const headers = {'Content-Type':'application/json', [env.preview ? 'x-wiki-preview' : 'x-wiki-gateway']:gate};
  if (signedIn) headers['x-wiki-session'] = session;
  try {
    const result = await fetch(edgeRoot + (env.preview ? 'preview' : 'live') + '-exchange', {
      method:'POST', headers, body:JSON.stringify(message), signal:AbortSignal.timeout(23000)
    });
    if (!result.headers.get('content-type')?.includes('application/json')) throw Error('Exchange unavailable');
    return res.status(result.status).json(await result.json());
  } catch { return res.status(503).json({error:'Exchange temporarily unavailable. Your binder stays on this device.'}); }
}
