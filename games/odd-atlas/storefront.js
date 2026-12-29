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

  function open(dialog,topBar,refresh,initialId,actions){
    const body=dialog.querySelector('#guide-content');
    const editions=merch.editions;
    const topics=[...new Set(editions.map(pack=>merch.topic(pack)))].sort();
    const bag=()=>engine.state.pocket;
    let topic='',query='',limit=12,scroll=0,browseFormat=1,format=1,processing=false;
    let records=[],map=new Map(),subjectCount=0;
    const search=window.OddPackSearch;
    const tags=window.OddArticleSearchTags;
    const verifiedTags=tags && Object.keys(tags).length ? tags : null;
    let matchById=new Map();
    const missing=id=>!filed.has(id);
    let filed=new Set();
    function inventory(){
      engine.stock();
      filed=new Set(window.ODD_CARDS.filter(c=>engine.owned(c.id)).map(c=>c.canonicalId||c.id));
      subjectCount=filed.size;
      const mounted=new Set((engine.stock().mounts||[{id:bag().equipped}]).filter(Boolean).flatMap(m=>engine.poolFor(m.id).map(c=>c.id)));
      const targets=new Set(window.OddCatalogBrowser.collectingDecks().filter(d=>engine.state.pinnedSets.includes(d.id)||engine.state.pinnedSets.includes(d.rewardKey)).flatMap(d=>d.cards.map(c=>c.canonicalId||c.id)));
      records=editions.map(pack=>{
        const pool=engine.poolFor(pack.id);
        const unfiled=pool.filter(card=>missing(card.id));
        const newGround=unfiled.filter(card=>!mounted.has(card.id)).length;
        const level=window.OddPocket.unlockAt[pack.id]||0;
        const available=bag().unlocked.includes(pack.id)||subjectCount>=level;
        const hits=unfiled.filter(c=>targets.has(c.id));
        const chance=hits.reduce((n,c)=>n+engine.pullChance(pack.id,c.id),0);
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
        scroll=dialog.scrollTop;product(button.dataset.product);
      });
    }
    const gear=engine.gear;
    let upgrades=false;
    if(actions.mountSlot===2)topic=gear.theme();
    function desk(rewards){
      const b=bag(),opened=engine.state.packsOpened,honors=Object.keys(engine.state.wallet.deckHonors||{}).length;
      const next=window.OddPocket.nextUpgrade(b);
      const meter=n=>`<progress value="${opened}" max="${n}" aria-label="Packs filed"></progress><small>${opened} / ${n} packs filed</small>`;
      const pocket=`<article><header><strong>Pack pocket</strong><b>${engine.stock().total} / ${b.capacity} held</b></header>
        ${!next?'Maximum capacity':`Expand to ${next.capacity} slots for free.
        ${opened>=next.requirement?`<button data-upgrade>Expand to ${next.capacity} slots</button>`:meter(next.requirement)}`}</article>`;
      const desc={
        reserve:'Save a daily deal through the next UTC day. Pay when you buy.',
        second:'Both mounts automatically add sealed packs to your pocket.',
        third:'A third automatic mount for a rotating topic. This week · '+gear.theme()
      };
      const rules=['reserve','second','third'].map(key=>{
        const r=gear.rules[key],owned=gear.installed(key,b),needs=[];
        if(honors<r.decks)needs.push(honors+' / '+r.decks+' decks completed');
        if(key==='third'&&!b.mounts)needs.push('Requires second mount');
        if(engine.state.wallet.cents<r.price)needs.push(cash(r.price-engine.state.wallet.cents)+' more game cash');
        const ready=!owned&&!needs.length&&opened>=r.packs;
        return `<article><header><strong>${r.title}</strong><b>${owned?'Owned':cash(r.price)}</b></header>
          ${esc(desc[key])}
          ${!owned&&opened<r.packs?meter(r.packs):''}
          ${!owned&&needs.length?`<small>${needs.join(' · ')}</small>`:''}
          ${ready?`<details><summary>Review purchase</summary>
            <small>Balance after purchase · ${cash(engine.state.wallet.cents-r.price)}</small>
            <button data-gear="${key}">Buy for ${cash(r.price)}</button>
            <button data-cancel>Cancel</button></details>`:''}</article>`;
      }).join('');
      const rewardRows=rewards.map(d=>`<div class="gear-row"><img src="./assets/packs/collector-edition.svg" alt=""><span><strong>${esc(gear.booster(d).title)}</strong><small>Earned from ${esc(d.title)} · 1 guaranteed Collector Foil</small></span><button data-earned="${esc(d.rewardKey)}" ${engine.stock().full?'disabled':''}>${engine.stock().full?'Pocket full':'Collect'}</button></div>`).join('');
      return `<div class="upgrade-desk">
        ${rewardRows?`<details class="earned"><summary>Claim earned packs · ${rewards.length}</summary>${rewardRows}</details>`:''}
        <div class="upgrade-grid">${pocket}${rules}</div>
        <small>Display case · ${gear.caseSize(honors)} spaces${honors<9?' · Complete '+(3-honors%3)+' more '+(honors%3===2?'deck':'decks')+' for 3 extra spaces':''}</small></div>`;
    }
    let special=initialId==='traveler'?'visitor':'';
    function singlePrice(pack,offer=engine.visitorOffer(pack.id)){
      const regular=cash(exchange.buyPrice(pack));
      return offer?`<s>${regular}</s> ${cash(offer.price)}`:regular;
    }
    function specials(){
      const visit=merch.visitor(exchange.day()), prize=visit.picks[0];
      const claimed=engine.state.story.visitorWeek>=visit.start;
      const today=gear.pick(), held=gear.held(bag()), offer=held||today;
      const dailyLabel=held?'Reserved pick':bag().counterDay===today.day?'Collected':'20% off';
      return `<div class="shop-specials">
        <button type="button" data-visit data-special="visitor" aria-expanded="${special==='visitor'}" aria-controls="visitor-case">
          ${wrap(prize,'eager')}<span><small>Traveling merchant</small><strong>${claimed?'View the case':'Win a free pack'}</strong></span>
        </button>
        <button type="button" data-special="daily" aria-expanded="${special==='daily'}" aria-controls="daily-picks">
          ${wrap(offer.pack,'eager')}<span><small>Daily pick</small><strong>${dailyLabel}</strong></span>
        </button>
      </div>
      <section class="travel-merchant" aria-label="Traveling merchant" id="visitor-case" data-prize="${esc(prize.id)}" ${special==='visitor'?'':'hidden'}>
        <header><small>TRAVELING MERCHANT · MONDAYS 00:00 UTC</small><h3>${esc(visit.title)}</h3></header>
        <div class="visitor-ticket">
        ${claimed?`<strong>✓ ${esc(prize.title)} claimed</strong>
          <p>You’ve earned this week’s pack. Come back on Monday for another riddle.</p>
          ${engine.stock().stock[prize.id]?`<button type="button" data-open-prize>Open ${esc(prize.title)}</button>`:''}`:
          `<strong>${esc(visit.clue)}</strong>
          <p>Win one free ${esc(prize.title)} booster this week. Guess as often as you like.</p>
          <div class="visitor-answers" role="group" aria-label="Choose your answer">${visit.choices.map(choice=>`<button type="button" data-answer="${esc(choice)}" data-week="${visit.start}">${esc(choice)}</button>`).join('')}</div>`}
        <div data-visitor-status role="status" tabindex="-1"></div></div>
        <small>${engine.visitorOffer(prize.id)?'15% OFF ONE SINGLE FROM THIS CASE · ONCE A WEEK':'WEEKLY DISCOUNT USED · REGULAR PRICES'}</small>
        <div class="travel-wares">${visit.picks.map(p=>`<button type="button" data-product="${esc(p.id)}">${wrap(p)}<span><strong>${esc(p.title)}</strong><small>${singlePrice(p)}</small></span></button>`).join('')}</div>
        <a data-visitor-binder href="#decks/${encodeURIComponent('atlas:Arts & Music/Jam Session')}">Jam Session · Free binder →</a>
      </section>
      <div id="daily-picks" ${special==='daily'?'':'hidden'}>${daily()}</div>`;
    }
    function bindSpecials(){
      const deals=body.querySelector('[data-deals]');
      if(!deals)return;
      bindChoices(deals);
      const toggles=deals.querySelectorAll('[data-special]');
      for(const trigger of toggles)trigger.onclick=()=>{
        special=special===trigger.dataset.special?'':trigger.dataset.special;
        for(const t of toggles){
          const on=special===t.dataset.special;
          t.setAttribute('aria-expanded',String(on));
          deals.querySelector('#'+t.getAttribute('aria-controls')).hidden=!on;
        }
      };
      deals.querySelector('[data-visitor-binder]').onclick=()=>dialog.close();
      deals.querySelector('[data-open-prize]')?.addEventListener('click',()=>{
        const id=deals.querySelector('[data-prize]').dataset.prize;
        if(!engine.stock().stock[id]){browse();return;}
        dialog.close();actions.openPack(id);
      });
      const status=deals.querySelector('[data-visitor-status]');
      for(const button of deals.querySelectorAll('[data-answer]'))button.onclick=async()=>{
        if(processing)return;
        const week=Number(button.dataset.week);
        const now=merch.visitor(exchange.day());
        if(now.start!==week){browse();return;}
        if(button.dataset.answer!==now.answer){
          status.textContent='Try another answer. Your free pack is still here.';
          button.disabled=true;
          deals.querySelector('[data-answer]:enabled')?.focus({preventScroll:true});
          return;
        }
        processing=true;
        button.disabled=true;
        let won=false;
        try{
          actions.prepareAudio();
          won=await engine.redeemVisitor(week,button.dataset.answer);
        }catch{won=false;}
        finally{processing=false;}
        if(won){actions.purchased(won,1);refresh();}
        if(!dialog.open||!body.contains(button))return;
        if(won||engine.state.story.visitorWeek>=week||merch.visitor(exchange.day()).start!==week){
          scroll=dialog.scrollTop;
          browse();
          body.querySelector('[data-open-prize], [data-visit][aria-expanded=false]')?.focus({preventScroll:true});
          return;
        }
        button.disabled=false;
        status.textContent=engine.stock().full?
          'Correct! Open a pack to make room, then return and answer again.':
          'Your pack could not be saved. Check your save and try again.';
        status.focus({preventScroll:true});
      };
    }
    function daily(){
      const b=bag(),today=gear.pick(),held=gear.held(b);
      const offerRows=(held&&held.day!==today.day?[held,today]:[today]).map(o=>{
        const bought=b.counterDay===o.day,full=engine.stock().full,short=engine.state.wallet.cents<o.price;
        return `<div class="gear-row daily-offer"><img src="./${esc(o.pack.art)}" alt=""><span><small>${o.day===held?.day?'Reserved · expires '+new Date((o.day+2)*86400000).toLocaleString():'Daily pick · one per player'}</small><strong>${esc(o.pack.title)}</strong><small><s>${cash(exchange.buyPrice(o.pack))}</s> ${cash(o.price)} · 20% off</small></span><div><button data-counter="${o.day}" data-pack-id="${o.pack.id}" ${bought||full||short?'disabled':''}>${bought?'Collected':full?'Pocket full':short?'Need '+cash(o.price-engine.state.wallet.cents):'Buy'}</button>${b.reservePass&&!held&&!bought?`<button data-reserve="${o.day}" data-pack-id="${o.pack.id}">Reserve</button>`:''}</div></div>`;
      }).join('');
      return offerRows;
    }
    function mountPicker(pack,locked){
      const slots=bag().mounts||[{id:bag().equipped}];
      const assigned=slots.findIndex(m=>m&&(merch.canonical(m.id)?.id||m.id)===pack.id);
      if(assigned>=0)return 'Mounted'+(slots.length>1?' · Slot '+(assigned+1):'');
      if(locked)return 'Unlock this wrapper first';
      const choices=slots.map((m,i)=>({
        i,m,wrong:i===2&&gear.theme()!==pack.merchTopic,ready:bag().mounts&&m&&!gear.nowReady(m)
      }));
      const available=choices.filter(c=>!c.wrong&&!c.ready);
      const selected=available.find(c=>c.i===actions.mountSlot)||available.find(c=>!c.m)||available[0];
      if(!selected)return 'Waiting for pocket space or a compatible mount.';
      const options=choices.map(({i,m,wrong,ready})=>{
        const label=wrong?'Only '+gear.theme():m?gear.pack(m.id).title+(ready?' · Refill pending':''):'Empty';
        return `<option value="${i}" ${selected.i===i?'selected':''} ${wrong||ready?'disabled':''}>Mount ${i+1} · ${esc(label)}</option>`;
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
        const m=picker?bag().mounts[Number(picker.value)]:{id:bag().equipped};
        warning.textContent=m?'Replacing '+gear.pack(m.id).title+' resets its timer.':'';
        warning.hidden=!m;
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
          product(pack.id,ok?pack.title+' mounted on this device. Syncing to account…':'Check your shelf for ready packs before replacing a mount.',true);
          if(ok){
            const receipt=body.querySelector('.market-receipt');
            const synced=await syncing;
            if(receipt?.isConnected)receipt.textContent=synced?pack.title+' mounted and saved to your account.':pack.title+' mounted on this device only. Check your save before switching devices.';
          }
        }
      };
    }
    function mast(browsing=false){
      return '<header class="store-head"><h2 '+(browsing?'id="guide-title"':'')+'>Booster shop</h2>'+
        '<div class="mx-wallet"><span>Game cash</span><strong>'+cash(engine.state.wallet.cents)+'</strong></div>'+
        '<button type="button" class="store-close" data-close aria-label="Close">×</button></header>';
    }
    function evidence(pack){
      const found=matchById.get(pack.id);
      if(!found) return '';
      if(!found.count) return '<span class="market-match">Matches this edition’s name or topic</span>';
      return '<span class="market-match" data-match-count="'+found.count+'"><b>'+found.count+' matching '+(found.count===1?'subject':'subjects')+'</b> · '+esc(found.matches.slice(0,3).join(' · '))+'</span>';
    }
    function productCard(row){
      const {pack}=row;
      return `<button class="market-tile" type="button" data-product="${pack.id}" style="${ink(pack)}">
        <span class="market-plate">${browseFormat===20?displayBox(pack):wrap(pack)}<span class="market-rate">${browseFormat===20?'Save 15%':esc(time(pack))+' refill'}</span></span>
        <span class="market-caption"><small>${esc(row.topic)}</small><strong>${esc(pack.title)}</strong>
        ${row.hits?'<b>'+row.hits+' missing from pins</b>':''}${evidence(pack)}<span>${row.available ? row.missing+' of '+row.pool.length+' uncollected' : 'Unlock at '+row.level+' subjects'}</span>
        <b>${browseFormat===20?cash(exchange.buyPrice(pack,20))+' / box':singlePrice(pack)}</b></span></button>`;
    }
    function grid(){
      body.querySelector('[data-deals]').hidden=!!(topic||query.trim()||browseFormat!==1);
      const input=search.parse(query,verifiedTags);
      const needle=input.normalized;
      matchById=new Map();
      let rows=ranked(records.filter(row=>!topic||row.topic===topic));
      if(needle){
        rows=rows.filter(row=>{
          const result=search.match(row,input);
          if(result) matchById.set(row.pack.id,result);
          return Boolean(result);
        });
        rows.sort((a,b)=>search.compare(matchById.get(a.pack.id),matchById.get(b.pack.id),input));
      } else if(!topic&&!rows.some(row=>row.chance)) rows=varied(rows);
      const feature=!topic&&!needle && rows[0]?.available && rows[0].newGround>0 ? rows[0] : null;
      const dest=body.querySelector('[data-listing]');
      dest.innerHTML='<div class="market-section"><h3>'+(needle?'Search results':esc(topic||(browseFormat===20?'Booster boxes':'All boosters')))+'</h3><span>'+rows.length+' editions</span></div>'+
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
      bindChoices(dest);
      dest.querySelector('[data-more]')?.addEventListener('click',()=>{const old=limit;limit+=12;grid();dest.querySelectorAll('.market-tile')[old]?.focus({preventScroll:true});});
    }
    function browse(focusId){
      inventory();
      const rewards=gear.rewards();
      body.innerHTML=mast(true)+`<section class="market">
        <div class="market-aisle" role="group" aria-label="Shop sections">
          <button type="button" data-aisle="1" aria-pressed="${!upgrades&&browseFormat===1}">Boosters</button>
          <button type="button" data-aisle="20" aria-pressed="${!upgrades&&browseFormat===20}">Boxes <span>−15%</span></button>
          <button type="button" data-show-gear aria-pressed="${upgrades}">Upgrades${rewards.length?'<span>'+rewards.length+'</span>':''}</button>
          <button type="button" data-store-market aria-label="Card Marketplace">Market</button>
        </div>
        <div data-gear-status role="status" tabindex="-1"></div>
        ${upgrades?desk(rewards):`<div data-deals>${specials()}</div><div class="market-search">
          <input type="search" aria-label="Search the shop" data-search placeholder="Pack or subject">
          <select aria-label="Topic" data-topic><option value="">All topics</option>${topics.map(t=>'<option>'+esc(t)+'</option>').join('')}</select>
        </div><div data-listing></div>`}</section>`;
      launchDialog();
      bindSpecials();
      async function useGear(button,action,message){
        button.disabled=true;
        let ok=false;
        try {ok=await action();} catch {ok=false;}
        refresh();
        if(!dialog.open||!body.contains(button))return;
        scroll=dialog.scrollTop;
        browse();
        const earned=body.querySelector('.earned');
        if(earned&&button.hasAttribute('data-earned'))earned.open=true;
        const status=body.querySelector('[data-gear-status]');
        status.textContent=ok?message:'Action unavailable. Check game cash and pocket space.';
        status.focus();
      }
      body.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=()=>{
        const panel=b.closest('details');
        panel.open=false;
        panel.querySelector('summary').focus();
      });
      body.querySelector('[data-upgrade]')?.addEventListener('click',event=>useGear(event.currentTarget,()=>engine.upgrade(),'Pocket expanded.'));
      body.querySelectorAll('[data-gear]').forEach(b=>b.onclick=()=>useGear(b,()=>gear.unlock(b.dataset.gear),gear.rules[b.dataset.gear].title+' unlocked.'));
      body.querySelectorAll('[data-earned]').forEach(b=>b.onclick=()=>useGear(b,()=>gear.claim(b.dataset.earned),'Collector’s Edition pack added to your pocket.'));
      body.querySelectorAll('[data-counter],[data-reserve]').forEach(b=>b.onclick=()=>useGear(b,()=>gear.counter(b.dataset.packId,Number(b.dataset.reserve??b.dataset.counter),b.hasAttribute('data-reserve')),b.hasAttribute('data-reserve')?'Counter pick reserved.':'Pack added to your pocket.'));
      body.querySelector('[data-store-market]').onclick=()=>{scroll=dialog.scrollTop;window.WikiMarket.open(()=>{
        if(dialog.open){refresh();browse();body.querySelector('[data-store-market]')?.focus({preventScroll:true});}
      },null,false,id=>product(id));};
      body.querySelectorAll('[data-aisle],[data-show-gear]').forEach(button=>button.onclick=()=>{
        upgrades=button.hasAttribute('data-show-gear');
        if(!upgrades)browseFormat=Number(button.dataset.aisle);
        scroll=0;
        browse();
        body.querySelector('.market-aisle [aria-pressed=true]').focus({preventScroll:true});
      });
      if(upgrades){dialog.scrollTop=scroll;return;}
      const search=body.querySelector('[data-search]'),filter=body.querySelector('[data-topic]');
      search.value=query;filter.value=topic;
      search.oninput=()=>{query=search.value;limit=12;grid();};
      filter.onchange=()=>{topic=filter.value;limit=12;grid();};
      grid();dialog.scrollTop=scroll;
      if(focusId)body.querySelector('[data-product="'+focusId+'"]')?.focus({preventScroll:true});
    }
    function product(id,receipt='',preserve=false,justBought=false){
      const pack=merch.canonical(id);
      if(!pack||!map.has(pack.id)){browse();return;}
      const row=map.get(pack.id);
      if(!preserve)format=browseFormat;
      const v=engine.stock(),free=bag().capacity-v.total,unit=exchange.buyPrice(pack);
      const offer=engine.visitorOffer(pack.id), quote=format===1?offer:null;
      const price=quote?.price??exchange.buyPrice(pack,format);
      const box=exchange.buyPrice(pack,20);
      const locked=!row.available,needsMount=!pack.atlas&&!bag().unlocked.includes(pack.id);
      const blockers=[];
      if(locked)blockers.push('Collect '+row.level+' different subjects to unlock this wrapper.');
      else if(needsMount)blockers.push('Mount this original wrapper once to unlock purchases.');
      if(free<format)blockers.push('Needs '+format+' free pocket '+(format===1?'slot':'slots')+'. You have '+free+'.');
      if(engine.state.wallet.cents<price)blockers.push('You need '+cash(price-engine.state.wallet.cents)+' more in game cash.');
      body.innerHTML=mast()+`<section class="market market-product">
        <button type="button" class="market-back" data-back>← Browse boosters</button>
        <div class="market-detail"><div class="market-showcase ${format===20?'is-box':''}" style="${ink(pack)}">${format===20?displayBox(pack,'eager'):wrap(pack,'eager')}</div>
        <div class="market-info"><small>${esc(row.topic)}</small><h2 id="guide-title">${esc(pack.title)}</h2>
        ${pack.fixedPool?'<p>'+esc(pack.description)+'</p>':''}
        <p><strong>${row.missing} of ${row.pool.length}</strong> missing from your binder</p>
        <p class="market-samples">${pack.focusSet ? esc("Four cards from "+window.ODD_SETS.find(s=>s.id===pack.focusSet).title+" per booster.") : evidence(pack)||esc(row.samples.join(" · "))}</p>
        <button type="button" class="market-text" data-store-pool>View possible pulls</button>
        ${(v.stock[pack.id]||0)>0?'<button type="button" class="btn btn-line" data-held-pack>Go to sealed packs · '+v.stock[pack.id]+' owned</button>':''}
        <div class="market-mount"><span><strong>Free refill</strong>One pack every ${esc(time(pack))}</span><div class="mount-options">${mountPicker(pack,locked)}</div></div>

        </div></div><div class="market-checkout"><h3>Buy sealed packs</h3>
        ${offer?'<p class="market-help">Traveling merchant · 15% off your first single from this week’s case. Boxes have separate pricing.</p>':''}
        <div class="market-formats" role="group" aria-label="Choose booster quantity">
        <button type="button" data-qty="1" aria-pressed="${format===1}"><strong>Single booster</strong><span>7 cards</span><b>${singlePrice(pack,offer)}</b></button>
        <button type="button" data-qty="20" aria-pressed="${format===20}"><strong>Booster box</strong><span>20 packs · 15% off</span><b><s>${cash(unit*20)}</s> ${cash(box)}</b></button></div>
        <div class="market-buy"><span>${free} / ${bag().capacity} pocket slots free</span><button type="button" data-buy="${pack.id}" ${blockers.length?'disabled':''}>Buy ${format===20?'box':'booster'} · ${cash(price)}</button></div>
        <p class="market-help">${esc(blockers.join(' ')||'Purchased packs go straight to your shelf.')}</p></div>
        <div class="market-purchase-result"><p class="market-receipt" role="status">${esc(receipt)}</p>${justBought?'<button type="button" class="btn btn-light" data-open-purchase>'+esc('Open '+pack.title)+'</button>':''}</div></section>`;
      launchDialog();
      const openPurchase=body.querySelector('[data-open-purchase]');
      if(openPurchase){
        openPurchase.onclick=()=>{dialog.close();actions.openPack(pack.id);};
        openPurchase.focus({preventScroll:true});
        openPurchase.scrollIntoView({block:'nearest'});
      }
      body.querySelector('[data-back]').onclick=()=>browse(pack.id);
      body.querySelector('[data-held-pack]')?.addEventListener('click',()=>{dialog.close();window.OddSelectPack(pack.id);});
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
          const ok=await engine.buy(pack.id,count,quote);
          if(ok)actions.purchased(pack.id,count);
          refresh();inventory();
          if(dialog.open&&body.contains(clicked))product(pack.id,ok?count+' sealed '+(count===1?'pack':'packs')+' added to your shelf.':quote?'Purchase canceled. Check the current offer, balance and shelf space.':'Purchase could not be completed. Check game cash and pocket space.',true,ok);
        }catch{if(dialog.open&&body.contains(clicked))product(pack.id,'Could not confirm the purchase. Check your shelf before trying again.',true);}
        finally{processing=false;}
      };
      if(!preserve){dialog.scrollTop=0;const title=body.querySelector('#guide-title');title.tabIndex=-1;title.focus({preventScroll:true});}
    }
    if(initialId&&initialId!=='traveler'){inventory();product(initialId);}else browse();
  }
  window.OddStore={open};
})();

