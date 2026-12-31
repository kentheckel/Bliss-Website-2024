(() => {
  'use strict';
  const intervals = new Map(window.ODD_PACKS.map(pack => [pack.id,(pack.seconds || 60)*1000]));
  const intervalFor = p => intervals.get(p.equipped) || 60000;
  const legacy=[10,15,25,50,100,250,500,1000];
  const sizes=[5,8,10,15,18,20,22,25];
  const requirements=[0,100,350,1000,3000,6000,10000,15000];
  const kinds=['press','foil','research','time','foundry','observatory','travel'];
  function split(cap,count) {
    return Array.from({length:count},(_,i)=>Math.floor(cap/count)+Number(i<cap%count));
  }
  // Convert the old upgrade step, never truncate inventory or take away a paid slot.
  function migrate(p) {
    if(p.workshop)return p;
    p.capacity=sizes[legacy.indexOf(p.capacity)];
    p.mounts??=[{id:p.equipped,since:p.since}];
    p.workshop={
      machines:p.mounts.map(()=>'press'),levels:{press:1},xp:{},fuel:0,
      limits:split(p.capacity,p.mounts.length),trays:p.mounts.map(()=>[])
    };
    return p;
  }
  function validShop(p){
    const w=p.workshop, n=p.mounts?.length;
    const count=x=>Number.isSafeInteger(x)&&x>=0;
    const slots=a=>Array.isArray(a)&&a.length===n;
    const tiers=(obj,min,max)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.entries(obj).every(([k,v])=>kinds.includes(k)&&count(v)&&v>=min&&v<=max);
    if(!w||!sizes.includes(p.capacity)||!slots(w.machines)||!slots(w.limits)||!slots(w.trays)||
       !tiers(w.levels,1,8)||!tiers(w.xp,0,Number.MAX_SAFE_INTEGER)||!w.levels.press||
       !count(w.fuel)||w.fuel>25||!w.limits.every(count)||w.limits.reduce((a,b)=>a+b,0)>p.capacity||
       !w.machines.every((k,i)=>kinds.includes(k)&&w.levels[k]&&(k==='press'||w.machines.indexOf(k)===i))||
       !w.trays.every(a=>Array.isArray(a)&&a.length<=25))return false;
    const left={...p.stock};
    for(const t of w.trays.flat()){
      if(!t||!known(t.id)||!kinds.includes(t.kind)||!count(t.level)||t.level<1||t.level>8||
         !(left[t.id]>(p.purchased?.[t.id]||0)))return false;
      left[t.id]--;
    }
    return !w.focus||typeof w.focus==='string';
  }
  const unlockAt = {midnight:0,transit:0,nightglass:6,workshop:10,detour:14,nightsignals:16,fossilcabinet:18,instruments:20,desktreasures:22,fieldnotes:24,artsplay:26};
  for (const pack of window.ODD_PACKS) if (pack.atlas) unlockAt[pack.id] = 0;
  const known = id => Object.hasOwn(unlockAt,id);
  function starter(oldInk, oldTime) {
    const midnight = oldInk === undefined ? 3 : Math.max(3,Math.min(9,Math.floor(oldInk)));
    return migrate({ capacity:10, equipped:'midnight', unlocked:['midnight','transit'], stock:{midnight,transit:1}, since:oldTime || Date.now(), batch:null });
  }
  function valid(p) {
    if (!p || !(p.workshop?sizes:legacy).includes(p.capacity) || !Array.isArray(p.unlocked) || !p.unlocked.every(known) ||
      !p.unlocked.includes(p.equipped) || !p.unlocked.includes('midnight') || !p.unlocked.includes('transit') ||
      !Number.isSafeInteger(p.since) || p.since<0 || !p.stock || typeof p.stock!=='object' || Array.isArray(p.stock)) return false;
    if (!Object.entries(p.stock).every(([id,q])=>p.unlocked.includes(id) && Number.isSafeInteger(q) && q>=0) || !Number.isSafeInteger(total(p)) || (!p.workshop&&total(p)>p.capacity)) return false;
    if (p.purchased !== undefined && (!p.purchased || typeof p.purchased !== 'object' || Array.isArray(p.purchased) ||
      !Object.entries(p.purchased).every(([id,q])=>known(id) && Number.isSafeInteger(q) && q>=0 && q<=(p.stock[id]||0)))) return false;
    if (p.openAll !== undefined) {
      const plan = p.openAll;
      if (!plan || typeof plan !== 'object' || Array.isArray(plan) || p.batch) return false;
      const entries = Object.entries(plan);
      if (!entries.length || !entries.every(([id,n])=>p.unlocked.includes(id) && Number.isInteger(n) && n>0 && (p.workshop?n<=(p.stock[id]||0):n<=p.capacity))) return false;
      if (!p.workshop&&entries.reduce((sum,[,n])=>sum+n,0)>p.capacity) return false;
    }
    if (p.openAllPurchased !== undefined) {
      const paid=p.openAllPurchased;
      if (!p.openAll || !paid || typeof paid!=='object' || Array.isArray(paid) ||
        !Object.entries(paid).every(([id,n])=>Object.hasOwn(p.openAll,id) && Number.isInteger(n) && n>0 && n<=p.openAll[id])) return false;
    }
    if(p.mounts!==undefined){
      if(!Array.isArray(p.mounts)||!(p.workshop?[1,2,3]:[2,3]).includes(p.mounts.length)||p.mounts[0]?.id!==p.equipped)return false;
      const ids=new Set();
      for(const m of p.mounts){
        if(m===null)continue;
        if(!m||!p.unlocked.includes(m.id)||m.id.startsWith('ce-')||(!p.workshop&&ids.has(m.id))||!Number.isSafeInteger(m.since)||m.since<0)return false;
        ids.add(m.id);
      }
    }
    if(p.hold && (!p.reservePass || !known(p.hold.id) || !Number.isSafeInteger(p.hold.day)||p.hold.day<0))return false;
    if(p.workshop&&!validShop(p))return false;
    return p.batch===null || (p.batch && p.unlocked.includes(p.batch.id) && [1,2].includes(p.batch.left) && p.stock[p.batch.id]>=p.batch.left);
  }
  function total(p) { return Object.values(p.stock).reduce((a,b)=>a+b,0); }
  function view(p,now=Date.now()) {
    const held=total(p), paid=Object.values(p.purchased||{}).reduce((a,b)=>a+b,0);
    const used=held-paid;
    const limit=p.workshop?.limits.reduce((a,b)=>a+b,0)??p.capacity;
    const seconds=Math.max(0,Math.ceil((p.since+intervalFor(p)-now)/1000));
    return {stock:{...p.stock},total:held,used,paid,limit,full:used>=limit,seconds,mounts:p.mounts};
  }
  // All production now runs in the same locked gear.refill transaction.
  function settle() {}
  // Capacity stops automatic refills only. A claimed booster is free stock,
  // never a purchase or a machine run, even when every tray is paused.
  function addReward(p,id){
    if(!known(id)||!Number.isSafeInteger(total(p)+1))return false;
    if(!p.unlocked.includes(id))p.unlocked.push(id);
    p.stock[id]=(p.stock[id]||0)+1;
    return true;
  }
  function nextUpgrade(p) {
    const i=sizes.indexOf(p.capacity)+1;
    return i<sizes.length ? {capacity:sizes[i], requirement:requirements[i]} : null;
  }
  window.OddPocket={starter,migrate,split,valid,view,settle,addReward,nextUpgrade,unlockAt};
})();
