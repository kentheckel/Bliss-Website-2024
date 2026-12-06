(function () {
  'use strict';
  const engine = window.OddEngine;
  const state = engine.state;
  const binder = window.OddBinder;
  const story = window.OddStory;
  const cards = window.ODD_CARDS;
  const sets = window.ODD_SETS;
  const room = window.OddPackRoom;
  let selectedPack = state.pending?.packType || state.pocket.batch?.id || 'transit';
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
    binder:'<path d="M3 5.5c3.7-1.1 6.5-.7 9 1.2 2.5-1.9 5.3-2.3 9-1.2v14c-3.6-1-6.5-.5-9 1-2.5-1.5-5.4-2-9-1z"/><path d="M12 7v13"/>',
    story:'<rect x="2.5" y="4.3" width="19" height="15.3" rx="2"/><path d="m3.5 6 8.5 6.3L20.5 6"/>',
    sound:'<path d="m4 9 4 0 5-4v14l-5-4H4z"/><path d="M16 8.6a5.4 5.4 0 0 1 0 6.8m2.6-9.5a9 9 0 0 1 0 12.2"/>',
    mute:'<path d="m3 9 4 0 5-4v14l-5-4H3z"/><path d="m16 9 5 6m0-6-5 6"/>',
    settings:'<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>',
    cards:'<rect x="8" y="6" width="11" height="15" rx="2"/><path d="m5 17-2-13c0-.8.6-1.5 1.5-1.5l9-1"/>',
    spark:'<path d="m12 2 1.8 7.8L21 12l-7.2 2.1L12 22l-2.1-7.9L3 12l6.9-2.2Z"/>',
    close:'<path d="m6 6 12 12M18 6 6 18"/>',
    bookOpen:'<path d="M4 4h11a3 3 0 0 1 3 3v14H6.5A2.5 2.5 0 0 1 4 18.5zm0 14c.7-.9 1.5-1.2 2.6-1.2H18M8 8h6m-6 3h4"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.35"/>',
    check:'<path d="m4 12 5 5L20 6"/>'
  };
  const icon = (name, size=19) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${marks[name] || ''}</svg>`;
  const pages = [['packs','pack','Pack room'],['binder','binder','Binder'],['story','story','Story']];
  const menu = () => pages.map(([page,mark,label])=>`<a class="nav-link" href="#${page}" data-page="${page}">${icon(mark)}<span>${label}</span></a>`).join('');
  $('#desktop-nav').innerHTML = menu();
  $('#mobile-nav').innerHTML = menu();
  $('#settings').innerHTML = icon('settings',22);
  const edition = finish => finish === 'Illustrator' ? 'Illustrator Edition' : finish === 'Archive' ? 'Archive Edition' : finish;
  function art(pull) {
    if (pull.finish === 'Illustrator') return `./assets/illustrator/${pull.id}.webp`;
    if (pull.finish === 'Full Art') return `./assets/fullart/${pull.id}.webp`;
    return byId.get(pull.id).image;
  }
  let active = '';
  let quietTimer;
  let cleanupOpening = null;
  let summary = null;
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
    rip:{duration:.24,frequency:4600,level:.14},
    flip:{duration:.083,frequency:2400,level:.10},
    draw:{duration:.20,frequency:1450,level:.09},
    slide:{duration:.11,frequency:1900,level:.07},
    paper:{duration:.075,frequency:3400,level:.065}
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
    gain.gain.exponentialRampToValueAtTime(level,t+.009);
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
  function chime(type='page') {
    if (!state.sound) return;
    try {
      const Audio=window.AudioContext || window.webkitAudioContext;
      if(!Audio) return;
      audio ||= new Audio();
      if(audio.state==='suspended') audio.resume().catch(()=>{});
      if(Object.hasOwn(paperSounds,type)) {paperSound(type);return;}
      const notes=type==='foil'?[523.25,659.25,987.77]:type==='file'?[440,554.37]:[392];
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
    earnReward:engine.earnReward, showRewards,
    inspect:(id,finish)=>binder.inspect(id,api,finish), signal:chime, openPacks:()=>navigate('packs')
  };
  function showRewards() {
    return window.OddCelebration.showRewards(api,{after:()=>{if(!packDialog.open) render();}});
  }
  function selectPack(id, restoreFocus=false) {
    selectedPack = room.get(id).id;
    home();
    if(restoreFocus) main.querySelector('[data-select-pack="'+selectedPack+'"]')?.focus({preventScroll:true});
  }
  function navigate(name) {
    if(location.hash===`#${name}`) render();
    else location.hash=name;
  }
  function home() {
    const count=window.OACampaignCollection.subjectCount(cards,engine.owned);
    const subjectTotal=window.OACampaignCollection.subjectCount(cards);
    const setArts=['aurora','ammonite','astrolabe','cube','greatwave','theremin'];
    const current = room.get(selectedPack);
    const progress=sets.filter(set=>setArts.some(id=>byId.get(id)?.set===set.id)).map((set,i)=>{
      const subjects=cards.filter(c=>c.set===set.id);
      const owned=subjects.filter(c=>engine.owned(c.id)).length;
      return `<button type="button" class="set-tile" data-set="${set.id}" aria-label="${set.title}, ${owned} of ${subjects.length} collected. View set."><img src="./${(byId.get(setArts[i]) || subjects[0]).image}" width="115" height="38" alt=""><strong>${set.title}</strong><span>${owned} / ${subjects.length}</span></button>`;
    }).join('');
    main.innerHTML=`
      <div class="pagehead"><div><h1>Pack room</h1><p>Tear a wrapper. Turn the stack. See what made it through the post.</p></div>
      <div class="collection-count" aria-label="${count} of ${subjectTotal} articles collected">${icon('cards',17)} <b>${count} / ${subjectTotal}</b><span>collected</span></div></div>
      ${engine.storageAvailable?'':'<p class="save-warning">This browser can only save for this session. Copy your save code in the field guide before closing.</p>'}
      <div class="desk-layout">
        ${room.shelf(current,icon)}
        <div class="rail">
          <section class="side-panel story-tile transit-story"><div class="letter-scene" aria-hidden="true"><img src="./assets/cards/letterlocking.webp" alt=""></div>
            <div class="story-inner"><div class="kicker-line"><span class="overline">Story expansion</span><span class="series-num">CHAPTER III</span></div>
            <h2>Return to Sender</h2><p>A paper bird is loose in the margins.</p><a class="text-link" href="#story/transit">${icon('story',16)} ${state.story.transit?'Return to the letter':'Open the letter'}</a></div>
          </section>
          <section class="side-panel fieldwork-card"><div><span class="overline">Fieldwork</span><h2>Today’s challenges</h2><p>${engine.fieldwork().claimed.length} of 2 rewards collected</p></div><button type="button" class="btn btn-line" data-daily>View challenges</button></section>
          <section class="side-panel sets-panel"><div class="sets-head"><h2>Your sets</h2><a href="#binder">View binder</a></div><div class="set-tiles">${progress}</div></section>
        </div>
      </div>
      <div class="home-foot">${icon('info',15)} <span>One sealed pack regenerates every minute.</span><button type="button" id="odds">How pulls work</button><span aria-hidden="true">·</span><button type="button" id="backup">Save &amp; backup</button></div>`;
    main.querySelectorAll('[data-select-pack]').forEach(b=>b.onclick=()=>selectPack(b.dataset.selectPack,true));
    const shop=()=>room.openStore(guideDialog,topBar,home,current.id);
    main.querySelector('[data-shop]').onclick=shop;
    room.tick(main,current.id);
    main.querySelector('[data-daily]').onclick=()=>window.OddCounter.open('daily',home);
    main.querySelector('[data-pool]').onclick=()=>room.openPool(current,guideDialog,topBar);
    main.querySelector('[data-hunt]').onclick=()=>window.OddHunts.open(api,{selectPack:id=>selectPack(id,true),onChange:home});
    main.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{
      if(!state.pending && !state.pocket.batch && !(engine.stock().stock[current.id]>0)) {shop();return;}
      startPack(state.pending?.packType || current.id);
    });
    main.querySelector('[data-multi]')?.addEventListener('click',()=>startPack(current.id,3));
    main.querySelectorAll('[data-set]').forEach(b=>b.onclick=()=>{binder.selectSet(b.dataset.set);navigate('binder');});
    $('#odds').onclick=()=>openGuide('odds');
    $('#backup').onclick=()=>openGuide('save');
  }
  function render() {
    const route=location.hash.slice(1).split('/')[0];
    const page=pages.some(p=>p[0]===route)?route:'packs';
    document.querySelectorAll('[data-page]').forEach(a=>{
      if(a.dataset.page===page) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    });
    if(page==='packs') home();
    else if(location.hash==='#binder/campaign') { main.onclick=null; window.OACampaignCollection.render(main,api); }
    else if(/^#story\/campaign(?:\/|$)/.test(location.hash)) window.OACampaign.render(main);
    else if(page==='binder') binder.render(main,api);
    else if(location.hash==='#story/chapters') {
      main.onclick=null;
      main.innerHTML='<div class="pagehead"><h1>Story chapters</h1></div><a class="cw-campaign-link" href="#story/campaign">Night Inventory · Story campaign</a><section class="chapter-library"></section>';
      for (const [n,title] of ['The last showing','The night post','Return to Sender'].entries()) {
        const b=document.createElement('button');b.type='button';b.className='btn btn-line';
        b.textContent=['I','II','III'][n]+' · '+title;b.onclick=()=>{state.story.selectedChapter=n+1;engine.save();location.hash='story';};
        main.querySelector('.chapter-library').append(b);
      }
    } else {
      if(location.hash==='#story/transit' && state.story.selectedChapter!==3) {state.story.selectedChapter=3;engine.save();}
      story.render(main,api);
    }
    syncSound();
    document.title=`${pages.find(p=>p[0]===page)[2]} · Odd Atlas`;
    if(active && active!==page) {window.scrollTo({top:0,behavior:'instant'});main.focus({preventScroll:true});}
    active=page;
    if(engine.peekReward()) queueMicrotask(showRewards);
  }
  const topBar=label=>`<div class="dialog-top"><span class="overline">${label}</span><button type="button" class="close-icon" data-close aria-label="Close">${icon('close')}</button></div>`;
  function startPack(id=selectedPack,quantity=1) {
    if (!packDialog.open) focusAfterPack=document.activeElement;
    const pack=engine.deal(id,quantity);
    if(!pack) {toast('This wrapper is still regenerating.');return;}
    selectedPack=pack.packType;
    summary=null;
    if(!packDialog.open)packDialog.showModal();
    drawPack();
    chime('paper');
  }
  function releaseOpening() {
    cleanupOpening?.();
    cleanupOpening=null;
  }
  function hidePack() {
    releaseOpening();
    if(packDialog.open) packDialog.close();
  }
  packDialog.addEventListener('close',()=>{
    releaseOpening();summary=null;
    if(active==='packs') home();
    const focusTarget=focusAfterPack?.isConnected?focusAfterPack:main.querySelector('.hero-details [data-open]');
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
    return `<div class="dialog-top"><span class="overline">${room.get(state.pending?.packType).title}</span><div class="pack-dialog-tools">
      <button type="button" class="icon-btn" data-sound aria-label="Turn sound on"></button>
      <button type="button" class="close-icon" data-close aria-label="Close pack opening">${icon('close')}</button></div></div>`;
  }
  function revealSummary(pack) {
    releaseOpening();
    if (active==='packs') home();
    const novel=pack.cards.filter(c=>c.isNew).length;
    const newSets=new Set(pack.cards.filter(c=>c.isNew).map(c=>byId.get(c.id).set));
    const completed=sets.filter(set=>newSets.has(set.id) && cards.filter(c=>c.set===set.id).every(c=>engine.owned(c.id)));
    const completion=completed.length ? `<p class="completed-sets">${icon('check',14)} ${completed.map(set=>set.title).join(' · ')} complete</p>` : '';
    packBody.innerHTML=topBar(room.get(pack.packType).title)+`<div class="reveal-wrap"><h2 id="reveal-title" class="reveal-title">Filed in your binder</h2>
      <p class="reveal-tip">${novel?`${novel} new article${novel===1?'':'s'} added.`:`${pack.cards.length} more cards for your collection.`}</p>${completion}
      <div class="summary-list">${pack.cards.map(c=>`<button type="button" class="summary-row" data-inspect="${c.id}" data-finish="${c.finish}"><img src="${art(c)}" alt=""><span><strong>${byId.get(c.id).title}</strong><small>${byId.get(c.id).rarity} · ${edition(c.finish)}</small></span><span class="sum-new">${c.isNew?'NEW':c.isNewFinish?'NEW FINISH':''}</span></button>`).join('')}</div>
      <div class="reveal-actions"><button class="btn btn-line" data-viewbinder>View binder</button><button class="btn btn-light" data-another>${state.pocket.batch?'Open next pack · '+state.pocket.batch.left+' left':'Pack shelf'}</button></div></div>`;
    bindPackClose();
    packBody.querySelector('[data-viewbinder]').onclick=()=>{binder.selectSet(byId.get(pack.cards[0].id).set);hidePack();navigate('binder');};
    packBody.querySelector('[data-another]').onclick=()=>{if(state.pocket.batch){startPack(state.pocket.batch.id);return;}hidePack();navigate('packs');};
    packBody.querySelectorAll('[data-inspect]').forEach(b=>b.onclick=()=>api.inspect(b.dataset.inspect,b.dataset.finish));
    packDialog.scrollTop=0;
    packBody.querySelector('#reveal-title').setAttribute('tabindex','-1');
    packBody.querySelector('#reveal-title').focus({preventScroll:true});
    if(engine.peekReward()) queueMicrotask(showRewards);
  }
  function drawPack(animateEntry=false) {
    releaseOpening();
    if(summary) {revealSummary(summary);return;}
    const pack=state.pending;
    if(!pack) {hidePack();return;}
    const title=pack.torn?'Open pack':'Break the seal';
    packBody.innerHTML=packTopBar()+`<section class="opening-wrap"><h2 id="reveal-title" class="${pack.torn?'sr-only':'reveal-title'}">${title}</h2><div data-opening></div></section>`;
    const surface=packBody.querySelector('[data-opening]');
    bindPackClose();
    packDialog.scrollTop=0;
    if(!pack.torn) {
      cleanupOpening=window.OddTear.mount(surface,{
        seed:pack.ticket, sound:chime, art:room.get(pack.packType).art, title:room.get(pack.packType).title,
        onTear(edge,direction) {
          if (!packDialog.open) return;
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
    cleanupOpening=window.OddStack.mount(surface,{
      pack, animateEntry, sound:chime, cardFace:binder.cardFace, art:room.get(pack.packType).art,
      onReveal:(pull,current,anchor)=>window.OddCelebration.newPull({pull,pack:current,api,anchor}),
      onExtract:()=>advance(engine.extract),
      onFlip:()=>advance(engine.flip),
      onNext:()=>advance(engine.next),
      onRead:(id,finish)=>binder.inspect(id,api,finish,{pending:true,ticket:pack.ticket}),
      onFile() {
        summary=engine.file(pack.ticket);
        if(!summary) {drawPack();return;}
        chime('file');
        revealSummary(summary);
      }
    });
  }
  function oddsRows() {
    return ['Mythic','Rare','Uncommon','Common'].map(tier=>{
      const ranks=cards.filter(c=>!c.source&&!c.packOnly&&c.rarity===tier).map(c=>c.readershipRank);
      const weights={Mythic:1,Rare:2,Uncommon:6,Common:12};
      return `<tr><td>${Math.min(...ranks)}–${Math.max(...ranks)}</td><td>${tier}</td><td>${weights[tier]}</td></tr>`;
    }).join('');
  }
  function openGuide(tab='') {
    const body=$('#guide-content');
    const readership=window.ODD_READERSHIP;
    body.innerHTML=topBar('Odd Atlas')+`<div class="guide-inner"><h2 id="guide-title">Field guide</h2>
    <details ${tab==='odds'?'open':''}><summary>How pulls work</summary>
      <p>We ranked the original 36 articles by English Wikipedia pageviews. The ${cards.filter(c=>!c.source&&!c.packOnly&&c.rarity==='Mythic').length} most read are Mythic. Each eligible Common article has twelve times the draw weight of an eligible Mythic.</p>
      <table class="odds-table"><thead><tr><th>Readership rank</th><th>Rarity</th><th>Draw weight</th></tr></thead><tbody>${oddsRows()}</tbody></table>
      <p>Each pack holds seven different articles. Broad packs favor a missing article, then a missing holographic when the pool is complete. A focused pack gives four slots to a single set. Check its pool to see where the other three come from.</p>
      <p>Readership snapshot · ${readership.period}. Each card links to its article and Wikipedia’s page information.</p></details>
    <details><summary>Finishes and editions</summary>
      <p>Your first pack includes a special finish. Four articles have animated Illustrator Editions, with a 1 in 12 chance when one of those articles is drawn. Six others have edge-to-edge Full Art prints, with a 1 in 16 chance. Ordinary pulls that miss those treatments roll a 1 in 8 chance of a holographic finish.</p>
      <p>Story puzzles award exclusive stamped cards. Completing any original set of six reveals another article. File all 36 original articles to finish the Midnight Index. Every article counts once, whichever finish you discover first.</p></details>
    <details ${tab==='save'?'open':''}><summary>Save or transfer your collection</summary><div data-account-panel></div>
      <p><strong>${engine.storageAvailable?'Automatic saving is on.':'Saving is limited to this session.'}</strong> Your binder holds ${window.OACampaignCollection.subjectCount(cards,engine.owned)} of ${window.OACampaignCollection.subjectCount(cards)} articles. ${state.packsOpened} ${state.packsOpened===1?'pack':'packs'} filed.</p>
      <p>Your account keeps your binder, decks, pocket, and story together, including the exact card in an unfinished pack. Open this address with the same account on another device.</p>
      <p>You can also keep a private backup code or restore an earlier collection.</p>
      <label for="save-code">Save code</label><textarea id="save-code" class="save-area" spellcheck="false" autocorrect="off" autocapitalize="off" placeholder="Create a code or paste a saved one"></textarea>
      <div class="small-btns"><button class="btn btn-line" id="export-code">Copy current save</button><button class="btn btn-line" id="restore-code">Restore a save</button></div>
      <p class="save-msg" role="status" id="save-msg"></p></details>
    <details><summary>About Odd Atlas</summary><p>An independent collecting game based on real Wikipedia articles. Card texts are original summaries. The artwork includes original AI illustrations and animated alternate prints. Wikipedia and the Wikimedia Foundation are unaffiliated with the game.</p><p>Open an owned card in your binder to read the original article.</p></details>
    <div class="guide-foot"><p>Odd Atlas · The collector’s field guide</p></div></div>`;
    body.querySelector('[data-close]').onclick=()=>guideDialog.close();
    const code=$('#save-code'), message=$('#save-msg'),restore=$('#restore-code');
    accountPanel();
    let confirmCode='';
    $('#export-code').onclick=async()=>{
      code.value=engine.exportSave();
      try{await navigator.clipboard.writeText(code.value);message.textContent='Save code copied. Keep it somewhere private.';}
      catch{code.focus();code.select();message.textContent='Your code is selected. Use Copy to keep it.';}
      confirmCode='';restore.textContent='Restore a save';
    };
    code.oninput=()=>{confirmCode='';restore.textContent='Restore a save';message.textContent='';};
    restore.onclick=()=>{
      const value=code.value.trim();
      if(!value){message.textContent='Paste your saved code first.';code.focus();return;}
      if(confirmCode!==value){confirmCode=value;restore.textContent='Replace current save';message.textContent='Restoring replaces progress on this device. Tap again to confirm.';return;}
      if(!engine.importSave(value)){message.textContent='That code could not be read. Copy the full code and try again.';confirmCode='';restore.textContent='Restore a save';return;}
      guideDialog.close(); render(); toast('Collection restored');
    };
    if(!guideDialog.open)guideDialog.showModal();
    body.querySelector('[data-close]').focus({preventScroll:true});
  }
  guideDialog.addEventListener('click',e=>{if(e.target===guideDialog)guideDialog.close();});
  guideDialog.addEventListener('close',()=>{if(engine.peekReward()) queueMicrotask(showRewards);});
  function accountPanel() {
    const a=window.OddAccount, target=document.querySelector('[data-account-panel]');
    const pill=$('#account'); pill.dataset.cloudPhase=a.phase; pill.querySelector('span').textContent=['conflict','switched','error'].includes(a.phase)?'Check save':a.phase==='guest'?'Sign in':a.phase==='ready'?'Account connected':a.phase==='saved'?'Saved to account':a.phase==='offline'?'On device':'Saving…';
    if(!target) return;
    const line=document.createElement('p');line.textContent=a.message;target.replaceChildren(line);
    const button=(label,act)=>{const b=document.createElement('button');b.type='button';b.className='btn btn-line';b.textContent=label;b.onclick=act;target.append(b);};
    if(a.phase==='conflict'){
      const other=JSON.parse(a.conflict.snapshot);
      button('Use account · '+other.packsOpened+' packs filed',()=>a.choice(true));
      button('Use this device · '+state.packsOpened+' packs filed',()=>a.choice(false));
    } else if(a.phase==='guest'){
      const link=document.createElement('a');link.className='btn btn-light';link.href='/api/odd-atlas?op=connect';link.target='_top';link.textContent='Sign in with ChatGPT';target.append(link);
    } else if(a.phase==='offline') button('Try sync again',()=>a.retry());
    else if(a.phase==='switched') button('Reload account',()=>location.reload());
    else if(a.signedIn && ['ready','saved'].includes(a.phase)){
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
  $('#account').onclick=()=>openGuide('save');
  accountPanel();
  setInterval(()=>{if(active==='packs')room.tick(main,selectedPack);},1000);
  window.addEventListener('atlas:restored',()=>{if(packDialog.open)hidePack();if(guideDialog.open)guideDialog.close();render();});
  $('#settings').onclick=()=>openGuide();
  window.addEventListener('hashchange',()=>{
    if(packDialog.open)hidePack();
    if(guideDialog.open)guideDialog.close();
    render();
  });
  window.addEventListener('storage',e=>{
    if(e.key===window.OddAccount.storageKey||e.key===null){
      if(packDialog.open && !summary)drawPack();
      if(!document.querySelector('dialog[open]'))render();
    }
  });
  render();
  if('serviceWorker' in navigator && location.protocol==='https:') {
    navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{});
  }
})();
