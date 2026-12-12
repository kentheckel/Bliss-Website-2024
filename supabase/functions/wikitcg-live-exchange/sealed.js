import catalog from './pack-catalog.json' with {type:'json'};

const day = 86400000;
const retailIds = Object.keys(catalog).filter(id => catalog[id].retail && id !== 'midnight')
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
  const count = Object.values(p.stock).reduce((n,v) => n+v,0);
  const elapsed = Math.max(0,at-p.since);
  const minted = Math.min(p.capacity-count,Math.floor(elapsed/interval));
  if (!Number.isSafeInteger(minted) || minted<0) fail('Check your pocket before trading.');
  return {minted, free:p.capacity-count-minted, since:count+minted===p.capacity ? at : Math.min(at,p.since)+minted*interval};
}

export function preparePack(save, action, input, at = Date.now()) {
  const {pack,qty,unit,lot} = input;
  if (!Object.hasOwn(catalog,pack) || !Number.isInteger(qty) || qty<1 || qty>1000) fail('Choose a pack and a whole quantity from 1 to 1,000.');
  const p = save.pocket, view = pocketAt(save,at);
  const command = {pack,qty,unit,lot,at,balance:save.wallet.cents};
  if (action!=='packWithdraw' && (!Number.isInteger(unit) || unit<1 || unit>10000000)) fail('Enter a valid price per pack.');
  if (action==='packList') {
    const stock = (p.stock[pack]||0) + (pack===p.equipped ? view.minted : 0);
    if (stock<qty) fail('There are fewer sealed packs on your shelf now.');
    command.paid = Math.max(0, qty-(stock-(p.purchased?.[pack]||0)));
    return command;
  }
  if (qty>view.free) fail('Make room on your pack shelf or choose fewer packs.');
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
  p.stock[p.equipped]=(p.stock[p.equipped]||0)+view.minted;
  p.since=view.since;
  p.stock[pack]=(p.stock[pack]||0)+delta;
  if (!p.unlocked.includes(pack)) p.unlocked.push(pack);
  (p.purchased??={})[pack]=(p.purchased[pack]||0)+paid;
  // The opening queue is a viewing preference. Only packs still sealed can be listed.
  if (delta<0 && (p.batch?.id===pack || p.openAll?.[pack])) {
    p.batch=null;
    delete p.openAll;
    delete p.openAllPurchased;
  }
}
