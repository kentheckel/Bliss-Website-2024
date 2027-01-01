(function () {
  'use strict';
  const engine = window.OddEngine;
  window.WikiDiscovery?.start();
  const state = engine.state;
  const binder = window.OddBinder;
  const story = window.OddStory;
  const cards = window.ODD_CARDS;
  const room = window.OddPackRoom;
  const shelfKey = window.OddAccount.storageKey + '.selected-wrapper';
  let lastWrapper;
  try { lastWrapper = sessionStorage.getItem(shelfKey); } catch {}
  const preferred = engine.gear.pack(lastWrapper) ? lastWrapper : null;
  let selectedPack = preferred ||
    (state.packsOpened ? state.pocket.equipped : 'transit');
  function rememberWrapper(id) {
    selectedPack = room.get(id).id;
    try { sessionStorage.setItem(shelfKey, selectedPack); } catch {}
  }
  const byId = new Map(cards.map(card => [card.id, card]));
  const $ = selector => document.querySelector(selector);
  const main = $('#main');
  const packDialog = $('#pack-dialog');
  const guideDialog = $('#guide-dialog');
  const packBody = $('#pack-content');
  const marks = {
    ink:'<path d="M12 2c-2.2 3.6-7 9.2-7 13a7 7 0 0 0 14 0c0-3.8-4.8-9.4-7-13Z"/><path d="M8.5 15c0 2 1.3 3.3 3.5 3.5"/>',
    search:'<circle cx="10" cy="10" r="6.5"/><path d="m15 15 5.5 5.5"/>',
    pack:'<path d="m5 3 2 1 2-1 2 1 2-1 2 1 2-1 2 1v16l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><path d="M6 7h12M6 17h12m-8-4 2-3 2 3-2 2z"/>',
    collection:'<rect x="5" y="2" width="14" height="20" rx="2"/><path d="m12 6 4 6-4 6-4-6z"/>',
    binder:'<path d="M3 5.5c3.7-1.1 6.5-.7 9 1.2 2.5-1.9 5.3-2.3 9-1.2v14c-3.6-1-6.5-.5-9 1-2.5-1.5-5.4-2-9-1z"/><path d="M12 7v13"/>',
    story:'<rect x="2.5" y="4.3" width="19" height="15.3" rx="2"/><path d="m3.5 6 8.5 6.3L20.5 6"/>',
    sound:'<path d="m4 9 4 0 5-4v14l-5-4H4z"/><path d="M16 8.6a5.4 5.4 0 0 1 0 6.8m2.6-9.5a9 9 0 0 1 0 12.2"/>',
    mute:'<path d="m3 9 4 0 5-4v14l-5-4H3z"/><path d="m16 9 5 6m0-6-5 6"/>',
    shop:'<path d="M4 10h16l-1.5-6h-13zM5 10v10h14V10M9 20v-6h6v6M4 10c0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0"/>',
    friends:'<circle cx="9" cy="8" r="3.6"/><path d="M2 20a7 7 0 0 1 14 0M15 4.6a3.6 3.6 0 0 1 0 6.8M17.3 14a6.8 6.8 0 0 1 4.7 6"/>',
    profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    settings:'<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>',
    cards:'<rect x="8" y="6" width="11" height="15" rx="2"/><path d="m5 17-2-13c0-.8.6-1.5 1.5-1.5l9-1"/>',
    spark:'<path d="m12 2 1.8 7.8L21 12l-7.2 2.1L12 22l-2.1-7.9L3 12l6.9-2.2Z"/>',
    close:'<path d="m6 6 12 12M18 6 6 18"/>',
    bookOpen:'<path d="M4 4h11a3 3 0 0 1 3 3v14H6.5A2.5 2.5 0 0 1 4 18.5zm0 14c.7-.9 1.5-1.2 2.6-1.2H18M8 8h6m-6 3h4"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.35"/>',
    check:'<path d="m4 12 5 5L20 6"/>'
  };
  const icon = (name, size=19) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${marks[name] || ''}</svg>`;
  const pages = [['packs','pack','Pack room'],['binder/my-cards','collection','My cards'],['binder','binder','Binders'],['story','story','Archives'],['friends','friends','Friends']];
  const menu = () => pages.map(([page,mark,label])=>`<a class="nav-link" href="#${page}" data-page="${page}">${icon(mark)}<span>${page==='packs'?'Pack<span class="room-word"> room</span><span class="pack-plural">s</span>':label}</span></a>`).join('');
  $('#desktop-nav').innerHTML = menu();
  $('#mobile-nav').innerHTML = menu();
  const shopButton=document.createElement('button');
  shopButton.type='button';shopButton.className='icon-btn mast-shop';shopButton.title='Shop · Boosters & Card Market';
  shopButton.setAttribute('aria-label','Shop');shopButton.innerHTML=icon('shop',20)+'<span>Shop</span>';
  $('.mast-actions').prepend(shopButton);
  const utilities=document.createElement('details'),trigger=document.createElement('summary'),tray=document.createElement('div');
  utilities.className='mast-more game-menu';trigger.textContent='Menu';tray.className='mast-tray menu-sheet';
  const account=$('#account'),sound=$('#sound'),settings=$('#settings');
  const quickMarket=document.createElement('button');
  quickMarket.type='button';quickMarket.innerHTML=icon('cards')+'Card Marketplace';
  quickMarket.onclick=()=>window.WikiMarket.open();
  account.insertAdjacentHTML('afterbegin',icon('profile',17));
  const display=document.createElement('button');
  display.type='button';display.innerHTML=icon('profile')+'My profile & display case';
  display.onclick=()=>location.hash='friends/me';
  tray.append(display,quickMarket);
  const updateButton=document.createElement('button');
  updateButton.type='button';updateButton.textContent='What’s new';updateButton.onclick=()=>openRelease();
  tray.append(updateButton);
  // Each row is one control. Replacing the speaker SVG during a click in
  // a wrapping label otherwise triggers a second, forwarded click.
  tray.append(sound,settings,$('.arcade-return'));utilities.append(trigger,tray);$('.mast-actions').append(utilities);
  // Use native disclosures for keyboard support. Only dismiss transient action lists.
  function dismiss(menu){menu.open=false;menu.querySelector('summary').focus({preventScroll:true});}
  document.addEventListener('click',event=>{
    for(const menu of document.querySelectorAll('details.game-menu[open]')){
      if(!menu.contains(event.target))menu.open=false;
      else if(event.target.closest('button,a'))dismiss(menu);
    }
  },true);
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape')return;
    const menu=event.target.closest('details.game-menu[open]');
    if(menu){event.preventDefault();dismiss(menu);}
  });
  // Pointer activation inside a disclosure should return focus to its trigger on dialog close.
  document.addEventListener('focusin',event=>{
    for(const menu of document.querySelectorAll('details.game-menu[open]')){
      // WebKit can focus the main region or the containing market dialog
      // between press and click. Let the click handler dismiss these menus.
      if(event.target===main && menu.classList.contains('binder-more'))continue;
      if(menu.classList.contains('mx-more') && event.target===menu.closest('.collector-market-room'))continue;
      if(!menu.contains(event.target))menu.open=false;
    }
  });
  const ledger=document.createElement('div');ledger.className='mast-ledger';
  const inventory=document.createElement('a');inventory.href='#binder/my-cards';
  const balance=document.createElement('button');balance.type='button';balance.onclick=()=>window.OddStore.enter();
  ledger.append(account,inventory,balance);document.querySelector('.mast').append(ledger);
  function updateLedger(){
    const n=Object.values(state.collection).reduce((sum,h)=>sum+Object.values(h).reduce((v,x)=>v+(Number.isSafeInteger(x)?x:0),0),0);
    inventory.textContent=n.toLocaleString()+(n===1?' card':' cards');
    balance.textContent=window.OddExchange.cash(state.wallet.cents)+' cash';
    for(const total of document.querySelectorAll('.mx-wallet strong'))total.textContent=window.OddExchange.cash(state.wallet.cents);
  }
  window.addEventListener('atlas:ledger',updateLedger);updateLedger();
  function openShop(id,mountSlot,visit) {
    room.openStore(guideDialog,topBar,render,id,{
      mountSlot,visit,
      prepareAudio,
      purchased(packId,quantity) { rememberWrapper(packId); chime(quantity===20?'box':'checkout'); },
      openPack:packId=>selectPack(packId,{preview:true})
    });
  }
  window.WikiOpenShop=openShop;
  function workshop(){
    if(guideDialog.open)guideDialog.close();
    window.WikiWorkshop.open(()=>{updateLedger();if(active==='packs')home();});
  }
  document.addEventListener('click',ev=>{if(ev.target.closest('[data-workshop]'))workshop();});
  shopButton.onclick=()=>window.OddStore.enter();
  settings.innerHTML = icon('bookOpen',19)+'Field guide';
  const edition = finish => finish === 'Illustrator' ? 'Illustrator Edition' : finish === 'Archive' ? 'Archive Edition' : finish;
  function escapeHTML(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function art(pull) {
    if (pull.finish === 'Illustrator') return `./assets/illustrator/${pull.id}.webp`;
    if (pull.finish === 'Full Art' && window.WikiEditions.illustrators.includes(pull.id)) return './assets/illustrator/' + pull.id + '.webp';
    if (pull.finish === 'Full Art' && window.WikiEditions.authoredFull.includes(pull.id)) return `./assets/fullart/${pull.id}.webp`;
    return byId.get(pull.id).image;
  }
  let active = '';
  let quietTimer;
  let cleanupOpening = null;
  let summary = null;
  const filedRun = [];
  const {prepare:prepareAudio,play:chime,silence}=window.AtlasFeedback;
  let focusAfterPack = null;
  function toast(words) {
    const node = $('#toast');
    node.textContent = words;
    node.classList.add('visible');
    clearTimeout(quietTimer);
    quietTimer = setTimeout(()=>node.classList.remove('visible'),1900);
  }
  // The first sound can be delayed until a flip or save finishes. Unlock
  // audio during the gesture, including after returning to a suspended tab.
  const primeAudio=()=>{if (state.sound) prepareAudio();};
  for(const event of ['pointerup','keydown'])document.addEventListener(event,primeAudio,true);
  window.addEventListener('atlas:night-bell',()=>chime('deskBell'));
  function syncSound() {
    if(!state.sound)silence();
    for (const button of document.querySelectorAll('#sound,[data-sound]')) {
      button.innerHTML=icon(state.sound?'sound':'mute');
      if(button===sound)button.insertAdjacentHTML('beforeend','Game sound <span>'+(state.sound?'On':'Off')+'</span>');
      button.title=state.sound?'Turn sound off':'Turn sound on';
      button.setAttribute('aria-label',button===sound?'Game sound':button.title);
      button.setAttribute('aria-pressed',String(state.sound));
    }
  }
  function toggleSound() {
    state.sound=!state.sound;
    engine.save();
    syncSound();
    if(state.sound)chime();
    toast(state.sound?'Sound on':'Sound off');
  }
  $('#sound').onclick=toggleSound;
  const api = {
    state, save:engine.save, grant:engine.grant, owned:engine.owned, finish:engine.finish,
    earnReward:engine.earnReward, showRewards, toast,
    finishingPull:deck=>summary && window.WikiPackProgress.finisher(filedRun,deck),
    inspect:(id,finish)=>binder.inspect(id,api,finish), signal:chime, openPacks:()=>navigate('packs')
  };
  window.addEventListener('wiki:open-hunt',({detail})=>WikiFinalHunt.open(detail.deck,detail.card,api));
  function showRewards() {
    if(window.OddAccount.paused)return;
    return window.OddCelebration.showRewards(api,{after:()=>{if(!packDialog.open) render();}});
  }
  function selectPack(id,{preview=false}={}) {
    // A hashchange closes both dialogs. Stay on the current page for shop
    // details, or finish moving to the pack room before showing a seal.
    if(!(engine.stock().stock[id]>0))return openShop(engine.gear.pack(id)?.collectorBase||id);
    rememberWrapper(id);
    if(preview){
      // Empty My Cards offers a first pack. Carry the original task through
      // the preview so closing the wrapper still offers a way back.
      if(visit?.path==='binder/my-cards')visit.path='packs';
      if(location.hash!=='#packs')history.pushState(history.state,'','#packs');
      render();
      return startPack(id);
    }
    if(location.hash==='#packs'||!location.hash)home();
    else navigate('packs');
  }
  window.OddSelectPack=selectPack;
  function navigate(name) {
    if(location.hash===`#${name}`) render();
    else location.hash=name;
  }
  // A shortcut keeps its return action only for this visit, including
  // redraws after a pack opening or an inventory sync. Never put it in a save.
  let visit;
  function visitPage(path,options={}) {
    // The shop, counter and profile can each have opened the next dialog.
    for(const d of [...document.querySelectorAll('dialog[open]')].reverse())d.close('navigate');
    const owner=window.OddAccount.storageKey;
    // A second shortcut can open on top of a first one (trade → cards → sell
    // → cards). Restore the older return action underneath the reopened dialog.
    const previous=visit?.owner===owner && visit?.path===path && visit.options.returnLabel!==options.returnLabel ? visit : null;
    visit=path==='packs'||path==='binder/my-cards'?{path,owner,options,initial:options,previous}:null;
    navigate(path);
    main.scrollTop=0;
    window.scrollTo({top:0,behavior:'instant'});
  }
  binder.openCards=options=>visitPage('binder/my-cards',options);
  binder.openBook=path=>visitPage(path.replace(/^#/,''));
  room.open=options=>visitPage('packs',options);
  function showReturn(heading) {
    main.querySelector('[data-visit-return]')?.remove();
    if(!visit || !heading)return;
    const {returnLabel,onReturn}=visit.options;
    if(!returnLabel || !onReturn)return;
    const button=document.createElement('button');
    button.type='button';
    button.className='btn btn-line';
    button.dataset.visitReturn='';
    button.textContent='← '+returnLabel;
    button.onclick=()=>{
      if(!button.isConnected || !visit || visit.owner!==window.OddAccount.storageKey)return;
      visit=visit.previous;
      showReturn(heading);
      onReturn();
    };
    heading.before(button);
  }

  window.addEventListener('atlas:challenge',event=>visitPage('story/'+event.detail));
  function nextPackId(preferred) {
    const stock=engine.stock().stock;
    return stock[preferred]>0 ? preferred : Object.keys(stock).find(id=>stock[id]>0);
  }
  let recentBinder;
  function home() {
    main.onclick=null;
    const count=window.OACampaignCollection.subjectCount(cards,engine.owned);
    const fresh=!state.packsOpened&&!count;
    const total=window.OACampaignCollection.subjectCount(cards).toLocaleString();
    const filing=window.WikiFiling.index(state);
    const tracked=binder.setProgress(api,filing);
    // Only suggest real progress. A pin always wins, even before the first pull.
    const pins=tracked.filter(row=>row.pinned&&!row.complete);
    const candidates=pins.length ? pins : tracked.filter(row=>row.amount&&!row.complete);
    const left=row=>row.group.length-row.amount;
    const activeBook=candidates.slice().sort((a,b)=>left(a)-left(b)||
      Number(b.deck.rewardKey===recentBinder)-Number(a.deck.rewardKey===recentBinder)||
      b.amount-a.amount||a.set.title.localeCompare(b.set.title))[0];
    const lastCard=activeBook&&left(activeBook)===1&&activeBook.group.find(c=>!filing.slot(activeBook.deck,c));
    const path=row=>row.deck.campaign?'#binder/campaign':'#binder/'+encodeURIComponent(row.set.id);
    const focus=activeBook;
    const gaps=focus&&!lastCard?activeBook.group.filter(card=>!filing.slot(activeBook.deck,card)&&engine.drawable(card.id)):[];
    const canDraw=gaps.length>0;
    // Only describe known presses. A rotating or random machine can also help.
    const bag=state.pocket;
    const presses=bag.mounts.filter((m,i)=>m&&bag.workshop.limits[i]>0);
    const stalled=canDraw&&presses.length&&bag.workshop.machines.every(k=>k==='press'||k==='foil')&&
      !presses.some(m=>gaps.some(c=>engine.editionChance(m.id,c)>0));
    const coverFor=({set,group,deck})=>{
      if(deck.edition)return window.WikiDeckGallery.editionCover(deck);
      const subject=group.find(card=>filing.slot(deck,card)) || group[0];
      return window.WikiDeckGallery.cover(subject,set.title,deck.shelf||subject?.atlas?.shelf||'WikiTCG');
    };
    selectedPack=nextPackId(selectedPack) || state.pocket.equipped;
    const current = room.get(selectedPack);
    const board=window.OddExchange.cadences.flatMap(cadence=>{
      const period=engine.fieldwork(cadence);
      return window.OddExchange.goalsFor(cadence,period).map(goal=>({
        goal,period,cadence,claimed:period.claimed.includes(goal.key),ready:window.OddExchange.progress(period,goal)>=goal.n
      }));
    });
    const claimable=board.filter(goal=>goal.ready&&!goal.claimed).length;
    const boardStatus=claimable?claimable+' ready to claim':board.filter(row=>row.claimed).length+' of '+board.length+' claimed';
    const campaign=window.AtlasClub.progress();
    const heading=fresh?'Your first pack':'Pack room';
    const intro=fresh?'Open a pack of seven Wikipedia cards. Fill a binder to earn game cash.':'';
    function tile(row) {
      const {set,group,amount,pinned}=row;
      const title=escapeHTML(set.title);
      return `<div class="tracked-set">
        <a class="set-tile" data-set="${escapeHTML(set.id)}" href="${escapeHTML(path(row))}">
          <span class="desk-title"><strong>${title}</strong><span>${amount} / ${group.length} filled</span></span>
          <progress value="${amount}" max="${group.length}" aria-label="${title} filled"></progress>
        </a>
        <button type="button" class="set-pin" data-set-pin="${escapeHTML(set.id)}" aria-label="${pinned?'Unpin':'Pin'} ${title}" aria-pressed="${pinned}">${pinned?'Unpin':'Pin'}</button>
      </div>`;
    }
    const visible=candidates.filter(row=>row!==activeBook).slice(0,2);
    if(activeBook)visible.unshift(activeBook);
    const journal=visible.length?`<section class="side-panel sets-panel">
      <div class="sets-head"><h2>${pins.length?'Pinned binders':'Binders in progress'}</h2><a href="#binder">My Binders ›</a></div>
      ${pins.length?'':'<p class="pin-summary">Pin a binder to give its empty pockets priority on future pulls.</p>'}
      ${visible.map(tile).join('')}
      <div class="desk-index"><a href="#binder/discover">Discover binders</a><a href="#binder/completed">Completed</a></div>
      </section>`:`<section class="desk-start side-panel">
      <div class="desk-stamp" aria-hidden="true"><img src="./assets/cards/luna.webp" alt=""></div>
      <span class="overline">Collector’s guide</span>
      <h2>${fresh?'Start with seven':'Choose your next binder'}</h2>
      <p>${fresh?'Tear the seal and turn over each card. You keep every print in My Cards.':'Pick a subject you like. Pin a binder to track it here.'}</p>
      <p>Each copy can fill one pocket. A duplicate can go in another binder.</p>
      <a href="#binder/discover">Explore binders ›</a>
      </section>`;
    main.innerHTML=`
      <div class="pagehead desk-head"><div><h1>${heading}</h1>${intro?'<p>'+intro+'</p>':''}</div>
      <div class="desk-totals">
        <a class="collection-count" href="#binder/my-cards" aria-label="${count.toLocaleString()} of ${total} articles collected. Open My Cards">${icon('cards',17)}<span>All articles</span> <b>${count.toLocaleString()} / ${total}</b> <i aria-hidden="true">›</i></a>
      </div></div>
      ${engine.storageAvailable?'':'<p class="save-warning">This browser can only save for this session. Copy your save code in the field guide before closing.</p>'}
      ${focus?`<div class="desk-focus">
        <a href="${escapeHTML(path(activeBook))}"><span class="desk-spine" aria-hidden="true">${icon('binder',22)}</span><span>
        <small>${pins.length?'Closest pin':'Closest binder'} · ${activeBook.amount} / ${activeBook.group.length}</small><strong>${escapeHTML(activeBook.set.title)}</strong>${stalled?'<span class="refill-nudge">No matches in your current refills</span>':''}</span></a>
        ${lastCard?'<button type="button" data-desk-last>Find last card ›</button>':canDraw?'<button type="button" data-desk-packs>Find packs ›</button>':`<a class="desk-go" href="${escapeHTML(path(activeBook))}">${left(activeBook)} left ›</a>`}
      </div>`:''}
      <aside data-collector-setup hidden></aside>
      <div class="desk-layout pack-desk">
        ${room.shelf(current,icon)}
        <div class="rail">
          ${journal}
          <section class="side-panel fieldwork-card"><div><h2>Challenges</h2><p>${boardStatus}</p></div><button type="button" class="btn btn-line" data-daily>All challenges</button><div class="field-postings"></div></section>
          <div class="desk-links">
            <a href="#story">${icon('story',21)}<span><strong>Archives</strong><small>Wiki Race · ${campaign.completed}/8 cases solved</small></span><b>›</b></a>
            <button type="button" data-friends>${icon('friends',21)}<span><strong>Friends</strong><small>Display cases &amp; trades</small></span><b>›</b></button>
          </div>
        </div>
      </div>
      <div class="home-foot"><button type="button" data-sell-cards>Sell cards</button><button type="button" id="odds">How pulls work</button><button type="button" id="backup">Save &amp; backup</button></div>`;
    showReturn(main.querySelector('.desk-head'));
    window.WikiMarket?.identityPrompt?.();
    if(fresh){
      // The first decision is which seal to open. Keep the machine accessible
      // after the pack instead of making it the first thing a guest sees.
      const shelf=main.querySelector('.shop-hero');
      const door=shelf.querySelector('.wkshop-door');
      if(door && shelf.querySelector('.shop-order')){door.classList.add('first-machine');shelf.querySelector('.shop-find').before(door);}
      const open=main.querySelector('.shop-order [data-open]');
      if(open)open.lastChild.textContent=' Open my first pack';
    }
    main.querySelector('[data-desk-last]')?.addEventListener('click',()=>WikiFinalHunt.open(activeBook.deck,lastCard,api));
    main.querySelector('[data-desk-packs]')?.addEventListener('click',()=>OddCatalogBrowser.findDeckPacks(api,openShop,activeBook.deck.rewardKey));
    window.WikiFinalHunt?.shortcut(main,api);
    const postings=main.querySelector('.field-postings');
    // Highlight a claim or the goal closest to completion. The full counter
    // retains every cadence. Never make a player hunt for the displayed one.
    const remaining=board.filter(row=>!row.claimed);
    const ratio=row=>window.OddExchange.progress(row.period,row.goal)/row.goal.n;
    const selected=claimable ? remaining.filter(row=>row.ready).slice(0,2)
      : remaining.filter(row=>!WikiChallenges.waiting(state.wallet,row.goal,row.period) &&
          !WikiChallenges.tooLate(state.wallet,row.goal,row.period))
          .sort((a,b)=>ratio(b)-ratio(a)).slice(0,1);
    postings.hidden=!selected.length;
    for(const {goal,period,cadence,ready} of selected){
      const reward=engine.challengePack(goal),value=Math.min(goal.n,window.OddExchange.progress(period,goal));
      const row=document.createElement('article'),label=document.createElement('small'),title=document.createElement('strong'),progress=document.createElement('progress'),button=document.createElement('button');
      label.textContent=cadence+' · '+(goal.kind || 'Previous board')+' · '+window.OddExchange.cash(goal.cash)+(reward?' + '+reward.title+' booster':'');
      title.textContent=goal.title;progress.max=goal.n;progress.value=value;progress.setAttribute('aria-label',goal.title);
      button.type='button';button.textContent=ready?'Claim reward':'View ›';
      button.onclick=async()=>{
        if(!ready)return window.OddCounter.open(cadence,()=>{if(active==='packs')home();});
        button.disabled=true;
        let ok;
        try {
          ok=await engine.claimChallenge(goal.key,period.day,cadence);
          toast(ok?'Reward collected · +'+window.OddExchange.cash(goal.cash):'Reward could not be collected.');
        } catch {toast('Could not save reward.');}
        if(main.contains(row))home();
        updateLedger();
        if(ok)window.AtlasFeedback.reward(balance);
      };
      row.append(label,title);
      if(!ready){
        const detail=document.createElement('span');detail.className='field-detail';
        detail.textContent=goal.detail;
        row.append(detail);
      }
      if(goal.n>1)row.append(progress);
      row.append(button);
      postings.append(row);
    }
    const shelf=main.querySelector('[data-owned-shelf]');
    const selectedTile=shelf.querySelector('[aria-current="true"]');
    if(selectedTile && shelf.scrollWidth>shelf.clientWidth){
      const offset=selectedTile.getBoundingClientRect().left-shelf.getBoundingClientRect().left;
      shelf.scrollLeft+=offset-(shelf.clientWidth-selectedTile.offsetWidth)/2;
    }
    room.bindShelfFan(main,current,id=>{rememberWrapper(id);room.tick(main,id);},active!=='packs');
    window.WikiNightClues?.shelf(main);
    const shop=()=>openShop();
    main.querySelector('[data-shop]').onclick=shop;
    main.querySelector('[data-empty-shop]')?.addEventListener('click',shop);
    main.querySelectorAll('[data-mount-shop]').forEach(b=>b.onclick=()=>openShop(undefined,Number(b.dataset.mountShop)));
    room.tick(main,current.id);
    main.querySelector('[data-daily]').onclick=()=>window.OddCounter.open(selected[0]?.cadence||'daily',()=>{if(active==='packs')home();});
    main.querySelector('[data-sell-cards]').onclick=()=>window.OddCounter.open('sale',()=>{if(location.hash && location.hash!=='#packs')return;home();main.querySelector('[data-sell-cards]')?.focus({preventScroll:true});});
    main.querySelector('[data-pool]')?.addEventListener('click',()=>room.openPool(room.get(selectedPack),guideDialog,topBar,api));
    main.querySelector('[data-hunt]')?.addEventListener('click',()=>window.OddHunts.open(api,{selectPack:window.OddSelectPack,onChange:home}));
    main.querySelectorAll('[data-open]').forEach(button=>button.onclick=()=>startPack(button.dataset.open));
    const renderedSets=new Map(visible.map(row=>[row.set.id,row]));
    main.querySelectorAll('[data-set]').forEach(link=>link.prepend(coverFor(renderedSets.get(link.dataset.set))));
    main.querySelectorAll('[data-set-pin]').forEach(button => button.onclick = () => {
      const id = button.dataset.setPin;
      if (!engine.setPinned(id, button.getAttribute('aria-pressed') !== 'true')) { toast('This pin could not be saved.'); return; }
      home();
      const next = main.querySelector('[data-set-pin="'+CSS.escape(id)+'"]') || main.querySelector('.sets-head a');
      next?.focus({preventScroll:true});
    });
    $('#odds').onclick=()=>openGuide('odds');
    $('#backup').onclick=()=>openGuide('save');
  }
  document.addEventListener('keydown',event=>{
    if(active!=='packs' || document.querySelector('dialog[open]') || event.defaultPrevented ||
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.repeat)return;
    if(event.key!=='ArrowLeft' && event.key!=='ArrowRight')return;
    const target=event.target;
    if(target!==document.body && target!==main && !target.closest('.shop-hero'))return;
    if(target.closest('input,textarea,select,[contenteditable=true]'))return;
    const step=event.key==='ArrowLeft' ? '-1' : '1';
    const button=main.querySelector('[data-fan-step="'+step+'"]');
    if(button){event.preventDefault();button.click();}
  });
  let lastStoryRoute, lastBinderRoute;
  function render() {
    updateLedger();
    // Existing bookmarks and links in older pack receipts still use #decks.
    if(/^#decks(?:\/|$)/.test(location.hash)){
      history.replaceState(history.state,'',location.hash.replace('#decks','#binder/discover'));
    }
    const route=location.hash==='#binder/my-cards'?'binder/my-cards':location.hash.slice(1).split('/')[0];
    const page=pages.some(p=>p[0]===route)?route:'packs';
    if(visit && (location.hash!=='#'+visit.path || visit.owner!==window.OddAccount.storageKey))visit=null;
    document.querySelectorAll('[data-page]').forEach(a=>{
      if(a.dataset.page===page) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    });
    if(page==='packs') {
      home();
      const shopRoute=location.hash.match(/^#packs\/store(?:\/([a-z0-9-]+))?$/);
      if(['#packs/marketplace','#packs/profile'].includes(location.hash)){
        const profile=location.hash==='#packs/profile';
        history.replaceState(history.state,'','#packs');
        if(profile)window.WikiMarket.settings();else window.WikiMarket.open();
      }
      if(shopRoute) {
        history.replaceState(history.state,'','#packs');
        openShop(shopRoute[1]);
      }
    }
    else if(location.hash==='#binder/campaign') { main.onclick=null; window.OACampaignCollection.render(main,api); }
    else if(/^#story\/registry(?:\/|$)/.test(location.hash)){main.onclick=null;window.WikiRegistry.render(main,api);}
    else if(page==='friends'){main.onclick=null;window.WikiFriends.render(main);}
    else if(page==='binder' || page==='binder/my-cards') {
      main.onclick=null;
      binder.render(main,api,visit?.initial);
      if(visit){
        visit.initial=null;
        showReturn(main.querySelector('.copy-head'));
      }
    }
    else {
      const original = location.hash.match(/^#story\/original\/([123])$/);
      if (original || location.hash==='#story/transit') story.render(main,api,original ? Number(original[1]) : 3);
      else if(window.AtlasClub.handles(location.hash))window.AtlasClub.render(main,api);
      else window.OACampaign.render(main);
    }
    if(page==='friends'||page==='packs')window.WikiFriends.badge();
    syncSound();
    if(active && active!==page)chime('browse');
    document.title=main.querySelector('.rg-page')?'The Registry · WikiTCG':`${pages.find(p=>p[0]===page)[2]} · WikiTCG`;
    if(active && (active!==page || (page==='binder' && lastBinderRoute!==location.hash))) {main.scrollTop=0;window.scrollTo({top:0,behavior:'instant'});main.focus({preventScroll:true});}
    if(page==='story' && lastStoryRoute!==location.hash) {
      if(location.hash==='#story/chapters') {
        const summary=main.querySelector('.cw-originals summary');
        summary?.focus({preventScroll:true});summary?.scrollIntoView({block:'start'});
      } else if(active==='story') {
        main.scrollTop=0;window.scrollTo({top:0,behavior:'instant'});main.focus({preventScroll:true});
      }
    }
    lastBinderRoute=page==='binder' ? location.hash : undefined;
    lastStoryRoute=page==='story' ? location.hash : undefined;
    active=page;
    if(engine.peekReward()) queueMicrotask(showRewards);
  }
  const topBar=label=>`<div class="dialog-top"><span class="overline">${escapeHTML(label)}</span><button type="button" class="close-icon" data-close aria-label="Close">${icon('close')}</button></div>`;
  let openingRequest;
  let waitingWrapper=null;
  window.WikiOpenNightPack=(id,art,slip,replay)=>{
    if(openingRequest||packDialog.open||engine.opening)return false;
    const pack=engine.revealNight(id,slip,replay);
    if(!pack)return false;
    pack.art=art;
    waitingWrapper=summary=null;
    focusAfterPack=document.activeElement;
    packDialog.showModal();
    drawPack();
    return true;
  };
  async function startPack(id, tear) {
    if (openingRequest || engine.opening || window.OddAccount.paused) return;
    if (engine.peekReward()) {
      if (waitingWrapper) drawPack();
      showRewards();
      return;
    }
    if (!tear) {
      const available=nextPackId(id);
      if (!available) { hidePack(); return; }
      waitingWrapper={packType:available,ticket:crypto.randomUUID()};
      summary=null;
      if (!packDialog.open) {focusAfterPack=document.activeElement;packDialog.showModal();}
      drawPack();
      chime('inspect');
      return;
    }
    const request=new AbortController();
    openingRequest=request;
    if (!packDialog.open) focusAfterPack=document.activeElement;
    try {
      const pack=await engine.deal(id, request.signal);
      if (request.signal.aborted) return;
      if (!pack) {
        toast(engine.stock().stock[id] ? 'Could not save this pack. Try again.' : 'No sealed packs of this type left.');
        if (waitingWrapper) hidePack();
        if (active==='packs') home();
        return;
      }
      waitingWrapper=null;
      if (tear) engine.tear(pack.ticket,tear.edge,tear.direction);
      rememberWrapper(pack.packType);
      summary=null;
      if(!packDialog.open)packDialog.showModal();
      if(active==='packs')room.tick(main,selectedPack,home);
      drawPack(Boolean(tear));
      chime('paper');
    } catch {
      if (waitingWrapper) hidePack();
      toast('Could not open this pack. Try again.');
    } finally {
      if (openingRequest===request) openingRequest=null;
    }
  }
  function releaseOpening() {
    cleanupOpening?.();
    cleanupOpening=null;
  }
  function endOpening() {
    waitingWrapper=null;
    filedRun.length=0;
    openingRequest?.abort();
    engine.dismissOpening();
    releaseOpening();
    summary=null;
  }
  function hidePack() {
    endOpening();
    if(packDialog.open) packDialog.close();
  }
  packDialog.addEventListener('close',()=>{
    if (packDialog.open) return;
    endOpening();
    if(active==='packs') home();
    const focusTarget=focusAfterPack?.isConnected?focusAfterPack:main.querySelector('.fan-front, [data-empty-shop]');
    focusTarget?.focus({preventScroll:true});
    if(engine.peekReward()) queueMicrotask(showRewards);
  });
  packDialog.addEventListener('click',event=>{if(event.target===packDialog)hidePack();});
  function bindPackClose() {
    packBody.querySelector('[data-close]').onclick=hidePack;
    const toggle=packBody.querySelector('[data-sound]');
    if(toggle) {
      toggle.onclick=toggleSound;
      syncSound();
    }
  }
  function packTopBar() {
    const night=engine.opening?.night;
    return `<div class="dialog-top"><span class="overline">${escapeHTML(night?engine.opening.title:room.get(engine.opening?.packType || waitingWrapper?.packType).title)}</span><div class="pack-dialog-tools">
      ${night?'<span>'+(engine.opening.replay?'Replay':'Red Link')+'</span>':'<span data-sealed-left role="status">'+engine.stock().total+' sealed</span>'}
      <button type="button" class="icon-btn" data-sound aria-label="Turn sound on"></button>
      <button type="button" class="close-icon" data-close aria-label="Close pack opening">${icon('close')}</button></div></div>`;
  }
  function offerNextHunt(pack,filing) {
    if (state.story.finalHunt || state.hunt && !engine.owned(state.hunt)) return;
    const atlas = window.OddWorldAtlas;
    const related = new Set(pack.cards.flatMap(pull => atlas.decksById.get(pull.id) || []));
    let best = null;
    for (const deck of atlas.decks) {
      if (!related.has(deck.title)) continue;
      const missing = deck.cards.filter(card => !filing.slot(deck,card));
      const target = missing.find(card => atlas.sources.has(card.id)&&!filing.candidates(deck,card).some(p=>!filing.bySerial.has(p.serial)));
      if (!target) continue;
      const count = deck.cards.length - missing.length;
      const fraction = count / deck.cards.length;
      if (!best || fraction > best.fraction) best = {deck, target, count, fraction};
    }
    if (!best) return;
    const hint = document.createElement('section');
    hint.className = 'summary-hunt';
    const progress = document.createElement('p');
    progress.textContent = best.deck.title + ' · ' + best.count + ' of ' + best.deck.cards.length + ' collected';
    const hunt = document.createElement('button');
    hunt.type = 'button'; hunt.className = 'btn btn-line'; hunt.dataset.nextHunt = best.target.id;
    const last=best.count===best.deck.cards.length-1;
    hunt.textContent = (last?'Final Card Hunt · ':'Hunt ') + best.target.title;
    hunt.onclick = () => {
      if(last||engine.owned(best.target.id)){
        hidePack();
        window.OddCatalogBrowser.showCardRoutes(best.target,api,window.WikiOpenShop,best.deck);
        return;
      }
      const wrapper = window.OddHunts.recommend(best.target.id);
      if(!wrapper){
        hidePack();
        window.OddCatalogBrowser.showCardRoutes(best.target,api,window.WikiOpenShop,best.deck);
        return;
      }
      if(!engine.setHunt(best.target.id)){hunt.textContent='Could not save hunt · Retry';return;}
      hidePack();
      window.OddSelectPack(wrapper.id);
      toast('Tracking ' + best.target.title);
    };
    hint.append(progress, hunt);
    packBody.querySelector('.reveal-actions').before(hint);
  }
  function revealSummary(pack,firstPack=false) {
    releaseOpening();
    if (active==='packs') home();
    const pulls=filedRun.flatMap(p=>p.cards);
    const novel = pulls.filter(pull => pull.isNew).length;
    const finishes = pulls.filter(pull => !pull.isNew && pull.isNewFinish).length;
    const updates = [];
    if (novel) updates.push(novel + (novel === 1 ? ' new article' : ' new articles'));
    if (finishes) updates.push(finishes + (finishes === 1 ? ' new finish' : ' new finishes'));
    const nextId=nextPackId(pack.packType);
    const nextLabel=nextId ? 'Open next pack' : 'Back to packs';
    const changes = (filedRun.length>1 ? filedRun.length+' packs · ' : '') +
      (updates.length ? updates.join(' · ') : pulls.length + ' additional copies');
    const upgrade = window.OddPocket.nextUpgrade(state.pocket);
    const threshold = upgrade && state.packsOpened === upgrade.requirement ?
      `<button type="button" class="oc-upgrade" data-pocket-upgrade>${icon('pack',16)} <span>${upgrade.capacity}-slot refill upgrade available</span></button>` : '';
    // Show the whole run's progress, with one wrapper's seven prints at a
    // time. Changing the selected receipt must never open or file a pack.
    const rowsFor = wrapper => wrapper.cards.map((pull,index) => {
      const card = byId.get(pull.id);
      const treatment = window.WikiPrintTreatment(pull.id,pull.finish,pull.condition,pull.serial);
      const tag = pull.isNew ? 'New' : pull.isNewFinish ? 'New finish' : '';
      return `<button type="button" class="summary-row" style="--oc-order:${index}" data-inspect="${pull.id}" data-treatment="${escapeHTML(treatment)}" data-finish="${escapeHTML(pull.finish)}" data-print-serial="${escapeHTML(pull.serial||'')}"><img src="${art(pull)}" alt=""><span class="oc-row-copy"><strong>${escapeHTML(card.title)}</strong><small>${escapeHTML(card.rarity)} · ${escapeHTML([edition(pull.finish),treatment].filter(Boolean).join(' · '))}</small></span>${tag ? `<span class="sum-new">${tag}</span>` : ''}</button>`;
    }).join('');
    packBody.innerHTML = topBar(room.get(pack.packType).title) + `<div class="reveal-wrap oc-receipt"><div class="oc-receipt-head"><div class="oc-file-seal" aria-hidden="true">${icon('binder',25)}</div><div><h2 id="reveal-title" class="reveal-title">${pack.event?escapeHTML(pack.event):'Added to My Cards'}</h2><p class="reveal-tip">${changes}</p></div></div>${threshold}
      <div class="desk-receipt-tools"><button type="button" data-show-values aria-pressed="false">Show prices &amp; float</button></div>
      <div class="summary-list"></div>
      <div class="reveal-actions"><button class="btn btn-line" data-viewbinder>View binder</button><button class="btn btn-light" data-another>${nextLabel}</button></div></div>`;
    const progress=window.WikiPackProgress;
    const list=packBody.querySelector('.summary-list');
    const tools=packBody.querySelector('.desk-receipt-tools'),values=tools.querySelector('button');
    const view=packBody.querySelector('[data-viewbinder]'),next=packBody.querySelector('[data-another]');
    let visiblePack=pack,filing,lead;
    function showChoices(){
      list.querySelectorAll('.wp-summary-choice,.wp-error').forEach(node=>node.remove());
      list.querySelectorAll('.summary-row').forEach((row,index)=>{
        progress.summaryChoice(visiblePack,index,filing,api,row,refreshProgress);
      });
    }
    function refreshProgress(anchor){
      const top=anchor?.getBoundingClientRect().top;
      filing=window.WikiFiling.index(state);
      const {rows}=progress.changes(pulls,api,filing);
      const prior=packBody.querySelector('.wp-gains');
      const gains=progress.receipt(filedRun,api,hidePack,rows,firstPack,!!prior?.querySelector('.wp-rest[open]'));
      prior?.remove();
      packBody.querySelector('.summary-hunt')?.remove();
      if(gains)tools.before(gains);
      else offerNextHunt(pack,filing);
      lead=rows[0]?.deck;
      if(lead)recentBinder=lead.rewardKey;
      const guided=firstPack && lead && !lead.campaign;
      view.textContent=guided?'View '+lead.title:lead?'View binder':'View My Cards';
      view.className=guided?'btn btn-light':'btn btn-line';
      next.className=guided?'btn btn-line':'btn btn-light';
      view.parentElement.classList.toggle('desk-first-actions',!!guided);
      if(lead)view.setAttribute('aria-label',guided?view.textContent+' binder':'View binder · '+lead.title);
      else view.removeAttribute('aria-label');
      showChoices();
      if(anchor)packDialog.scrollTop+=anchor.getBoundingClientRect().top-top;
    }
    function showPrints(){
      const details=values.getAttribute('aria-pressed')==='true';
      list.innerHTML=rowsFor(visiblePack);
      const buttons=list.querySelectorAll('.summary-row');
      window.WikiRegistry?.highlight(list,visiblePack.cards);
      visiblePack.cards.forEach((pull,index)=>{
        const row=buttons[index],card=byId.get(pull.id);
        row.onclick=()=>binder.inspect(card.id,api,pull.finish,{serial:pull.serial});
        if(window.WikiSpecialPrints.edition(pull.serial)){
          const thumb=binder.cardFace(pull.id,pull.finish,{interactive:false,compact:true,condition:pull.condition,serial:pull.serial});
          thumb.classList.add('press-receipt-thumb');
          row.querySelector('img').replaceWith(thumb);
        }else if(pull.finish!=='Illustrator' && !(pull.finish==='Full Art' && window.WikiEditions.illustrators.includes(card.id))){
          const image=row.querySelector(':scope > img');
          if(image)window.OddWorldAtlas?.attachImage(image,card);
        }
        row.after(window.WikiMarket.revealBounty(pull));
        if(details){
          if(Number.isInteger(pull.condition))row.querySelector('small').append(' · Float '+(pull.condition/1e6).toFixed(6));
          row.after(window.WikiMarketHistory.prices(card,pull.finish,pull.serial));
        }
      });
      showChoices();
    }
    if(filedRun.length>1){
      const choose=document.createElement('select');
      choose.setAttribute('aria-label','Review opened pack');
      for(let i=filedRun.length-1;i>=0;i--){
        choose.add(new Option((i+1)+' · '+room.get(filedRun[i].packType).title,String(i)));
      }
      choose.onchange=()=>{
        visiblePack=filedRun[Number(choose.value)];
        showPrints();
        // Switching at the bottom of another receipt starts on card one.
        const offset=list.getBoundingClientRect().top-tools.getBoundingClientRect().bottom;
        if(offset<0)packDialog.scrollTop+=offset-8;
      };
      tools.prepend(choose);
    }
    values.onclick=()=>{
      const show=values.getAttribute('aria-pressed')!=='true';
      values.setAttribute('aria-pressed',String(show));
      values.textContent=show?'Hide prices & float':'Show prices & float';
      showPrints();
    };
    refreshProgress();
    showPrints();
    bindPackClose();
    view.onclick=()=>{
      hidePack();
      if(!lead && visit?.path==='packs')visit.path='binder/my-cards';
      navigate(!lead?'binder/my-cards':lead.campaign?'binder/campaign':'binder/'+encodeURIComponent(WikiDeckGallery.keyOf(lead)));
    };
    next.onclick=()=>{
      const id=nextPackId(pack.packType);
      if(id) startPack(id);
      else hidePack();
    };
    if(nextId)next.setAttribute('aria-keyshortcuts','ArrowRight');
    const unbind=nextId && window.OddTear.bindOpeningKeys(packBody,()=>next.click());
    const events=new AbortController();
    packDialog.addEventListener('cancel',event=>{
      const close=list.querySelector('.wp-close');
      if(close){event.preventDefault();close.click();}
    },{signal:events.signal});
    // The copy inspector can also change a pocket. Inline moves refresh
    // synchronously once filePrint returns, after recording the final card.
    window.addEventListener('atlas:filing',()=>{
      const before=filing;
      queueMicrotask(()=>{if(!events.signal.aborted && before===filing)refreshProgress();});
    },{signal:events.signal});
    cleanupOpening=()=>{events.abort();unbind?.();};
    packBody.querySelector('[data-pocket-upgrade]')?.addEventListener('click', () => {
      hidePack();
      workshop();
    });
    packDialog.scrollTop=0;
    packBody.querySelector('#reveal-title').setAttribute('tabindex','-1');
    packBody.querySelector('#reveal-title').focus({preventScroll:true});
    if(engine.peekReward()) queueMicrotask(showRewards);
  }
  function drawPack(animateEntry=false) {
    releaseOpening();
    if(summary) {revealSummary(summary);return;}
    const pack=engine.opening || waitingWrapper;
    if(!pack) {hidePack();return;}
    const title=pack.torn?'Open pack':'Break the seal';
    packBody.innerHTML=packTopBar()+`<section class="opening-wrap"><h2 id="reveal-title" class="${pack.torn?'sr-only':'reveal-title'}">${title}</h2><div data-opening></div></section>`;
    const surface=packBody.querySelector('[data-opening]');
    bindPackClose();
    packDialog.scrollTop=0;
    if(!pack.torn) {
      if (filedRun.length) {
        const review=document.createElement('button');
        review.type='button';
        review.className='wp-run';
        const top=window.WikiPackProgress.changes(filedRun.at(-1).cards,api).rows[0];
        if(top)recentBinder=top.deck.rewardKey;
        review.textContent=top ? (top.deck.campaign?'Campaign binder':top.deck.title)+' · '+top.count+'/'+top.total+' · View progress ›'
          : 'View progress · '+filedRun.length+(filedRun.length===1?' pack':' packs');
        review.onclick=()=>{summary=filedRun.at(-1); drawPack();};
        surface.after(review);
      }
      const stock=engine.stock().stock;
      const types=Object.keys(stock).filter(id=>stock[id]>0);
      cleanupOpening=window.OddTear.mount(surface,{
        wrappers:waitingWrapper ? types.map(id=>room.get(id)) : [],
        selectedId:pack.packType,
        onBrowse(wrapper) {
          waitingWrapper.packType=wrapper.id;
          packBody.querySelector('.dialog-top .overline').textContent=wrapper.title;
          chime('shuffle');
        },
        seed:pack.ticket, sound:chime, art:pack.art||room.get(pack.packType).art, title:pack.title||room.get(pack.packType).title,
        onTear(edge,direction) {
          if (!packDialog.open) return;
          if (waitingWrapper) { startPack(pack.packType,{edge,direction});return; }
          const current=engine.tear(pack.ticket,edge,direction);
          if (!current) {drawPack();return;}
          if(pack.night)chime('paper');
          drawPack(true);
        }
      });
      const heading=packBody.querySelector('#reveal-title');
      heading.tabIndex=-1;
      heading.focus({preventScroll:true});
      return;
    }
    const advance=operation=>{
      const current=operation(pack.ticket);
      if(!current) drawPack();
      return current;
    };
    // The engine credits all seven on the tear. Show that first filing
    // before offering another seal. Later packs keep the rapid opening flow.
    const firstPack=!pack.night && state.packsOpened===1;
    cleanupOpening=window.OddStack.mount(surface,{
      firstPack,
      onProgress:pack.replay ? null : window.WikiPackProgress.opening(pack,api),
      pack, animateEntry, sound:chime, cardFace:binder.cardFace, art:pack.art||room.get(pack.packType).art,
      onExtract:()=>advance(engine.extract),
      onFlip:()=>advance(engine.flip),
      onNext:()=>advance(engine.next),
      onRead:(id,finish,index)=>{
        if(!pack.night)return binder.inspect(id,api,finish,{fromPack:true,serial:pack.cards[index].serial});
        const list=pack.cards.map(c=>({subject:c.id,finish:c.finish,grade:c.condition,serial:c.serial}));
        window.WikiInspectCard.open(list,list[index],pack.title);
      },
      onFile() {
        summary=engine.file(pack.ticket);
        if(!summary) {drawPack();return;}
        if(pack.night){
          chime('seal');
          hidePack();
          return;
        }
        filedRun.push(summary);
        chime('seal');
        chime('file');
        const nextId=nextPackId(pack.packType);
        try {
          if (firstPack || !nextId) {revealSummary(summary,firstPack);return;}
          summary=null;
          waitingWrapper={packType:nextId,ticket:crypto.randomUUID()};
          drawPack();
        } finally {
          if(engine.peekReward()) showRewards();
        }
      }
    });
  }
  function showTornPrints(){
    const samples=[['cube',999999],['luna',999997],['axolotl',999998],['aurora',999987]]
      .map(([subject,grade])=>({subject,grade,finish:'Standard',preview:true}));
    window.WikiInspectCard.open(samples,samples[0],'Half a card · Samples',copy=>{
      const note=document.createElement('p');
      note.className='wi-grade';
      note.textContent=binder.wearLabel(copy.grade)+' · '+(copy.grade/1e6).toFixed(6);
      return note;
    });
  }
  // Keep this release list append-only; the first entry is the newest edition.
  const releases=[{id:'2027-01-01-registry',title:'The Registry',date:'January 1, 2027',
    action:'Explore the Registry',visit:()=>navigate('story/registry'),notes:[
    ['How rare is yours?','Open a print in My Cards to see its float rank and how many copies share its edition.'],
    ['Both ends of the scale','Sort by lowest or highest float. Tap a print to turn it over, or its title to see every registered edition.'],
    ['Collect the set','Browse the edition gallery to find prints missing from your collection.']
  ]},{id:'2026-12-31-friend-introductions',title:'Meet the collectors',date:'December 31, 2026',
    action:'Open my profile',visit:()=>navigate('friends/me'),notes:[
    ['Introduce yourself','Choose a public name and picture friends recognize. Older accounts have temporary names until their owners choose one.'],
    ['Recognize friends','Check their eight-character code and add a private nickname from People.'],
    ['Start an exhibit','Turn your pins into a private draft. Publish it when you’re ready. Full collection sharing stays under Privacy.']
  ]},{id:'2026-12-31-article-collection-3',title:'801 new article prints',date:'December 31, 2026',
    action:'Browse the new prints',visit:()=>window.WikiDeckGallery.fullArtGallery(api,'new'),notes:[
    ['500 more cards','See Hoover Dam take shape, watch Lake Mead fill and catch the gates opening. Every new print uses a different image from the subject’s Wikipedia page.'],
    ['227 pairs and 37 trios','Try Vera Rubin with her instruments and the observatory named for her. Or find Larry, the Downing Street cat, greeting visitors, napping and reporting for duty.'],
    ['Steadier cards','The picture frame stays in place while a photo loads. If there’s no picture to show, the article fills the card.']
  ]},{id:'2026-12-31-monthly-circuits',title:'A harder monthly board',date:'December 31, 2026',
    action:'View the monthly board',visit:()=>window.OddCounter.open('monthly',()=>{if(active==='packs')home();}),notes:[
    ['Starting January 1 UTC','Earn January’s Polar Crown by completing all five challenges. The board changes on the first of each month. December’s goals and progress stay the same.'],
    ['Four fast routes','Complete all 12 detours in order. Finish four different routes in six clicks or fewer. After the tour, choose which slower routes to retry.'],
    ['First impressions','Solve 24 Sorting Room puzzles with 18 correct first answers. If you fall short, fresh puzzles give you more chances.'],
    ['The Twelve Witnesses of Midnight','Follow 12 clues across 12 binders. Search the Atlas and submit each answer. Even an empty slot can solve a clue.'],
    ['Time at the desk','Finish Lost & Found and the Mystery card together on 15 different days. The director’s cut keeps both six-case circuits.']
  ]},{id:'2026-12-31-more-views',title:'836 new article prints',date:'December 31, 2026',
    action:'Browse the new prints',visit:()=>window.WikiDeckGallery.fullArtGallery(api,'new'),notes:[
    ['500 more cards','Every new image comes from the subject’s Wikipedia page. Look for George Orwell’s passport photo, his birthplace in India and the Scottish farmhouse where he finished Nineteen Eighty-Four.'],
    ['Pairs and trios','In My Binders → Tools → Full Art gallery, choose Pairs or Trios to see the views together. Searching for one caption brings up the whole set.'],
    ['Collect them separately','Each view has its own name and stamp. Select Show standard card to compare it with the original, or Find this edition to see where you can pull it.']
  ]},{id:'2026-12-31-almanac',title:'The Archivist’s Almanac',date:'December 31, 2026',
    action:'See the monthly card',visit:()=>window.OddCounter.open('monthly',()=>{if(active==='packs')home();}),notes:[
    ['Aurora · Polar Crown','Finish all five January challenges to earn the first dated Full Art print. Your last challenge puts it in My Cards automatically. You can only earn this edition during January UTC.'],
    ['A reason to open packs','Each day brings a goal for opening packs, trying different wrappers or pulling distinct Holographic cards. Free packs count.'],
    ['A new Sorting Room','Plan a one-way museum tour, find the gaps in an Archive timeline or catch a witness in a lie. Each answer comes with an explanation. Already claimed today’s reward? Tap Play again to try the new puzzle.']
  ]},{id:'2026-12-31-word-prints',title:'512 new Full Art editions',date:'December 31, 2026',
    action:'See the new prints',visit:()=>window.WikiDeckGallery.fullArtGallery(api),notes:[
    ['From the article','Frank Lloyd Wright can appear as a portrait, his Home and Studio, or the Walter Gale House. Search 412 prints for another view from the same Wikipedia page. Look for Alan Turing’s teddy bear or Halley’s Comet in the Bayeux Tapestry. When an article has no usable image, read the entry on the card.'],
    ['From a hundred words','Find a telegram in Paper Trail, a hardwood veneer in Handcrafted, a reef in Into the Wild or a pinball table in After Hours. Each series has 25 prints.'],
    ['Try them on','Open My Binders → Tools → Full Art gallery. Compare a photo with the standard card, or choose a subject beneath a themed print. Open Estimated pack odds to see which boosters can drop that exact print.']
  ]},{id:'2026-12-31-sorting-room',title:'The Sorting Room',date:'December 31, 2026',
    action:'View challenges',visit:()=>window.OddCounter.open('daily',()=>{if(active==='packs')home();}),notes:[
    ['At the desk','Visit the Sorting Room for one free puzzle each day. The puzzles have since changed, and completed goals still count.'],
    ['A month of puzzles','Sort four drawers of six puzzles. Every correct answer saves your place.'],
    ['Starting January 1 UTC','Watch for quick wins alongside the daily hunts. The monthly tour grows to 12 races and each of the six case files gets an encore with a different twist.']
  ]},{id:'2026-12-31-first-steps',title:'A path to your next card',date:'December 31, 2026',notes:[
    ['First pack','See which binders your first seven prints advanced before starting the next pack. Later packs still open in a row.'],
    ['A first project','New to binders? Try Pocket Puzzles on an empty shelf. In a binder, open Where to open to compare packs and free refills.'],
    ['Free refills','In Packs, choose Find packs. Compare the cards your press can supply and review a free switch. Changing a pack restarts that timer.'],
    ['Buying a missing card','The selected binder stays attached to the purchase. Read your completion reward before returning to the binder.'],
    ['Auction cards','Open the bell to collect wins and return or relist unsold prints, even after reading the notice.']
  ]},{id:'2026-12-31-archive-challenges',title:'Odd jobs in the Archives',date:'December 31, 2026',
    action:'View challenges',visit:()=>window.OddCounter.open('daily',()=>{if(active==='packs')home();}),notes:[
    ['Wiki Race','Take a detour for an extra prize. Try three unlikely routes each week and six with special rules each month.'],
    ['Lost & Found','Nine cards, three riddles and one very confused clerk. A fresh ticket arrives every day.'],
    ['Case remixes','Try a 13-move heist or a backwards broadcast. Replays count for challenges. You keep the original case prize.']
  ]},{id:'2026-12-31-market-search-and-reconnect',title:'Faster marketplace, safer reconnects',date:'December 31, 2026',notes:[
    ['Card Marketplace','Search large listings by card, edition, pack or seller without repeatedly scanning the whole market.'],
    ['Account reconnect','Close What’s new while your account is checking. Purchases, pack openings and other progress changes still wait until your account is ready.']
  ]},{id:'2026-12-31-collector-profiles',title:'Put a name to your cards',date:'December 31, 2026',
    action:'Open my profile',visit:()=>navigate('friends/me'),notes:[
    ['Friends → My profile','Choose a name and picture. Look for the eight-character friend code when two people have the same name.'],
    ['Pinned cards & exhibits','Pin a favorite to show it beside your name, or arrange up to 12 prints in a themed exhibit. Published exhibits and pins are public.'],
    ['Preview your profile','Check what friends and visitors can see. Use Privacy to share your full collection with friends.']
  ]},{id:'2026-12-31-collector',title:'From pack to binder',date:'December 31, 2026',
    action:'Find a binder',visit:()=>navigate('binder/discover'),notes:[
    ['Pack room','See the pinned binder closest to completion. When it has one empty pocket, find that exact card from here.'],
    ['Your copies','View pack odds, filter your collection by where a print is filed and jump from a receipt to the binder you advanced.'],
    ['Rewards','Earned packs fit even when the Workshop is full. Free production still pauses at its usual limit.'],
    ['Archives','Choose an exhibit for the weekly challenge and see which prints count before you submit it.']
  ]},{id:'2026-12-30-final-hunt',title:'Final Card Hunt & multiplayer Wiki Race',date:'December 30, 2026',
    action:'Open My Binders',visit:()=>navigate('binder'),notes:[
    ['Final Card Hunt','Open a binder with one empty pocket. Check your shelf, compare booster odds and free refills, set a price alert or check friends’ trades.'],
    ['Track one hunt','The next eligible pull goes straight to that pocket. Copies filed elsewhere stay put. Resume your hunt from the Pack Room.']
  ]},{id:'2026-12-30-archive-duel',title:'A new look for the Archives',date:'December 30, 2026',
    action:'Visit the Archives',visit:()=>navigate('story'),notes:[
    ['Wiki Race','Choose Challenge a friend, pick two cards and finish the route. Send the link and compare both paths when your friend finishes.'],
    ['Explore','Jump to Today, Cases, Stories or Studio. Hide solved cases, pick up your campaign or check your daily rewards.']
  ]},{id:'2026-12-30-shop',title:'Two ways to shop',date:'December 30, 2026',
    action:'Open the shop',visit:()=>window.OddStore.enter(),notes:[
    ['Shop','Jump between Booster Shop and Card Market at the top. Shop remembers which side you picked on this device.'],
    ['Lucky find','Tap the die to preview a random pack or listing from your results for free.'],
    ['Card Market','Filter for missing cards and prices within your balance in one tap. Tap a card to inspect it in 3D.']
  ]},{id:'2026-12-30-profile-picker',title:'Find a print for your display case',date:'December 30, 2026',notes:[
    ['Friends → My profile → Pin a card','Tap Full Art, Special editions or Animated to see those prints. Choose an exact finish like Woodcut or Ice under Edition.'],
    ['Sort like My Cards','Sort by recent pulls, market estimate, float and more. Your filters stay in place while you pin cards.']
  ]},{id:'2026-12-30-half-a-card',title:'Half a card still counts',date:'December 30, 2026',
    action:'Inspect four torn prints',visit:showTornPrints,notes:[
    ['Lost and found','At 0.995000 float and up, you might pull just the picture or just the fine print. Sometimes you get both halves and a couple of strips of tape.'],
    ['My Cards','Choose All copies and sort by Highest float. Even half a card fills a binder pocket.']
  ]},{id:'2026-12-30-workshop',title:'Your Workshop is open',date:'December 30, 2026',
    action:'Explore the Workshop',visit:workshop,notes:[
    ['Packs → Workshop','Collect seven machines. Tap a machine to pick its job, level it up or switch slots. Your existing mounts become presses.'],
    ['Smaller trays','The old 50-pack upgrade now gives 15 free spaces. You keep every sealed pack and every unlocked slot. Purchases always fit. Set a smaller limit or pause any tray.'],
    ['Rare finds','Watch for a numbered Misprint or a golden God Pack with seven hits.']
  ]},{id:'2026-12-30-binder-library',title:'One home for your binders',date:'December 30, 2026',
    action:'Discover binders',visit:()=>navigate('binder/discover'),notes:[
    ['My Binders','Find your pins here. Open any binder to see its cards, track down missing copies or check pack options.'],
    ['Discover','Search by binder, card or finish. Pin any binder for free. Unpinning keeps your filed cards in place.'],
    ['Completed','Revisit your notebooks and flip through the cards you collected.']
  ]},{id:'2026-12-30-red-link',title:'A strange classified ad',date:'December 30, 2026',
    action:'Visit the traveling merchant',visit:()=>openShop(),notes:[
    ['The Atlas Gazette','Someone is looking for damaged goods. Check the classifieds or the small print on a booster receipt.'],
    ['After hours','A collector who finds the night clerk can return using a red bookmark. The counter fills the screen. Tap the clerk for a tip or your rank to see what opens next. The first letter is free.']
  ]},{id:'2026-12-30-merchant-matches',title:'Bring your binder to the shop',date:'December 30, 2026',
    action:'Visit the traveling merchant',visit:()=>openShop(),notes:[
    ['Shop → Boosters','Compare the weekly shelf with your pins or a featured binder. Tap a pack to see matches and odds per booster.'],
    ['Daily finds','Open Within budget for up to three packs you can afford with uncollected subjects. Picks rotate at midnight UTC. Regular prices apply.'],
    ['Collecting editions','Already have a Cello? The merchant still looks for the Woodcut if you pin All Woodcuts. One subject counts once per pack, even across several binders.']
  ]},{id:'2026-12-30-receipts-and-cutouts',title:'Binder receipts and die-cuts',date:'December 30, 2026',notes:[
    ['Binder rewards','The celebration shows your game cash, wallet balance and whether the reward was already credited.'],
    ['Card viewer','Flip a die-cut card in 3D to see the cutouts through the back.']
  ]},{id:'2026-12-30-binder-finder',title:'Copies & packs',date:'December 30, 2026',notes:[
    ['Binders','Tap any empty slot to check your own copies, compare marketplace prices and see the odds for each booster.'],
    ['Packs','Tap a price to go straight to that pack in the shop. Preview a sealed pack you already own without buying another.']
  ]},{id:'2026-12-29-edition-binders',title:'The $10,000 Animated binder',date:'December 29, 2026',notes:[
    ['20 new editions','Turn a Snow Globe, catch a Meteor Shower or inspect the gold seams on Kintsugi. Preview all ten animated and ten material finishes in Binders → Tools → Full Art gallery.'],
    ['Edition binders','Open Binders → Discover → Edition binders for 12 new checklists. Only the named Full Art prints fit. Matching copies file automatically when available. Anything already in another binder stays there.'],
    ['Cube bonus','Pin All Woodcuts, All Ice or All Animated. Half of special Rubik’s Cube rolls target your most recently pinned binder with an empty Cube pocket.']
  ]},{id:'2026-12-29-inspect-prints',title:'Take a closer look',date:'December 29, 2026',notes:[
    ['Inspect before you buy','Drag a card to turn it, tap to flip it, or choose Inspect in 3D for a full-screen view. Close it to pick up right where you left off.'],
    ['Look around','Try the same controls on a purchase receipt, a friend’s print, a museum exhibit or a story card.']
  ]},{id:'2026-12-29-friends-tab',title:'Friends at your fingertips',date:'December 29, 2026',notes:[
    ['Friends has a tab','Look beside Archives. Tap Add friend to search by name or code, or send your invite link.'],
    ['See their latest pin','Tap the card beside a friend to inspect that exact print. Tap their name to explore their collection and compare cards.'],
    ['Your display case','Open Friends → My profile to pin a favorite or choose what friends can see. Check Activity for reactions and Trades for private offers.']
  ]},{id:'2026-12-29-recent-pulls',title:'Your latest pulls',date:'December 29, 2026',notes:[
    ['My Cards','Choose Most recent pulls to see your latest pack cards first, including duplicate copies. Switch back to Stacks at any time. Older prints without recorded pull history appear afterwards.']
  ]},{id:'2026-12-29-card-purchases',title:'Straight back to your binder',date:'December 29, 2026',notes:[
    ['Buying a card','Compare available copies side by side. Your new print gets a quick gold stamp with the price and where it landed.'],
    ['Filling a pocket','Buy from a missing slot and that binder gets first pick. Tap × to return to the same binder, or keep browsing. The last card goes straight to the celebration.']
  ]},{id:'2026-12-29-friend-trades',title:'Private trades',date:'December 29, 2026',notes:[
    ['Mark an exact copy','In My Cards open Share or pin this copy and tap For trade. Only confirmed friends can request that print.'],
    ['Make an offer','Choose a friend’s marked print. Review up to three of your own loose copies. These stay on hold for up to 24 hours while your friend decides.'],
    ['Collect your cards','Open Friends → Private trades to accept, decline or withdraw. Collect received cards and returns there. Withdraw expired offers to reclaim your prints.']
  ]},{id:'2026-12-29-friend-comparison',title:'Compare collections',date:'December 29, 2026',notes:[
    ['Find a match','Visit a friend who shares their collection and tap Compare collections. See articles each of you needs, wishlist matches and the exact prints that could finish a binder.'],
    ['Look closer','Compare floats within the same edition or look for Full Art editions missing from your collection.']
  ]},{id:'2026-12-29-friends',title:'Collect together',date:'December 29, 2026',notes:[
    ['Friends','Open Friends from the pack room or Menu. Send an invite or search for a collector by name or friend code. Tap their pinned cards right from your friends list.'],
    ['Your display case','In My Cards, choose a copy and tap Share or pin this copy. Save the image, send a link or put the card on display. Links can be revoked.'],
    ['Privacy','Your pins are public. Choose My profile → Edit & privacy to show friends your collection, completed binders and wishlist or share milestones. Look under the bell for friend activity.']
  ]},{id:'2026-12-29-account-sync',title:'One collection across devices',date:'December 29, 2026',notes:[
    ['Switching devices','The game checks your account when you return. It waits for that check before opening packs, refilling mounts or spending cash.'],
    ['Saving','Changes save automatically. If a connection drops, the game keeps your progress on this device and retries. Wait for Saved to account before switching devices.'],
    ['Two different saves','If both copies have conflicting changes, play pauses. Check save shows both balances and lets you back up either copy.']
  ]},{id:'2026-12-29-binder-bounties',title:'The last card counts',date:'December 29, 2026',notes:[
    ['Binder bounties','Big checklists and tough pulls now pay up to $200. If you already earned a smaller reward, the difference goes straight to your wallet.'],
    ['Pack openings','See the celebration when you reveal the card that fills the last slot. Filling a binder again brings back the animation without paying twice.'],
    ['Full Art','The colored footer on Woodcut and other Full Art prints now reaches both edges.']
  ]},{id:'2026-12-29-serials',title:'One print, one binder',date:'December 29, 2026',notes:[
    ['My Cards','Gold means this exact copy is filed. Green means it’s loose. Tap the ribbon to choose a binder or swap prints.'],
    ['Your collection','Existing notebook choices come first, then earned and pinned binders. Some slots may now be empty where one copy used to count twice. You keep every reward.'],
    ['Trading','Filed prints stay out of sales and trades. Remove a print from its binder or swap in a spare to make it available.']
  ]},{id:'2026-12-29-wiki-race',title:'The real Rabbit Hole',date:'December 29, 2026',notes:[
    ['Archives','Explore actual Wikipedia articles in the Rabbit Hole and daily race. Scroll, follow blue links, and track your click count, time and path.'],
    ['Race rules','No six-click cutoff; daily rewards still favor shorter paths. Failed loads and section jumps do not count.']
  ]},{id:'2026-12-29-binder-corners',title:'Spot binder cards before you sell',date:'December 29, 2026',notes:[
    ['My Cards','Tap the book ribbon to see which binders use a card. A gold Last copy ribbon means at least one binder would lose its copy. A green ribbon means another print can fill the slot.']
  ]},{id:'2026-12-28-my-cards',title:'Every copy in My Cards',date:'December 28, 2026',notes:[
    ['Collection','Switch from Stacks to All copies to lay out every print. Sort by market estimate or by how many you own.'],
    ['Card viewer','Swipe between copies, tap to flip, or hold and drag to turn a card in the light. Tap the grid to compare the whole stack.'],
    ['Prices','Compare the shop buyback with the market estimate. Open a print to see what the estimate is based on.']
  ]},{id:'2026-12-28-foundry',title:'The Fanfare & Foundry update',date:'December 28, 2026',notes:[
    ['Boosters','String Theory and The Orchard bring curated instruments and fruit to the shop.'],
    ['Shop','A traveling merchant arrives with a different shelf every Monday (UTC).'],
    ['Collectibles','Discover Orchard Die-Cut and Prismatic Glaze Full Art.'],
    ['Archives','A luthier’s challenge hides an exclusive Guitar Silhouette print.'],
    ['Game feel','A tactile filing sound, smoother timer updates, and less background activity.'],
    ['Notifications','115+ honors Wikipedia’s birthday: January 15. The inbox still shows every sale.']
  ]}];
  // Show one compact update in the pack room without trapping focus or
  // covering controls. The full release history stays available in Menu.
  function announceRelease(){
    const last=releases[0];
    if(localStorage.getItem('wikitcg.release.seen')===last.id)return;
    const notice=document.createElement('aside');
    notice.className='release-notice';
    notice.setAttribute('aria-label','Game update');
    const read=document.createElement('button'),dismiss=document.createElement('button');
    read.type=dismiss.type='button';
    read.innerHTML=`<small>What’s new</small><strong>${escapeHTML(last.title)} ›</strong>`;
    read.onclick=openRelease;
    dismiss.setAttribute('aria-label','Dismiss update');dismiss.textContent='×';
    dismiss.onclick=()=>{notice.remove();main.focus({preventScroll:true});};
    notice.append(read,dismiss);
    main.querySelector('.pagehead').after(notice);
    localStorage.setItem('wikitcg.release.seen',last.id);
  }
  function openRelease(){
    main.querySelector('.release-notice')?.remove();
    const dialog=document.createElement('dialog');
    dialog.className='weekly-release guide-dlg';
    dialog.setAttribute('aria-label','What’s new in WikiTCG');
    const last=releases[0];
    const inner=document.createElement('section');inner.className='weekly-release-inner';
    const heading=document.createElement('h2');heading.textContent='What’s new';inner.append(heading);
    const actions=new Set();
    for(const r of releases){
      const item=document.createElement(r===last?'section':'details');
      item.className='desk-release';
      const title=document.createElement(r===last?'h3':'summary');
      const date=document.createElement('small');date.textContent=r.date;
      const name=document.createElement('span');name.textContent=r.title;
      title.append(date,name);item.append(title);inner.append(item);
      for(const [label,copy] of r.notes){
        const note=document.createElement('div');note.className='weekly-release-note';
        const strong=document.createElement('strong');strong.textContent=label;
        const line=document.createElement('p');line.textContent=copy;note.append(strong,line);item.append(note);
      }
      if(r.visit&&!actions.has(r.action)){
        actions.add(r.action);
        const visit=document.createElement('button');visit.type='button';visit.className='btn btn-line';
        visit.textContent=r.action;visit.onclick=()=>{dialog.close();r.visit();};item.append(visit);
      }
    }
    const close=document.createElement('button');close.type='button';close.className='btn btn-light';close.textContent='Back to the game';close.dataset.close='';close.onclick=()=>dialog.close();
    inner.append(close);dialog.append(inner);
    dialog.addEventListener('close',()=>{try{localStorage.setItem('wikitcg.release.seen',last.id);}catch{}dialog.remove();},{once:true});
    document.body.append(dialog);dialog.showModal();close.focus({preventScroll:true});dialog.scrollTop=0;
  }
  function openGuide(tab='') {
    const body=$('#guide-content');
    body.innerHTML=topBar('WikiTCG')+`<div class="guide-inner"><h2 id="guide-title">Field guide</h2>
    <details ${!tab?'open':''}><summary>How to play</summary>
      <p><strong>Open a pack.</strong> Pick a wrapper and tear the seal. All seven cards go into My Cards, even if you close the reveal early. The Workshop makes more packs for free while its trays have room.</p>
      <p><strong>Finish a binder.</strong> Pin a set in Discover. Each print can fill one pocket. Pinning never takes a card out of another binder. Tap an empty pocket for odds, prices or a second copy. The first completion pays the bounty once.</p>
      <p><strong>Find a favorite.</strong> Tap a card to inspect the print or read its Wikipedia article. A star protects that copy from bulk sales. A display case pin shows it on your profile.</p>
      <div class="guide-steps"><a href="#binder/discover">Discover binders</a><a href="#story">Play in Archives</a><a href="#friends/me">My profile</a></div>
    </details>
    <details><summary>Daily, weekly and monthly challenges</summary>
      <p>Open Challenges from the Pack room or Archives. Follow the steps in order and return to the board to claim game cash and boosters. Replaying a case can earn a challenge reward, even if you already have its foil.</p>
      <p>In Wiki Race, follow blue links until the detour gets a checkmark, then reach the finish. Redirects count under the title you land on. Finishing today’s route from a friend’s link counts for the daily race, win or lose.</p>
      <p>Monthly goals change on the first of each month. Finish all 12 Wiki Race detours, with at least four different routes in six clicks or fewer. You can improve slower routes afterward. Solve all 24 Sorting Room puzzles, including 18 correct first tries. Extra puzzles are available if you need them.</p>
      <p>Complete both rounds of six case remixes. Pair Lost &amp; Found with the Mystery card on 15 different UTC days. To solve the 12 monthly riddles, open an article in Search Atlas and submit it. You can reveal a hint to narrow down the binder.</p>
      <p>From January 2027, finishing all five monthly goals automatically adds a dated Full Art card to My Cards. Each edition is available only that month. You can keep and display it. It never appears in packs or trades. Check the Monthly tab for your progress and past editions.</p>
      <p>New challenges arrive at midnight UTC, on Mondays and on the first day of each month. The board shows your local reset time. Claim your rewards before then.</p></details>
    <details ${tab==='odds'?'open':''}><summary>How pulls work</summary>
      <p>Articles with more English Wikipedia views receive higher rarity tiers. Tier 10 is the rarest. Tap a card in the binder to compare its chances across packs.</p>

      <p>Each booster holds seven different subjects. A focused pack reserves four slots for its set. Each card’s odds include every finish.</p>
      <p>Some cards use a 30-day snapshot of English Wikipedia views from November 2026. Annual ranks cover December 2025–November 2026. Each card links to its article and Wikipedia’s page information.</p></details>
    <details><summary>Finishes and editions</summary>
      <p>Your first pack includes a special finish. Eligible subjects can roll an Illustrator Edition (1 in 12) or a Full Art print (1 in 8 on the Full Art roll). Full Art can have original color, Black &amp; White, Gilded, Newspaper, or a special edition tied to its subject. Preview material, print, and animated editions in Binders → Tools → Full Art gallery. Illustrator editions feature alternate artwork inside the usual frame. Look in the article index to see the editions available for a subject. Ordinary pulls that miss those treatments roll a 1 in 8 chance of a holographic finish.</p>
      <p>Solve cases in Archives for exclusive foils. Open Stories there to play Night Inventory. Use the card finder on an empty pocket to see whether it needs a particular edition.</p></details>
    <details ${tab==='save'?'open':''}><summary>Save or transfer your collection</summary><div data-account-panel></div>
      <p><strong>${engine.storageAvailable?'Device saving is on.':'Saving is limited to this session.'}</strong> Your binder holds ${window.OACampaignCollection.subjectCount(cards,engine.owned)} of ${window.OACampaignCollection.subjectCount(cards)} articles. ${state.packsOpened} ${state.packsOpened===1?'pack':'packs'} filed.</p>
      <p>Every print you pull goes to My Cards. Each can fill one binder slot. Pin a binder in Discover to auto-file available copies. Your account keeps your binders, sealed packs and story together. Open this address with the same account on another device.</p>
      <p>Signed-in progress syncs automatically. To continue a puzzle on another device, wait for <strong>Saved to account</strong>, then open <strong>Archives → Unfinished puzzles</strong> there and choose the puzzle you want to resume. Guest puzzles follow your collection if you create a new account.</p>
      <details><summary>Optional backups and restore</summary><div data-backup-actions></div><label for="save-file">Choose a WikiTCG backup (.txt)</label><input type="file" id="save-file" accept=".txt,text/plain">
      <label for="save-code">Save code</label><textarea id="save-code" class="save-area" spellcheck="false" autocorrect="off" autocapitalize="off" placeholder="Create a code or paste a saved one"></textarea>
      <div class="small-btns"><button class="btn btn-line" id="export-code">Copy device save</button><button class="btn btn-line" id="download-code">Download device save</button><button class="btn btn-line" id="restore-code">Restore a save</button></div>
      <p class="save-msg" role="status" id="save-msg"></p></details></details>
    <details><summary>How discovery is measured</summary>
      <p>To balance hidden clues, the game counts first visits using a random code saved with your collection. It records the timing of your first week, pack milestones, invitation delivery and opening, and the route and recent clue when you find a secret. No names, friend lists, cards or search text are included.</p>
      <p>New reports clear measurements older than 90 days. Global Privacy Control and Do Not Track turn reporting off.</p></details>
    <details><summary>About WikiTCG</summary><p>An independent collecting game based on real Wikipedia articles. Founding cards feature original illustrations and alternate prints. World atlas entries link to Wikipedia and Wikidata. Available Commons images carry a file credit and license in the card reader. Article extracts, descriptions and adapted <a href="https://en.wikipedia.org/wiki/Wikipedia:Vital_articles/Level_5" target="_blank" rel="noopener noreferrer">Vital Articles lists</a> are by Wikipedia contributors under <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>. Wikidata provides identifiers under CC0. Additional subject groupings follow the WikiVitals hierarchy. Wikipedia and the Wikimedia Foundation are unaffiliated with the game.</p><p>Open a card’s Wikipedia link to read the article and choose View history to see its contributors.</p></details>
    <div class="guide-foot"><p>WikiTCG 1.0 · Collector’s field guide</p></div></div>`;
    body.querySelector('[data-close]').onclick=()=>guideDialog.close();
    for(const link of body.querySelectorAll('.guide-steps a'))link.onclick=()=>guideDialog.close();
    const code=$('#save-code'), message=$('#save-msg'),restore=$('#restore-code');
    accountPanel();
    let confirmCode='',fileRead=0;
    const backup=()=>{
      const raw=window.OddAccount.deviceSnapshot;
      // Export the stored bytes even when the game cannot parse the save.
      return raw?saveCode(raw):engine.exportSave();
    };
    $('#download-code').onclick=()=>{
      try{downloadSave(backup(),'device');message.textContent='Device backup created. Keep it somewhere private.';}
      catch{message.textContent='Could not export this backup. Your collection was not changed.';}
    };
    $('#export-code').onclick=async()=>{
      try{code.value=backup();}catch{message.textContent='Could not export this backup. Your collection was not changed.';return;}
      try{await navigator.clipboard.writeText(code.value);message.textContent='Save code copied. Keep it somewhere private.';}
      catch{code.focus();code.select();message.textContent='Your code is selected. Use Copy to keep it.';}
      confirmCode='';restore.textContent='Restore a save';
    };
    code.oninput=()=>{fileRead++;confirmCode='';restore.disabled=window.OddAccount.paused;restore.textContent='Restore a save';message.textContent='';};
    const file=$('#save-file');
    file.onchange=async()=>{
      const selected=file.files?.[0];if(!selected)return;
      code.value='';code.oninput();restore.disabled=true;
      const request=fileRead;
      try{
        if(selected.size>4100000)throw Error();
        const value=(await selected.text()).trim();
        if(request!==fileRead)return;
        const record=engine.readBackup(value);
        if(!record)throw Error();
        code.value=value;
        const n=Object.keys(record.collection).filter(id=>Object.values(record.collection[id]).some(q=>Number.isSafeInteger(q)&&q>0)).length;
        message.textContent='Backup ready · '+n.toLocaleString()+' subjects · '+record.packsOpened.toLocaleString()+' packs · '+window.OddExchange.cash(record.wallet.cents)+'. Nothing has been replaced.';
      }catch{if(request===fileRead)message.textContent='Choose a valid WikiTCG backup TXT file. Your collection is unchanged.';}
      finally{if(request===fileRead){restore.disabled=window.OddAccount.paused;file.value='';}}
    };
    restore.onclick=()=>{
      const value=code.value.trim();
      if(!value){message.textContent='Choose a backup file or paste a code first.';code.focus();return;}
      if(confirmCode!==value){confirmCode=value;restore.textContent='Replace current save';message.textContent=window.OddAccount.signedIn?'Restoring replaces this collection and syncs the replacement to your account. Tap again to confirm.':'Restoring replaces progress on this device. Tap again to confirm.';return;}
      if(!engine.importSave(value)){message.textContent='Restore failed. Check the code, available space and trade history. Your collection is unchanged.';confirmCode='';restore.textContent='Restore a save';return;}
      guideDialog.close(); render(); toast(engine.storageAvailable?'Collection restored':'Restored for this session only');
    };
    if(!guideDialog.open)guideDialog.showModal();
    body.querySelector('[data-close]').focus({preventScroll:true});
  }
  guideDialog.addEventListener('click',e=>{if(e.target===guideDialog)guideDialog.close();});
  guideDialog.addEventListener('close',()=>{if(engine.peekReward()) queueMicrotask(showRewards);});
  function saveCode(raw){
    let version=state.version;try{const v=JSON.parse(raw).version;if(Number.isInteger(v)&&v>0)version=v;}catch{}
    const bytes=new TextEncoder().encode(raw);let binary='';
    for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return 'ODDATLAS'+version+'.'+btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  }
  function downloadSave(code,kind){
    const url=URL.createObjectURL(new Blob([code],{type:'text/plain'}));
    const a=document.createElement('a');a.href=url;a.download='WikiTCG-'+kind+'-'+new Date().toISOString().slice(0,10)+'.txt';
    guideDialog.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  window.addEventListener('atlas:save-failed',()=>toast('Could not save progress. Check device storage and back up your last save in the Field guide.'));
  const syncNotice=document.createElement('button');
  syncNotice.type='button';syncNotice.className='sync-notice';syncNotice.hidden=true;
  syncNotice.setAttribute('aria-live','polite');
  syncNotice.onclick=()=>window.OddAccount.expired?location.assign('./player/'):openGuide('save');
  document.querySelector('.mast').after(syncNotice);
  // Include keyboard, swipe and synthetic clicks from open dialogs. Backups,
  // help, sign-in and closing a sheet must remain reachable during recovery.
  function protectProgress(event){
    const a=window.OddAccount;
    if(!a.paused || event.key==='Escape')return;
    if(a.expired && event.target.closest?.('a[href^="./player/"]'))return;
    const target=event.target;
    if(target.closest?.('#account,#settings,.sync-notice,#backup,[data-close],.close-icon,.arcade-return,#guide-dialog:has([data-account-panel])'))return;
    if(target.closest?.('dialog') && target.closest('button')?.getAttribute('aria-label')==='Close')return;
    event.stopImmediatePropagation();
    if(event.cancelable)event.preventDefault();
    if(event.type==='click'||event.type==='keydown'){
      if(!['guest','error','switched','offline','conflict'].includes(a.phase))toast('Checking your account…');
      else openGuide('save');
    }
  }
  for(const type of ['pointerdown','touchstart','click','keydown','submit']){
    window.addEventListener(type,protectProgress,{capture:true,passive:false});
  }
  function accountPanel() {
    const a=window.OddAccount, target=document.querySelector('[data-account-panel]');
    const pill=$('#account'); pill.dataset.cloudPhase=a.phase;
    syncNotice.hidden=!a.paused || !['conflict','offline','switched','guest','error'].includes(a.phase);
    syncNotice.textContent=a.expired?'Sign in again to continue your collection':a.phase==='conflict'?'Play paused · Compare saves':a.phase==='offline'?'Play paused · Reconnecting…':'Play paused · Check save';
    balance.disabled=a.paused;
    pill.querySelector('span').textContent=a.phase==='checking'?'Checking…':['conflict','switched','error'].includes(a.phase)?'Check save':a.phase==='guest'?'Sign in':a.phase==='ready'?'Account connected':a.phase==='saved'?'Saved to account':['offline','draft-local'].includes(a.phase)?'On device':'Saving…';
    pill.setAttribute('aria-label',a.phase==='guest'?'Sign in':'Account and saves · '+pill.querySelector('span').textContent);
    if(!target) return;
    $('#restore-code').disabled=a.paused;
    const line=document.createElement('p');line.textContent=a.message;target.replaceChildren(line);
    const extras=document.querySelector('[data-backup-actions]');extras?.replaceChildren();
    const button=(label,act)=>{const b=document.createElement('button');b.type='button';b.className='btn btn-line';b.textContent=label;b.onclick=act;(extras && (label==='Download cloud backup'||label==='Copy alternate save code')?extras:target).append(b);return b;};
    if(a.signedIn){
      if(!a.conflict){
        const summary=document.createElement('p');
        summary.textContent='This device · '+window.OddExchange.cash(state.wallet.cents)+' cash · '+state.packsOpened.toLocaleString()+' packs opened';
        target.append(summary);
      }
      if(Number.isInteger(a.cloudRevision)){const p=document.createElement('p');p.textContent='Server save #'+a.cloudRevision.toLocaleString()+(a.checkedAt?' · '+new Date(a.checkedAt).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}):'');target.append(p);}
      if(!['conflict','switched','error','guest'].includes(a.phase))button('Sync now',()=>a.syncNow());
      if(a.cloudMounts && a.phase!=='conflict'){
        const names=ids=>ids.map(id=>id?(engine.gear.pack(id)?.title||id):'Empty').join(' · ');
        const local=(state.pocket.mounts||[{id:state.pocket.equipped}]).map(m=>m?.id||null);
        const info=document.createElement('p');info.textContent='Cloud mounts: '+names(a.cloudMounts);target.append(info);
        if(JSON.stringify(local)!==JSON.stringify(a.cloudMounts)){const p=document.createElement('p');p.textContent='This device: '+names(local);target.append(p);}
      }
      const b=button('Download cloud backup',async()=>{
        b.disabled=true;
        try{const remote=await a.cloudBackup();downloadSave(saveCode(remote.snapshot),'cloud-r'+remote.revision);$('#save-msg').textContent='Cloud backup created. No save was replaced.';}
        catch(error){$('#save-msg').textContent=error.message||'Cloud backup unavailable. Try again later.';}
        finally{b.disabled=false;}
      });
    }
    if(a.phase==='conflict'){
      const other=engine.parseSave(a.conflict.snapshot);
      if(!other)return;
      // Compare exact copies, so a second version of the same subject does
      // not hide a missing print. This comparison never mutates either save.
      const serials=save=>new Set(Object.values(save.collection).flatMap(c=>Object.values(c.serials||{}).flat()));
      const summary=(label,save,against)=>{
        const count=Object.values(save.collection||{}).reduce((n,c)=>n+['Standard','Holographic','Illustrator','Archive','Full Art'].reduce((m,k)=>m+(Number(c[k])||0),0),0);
        const ids=(save.pocket?.mounts||[{id:save.pocket?.equipped}]).filter(Boolean).map(m=>engine.gear.pack(m.id)?.title||m.id||'Empty');
        const p=document.createElement('p');
        const heading=document.createElement('strong');heading.textContent=label;
        p.append(heading,document.createElement('br'),count.toLocaleString()+(count===1?' card · ':' cards · ')+window.OddExchange.cash(save.wallet.cents)+' cash · '+save.packsOpened+' packs filed · '+(ids.join(', ')||'No mounts'));
        const absent=[];
        for(const [id,holding] of Object.entries(save.collection)){
          for(const [finish,prints] of Object.entries(holding.serials||{})){
            for(const serial of prints){
              if(against.has(serial))continue;
              const edition=window.WikiSpecialPrints.edition(serial)?.name;
              absent.push({title:(byId.get(id)?.title||id)+' · '+(edition||finish),rank:edition?2:finish==='Full Art'?1:0});
            }
          }
        }
        if(absent.length){
          absent.sort((a,b)=>b.rank-a.rank);
          const examples=[...new Set(absent.map(print=>print.title))].slice(0,3).join(', ');
          p.append(document.createElement('br'),absent.length.toLocaleString()+' unique to this copy — '+examples);
        }
        const bounties=Object.values(save.wallet.deckHonors||{}).reduce((n,h)=>n+h.cents,0);
        p.append(document.createElement('br'),'Binder rewards earned · '+window.OddExchange.cash(bounties));
        target.append(p);
      };
      summary('Account copy',other,serials(state));summary('This device',state,serials(other));
      const warning=document.createElement('p');
      warning.textContent='Choosing a copy replaces the other one. Download both backups first if each has progress you want to keep.';
      target.append(warning);
      button('Use account copy',()=>{if(confirm('Replace the device collection with the account copy? The other copy will be kept as a recovery backup.'))a.choice(true);});
      const sameLedger=(state.wallet?.marketStamp||null)===(other.wallet?.marketStamp||null);
      if(sameLedger)button('Use this device copy',()=>{if(confirm('Replace the account collection with this device copy? The account copy will be kept as a recovery backup.'))a.choice(false);});
      else {const p=document.createElement('p');p.textContent='The trade histories differ. The account copy keeps settled trades. Replacing it from this device is blocked.';target.append(p);}
    } else if(a.phase==='guest'){
      const login=document.createElement('a');login.className='btn btn-light';login.href='./player/';login.textContent='Sign in';target.append(login);
      const register=document.createElement('a');register.className='btn btn-line';register.href='./player/?mode=register';register.textContent='Create a player account';target.append(register);
    } else if(a.phase==='offline') {const p=document.createElement('p');p.textContent='Your device keeps any unsynced progress. Stay on this page until it says Saved to account.';target.append(p);}
    else if(a.phase==='switched') button('Reload account',()=>location.reload());
    else if(a.phase==='error') button('Reload and retry',()=>location.reload());
    else if(a.signedIn && ['ready','saved','draft-local'].includes(a.phase)){
      button('My collector profile',()=>{guideDialog.close();location.hash='friends/me';});
      button('Profile settings',()=>window.WikiMarket.settings());
      if(a.hasPassword===false){
        const link=document.createElement('a');link.className='btn btn-line';link.href='./player/?mode=link';link.textContent='Add username and password';target.append(link);
      }
      if(a.hasPassword===true){
        const recovery=document.createElement('a');recovery.className='btn btn-line';recovery.href='./player/?mode=recovery-code';recovery.textContent='Manage recovery code';target.append(recovery);
      }
      const form=document.createElement('form');form.method='POST';form.action='/api/odd-atlas?op=logout';const out=document.createElement('button');out.type='submit';out.className='btn btn-line';out.textContent='Sign out';form.onsubmit=()=>a.signingOut();form.append(out);target.append(form);
    }
    if(a.recovery) button('Copy alternate save code',async()=>{
      const code=saveCode(a.recovery);
      const box=$('#save-code');box.value=code;
      try{await navigator.clipboard.writeText(code);$('#save-msg').textContent='Alternate save code copied.';}catch{box.focus();box.select();}
    });
  }
  document.addEventListener('atlas:account',()=>{
    accountPanel();
    if(window.OddAccount.phase==='saved' && !engine.opening && engine.peekReward() && !document.querySelector('dialog[open]'))queueMicrotask(showRewards);
  });
  $('#account').onclick=()=>{if(window.OddAccount.phase==='guest') location.assign('./player/'); else openGuide('save');};
  accountPanel();
  let refilling=false;
  async function refreshMounts(){
    if(refilling||document.hidden||window.OddAccount.paused)return;
    refilling=true;
    try {
      await engine.gear.refill();
      if(active==='packs')room.tick(main,selectedPack,home);
      // Expire daily entries even when the directory stays open across reset.
      const archives=active==='story' && main.querySelector('.ar-index');
      if(archives && Number(archives.dataset.day)!==Math.floor(Date.now()/86400000) && !document.querySelector('dialog[open]'))render();
      const left=packDialog.open && packBody.querySelector('[data-sealed-left]');
      if(left){
        const label=engine.stock().total+' sealed';
        if(left.textContent!==label)left.textContent=label;
      }
    } finally {refilling=false;}
  }
  window.addEventListener('wiki:press',()=>{if(active==='packs')home();});
  setInterval(refreshMounts,1000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshMounts();});
  refreshMounts();
  window.addEventListener('atlas:ledger',()=>{
    queueMicrotask(()=>{
      if(!openingRequest && !engine.opening && engine.peekReward()) showRewards();
    });
  });
  window.addEventListener('atlas:filing',()=>{
    // During a reveal the stack owns the progress strip and the reward timing.
    if(engine.opening)return;
    if(location.hash!=='#binder/campaign' && ['binder','binder/my-cards','packs'].includes(active))render();
  });
  window.addEventListener('atlas:trade',event=>{
    if(['buy','deliver','collectOffer','swap','friendTrade'].includes(event.detail?.action) && engine.peekReward()){
      window.OddCelebration.showRewards(api,{overMarket:true,after:()=>render()});
    }
    render();
  });
  window.addEventListener('atlas:drafts',({detail:slots})=>{
    // An incoming puzzle alone must never close a pack or another screen.
    const [,room,part]=location.hash.split('/');
    if(active!=='story' || !main.querySelector('.ar-index,.ar-room'))return;
    const slot=room==='tour'?'tour-'+part:room==='duel'&&part?'invite':room;
    if(!room || slots.includes(slot) || (room==='trails' && slots.some(s=>s.startsWith('trail-'))))render();
  });
  window.addEventListener('atlas:restored',()=>{hidePack();if(guideDialog.open)guideDialog.close();render();});
  $('#settings').onclick=()=>openGuide();
  window.addEventListener('pagehide',hidePack);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){silence();hidePack();}});
  window.addEventListener('hashchange',()=>{
    hidePack();
    if(guideDialog.open)guideDialog.close();
    window.WikiSocial?.route();
    render();
  });
  window.addEventListener('storage',e=>{
    if(e.key===window.OddAccount.storageKey||e.key===null){
      updateLedger(); // A cross-tab reward updates cash even with a dialog open.
      if(packDialog.open && waitingWrapper && !engine.stock().stock[waitingWrapper.packType]) {
        const id=nextPackId();
        if(id) startPack(id); else hidePack();
      }
      if(!document.querySelector('dialog[open]'))render();
      else syncSound();
    }
  });
  main.addEventListener('click',event=>{if(event.target.closest('[data-friends]'))location.hash='friends';});
  window.WikiSocial?.route(true);
  render();
  // Do not cover a recovery screen, reward, or an active pack reveal.
  if(active==='packs' && !engine.peekReward() && (state.packsOpened>0 || Object.keys(state.collection).length>0) && !['conflict','switched','error','offline'].includes(window.OddAccount.phase)){
    if(!document.querySelector('dialog[open]'))try{announceRelease();}catch{ /* Storage may be disabled. */ }
  }
  if('serviceWorker' in navigator && location.protocol==='https:') {
    navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{});
  }
})();



