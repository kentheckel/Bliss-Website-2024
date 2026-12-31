// A pocket is identified by its checklist key and original subject. Its owner
// is a single physical serial, including when a story printing is substituted.
(() => {
  'use strict';
  const catalog=window.OddCatalogBrowser.collectingDecks();
  const decks=[...catalog,...window.OACampaignCollection.rewardDecks];
  const catalogOrder=new Map(decks.map((deck,i)=>[deck,i]));
  const all=new Map(decks.map(deck=>[deck.rewardKey,deck]));
  const alternatives=new Map(), eligible=new Map(), destinations=new Map();
  for(const c of window.ODD_CARDS){
    if(!c.canonicalId||c.canonicalId===c.id)continue;
    if(!alternatives.has(c.canonicalId))alternatives.set(c.canonicalId,[]);
    alternatives.get(c.canonicalId).push(c.id);
  }
  for(const deck of decks){
    const slots=new Map();
    eligible.set(deck.rewardKey,slots);
    for(const card of deck.cards){
      const ids=deck.binder||deck.edition||card.campaignFinish?[card.id]:deck.campaign?
        window.OACampaignCollection.companionOptions(card).map(c=>c.id):
        [card.id,...(alternatives.get(card.id)||[])];
      slots.set(card.id,ids);
      for(const id of ids){
        if(!destinations.has(id))destinations.set(id,[]);
        destinations.get(id).push({deck,card});
      }
    }
  }
  const subjects=(deck,card)=>eligible.get(deck?.rewardKey)?.get(card?.id)||[];
  function accepts(deck,card,print){
    if(!deck.edition)return subjects(deck,card).includes(print.subject);
    if(print.subject!==card.id||print.finish!=='Full Art')return false;
    const stamp=window.WikiSpecialPrints.edition(print.serial);
    return !!stamp && card.editionKeys.includes(stamp.key);
  }
  const targets=(subject,print)=>{
    const options=destinations.get(subject)||[];
    return print?options.filter(t=>!t.deck.edition||accepts(t.deck,t.card,print)):options;
  };
  const pinKey=d=>d.binder?d.id:d.rewardKey;
  const articles=new Map(window.ODD_CARDS.map(c=>[c.id,c]));
  function nightSlots(state){
    const books=state.story.redLink?.books;
    if(!books)return new Map();
    if(window.WikiNightBooks)return window.WikiNightBooks.assignments(state);
    // Engine startup runs before the book UI. Keep its serials reserved
    // during that very first automatic filing pass as well.
    const map=new Map();
    for(const book of Object.values(books))
      for(const copy of Object.values(book?.slots||{}))if(copy?.serial)map.set(copy.serial,'Night binders');
    return map;
  }
  function index(state=window.OddEngine.state,purchase){
    const bySerial=new Map(),byDeck=new Map(),prints=new Map(),stock=new Map();
    const files=state.story.binderFiles;
    const reserved=nightSlots(state);
    const nights=new Map(),meta=reserved.size?window.WikiNightBooks?.progress?.(state):null;
    const loose=new Set(Array.isArray(files?.loose)?files.loose:[]);
    for(const [subject,c] of Object.entries(state.collection)){
      if(!destinations.has(subject)&&!reserved.size&&!state.story.redLink?.club)continue;
      const copies=[];
      for(const finish of window.OddExchange.finishes){
        const ids=c.serials?.[finish]||[];
        for(let i=0;i<ids.length&&i<c[finish];i++){
          const serial=ids[i];
          if(!serial||prints.has(serial))continue;
          const print={serial,subject,finish,grade:c.prints?.[finish]?.[i]};
          prints.set(serial,print);
          const half=serial.slice(20)==='zhalf';
          const title=half?'The Other Half':reserved.get(serial);
          if(title){
            if(!nights.has(title)){
              const info=meta?.get(title);
              nights.set(title,{title,night:true,half,cards:Array(info?.total||1),filled:info?.filled||0,rewardKey:'night:'+title});
            }
            bySerial.set(serial,{...print,card:articles.get(subject),deck:nights.get(title)});
          }else copies.push(print);
        }
      }
      if(copies.length)stock.set(subject,copies);
    }
    const slot=(deck,card)=>byDeck.get(deck?.rewardKey)?.get(card?.id);
    const count=deck=>deck.night?deck.filled:byDeck.get(deck.rewardKey)?.size||0;
    const candidates=(deck,card)=>{
      const copies=subjects(deck,card).flatMap(id=>stock.get(id)||[]);
      return deck.edition?copies.filter(p=>accepts(deck,card,p)):copies;
    };
    function put(deck,card,print){
      let pages=byDeck.get(deck.rewardKey);
      if(!pages)byDeck.set(deck.rewardKey,pages=new Map());
      const entry={...print,deck,card};
      pages.set(card.id,entry);
      bySerial.set(print.serial,entry);
    }

    // Restore deliberate choices first. Import old cosmetic notebook choices
    // only once. A missing, repeated or incompatible serial never fills a slot.
    const saved=files?.books??state.story.sleeves;
    if(saved&&typeof saved==='object')for(const [key,page] of Object.entries(saved)){
      const deck=all.get(key);
      if(!deck||!page||typeof page!=='object')continue;
      for(const [id,serial] of Object.entries(page)){
        const print=prints.get(serial);
        if(!print||loose.has(serial)||bySerial.has(serial))continue;
        const target=targets(print.subject,print).find(t=>t.deck===deck&&t.card.id===id)||
          (!files&&id===print.subject&&targets(id,print).find(t=>t.deck===deck));
        if(target&&!slot(deck,target.card))put(deck,target.card,print);
      }
    }

    // Reserve only this newly purchased serial for the pocket that opened
    // checkout. A saved placement, a loose choice or an occupied slot wins.
    if(purchase){
      const {serial,key,id}=purchase,print=prints.get(serial);
      const target=print && targets(print.subject,print).find(t=>t.deck.rewardKey===key && t.card.id===id);
      if(target && !bySerial.has(serial) && !loose.has(serial) && !slot(target.deck,target.card))
        put(target.deck,target.card,print);
    }

    // Existing placements never move automatically. Fill only open pockets
    // from unreserved stock, prioritizing past rewards and pinned projects. Give unclaimed
    // edition prints their matching pocket before ordinary unpinned sets.
    const pins=new Map((state.pinnedSets||[]).map((id,i)=>[id,i]));
    const honors=state.wallet.deckHonors||{};
    const receipt=deck=>honors[deck.rewardKey]||(deck.binder&&state.rewards['mastery:'+deck.id]);
    // A completed notebook stays earned after a sale, a move or a checklist expansion.
    const completed=deck=>deck.cards.length>0&&(!!receipt(deck)||count(deck)===deck.cards.length);
    const ranks=new Map();
    for(const deck of decks){
      const pinned=pins.get(pinKey(deck));
      const past=receipt(deck);
      if(past||pinned!=null||deck.edition||deck.campaign||deck.binder)
        ranks.set(deck,past?0:pinned!=null?1+pinned:deck.edition?999:deck.campaign?1000:deck.second?1002:1001);
    }
    // A tracked final pocket gets first choice only among unassigned prints.
    // This runs after saved placements, night reservations and targeted checkout.
    const hunt=state.story.finalHunt, focus=all.get(hunt?.key);
    if(focus&&count(focus)===focus.cards.length-1){
      const pocket=focus.cards.find(c=>c.id===hunt.id&&!slot(focus,c));
      if(pocket){
        const match=candidates(focus,pocket).find(p=>!loose.has(p.serial)&&!bySerial.has(p.serial));
        if(match)put(focus,pocket,match);
      }
    }
    const ready=new Set();
    for(const [subject,copies] of stock){
      if(copies.some(p=>!bySerial.has(p.serial)&&!loose.has(p.serial)))
        for(const t of targets(subject))if(ranks.has(t.deck)&&!slot(t.deck,t.card))ready.add(t);
    }
    // Tie-break independently of collection order, so a refresh on another
    // device restores the same first choice even for a pre-serial save.
    const ordered=[...ready].sort((a,b)=>ranks.get(a.deck)-ranks.get(b.deck)||
      catalogOrder.get(a.deck)-catalogOrder.get(b.deck)||a.card.id.localeCompare(b.card.id,'en'));
    for(const {deck,card} of ordered){
      const match=candidates(deck,card).find(p=>!loose.has(p.serial)&&!bySerial.has(p.serial));
      if(match)put(deck,card,match);
    }
    // Discover can preview which pockets a new pin will fill. Project each
    // binder independently without borrowing an assigned or deliberately
    // unfiled print. Build this only when the shelf asks for it.
    let projections;
    function readyOnPin(deck){
      if(!projections){
        projections=new Map();
        for(const print of prints.values()){
          if(bySerial.has(print.serial)||loose.has(print.serial))continue;
          for(const t of targets(print.subject,print)){
            if(slot(t.deck,t.card))continue;
            if(!projections.has(t.deck))projections.set(t.deck,new Set());
            projections.get(t.deck).add(t.card.id);
          }
        }
      }
      return projections.get(deck)?.size||0;
    }
    return {bySerial,byDeck,prints,count,completed,targets,candidates,slot,loose,readyOnPin};
  }
  function write(state,plan){
    const books={};
    for(const [key,page] of plan.byDeck){
      if(!page.size)continue;
      const stored=books[key]={};
      for(const [id,p] of page)stored[id]=p.serial;
    }
    // Exchange validation already protects all serials in binderFiles.books.
    // Keep custom pockets here too, including two copies of the same subject.
    const night={};
    for(const [id,p] of plan.bySerial)if(p.deck.night)night['p'+id]=id;
    if(Object.keys(night).length)books['night:reserved']=night;
    const loose=Array.from(plan.loose).filter(id=>plan.prints.has(id));
    state.story.binderFiles={books,loose};
    // Never carry an old hunt into a later re-completion or another slot.
    const active=goal=>{
      const deck=all.get(goal?.key);
      return deck&&plan.count(deck)===deck.cards.length-1&&deck.cards.some(c=>c.id===goal.id&&!plan.slot(deck,c));
    };
    if(state.story.finalHunt&&!active(state.story.finalHunt))delete state.story.finalHunt;
    if(state.story.huntAlerts){
      const next=Array.isArray(state.story.huntAlerts)?state.story.huntAlerts.filter(active):[];
      if(next.length)state.story.huntAlerts=next;else delete state.story.huntAlerts;
    }
  }
  function change(state,serial,deck,card,expected){
    const plan=index(state),p=plan.prints.get(serial),from=plan.bySerial.get(serial);
    if(!p||from?.deck.night)return false;
    const target=deck&&targets(p.subject,p).find(t=>t.deck.rewardKey===deck.rewardKey&&t.card.id===card?.id);
    if(deck?!target:(!from||card))return false;
    const to=target&&plan.slot(target.deck,target.card);
    if(to?.serial===serial)return false;
    if(expected&&(from?.deck.rewardKey!==expected.from?.deck.rewardKey||from?.card.id!==expected.from?.card.id||
        to?.serial!==expected.to?.serial))return false;
    // A different pocket can change the reviewed counts or finish the
    // source binder while the picker is open on another device.
    if(expected?.fromCount!=null&&(!from||plan.count(from.deck)!==expected.fromCount))return false;
    if(expected?.toCount!=null&&(!target||plan.count(target.deck)!==expected.toCount))return false;
    if(from&&to&&!accepts(from.deck,from.card,to))return false;
    const remove=a=>plan.byDeck.get(a.deck.rewardKey).delete(a.card.id);
    function assign(print,destination){
      if(!destination){plan.loose.add(print.serial);return;}
      const key=destination.deck.rewardKey;
      if(!plan.byDeck.has(key))plan.byDeck.set(key,new Map());
      plan.byDeck.get(key).set(destination.card.id,print);
      plan.loose.delete(print.serial);
    }
    if(from){
      remove(from);
      // An intentional gap must survive the next save, even if spares
      // already exist. Future pulls can still fill this pocket.
      if(!to)for(const copy of plan.candidates(from.deck,from.card)){
        if(!plan.bySerial.has(copy.serial))plan.loose.add(copy.serial);
      }
    }
    if(to){remove(to);assign(to,from);}
    assign(p,target);
    write(state,plan);
    return true;
  }
  window.WikiFiling={subjects,targets,accepts,index,write,change};
})();
