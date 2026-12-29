(function () {
  'use strict';
  const engine = window.OddEngine;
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
  const pages = [['packs','pack','Pack room'],['binder/my-cards','collection','My cards'],['binder','binder','Binder'],['decks','cards','Decks'],['story','story','Archives']];
  const menu = () => pages.map(([page,mark,label])=>`<a class="nav-link" href="#${page}" data-page="${page}">${icon(mark)}<span>${label}</span></a>`).join('');
  $('#desktop-nav').innerHTML = menu();
  $('#mobile-nav').innerHTML = menu();
  const shopButton=document.createElement('button');
  shopButton.type='button';shopButton.className='icon-btn mast-shop';shopButton.title='Booster shop';
  shopButton.setAttribute('aria-label','Booster shop');shopButton.innerHTML=icon('shop',20)+'<span>Shop</span>';
  $('.mast-actions').prepend(shopButton);
  const utilities=document.createElement('details'),trigger=document.createElement('summary'),tray=document.createElement('div');
  utilities.className='mast-more game-menu';trigger.textContent='Menu';tray.className='mast-tray menu-sheet';
  const account=$('#account'),sound=$('#sound'),settings=$('#settings');
  const quickMarket=document.createElement('button');
  quickMarket.type='button';quickMarket.innerHTML=icon('cards')+'Card Marketplace';
  quickMarket.onclick=()=>window.WikiMarket.open();
  account.insertAdjacentHTML('afterbegin',icon('profile',17));
  tray.append(quickMarket);
  const updateButton=document.createElement('button');
  updateButton.type='button';updateButton.innerHTML=icon('spark')+'What’s new';updateButton.onclick=()=>openRelease();
  tray.append(updateButton);
  for(const [button,label] of [[sound,'Game sound'],[settings,'Field guide']]){
    const row=document.createElement('label');row.htmlFor=button.id;row.textContent=label;row.prepend(button);tray.append(row);
  }
  tray.append($('.arcade-return'));utilities.append(trigger,tray);$('.mast-actions').append(utilities);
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
      if(!menu.contains(event.target))menu.open=false;
    }
  });
  const ledger=document.createElement('div');ledger.className='mast-ledger';
  const inventory=document.createElement('a');inventory.href='#binder/my-cards';
  const balance=document.createElement('button');balance.type='button';balance.onclick=()=>openShop();
  ledger.append(account,inventory,balance);document.querySelector('.mast').append(ledger);
  function updateLedger(){
    const n=Object.values(state.collection).reduce((sum,h)=>sum+Object.values(h).reduce((v,x)=>v+(Number.isSafeInteger(x)?x:0),0),0);
    inventory.textContent=n.toLocaleString()+' cards';balance.textContent=window.OddExchange.cash(state.wallet.cents)+' cash';
    for(const total of document.querySelectorAll('.mx-wallet strong'))total.textContent=window.OddExchange.cash(state.wallet.cents);
  }
  window.addEventListener('atlas:ledger',updateLedger);updateLedger();
  function openShop(id,mountSlot) {
    room.openStore(guideDialog,topBar,render,id,{
      mountSlot,
      prepareAudio,
      purchased(packId,quantity) { rememberWrapper(packId); chime(quantity===20?'box':'checkout'); },
      openPack(packId) {
        rememberWrapper(packId);
        if(location.hash!=='#packs')history.pushState(history.state,'','#packs');
        render();
        startPack(packId);
      }
    });
  }
  window.WikiOpenShop=openShop;
  shopButton.onclick=()=>window.WikiOpenShop();
  $('#settings').innerHTML = icon('bookOpen',19);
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
  let audio = null;
  let focusAfterPack = null;
  function toast(words) {
    const node = $('#toast');
    node.textContent = words;
    node.classList.add('visible');
    clearTimeout(quietTimer);
    quietTimer = setTimeout(()=>node.classList.remove('visible'),1900);
  }
  let paperNoise;
  let lastCrinkle=-1;
  const paperSounds={
    crinkle:{duration:.048,frequency:3900,level:.055},
    rip:{duration:.24,frequency:4600,level:.12},
    foilSnap:{duration:.066,frequency:1950,level:.21},
    flip:{duration:.083,frequency:2400,level:.10},
    draw:{duration:.20,frequency:1450,level:.09},
    slide:{duration:.11,frequency:1900,level:.07},
    paper:{duration:.075,frequency:3400,level:.065},
    seal:{duration:.14,frequency:850,level:.16}
  };
  function paperSound(type) {
    const {duration,frequency,level}=paperSounds[type];
    const t=audio.currentTime;
    if(type==='crinkle' && t-lastCrinkle<.045) return;
    if(type==='crinkle') lastCrinkle=t;
    if(!paperNoise) {
      paperNoise=audio.createBuffer(1,Math.ceil(audio.sampleRate*.8),audio.sampleRate);
      const data=paperNoise.getChannelData(0);
      for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
    }
    const source=audio.createBufferSource(),band=audio.createBiquadFilter(),gain=audio.createGain();
    source.buffer=paperNoise;
    band.type='bandpass';
    band.Q.value=type==='rip'?.9:1.3;
    band.frequency.setValueAtTime(frequency*(.92+Math.random()*.16),t);
    band.frequency.exponentialRampToValueAtTime(frequency*.48,t+duration);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(level,t+(type==='foilSnap' ? .002 : .009));
    if(type==='foilSnap') {
      // The tension releases in a sharp pop followed by a quieter recoil.
      gain.gain.exponentialRampToValueAtTime(.001,t+.015);
      gain.gain.exponentialRampToValueAtTime(level*.48,t+.025);
    }
    if(type==='rip') {
      for(let i=1;i<7;i++) {
        const beat=t+.012+i*.026;
        gain.gain.linearRampToValueAtTime(level*.19,beat);
        gain.gain.linearRampToValueAtTime(level*(.48+Math.random()*.45),beat+.008);
      }
    }
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    source.connect(band);band.connect(gain);gain.connect(audio.destination);
    source.start(t,Math.random()*.46,duration);
    source.onended=()=>{source.disconnect();band.disconnect();gain.disconnect();};
  }
  function prepareAudio() {
    if (!state.sound) return false;
    try {
      const Audio=window.AudioContext || window.webkitAudioContext;
      if(!Audio)return false;
      audio ||= new Audio();
      if(audio.state!=='running') audio.resume().catch(()=>{});
      return true;
    } catch { return false; }
  }
  function chime(type='page') {
    if(!prepareAudio())return;
    try {
      if(Object.hasOwn(paperSounds,type)) {paperSound(type);return;}
      const notes=type==='checkout'?[659.25,987.77]:type==='box'?[523.25,659.25,783.99,1046.50]:type==='foil'?[523.25,659.25,987.77]:type==='file'?[440,554.37]:[392];
      for(const [index,hz] of notes.entries()) {
        const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+.07*index;
        osc.type='sine';osc.frequency.setValueAtTime(hz,t);
        gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.042,t+.014);
        gain.gain.exponentialRampToValueAtTime(.001,t+.23);
        osc.connect(gain);gain.connect(audio.destination);
        osc.start(t);osc.stop(t+.24);
        osc.onended=()=>{osc.disconnect();gain.disconnect();};
      }
    } catch { /* Audio is optional, including when Safari suspends its context. */ }
  }
  function syncSound() {
    for (const sound of document.querySelectorAll('#sound,[data-sound]')) {
      sound.innerHTML=icon(state.sound?'sound':'mute');
      sound.title=state.sound?'Turn sound off':'Turn sound on';
      sound.setAttribute('aria-label',sound.title);
      sound.setAttribute('aria-pressed',String(state.sound));
    }
  }
  function toggleSound() {
    state.sound=!state.sound;
    engine.save();
    syncSound(); chime();
    toast(state.sound?'Sound on':'Sound off');
  }
  $('#sound').onclick=toggleSound;
  const api = {
    state, save:engine.save, grant:engine.grant, owned:engine.owned, finish:engine.finish,
    earnReward:engine.earnReward, showRewards, toast,
    inspect:(id,finish)=>binder.inspect(id,api,finish), signal:chime, openPacks:()=>navigate('packs')
  };
  function showRewards() {
    return window.OddCelebration.showRewards(api,{after:()=>{if(!packDialog.open) render();}});
  }
  window.OddSelectPack=id=>{
    rememberWrapper(id);
    if(location.hash==='#packs'||!location.hash)home();
    else navigate('packs');
    if(!(engine.stock().stock[id]>0))openShop(id);
  };
  function navigate(name) {
    if(location.hash===`#${name}`) render();
    else location.hash=name;
  }
  function nextPackId(preferred) {
    const stock=engine.stock().stock;
    return stock[preferred]>0 ? preferred : Object.keys(stock).find(id=>stock[id]>0);
  }
  function home() {
    const count=window.OACampaignCollection.subjectCount(cards,engine.owned);
    const subjectTotal=window.OACampaignCollection.subjectCount(cards);
    const setArts = new Map(['aurora','ammonite','astrolabe','cube','greatwave','theremin'].map(id => [byId.get(id).set, byId.get(id).image]));
    const expanded = main.querySelector('.sets-panel details')?.open;
    selectedPack=nextPackId(selectedPack) || state.pocket.equipped;
    const current = room.get(selectedPack);
    const board=window.OddExchange.cadences.flatMap(cadence=>{
      const period=engine.fieldwork(cadence);
      return window.OddExchange.goalsFor(cadence,period).map(goal=>({
        goal,period,cadence,claimed:period.claimed.includes(goal.key),ready:window.OddExchange.progress(period,goal)>=goal.n
      }));
    });
    const claimable=board.filter(goal=>goal.ready&&!goal.claimed).length;
    const boardStatus=claimable?claimable+' ready to claim':board.filter(goal=>goal.claimed).length+' of '+board.length+' rewards claimed';
    const tracked = binder.setProgress(api).filter(row => row.pinned || row.set.second || setArts.has(row.set.id));
    const finished = tracked.filter(row => row.complete);
    const pins = tracked.filter(row => row.pinned && !row.complete);
    const visible = pins.length ? pins.slice(0,9) : tracked.filter(row => !row.complete).sort((a,b)=>Number(!!b.set.second)-Number(!!a.set.second)).slice(0,3);
    function tile({set,group,amount,pinned}) {
      const title = escapeHTML(set.title);
      const id = escapeHTML(set.id);
      return `<div class="tracked-set"><a class="set-tile" data-set="${id}" href="#binder/${escapeHTML(encodeURIComponent(set.id))}" aria-label="${title}, ${amount} of ${group.length} collected. Open in My Sets."><strong>${title}</strong><span>${amount} / ${group.length}</span></a><button type="button" class="set-pin" data-set-pin="${id}" aria-label="${pinned?'Unpin':'Pin'} ${title}" aria-pressed="${pinned}">${pinned?'Unpin':'Pin'}</button></div>`;
    }
    const progress = visible.map(tile).join('');
    const pinSummary = pins.length > visible.length ? `Showing the latest 9 of ${pins.length} active pins.` :
      pins.length ? `${pins.length} active ${pins.length===1?'pin':'pins'}` : 'Pin a set to track it here.';
    const campaign = window.AtlasClub.progress();
    const archived = finished.length ? `<details class="completed-set-list" ${expanded?'open':''}><summary data-set-completed>Completed sets (${finished.length})</summary><div class="set-tiles">${finished.map(tile).join('')}</div></details>` : '';
    main.innerHTML=`
      <div class="pagehead"><div><h1>Pack room</h1></div>
      <div class="collection-count" aria-label="${count} of ${subjectTotal} articles collected">${icon('cards',17)} <b>${count} / ${subjectTotal}</b><span>collected</span></div></div>
      ${engine.storageAvailable?'':'<p class="save-warning">This browser can only save for this session. Copy your save code in the field guide before closing.</p>'}
      <div class="desk-layout">
        ${room.shelf(current,icon)}
        <div class="rail">
          <section class="side-panel story-tile transit-story"><div class="letter-scene" aria-hidden="true"><img src="./assets/cards/curiositycabinet.webp" alt=""></div>
            <div class="story-inner"><div class="kicker-line"><span class="overline">The Archives</span><span class="series-num">${campaign.completed} / 8</span></div>
            <h2>Open cases</h2><p>Daily games, eight mysteries and your exhibits.</p><a class="text-link" href="#story">${icon('story',16)} Explore the Archives</a></div>
          </section>
          <section class="side-panel fieldwork-card"><div><span class="overline">Fieldwork</span><h2>Field challenges</h2><p>Daily, weekly and monthly goals · ${boardStatus}</p></div><button type="button" class="btn btn-line" data-daily>All challenges</button><div class="field-postings"></div></section>
          <section class="side-panel sets-panel"><div class="sets-head"><h2>My Sets</h2><a href="#binder">View all sets</a></div><p class="pin-summary">${pinSummary}</p>${!pins.length && progress ? '<h3 class="suggested-sets-title">Suggested sets</h3>' : ''}${progress ? '<div class="set-tiles">'+progress+'</div>' : ''}${!pins.length ? '<a class="text-link" href="#decks">Browse decks</a>' : ''}${archived}</section>
        </div>
      </div>
      <div class="home-foot"><button type="button" data-sell-cards>Sell cards</button><span aria-hidden="true">·</span>${icon('info',15)} <span>Your mounted wrapper determines the pack refill time.</span><button type="button" id="odds">How pulls work</button><span aria-hidden="true">·</span><button type="button" id="backup">Save &amp; backup</button></div>`;
    const postings=main.querySelector('.field-postings');
    const rank=row=>row.claimed?2:row.ready?0:1;
    const featured=board.slice().sort((a,b)=>rank(a)-rank(b));
    const selected=featured.filter(row=>row.ready&&!row.claimed).slice(0,3);
    for(const cadence of window.OddExchange.cadences){
      if(selected.length>=3)break;
      const row=featured.find(r=>r.cadence===cadence&&!selected.includes(r));if(row)selected.push(row);
    }
    for(const {goal,period,cadence,claimed,ready} of selected){
      const reward=engine.challengePack(goal),value=Math.min(goal.n,window.OddExchange.progress(period,goal));
      const row=document.createElement('article'),label=document.createElement('small'),title=document.createElement('strong'),progress=document.createElement('progress'),button=document.createElement('button');
      label.textContent=cadence+' · '+window.OddExchange.cash(goal.cash)+(reward?' + '+reward.title+' booster':'');
      title.textContent=goal.title;progress.max=goal.n;progress.value=value;progress.setAttribute('aria-label',goal.title);
      button.type='button';button.textContent=claimed?'Claimed':ready?'Claim reward':value+' / '+goal.n;button.disabled=claimed||!ready||!!(reward&&engine.stock().full);
      if(ready&&!claimed&&reward&&engine.stock().full)button.textContent='Pack pocket full';
      button.onclick=async()=>{button.disabled=true;try{const ok=await engine.claimChallenge(goal.key,period.day,cadence);toast(ok?'Reward collected':'Reward could not be collected.');}catch{toast('Could not save reward.');}if(main.contains(row))home();updateLedger();};
      row.append(label,title,progress);
      if(!button.disabled)row.append(button);
      else {const tally=document.createElement('span');tally.className='field-tally';tally.textContent=button.textContent;row.append(tally);}
      postings.append(row);
    }
    const shelf=main.querySelector('[data-owned-shelf]');
    const selectedTile=shelf.querySelector('[aria-current="true"]');
    if(selectedTile && shelf.scrollWidth>shelf.clientWidth){
      const offset=selectedTile.getBoundingClientRect().left-shelf.getBoundingClientRect().left;
      shelf.scrollLeft+=offset-(shelf.clientWidth-selectedTile.offsetWidth)/2;
    }
    room.bindShelfFan(main,current,id=>{rememberWrapper(id);room.tick(main,id);});
    const shop=()=>openShop();
    main.querySelector('[data-shop]').onclick=shop;
    main.querySelector('[data-empty-shop]')?.addEventListener('click',shop);
    main.querySelectorAll('[data-mount-shop]').forEach(b=>b.onclick=()=>openShop(undefined,Number(b.dataset.mountShop)));
    room.tick(main,current.id);
    main.querySelector('[data-daily]').onclick=()=>window.OddCounter.open('daily',home);
    main.querySelector('[data-sell-cards]').onclick=()=>window.OddCounter.open('sale',()=>{if(location.hash && location.hash!=='#packs')return;home();main.querySelector('[data-sell-cards]')?.focus({preventScroll:true});});
    main.querySelector('[data-pool]')?.addEventListener('click',()=>room.openPool(room.get(selectedPack),guideDialog,topBar));
    main.querySelector('[data-hunt]')?.addEventListener('click',()=>window.OddHunts.open(api,{selectPack:window.OddSelectPack,onChange:home}));
    main.querySelectorAll('[data-open]').forEach(button=>button.onclick=()=>startPack(button.dataset.open));
    const renderedSets = new Map([...visible,...finished].map(row=>[row.set.id,row]));
    main.querySelectorAll('[data-set]').forEach(link=>{
      const {set,group,deck} = renderedSets.get(link.dataset.set);
      const subject = group.find(card=>card.image===setArts.get(set.id)) || group[0];
      link.prepend(window.WikiDeckGallery.cover(subject,set.title,deck?.shelf || subject?.atlas?.shelf || 'WikiTCG'));
    });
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
  let lastStoryRoute;
  function render() {
    updateLedger();
    const route=location.hash==='#binder/my-cards'?'binder/my-cards':location.hash.slice(1).split('/')[0];
    const page=pages.some(p=>p[0]===route)?route:'packs';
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
    else if(page==='decks'){main.onclick=null;const deck=window.OddCatalogBrowser.collectingDecks().find(d=>location.hash==='#decks/'+encodeURIComponent(d.rewardKey));if(deck)binder.renderDeck(main,api,deck);else window.WikiDeckGallery.render(main,api);}
    else if(page==='binder/my-cards') binder.render(main,api);
    else if(page==='binder') {
      const setRoute=location.hash.match(/^#binder\/([^/]+)$/);
      if(setRoute){
        const id=state.pinnedSets.find(key=>encodeURIComponent(key)===setRoute[1]) || setRoute[1];
        if(binder.selectSet(id))history.replaceState(history.state,'','#binder');
      }
      binder.render(main,api);
    }
    else {
      const original = location.hash.match(/^#story\/original\/([123])$/);
      if (original || location.hash==='#story/transit') story.render(main,api,original ? Number(original[1]) : 3);
      else if(window.AtlasClub.handles(location.hash))window.AtlasClub.render(main,api);
      else window.OACampaign.render(main);
    }
    syncSound();
    document.title=`${pages.find(p=>p[0]===page)[2]} · WikiTCG`;
    if(active && active!==page) {main.scrollTop=0;window.scrollTo({top:0,behavior:'instant'});main.focus({preventScroll:true});}
    if(page==='story' && lastStoryRoute!==location.hash) {
      if(location.hash==='#story/chapters') {
        const summary=main.querySelector('.cw-originals summary');
        summary?.focus({preventScroll:true});summary?.scrollIntoView({block:'start'});
      } else if(active==='story') {
        main.scrollTop=0;window.scrollTo({top:0,behavior:'instant'});main.focus({preventScroll:true});
      }
    }
    lastStoryRoute=page==='story' ? location.hash : undefined;
    active=page;
    if(engine.peekReward()) queueMicrotask(showRewards);
  }
  const topBar=label=>`<div class="dialog-top"><span class="overline">${escapeHTML(label)}</span><button type="button" class="close-icon" data-close aria-label="Close">${icon('close')}</button></div>`;
  let openingRequest;
  let waitingWrapper=null;
  async function startPack(id, tear) {
    if (openingRequest || engine.opening) return;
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
    return `<div class="dialog-top"><span class="overline">${escapeHTML(room.get(engine.opening?.packType || waitingWrapper?.packType).title)}</span><div class="pack-dialog-tools">
      <button type="button" class="icon-btn" data-sound aria-label="Turn sound on"></button>
      <button type="button" class="close-icon" data-close aria-label="Close pack opening">${icon('close')}</button></div></div>`;
  }
  function offerNextHunt(pack) {
    if (state.hunt && !engine.owned(state.hunt)) return;
    const atlas = window.OddWorldAtlas;
    const ownedCampaignSubjects = new Set(cards.filter(card => card.campaignFinish && engine.owned(card.id)).map(card => card.canonicalId));
    const related = new Set(pack.cards.flatMap(pull => atlas.decksById.get(pull.id) || []));
    let best = null;
    for (const deck of atlas.decks) {
      if (!related.has(deck.title)) continue;
      const missing = deck.cards.filter(card => !engine.owned(card.id) && !ownedCampaignSubjects.has(card.id));
      const target = missing.find(card => atlas.sources.has(card.id));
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
    hunt.textContent = 'Hunt ' + best.target.title;
    hunt.onclick = () => {
      const wrapper = window.OddHunts.recommend(best.target.id);
      if (!wrapper || !engine.setHunt(best.target.id)) return;
      hidePack();
      window.OddSelectPack(wrapper.id);
      toast('Tracking ' + best.target.title);
    };
    hint.append(progress, hunt);
    packBody.querySelector('.reveal-actions').before(hint);
  }
  function revealSummary(pack) {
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
      `<button type="button" class="oc-upgrade" data-pocket-upgrade>${icon('pack',16)} <span>${upgrade.capacity}-slot pocket upgrade available</span></button>` : '';
    const rows = pack.cards.map((pull,index) => {
      const card = byId.get(pull.id);
      const treatment = window.WikiPrintTreatment(pull.id,pull.finish,pull.condition,pull.serial);
      const tag = pull.isNew ? 'New' : pull.isNewFinish ? 'New finish' : '';
      return `<button type="button" class="summary-row" style="--oc-order:${index}" data-inspect="${pull.id}" data-treatment="${escapeHTML(treatment)}" data-finish="${escapeHTML(pull.finish)}" data-print-serial="${escapeHTML(pull.serial||'')}"><img src="${art(pull)}" alt=""><span class="oc-row-copy"><strong>${escapeHTML(card.title)}</strong><small>${escapeHTML(card.rarity)} · ${escapeHTML([edition(pull.finish),treatment].filter(Boolean).join(' · '))}${Number.isInteger(pull.condition)?' · '+(pull.condition/1e6).toFixed(6):''}</small></span>${tag ? `<span class="sum-new">${tag}</span>` : ''}</button>`;
    }).join('');
    packBody.innerHTML = topBar(room.get(pack.packType).title) + `<div class="reveal-wrap oc-receipt"><div class="oc-receipt-head"><div class="oc-file-seal" aria-hidden="true">${icon('binder',25)}</div><div><h2 id="reveal-title" class="reveal-title">Filed in your binder</h2><p class="reveal-tip">${changes}</p></div></div>${threshold}
      <div class="summary-list">${rows}</div>
      <div class="reveal-actions"><button class="btn btn-line" data-viewbinder>View binder</button><button class="btn btn-light" data-another>${nextLabel}</button></div></div>`;
    const rowsByOrder=packBody.querySelectorAll('.summary-row');
    pack.cards.forEach((pull,index)=>{
      rowsByOrder[index].after(window.WikiMarketHistory.prices(byId.get(pull.id),pull.finish,pull.serial),window.WikiMarket.revealBounty(pull));
      if (!window.WikiSpecialPrints.edition(pull.serial)) return;
      const thumb=binder.cardFace(pull.id,pull.finish,{interactive:false,compact:true,condition:pull.condition,serial:pull.serial});
      thumb.classList.add('press-receipt-thumb');thumb.inert=true;thumb.setAttribute('aria-hidden','true');
      rowsByOrder[index].querySelector('img').replaceWith(thumb);
    });
    const gains=window.WikiPackProgress.receipt(filedRun,api,hidePack);
    const list=packBody.querySelector('.summary-list');
    if (gains) list.before(gains);
    if (filedRun.length>1) {
      const label=document.createElement('h3');
      label.className='wp-group-label';
      label.textContent='Last pack · '+room.get(pack.packType).title;
      list.before(label);
    }
    if (!gains) offerNextHunt(pack);
    bindPackClose();
    packBody.querySelector('[data-viewbinder]').onclick=()=>{binder.selectSet(byId.get(pack.cards[0].id).set);hidePack();navigate('binder');};
    packBody.querySelector('[data-another]').onclick=()=>{
      const id=nextPackId(pack.packType);
      if(id) startPack(id);
      else hidePack();
    };
    if (nextId) {
      const next=packBody.querySelector('[data-another]');
      next.setAttribute('aria-keyshortcuts','ArrowRight');
      cleanupOpening=window.OddTear.bindOpeningKeys(packBody,()=>next.click());
    }
    packBody.querySelector('[data-pocket-upgrade]')?.addEventListener('click', () => {
      hidePack();
      openShop();
      const upgradePocket=guideDialog.querySelector(".market-pocket");if(upgradePocket)upgradePocket.open=true;
      guideDialog.querySelector('[data-upgrade]')?.focus({preventScroll:false});
    });
    packBody.querySelectorAll('[data-inspect]').forEach(button => {
      const card = byId.get(button.dataset.inspect);
      if(button.dataset.finish!=='Illustrator' && !(button.dataset.finish==='Full Art' && window.WikiEditions.illustrators.includes(card.id)))window.OddWorldAtlas?.attachImage(button.querySelector('img'),card);
      button.onclick = () => binder.inspect(card.id,api,button.dataset.finish,{serial:button.dataset.printSerial});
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
        review.textContent='View progress · '+filedRun.length+(filedRun.length===1?' pack':' packs');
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
        },
        seed:pack.ticket, sound:chime, art:room.get(pack.packType).art, title:room.get(pack.packType).title,
        onTear(edge,direction) {
          if (!packDialog.open) return;
          if (waitingWrapper) { startPack(pack.packType,{edge,direction});return; }
          const current=engine.tear(pack.ticket,edge,direction);
          if (!current) {drawPack();return;}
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
    const {hints}=window.WikiPackProgress.changes(pack.cards,api);
    cleanupOpening=window.OddStack.mount(surface,{
      progressHint:i=>window.WikiPackProgress.hint(hints[i]),
      pack, animateEntry, sound:chime, cardFace:binder.cardFace, art:room.get(pack.packType).art,
      onReveal:(pull,current,anchor)=>window.OddCelebration.newPull({pull,pack:current,api,anchor}),
      onExtract:()=>advance(engine.extract),
      onFlip:()=>advance(engine.flip),
      onNext:()=>advance(engine.next),
      onRead:(id,finish,index)=>binder.inspect(id,api,finish,{fromPack:true,serial:pack.cards[index].serial}),
      onFile() {
        summary=engine.file(pack.ticket);
        if(!summary) {drawPack();return;}
        filedRun.push(summary);
        chime('seal');
        chime('file');
        const nextId=nextPackId(pack.packType);
        try {
          if (!nextId) {revealSummary(summary);return;}
          summary=null;
          waitingWrapper={packType:nextId,ticket:crypto.randomUUID()};
          drawPack();
        } finally {
          if(engine.peekReward()) showRewards();
        }
      }
    });
  }
  // Newest first. Older issues stay readable from Menu → What’s new.
  const releases=[{
    id:'2026-12-28-jam-session',title:'Jam Session',date:'Dec 28, 2026',
    lead:'The Orchard meets String Theory. Collect 27 cards for both kinds of jam.',
    packs:['weekly-string-theory','weekly-orchard'],
    features:[
      ['binder','Explore Jam Session','Pin this free binder to My Sets.', 'deck:atlas:Arts & Music/Jam Session'],
      ['shop','Visit the traveling merchant','Solve a riddle for a free pack. Get 15% off one single from the weekly case.', 'shop:traveler'],
      ['story','The Lost Guitar','Six strings guard a one-of-a-kind shape. Try the tuning pegs in the Archives.', 'story/foundry'],
      ['spark','Preview the new prints','Curly Maple, Orchard Die-Cut, Prismatic Glaze and Guitar Silhouette.', 'prints']
    ],
    notes:[
      ['Pack opening','Watch the foil split along your swipe. Turn on Game sound for the snap. Opening a pack now takes fewer redraws.'],
      ['Completed binders','Tap a card to inspect it. Swipe to turn the page. Card taps now reach the sleeve after a page turn.'],
      ['The bell','115+ is a tiny birthday card. Wikipedia launched on 1/15/2001. Open the bell to see the full count.']
    ]
  },{
    id:'2026-12-28-foundry',title:'The Fanfare & Foundry update',date:'Dec 28, 2026',
    notes:[
      ['Boosters','String Theory and The Orchard bring instruments and fruit to the shop. Each booster holds seven cards.'],
      ['Shop','A traveling merchant brings a different shelf each Monday at midnight UTC.'],
      ['Collectibles','Find an apple-shaped Full Art print or a shimmering Prismatic Glaze. The Lost Guitar in the Archives has an exclusive silhouette.'],
      ['Filing','Hear the seal land when you file a pack. Timers pause their screen updates in the background.'],
      ['Notifications','The bell now counts up to 115+. You can still scroll through every sale.']
    ]
  }];
  const seenKey='wikitcg.release.seen';
  function openRelease(){
    if(document.querySelector('.weekly-release[open]'))return;
    const dialog=document.createElement('dialog'), issue=releases[0];
    dialog.className='weekly-release';
    dialog.setAttribute('aria-label','What’s new in WikiTCG');
    dialog.setAttribute('closedby','any');
    const notes=r=>r.notes.map(([name,copy])=>
      `<p><strong>${escapeHTML(name)}</strong> ${escapeHTML(copy)}</p>`).join('');
    const packs=(issue.packs||[]).map(id=>{
      const pack=engine.gear.pack(id);
      return pack ? `<button type="button" data-jump="shop:${escapeHTML(id)}"
        aria-label="View ${escapeHTML(pack.title)} in shop"><img src="./${escapeHTML(pack.art)}" alt=""></button>` : '';
    }).join('');
    const features=(issue.features||[]).map(([mark,title,copy,route])=>
      `<button type="button" data-jump="${escapeHTML(route)}">${icon(mark,21)}
      <span><strong>${escapeHTML(title)}</strong> ${escapeHTML(copy)}</span><span aria-hidden="true">›</span></button>`).join('');
    dialog.innerHTML=`
      <header>${icon('spark',16)}<strong>What’s new</strong><small>${escapeHTML(issue.date)}</small>
        <button type="button" aria-label="Close" autofocus data-dismiss>${icon('close')}</button></header>
      <div class="release-cover">
        <div><h2>${escapeHTML(issue.title)}</h2><p>${escapeHTML(issue.lead||'')}</p></div>
        ${packs?'<div class="release-wrappers">'+packs+'</div>':''}
      </div>
      <div class="release-features">${features}</div>
      <div class="release-notes">${notes(issue)}
        ${releases.slice(1).map(r=>`<details><summary>${escapeHTML(r.title)}</summary>
          <small>${escapeHTML(r.date)}</small>${notes(r)}</details>`).join('')}
      </div>
      <button type="button" data-dismiss class="release-back">Back to the game</button>`;
    dialog.onclick=event=>{
      const button=event.target.closest('button');
      if(!button)return;
      const target=button.dataset.jump;
      dialog.close();
      if(!target)return;
      if(target.startsWith('shop:'))openShop(target.slice(5));
      else if(target.startsWith('deck:'))navigate('decks/'+encodeURIComponent(target.slice(5)));
      else if(target==='prints')window.WikiDeckGallery.fullArtGallery('Foundry');
      else navigate(target);
    };
    dialog.addEventListener('close',()=>{
      try{localStorage.setItem(seenKey,issue.id);}catch{}
      dialog.remove();
    },{once:true});
    document.body.append(dialog);
    dialog.showModal();
  }
  function openGuide(tab='') {
    const body=$('#guide-content');
    body.innerHTML=topBar('WikiTCG')+`<div class="guide-inner"><h2 id="guide-title">Field guide</h2>
    <details ${tab==='odds'?'open':''}><summary>How pulls work</summary>
      <p>Articles with more English Wikipedia views receive higher rarity tiers. Tier 10 is the rarest. Tap a card in the binder to compare its chances across packs.</p>

      <p>Each booster holds seven different subjects. A focused pack reserves four slots for its set. Each card’s odds include every finish.</p>
      <p>Readership snapshot · December 2025–November 2026. Each card links to its article and Wikipedia’s page information.</p></details>
    <details><summary>Finishes and editions</summary>
      <p>Your first pack includes a special finish. Eligible subjects can roll an Illustrator Edition (1 in 12) or a Full Art print (1 in 8 on the Full Art roll). Full Art can have original color, Black &amp; White, Gilded, Newspaper, or a special edition tied to its subject. Preview material, print, and animated editions in Decks → Full Art gallery. Illustrator editions feature alternate artwork inside the usual frame. Look in Collecting decks to see the editions available for a subject. Ordinary pulls that miss those treatments roll a 1 in 8 chance of a holographic finish.</p>
      <p>The Archives award exclusive foils. Night Inventory remains available under Original campaign. Completing any original set of six reveals another article. File all 36 original articles to finish the Midnight Index. Every article counts once, whichever finish you discover first.</p></details>
    <details ${tab==='save'?'open':''}><summary>Save or transfer your collection</summary><div data-account-panel></div>
      <p><strong>${engine.storageAvailable?'Device saving is on.':'Saving is limited to this session.'}</strong> Your binder holds ${window.OACampaignCollection.subjectCount(cards,engine.owned)} of ${window.OACampaignCollection.subjectCount(cards)} articles. ${state.packsOpened} ${state.packsOpened===1?'pack':'packs'} filed.</p>
      <p>Opening a pack adds every card to your binder right away. Your account keeps your binder, sealed packs, decks, and story together. Open this address with the same account on another device.</p>
      <p>Signed-in progress syncs automatically.</p>
      <details><summary>Optional backups and restore</summary><div data-backup-actions></div><label for="save-file">Choose a WikiTCG backup (.txt)</label><input type="file" id="save-file" accept=".txt,text/plain">
      <label for="save-code">Save code</label><textarea id="save-code" class="save-area" spellcheck="false" autocorrect="off" autocapitalize="off" placeholder="Create a code or paste a saved one"></textarea>
      <div class="small-btns"><button class="btn btn-line" id="export-code">Copy device save</button><button class="btn btn-line" id="download-code">Download device save</button><button class="btn btn-line" id="restore-code">Restore a save</button></div>
      <p class="save-msg" role="status" id="save-msg"></p></details></details>
    <details><summary>About WikiTCG</summary><p>An independent collecting game based on real Wikipedia articles. Founding cards feature original illustrations and alternate prints. World atlas entries link to Wikipedia and Wikidata. Available Commons images carry a file credit and license in the card reader. Article extracts from Wikipedia are available under CC BY-SA. Additional subject groupings follow the WikiVitals hierarchy. Wikipedia and the Wikimedia Foundation are unaffiliated with the game.</p><p>Open an owned card in your binder to read the original article.</p></details>
    <div class="guide-foot"><p>WikiTCG 1.0 · Collector’s field guide</p></div></div>`;
    body.querySelector('[data-close]').onclick=()=>guideDialog.close();
    const code=$('#save-code'), message=$('#save-msg'),restore=$('#restore-code');
    accountPanel();
    let confirmCode='';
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
    code.oninput=()=>{confirmCode='';restore.textContent='Restore a save';message.textContent='';};
    const file=$('#save-file');
    file.onchange=async()=>{
      const selected=file.files?.[0];if(!selected)return;
      code.value='';code.oninput();restore.disabled=true;
      try{
        if(selected.size>4100000)throw Error();
        const value=(await selected.text()).trim();
        if(!/^ODDATLAS[1-8]\.[A-Za-z0-9_-]+$/.test(value))throw Error();
        code.value=value;message.textContent='Backup loaded for review. Nothing has been replaced.';
      }catch{message.textContent='Choose a WikiTCG backup TXT file. Your collection is unchanged.';}
      finally{restore.disabled=false;file.value='';}
    };
    restore.onclick=()=>{
      const value=code.value.trim();
      if(!value){message.textContent='Choose a backup file or paste a code first.';code.focus();return;}
      if(confirmCode!==value){confirmCode=value;restore.textContent='Replace current save';message.textContent='Restoring replaces progress on this device. Tap again to confirm.';return;}
      if(!engine.importSave(value)){message.textContent='That code could not be read. Copy the full code and try again.';confirmCode='';restore.textContent='Restore a save';return;}
      guideDialog.close(); render(); toast('Collection restored');
    };
    if(!guideDialog.open)guideDialog.showModal();
    body.querySelector('[data-close]').focus({preventScroll:true});
  }
  guideDialog.addEventListener('click',e=>{if(e.target===guideDialog)guideDialog.close();});
  guideDialog.addEventListener('close',()=>{if(engine.peekReward()) queueMicrotask(showRewards);});
  function saveCode(raw){
    let version=8;try{const v=JSON.parse(raw).version;if(Number.isInteger(v)&&v>0)version=v;}catch{}
    const bytes=new TextEncoder().encode(raw);let binary='';
    for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return 'ODDATLAS'+version+'.'+btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  }
  function downloadSave(code,kind){
    const url=URL.createObjectURL(new Blob([code],{type:'text/plain'}));
    const a=document.createElement('a');a.href=url;a.download='WikiTCG-'+kind+'-'+new Date().toISOString().slice(0,10)+'.txt';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  function accountPanel() {
    const a=window.OddAccount, target=document.querySelector('[data-account-panel]');
    const pill=$('#account'); pill.dataset.cloudPhase=a.phase;
    pill.querySelector('span').textContent=['conflict','switched','error'].includes(a.phase)?'Check save':a.phase==='guest'?'Sign in':a.phase==='ready'?'Account connected':a.phase==='saved'?'Saved to account':a.phase==='offline'?'On device':'Saving…';
    pill.setAttribute('aria-label',a.phase==='guest'?'Sign in':'Account and saves · '+pill.querySelector('span').textContent);
    if(!target) return;
    const line=document.createElement('p');line.textContent=a.message;target.replaceChildren(line);
    const extras=document.querySelector('[data-backup-actions]');extras?.replaceChildren();
    const button=(label,act)=>{const b=document.createElement('button');b.type='button';b.className='btn btn-line';b.textContent=label;b.onclick=act;(extras && (label==='Download cloud backup'||label==='Copy alternate save code')?extras:target).append(b);return b;};
    if(a.signedIn){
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
      const other=JSON.parse(a.conflict.snapshot);
      const summary=(label,save)=>{
        const count=Object.values(save.collection||{}).reduce((n,c)=>n+['Standard','Holographic','Illustrator','Archive','Full Art'].reduce((m,k)=>m+(Number(c[k])||0),0),0);
        const ids=(save.pocket?.mounts||[{id:save.pocket?.equipped}]).filter(Boolean).map(m=>engine.gear.pack(m.id)?.title||m.id||'Empty');
        const p=document.createElement('p');p.textContent=label+': '+count.toLocaleString()+' cards · '+save.packsOpened+' packs filed · '+(ids.join(', ')||'No mounts');target.append(p);
      };
      summary('Account copy',other);summary('This device',state);
      button('Use account copy',()=>{if(confirm('Replace the device collection with the account copy? The other copy will be kept as a recovery backup.'))a.choice(true);});
      const sameLedger=(state.wallet?.marketStamp||null)===(other.wallet?.marketStamp||null);
      if(sameLedger)button('Use this device copy',()=>{if(confirm('Replace the account collection with this device copy? The account copy will be kept as a recovery backup.'))a.choice(false);});
      else {const p=document.createElement('p');p.textContent='Use the account copy to keep completed trades. The device copy will be backed up automatically.';target.append(p);}
    } else if(a.phase==='guest'){
      const login=document.createElement('a');login.className='btn btn-light';login.href='./player/';login.textContent='Sign in';target.append(login);
      const register=document.createElement('a');register.className='btn btn-line';register.href='./player/?mode=register';register.textContent='Create a player account';target.append(register);
    } else if(a.phase==='offline') {const p=document.createElement('p');p.textContent='Your device keeps any unsynced progress. Stay on this page until it says Saved to account.';target.append(p);}
    else if(a.phase==='switched') button('Reload account',()=>location.reload());
    else if(a.phase==='error') button('Check for game updates',()=>location.reload());
    else if(a.signedIn && ['ready','saved'].includes(a.phase)){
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
      const bytes=new TextEncoder().encode(a.recovery);let encoded='';
      for(const value of bytes) encoded+=String.fromCharCode(value);
      const code='ODDATLAS'+JSON.parse(a.recovery).version+'.'+btoa(encoded).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
      const box=$('#save-code');box.value=code;
      try{await navigator.clipboard.writeText(code);$('#save-msg').textContent='Alternate save code copied.';}catch{box.focus();box.select();}
    });
  }
  document.addEventListener('atlas:account',accountPanel);
  $('#account').onclick=()=>{if(window.OddAccount.phase==='guest') location.assign('./player/'); else openGuide('save');};
  accountPanel();
  let refilling=false;
  async function refreshMounts(){
    if(refilling||document.hidden)return;
    refilling=true;
    try {
      await engine.gear.refill();
      if(active==='packs' && !packDialog.open)room.tick(main,selectedPack,home);
    } finally {refilling=false;}
  }
  setInterval(refreshMounts,1000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshMounts();});
  refreshMounts();
  window.addEventListener('atlas:ledger',()=>{
    queueMicrotask(()=>{
      if(!openingRequest && !engine.opening && engine.peekReward()) showRewards();
    });
  });
  window.addEventListener('atlas:trade',event=>{
    if(['buy','deliver','collectOffer','swap'].includes(event.detail?.action) && engine.peekReward()){
      window.OddCelebration.showRewards(api,{overMarket:true,after:()=>render()});
    }
    render();
  });
  window.addEventListener('atlas:restored',()=>{hidePack();if(guideDialog.open)guideDialog.close();render();});
  $('#settings').onclick=()=>openGuide();
  window.addEventListener('pagehide',hidePack);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hidePack();});
  window.addEventListener('hashchange',()=>{
    hidePack();
    if(guideDialog.open)guideDialog.close();
    render();
  });
  window.addEventListener('storage',e=>{
    if(e.key===window.OddAccount.storageKey||e.key===null){
      if(packDialog.open && waitingWrapper && !engine.stock().stock[waitingWrapper.packType]) {
        const id=nextPackId();
        if(id) startPack(id); else hidePack();
      }
      if(!document.querySelector('dialog[open]'))render();
    }
  });
  render();
  // Only interrupt a normal visit to the pack room. Deep links, saved
  // reveals, reward dialogs and account recovery take precedence.
  if((!location.hash||location.hash==='#packs') && (state.packsOpened>0 || Object.keys(state.collection).length>0)
      && !state.pending && !engine.opening && !engine.peekReward() && !document.querySelector('dialog[open]')
      && !['conflict','switched','error','offline'].includes(window.OddAccount.phase)){
    try{if(localStorage.getItem(seenKey)!==releases[0].id)openRelease();}catch{}
  }
  if('serviceWorker' in navigator && location.protocol==='https:') {
    navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{});
  }
})();



