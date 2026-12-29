window.createCollectorGear=function({state,pocket,packs,pools,editions,decks,change,owned}){
  const day=()=>Math.floor(Date.now()/86400000);
  const aisles=[...new Set(editions.map(p=>p.merchTopic))].sort();
  const theme=()=>aisles[Math.floor((day()+3)/7)%aisles.length];
  const nowReady=m=>Math.max(0,Math.ceil((m.since+(packs.get(m.id).seconds||60)*1000-Date.now())/1000));
  const rules={
    second:{title:'Second pack mount',price:2500,packs:25,decks:0},
    third:{title:'Weekly specialty mount',price:15000,packs:150,decks:5},
    reserve:{title:'Reservation pass',price:500,packs:12,decks:0}
  };
  const installed=(k,b)=>k==='reserve'?b.reservePass:k==='second'?!!b.mounts:b.mounts?.length===3;
  function unlock(k){
    return change(b=>{
      const r=rules[k];
      if(!r||installed(k,b)||state.packsOpened<r.packs||Object.keys(state.wallet.deckHonors||{}).length<r.decks||state.wallet.cents<r.price)return false;
      if(k==='reserve')b.reservePass=true;
      else if(k==='second'){pocket.settle(b);b.mounts=[{id:b.equipped,since:b.since},null];}
      else if(b.mounts?.length===2)b.mounts.push(null);
      else return false;
      state.wallet.cents-=r.price;return true;
    });
  }
  function mount(id,i){
    return change(b=>{
      const p=packs.get(id),m=b.mounts?.[i];
      if(!b.mounts||!p||p.collectorBase||!Number.isInteger(i)||i<0||i>=b.mounts.length||(i===2&&p.merchTopic!==theme()))return false;
      const canonical=id=>window.OddMerch.canonical(id)?.id||id;
      if(b.mounts.some((slot,j)=>slot&&j!==i&&canonical(slot.id)===canonical(id)))return false;
      if(m?.id===id)return true;
      if(m&&!nowReady(m))return false;
      if(!b.unlocked.includes(id)){
        if(window.ODD_CARDS.filter(c=>owned(c.id)).length<pocket.unlockAt[id])return false;
        b.unlocked.push(id);
      }
      b.mounts[i]={id,since:Date.now()};
      if(i===0){b.equipped=id;b.since=b.mounts[i].since;}
      return true;
    });
  }
  function refill() {
    const due=b=>b.mounts?.some(m=>m && !nowReady(m)) && !pocket.view(b).full;
    if(!due(state.pocket))return false;
    return change(b=>{
      if(!due(b))return false;
      const now=Date.now();
      const timers=b.mounts.flatMap((m,i)=>m?[{m,i,interval:(packs.get(m.id).seconds||60)*1000}]:[]);
      let remaining=b.capacity-pocket.view(b).total;
      while(remaining>0){
        timers.sort((a,z)=>(a.m.since+a.interval)-(z.m.since+z.interval));
        const t=timers[0];
        if(!t || t.m.since+t.interval>now)break;
        b.stock[t.m.id]=(b.stock[t.m.id]||0)+1;
        remaining--;
        t.m.since+=t.interval;
        if(t.i===2 && packs.get(t.m.id).merchTopic!==theme()){
          b.mounts[2]=null;
          timers.shift();
        }
      }
      // A full rack may hold one finished wrapper per mount, without banking unlimited refills.
      if(!remaining)for(const t of timers)t.m.since=Math.max(t.m.since,now-t.interval);
      b.since=b.mounts[0].since;
      return true;
    });
  }
  const counterPool=editions.filter(p=>p.atlas&&p.cost>0&&!p.weeklyIssue).sort((a,b)=>a.id.localeCompare(b.id));
  function pick(d=day()){
    const pack=counterPool[d%counterPool.length];
    return {pack,day:d,price:Math.max(1,Math.round(window.OddExchange.buyPrice(pack)*.8))};
  }
  const held=b=>b.hold&&[day(),day()-1].includes(b.hold.day)&&pick(b.hold.day).pack.id===b.hold.id?pick(b.hold.day):null;
  function counter(id,d,reserve){
    return change(b=>{
      if(!Number.isInteger(d)||d<0||d>day())return false;
      const offer=pick(d);
      if(offer.pack.id!==id||b.counterDay===d)return false;
      if(reserve){
        if(!b.reservePass||held(b)||d!==day())return false;
        b.hold={id,day:d};return true;
      }
      if((d!==day()&&held(b)?.day!==d)||pocket.view(b).full||state.wallet.cents<offer.price)return false;
      pocket.settle(b);
      if(!b.unlocked.includes(id))b.unlocked.push(id);
      b.stock[id]=(b.stock[id]||0)+1;
      const paid=b.purchased??={};paid[id]=(paid[id]||0)+1;
      state.wallet.cents-=offer.price;b.counterDay=Math.max(d,b.counterDay??-1);
      if(b.hold?.day===d)delete b.hold;
      return true;
    });
  }
  const qualifies=d=>!!d&&!d.campaign&&d.cards.length>=30;
  const rewards=()=>Object.keys(state.wallet.deckHonors||{}).map(k=>decks.get(k)).filter(d=>qualifies(d)&&!state.wallet.deckHonors[d.rewardKey].booster);
  for(const p of editions){
    const id='ce-'+p.id;
    packs.set(id,{...p,id,collectorBase:p.id,title:p.title+' · Collector’s Edition',art:'assets/packs/collector-edition.svg',description:'Seven regular subject pulls. One guaranteed Collector Foil.'});
    pools.set(id,pools.get(p.id));pocket.unlockAt[id]=0;
  }
  const matches=new Map();
  function booster(deck){
    if(!matches.has(deck.rewardKey)){
      const members=new Set(deck.cards.map(c=>c.canonicalId||c.id));
      let best=editions[0],score=-1;
      for(const p of editions){
        const pool=pools.get(p.id),fit=pool.reduce((n,c)=>n+Number(members.has(c.canonicalId||c.id)),0)/Math.sqrt(pool.length);
        if(fit>score){score=fit;best=p;}
      }
      matches.set(deck.rewardKey,'ce-'+best.id);
    }
    return packs.get(matches.get(deck.rewardKey));
  }
  function claim(key){
    return change(b=>{
      const deck=rewards().find(d=>d.rewardKey===key);
      if(!deck||pocket.view(b).full)return false;
      pocket.settle(b);
      const id=booster(deck).id;
      if(!b.unlocked.includes(id))b.unlocked.push(id);
      b.stock[id]=(b.stock[id]||0)+1;state.wallet.deckHonors[key].booster=true;return true;
    });
  }
  return {rules,installed,unlock,theme,mount,refill,nowReady,pick,held,counter,qualifies,rewards,booster,claim,
    caseSize:n=>Math.min(12,3+3*Math.floor(n/3)),offerSlots:n=>[20,75,200].filter(x=>n>=x).length,pack:id=>packs.get(id)};
};
