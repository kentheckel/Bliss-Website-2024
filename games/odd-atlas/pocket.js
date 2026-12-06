(() => {
  'use strict';
  const interval = 60000;
  const sizes = [10,15,25,50,100,250,500,1000];
  const requirements = [0,2,8,18,40,90,180,350];
  const unlockAt = {midnight:0,transit:0,nightglass:6,workshop:10,detour:14,nightsignals:16,fossilcabinet:18,instruments:20,desktreasures:22,fieldnotes:24,artsplay:26};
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
    return p.batch===null || (p.batch && p.unlocked.includes(p.batch.id) && [1,2].includes(p.batch.left) && p.stock[p.batch.id]>=p.batch.left);
  }
  function total(p) { return Object.values(p.stock).reduce((a,b)=>a+b,0); }
  function view(p,now=Date.now()) {
    const oldTotal=total(p);
    const elapsed=Math.max(0,now-p.since);
    const ready=Math.min(p.capacity-oldTotal,Math.floor(elapsed/interval));
    const stock={...p.stock,[p.equipped]:(p.stock[p.equipped]||0)+ready};
    return {stock,total:oldTotal+ready, full:oldTotal+ready===p.capacity, seconds:Math.ceil((interval-elapsed%interval)/1000)};
  }
  function settle(p,now=Date.now()) {
    const v=view(p,now), ready=v.total-total(p);
    p.stock=v.stock;
    p.since=v.full ? now : Math.min(now,p.since)+ready*interval;
  }
  function nextUpgrade(p) {
    const i=sizes.indexOf(p.capacity)+1;
    return i<sizes.length ? {capacity:sizes[i], requirement:requirements[i]} : null;
  }
  window.OddPocket={starter,valid,view,settle,nextUpgrade,unlockAt};
})();
