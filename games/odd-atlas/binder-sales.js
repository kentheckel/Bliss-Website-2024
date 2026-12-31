(() => {
  'use strict';
  // Filing always locks the physical print. Keep the optional stricter
  // exclusion for collectors who also want to keep completed-set extras.
  const policy=(state=window.OddEngine.state)=>state.story.binderSalePolicy==='all'?'all':'last';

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
    const locked=excluded.size ? new Set(filed.keys()) : filed;
    if(excluded.size)for(const print of index.prints.values()){
      if(extras(print)?.length)locked.add(print.serial);
    }
    const blocks=(subject,serial,finish)=>locked.has(serial)||!!extras({subject,serial,finish})?.length;
    return {filed,excluded,extras,blocks,locked};
  }

  // Build one assignment index per batch and apply the cap after exclusions.
  function plan(copies,{state=window.OddEngine.state,limit=Infinity,guard=locks(state)}={}){
    const allowed=[],affected=new Set();
    let skipped=0,assigned=0;
    for(const copy of copies){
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
    return {allowed,skipped,assigned,affected};
  }

  // A sync can swap two copies without changing any counts or grades. Check
  // the exact serials against the revision the account is about to submit.
  function verify(action,input,reviewed,raw){
    if(action==='friendTrade'){
      if(!['send','accept'].includes(input.verb))return;
      const copies=input.verb==='send'?input.give:[input.wanted];
      const state=JSON.parse(raw),guard=locks(state);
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
    const state=JSON.parse(raw),guard=locks(state),holdings=new Map();
    for(const {subject,serial,finish} of copies){
      if(guard.blocks(subject,serial,finish))throw Error('This print is protected. Check your binders in My Cards before selling.');
      if(!listed&&state.story.excludePrintStars!==false&&state.story.printStars?.[serial])
        throw Error('A favorite is protected. Review your sale again.');
      if(listed)continue;
      const ids=state.collection[subject]?.serials?.[finish];
      if(!holdings.has(ids))holdings.set(ids,new Set(ids));
      if(!holdings.get(ids).has(serial))throw Error('Your collection changed. Review your sale again.');
    }
  }

  function control(refresh){
    const label=document.createElement('label'),box=document.createElement('input');
    label.className='favorite-policy';
    box.type='checkbox';
    box.checked=policy()==='all';
    box.onchange=()=>{
      const saved=window.OddEngine.campaignTransaction(state=>{
        state.story.binderSalePolicy=box.checked?'all':'last';
        return true;
      });
      if(!saved){
        box.checked=policy()==='all';
        message.textContent='Could not save. Your previous protection still applies.';
        return;
      }
      refresh();
    };
    const message=document.createElement('small');
    message.setAttribute('role','status');
    label.append(box,'Also exclude extras from completed binders',message);
    return label;
  }

  function notice({affected,skipped,assigned},{batch=false}={}){
    const box=document.createElement('div');
    box.className='binder-impact';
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
  window.WikiBinderSales={policy,locks,plan,verify,control,notice};
})();
