import { createHmac } from 'node:crypto';

const endpoint = 'https://aupolmxluoewdcpamqqm.supabase.co/rest/v1/rpc/bliss_finishers_preview';
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

function message(value, limit) {
  if (typeof value !== 'string') return null;
  const clean = value.normalize('NFC').replace(/\s+/gu, ' ').trim();
  if (!clean || Array.from(clean).length > limit || /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(clean)) return null;
  return clean;
}

function solved(solution) {
  return solution?.flipped === 2 && Array.isArray(solution.strips) &&
    solution.strips.length === 3 && solution.strips.join(',') === '3,1,2' &&
    solution.strips.every(Number.isInteger);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const fail = (status, error) => res.status(status).json({error});
  if (!['GET','POST'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST');
    return fail(405, 'Use GET to read or POST to sign.');
  }
  const token = process.env.ASFC_FIELD_BOARD_TOKEN;
  const key = process.env.ASFC_FIELD_BOARD_API_KEY;
  if (!token || !key) return fail(503, 'The board is offline. Try again shortly.');
  const args = {access_token:token};
  if (req.method === 'GET') {
    const before = req.query?.before;
    if (before !== undefined) {
      if (typeof before !== 'string' || !/^[1-9]\d{0,8}$/.test(before)) return fail(400, 'Invalid page.');
      args.before_rank = Number(before);
    }
  } else {
    const protocol = req.headers['x-forwarded-proto'] === 'http' ? 'http' : 'https';
    if (req.headers.origin !== protocol + '://' + req.headers.host) return fail(403, 'Sign from the field office.');
    if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) return fail(415, 'A JSON entry is required.');
    if (Number(req.headers['content-length'] || 0) > 3072) return fail(413, 'Entry is too long.');
    const body = req.body;
    if (!body || !uuid.test(String(body.completionId || '')) || !solved(body.solution)) {
      return fail(422, 'Restore the ridge desktop before signing.');
    }
    const name = message(body.name,32), note = message(body.message,140);
    if (!name || !note) return fail(400, 'Use a name of 1–32 characters and a message of 1–140.');
    // Vercel supplies its own forwarded address. Only a rotating HMAC reaches
    // the one-hour quota table; the guestbook holds no IP or identifier for it.
    const client = process.env.VERCEL
      ? String(req.headers['x-vercel-forwarded-for'] || req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim()
      : (req.socket?.remoteAddress || 'local');
    const day = new Date().toISOString().slice(0,10);
    Object.assign(args, {completion_id:body.completionId, visitor_name:name, visitor_message:note,
      sender_tag:createHmac('sha256',token).update(day + ':' + client).digest('hex')});
  }
  try {
    const db = await fetch(endpoint, {method:'POST',headers:{apikey:key,'Content-Type':'application/json'},
      body:JSON.stringify(args),signal:AbortSignal.timeout(6500)});
    if (!db.ok) return fail(503, 'The board is offline. Try again shortly.');
    const result = await db.json();
    if (result.error === 'rate_limited') {
      res.setHeader('Retry-After','3600');
      return fail(429, 'This connection has signed several times. Try again in an hour.');
    }
    return res.status(result.created ? 201 : 200).json(result);
  } catch {
    return fail(503, 'The board is offline. Try again shortly.');
  }
}
