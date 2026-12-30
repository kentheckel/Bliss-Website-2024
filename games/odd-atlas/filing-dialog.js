// Start with a print in My Cards or a pocket in a binder. The same preview
// describes both directions of a swap, including returns to My Cards.
(() => {
  'use strict';
  const cards=new Map(window.ODD_CARDS.map(c=>[c.id,c]));
  const node=(tag,cls,text)=>{
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(text!=null)el.textContent=text;
    return el;
  };
  function button(cls,text,action){
    const b=node('button',cls,text);
    b.type='button';
    b.onclick=action;
    return b;
  }
  const samePocket=(a,b)=>a && b && a.deck.rewardKey===b.deck.rewardKey && a.card.id===b.card.id;
  const edition=p=>window.OddBinder.editionLabel({...p,kind:p.finish,card:cards.get(p.subject)});
  const printNumber=p=>'№ '+p.serial.toUpperCase();
  const condition=p=>Number.isInteger(p.grade)?'Float '+(p.grade/1e6).toFixed(6):'Ungraded';
  function open({serial,deck,card,onChange}){
    const {state}=window.OddEngine;
    const files=window.WikiFiling.index(state);
    const print=serial?files.prints.get(serial):files.slot(deck,card);
    if(serial&&!print)return false;
    const source=print && files.bySerial.get(print.serial);
    if(source?.deck.night){
      if(source.deck.half){window.WikiNight.open('club');return true;}
      return window.WikiNightBooks.openPrint(serial);
    }
    const pocket=source||(!print && {deck,card});
    const subject=print?cards.get(print.subject):card;
    const pins=new Set(state.pinnedSets);
    const pinned=t=>pins.has(t.deck.binder?t.deck.id:t.deck.rewardKey);
    const full=d=>files.count(d)===d.cards.length;
    const progress=d=>files.count(d)+'/'+d.cards.length;
    const dialog=node('dialog','fd-dialog'), panel=node('section','fd-panel');
    const head=node('header','fd-head'), lead=node('div','fd-current');
    const modes=node('div','fd-modes'), prompt=node('div','fd-prompt'), list=node('div','fd-options');
    const foot=node('footer','fd-foot'), summary=node('div','fd-summary');
    const consent=node('label','fd-consent'), allow=node('input'), warning=node('span');
    allow.type='checkbox';
    consent.append(allow,warning);
    let choice=null;
    const close=button('fd-close','×',()=>dialog.close());
    close.setAttribute('aria-label','Close binder choices');
    close.dataset.close='';
    list.setAttribute('role','group');
    const title=node('div');
    title.append(node('small','fd-kicker',print?'Manage this copy':'Fill an empty slot'),node('h2','',subject.title));
    head.append(title,close);
    dialog.setAttribute('aria-label','Binder choices for '+subject.title);
    summary.setAttribute('role','status');
    summary.setAttribute('aria-atomic','true');
    const apply=button('fd-apply','Choose a copy',()=>{
      if(!choice || (choice.breaksFull&&!allow.checked))return;
      const {copy,target,from,to,fromCount,toCount}=choice;
      const deck=target?.deck||null,card=target?.card||null;
      if(!window.OddEngine.filePrint(copy.serial,deck,card,{from,to,fromCount,toCount})){
        choose(null);
        summary.textContent='Move not saved. Reopen the card to check the latest binder progress.';
        return;
      }
      dialog.close();
      window.AtlasFeedback?.play(deck?'seal':'draw');
      onChange?.({serial:copy.serial,deck,card});
    });
    allow.onchange=()=>{apply.disabled=!choice || (choice.breaksFull&&!allow.checked);};
    foot.append(summary,consent,apply);
    panel.append(head,lead,modes,prompt,list,foot);
    dialog.append(panel);

    // Avoid mounting hundreds of offscreen, animated card faces at once.
    function paint(frame){
      const p=files.prints.get(frame.dataset.print);
      const face=window.OddBinder.cardFace(p.subject,p.finish,{interactive:false,compact:true,serial:p.serial,condition:p.grade});
      face.inert=true;
      frame.append(face);
    }
    const observer=window.IntersectionObserver && new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries)if(isIntersecting&&target.isConnected&&!target.firstChild){
        paint(target);
        observer.unobserve(target);
      }
    },{rootMargin:'160px'});
    function art(p,lazy=false){
      const frame=node('span','fd-art');
      frame.dataset.print=p.serial;
      frame.setAttribute('aria-hidden','true');
      if(lazy&&observer)observer.observe(frame);
      else paint(frame);
      return frame;
    }
    function describe(row,p,location,caption){
      const details=node('span','fd-details'), d=location?.deck;
      const status=node('span','fd-status',caption);
      if(d){
        status.append(' · '+progress(d));
        if(full(d))status.append(node('b','fd-complete','✓ Complete'));
        else if(state.wallet.deckHonors?.[d.rewardKey]||(d.binder&&state.rewards['mastery:'+d.id]))status.append(' · Previously complete');
        else if(pinned(location))status.append(' · Pinned');
      }
      details.append(status,node('strong','fd-where',d?.title||'My Cards'));
      if(location?.card?.editionLabel)details.append(node('span','fd-edition','Requires '+location.card.editionLabel));
      if(p){
        const face=art(p,row!==lead);
        row.append(row===lead?window.WikiInspectCard.trigger(face,[p],p,'Current copy'):face);
        const variant=node('span','fd-edition',edition(p));
        variant.append(' · ',node('span','fd-grade',condition(p)));
        details.append(variant,node('span','fd-number',printNumber(p)));
      }
      row.append(details);
    }
    describe(lead,print,pocket,!print?'Destination':source?'Current binder':'Loose copy');

    const destinations=print?files.targets(print.subject,print):[];
    const candidates=pocket?files.candidates(pocket.deck,pocket.card).filter(c=>{
      if(c.serial===print?.serial)return false;
      const other=files.bySerial.get(c.serial);
      return !other || !print || destinations.some(t=>samePocket(t,other));
    }):[];
    // Prefer loose copies, then the binders with the most spaces to spare.
    const remaining=p=>p.deck.cards.length-files.count(p.deck);
    candidates.sort((a,b)=>{
      const left=files.bySerial.get(a.serial),right=files.bySerial.get(b.serial);
      if(!left||!right)return Number(!!left)-Number(!!right);
      return remaining(right)-remaining(left)||left.deck.title.localeCompare(right.deck.title);
    });
    const targets=destinations.filter(t=>{
      if(samePocket(t,source))return false;
      const holder=files.slot(t.deck,t.card);
      return !source || !holder || files.targets(holder.subject,holder).some(p=>samePocket(p,source));
    }).sort((a,b)=>pinned(b)-pinned(a)||Number(!!files.slot(a.deck,a.card))-Number(!!files.slot(b.deck,b.card))||
      remaining(a)-remaining(b)||a.deck.title.localeCompare(b.deck.title));

    function preview({copy,target,from,to,fromCount,toCount,fromAfter,toAfter,breaksFull}){
      const route=node('div','fd-route');
      // Use the serial core, not a shared special-edition suffix. Identical
      // finishes can have the same float, so fall back to the entire ID.
      const short=p=>p.serial.slice(0,20).slice(-6).toUpperCase();
      const collision=to&&short(copy)===short(to);
      function endpoint(place,before,after,arrival,side){
        const d=place?.deck, book=node('div','fd-book fd-'+side);
        book.append(node('strong','fd-name',d?.title||'My Cards'));
        const stats=node('span','fd-stats');
        if(!d)stats.textContent='Loose copies';
        else if(before!==after){
          stats.append(progress(d)+' → ',node('b','',after+'/'+d.cards.length));
          stats.classList.add(after>before?'fd-gain':'fd-loss');
        }else stats.textContent=progress(d)+(full(d)?' · Stays complete':' · No change');
        book.append(stats);
        const sleeve=node('div','fd-sleeve');
        if(arrival){
          const label=node('span','fd-label',edition(arrival));
          label.append(node('small','fd-id',collision?printNumber(arrival):'…'+short(arrival)));
          const copies=[copy,to].filter(Boolean);
          sleeve.append(window.WikiInspectCard.trigger(art(arrival),copies,arrival,'Binder preview'),label);
        }else sleeve.append(node('span','fd-empty',d?'Empty slot':'Copy filed'));
        book.append(sleeve);
        return book;
      }
      const arrow=node('span','fd-direction',to?'⇄':'→');
      arrow.setAttribute('aria-hidden','true');
      route.append(endpoint(from,fromCount,fromAfter,to,'from'),arrow,endpoint(target,toCount,toAfter,copy,'to'));
      let result=to?'No new gaps':from?'Leaves an empty slot':'No binder loses a card';
      if(target&&toAfter>toCount&&toAfter===target.deck.cards.length)result='Completes '+target.deck.title;
      if(breaksFull)result=from.deck.title+' will be incomplete';
      const heading=node('div','fd-result');
      heading.append(node('span','fd-kicker',to?'After swap':!target?'After removal':from?'After move':'After filing'),node('strong','',result));
      if(fromAfter<fromCount)heading.classList.add('fd-has-gap');
      summary.append(heading,route);
    }
    function choose(selection){
      choice=selection;
      const selected=selection?.row;
      list.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
      selected?.setAttribute('aria-pressed','true');
      summary.replaceChildren();
      consent.hidden=true;
      allow.checked=false;
      apply.disabled=!selection;
      apply.textContent=selection?.action||'Choose a copy';
      if(!selection)return;
      if(selection.breaksFull){
        warning.textContent='Allow a gap in '+selection.from.deck.title;
        consent.hidden=false;
        apply.disabled=true;
      }
      preview(selection);
      if(panel.scrollHeight>panel.clientHeight){
        foot.scrollIntoView({block:'nearest',behavior:'instant'});
      }else if(selected&&list.scrollHeight>list.clientHeight){
        selected.scrollIntoView({block:'nearest',behavior:'instant'});
      }
    }
    function operation(copy,target){
      const from=files.bySerial.get(copy.serial)||null;
      const to=target?files.slot(target.deck,target.card)||null:null;
      const action=!target?'Remove from binder':to?'Swap copies':from?'Move copy':'File copy';
      const fromCount=from?files.count(from.deck):null, toCount=target?files.count(target.deck):null;
      // Only a move into a vacant pocket (or removal) changes binder counts.
      const changesCount=!to&&from?.deck.rewardKey!==target?.deck.rewardKey;
      const fromAfter=from&&changesCount?fromCount-1:fromCount;
      const toAfter=target&&changesCount?toCount+1:toCount;
      const breaksFull=fromAfter<fromCount&&full(from.deck);
      return {copy,target,from,to,fromCount,toCount,fromAfter,toAfter,action,breaksFull};
    }
    function option(cls,copy,target){
      const move=operation(copy,target),{from,to}=move;
      const row=button(cls,null,()=>choose({...move,row}));
      row.setAttribute('aria-pressed','false');
      if(cls==='fd-copy'){
        row.dataset.serial=copy.serial;
        describe(row,copy,from,from?'Filed':'Loose copy');
      }else{
        row.dataset.deck=target.deck.rewardKey;
        row.dataset.card=target.card.id;
        describe(row,to,target,to?'Swap with':'Empty slot');
      }
      const details=row.querySelector('.fd-details');
      if(move.breaksFull)details.append(node('span','fd-risk','Would reopen '+from.deck.title));
      else if(to&&(full(target.deck)||(from&&full(from.deck))))details.append(node('span','fd-safe','Keeps binder complete'));
      const check=node('span','fd-check','✓');check.setAttribute('aria-hidden','true');
      row.append(check);list.append(row);
    }
    function show(mode){
      for(const b of modes.children)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
      observer?.disconnect();
      list.replaceChildren();
      list.scrollTop=0;
      choose(null);
      if(mode==='remove'){
        list.setAttribute('aria-label','Remove copy');
        prompt.textContent='';
        list.append(node('p','fd-notice','This copy stays in My Cards. The slot it leaves will be empty.'));
        choose(operation(print,null));
      }else if(mode==='swap'){
        list.setAttribute('aria-label','Choose a copy');
        prompt.textContent=(source?'Choose a replacement':'Choose a copy')+' · '+candidates.length;
        apply.textContent=source?'Choose a replacement':'Choose a copy';
        for(const copy of candidates)option('fd-copy',copy,pocket);
        if(!candidates.length)list.append(node('p','fd-notice','You have no other copy that fits this slot.'));
      }else{
        list.setAttribute('aria-label','Choose a binder');
        prompt.textContent='Choose a binder · '+targets.length;
        apply.textContent='Choose a binder';
        for(const target of targets)option('fd-target',print,target);
        if(!targets.length)list.append(node('p','fd-notice','No other binder accepts this copy.'));
      }
    }
    if(source){
      for(const [mode,label] of [['swap','Swap copy'],['move','Move copy'],['remove','Remove']]){
        const b=button('fd-'+mode,label,()=>show(mode));b.dataset.mode=mode;
        modes.append(b);
      }
    }
    show(pocket&&(!source||candidates.length)?'swap':'move');
    dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
    window.addEventListener('hashchange',close.onclick,{once:true});
    dialog.onclose=()=>{
      window.removeEventListener('hashchange',close.onclick);
      observer?.disconnect();
      dialog.remove();
    };
    document.body.append(dialog);
    dialog.showModal();
    close.focus({preventScroll:true});
    return true;
  }
  window.WikiFilingDialog={open};
})();
