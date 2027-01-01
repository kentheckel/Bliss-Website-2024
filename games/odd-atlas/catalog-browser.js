(() => {
  'use strict';
  const world=window.OddWorldAtlas;
  const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
  function finderCover(card,name,shelf){
    if(!card||!document.querySelector('.collector-market-room[open]'))return window.WikiDeckGallery.cover(card,name,shelf);
    const stage=make('span',undefined,'mx-finder-print');
    const face=window.OddBinder.cardFace(card.id,'Standard',{interactive:false,compact:true});
    stage.append(face);return stage;
  }
  function labeled(text,input){const label=make('label',text);input.setAttribute('aria-label',text);label.append(input);return label;}
  function action(text,click){const el=make('button',text,'btn btn-line');el.type='button';el.onclick=click;return el;}
  // Use the same checklist and pocket keys as filing. Several binders can
  // share a title and a single subject can qualify for different finishes.
  function binderLinks(card,api,edition){
    const links=make('div',undefined,'atlas-binder-links');
    for(const {deck,card:pocket} of window.WikiFiling.targets(card.id)){
      if(deck.campaign || (edition && !pocket.editionKeys?.includes(edition.key)))continue;
      const key=window.WikiDeckGallery.keyOf(deck);
      const link=make('a',deck.title,'btn btn-line');
      const path=api.state.pinnedSets.includes(key)?'#binder/':'#binder/discover/';
      link.href=path+encodeURIComponent(key);
      if(pocket.editionLabel&&!edition)link.append(make('small',pocket.editionLabel));
      link.onclick=event=>{
        if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
        // Also dismiss Challenges, the marketplace or a nested profile.
        event.preventDefault();
        window.OddBinder.openBook(link.hash);
      };
      links.append(link);
    }
    return links;
  }
  function inspectAction(card,api,print){
    if(print)return action('Inspect filed copy',()=>window.OddBinder.inspect(print.subject,api,print.finish,{serial:print.serial,condition:print.grade}));
    if(card.editionKeys){
      const samples=card.editionKeys.map(key=>({subject:card.id,finish:'Full Art',preview:true,previewEdition:window.WikiSpecialPrints.byKey(key)}));
      return action('Preview '+card.editionLabel+' in 3D',()=>window.WikiInspectCard.open(samples,samples[0],'Edition preview'));
    }
    if(!card.bounty&&!card.request&&api.owned(card.id))return action('Inspect your copy',()=>window.OddBinder.inspect(card.id,api));
    const sample={subject:card.id,finish:card.finish||'Standard',preview:true};
    if(card.request){
      sample.grade=card.request.grade;
      if(card.request.stamp)sample.serial='0'.repeat(20)+'z'+card.request.stamp;
    }
    return action('Preview in 3D',()=>window.WikiInspectCard.open([sample],sample,'Card finder'));
  }
  function pick(options,selected){const el=make('select');for(const value of options)el.append(new Option(value,value));el.value=selected;return el;}
  // The collector index also offers the original wrappers. Build from the production draw pools.
  let sourceIndex;
  function catalogRoutes(){
    if(sourceIndex)return sourceIndex;
    const routes=new Map(), pools=new Map();
    for(const pack of window.OddMerch.editions){
      const cards=window.OddEngine.poolFor(pack.id);pools.set(pack.id,cards);
      for(const card of cards){
        if(!routes.has(card.id))routes.set(card.id,[]);
        routes.get(card.id).push(pack);
      }
    }
    sourceIndex={routes,pools};
    return sourceIndex;
  }
  const originals={magiclantern:1,deadletter:2,tideclock:2,pneumatictube:2,palimpsest:3};
  const protectedReward=card=>card.source==='story'||card.source==='mastery';
  const foundryPrint=card=>card.editionKeys?.length===1&&card.editionKeys[0]==='guitarcut';
  const earnedOnly=card=>protectedReward(card)||!!card.campaignCompanion||foundryPrint(card);
  function earnedHow(card){
    if(foundryPrint(card))return 'Solve The Lost Guitar in the Archives. You can claim the silhouette once per collection.';
    if(card.campaignFinish)return (card.campaignTrigger==='discovery'?'Find the discovery in':'Complete')+' story chapter '+card.campaignChapter+'.';
    if(card.campaignCompanion)return 'Finish chapter '+(12*card.campaignAct)+' to earn the Act '+card.campaignAct+' pack.';
    if(card.source==='mastery'){
      if(card.completesSet==='midnight-index')return 'Collect all 36 original Midnight Edition subjects. Any finish counts.';
      const set=window.ODD_SETS.find(item=>item.id===card.completesSet);
      return set?'Complete the checklist for '+set.title+'.':'Complete its original binder set.';
    }
    const chapter=originals[card.id];
    if(card.source==='story')return chapter?'Earn this card in the original story “'+(window.OddStory?.originals[chapter-1]||'Chapter '+chapter)+'”.':'Earn this card in the story.';
    return 'No acquisition route is listed.';
  }

  function earnRoute(card,api){
    const section=make('section',undefined,'finder-packs');
    const note=make('p');
    section.append(make('h3','How to earn'),note);
    function go(label,destination){
      const link=action(label,()=>{
        // The finder can sit on the index, a notebook or the Full Art gallery.
        for(const d of [...document.querySelectorAll('dialog[open]')].reverse())d.close('navigate');
        if(typeof destination==='function')destination();
        else location.hash=destination;
      });
      link.classList.add('finder-earn');
      section.append(link);
    }
    if(protectedReward(card)&&api.owned(card.id)){
      section.firstChild.textContent='One-time reward';
      note.textContent='You own this print. It can fill one pocket at a time. Moving it keeps any rewards you’ve earned.';
      return section;
    }
    note.textContent=earnedHow(card);
    if(foundryPrint(card)){
      const serial=api.state.story.foundryGuitar;
      if(!serial)go('Open The Lost Guitar','#story/foundry');
      else{
        section.firstChild.textContent='One-time reward';
        if(api.state.collection[card.id]?.serials?.['Full Art']?.includes(serial)){
          note.textContent='You already claimed this silhouette.';
          section.append(action('Inspect my Guitar Silhouette',()=>window.OddBinder.inspect(card.id,api,'Full Art',{serial})));
        }else note.textContent='You already claimed this silhouette. Check the marketplace above for another copy.';
      }
      return section;
    }
    if(card.campaignCompanion){
      const pack=window.OACampaignCollection.getPack(card.campaignAct);
      if(pack){
        note.textContent=pack.filed?'This Act pack has already been filed. Check the market for another copy.':
          'Your Act '+card.campaignAct+' pack is ready to open.';
        if(!pack.filed)go('View story packs','#binder/campaign');
        return section;
      }
    }
    if(card.campaignFinish||card.campaignCompanion){
      const chapter=card.campaignChapter||12*card.campaignAct;
      let next=1;
      while(next<chapter&&api.state.story['niCleared'+next])next++;
      const verb=next<chapter?'Continue at ':api.state.story['niCleared'+chapter]?'Revisit ':'Play ';
      go(verb+'chapter '+next,window.OACampaignCollection.chapterRoute(next));
    }else if(originals[card.id])go('Open original story','#story/original/'+originals[card.id]);
    else if(card.completesSet==='midnight-index')go('View Midnight Edition',()=>window.WikiOpenShop('midnight'));
    else if(card.completesSet)go('Open required binder','#binder/'+encodeURIComponent(card.completesSet));
    return section;
  }

  function revisedCards(key, original, byId) {
    const change=window.WikiDeckChecklists[key];
    if(!change)return original;
    const [keep, extra]=change;
    const retained=keep ? keep.map(id=>byId.get(id)) : original;
    return retained.concat(extra.map(id=>byId.get(id)));
  }
  let deckList;
  function collectingDecks() {
    if(deckList)return deckList;
    const binderSets=new Map(window.ODD_SETS.map(s=>[s.id,{id:s.id,title:s.title,shelf:s.shelf || (s.second?'Second printings':'Binder sets'),folio:!!s.folio,cards:s.checklist?.slice()||[],binder:true,second:!!s.second}]));
    for(const c of window.ODD_CARDS)binderSets.get(c.set)?.cards.push(c);
    deckList=[...binderSets.values()].filter(d=>d.cards.length).concat(world.decks);
    const byId=new Map(window.ODD_CARDS.map(card=>[card.id,card]));
    world.decksById.clear();
    for(const deck of deckList){
      deck.rewardKey??=deck.binder?'set:'+deck.id:'atlas:'+deck.shelf+'/'+deck.title;
      deck.originalSize=deck.cards.length;
      deck.cards=revisedCards(deck.rewardKey,deck.cards,byId);
      if(!deck.binder)for(const card of deck.cards){
        if(!world.decksById.has(card.id))world.decksById.set(card.id,[]);
        world.decksById.get(card.id).push(deck.title);
      }
    }
    for (const deck of window.WikiSpecialPrints.binders()) {
      deckList.push(deck);
      for (const card of deck.cards) {
        if (!world.decksById.has(card.id)) world.decksById.set(card.id, []);
        world.decksById.get(card.id).push(deck.title);
      }
    }
    return deckList;
  }
  function routeOptions(cards,api) {
    const {routes}=catalogRoutes(), totals=new Map();
    const bag=api.state.pocket, ownedTotal=window.OACampaignCollection.subjectCount(window.ODD_CARDS,api.owned);
    for(const card of cards)for(const pack of routes.get(card.id)||[]){
      let row=totals.get(pack.id);
      if(!row){
        const need=window.OddPocket.unlockAt[pack.id]||0;
        row={pack,count:0,score:0,guaranteed:false,need,ready:bag.unlocked.includes(pack.id)||ownedTotal>=need};
        totals.set(pack.id,row);
      }
      const chance=window.OddEngine.editionChance(pack.id,card);
      if(chance>0)row.count++;
      row.score+=chance;
      if(chance===1)row.guaranteed=true;
    }
    return [...totals.values()].sort((a,b)=>Number(b.ready)-Number(a.ready)||Number(b.guaranteed)-Number(a.guaranteed)||b.score-a.score||a.pack.title.localeCompare(b.pack.title));
  }
  function chanceLabel(chance){
    if(chance>=1-1e-12)return 'Guaranteed';
    if(chance>=.9995)return '>99.9%';
    const percent=(chance*100).toLocaleString(undefined,{maximumSignificantDigits:3});
    const oneIn=(1/chance).toLocaleString(undefined,{maximumFractionDigits:chance>.1?1:0});
    return chance>.95?percent+'%':percent+'% · 1 in '+oneIn;
  }
  // Shared by the article hunt, card finder and binder recommendations.
  function retailOptions(cards,api,options=routeOptions(Array.isArray(cards)?cards:[cards],api)){
    const exchange=window.OddExchange;
    const packs=options.filter(row=>row.score>0);
    const unlocked=api.state.pocket.unlocked;
    const available=new Set(window.OddMerch.editions.map(p=>p.id));
    function requirement({pack,ready,need}){
      if(!available.has(pack.id))return 'Out of shop today';
      if(!ready)return 'Unlock at '+need+' subjects';
      if(!pack.atlas&&!unlocked.includes(pack.id))return 'Mount first to buy';
      return '';
    }
    // Compare like-for-like retail options. Do not recommend a locked pack
    // over a purchasable one, or a pricier pack with identical odds.
    const retail=packs.map(row=>({...row,available:available.has(row.pack.id),price:exchange.buyPrice(row.pack),lock:requirement(row)}));
    retail.sort((a,b)=>Number(!!a.lock)-Number(!!b.lock)||Number(b.ready)-Number(a.ready)||
      b.score-a.score||a.price-b.price||a.pack.title.localeCompare(b.pack.title));
    return retail;
  }
  function packChoices(card,api,options,choosePack,hunt,previewPack){
    const engine=window.OddEngine, exchange=window.OddExchange;
    const section=make('section',undefined,'finder-packs');
    const retail=retailOptions(card,api,options);
    const stock=engine.stock().stock;
    // Previously issued and Collector's Edition wrappers keep their own IDs.
    const held=Object.keys(stock).filter(id=>stock[id]>0 && engine.editionChance(id,card)>0);
    if(!retail.length&&!held.length)return earnRoute(card,api);
    const title=make('h3','Booster packs');
    title.append(make('small',card.editionKeys?'Estimated odds per pack':'Odds per pack · any finish'));
    section.append(title);
    const guide=window.OddStore?.refillGuide?.([card],retail);
    if(guide)section.append(guide);
    function preview(pack){
      const id=pack.id;
      const b=action(undefined,()=>{
        if(previewPack)return previewPack(id);
        b.closest('dialog')?.close();
        window.OddSelectPack(id,{preview:true});
      });
      b.className='finder-sealed';
      b.dataset.shelfPack=id;
      const label=make('span','On your shelf · '+stock[id]+' sealed');
      if(pack.collectorBase&&!card.editionKeys)label.textContent='Collector’s Edition · '+stock[id]+' sealed';
      b.append(label,make('b','Preview →'));
      b.setAttribute('aria-label','Preview '+pack.title+' · '+stock[id]+' sealed');
      return b;
    }
    function wrapper(pack,chance,shop){
      const box=make('div',undefined,'finder-wrapper');
      const line=shop?action(undefined,()=>choosePack(pack.id)):make('div');
      line.className='finder-booster';
      const image=make('img');image.src='./'+pack.art;image.alt='';image.loading='lazy';
      const words=make('span');
      words.append(make('strong',pack.title),make('small',chanceLabel(chance)+(card.editionLabel?' · '+card.editionLabel:'')));
      line.append(image,words);
      if(shop){
        line.dataset.routePack=pack.id;
        if(shop.lock)words.append(make('small',shop.lock,'finder-lock'));
        line.append(make('b',shop.available?exchange.cash(shop.price):'Details'));
      }
      box.append(line);
      section.append(box);
      return box;
    }
    const wrappers=new Map();
    for(const row of retail)wrappers.set(row.pack.id,wrapper(row.pack,row.score,row));
    for(const id of held){
      const pack=engine.gear.pack(id);
      // Collector boosters replace a random slot with foil, changing Full Art odds.
      const rowId=card.editionKeys?id:(pack.collectorBase||id);
      const box=wrappers.get(rowId)||wrapper(pack,engine.editionChance(id,card));
      wrappers.set(rowId,box);
      box.append(preview(pack));
    }
    if(hunt)WikiFinalHunt.recommendations(section,card,retail,wrappers,wrapper);
    return section;
  }
  function routeList(cards,api,choosePack,origin,owned,hunt,previewPack){
    const options=routeOptions(cards,api);
    if(cards.length===1){
      const routes=make('div',undefined,'finder-routes'), single=make('section',undefined,'finder-single');
      const {bounty,request}=cards[0];
      single.append(make('h3',bounty?bounty.dealer:request?.label||'Single card'));
      if(bounty){
        single.append(make('p','Required print · '+bounty.rule,'edition-need'));
        const source=bounty.originalOnly?'Pull this print yourself. Bought or traded copies cannot qualify.':
          'Check matching listings or pull a copy from a pack.';
        single.append(make('p',source+(bounty.maxGrade<1000000?' Pack odds exclude the float requirement.':'')));
      }else if(request){
        single.append(make('p','Required print · '+request.rule,'edition-need'));
        if(!cards[0].editionKeys&&!protectedReward(cards[0]))
          single.append(make('p','Market results match this print. Pack odds include all finishes.'));
      }else if(cards[0].editionKeys)single.append(make('p','Required print · Full Art · '+cards[0].editionLabel,'edition-need'));
      if(owned)single.append(owned);
      if(protectedReward(cards[0]))single.firstChild.remove();
      else if(!bounty?.originalOnly)window.WikiMarket.cardLink(single,cards[0],origin);
      if(single.childElementCount||hunt)routes.append(single);
      routes.append(packChoices(cards[0],api,options,choosePack,hunt,previewPack));
      return routes;
    }
    const box=make('div',undefined,'atlas-results hunt-options');
    const engine=window.OddEngine,stock=engine.stock().stock;
    // Include retired and collector wrappers the player already owns. Count
    // matching empty pockets, never advertise the sum of odds as a chance.
    const sealed=[];
    for(const [id,qty] of Object.entries(stock)){
      if(!qty)continue;
      const pack=engine.gear.pack(id);
      if(!pack)continue;
      let count=0,score=0;
      for(const card of cards){
        const chance=engine.editionChance(id,card);
        if(chance>0){count++;score+=chance;}
      }
      if(count)sealed.push({pack,count,score,qty});
    }
    function shelf(title,rows,held){
      if(!rows.length)return;
      const group=make('section',undefined,'desk-options');
      group.append(make('h4',title));
      const more=make('details');
      if(rows.length>3)more.append(make('summary','Show '+(rows.length-3)+' more'));
      rows.forEach(({pack,count,qty,lock,price},i)=>{
        const b=action(pack.title,()=>{
          if(!held)return choosePack(pack.id);
          b.closest('dialog')?.close();
          document.querySelector('.collector-market-room[open]')?.close();
          window.OddSelectPack(pack.id,{preview:true});
        });
        if(held)b.dataset.shelfPack=pack.id;
        else b.dataset.routePack=pack.id;
        const img=make('img');img.src='./'+pack.art;img.alt='';img.loading='lazy';b.prepend(img);
        const match=count+(count===1?' possible match':' possible matches');
        b.append(make('small',match+' · '+(held?qty+' sealed · Preview ›':lock||window.OddExchange.cash(price))));
        (i<3?group:more).append(b);
      });
      if(rows.length>3)group.append(more);
      box.append(group);
    }
    shelf('On your shelf',sealed.sort((a,b)=>b.score-a.score),true);
    const retail=retailOptions(cards,api,options);
    const guide=window.OddStore?.refillGuide?.(cards,retail);
    if(guide)box.append(guide);
    shelf('Booster shop',retail,false);
    return box;
  }
  function huntRoutes(card,api,close){
    return routeList([card],api,id=>close(()=>window.WikiOpenShop(id)),null,null,false,
      id=>close(()=>window.OddSelectPack(id,{preview:true})));
  }
  function refreshFinder(dialog,refresh){
    const lifetime=new AbortController();
    const update=()=>{if(dialog.open)refresh();};
    for(const event of ['atlas:trade','atlas:restored','atlas:filing'])window.addEventListener(event,update,{signal:lifetime.signal});
    dialog.addEventListener('close',()=>lifetime.abort(),{once:true});
  }
  function ownedChoice(filing,deck,card,print,onChange){
    const copies=filing.candidates(deck,card);
    if(!copies.length)return;
    const homes=copies.map(c=>filing.bySerial.get(c.serial)?.deck).filter(Boolean);
    const loose=copies.length-homes.length;
    const full=homes.filter(d=>filing.count(d)===d.cards.length);
    const button=action(undefined,()=>window.WikiFilingDialog.open({serial:print?.serial,deck,card,onChange}));
    button.className='finder-owned';
    const words=make('span');
    words.append(make('strong',copies.length===1?'Your copy':'Your copies · '+copies.length));
    const details=[];
    if(loose)details.push(loose+' loose');
    if(homes.length===1)details.push('Filed in '+homes[0].title);
    else if(homes.length)details.push(homes.length+' filed');
    if(full.length)details.push(homes.length===1?'Complete':full.length+' in complete binders');
    const atRisk=!print && full.length===copies.length;
    if(atRisk)details.push('Moving would leave a gap');
    words.append(make('small',details.join(' · '),atRisk?'finder-lock':''));
    button.append(words,make('b',print?'Manage':loose?'Choose':'Review'));
    return button;
  }
  const binderHash=deck=>deck.campaign?'#binder/campaign':'#binder/'+encodeURIComponent(WikiDeckGallery.keyOf(deck));
  // Capture the launch stack once. A trade refresh can redraw this dialog
  // underneath checkout. Never close the receipt or a new reward as a parent.
  function binderOrigin(dialog){
    const start=location.href;
    const parents=[...document.querySelectorAll('dialog.atlas-browser[open],dialog.counter-dlg[open]')];
    function closeFinder(){
      dialog.close();
      for(const host of parents)if(host.open)host.close();
    }
    return (deck,card,back)=>{
      if(!deck)return;
      function returnToBinder(){
        window.OddCelebration.afterRewards(()=>{
          if(location.href!==start)return;
          if(back)back();
          // A pack search can be three dialogs deep in the Full Art gallery.
          // Wait for any reward before leaving that stack, even on the same hash.
          else window.OddBinder.openBook(binderHash(deck));
        });
      }
      return {deck,card,closeFinder,returnToBinder};
    };
  }
  function binderButton(origin,text){
    const b=action(text+' ›',()=>{origin.closeFinder();origin.returnToBinder();});
    b.className='finder-binder';
    b.setAttribute('aria-label','Open binder · '+origin.deck.title);
    return b;
  }
  function showCardRoutes(card,api,choosePack=window.WikiOpenShop,deck,returnToBinder,source) {
    const dialog=make('dialog',undefined,'guide-dlg atlas-browser card-finder');
    dialog.setAttribute('aria-label','Find '+card.title);
    const head=make('header',undefined,'finder-head');
    const title=make('div'), status=make('span');
    title.append(make('small','Card finder'),make('h2',card.title),status);
    const close=action('×',()=>dialog.close());
    close.setAttribute('aria-label','Close card finder');
    close.className='finder-close';
    close.autofocus=true;
    // A notebook refreshes in place after filing. Trading may have closed it.
    const resume=returnToBinder || (source && deck ? ()=>{
      if(!source.open)location.hash=binderHash(deck);
    } : undefined);
    const origin=binderOrigin(dialog)(deck,card,resume);
    function afterFiling(){
      origin.closeFinder();
      origin.returnToBinder();
    }
    const body=make('div',undefined,'finder-body');
    function visitPack(id,preview=false){
      dialog.close();
      source?.close();
      if(preview)window.OddSelectPack(id,{preview:true});
      else choosePack(id);
    }
    function render(){
      const filing=deck ? window.WikiFiling.index(api.state) : null;
      const print=filing?.slot(deck,card);
      const art=inspectAction(card,api,print);
      art.className='finder-art';
      art.setAttribute('aria-label',art.textContent);
      art.setAttribute('aria-haspopup','dialog');
      const previewEdition=!print && card.editionKeys ? window.WikiSpecialPrints.byKey(card.editionKeys[0]) : undefined;
      const sampleSerial=card.request?.stamp?'0'.repeat(20)+'z'+card.request.stamp:undefined;
      const face=window.OddBinder.cardFace(print?.subject||card.id,print?.finish||(previewEdition?'Full Art':card.finish||'Standard'),
        {interactive:false,compact:true,serial:print?.serial||sampleSerial,condition:print?.grade??card.request?.grade,previewEdition});
      art.replaceChildren(face,make('span','3D'));
      head.replaceChildren(art,title,close);
      status.textContent=deck ? deck.title+' · '+filing.count(deck)+'/'+deck.cards.length+' filed' : api.owned(card.id)?'Collected':'Missing';
      if(card.bounty||card.request?.back){
        const back=action(card.request?.back||'‹ Back to bounty',()=>dialog.close());
        back.className='finder-binder';
        status.replaceChildren(back);
      }
      if(deck && !deck.night && !deck.campaign && (!location.hash || location.hash==='#packs')){
        status.replaceChildren(binderButton(origin,status.textContent));
      }
      const owned=filing && ownedChoice(filing,deck,card,print,origin && afterFiling);
      const hunt=!!window.WikiFinalHunt?.final(deck,card,filing);
      dialog.classList.toggle('fh-dialog',hunt);
      title.firstChild.textContent=hunt?'Final Card Hunt':'Card finder';
      body.replaceChildren(routeList([card],api,visitPack,origin,owned,hunt,id=>visitPack(id,true)));
      if(hunt)WikiFinalHunt.decorate(body,deck,card,filing,api);
    }
    refreshFinder(dialog,render);render();
    dialog.append(head,body);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    document.body.append(dialog);dialog.showModal();
    return dialog;
  }
  function routeLabel(card){
    return earnedOnly(card)?'How to earn':catalogRoutes().routes.get(card.id)?.length?'Copies & packs':'Find card';
  }
  function findDeckPacks(api,choosePack,initialDeck=''){
    const all=collectingDecks().slice().sort((a,b)=>a.title.localeCompare(b.title));
    let filing,missing;
    const dialog=make('dialog',undefined,'guide-dlg atlas-browser');dialog.setAttribute('aria-label','Find packs for a binder');
    const head=make('div',undefined,'dialog-top');head.append(make('span','Booster shop'),action('Close',()=>dialog.close()));
    const body=make('section',undefined,'guide-inner'),controls=make('div',undefined,'atlas-controls');
    const input=make('input');input.type='search';input.placeholder='Binder or card name';
    const decks=make('select'),cards=make('select'),wanted=labeled('Wanted card',cards),results=make('div');
    const change=action('‹  Choose another binder',()=>{input.value='';filter();input.focus();});controls.append(labeled('Search binders or cards',input),change,wanted);
    body.append(make('h2','Find packs for a binder'),controls,results);dialog.append(head,body);document.body.append(dialog);
    const originFor=binderOrigin(dialog);
    let visible=[],current,limit=12;
    function show(){
      results.replaceChildren();wanted.hidden=!current;change.hidden=!current;
      if(!current){
        const list=make('div',undefined,'atlas-results');results.append(make('p',visible.length?visible.length+' matching binders':'No matching binders or cards.'),list);
        for(const deck of visible.slice(0,limit)){
          const b=action(deck.title,()=>{decks.value=String(all.indexOf(deck));select();});b.prepend(finderCover(deck.cards[0],deck.title,deck.shelf));b.append(make('small',deck.cards.length+' cards · '+deck.shelf));list.classList.add('finder-tiles');list.append(b);
        }
        if(limit<visible.length)results.append(action('Show more binders',()=>{limit+=24;show();}));
        return;
      }
      const chosen=cards.value?missing.filter(c=>c.id===cards.value):missing;
      // Keep the reviewed binder and article together through market refreshes.
      const origin=originFor(current,chosen.length===1?chosen[0]:undefined);
      const heading=make('div',undefined,'finder-destination');
      const label=make('div');
      label.append(make('h3',current.title),make('small',(current.cards.length-missing.length)+' / '+current.cards.length+' filed'));
      heading.append(label,binderButton(origin,'Open binder'));
      results.append(heading);
      if(chosen.length===1)results.append(inspectAction(chosen[0],api));
      if(chosen.length===1 && filing.candidates(current,chosen[0]).length){
        results.append(action('Choose a copy you own',()=>window.WikiFilingDialog.open({deck:current,card:chosen[0]})));
      }
      if(!chosen.length){results.append(make('strong','Binder complete'));return;}
      const routes=routeList(chosen,api,id=>{dialog.close();choosePack(id);},origin);
      results.append(routes);
      // Keep the exact story, checklist or held print one tap away.
      if(chosen.length>1)for(const c of chosen.filter(earnedOnly)){
        const b=action(c.title,()=>{cards.value=c.id;show();dialog.scrollTop=0;cards.focus();});
        b.append(make('small',earnedHow(c)));
        routes.append(b);
      }
    }
    function select(){
      const previous=cards.value;
      current=decks.value===''?null:all[Number(decks.value)];
      filing=current && window.WikiFiling.index(api.state);
      missing=current?.cards.filter(c=>!filing.slot(current,c))||[];
      cards.replaceChildren(new Option('Any missing card',''),...missing.map(c=>new Option([c.article,c.editionLabel].filter(Boolean).join(' · '),c.id)));
      if(missing.some(c=>c.id===previous))cards.value=previous;
      else if(missing.length===1)cards.value=missing[0].id;
      cards.disabled=!missing.length;show();
    }
    function filter(preset){
      const q=input.value.trim().toLowerCase();limit=12;
      visible=all.filter(d=>!q||d.title.toLowerCase().includes(q)||d.volume?.toLowerCase().includes(q)||d.cards.some(c=>c.article.toLowerCase().includes(q)));
      decks.replaceChildren(new Option('All binders',''),...visible.map(d=>new Option(d.title,String(all.indexOf(d)))));
      const exact=visible.find(d=>preset?(d.rewardKey===preset||d.title===preset):q&&d.title.toLowerCase()===q);
      decks.value=exact?String(all.indexOf(exact)):'';select();
    }
    input.oninput=()=>filter();decks.onchange=select;cards.onchange=show;
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});refreshFinder(dialog,select);filter(initialDeck);dialog.showModal();if(!initialDeck)input.focus();
  }
  function open(api,selectPack,mode='decks',deckTitle='Beyond the Map',reading) {
    const dialog=make('dialog',undefined,'guide-dlg atlas-browser');dialog.setAttribute('aria-label','World atlas');
    const head=make('div',undefined,'dialog-top');head.append(make('span','World atlas'),action('Close',()=>dialog.close()));
    const body=make('section',undefined,'guide-inner');dialog.append(head,body);document.body.append(dialog);
    dialog.addEventListener('close',()=>{
      dialog.remove();
      // Market and Challenges pass the engine, without binder UI actions.
      if(dialog.returnValue==='navigate'||!api.toast)return;
      if(document.querySelector('#main .binder-library'))window.OddBinder.render(document.querySelector('#main'),api);
    },{once:true});
    const printsBySubject=new Map();
    for(const print of window.ODD_CARDS) {
      if(!print.campaignFinish || !world.byId.has(print.canonicalId))continue;
      const list=printsBySubject.get(print.canonicalId)||[];
      list.push(print);printsBySubject.set(print.canonicalId,list);
    }
    const ownedStoryPrint=card=>(printsBySubject.get(card.id)||[]).some(print=>api.owned(print.id));
    let filing;
    const ownsSubject=card=>mode==='decks' ? !!filing.slot(selected,card) : api.owned(card.id)||ownedStoryPrint(card);
    let selected=collectingDecks().find(d=>d.rewardKey===deckTitle)||collectingDecks().find(d=>d.title===deckTitle)||collectingDecks()[0];
    let shelf=selected.shelf,articleShelf='',query='',missing=false,limit=40;
    const sorted=[...world.cards].sort((a,b)=>a.article.localeCompare(b.article));
    const originFor=binderOrigin(dialog);
    let detailCard=null;
    let huntReceipt='';
    function huntNote(period,step,count) {
      const {day,goal}=reading;
      const note=make('section',undefined,'mh-case');
      note.setAttribute('aria-label',goal.title);
      body.prepend(note);
      if(period.day!==day){
        note.append(make('strong','A new month has started.'),action('Return to Challenges',()=>dialog.close()));
        return;
      }
      if(huntReceipt)note.append(make('div','✓ '+huntReceipt,'mh-receipt'));
      if(!step){
        note.append(make('strong','All 12 clues solved.'),action('Return to rewards',()=>dialog.close()));
        return;
      }
      note.append(make('small',goal.title+' · Clue '+(count+1)+' of '+goal.n),make('strong',step.clue));
      const hint=make('details'), help=make('summary','Show a hint');
      const search=(deck)=>{
        mode=deck?'decks':'index';
        if(deck){selected=deck;shelf=deck.shelf;}
        articleShelf='';query='';missing=false;limit=40;
        render();dialog.scrollTop=0;
        body.querySelector('input[type=search]')?.focus({preventScroll:true});
      };
      hint.append(help,make('p',step.hint));
      const binder=collectingDecks().find(d=>d.title===step.deck && d.cards.some(c=>c.id===step.id));
      if(binder)hint.append(action('Browse '+binder.title,()=>search(binder)));
      note.append(hint);
      if(!detailCard){
        note.append(make('p','Open an article to submit your answer. Unowned cards count.'));
        return;
      }
      const choice=detailCard;
      const feedback=make('p','', 'mh-feedback');
      feedback.setAttribute('role','status');
      const submit=action('Submit “'+choice.article+'”',()=>{
        const current=window.OddEngine.fieldwork('monthly');
        if(current.day!==day || OddExchange.progress(current,goal)!==count){
          huntReceipt='';search();return;
        }
        if(choice.id!==step.id){
          feedback.textContent='That article doesn’t fit. Check the hint or try another card.';
          return;
        }
        if(!WikiChallenges.answerHunt(window.OddEngine,day,count,choice.id)){
          feedback.textContent='Could not save this clue. Try submitting again.';
          return;
        }
        huntReceipt=choice.article+' · '+step.deck;
        search();
      });
      submit.classList.add('mh-submit');
      note.append(submit,feedback);
    }
    function readingNote(){
      if(!reading)return;
      const {scope,day,goal}=reading, period=window.OddEngine.fieldwork(scope);
      const step=WikiChallenges.next(period,goal);
      const count=OddExchange.progress(period,goal);
      if(goal.cryptic)return huntNote(period,step,count);
      const text=period.day!==day?'New challenge available. Reopen the board.':
        step?count+'/'+goal.n+' · Find '+step.label:'✓ All articles found. Close to claim your reward.';
      const note=make('div',text,'reading-note');
      note.setAttribute('role','status');
      body.prepend(note);
    }
    function detail(card,focus=true){
      const deck=mode==='decks' ? selected : undefined;
      if(!card.atlas){showCardRoutes(card,api,id=>{dialog.close();selectPack(id);},deck);return;}
      detailCard=card;
      if(focus)window.OddEngine.inspected(card.id);
      const back=action(mode==='decks'?'Back to binder':'Back to index',render);
      const title=make('h2',card.article);
      const print=deck && filing.slot(deck,card);
      const status=deck ? (print?'Filed in ':'Empty slot in ')+deck.title : ownsSubject(card)?'Collected':'Missing';
      const info=make('p',[...new Set([card.atlas.shelf,card.atlas.category])].filter(Boolean).join(' · ')+' · Tier '+card.atlas.tier+' · '+status);
      const article=make('a','Read on Wikipedia','btn btn-line');article.href=card.url;article.target='_blank';article.rel='noopener noreferrer';
      const credit=make('a','Wikidata','btn btn-line');credit.hidden=!card.atlas.qid; if(card.atlas.qid)credit.href='https://www.wikidata.org/wiki/'+card.atlas.qid;credit.target='_blank';credit.rel='noopener noreferrer';
      body.replaceChildren(back,title,info,make('p',card.desc||''),article,credit);
      const binders=binderLinks(card,api);
      if(binders.childElementCount)body.append(make('h3','Binders'),binders);
      if(!print && deck && filing.candidates(deck,card).length){
        info.after(action('Choose a copy you own',()=>window.WikiFilingDialog.open({deck,card})));
      }
      const editions=window.WikiEditions, styles=(editions.styles[card.id]||[]).map(i=>editions.names[i]);
      if(editions.full.includes(card.id)||editions.authoredFull.includes(card.id))styles.unshift('Full Art (original color, Black & White, Gilded)');
      if(editions.illustrators.includes(card.id)||['luna','aurora','nautilus','orrery'].includes(card.id))styles.unshift('Illustrator');
      if (!card.featurePrint) styles.push(...window.WikiSpecialPrints.pool(card).map(edition => edition.name));
      if(styles.length)body.append(make('h3','Special editions'),make('p',[...new Set(styles)].join(' · ')));
      const inspect=inspectAction(card,api,print);
      inspect.className='wi-trigger';
      inspect.replaceChildren(finderCover(card),make('span',inspect.textContent,'btn btn-line'));
      body.prepend(inspect);body.lastElementChild?.classList.add('edition-notes');
      body.append(routeList([card],api,id=>{dialog.close();selectPack(id);},!print?originFor(deck,card):undefined));
      if(ownedStoryPrint(card)){
        const story=printsBySubject.get(card.id).find(print=>api.owned(print.id));
        const serial=api.state.collection[story.id]?.serials?.Archive?.[0];
        body.append(action('View your story edition',()=>window.OddBinder.inspect(story.id,api,'Archive',{serial})));
      }
      readingNote();
      if(focus){dialog.scrollTop=0;back.focus({preventScroll:true});}
    }
    function render(){
      detailCard=null;
      const decks=mode==='decks',title=make('h2',decks?'Binders':'Find a card');
      const switcher=action(decks?'Browse articles':'Browse binders',()=>{mode=decks?'index':'decks';query='';limit=40;render();});
      const controls=make('div',undefined,'atlas-controls'),summary=make('p'),rows=make('div',undefined,'atlas-results');
      const input=make('input');input.type='search';input.value=query;input.placeholder='Article name';const checkbox=make('input');checkbox.type='checkbox';checkbox.checked=missing;
      const more=action('Show more',()=>{limit+=40;update();});
      if(decks){
        filing=window.WikiFiling.index(api.state);
        const categories=[...new Set(collectingDecks().map(d=>d.shelf))].sort();
        const family=pick(categories,shelf),within=collectingDecks().filter(d=>d.shelf===shelf).sort((a,b)=>a.title.localeCompare(b.title));
        if(!within.includes(selected))selected=within[0];
        const edition=pick(within.map(d=>d.title),selected.title);
        family.onchange=()=>{shelf=family.value;query='';limit=40;render();};
        edition.onchange=()=>{selected=within.find(d=>d.title===edition.value);query='';limit=40;render();};
        controls.append(labeled('Shelf',family),labeled('Binder',edition));
        const key=selected.binder?selected.id:selected.rewardKey;
        const saved=api.state.pinnedSets.includes(key);
        const save=action(saved?'Unpin from My Binders':'Pin to My Binders',()=>{
          if(!window.OddEngine.setPinned(key,!saved)){api.toast?.('Could not save this change.');return;}
          api.toast?.(selected.title+(saved?' unpinned.':' pinned to My Binders.'));
          render();
          body.querySelector('[data-save-deck]')?.focus({preventScroll:true});
        });
        save.dataset.saveDeck='';save.setAttribute('aria-pressed',String(saved));controls.append(save);
        if(saved)controls.append(action('Open in My Binders',()=>{dialog.close();location.hash='#binder/'+encodeURIComponent(key);}));
      }else{
        const pickShelf=pick(['All subjects',...new Set(sorted.map(c=>c.atlas.shelf).sort())],articleShelf||'All subjects');
        pickShelf.onchange=()=>{articleShelf=pickShelf.value==='All subjects'?'':pickShelf.value;limit=40;update();};
        controls.append(labeled('Subject shelf',pickShelf));
      }
      const prize=make('p',undefined,'deck-prize');
      if(decks)prize.textContent=window.OddEngine.deckRewardLabel(selected);
      function update(){
        const cards=decks?selected.cards:articleShelf?sorted.filter(c=>c.atlas.shelf===articleShelf):sorted,owned=cards.reduce((n,c)=>n+(ownsSubject(c)?1:0),0);
        const matches=cards.filter(c=>(!missing||!ownsSubject(c))&&c.article.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
        summary.textContent=owned.toLocaleString()+' / '+cards.length.toLocaleString()+(decks?' filed':' collected')+(query||missing?' · '+matches.length.toLocaleString()+' matches':'');
        rows.replaceChildren();
        rows.classList.toggle('deck-subjects',decks);rows.classList.toggle('finder-tiles',!decks);
        for(const card of matches.slice(0,limit)){
          const b=action(card.article,()=>detail(card));
          b.prepend(finderCover(card));
          const held=ownsSubject(card);
          b.append(make('small',decks?[card.editionLabel,held?'Filed':'Empty slot'].filter(Boolean).join(' · '):(held?'Collected':'Missing')));
          if(decks&&!held){
            const tile=make('div',undefined,'hunt-deck-tile');
            const link=action(routeLabel(card),()=>showCardRoutes(card,api,id=>{dialog.close();selectPack(id);},selected));tile.append(b,link);rows.append(tile);
          }else rows.append(b);
        }
        more.hidden=matches.length<=limit;
      }
      input.oninput=()=>{query=input.value;limit=40;update();};checkbox.onchange=()=>{missing=checkbox.checked;limit=40;update();};
      controls.append(labeled('Search',input),labeled('Missing only',checkbox));
      body.replaceChildren(title,switcher,controls,summary);
      if(decks && selected.groups){
        const spread=make('details',undefined,'famous-checklist');
        spread.append(make('summary',selected.clues?'Guess the actor':'Explore the checklist'));
        selected.groups.forEach((group,i)=>{
          const line=make('p');
          if(selected.clues){
            const clue=make('details');clue.append(make('summary',selected.clues[i]),make('p',group[0].title));spread.append(clue);return;
          }
          const guide=window.WikiFamousGroups[selected.title];
          group.forEach((c,j)=>{
            if(j&&guide.links)line.append(make('small',ownsSubject(c)&&ownsSubject(group[j-1])?guide.links[i][j-1]:'Connecting film?'));
            const b=action((ownsSubject(c)?'✓ ':'')+c.title,()=>detail(c));line.append(b);
          });
          if(guide.notes&&group.every(ownsSubject))line.append(make('small',guide.notes[i]));
          spread.append(line);
        });
        body.append(spread);
      }
      if(decks)body.append(prize,action('Find packs for this binder',()=>{dialog.close();findDeckPacks(api,selectPack,selected.rewardKey);}));
      body.append(rows,more);update();readingNote();
    }
    refreshFinder(dialog,()=>{
      if(!detailCard)return render();
      if(mode==='decks')filing=window.WikiFiling.index(api.state);
      detail(detailCard,false);
    });
    render();dialog.showModal();
  }
  function bindPicker(root,current,onSelect) {
    const shelf=root.querySelector('[data-atlas-shelf]'),packSelect=root.querySelector('[data-atlas-pack]');
    if(!shelf || !packSelect)return;
    const legacy='Original editions', names=[legacy,...[...world.shelves.keys()].sort()];
    for(const name of names)shelf.append(new Option(name,name));
    shelf.value=current.folio?current.merchTopic:current.atlas?current.family:legacy;
    function fill(){
      const list=world.shelves.get(shelf.value)||window.ODD_PACKS.filter(p=>!p.atlas);
      packSelect.replaceChildren(...list.map(pack=>new Option(pack.title,pack.id)));
    }
    fill();packSelect.value=current.id;
    shelf.onchange=()=>{fill();onSelect(packSelect.value);};
    packSelect.onchange=()=>onSelect(packSelect.value);
  }
  window.OddCatalogBrowser={revisedCards,open,bindPicker,findDeckPacks,collectingDecks,binderLinks,showCardRoutes,routeLabel,routeOptions,retailOptions,huntRoutes,earnedHow,earnedOnly,earnRoute,controls:'<div class="atlas-controls atlas-wrapper-controls"><label>Store category<select data-atlas-shelf></select></label><label>Wrapper<select data-atlas-pack></select></label></div>'};
})();

