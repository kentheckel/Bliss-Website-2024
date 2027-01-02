(() => {
  'use strict';
  const engine=window.OddEngine, exchange=window.OddExchange, merch=window.OddMerch;
  const cash=exchange.cash;
  const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const minutes=seconds=>seconds>=3600 ? (seconds/3600)+' hr' : seconds>=60 ? (seconds/60)+' min' : seconds+' sec';
  const time=pack=>minutes(pack.seconds||60);
  const wrap=(pack,loading='lazy')=>'<img class="market-wrapper" src="./'+esc(pack.art)+'" alt="" loading="'+loading+'" draggable="false">';
  const hues=[['#e0c698','#795136'],['#9cbdb3','#34545b'],['#cdb5c6','#735778'],['#e7ad89','#834c3a'],['#aebbd7','#465874'],['#c7c89b','#585c3e']];
  function displayBox(pack,loading='lazy'){
    return '<span class="market-box">'+wrap(pack,loading)+wrap(pack,loading)+wrap(pack,loading)+'<span class="market-carton"><small>WikiTCG</small><strong>20 boosters</strong></span></span>';
  }
  function ink(pack){
    const hash=Array.from(merch.topic(pack)).reduce((h,c)=>Math.imul(h,31)+c.charCodeAt(0)|0,0);
    const [light,dark]=hues[Math.abs(hash)%hues.length];
    return '--shop-paper:'+light+';--shop-ink:'+dark;
  }

  // Only the department is remembered per player on this device. Queries
  // and scroll positions live for one visit and never enter a cloud save.
  const shopKey=()=>window.OddAccount.storageKey+'.shop';
  function remember(dept){
    try{localStorage.setItem(shopKey(),dept);}catch{} // Private browsing
  }
  function enter(){
    let cards=false;
    try{cards=localStorage.getItem(shopKey())==='market';}catch{}
    if(cards)window.WikiMarket.open();
    else window.WikiOpenShop();
  }
  const proofIds=merch.featuredWrappers;
  // The market sign is a miniature letterpress auction ticket. It never requests a card image.
  const marketMark=`<svg class="shop-fan" aria-hidden="true" viewBox="0 0 86 72" fill="none" stroke="#1c3935" stroke-linejoin="round">
    <g transform="rotate(-18 44 53)" stroke-width="1.5">
      <rect x="17" y="7" width="40" height="56" rx="3" fill="#d09249"/><path d="M21 11h32v48H21z" fill="#933e32" stroke="#f7d58d"/>
    </g>
    <g transform="rotate(17 44 53)" stroke-width="1.5">
      <rect x="30" y="7" width="40" height="56" rx="3" fill="#edcd85"/><path d="M34 11h32v48H34z" fill="#23665e"/>
    </g>
    <rect x="22" y="5" width="42" height="59" rx="3" fill="#f6e5bb" stroke-width="2"/>
    <path d="M25 8h36v53H25z M27 50h32M27 57h32"/><path d="M30 54h17m3 0h6" stroke-width="2.4"/>
    <circle cx="43" cy="29" r="15" fill="#a33f30"/><circle cx="43" cy="29" r="12" stroke="#e6b86a"/>
    <path fill="#ffedb6" stroke-width="1.5" d="m31 38 13-12 3 3-13 12q-3 2-3-3ZM38 22l4-4 12 12-4 4zM36 22l6-6 2 2-6 6zM48 34l6-6 2 2-6 6z"/>
    <g transform="translate(62 51)"><circle r="13" fill="#e4a747" stroke-width="2"/><circle r="10" stroke="#855025"/>
      <path d="M4-5Q-4-8-4-3C-4 1 4-1 4 3Q4 8-5 5M0-9V9" stroke-width="2.2" stroke-linecap="round"/></g>
  </svg>`;
  function switcher(cards){
    const fan=[...proofIds.slice(1,3),proofIds[0]].map(id=>merch.canonical(id)).filter(Boolean)
      .map(pack=>wrap(pack,'eager')).join('');
    return `<div class="shop-switch" role="group" aria-label="Shop departments">
      <button type="button" data-store-boosters aria-pressed="${!cards}" aria-label="Booster Shop">
        <span class="shop-fan" aria-hidden="true">${fan}</span>
        <span>Booster Shop<small>Packs, boxes &amp; upgrades</small></span>
      </button>
      <button type="button" data-store-market aria-pressed="${cards}" aria-label="Card Market">
        ${marketMark}
        <span>Card Market<small>Buy, sell &amp; bid</small></span>
      </button>
    </div>`;
  }
  const dice=`<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
    <g transform="rotate(-15 12 12)"><rect x="3" y="3" width="18" height="18" rx="4" stroke="currentColor" stroke-width="1.7" fill="none"/>
    <circle cx="8" cy="8" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="16" cy="16" r="1.6"/></g></svg>`;
  function luckyButton(type){
    return `<button type="button" data-lucky title="Preview a random ${type} from these results for free" aria-label="Lucky find · Preview a random ${type}">${dice}Lucky find</button>`;
  }
  function draw(items,last){
    if(items.length<2)return items[0];
    const index=Math.floor(Math.random()*items.length);
    return items[index]===last?items[(index+1)%items.length]:items[index];
  }

  // A loose print can fill a gap for free. A filed print cannot be used twice.
  function shoppingList(decks){
    const targets=new Map(),filing=window.WikiFiling.index(engine.state);
    for(const deck of decks)for(const card of deck.cards){
      if(filing.slot(deck,card))continue;
      const copies=filing.candidates(deck,card);
      if(copies.some(p=>!filing.bySerial.has(p.serial)))continue;
      if(!targets.has(card.id))targets.set(card.id,[]);
      targets.get(card.id).push({card,deck,another:copies.length>0});
    }
    return targets;
  }

  function matches(pack,pool,targets){
    const hits=[];
    for(const subject of pool){
      const wants=targets.get(subject.id);
      if(!wants)continue;
      const routes=[];
      for(const {card,deck,another} of wants){
        const chance=engine.editionChance(pack.id,card);
        if(chance>0)routes.push({deck,finish:card.editionLabel,chance,another});
      }
      // Count a subject once across overlapping binders. This score is only
      // for sorting packs. The UI reports each print's individual odds.
      if(routes.length)hits.push({subject,routes,score:Math.max(...routes.map(r=>r.chance))});
    }
    return hits;
  }

  // Compare expected matches per minute, not the price or number of articles
  // printed on a wrapper. A sum of marginal chances is never a promise of a hit.
  function refillPlan(cards,rows){
    const bag=engine.state.pocket,w=bag.workshop,gear=engine.gear;
    const manual=w.machines.map((kind,i)=>({kind,i,m:bag.mounts[i]}))
      .filter(slot=>slot.kind==='press'||slot.kind==='foil');
    const assigned=new Set(manual.filter(s=>s.m).map(({m})=>merch.canonical(m.id)?.id||m.id));
    const active=manual.filter(({i})=>w.limits[i]>0);
    if(!active.length)return null;
    const covered=cards.filter(c=>active.some(({m})=>m&&engine.editionChance(m.id,c)>0)).length;
    let next;
    for(const {i,m,kind} of active){
      const current=m?cards.reduce((n,c)=>n+engine.editionChance(m.id,c),0)/gear.interval(bag,i):0;
      for(const {pack,count,score,ready,available} of rows){
        if(!ready||!available||!score||pack.collectorBase||assigned.has(pack.id))continue;
        const mounts=bag.mounts.slice();mounts[i]={id:pack.id};
        const ms=gear.interval({...bag,mounts},i),gain=score/ms-current;
        if(gain<=0||next&&gain<=next.gain)continue;
        next={pack,count,ms,gain,slot:i,previous:m?.id,kind};
      }
    }
    return {active,covered,next};
  }

  function refillGuide(cards,rows){
    if(!rows.length)return null;
    const plan=refillPlan(cards,rows);
    if(!plan)return null;
    const {active,covered,next}=plan;
    const label=active.length===1&&active[0].m?engine.gear.pack(active[0].m.id).title:'Your presses';
    const single=cards.length===1;
    if(single&&!next)return null;
    const box=document.createElement('section');
    box.className='refill-guide';
    const description=single?'':covered?
      `${esc(label)} can supply ${covered} of ${cards.length} missing cards.`:
      `${esc(label)} can’t supply any of these missing cards.`;
    box.innerHTML=`<strong>Free refills</strong>${description?'<p>'+description+'</p>':''}`;
    if(!next)return covered?box:null;
    const {pack,count,ms,slot,previous,kind}=next;
    const sec=Math.ceil(ms/1000),minutes=Math.floor(sec/60);
    const duration=[Math.floor(minutes/60)+'h',minutes%60+'m',sec%60+'s'].filter(part=>part[0]!=='0').join(' ');
    const old=previous&&engine.gear.pack(previous);
    const subtitle=single?'One pack every '+duration:count+' possible '+(count===1?'match':'matches')+' · every '+duration;
    box.insertAdjacentHTML('beforeend',`<details><summary><img alt="" src="./${esc(pack.art)}"><span><b>${esc(pack.title)}</b>
      <small>${subtitle}</small><em>Review free refill ›</em></span></summary>
      <p>${old?'Replace '+esc(old.title)+' on tray '+(slot+1)+' and restart its timer?':'Use empty tray '+(slot+1)+'?'} You keep all sealed packs.</p>
      <p>Suggested by estimated matches per minute. The press needs free space to run.</p>
      <button type="button" data-refill="${esc(pack.id)}">${old?'Switch':'Set up'} for free</button></details>
      <div role="status"></div>`);
    const submit=box.querySelector('button'),status=box.querySelector('[role=status]');
    submit.onclick=async()=>{
      if(submit.disabled)return;
      submit.disabled=true;
      // Guard the reviewed slot inside the same checkout lock as the shop.
      // A stale switch must not reset a press someone just changed elsewhere.
      let ok=false;
      try{ok=await engine.gear.mount(pack.id,slot,{previous,kind});}catch{}
      if(!ok){
        status.textContent='Couldn’t switch. Check your Workshop and save, then reopen the finder.';
        return;
      }
      const suffix=()=>{
        const bag=engine.state.pocket;
        return window.OddPocket.view(bag).full||bag.workshop.trays[slot].length>=bag.workshop.limits[slot]?
          ' Open free packs to make room.':'';
      };
      box.replaceChildren(status);
      const receipt=pack.title+' · Tray '+(slot+1)+' · Every '+duration+'.';
      status.textContent=receipt+suffix();
      window.dispatchEvent(new Event('wiki:press'));
      if(window.OddAccount?.signedIn){
        const synced=await window.OddAccount.syncNow().catch(()=>false);
        if(!synced&&status.isConnected)status.textContent=receipt+' Saved on this device. Check sync before switching devices.'+suffix();
      }
    };
    return box;
  }

  function open(dialog,topBar,refresh,initialId,actions){
    const body=dialog.querySelector('#guide-content');
    const editions=merch.editions;
    const topics=[...new Set(editions.map(pack=>merch.topic(pack)))].sort();
    const bag=()=>engine.state.pocket;
    const manual=i=>['press','foil'].includes(bag().workshop?.machines?.[i]||'press');
    const visit=actions.visit||{};
    const saved=visit.packs||{};
    let {topic='',query='',limit=12,scroll=0,browseFormat=1,upgrades=false,comparison='',showFinds=false}=saved;
    if(!topics.includes(topic))topic='';
    let format=1,processing=false,lastPick;
    let records=[],map=new Map(),subjectCount=0;
    const search=window.OddPackSearch;
    const tags=window.OddArticleSearchTags;
    const verifiedTags=tags && Object.keys(tags).length ? tags : null;
    let matchById=new Map();
    const decks=window.OddCatalogBrowser.collectingDecks();
    let pins=[],visitorTargets=new Map(),source='';
    const missing=id=>!filed.has(id);
    let filed=new Set();
    function inventory(){
      engine.stock();
      filed=new Set(window.ODD_CARDS.filter(c=>engine.owned(c.id)).map(c=>c.canonicalId||c.id));
      subjectCount=filed.size;
      const mounted=new Set((bag().mounts||[{id:bag().equipped}]).filter((m,i)=>m&&manual(i)).flatMap(m=>engine.poolFor(m.id).map(c=>c.id)));
      const keys=new Set(engine.state.pinnedSets);
      pins=decks.filter(d=>keys.has(d.rewardKey)||(d.binder&&keys.has(d.id)));
      const targets=shoppingList(pins);
      records=editions.map(pack=>{
        const pool=engine.poolFor(pack.id);
        const unfiled=pool.filter(card=>missing(card.id));
        const newGround=unfiled.filter(card=>!mounted.has(card.id)).length;
        const level=window.OddPocket.unlockAt[pack.id]||0;
        const available=bag().unlocked.includes(pack.id)||subjectCount>=level;
        const hits=matches(pack,pool,targets);
        const chance=hits.reduce((n,hit)=>n+hit.score,0);
        return {pack,pool,chance,hits:hits.length,missing:unfiled.length,newGround,level,available,topic:merch.topic(pack),
          samples:(unfiled.length?unfiled:pool).slice(0,3).map(c=>c.article||c.title),
          fields:search.fields(pack,merch.members(pack),merch.topic(pack)), subjects:pool.map(search.subject)};
      });
      map=new Map(records.map(row=>[row.pack.id,row]));
    }
    function ranked(rows){
      return rows.slice().sort((a,b)=>Number(b.available)-Number(a.available)||
        b.chance-a.chance||b.newGround/b.pool.length-a.newGround/a.pool.length||
        b.missing/b.pool.length-a.missing/a.pool.length||
        (a.pack.seconds||60)-(b.pack.seconds||60)||
        exchange.buyPrice(a.pack)-exchange.buyPrice(b.pack)||a.pack.title.localeCompare(b.pack.title));
    }
    function varied(rows){
      const groups=new Map();
      for(const row of rows){if(!groups.has(row.topic))groups.set(row.topic,[]);groups.get(row.topic).push(row);}
      const order=[];
      for(let round=0;order.length<rows.length;round++)
        for(const group of groups.values())if(group[round])order.push(group[round]);
      return order;
    }
    function launchDialog(){
      if(!dialog.open)dialog.showModal();
      const close=body.querySelector('[data-close]');
      close.onclick=()=>dialog.close();
    }
    function bindChoices(parent){
      parent.querySelectorAll('[data-product]').forEach(button=>button.onclick=()=>{
        source=button.closest('.proof-shelf')?'proof':button.closest('.travel-wares')?(button.closest('[data-finds]')?'daily':'weekly'):'';
        scroll=dialog.scrollTop;product(button.dataset.product);
      });
    }
    const gear=engine.gear;

    function earnedPacks(rewards){
      if(!rewards.length)return '';
      const rows=rewards.map(d=>`<div class="gear-row"><img src="./assets/packs/collector-edition.svg" alt=""><span><strong>${esc(gear.booster(d).title)}</strong><small>Earned from ${esc(d.title)} · 1 guaranteed Collector Foil</small></span><button type="button" data-earned="${esc(d.rewardKey)}">Collect</button></div>`).join('');
      return `<div class="upgrade-desk reward-desk"><details class="earned">
        <summary>Claim ${rewards.length} earned ${rewards.length===1?'booster':'boosters'}</summary>
        ${rewards.length>1?`<div class="gear-row"><span>All binder rewards</span><button type="button" data-collect-all>Collect all ${rewards.length}</button></div>`:''}
        ${rows}</details></div>`;
    }
    function desk(){
      const b=bag(),opened=engine.state.packsOpened,honors=Object.keys(engine.state.wallet.deckHonors||{}).length;
      const next=window.OddPocket.nextUpgrade(b),slots=b.mounts?.length||1;
      const meter=n=>`<progress value="${opened}" max="${n}" aria-label="Packs opened"></progress><small>${opened.toLocaleString()} / ${n.toLocaleString()} packs opened</small>`;
      const workshop=`<article><header><strong>Workshop</strong><b>${b.capacity} refill slots</b></header>
        <progress value="${slots}" max="3" aria-label="Machine slots unlocked"></progress>
        <small>${slots} of 3 machine slots unlocked</small>
        ${next?`<small>Next refill limit · ${next.capacity} packs</small>${meter(next.requirement)}`:''}
        <button type="button" data-workshop>Open Workshop</button></article>`;
      const r=gear.rules.reserve,owned=gear.installed('reserve',b),short=r.price-engine.state.wallet.cents;
      const pass=`<article><header><strong>${r.title}</strong><b>${owned?'Owned':cash(r.price)}</b></header>
        Save a daily deal through the next UTC day. Pay when you buy.
        ${!owned&&opened<r.packs?meter(r.packs):''}
        ${!owned&&short>0?`<small>${cash(short)} more game cash</small>`:''}
        ${!owned&&short<=0&&opened>=r.packs?`<details><summary>Review purchase</summary>
          <small>Balance after purchase · ${cash(engine.state.wallet.cents-r.price)}</small>
          <button data-gear="reserve">Buy for ${cash(r.price)}</button>
          <button data-cancel>Cancel</button></details>`:''}</article>`;
      return `<div class="upgrade-desk">
        <div class="upgrade-grid">${workshop}${pass}</div>
        <small>Display case · ${gear.caseSize(honors)} spaces${honors<9?' · Complete '+(3-honors%3)+' more '+(honors%3===2?'deck':'decks')+' for 3 extra spaces':''}</small></div>`;
    }
    function dailyPicks(day=Math.floor(Date.now()/86400000)){
      const eligible=records.filter(row=>row.available && row.missing>0 &&
        (row.pack.atlas || bag().unlocked.includes(row.pack.id)) &&
        exchange.buyPrice(row.pack,1)<=engine.state.wallet.cents);
      if(!eligible.length)return '';
      // Cycle through topics, taking one highly ranked pack per topic first.
      const order=varied(ranked(eligible));
      const count=new Set(order.map(row=>row.topic)).size;
      const offset=day%count;
      const picks=order.slice(offset,count).concat(order.slice(0,offset),order.slice(count)).slice(0,3);
      return `<details data-finds ${showFinds?'open':''}>
        <summary>Daily finds · Within budget</summary>
        <p>Topics rotate at midnight UTC. Each pack can include subjects you’re missing. Pulls are random. Regular single-pack prices.</p>
        <div class="travel-wares" aria-live="polite" aria-atomic="true">${picks.map(({pack,missing})=>`<button type="button" data-product="${esc(pack.id)}">
          ${wrap(pack)}<span><strong>${esc(pack.title)}</strong><small>${cash(exchange.buyPrice(pack,1))}</small><em>${missing} uncollected</em><b data-gap></b></span>
        </button>`).join('')}</div></details>`;
    }
    function traveler(){
      const routes=[
        ['The instrument case','String Theory','Music Around the World','Instruments'],
        ['The orchard cart','The Orchard','Botanical Cabinet','Farms & Harvests'],
        ['The observatory van','Stars & Galaxies','Spaceflight','Shape & Space'],
        ['The cabinet on wheels','Coastal Waters','Mammal Cabinet','Fossil Cabinet']
      ];
      const first=Math.floor((Date.UTC(2026,11,28)/86400000+3)/7);
      const week=Math.floor((Date.now()/86400000+3)/7)-first;
      const [title,...names]=routes[((week%routes.length)+routes.length)%routes.length];
      const picks=names.map(name=>editions.find(p=>p.title===name)).filter(Boolean);
      // A guest can try the strongest checklist for each wrapper without
      // changing pins. Coverage comes from the same pools as the actual deal.
      const featured=new Set();
      for(const pack of picks){
        const ids=new Set(map.get(pack.id).pool.map(card=>card.id));
        let best,coverage=0;
        for(const deck of decks){
          if(deck.edition||deck.cards.length<=coverage)continue;
          let count=0;
          for(const card of deck.cards)if(ids.has(card.id))count++;
          if(count>coverage){best=deck;coverage=count;}
        }
        if(best)featured.add(best);
      }
      const choices=new Map();
      if(pins.length)choices.set('pins',pins);
      choices.set('featured',[...featured]);
      for(const deck of new Set([...pins,...featured]))choices.set(deck.rewardKey,[deck]);
      if(!choices.has(comparison))comparison=choices.keys().next().value;
      const options=[...choices].map(([key,group])=>{
        const label=key==='pins'?'My pinned binders':key==='featured'?'Featured binders':group[0].title;
        return `<option value="${esc(key)}" ${key===comparison?'selected':''}>${esc(label)}</option>`;
      });
      const stock=engine.stock().stock;
      const wares=picks.map(pack=>{
        const row=map.get(pack.id);
        const availability=!row.available?'Unlock at '+row.level+' subjects':
          stock[pack.id]?stock[pack.id]+' on shelf':!pack.atlas&&!bag().unlocked.includes(pack.id)?'Mount first':'';
        return `<button type="button" data-product="${esc(pack.id)}">
          ${wrap(pack,'eager')}<span><strong>${esc(pack.title)}</strong>
          <small>${cash(exchange.buyPrice(pack))}</small>${availability?'<em>'+availability+'</em>':''}<b data-gap></b></span></button>`;
      });
      return {choices,html:`<section class="travel-merchant" aria-label="Traveling merchant">
        <header><div><small>Weekly visitor · Every Monday UTC</small><h3>${esc(title)}</h3></div>
          <label>Match packs to<select data-compare>${options.join('')}</select></label>
        </header>
        <div class="travel-wares" aria-live="polite" aria-atomic="true">${wares.join('')}</div>
        <p>Matches fill empty pockets, including ones that need a second copy. Tap for odds.</p>
        ${dailyPicks()}
      </section>`};
    }
    function bindTraveler(choices){
      const select=body.querySelector('[data-compare]');
      const finds=body.querySelector('[data-finds]');
      if(finds)finds.ontoggle=()=>{showFinds=finds.open;};
      function update(){
        comparison=select.value;
        visitorTargets=shoppingList(choices.get(comparison));
        for(const button of body.querySelectorAll('.travel-wares [data-product]')){
          const {pack,pool}=map.get(button.dataset.product);
          const count=matches(pack,pool,visitorTargets).length;
          button.querySelector('[data-gap]').textContent=count?count+(count===1?' match':' matches'):'No matches';
          button.classList.toggle('has-matches',count>0);
        }
      }
      select.onchange=update;
      update();
    }
    function matchDetails(row){
      if(source!=='weekly'&&source!=='daily')return '';
      const hits=matches(row.pack,row.pool,visitorTargets).sort((a,b)=>b.score-a.score);
      if(!hits.length)return '<p class="travel-empty">This pack has no new matches for your selection.</p>';
      const odds=n=>n>=1?'100%':n>=.9995?'&gt;99.9%':(n*100).toLocaleString(undefined,{maximumSignificantDigits:3})+'%';
      const lines=hits.map(({subject,routes})=>`<li><strong>${esc(subject.article||subject.title)}</strong>
        ${routes.map(({deck,finish,chance,another})=>`<div><span>${esc(deck.title)}${finish?' · '+esc(finish):''}${another?' · Need another copy':''}</span>
          <b>${odds(chance)}</b></div>`).join('')}</li>`);
      const special=hits.some(hit=>hit.routes.some(route=>route.finish));
      return `<details class="travel-odds" open>
        <summary>${hits.length} binder ${hits.length===1?'match':'matches'} · odds per booster</summary>
        <small>Each subject counts once. One print fits one binder.${special?' Edition odds are estimates before bonus foils and surprise events.':''}</small>
        <ul tabindex="0" aria-label="Matches and pull odds">${lines.join('')}</ul></details>`;
    }
    function daily(){
      const b=bag(),today=gear.pick(),held=gear.held(b);
      const offerRows=(held&&held.day!==today.day?[held,today]:[today]).map(o=>{
        const bought=b.counterDay===o.day,short=engine.state.wallet.cents<o.price;
        return `<div class="gear-row daily-offer"><img src="./${esc(o.pack.art)}" alt=""><span><small>${o.day===held?.day?'Reserved · expires '+new Date((o.day+2)*86400000).toLocaleString():'Daily pick · one per player'}</small><strong>${esc(o.pack.title)}</strong><small><s>${cash(exchange.buyPrice(o.pack))}</s> ${cash(o.price)} · 20% off</small></span><div><button data-counter="${o.day}" data-pack-id="${o.pack.id}" ${bought||short?'disabled':''}>${bought?'Collected':short?'Need '+cash(o.price-engine.state.wallet.cents):'Buy · '+cash(o.price)}</button>${b.reservePass&&!held&&!bought?`<button data-reserve="${o.day}" data-pack-id="${o.pack.id}">Reserve</button>`:''}</div></div>`;
      }).join('');
      return offerRows;
    }
    function refillLabel(pack,i){
      const b=bag(),mounts=b.mounts.slice();
      mounts[i]={id:pack.id};
      const seconds=Math.ceil(gear.interval({...b,mounts},i)/1000);
      const parts=[Math.floor(seconds/3600)+'h',Math.floor(seconds/60)%60+'m',seconds%60+'s'];
      return gear.specs[b.workshop.machines[i]].name+' · '+parts.filter(part=>part[0]!=='0').join(' ');
    }
    function mountPicker(pack,locked){
      const slots=bag().mounts||[{id:bag().equipped}];
      const choices=slots.map((m,i)=>{
        const kind=bag().workshop?.machines?.[i]||'press';
        return {m,i,kind,selectable:manual(i)};
      });
      const assigned=choices.find(({m,selectable})=>selectable&&m&&(merch.canonical(m.id)?.id||m.id)===pack.id);
      if(assigned)return esc(refillLabel(pack,assigned.i))+' · Slot '+(assigned.i+1)+'<button type="button" data-workshop>Open Workshop</button>';
      if(locked)return 'Unlock this wrapper first';
      const available=choices.filter(c=>c.selectable);
      const selected=available.find(c=>c.i===actions.mountSlot)||available.find(c=>!c.m)||available[0];
      if(!selected)return 'Equip a Printing Press or Foil Press.<button type="button" data-workshop>Open Workshop</button>';
      const options=choices.map(({i,m,selectable,kind})=>{
        const label=!selectable?'Manage in Workshop':(kind==='foil'?'Foil Press':'Printing Press')+' · '+(m?gear.pack(m.id).title:'Empty');
        return `<option value="${i}" ${selected.i===i?'selected':''} ${selectable?'':'disabled'}>Slot ${i+1} · ${esc(label)}</option>`;
      });
      return `${slots.length>1?`<select data-slot aria-label="Refill mount">${options.join('')}</select>`:''}
        <small data-swap></small><button data-equip="${selected.i}">Mount pack</button>`;
    }
    function bindMount(pack){
      const button=body.querySelector('[data-equip]');
      if(!button)return;
      const picker=body.querySelector('[data-slot]'),warning=body.querySelector('[data-swap]');
      function choose(){
        if(picker)button.dataset.equip=picker.value;
        const i=Number(button.dataset.equip),m=bag().mounts[i];
        warning.textContent=refillLabel(pack,i)+(m?'. Replacing '+gear.pack(m.id).title+' resets its timer.':'');
        button.textContent=m?'Replace & reset':'Mount pack';
      }
      choose();
      if(picker)picker.onchange=choose;
      button.onclick=async()=>{
        if(processing)return;
        processing=true;
        button.disabled=true;
        if(picker)picker.disabled=true;
        let ok=false;
        try {ok=await engine.equip(pack.id,Number(button.dataset.equip));}
        catch {ok=false;}
        finally {processing=false;}
        const syncing=ok?window.OddAccount.syncNow():null;
        refresh();inventory();
        if(dialog.open&&body.contains(button)){
          product(pack.id,ok?pack.title+' mounted on this device. Syncing to account…':'Check your machine assignments in the Workshop.',true);
          if(ok){
            const receipt=body.querySelector('.market-receipt');
            const synced=await syncing;
            if(receipt?.isConnected)receipt.textContent=synced?pack.title+' mounted and saved to your account.':pack.title+' mounted on this device only. Check your save before switching devices.';
          }
        }
      };
    }
    function mast(browsing=false){
      return '<header class="store-head'+(browsing?' shop-mast':'')+'">'+
        (browsing?'<h2 id="guide-title">Shop</h2>'+switcher(false):'<h2>Booster Shop</h2>')+
        '<div class="mx-wallet"><span>Game cash</span><strong>'+cash(engine.state.wallet.cents)+'</strong></div>'+
        '<button type="button" class="store-close" data-close aria-label="Close">×</button></header>';
    }
    function evidence(pack){
      const found=matchById.get(pack.id);
      if(!found) return '';
      if(!found.count) return '<span class="market-match">Matches this edition’s name or topic</span>';
      return '<span class="market-match" data-match-count="'+found.count+'"><b>'+found.count+' matching '+(found.count===1?'subject':'subjects')+'</b> · '+esc(found.matches.slice(0,3).join(' · '))+'</span>';
    }
    // A display of existing editions. Preview and checkout use the ordinary product path.
    function proofShelf(){
      const rows=proofIds.map(id=>map.get(id)).filter(Boolean);
      if(!rows.length)return '';
      let expanded=true;
      try{expanded=localStorage.getItem(shopKey()+'.wrappers')!=='closed';}catch{}
      return `<details class="proof-shelf" ${expanded?'open':''}>
        <summary><span>New wrappers</span><i aria-hidden="true"></i></summary>
        <div>${rows.map(({pack,available,level})=>`
          <button class="market-tile" type="button" data-product="${esc(pack.id)}">
            <span class="proof-print">${wrap(pack,'eager')}</span>
            <strong>${esc(pack.title)}</strong>
            <small>${available?cash(exchange.buyPrice(pack)):'Unlock at '+level+' subjects'}</small>
          </button>`).join('')}</div></details>`;
    }
    function productCard(row){
      const {pack}=row;
      return `<button class="market-tile" type="button" data-product="${pack.id}" style="${ink(pack)}">
        <span class="market-plate">${browseFormat===20?displayBox(pack):wrap(pack)}<span class="market-rate">${browseFormat===20?'Save 15%':esc(time(pack))+' refill'}</span></span>
        <span class="market-caption"><small>${esc(row.topic)}</small><strong>${esc(pack.title)}</strong>
        ${row.hits?'<b>'+row.hits+' missing from pins</b>':''}${evidence(pack)}<span>${row.available ? (row.pool.length-row.missing)+' / '+row.pool.length+' collected' : 'Unlock at '+row.level+' subjects'}</span>
        ${row.available?'<progress aria-label="Subjects collected" value="'+(row.pool.length-row.missing)+'" max="'+row.pool.length+'"></progress>':''}
        <b>${cash(exchange.buyPrice(pack,browseFormat))}${browseFormat===20?' / box':''}</b></span></button>`;
    }
    function grid(){
      body.querySelector('[data-deals]').hidden=!!(topic||query.trim()||browseFormat!==1);
      if(window.WikiNight?.listing(body.querySelector('[data-listing]'),query,()=>{
        if(dialog.open){query='';scroll=0;refresh();browse();body.querySelector('.nr-bookmark')?.focus();}
      }))return;
      const input=search.parse(query,verifiedTags);
      const literal=input.tags.length?search.parse(query,null):input;
      const needle=input.normalized;
      matchById=new Map();
      let rows=ranked(records.filter(row=>!topic||row.topic===topic));
      if(needle){
        rows=rows.filter(row=>{
          // Preserve literal titles containing role words outside the role index.
          const result=search.match(row,row.pack.folio?literal:input);
          if(result) matchById.set(row.pack.id,result);
          return Boolean(result);
        });
        rows.sort((a,b)=>search.compare(matchById.get(a.pack.id),matchById.get(b.pack.id),input));
      } else if(!topic&&!rows.some(row=>row.chance)) rows=varied(rows);
      const feature=!topic&&!needle && rows[0]?.available && rows[0].newGround>0 ? rows[0] : null;
      const dest=body.querySelector('[data-listing]');
      dest.innerHTML='<div class="market-section"><h3>'+(needle?'Search results':esc(topic||(browseFormat===20?'Booster boxes':'All boosters')))+'</h3><span>'+rows.length+' '+(rows.length===1?'edition':'editions')+'</span>'+(rows.length?luckyButton('pack'):'')+'</div>'+
        (rows.length?'<div class="market-grid">'+rows.slice(0,limit).map(productCard).join('')+'</div>':'<p>No matching packs. Try a subject, a person, or another topic.</p>')+
        (rows.length>limit?'<button class="market-more" type="button" data-more>Show more packs</button>':'');
      if(feature){
        const tile=dest.querySelector('.market-tile');
        tile.classList.add('shop-pick');
        const tag=document.createElement('small');
        tag.textContent='Suggested';
        tag.title=feature.newGround+' missing subjects outside your mounted pack';
        tile.querySelector('.market-plate').append(tag);
      }
      dest.querySelector('[data-lucky]')?.addEventListener('click',()=>{
        // Preview only. Use the whole filtered shelf, including later pages.
        const pick=draw(rows.map(row=>row.pack.id),lastPick);
        lastPick=pick;source='lucky';scroll=dialog.scrollTop;product(pick);
        window.AtlasFeedback?.lucky(body.querySelector('.market-showcase > :first-child'));
      });
      bindChoices(dest);
      dest.querySelector('[data-more]')?.addEventListener('click',()=>{const old=limit;limit+=12;grid();dest.querySelectorAll('.market-tile')[old]?.focus({preventScroll:true});});
    }
    function browse(focusId){
      inventory();
      const rewards=gear.rewards(),visitor=upgrades?null:traveler();
      body.innerHTML=mast(true)+`<section class="market">
        <div class="market-aisle" role="group" aria-label="Shop sections">
          <button type="button" data-aisle="1" aria-pressed="${!upgrades&&browseFormat===1}">Boosters</button>
          <button type="button" data-aisle="20" aria-pressed="${!upgrades&&browseFormat===20}">Boxes <span>−15%</span></button>
          <button type="button" data-show-gear aria-pressed="${upgrades}">Upgrades</button>
          <span class="shop-capacity">${engine.stock().total} on shelf</span>
        </div>
        <div data-gear-status role="status" tabindex="-1"></div>
        ${upgrades||browseFormat===1?earnedPacks(rewards):''}
        ${upgrades?desk():`<div class="market-search">
          <input type="search" aria-label="Search the shop" data-search placeholder="Pack or subject">
          <select aria-label="Topic" data-topic><option value="">All topics</option>${topics.map(t=>'<option>'+esc(t)+'</option>').join('')}</select>
        </div><div data-deals>${browseFormat===1?proofShelf():''}${visitor.html}${daily()}</div><div data-listing></div>`}</section>`;
      launchDialog();
      bindChoices(body.querySelector('[data-deals]')||document.createElement('div'));
      async function useGear(button,action,message){
        button.disabled=true;
        let ok=false;
        try {ok=await action();} catch {ok=false;}
        refresh();
        if(!dialog.open||!body.contains(button))return;
        scroll=dialog.scrollTop;
        browse();
        const earned=body.querySelector('.earned');
        if(earned&&button.matches('[data-earned],[data-collect-all]'))earned.open=true;
        const status=body.querySelector('[data-gear-status]');
        status.textContent=ok?message:button.matches('[data-earned],[data-collect-all]')?'Could not confirm those rewards. Check your shelf and save.':'Check your balance and save.';
        status.focus();
      }
      body.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=()=>{
        const panel=b.closest('details');
        panel.open=false;
        panel.querySelector('summary').focus();
      });
      body.querySelectorAll('[data-gear]').forEach(b=>b.onclick=()=>useGear(b,()=>gear.unlock(b.dataset.gear),gear.rules[b.dataset.gear].title+' unlocked.'));
      body.querySelectorAll('[data-earned]').forEach(b=>b.onclick=()=>useGear(b,()=>gear.claim(b.dataset.earned),'Collector’s Edition pack added to your shelf.'));
      const all=body.querySelector('[data-collect-all]');
      if(all)all.onclick=()=>useGear(all,()=>gear.claim(rewards.map(d=>d.rewardKey)),rewards.length+' Collector’s Edition packs added to your shelf.');
      body.querySelectorAll('[data-counter],[data-reserve]').forEach(b=>b.onclick=()=>useGear(b,()=>gear.counter(b.dataset.packId,Number(b.dataset.reserve??b.dataset.counter),b.hasAttribute('data-reserve')),b.hasAttribute('data-reserve')?'Counter pick reserved.':'Pack added to your shelf.'));
      body.querySelector('[data-store-boosters]').onclick=()=>{dialog.scrollTop=0;};
      body.querySelector('[data-store-market]').onclick=()=>{
        if(processing)return;
        visit.packs={topic,query,limit,scroll:dialog.scrollTop,browseFormat,upgrades,comparison,showFinds};
        remember('market');
        window.AtlasFeedback?.play('browse');
        dialog.close();
        body.replaceChildren();
        window.WikiMarket.open(null,null,false,undefined,null,null,{visit});
      };
      body.querySelectorAll('[data-aisle],[data-show-gear]').forEach(button=>button.onclick=()=>{
        upgrades=button.hasAttribute('data-show-gear');
        if(!upgrades)browseFormat=Number(button.dataset.aisle);
        scroll=0;
        browse();
        body.querySelector('.market-aisle [aria-pressed=true]').focus({preventScroll:true});
      });
      if(upgrades){dialog.scrollTop=scroll;return;}
      const shelf=body.querySelector('.proof-shelf');
      if(shelf)shelf.ontoggle=()=>{
        if(!shelf.isConnected)return;
        try{localStorage.setItem(shopKey()+'.wrappers',shelf.open?'open':'closed');}catch{}
      };
      bindTraveler(visitor.choices);
      window.WikiNightClues?.whisper(body.querySelector('.travel-merchant'));
      window.WikiNight?.bookmark(body.querySelector('.travel-merchant'),()=>{
        if(dialog.open){scroll=dialog.scrollTop;refresh();browse();body.querySelector('.nr-bookmark')?.focus({preventScroll:true});}
      });
      const search=body.querySelector('[data-search]'),filter=body.querySelector('[data-topic]');
      search.value=query;filter.value=topic;
      search.oninput=()=>{query=search.value;limit=12;grid();};
      filter.onchange=()=>{topic=filter.value;limit=12;grid();};
      grid();dialog.scrollTop=scroll;
      if(focusId && source==='lucky'){
        body.querySelector('[data-lucky]')?.focus({preventScroll:true});
      }else if(focusId){
        const origin=source==='proof'?'.proof-shelf':source==='daily'?'[data-finds]':source==='weekly'?'.travel-merchant > .travel-wares':'.market-grid';
        const item=body.querySelector(origin+' [data-product="'+focusId+'"]');
        (item||body.querySelector('[data-compare]')).focus({preventScroll:true});
      }
    }
    function product(id,receipt='',preserve=false,justBought=false){
      const pack=merch.canonical(id);
      if(!pack||!map.has(pack.id)){
        const title=pack?.title||gear.pack(id)?.title||'This pack';
        body.innerHTML=mast()+`<section class="market market-info">
          <h2 id="guide-title">${esc(title)}</h2>
          <p role="status">This pack isn’t in today’s shop.</p>
          <button type="button" class="btn btn-line" data-dismiss>Go back</button>
        </section>`;
        launchDialog();
        body.querySelector('[data-dismiss]').onclick=()=>dialog.close();
        dialog.scrollTop=0;
        return;
      }
      const row=map.get(pack.id);
      if(!preserve)format=browseFormat;
      const v=engine.stock(),unit=exchange.buyPrice(pack),price=exchange.buyPrice(pack,format);
      const box=exchange.buyPrice(pack,20);
      const locked=!row.available,needsMount=!pack.atlas&&!bag().unlocked.includes(pack.id);
      const blockers=[];
      if(locked)blockers.push('Collect '+row.level+' different subjects to unlock this wrapper.');
      else if(needsMount)blockers.push('Mount this original wrapper once to unlock purchases.');
      const shortfall=price-engine.state.wallet.cents;
      if(shortfall>0)blockers.push('You need '+cash(shortfall)+' more in game cash.');
      body.innerHTML=mast()+`<section class="market market-product">
        <button type="button" class="market-back" data-back>← Browse boosters</button>
        <div class="market-detail"><div class="market-showcase ${format===20?'is-box':''}" style="${ink(pack)}">${format===20?displayBox(pack,'eager'):wrap(pack,'eager')}</div>
        <div class="market-info"><small>${esc(row.topic)}</small><h2 id="guide-title">${esc(pack.title)}</h2>
        ${pack.fixedPool?'<p>'+esc(pack.description)+'</p>':''}
        <p><strong>${row.missing} of ${row.pool.length}</strong> subjects uncollected</p>
        <p class="market-samples">${pack.focusSet ? esc("Four cards from "+window.ODD_SETS.find(s=>s.id===pack.focusSet).title+" per booster.") : evidence(pack)||esc(row.samples.join(" · "))}</p>
        ${matchDetails(row)}
        <button type="button" class="market-text" data-store-pool>View possible pulls</button>
        ${(v.stock[pack.id]||0)>0?'<button type="button" class="btn btn-line" data-held-pack>View sealed pack · '+v.stock[pack.id]+' owned</button>':''}
        <div class="market-mount"><span><strong>Base refill</strong>One pack every ${esc(time(pack))}</span><div class="mount-options">${mountPicker(pack,locked)}</div></div>

        </div></div><div class="market-checkout"><h3>Buy sealed packs</h3>
        <div class="market-formats" role="group" aria-label="Choose booster quantity">
        <button type="button" data-qty="1" aria-pressed="${format===1}"><strong>Single booster</strong><span>7 cards</span><b>${cash(unit)}</b></button>
        <button type="button" data-qty="20" aria-pressed="${format===20}"><strong>Booster box</strong><span>20 packs · 15% off</span><b><s>${cash(unit*20)}</s> ${cash(box)}</b></button></div>
        <div class="market-buy"><span>${v.total} on shelf · Purchases can exceed your refill limit</span><button type="button" data-buy="${pack.id}" ${blockers.length?'disabled':''}>Buy ${format===20?'box':'booster'} · ${cash(price)}</button></div>
        <p class="market-help">${esc(blockers.join(' ')||'Purchased packs go straight to your shelf.')}</p>
        ${shortfall>0?'<div class="market-earn"><button type="button" class="market-text" data-earn="sale">Sell extra cards</button><button type="button" class="market-text" data-earn="daily">View challenges</button></div>':''}</div>
        <div class="market-purchase-result"><p class="market-receipt" role="status">${esc(receipt)}</p>${justBought?'<button type="button" class="btn btn-light" data-open-purchase>'+esc('Open '+pack.title)+'</button>':''}</div></section>`;
      launchDialog();
      const openPurchase=body.querySelector('[data-open-purchase]');
      if(openPurchase){
        openPurchase.onclick=()=>{dialog.close();actions.openPack(pack.id);};
        openPurchase.focus({preventScroll:true});
        openPurchase.scrollIntoView({block:'nearest'});
      }
      body.querySelector('[data-back]').onclick=()=>browse(pack.id);
      body.querySelectorAll('[data-earn]').forEach(button=>button.onclick=()=>{
        const top=dialog.scrollTop;
        window.OddCounter.open(button.dataset.earn,()=>{
          if(!dialog.open||!body.contains(button))return;
          refresh();inventory();product(pack.id,receipt,true,justBought);
          dialog.scrollTop=top;
          const target=body.querySelector('[data-earn="'+button.dataset.earn+'"]')||
            body.querySelector('[data-buy]:enabled')||body.querySelector('[data-qty][aria-pressed=true]');
          target.focus({preventScroll:true});
        });
      });
      if(justBought&&!window.WikiNight?.entered()){
        const clue=document.createElement('small');
        clue.className='nr-receipt';clue.textContent='Clerk’s copy · For unlisted stock, search 404.';
        const result=body.querySelector('.market-purchase-result');
        if(result){
          result.append(clue);
          window.WikiDiscovery?.observe?.(clue,'receipt');
        }
      }
      body.querySelector('[data-held-pack]')?.addEventListener('click',()=>{dialog.close();actions.openPack(pack.id);});
      body.querySelector('[data-store-pool]').onclick=()=>{
        const top=dialog.scrollTop;window.OddPackRoom.openPool(pack,dialog,topBar);dialog.scrollTop=0;
        const back=body.querySelector('[data-close]');back.textContent='← Back to pack';back.className='btn btn-line';back.setAttribute('aria-label','Back to pack');back.onclick=()=>{product(pack.id,'',true);dialog.scrollTop=top;body.querySelector('[data-store-pool]').focus({preventScroll:true});};
      };
      body.querySelectorAll('[data-qty]').forEach(b=>b.onclick=()=>{format=Number(b.dataset.qty);product(pack.id,'',true);body.querySelector('[data-qty="'+format+'"]').focus({preventScroll:true});});
      bindMount(pack);
      body.querySelector('[data-buy]').onclick=async event=>{
        if(processing)return;
        const clicked=event.currentTarget,count=format;
        processing=true;clicked.disabled=true;
        actions.prepareAudio();
        try{
          const ok=await engine.buy(pack.id,count);
          if(ok)actions.purchased(pack.id,count);
          refresh();inventory();
          if(dialog.open&&body.contains(clicked))product(pack.id,ok?count+' sealed '+(count===1?'pack':'packs')+' added to your shelf.':'Purchase could not be completed. Check your balance and save.',true,ok);
        }catch{if(dialog.open&&body.contains(clicked))product(pack.id,'Could not confirm the purchase. Check your shelf before trying again.',true);}
        finally{processing=false;}
      };
      if(!preserve){dialog.scrollTop=0;const title=body.querySelector('#guide-title');title.tabIndex=-1;title.focus({preventScroll:true});}
    }
    if(initialId){inventory();product(initialId);}
    else {
      browse();
      body.querySelector('[data-store-boosters]').focus({preventScroll:true});
    }
  }
  window.OddStore={open,enter,remember,switcher,luckyButton,draw,refillPlan,refillGuide};
})();

