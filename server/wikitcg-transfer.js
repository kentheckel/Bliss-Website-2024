import {readSnapshot,writeSnapshot,saveBody} from '../supabase/functions/wikitcg-live-exchange/snapshots.js';

// A single approved preview binder can be claimed with its existing password.
// Only a server-reserved destination can receive a snapshot, and only at revision zero.
const service = 'https://odd-atlas-midnight-collection.kentheckel.chatgpt.site';
const token = value => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
const recovery = value => typeof value === 'string' && /^OA(?:-?[0-9a-f]{4}){8}$/i.test(value);

export function approvedTransfer(username) {
  const config = JSON.parse(process.env.WIKITCG_BINDER_TRANSFER || 'null');
  if (!config || typeof username !== 'string' || username.trim().toLowerCase() !== config.username ||
      !config.owner?.startsWith('~preview~') || !token(config.stagingPassword)) return null;
  return config;
}

async function arcade(op, body, session, method = 'POST') {
  const headers = {'Content-Type':'application/json', Origin:service};
  if (session) headers.Authorization = 'Bearer ' + session;
  const response = await fetch(service + '/api/arcade?op=' + op, {
    method, headers, body:body === undefined ? undefined : JSON.stringify(body), signal:AbortSignal.timeout(12000)
  });
  return {status:response.status, data:await response.json()};
}

const fail = (status, error) => ({status, data:{error}});
const unavailable = () => fail(503, 'Your transfer is pending. Sign in again to finish bringing over your binder.');

export async function claimPreviewBinder(config, password) {
  const username = config.username;
  const collector = await arcade('preview-login', {username,password});
  if (collector.status !== 200 || !token(collector.data.session)) {
    return collector.status === 429 ? collector : collector.status === 401
      ? fail(401,'Incorrect username or password.') : unavailable();
  }
  const sourceSession = collector.data.session;
  let stagingSession;
  try {
    const source = await arcade('preview-save', undefined, sourceSession, 'GET');
    if (source.status !== 200 || source.data.owner !== config.owner || !source.data.snapshot) return unavailable();
    const binder = readSnapshot(source.data.snapshot);
    if (!binder.collection || !Number.isSafeInteger(binder.wallet?.cents)) return unavailable();
    if (binder.wallet.marketHold) return fail(409, 'Open the preview exchange to finish your pending trade, then sign in here again.');
    delete binder.wallet.marketStamp;
    const provisional = {username,password:config.stagingPassword};
    let destination = await arcade('register', provisional);
    let code = destination.data.recoveryCode;
    if (destination.status === 409) destination = await arcade('login', provisional);
    if (destination.status === 429) return destination;
    if (destination.status !== 200 || !token(destination.data.session)) return fail(409,'The public account already exists. Sign in with its password or use password recovery.');
    stagingSession = destination.data.session;
    const saved = await arcade('save', undefined, stagingSession, 'GET');
    if (saved.status !== 200 || !saved.data.owner || saved.data.owner.startsWith('~preview~')) return unavailable();
    if (saved.data.revision === 0 && !saved.data.snapshot) {
      const incoming = {owner:saved.data.owner, revision:0, snapshot:writeSnapshot(binder)};
      saveBody(incoming);
      const write = await arcade('save', incoming, stagingSession, 'PUT');
      if (write.status !== 200 || write.data.revision !== 1) return unavailable();
    } else if (saved.data.revision !== 1 || !saved.data.snapshot) {
      return unavailable();
    }
    if (!recovery(code)) {
      const rotated = await arcade('recovery-code', {password:config.stagingPassword}, stagingSession);
      if (rotated.status !== 200 || !recovery(rotated.data.recoveryCode)) return unavailable();
      code = rotated.data.recoveryCode;
    }
    const activated = await arcade('recover', {username,password,recoveryCode:code});
    if (activated.status !== 200 || !recovery(activated.data.recoveryCode)) return unavailable();
    const live = await arcade('login', {username,password});
    if (live.status !== 200 || !token(live.data.session)) return unavailable();
    return {status:200,data:{session:live.data.session, recoveryCode:activated.data.recoveryCode, transferred:true}};
  } finally {
    const cleanups=[arcade('preview-logout', {}, sourceSession)];
    if (stagingSession) cleanups.push(arcade('logout', {}, stagingSession));
    await Promise.allSettled(cleanups);
  }
}
