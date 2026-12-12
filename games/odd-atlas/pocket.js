(() => {
  'use strict';
  const intervals = new Map(window.ODD_PACKS.map(pack => [pack.id,(pack.seconds || 60)*1000]));
  const intervalFor = p => intervals.get(p.equipped) || 60000;
  const sizes = [10,15,25,50,100,250,500,1000];
  const requirements = [0,12,60,300,1000,3000,7000,15000];
  const unlockAt = {midnight:0,transit:0,nightglass:6,workshop:10,detour:14,nightsignals:16,fossilcabinet:18,instruments:20,desktreasures:22,fieldnotes:24,artsplay:26};
  for (const pack of window.ODD_PACKS) if (pack.atlas) unlockAt[pack.id] = 0;
  const known = id => Object.hasOwn(unlockAt,id);
  function starter(oldInk, oldTime) {
    const midnight = oldInk === undefined ? 3 : Math.max(3,Math.min(9,Math.floor(oldInk)));
    return { capacity:10, equipped:'midnight', unlocked:['midnight','transit'], stock:{midnight,transit:1}, since:oldTime || Date.now(), batch:null };
  }
  function valid(p) {
    if (!p || !sizes.includes(p.capacity) || !Array.isArray(p.unlocked) || !p.unlocked.every(known) ||
      !p.unlocked.includes(p.equipped) || !p.unlocked.includes('midnight') || !p.unlocked.includes('transit') ||
      !Number.isSafeInteger(p.since) || p.since<0 || !p.stock || typeof p.stock!=='object' || Array.isArray(p.stock)) return false;
    if (!Object.entries(p.stock).every(([id,q])=>p.unlocked.includes(id) && Number.isSafeInteger(q) && q>=0) || total(p)>p.capacity) return false;
    if (p.purchased !== undefined && (!p.purchased || typeof p.purchased !== 'object' || Array.isArray(p.purchased) ||
      !Object.entries(p.purchased).every(([id,q])=>known(id) && Number.isSafeInteger(q) && q>=0 && q<=(p.stock[id]||0)))) return false;
    if (p.openAll !== undefined) {
      const plan = p.openAll;
      if (!plan || typeof plan !== 'object' || Array.isArray(plan) || p.batch) return false;
      const entries = Object.entries(plan);
      if (!entries.length || !entries.every(([id,n])=>p.unlocked.includes(id) && Number.isInteger(n) && n>0 && n<=p.capacity)) return false;
      if (entries.reduce((sum,[,n])=>sum+n,0)>p.capacity) return false;
    }
    if (p.openAllPurchased !== undefined) {
      const paid=p.openAllPurchased;
      if (!p.openAll || !paid || typeof paid!=='object' || Array.isArray(paid) ||
        !Object.entries(paid).every(([id,n])=>Object.hasOwn(p.openAll,id) && Number.isInteger(n) && n>0 && n<=p.openAll[id])) return false;
    }
    if(p.mounts!==undefined){
      if(!Array.isArray(p.mounts)||![2,3].includes(p.mounts.length)||p.mounts[0]?.id!==p.equipped)return false;
      const ids=new Set();
      for(const m of p.mounts){
        if(m===null)continue;
        if(!m||!p.unlocked.includes(m.id)||m.id.startsWith('ce-')||ids.has(m.id)||!Number.isSafeInteger(m.since)||m.since<0)return false;
        ids.add(m.id);
      }
    }
    if(p.hold && (!p.reservePass || !known(p.hold.id) || !Number.isSafeInteger(p.hold.day)||p.hold.day<0))return false;
    return p.batch===null || (p.batch && p.unlocked.includes(p.batch.id) && [1,2].includes(p.batch.left) && p.stock[p.batch.id]>=p.batch.left);
  }
  function total(p) { return Object.values(p.stock).reduce((a,b)=>a+b,0); }
  function view(p,now=Date.now()) {
    const oldTotal=total(p);
    if(p.mounts)return {stock:{...p.stock},total:oldTotal,full:oldTotal===p.capacity,seconds:Math.max(0,Math.ceil((p.mounts[0].since+intervalFor(p)-now)/1000))};
    const interval=intervalFor(p), elapsed=Math.max(0,now-p.since);
    const ready=Math.min(p.capacity-oldTotal,Math.floor(elapsed/interval));
    const stock={...p.stock,[p.equipped]:(p.stock[p.equipped]||0)+ready};
    return {stock,total:oldTotal+ready, full:oldTotal+ready===p.capacity, seconds:Math.ceil((interval-elapsed%interval)/1000)};
  }
  function settle(p,now=Date.now()) {
    if(p.mounts)return;
    const v=view(p,now), ready=v.total-total(p);
    p.stock=v.stock;
    p.since=v.full ? now : Math.min(now,p.since)+ready*intervalFor(p);
  }
  function nextUpgrade(p) {
    const i=sizes.indexOf(p.capacity)+1;
    return i<sizes.length ? {capacity:sizes[i], requirement:requirements[i]} : null;
  }
  window.OddPocket={starter,valid,view,settle,nextUpgrade,unlockAt};
})();
