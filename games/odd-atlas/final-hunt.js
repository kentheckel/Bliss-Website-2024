// A hunt is one physical pocket. A subject alone cannot identify it.
window.WikiFinalHunt=(()=>{
  'use strict';
  const E=window.OddEngine;
  const decks=new Map(OddCatalogBrowser.collectingDecks().map(d=>[d.rewardKey,d]));
  const cash=OddExchange.cash;
  function el(tag,text,cls){
    const n=document.createElement(tag);
    if(text!=null)n.textContent=text;
    if(cls)n.className=cls;
    return n;
  }
  function button(text,click,cls='fh-btn'){
    const b=el('button',text,cls);
    b.type='button';b.onclick=click;return b;
  }
  const same=(a,b)=>a?.key===b.key&&a?.id===b.id;
  const watches=s=>Array.isArray(s.story.huntAlerts)?s.story.huntAlerts:[];
  function target(record){
    if(!record)return;
    const deck=decks.get(record.key),card=deck?.cards.find(c=>c.id===record.id);
    if(card)return {deck,card};
  }
  function final(deck,card,filing){
    return deck&&decks.has(deck.rewardKey)&&filing.count(deck)===deck.cards.length-1&&!filing.slot(deck,card);
  }
  function alerts(data){
    const matches=[];
    for(const watch of watches(E.state)){
      const goal=target(watch);
      if(!goal||!Number.isSafeInteger(watch.cents)||watch.cents<1)continue;
      const {deck,card}=goal;
      let best;
      for(const l of data.listings||[]){
        if(l.mine||!(l.ask>0&&l.ask<=watch.cents)||best&&l.ask>=best.ask)continue;
        if(l.expires_at&&Date.parse(l.expires_at)<=Date.now())continue;
        if(WikiFiling.accepts(deck,card,l))best=l;
      }
      if(best)matches.push({deck,card,offer:best});
    }
    return matches;
  }
  function open(deck,card,api){
    const back=()=>{location.hash='binder/'+encodeURIComponent(WikiDeckGallery.keyOf(deck));};
    OddCatalogBrowser.showCardRoutes(card,api,window.WikiOpenShop,deck,back);
  }
  function shortcut(main,api){
    if(!main?.querySelector('.shop-hero'))return;
    const goal=target(E.state.story.finalHunt);
    main.querySelector('.fh-resume')?.remove();
    const focus=main.querySelector('.desk-focus');
    if(focus)focus.hidden=Boolean(goal);
    if(!goal)return;
    const {deck,card}=goal;
    const b=button(null,()=>open(deck,card,api),'fh-resume');
    const words=el('span');
    words.append(el('small','Final Card Hunt · '+deck.title),el('strong',[card.title,card.editionLabel].filter(Boolean).join(' · ')));
    b.append(el('i','✧'),words,el('b','Resume ›'));
    main.querySelector('.pack-desk')?.before(b);
  }
  function alertControl(deck,card){
    const key={key:deck.rewardKey,id:card.id};
    const details=el('details',null,'fh-alert');
    const summary=el('summary'),form=el('form'),price=el('input'),caption=el('label','Notify me in the bell at or below');
    const message=el('small','Only matching listings count. Alerts stop when this pocket is filled.');
    message.setAttribute('role','status');
    price.type='text';price.inputMode='decimal';price.placeholder='0.00';price.autocomplete='off';
    price.maxLength=10;price.setAttribute('aria-label','Maximum price in game dollars');
    const save=button('Set alert',null);save.type='submit';
    const remove=button('Remove alert',()=>change(null),'fh-remove');
    const controls=el('div');controls.append(el('span','$'),price,save);
    caption.htmlFor=price.id='fh-price';form.append(caption,controls,message,remove);
    details.append(summary,form);
    function update(){
      const current=watches(E.state).find(w=>same(w,key));
      summary.textContent=current?'Price alert · '+cash(current.cents)+' or less':'Set a price alert';
      remove.hidden=!current;save.textContent=current?'Update':'Set alert';
      price.value=current?(current.cents/100).toFixed(2):'';
    }
    function change(cents){
      const ok=E.campaignTransaction(s=>{
        if(cents&&!final(deck,card,WikiFiling.index(s)))return false;
        const next=watches(s).filter(w=>!same(w,key));
        if(cents)next.push({...key,cents});
        if(next.length)s.story.huntAlerts=next;else delete s.story.huntAlerts;
        return true;
      },true);
      if(!ok){message.textContent='Could not save. Reopen this binder and try again.';return;}
      message.textContent='Only matching listings count. Alerts stop when this pocket is filled.';
      update();details.open=false;summary.focus({preventScroll:true});
      window.dispatchEvent(new Event('wiki:hunt'));
    }
    form.onsubmit=event=>{
      event.preventDefault();
      const raw=price.value.trim().replace(/^\$/,'').replace(',','.');
      const cents=Math.round(Number(raw)*100);
      if(!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(raw)||!Number.isSafeInteger(cents)||cents<1){
        message.textContent='Enter a price of at least $0.01, with up to two decimals.';price.focus();return;
      }
      change(cents);
    };
    update();return details;
  }
  function friends(deck,card){
    const box=el('section',null,'fh-friends'),results=el('div');
    results.setAttribute('aria-live','polite');
    if(!window.OddAccount?.signedIn){
      const link=el('a','Sign in to check friends’ trades ›','fh-btn');link.href='./player/';
      box.append(link);return box;
    }
    const check=button('Check friends for trades',async()=>{
      check.disabled=true;results.replaceChildren(el('small','Checking prints marked for trade…'));
      try{
        const {friends}=await WikiSocial.call('home');
        if(!box.isConnected)return;
        const list=el('div');
        let failed=0;
        // Check only on request, in small batches. Never infer willingness
        // to trade from a shared inventory, pin or wishlist.
        for(let i=0;i<friends.length;i+=3){
          if(!box.isConnected)return;
          const profiles=await Promise.allSettled(friends.slice(i,i+3).map(p=>WikiSocial.call('profile',{id:p.id})));
          for(const r of profiles){
            if(r.status==='rejected'){failed++;continue;}
            const p=r.value;
            if(p.relation!=='friend')continue;
            const matches=(p.forTrade||[]).filter(c=>WikiFiling.accepts(deck,card,c));
            for(const c of matches){
              const finish=OddBinder.editionLabel({card,kind:c.finish,grade:c.grade,serial:c.serial});
              const trade=button(null,()=>WikiPrivateTrades.open(p,c),'fh-trade');
              const who=el('span',p.name||'Collector '+p.code);
              who.append(el('small',finish+' · '+(c.grade/1e6).toFixed(6)));
              trade.append(who,el('b','Offer trade ›'));list.append(trade);
            }
          }
        }
        results.replaceChildren(list);
        if(!friends.length){
          const add=el('a','Add a friend ›');add.href='#friends/add';
          add.onclick=()=>box.closest('dialog')?.close();results.append(add);
        }else if(!list.childElementCount&&!failed)results.append(el('small','No friends have this print marked for trade.'));
        if(failed)results.append(el('small','Some profiles couldn’t load. Try again.'));
      }catch{results.textContent='Couldn’t check friends. Try again.';}
      finally{check.disabled=false;check.textContent='Check friends again';}
    });
    box.append(check,results);return box;
  }
  function recommendations(section,card,retail,wrappers,makeWrapper){
    const bag=E.state.pocket,w=bag.workshop;
    const best=retail.find(r=>!r.lock);
    if(best){
      const hit=wrappers.get(best.pack.id);
      hit.classList.add('fh-best');
      hit.prepend(el('strong','Best odds in the shop','fh-rank'));
    }
    let free=0;
    for(const [i,m] of bag.mounts.entries()){
      if(!m||!['press','foil'].includes(w.machines[i]))continue;
      const chance=E.editionChance(m.id,card);
      if(!chance)continue;
      const row=wrappers.get(m.id)||makeWrapper(E.gear.pack(m.id),chance);
      const note=el('div',null,'fh-refill'),clock=el('span');
      clock.dataset.wClock=i;
      note.append(el('strong','Free refill · Tray '+(i+1)),clock);
      row.append(note);free++;
    }
    if(!free&&!section.querySelector('.refill-guide')&&w.machines.some(k=>['press','foil'].includes(k))){
      const eligible=retail.filter(r=>r.ready&&!r.pack.collectorBase&&r.lock!=='Out of shop today')
        .sort((a,b)=>b.score-a.score||a.price-b.price)[0];
      if(eligible)wrappers.get(eligible.pack.id).append(el('small','Mount in the shop for free refills','fh-mount'));
    }
    if(free){
      WikiWorkshop.tick(section);
      const timer=setInterval(()=>section.isConnected?WikiWorkshop.tick(section):clearInterval(timer),1000);
    }
    // A sealed copy keeps its own odds even for a retired or foil wrapper.
    // Bring held options within reach without changing retail ranking.
    const held=[...section.querySelectorAll('.finder-sealed')];
    if(held.length){
      const total=held.reduce((n,b)=>n+bag.stock[b.dataset.shelfPack],0);
      const preview=held.sort((a,b)=>E.editionChance(b.dataset.shelfPack,card)-E.editionChance(a.dataset.shelfPack,card))[0];
      const id=preview.dataset.shelfPack;
      const jump=button(null,()=>preview.click(),'fh-jump');
      const words=el('span');
      words.append(el('small',total+' sealed on your shelf'),el('strong',E.gear.pack(id).title));
      const percent=(E.editionChance(id,card)*100).toLocaleString(undefined,{maximumSignificantDigits:3});
      words.append(el('span',percent+'% per pack'));
      jump.append(words,el('b','Preview ›'));
      section.querySelector('h3').after(jump);
    }
  }
  function decorate(body,deck,card,filing,api){
    const single=body.querySelector('.finder-single');
    const key={key:deck.rewardKey,id:card.id};
    const reward=OddCatalogBrowser.earnedOnly(card);
    const ribbon=el('section',null,'fh-focus');
    const focus=button(null,()=>{
      const previous=E.state.story.finalHunt,active=same(previous,key);
      const ok=E.campaignTransaction(s=>{
        if((previous||s.story.finalHunt)&&(!previous||!s.story.finalHunt||!same(previous,s.story.finalHunt)))return false;
        if(!final(deck,card,WikiFiling.index(s)))return false;
        if(active)delete s.story.finalHunt;
        else s.story.finalHunt=key;
        return true;
      },true);
      if(!ok){info.textContent='Couldn’t update. Reopen the binder to check this slot.';return;}
      paint();shortcut(document.querySelector('#main'),api);
    });
    const info=el('small');
    function paint(){
      const current=E.state.story.finalHunt;
      const active=same(current,key);
      focus.textContent=active?'Tracking ✓':current?'Switch hunt':'Track hunt';
      focus.setAttribute('aria-pressed',String(active));
      info.textContent=active?(reward?'Tracked in the Pack Room. Your next eligible reward goes here.':
        'Tracked in the Pack Room. The next eligible pull goes here.'):
        current?'Replace your active hunt for '+(target(current)?.card.title||'another card')+'?':
        reward?'File your next matching reward here. Resume from the Pack Room.':
        'File your next matching pull here. Resume from the Pack Room.';
      // An earned one-off can only be moved. Keep any existing tracker removable.
      ribbon.hidden=reward&&api.owned(card.id)&&!active;
    }
    paint();ribbon.append(focus,info);
    const loose=filing.candidates(deck,card).some(c=>!filing.bySerial.has(c.serial));
    single.prepend(ribbon);
    if(loose)single.querySelector('.finder-owned')?.classList.add('fh-available');
    if(!reward){
      if(window.OddAccount?.signedIn)single.append(alertControl(deck,card));
      single.append(friends(deck,card));
    }
  }
  function shelf(panel,api,filing){
    const hunts=[];
    for(const pin of [...api.state.pinnedSets].reverse()){
      const deck=decks.get(pin)||decks.get('set:'+pin);
      if(!deck||filing.count(deck)!==deck.cards.length-1||filing.completed(deck))continue;
      const card=deck.cards.find(c=>!filing.slot(deck,c));
      if(card)hunts.push({deck,card});
    }
    if(!hunts.length)return;
    const band=el('section',null,'fh-shelf');
    band.append(el('h2',hunts.length===1?'Final Card Hunt':'Final Card Hunts · '+hunts.length));
    const track=el('div');
    for(const {deck,card} of hunts){
      const b=button(null,()=>open(deck,card,api),'fh-tile');
      const name=el('span');
      name.append(el('small',deck.title+' · '+(deck.cards.length-1)+'/'+deck.cards.length),el('strong',[card.title,card.editionLabel].filter(Boolean).join(' · ')));
      b.append(WikiDeckGallery.cover(card,card.title,deck.shelf),name,el('b','Hunt ›'));track.append(b);
    }
    band.append(track);panel.append(band);
  }
  return {final,decorate,recommendations,alerts,shortcut,open,shelf};
})();
