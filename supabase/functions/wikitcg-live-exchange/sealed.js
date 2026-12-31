import catalog from './pack-catalog.json' with {type:'json'};

const day = 86400000;
// Open Stacks sells directly in the booster shop. Keep the limited
// exchange rotation stable while still accepting these packs in listings.
const retailIds = Object.keys(catalog).filter(id => catalog[id].retail && id !== 'midnight' && !id.startsWith('folio-'))
  .sort((a,b) => catalog[b].unit - catalog[a].unit || a.localeCompare(b));
const lanes = {monthly:retailIds.slice(0,12).sort(), weekly:retailIds.slice(12,44).sort(), daily:retailIds.slice(44).sort()};
const packActions = new Set(['packBrowse','packRetail','packList','packBuy','packWithdraw']);
export const isPackAction = action => packActions.has(action);
const fail = message => { throw new RangeError(message); };

export function rotation(at = Date.now()) {
  const today = Math.floor(at/day), date = new Date(at);
  const month = date.getUTCFullYear()*12 + date.getUTCMonth();
  const monday = today - (date.getUTCDay()+6)%7;
  const terms = [
    ['daily',today,5,80,(today+1)*day],
    ['weekly',Math.floor((monday+3)/7),4,120,(monday+7)*day],
    ['monthly',month,2,160,Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,1)]
  ];
  return terms.flatMap(([cadence,period,count,limit,ends]) => {
    const pool = lanes[cadence];
    const selected = Array.from({length:count}, (_,i) => pool[(period*count+i)%pool.length]);
    if (cadence === 'daily') selected.unshift('midnight');
    return selected.map(pack => ({pack,cadence,limit,ends,unit:catalog[pack].unit}));
  });
}

function pocketAt(save, at) {
  const p = save.pocket, interval = catalog[p?.equipped]?.seconds*1000;
  if (!p?.stock || !p.unlocked?.includes(p.equipped) || !interval) fail('Sync your pack pocket before trading.');
  const validCount=n=>Number.isSafeInteger(n)&&n>=0;
  if (!validCount(p.since) || !validCount(p.capacity) || !p.capacity ||
      !Object.values(p.stock).every(validCount)) fail('Check your pocket before trading.');
  const count = Object.values(p.stock).reduce((n,v) => n+v,0);
  if (!Number.isSafeInteger(count)) fail('Check your pocket before trading.');
  // Mounted timers are settled by the game. Applying an independent legacy
  // timer here could duplicate production and discard Workshop bonuses.
  if (p.mounts || p.workshop) return {count,minted:0,since:p.since};
  const elapsed = Math.max(0,at-p.since);
  const minted = Math.min(Math.max(0,p.capacity-count),Math.floor(elapsed/interval));
  if (!validCount(minted)) fail('Check your pocket before trading.');
  return {count:count+minted, minted, since:count+minted>=p.capacity ? at : Math.min(at,p.since)+minted*interval};
}

// A listing can transfer ordinary wrappers and their purchase provenance.
// Machine output stays with its tray until opened, including when the owner
// buys or lists ordinary copies of the same wrapper.
function inventory(p,pack,view) {
  const stock=(p.stock[pack]??0)+(pack===p.equipped?view.minted:0);
  const paid=p.purchased?.[pack]??0;
  const trays=p.workshop?p.workshop.trays:[];
  if (!Array.isArray(trays) || !trays.every(Array.isArray)) fail('Check your Workshop before trading.');
  const reserved=trays.flat().filter(item=>item?.id===pack).length;
  if (!Number.isSafeInteger(stock) || !Number.isSafeInteger(paid) || paid<0 || paid+reserved>stock)
    fail('Check your pocket before trading.');
  return {stock,paid,reserved};
}

export function preparePack(save, action, input, at = Date.now()) {
  const {pack,qty,unit,lot} = input;
  if (!Object.hasOwn(catalog,pack) || !Number.isInteger(qty) || qty<1 || qty>1000) fail('Choose a pack and a whole quantity from 1 to 1,000.');
  const p = save.pocket, view = pocketAt(save,at);
  const {stock,paid,reserved}=inventory(p,pack,view);
  const command = {pack,qty,unit,lot,at,balance:save.wallet.cents};
  if (action!=='packWithdraw' && (!Number.isInteger(unit) || unit<1 || unit>10000000)) fail('Enter a valid price per pack.');
  if (action==='packList') {
    if (stock<qty) fail('There are fewer sealed packs on your shelf now.');
    if (stock-reserved<qty) fail('Open Workshop packs in your own pack room. Only ordinary packs can be listed.');
    command.paid = Math.max(0,qty-(stock-reserved-paid));
    return command;
  }
  if (!Number.isSafeInteger(view.count+qty)) fail('Check your pocket before trading.');
  // Old clients reject saves above capacity. Wait for the game to migrate that
  // pocket before issuing an over-limit receipt from the exchange.
  if (!p.workshop && view.count+qty>p.capacity) fail('Open the updated pack room and sync before exceeding the old limit.');
  if (action==='packRetail') {
    const offer = rotation(at).find(row => row.pack===pack);
    if (!offer || offer.ends!==input.ends) fail('This shop rotation has changed.');
    if (qty!==1 && qty!==20) fail('Choose a single booster or a box of 20.');
    if (offer.unit!==unit || catalog[pack].mountFirst && !p.unlocked.includes(pack)) fail('Review this pack in the booster shop.');
    command.offer=offer;
    command.total=unit*(qty===20?17:1);
  } else {
    if (typeof lot!=='string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(lot)) fail('Choose an active pack listing.');
    command.total=action==='packBuy' ? qty*unit : 0;
  }
  if (command.total>command.balance) fail('You need more game cash for these packs.');
  return command;
}

export function applyPack(save, effect) {
  const {pack,delta,paid,at} = effect;
  const p = save.pocket, view = pocketAt(save,at);
  const before=inventory(p,pack,view);
  const remaining=before.stock+delta, purchased=before.paid+paid;
  if (!Number.isSafeInteger(remaining) || !Number.isSafeInteger(purchased) ||
      purchased<0 || purchased+before.reserved>remaining) fail('Review the sealed pack inventory.');
  if (view.minted) p.stock[p.equipped]=(p.stock[p.equipped]||0)+view.minted;
  p.since=view.since;
  p.stock[pack]=remaining;
  if (!p.unlocked.includes(pack)) p.unlocked.push(pack);
  (p.purchased??={})[pack]=purchased;
  // The opening queue is a viewing preference. Only packs still sealed can be listed.
  if (delta<0 && (p.batch?.id===pack || p.openAll?.[pack])) {
    p.batch=null;
    delete p.openAll;
    delete p.openAllPurchased;
  }
}
