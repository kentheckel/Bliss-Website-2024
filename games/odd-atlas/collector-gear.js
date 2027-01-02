window.createCollectorGear=function({state,pocket,packs,pools,editionChance,editions,decks,change,owned}){
  const day=()=>Math.floor(Date.now()/86400000);
  // Category browsing must not change the issued machine rotations.
  const circuits=editions.filter(p=>!p.folio&&
    (p.merchTopic==='World Atlas'||/Japan in Maps|Explorers & Travelers/.test(p.title)));
  const destination=(at=Date.now())=>circuits[Math.floor((at/86400000+3)/7)%circuits.length];
  const theme=()=>destination().title;
  const specs={
    press:{name:'Printing Press',price:0,min:0,hours:0,info:'Pick any eligible wrapper in the booster shop. Each press runs a different design.'},
    foil:{name:'Foil Press',price:7500,min:100,hours:3,info:'Choose a wrapper. A 25% chance to upgrade one Standard to a foil, sometimes a special Full Art when eligible.'},
    research:{name:'Research Station',price:15000,min:300,hours:6,info:'Pick a binder. The station finds wrappers with the best odds for its empty pockets. No guaranteed pulls.'},
    travel:{name:'Traveling Press',price:20000,min:500,hours:6,info:'Print the weekly destination and collect its passport stamp. A new stop every Monday UTC.'},
    foundry:{name:'The Foundry',price:30000,min:750,hours:4,info:'Recycle 10 loose duplicates for one mystery run. Half of runs upgrade a Standard to foil. No automatic recycling.'},
    time:{name:'Time Machine',price:50000,min:1250,hours:12,info:'Recover an earlier weekly issue or a history pack, even when it’s off the shelf.'},
    observatory:{name:'Observatory',price:75000,min:1800,hours:24,info:'One mystery wrapper per day from across the atlas. A Standard turns holographic if available.'}
  };
  const rules={
    second:{title:'Second machine',price:15000,packs:300,decks:5},
    third:{title:'Third machine',price:150000,packs:3000,decks:50},
    reserve:{title:'Reservation pass',price:500,packs:12,decks:0}
  };
  const installed=(k,b)=>k==='reserve'?b.reservePass:b.mounts.length>=(k==='second'?2:3);
  const honors=()=>Object.keys(state.wallet.deckHonors||{}).filter(k=>decks.has(k)&&!decks.get(k).campaign).length;
  function unlock(k){
    return change(b=>{
      const r=rules[k];
      if(!Object.hasOwn(rules,k)||installed(k,b)||state.packsOpened<r.packs||honors()<r.decks||state.wallet.cents<r.price)return false;
      if(k==='reserve')b.reservePass=true;
      else{
        if(k==='third'&&b.mounts.length!==2)return false;
        const w=b.workshop;
        b.mounts.push(null);w.machines.push('press');w.trays.push([]);
        w.limits=pocket.split(pocket.view(b).limit,b.mounts.length);
      }
      state.wallet.cents-=r.price;return true;
    });
  }
  const expand=()=>change(b=>{
    const next=pocket.nextUpgrade(b);
    if(!next||state.packsOpened<next.requirement)return false;
    if(pocket.view(b).limit===b.capacity)b.workshop.limits=pocket.split(next.capacity,b.mounts.length);
    b.capacity=next.capacity;return true;
  });
  const allocate=limits=>change(b=>{
    if(!Array.isArray(limits)||limits.length!==b.mounts.length||!limits.every(x=>Number.isInteger(x)&&x>=0)||
       limits.reduce((a,x)=>a+x,0)>b.capacity)return false;
    limits.forEach((x,i)=>{if(b.mounts[i]&&x>b.workshop.limits[i]&&b.workshop.trays[i].length>=b.workshop.limits[i])b.mounts[i].since=Date.now();});
    b.since=b.mounts[0].since;b.workshop.limits=limits.slice();return true;
  });
  const mastery=[0,10,25,50,100,200,350,500];
  const prices=[0,2500,7500,15000,30000,50000,100000,250000];
  const speed=level=>[0,0,3,5,7,9,11,13,15][level];
  function offer(kind){
    const spec=specs[kind], w=state.pocket.workshop, level=w.levels[kind]||0;
    if(!Object.hasOwn(specs,kind)||level>=8)return null;
    const price=level?prices[level]:spec.price, count=level?w.xp[kind]||0:state.packsOpened, min=level?mastery[level]:spec.min;
    return {level,price,count,min,ready:count>=min&&state.wallet.cents>=price};
  }
  const build=(kind,expected)=>change(b=>{
    const o=offer(kind);
    if(!o?.ready||expected!==o.level)return false;
    state.wallet.cents-=o.price;
    b.workshop.levels[kind]=o.level+1;return true;
  });
  const style=value=>change(b=>{
    if(!(b.workshop.levels.foil>=4)||!['motion','material','any'].includes(value))return false;
    b.workshop.style=value;return true;
  });
  const manual=k=>k==='press'||k==='foil';
  function assign(b,i,kind,id,focus){
    const w=b.workshop,m=b.mounts[i];
    if(!Number.isInteger(i)||i<0||i>=b.mounts.length||!Object.hasOwn(specs,kind)||!w.levels[kind]||
       kind!=='press'&&w.machines.some((k,j)=>j!==i&&k===kind))return false;
    if(kind==='research'&&(!decks.has(focus)||decks.get(focus).campaign||!research(focus).length))return false;
    if(!manual(kind))id='midnight'; // Compatibility anchor, actual pack chosen at completion.
    const p=packs.get(id);
    if(!p||p.collectorBase)return false;
    const canonical=id=>window.OddMerch.canonical(id)?.id||id;
    if(manual(kind)&&b.mounts.some((slot,j)=>slot&&j!==i&&manual(w.machines[j])&&canonical(slot.id)===canonical(id)))return false;
    if(!b.unlocked.includes(id)){
      if(window.ODD_CARDS.filter(c=>owned(c.id)).length<pocket.unlockAt[id])return false;
      b.unlocked.push(id);
    }
    if(m?.id===id&&kind===w.machines[i]&&(kind!=='research'||focus===w.focus))return true;
    w.machines[i]=kind;
    if(kind==='research')w.focus=focus;
    b.mounts[i]={id,since:Date.now()};
    if(!i){b.equipped=id;b.since=b.mounts[i].since;}
    return true;
  }
  const install=(i,k,id,key)=>change(b=>assign(b,i,k,id,key));
  const mount=(id,i,review)=>change(b=>{
    const kind=b.workshop.machines[i];
    if(review&&(review.previous!==b.mounts[i]?.id||review.kind!==kind||!b.workshop.limits[i]))return false;
    return manual(kind)&&assign(b,i,kind,id);
  });
  const ms=p=>(p.seconds||60)*1000;
  function interval(b,i){
    const k=b.workshop.machines[i],level=b.workshop.levels[k];
    const base=Math.max(specs[k].hours*3600000,manual(k)?ms(packs.get(b.mounts[i].id)):0);
    // Daily astronomy stays daily. Other presses have at most a 15% time discount.
    return k==='observatory'?base:Math.round(base*(100-speed(level))/100);
  }
  const nowReady=m=>{
    const b=state.pocket,i=b.mounts.indexOf(m);
    return Math.max(0,Math.ceil((m.since+(i<0?ms(packs.get(m.id)):interval(b,i))-Date.now())/1000));
  };
  const pool=editions.filter(p=>p.atlas&&p.cost>0&&ms(p)<=86400000);
  const rotation=pool.filter(p=>!p.folio);
  const history=rotation.filter(p=>(p.weeklyIssue||p.merchTopic==='History')&&ms(p)<=43200000);
  const scrap=rotation.filter(p=>p.pocketSeries||p.merchTopic==='Everyday Life');
  function research(key,filing=window.WikiFiling.index(state)){
    const deck=decks.get(key);
    if(!deck)return [];
    const targets=new Map();
    for(const card of deck.cards)if(!filing.slot(deck,card)){
      for(const id of window.WikiFiling.subjects(deck,card))targets.set(id,card);
    }
    if(!targets.size)return [];
    return editions.filter(p=>ms(p)<=21600000&&(p.atlas||state.pocket.unlocked.includes(p.id)))
      .map(p=>({p,score:pools.get(p.id).reduce((n,c)=>n+(targets.has(c.id)?editionChance(p.id,targets.get(c.id)):0),0)}))
      .filter(r=>r.score>0).sort((a,b)=>b.score-a.score).map(r=>r.p);
  }
  function researchChoices(key,filing){
    const level=state.pocket.workshop.levels.research||1;
    return research(key,filing).slice(0,Math.max(1,5-level));
  }
  const pickOne=rows=>rows[Math.floor(Math.random()*rows.length)];
  function output(b,i,at,targets){
    const w=b.workshop,k=w.machines[i];
    if(manual(k))return packs.get(b.mounts[i].id);
    if(k==='travel')return destination(at);
    if(k==='research')return pickOne(targets);
    if(k==='foundry')return pickOne(scrap.filter(p=>ms(p)<=14400000));
    if(k==='time')return pickOne(history);
    return pickOne(pool);
  }
  function running(b,i){
    const w=b.workshop;
    return b.mounts[i]&&w.limits[i]>w.trays[i].length&&(w.machines[i]!=='foundry'||w.fuel>0);
  }
  // A completed or temporarily unavailable checklist should not clone a
  // large save once per second. Retry after a minute or on a new assignment.
  let idleTarget='',retryAt=0;
  function scheduled(b,i){
    return running(b,i)&&(b.workshop.machines[i]!=='research'||
      b.workshop.focus!==idleTarget||Date.now()>=retryAt);
  }
  function refill(){
    const due=b=>!pocket.view(b).full&&b.mounts.some((m,i)=>scheduled(b,i)&&!nowReady(m));
    if(!due(state.pocket))return false;
    return change(b=>{
      const w=b.workshop,now=Date.now();
      const jobs=b.mounts.flatMap((m,i)=>scheduled(b,i)?[{m,i,d:interval(b,i)}]:[]);
      let added=0,targets;
      const v=pocket.view(b);
      while(jobs.length&&added<v.limit-v.used){
        jobs.sort((a,z)=>(a.m.since+a.d)-(z.m.since+z.d));
        const {m,i,d}=jobs[0], at=m.since+d, kind=w.machines[i];
        if(at>now)break;
        if(kind==='research'){
          targets??=researchChoices(w.focus);
          if(!targets.length){idleTarget=w.focus;retryAt=now+60000;}
        }
        const pack=output(b,i,at,targets);
        if(!pack){jobs.shift();continue;}
        const id=pack.id;
        if(!b.unlocked.includes(id))b.unlocked.push(id);
        b.stock[id]=(b.stock[id]||0)+1;
        w.trays[i].push({id,kind,level:w.levels[kind],style:w.style||'any'});
        w.xp[kind]=(w.xp[kind]||0)+1;
        if(kind==='foundry')w.fuel--;
        added++;m.since=at;
        if(!running(b,i))jobs.shift();
      }
      b.since=b.mounts[0].since;
      return added>0;
    });
  }
  // Trays contain a subset of free stock. Paid copies of the same wrapper come last.
  function take(b,id){
    const w=b.workshop,full=pocket.view(b).full;
    let source;
    w.trays.forEach((tray,i)=>{
      const j=tray.findIndex(t=>t.id===id),blocked=tray.length>=w.limits[i];
      if(!source&&j>=0)source=tray.splice(j,1)[0];
      if(b.mounts[i]&&(full||blocked)&&running(b,i)){
        const m=b.mounts[i];m.since=Math.max(m.since,Date.now()-interval(b,i));
      }
    });
    b.since=b.mounts[0].since;
    if(source?.kind==='travel')(w.stamps??={})[id]=true;
    return source;
  }
  function candidates(){
    const filed=window.WikiFiling.index(state).bySerial, out=[];
    for(const c of window.ODD_CARDS){
      const copies=state.collection[c.id];
      const price=window.OddExchange.price(c,'Standard');
      if(!copies||copies.Standard<2||!price||price>4)continue;
      const grades=copies.prints?.Standard||[], ids=copies.serials?.Standard||[];
      const n=grades.length-(copies.purchased?.Standard||0);
      const loose=[];
      for(let i=0;i<n;i++){
        const serial=ids[i];
        if(!serial||serial.length!==20||grades[i]<50000||grades[i]>950000||filed.has(serial)||state.story.printStars?.[serial]||
          window.WikiPrintTreatment(c.id,'Standard',grades[i],serial))continue;
        loose.push({id:c.id,title:c.title,serial,grade:grades[i]});
      }
      out.push(...loose.sort((a,z)=>z.grade-a.grade).slice(0,copies.Standard-1));
      if(out.length>=10)break;
    }
    return out.slice(0,10);
  }
  const recycle=serials=>change(b=>{
    const w=b.workshop,i=w.machines.indexOf('foundry');
    if(i<0||w.fuel>=25||serials.length!==10)return false;
    const copies=candidates();
    if(copies.length!==10||copies.some((c,j)=>c.serial!==serials[j]))return false;
    for(const {id,serial} of copies){
      const c=state.collection[id],index=c.serials.Standard.indexOf(serial);
      c.serials.Standard.splice(index,1);c.prints.Standard.splice(index,1);c.Standard--;
    }
    if(state.story.myPackPrints)state.story.myPackPrints=state.story.myPackPrints.filter(s=>!serials.includes(s));
    if(!w.fuel)b.mounts[i].since=Date.now();
    w.fuel++;b.since=b.mounts[0].since;return true;
  });
  const counterPool=editions.filter(p=>p.atlas&&p.cost>0&&!p.weeklyIssue&&!p.folio).sort((a,b)=>a.id.localeCompare(b.id));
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
      if((d!==day()&&held(b)?.day!==d)||state.wallet.cents<offer.price)return false;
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
    packs.set(id,{...p,id,collectorBase:p.id,title:p.title+' · Collector’s Edition',art:window.WikiWrappers.cover('collector-edition'),description:'Seven regular subject pulls. One guaranteed Collector Foil.'});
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
    const keys=new Set(Array.isArray(key)?key:[key]);
    return change(b=>{
      const earned=rewards().filter(d=>keys.has(d.rewardKey));
      if(!earned.length||earned.length!==keys.size)return false;
      for(const deck of earned){
        if(!pocket.addReward(b,booster(deck).id))return false;
        state.wallet.deckHonors[deck.rewardKey].booster=true;
      }
      return true;
    });
  }
  return {specs,speed,offer,build,install,expand,allocate,honors,style,candidates,recycle,take,research,researchChoices,interval,rules,installed,unlock,theme,mount,refill,nowReady,pick,held,counter,qualifies,rewards,booster,claim,
    caseSize:n=>Math.min(12,3+3*Math.floor(n/3)),offerSlots:n=>[20,75,200].filter(x=>n>=x).length,pack:id=>packs.get(id)};
};
