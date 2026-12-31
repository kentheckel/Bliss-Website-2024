(() => {
  'use strict';
  // Filing always locks the physical print. Keep the optional stricter
  // exclusion for collectors who also want to keep completed-set extras.
  const policy=(state=window.OddEngine.state)=>state.story.binderSalePolicy==='all'?'all':'last';
  const monthly=serial=>!!window.WikiMonthly?.isSerial(serial);
  const monthlyNotice='Monthly trophies stay in your collection. They cannot be sold or traded.';

  function locks(state=window.OddEngine.state,index=window.WikiFiling.index(state)){
    const filed=index.bySerial, excluded=new Map();
    if(policy(state)==='all'){
      for(const deck of window.OddBinder.completedBooks({state},index)){
        for(const card of deck.cards){
          const pocket={deck,card};
          for(const id of window.WikiFiling.subjects(deck,card)){
            if(!excluded.has(id))excluded.set(id,[]);
            excluded.get(id).push(pocket);
          }
        }
      }
    }
    // A Woodcut notebook protects spare Woodcuts. Check the sale's finish
    // directly for listed prints that are no longer part of the collection.
    function extras(copy){
      return excluded.get(copy.subject)?.filter(({deck,card})=>
        !deck.edition || window.WikiFiling.accepts(deck,card,copy));
    }
    // Buyback ranks tied grades before choosing which copies to keep.
    const reserved=excluded.size ? new Set(filed.keys()) : filed;
    if(excluded.size)for(const print of index.prints.values()){
      if(extras(print)?.length)reserved.add(print.serial);
    }
    // Check the serial directly. Escrowed prints and subjects without binder
    // pockets can be absent from the filing index.
    const locked={has:serial=>reserved.has(serial)||monthly(serial)};
    const blocks=(subject,serial,finish)=>locked.has(serial)||!!extras({subject,serial,finish})?.length;
    return {filed,excluded,extras,blocks,locked};
  }

  // Build one assignment index per batch and apply the cap after exclusions.
  function plan(copies,{state=window.OddEngine.state,limit=Infinity,guard=locks(state)}={}){
    const allowed=[],affected=new Set();
    let skipped=0,assigned=0,rewards=0;
    for(const copy of copies){
      if(monthly(copy.serial)){skipped++;rewards++;continue;}
      const slot=guard.filed.get(copy.serial);
      if(slot){
        affected.add(slot);
        assigned++;
      }else{
        const extras=guard.extras(copy);
        if(!extras?.length){
          if(allowed.length<limit)allowed.push(copy);
          continue;
        }
        for(const pocket of extras)affected.add(pocket);
      }
      skipped++;
    }
    return {allowed,skipped,assigned,affected,rewards};
  }

  // Rank the entire holding before exclusions. A filed copy can already be
  // the best of its edition, leaving a loose copy of the same grade to list.
  function listingCopies(state,subject,finish,guard,extras){
    const holding=state.collection[subject],copies=[],best=new Map();
    const priority=id=>guard.filed.has(id)?3:guard.locked.has(id)?2:state.story.printStars?.[id]===true?1:0;
    for(const [i,serial] of (holding?.serials?.[finish]||[]).entries()){
      const grade=holding.prints?.[finish]?.[i];
      if(!serial||!Number.isInteger(grade))continue;
      const copy={subject,finish,serial,grade};
      copies.push(copy);
      if(!extras)continue;
      const edition=window.WikiPrintTreatment(subject,finish,grade,serial)||finish;
      const kept=best.get(edition);
      // For an exact tie, buyback also keeps the last copy in inventory order.
      if(!kept||grade<kept.grade||(grade===kept.grade&&priority(serial)>=priority(kept.serial)))best.set(edition,copy);
    }
    if(!extras)return copies;
    const retained=new Set(best.values());
    return copies.filter(copy=>!retained.has(copy));
  }

  function listingPlan(cards,scope='extras',state=window.OddEngine.state){
    const guard=locks(state),candidates=[],redeemable=new Set(),exchange=window.OddExchange;
    const favorite=id=>state.story.excludePrintStars!==false&&state.story.printStars?.[id]===true;
    for(const [subject,holding] of Object.entries(state.collection)){
      const card=cards.get(subject);
      if(!card)continue;
      for(const finish of exchange.finishes){
        if(!holding.serials?.[finish]?.length||!exchange.price(card,finish))continue;
        const copies=listingCopies(state,subject,finish,guard,scope!=='all');
        for(const copy of copies)if(!favorite(copy.serial))candidates.push(copy);
        // The shop buys earned extras by finish. Listings also allow purchases
        // and can protect distinct print treatments within the same finish.
        for(const copy of exchange.eligibleCopies(holding,finish,true,guard.locked,favorite))redeemable.add(copy.serial);
      }
    }
    const result=plan(candidates,{guard,limit:5000});
    return {...result,redeemable,truncated:candidates.length-result.skipped>result.allowed.length};
  }

  // A sync can swap two copies without changing any counts or grades. Check
  // the exact serials against the revision the account is about to submit.
  function verify(action,input,reviewed,raw){
    function readLedger(){
      const state=window.OddEngine.parseSave(raw);
      if(!state)throw Error('Could not verify your collection. Check your save before trading.');
      return state;
    }
    if(action==='swap'&&['send','counter'].includes(input.verb)&&
      (monthly(input.wanted)||input.give?.some(monthly)))throw Error(monthlyNotice);
    if(['buy','bounty'].includes(action)&&monthly(input.serial))throw Error(monthlyNotice);
    if(action==='friendTrade'){
      if(!['send','accept'].includes(input.verb))return;
      if(monthly(input.wanted?.serial))throw Error(monthlyNotice);
      const copies=input.verb==='send'?input.give:[input.wanted];
      const state=readLedger(),guard=locks(state);
      if(!copies?.length||copies.some(c=>!c?.serial||guard.blocks(c.subject,c.serial)||
        (state.story.excludePrintStars!==false && state.story.printStars?.[c.serial])||
        !state.collection[c.subject]?.serials?.[c.finish]?.includes(c.serial)))
        throw Error('A print changed or is protected. Review the trade again.');
      return;
    }
    if(!['list','auction','batchList','bulk','fillOffer','bounty','relist'].includes(action))return;
    const listed=action==='relist'||(action==='bounty'&&input.listed);
    const copies=action==='relist'?[reviewed?.lot]:input.copies;
    if(!copies?.length||copies.some(c=>!c?.serial))throw Error('Review your print again.');
    const state=readLedger(),guard=locks(state),holdings=new Map();
    const extras=action==='batchList'&&reviewed?.scope==='extras';
    for(const {subject,serial,finish} of copies){
      if(monthly(serial))throw Error(monthlyNotice);
      if(guard.blocks(subject,serial,finish))throw Error('This print is protected. Check your binders in My Cards before selling.');
      if(!listed&&state.story.excludePrintStars!==false&&state.story.printStars?.[serial])
        throw Error('A favorite is protected. Review your sale again.');
      if(listed)continue;
      const ids=state.collection[subject]?.serials?.[finish];
      if(!holdings.has(ids)){
        const eligible=extras?listingCopies(state,subject,finish,guard,true).map(c=>c.serial):ids;
        holdings.set(ids,new Set(eligible));
      }
      if(!holdings.get(ids).has(serial))throw Error('Your collection changed. Review your sale again.');
    }
  }

  function control(refresh){
    const label=document.createElement('label'),box=document.createElement('input');
    label.className='favorite-policy binder-policy';
    box.type='checkbox';
    box.checked=policy()==='all';
    box.onchange=()=>{
      const saved=window.OddEngine.campaignTransaction(state=>{
        state.story.binderSalePolicy=box.checked?'all':'last';
        return true;
      });
      if(!saved){
        box.checked=policy()==='all';
        message.replaceChildren(document.createElement('br'),'Could not save. Your previous protection still applies.');
        return;
      }
      refresh();
    };
    const copy=document.createElement('span'),hint=document.createElement('small'),message=document.createElement('small');
    hint.textContent='Filed prints and monthly trophies always stay. This also keeps loose copies that fit completed binders.';
    message.setAttribute('role','status');
    copy.append('Keep spares for completed binders',document.createElement('br'),hint,message);
    label.append(box,copy);
    return label;
  }

  function notice({affected,skipped,assigned,rewards},{batch=false}={}){
    const box=document.createElement('div');
    box.className='binder-impact';
    if(rewards&&!batch){box.textContent=monthlyNotice;return box;}
    const byBook=new Map();
    for(const {deck,card} of affected){
      if(!byBook.has(deck))byBook.set(deck,new Set());
      byBook.get(deck).add(card.title);
    }
    const heading=document.createElement('strong');
    heading.textContent=batch?skipped.toLocaleString()+' protected '+(skipped===1?'print':'prints')+' skipped':
      assigned?'This print is filed':'Completed binder extras are protected';
    const names=document.createElement('ul');
    names.tabIndex=0;
    names.setAttribute('aria-label','Affected binders');
    for(const [deck,titles] of byBook){
      const li=document.createElement('li'),title=document.createElement('b');
      title.textContent=deck.title;
      li.append(title);
      if(batch)li.append(document.createTextNode(' · '+[...titles].join(', ')));
      names.append(li);
    }
    if(batch){
      const details=document.createElement('details'),summary=document.createElement('summary');
      summary.append(heading);
      details.append(summary,names);
      box.append(details);
    }else{
      const detail=document.createElement('div');
      detail.textContent=assigned?'Swap or remove this print in My Cards before selling it.':
        'You chose to exclude extra copies that fit completed binders.';
      box.append(heading,names,detail);
    }
    return box;
  }
  window.WikiBinderSales={policy,locks,plan,listingPlan,verify,control,notice};
})();
