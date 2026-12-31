const canonical = 'www.antisocialfriendsclub.com';
const edgeRoot = 'https://aupolmxluoewdcpamqqm.supabase.co/functions/v1/wikitcg-';

// Seller names are also public collector identities. Validate writes from
// older game windows as well as the new profile editor.
function displayName(value){
  const name=typeof value==='string'?value.normalize('NFC').trim().replace(/\s+/g,' '):'';
  if(name.length>40||!/[\p{L}\p{N}]/u.test(name)||
    /^(?:unnamed collector|collector(?:[ _#-]*[a-f\d]{6,32})?|[a-f\d]{32})$/i.test(name)||
    /\S@\S|https?:\/\/|www\./i.test(name)||/[\p{Cc}\p{Cs}\p{Bidi_Control}\u200b\ufeff<>]/u.test(name))return '';
  return name;
}

// Both preview and live clients use this gateway. A monthly trophy can appear
// in a save, showcase or shared card, but cannot be offered or transferred.
function tradesMonthlyTrophy(action, input) {
  const trophy = serial => typeof serial === 'string' && /^[0-9a-f]{20}zmonth[0-9]{6}$/.test(serial);
  const includesTrophy = copies => Array.isArray(copies) && copies.some(copy => trophy(copy?.serial));
  if (!input) return false;
  if (action === 'social') return input.op === 'mark' && input.enabled === true && trophy(input.serial);
  if (action === 'friendTrade' && ['send','accept'].includes(input.verb))
    return trophy(input.wanted?.serial) || includesTrophy(input.give);
  if (action === 'swap' && ['send','counter'].includes(input.verb))
    return trophy(input.wanted) || (Array.isArray(input.give) && input.give.some(trophy));
  if ((action === 'buy' || action === 'bounty') && trophy(input.serial)) return true;
  return ['list','auction','batchList','bulk','bounty','fillOffer'].includes(action) && includesTrophy(input.copies);
}

// Only cache publicly marked game dealer IDs. Never cache a signed-in
// market response, profile, inventory, or friend list across players.
const dealerIndex=new Map();
function rememberDealers(url,market){
  if(!Array.isArray(market?.listings))return;
  const ids=new Set(dealerIndex.get(url)?.ids);
  for(const row of market.listings)if(row.dealer&&row.seller)ids.add(row.seller);
  dealerIndex.set(url,{ids,until:Date.now()+300000});
}

// The shared save service accepts storage format 7. Older game tabs must still see
// a newer client version so they protect mounted timers and earned-wrapper inventory.
export function translateSnapshot(record,toStorage){
  if(typeof record?.snapshot!=='string')return record;
  const state=JSON.parse(record.snapshot);
  if(toStorage && [8,9].includes(state?.version)){state.collectorFormat=state.version;state.version=7;}
  else if(!toStorage && state?.version===7 && [8,9].includes(state.collectorFormat)){state.version=state.collectorFormat;delete state.collectorFormat;}
  else return record;
  return {...record,snapshot:JSON.stringify(state)};
}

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
  let message = {action:save ? 'read' : 'browse'};
  if(read&&!save&&req.query?.op==='twelveStatus'){
    if(env.preview)return res.status(403).end();
    const issue=req.query.issue;
    if(issue!==undefined&&(typeof issue!=='string'||!/^[1-9][0-9]{0,5}$/.test(issue)))return res.status(400).end();
    message={action:'twelveStatus',input:issue===undefined?{}:{issue:Number(issue)}};
  }
  if(read&&!save&&req.query?.op==='owlLedger'){
    if(env.preview)return res.status(403).end();
    const {subject,edition}=req.query;
    if(typeof subject!=='string'||!/^[a-z0-9-]{1,64}$/.test(subject)||
       typeof edition!=='string'||!/^[a-z0-9]{1,15}$/.test(edition))return res.status(400).end();
    message={action:'owlLedger',input:{subject,edition}};
  }
  if (!read) {
    if (!req.headers['content-type']?.startsWith('application/json')) return res.status(415).end();
    try {
      const raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
      if (!raw || Buffer.byteLength(raw) > 4400000) return res.status(413).end();
      const body = JSON.parse(raw);
      if (save) message = {action:'write', data:translateSnapshot(body,true)};
      else {
        if(env.preview&&['twelveEnter','twelveBuy'].includes(body?.action))return res.status(403).end();
        if (!['twelveEnter','twelveBuy','friendOffers','friendTrade','social','browse','swap','population','postOffer','withdrawOffer','fillOffer','collectOffer','bounty','auction','relist','bid','deliver','seen','interest','batchList','bulk','buy','list','claim','cancel','showcase','profile'].includes(body?.action)) return res.status(400).json({error:'Unknown trade.'});
        if (tradesMonthlyTrophy(body.action,body.input))
          return res.status(400).json({error:'Monthly trophies stay in your collection. Choose another print.'});
        message = {action:body.action, input:body.input, revision:body.revision};
      }
    } catch { return res.status(400).json({error:'Invalid request.'}); }
  }
  const gate = process.env.WIKITCG_EXCHANGE_ACCESS;
  if (!gate) return res.status(503).json({error:'Exchange unavailable.'});
  const headers = {'Content-Type':'application/json', [env.preview ? 'x-wiki-preview' : 'x-wiki-gateway']:gate};
  if (signedIn && message.action!=='owlLedger') headers['x-wiki-session'] = session;
  try {
    const url=edgeRoot+(env.preview?'preview':'live')+'-exchange';
    const signal=AbortSignal.timeout(23000);
    const send=payload=>fetch(url,{
      method:'POST',headers,body:JSON.stringify(payload),signal
    });
    const op=message.action==='social'?message.input?.op:null;
    if(message.action==='profile'){
      const name=displayName(message.input?.name);
      if(!name)return res.status(400).json({error:'Choose a recognizable public name without links or contact details.'});
      message.input={...message.input,name};
    }
    const connect=op==='request'||op==='accept';
    if(connect||(op==='search'&&!(dealerIndex.get(url)?.until>Date.now()))){
      // Check the authenticated caller's actual profile, never a supplied
      // display name. Existing friends can still decline or disconnect.
      const response=await send({action:'browse'});
      if(!response.ok)return res.status(response.status).json({error:'Could not check collector profiles. Try again.'});
      const market=await response.json();
      rememberDealers(url,market);
      if(connect){
        if(!market?.profile||!displayName(market.profiles?.[market.profile]?.name))
          return res.status(400).json({error:'Choose a display name in Friends → My profile first.'});
        if(dealerIndex.get(url)?.ids.has(message.input.id))
          return res.status(400).json({error:'Game dealers cannot receive friend requests.'});
      }
    }
    const result = await send(message);
    if (!result.headers.get('content-type')?.includes('application/json')) throw Error('Exchange unavailable');
    const data=await result.json();
    if(result.ok && message.action==='browse')rememberDealers(url,data);
    if(result.ok && op==='search' && Array.isArray(data?.people)){
      const dealers=dealerIndex.get(url)?.ids;
      data.people=data.people.filter(person=>!dealers?.has(person.id));
    }
    // Avoid transferring the whole collection to a phone on an idle check.
    // Authentication and the authoritative revision check still run upstream.
    if(save && read && result.ok && data?.owner && typeof data.snapshot==='string' &&
       Number.isSafeInteger(data.revision) && req.headers['x-wiki-revision']===String(data.revision)){
      return res.status(200).json({owner:data.owner,revision:data.revision,unchanged:true});
    }
    if(data?.remote)data.remote=translateSnapshot(data.remote,false);
    return res.status(result.status).json(translateSnapshot(data,false));
  } catch { return res.status(503).json({error:'Exchange temporarily unavailable. Your binder stays on this device.'}); }
}
