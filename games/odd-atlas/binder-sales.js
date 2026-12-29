(() => {
  'use strict';
  const choices = [
    ['last', 'Keep one copy'],
    ['all', 'Exclude all copies'],
    ['warn', 'Warn me only']
  ];
  const policy = (state=window.OddEngine.state) =>
    choices.find(([key])=>key===state.story.binderSalePolicy)?.[0] || 'last';
  const finishes = window.OddExchange.finishes;
  const substitutes = new Map();
  for (const c of window.ODD_CARDS) {
    if (!c.canonicalId || c.canonicalId===c.id) continue;
    if (!substitutes.has(c.canonicalId)) substitutes.set(c.canonicalId,[]);
    substitutes.get(c.canonicalId).push(c);
  }

  // Count all prints that can fill each pocket, including non-tradable story prints.
  // Use the notebook shelf, so unpinned books and old completion receipts still count.
  function coverage(state=window.OddEngine.state,{shelf=false}={}) {
    const counts = new Map(Object.entries(state.collection).map(([id,c])=>
      [id,finishes.reduce((n,f)=>n+(c[f]||0),0)]));
    const owned = id=>counts.get(id)>0;
    const slots = new Map();
    const books = new Set(window.OddBinder.completedBooks({state,owned}));
    const pins = new Set(state.pinnedSets);
    // The gallery includes unfinished binders as well. Only Atlas decks
    // actually added to My Sets count here. Sale policies stay completed-only.
    const decks = shelf ? [...window.OddCatalogBrowser.collectingDecks(), ...window.OACampaignCollection.rewardDecks] : books;
    for (const deck of decks) {
      const completed=books.has(deck), pinned=pins.has(deck.binder ? deck.id : deck.rewardKey);
      if (!completed && !pinned && !deck.binder && !deck.campaign) continue;
      for (const card of deck.cards) {
        const options = deck.binder || card.campaignFinish ? [card] :
          deck.campaign ? window.OACampaignCollection.companionOptions(card) :
          [card,...(substitutes.get(card.id)||[])];
        const pocket = {deck,card,completed,pinned,count:0};
        for (const {id} of options) {
          if (shelf && !owned(id)) continue;
          if (!slots.has(id)) slots.set(id,[]);
          slots.get(id).push(pocket);
          pocket.count += counts.get(id)||0;
        }
      }
    }
    return slots;
  }

  // A whole batch may empty a pocket even if no single print would do so alone.
  // Offer lower finishes and more worn duplicates first, preserving the best copy.
  function plan(copies,{state=window.OddEngine.state,listed=false,limit=Infinity}={}) {
    const mode=policy(state), slots=coverage(state), skipped=new Set(), affected=new Set();
    const candidates=mode==='warn' ? copies.slice(0,limit) : copies.slice().sort((a,b)=>
      finishes.indexOf(b.finish)-finishes.indexOf(a.finish) || b.grade-a.grade);
    const threshold=listed ? 0 : 1;
    for (const copy of candidates) {
      const pockets=slots.get(copy.subject);
      if (!pockets) continue;
      const last=pockets.filter(p=>p.count===threshold);
      const blocked=mode==='all' || (mode==='last' && last.length);
      if (blocked) skipped.add(copy);
      for (const p of mode==='all' ? pockets : last) affected.add(p);
      if (!blocked && !listed) for (const p of pockets) p.count--;
    }
    const allowed=copies.filter(c=>!skipped.has(c)).slice(0,limit);
    const risk=mode==='warn' && affected.size ? JSON.stringify(
      Array.from(affected,p=>[p.deck.rewardKey,p.card.id]).sort()
    ) : null;
    return {mode,allowed,skipped:skipped.size,affected,listed,risk,covered:copies.some(c=>slots.has(c.subject))};
  }

  // The account can adopt a different save between review and submission.
  // Compare against the exact revision that will be submitted to the exchange.
  function verify(action,input,reviewed,raw) {
    if (!['list','auction','batchList','bulk','fillOffer','bounty','relist'].includes(action)) return;
    const listed=action==='relist' || (action==='bounty' && input.listed);
    const copies=action==='relist' ? [reviewed?.lot] : input.copies;
    if (!copies?.[0]) throw Error('Review your print again.');
    const check=plan(copies,{state:JSON.parse(raw),listed});
    if (check.skipped || check.risk!==(reviewed?.risk||null)) {
      throw Error('Your completed binders or protection changed. Review the sale again.');
    }
  }

  function control(refresh) {
    const label=document.createElement('label'), select=document.createElement('select');
    label.className='binder-policy policy-label';
    select.setAttribute('aria-label','Completed binders');
    for (const [id,title] of choices) select.add(new Option(title,id));
    select.value=policy();
    const message=document.createElement('small');
    message.setAttribute('role','status');
    select.onchange=()=>{
      const saved=window.OddEngine.campaignTransaction(state=>{
        state.story.binderSalePolicy=select.value;
        return true;
      });
      if (!saved) {
        select.value=policy();
        message.textContent='Could not save. Your previous protection still applies.';
        return;
      }
      refresh();
    };
    label.append('Completed binders',select,message);
    return label;
  }

  function notice(result,{batch=false,listing=false,submit}={}) {
    const {mode,affected,skipped,listed,risk}=result;
    const box=document.createElement('div');
    box.className='binder-impact'+(risk?' at-risk':'');
    const byBook=new Map();
    for (const {deck,card} of affected) {
      if (!byBook.has(deck)) byBook.set(deck,new Set());
      byBook.get(deck).add(card.title);
    }
    const n=byBook.size, books=n+' completed binder'+(n===1?'':'s');
    const heading=document.createElement('strong');
    const multiple=new Set(Array.from(affected,p=>p.card.id)).size>1;
    heading.textContent=batch && skipped ? skipped.toLocaleString()+' '+(skipped===1?'print kept':'prints kept')+' for '+books :
      mode==='all' ? 'Protected by '+books :
      listed ? 'Missing from '+books :
      (multiple?'Last copies':'Last copy')+' · '+books;
    const names=document.createElement('ul');
    names.tabIndex=0;
    names.setAttribute('aria-label','Affected binders');
    for (const [deck,titles] of byBook) {
      const li=document.createElement('li'), title=document.createElement('b');
      title.textContent=deck.title;
      li.append(title);
      if (batch) li.append(document.createTextNode(' · '+[...titles].join(', ')));
      names.append(li);
    }
    if (batch && skipped) {
      const details=document.createElement('details'), summary=document.createElement('summary');
      summary.append(heading);
      details.append(summary,names);
      box.append(details);
      return box;
    }
    const detail=document.createElement('div');
    detail.textContent=mode==='all' ? 'You’ve excluded every copy of cards in completed binders.' :
      listed ? 'This print is already out of your binder. Return it to fill the slot again.' :
      (skipped?'“Keep one copy” is on. ':'')+
      (listing ? 'Listing immediately replaces ' : 'Selling replaces ')+
      (multiple?'these cards with reference images.':'this card with a reference image.')+
      ' Your binders stay complete and you keep the rewards.';
    box.append(heading,names,detail);
    if (submit && risk) {
      const label=document.createElement('label'), ack=document.createElement('input');
      label.className='binder-consent';
      ack.type='checkbox';
      submit.disabled=true;
      ack.onchange=()=>{submit.disabled=!ack.checked;};
      label.append(ack,listing?'List anyway':'Sell anyway');
      box.append(label);
    }
    return box;
  }
  window.WikiBinderSales={policy,coverage,plan,verify,control,notice};
})();
