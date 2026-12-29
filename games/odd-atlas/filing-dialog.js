// A print starts in My Cards, or a binder starts with a pocket to fill.
// Both paths review the same serial-to-pocket operation before saving.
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
    const pocket=source||(!print && {deck,card});
    const subject=print?cards.get(print.subject):card;
    const dialog=node('dialog','fd-dialog'), panel=node('section','fd-panel');
    const head=node('header','fd-head'), lead=node('div','fd-current');
    const modes=node('div','fd-modes'), list=node('div','fd-options');
    const foot=node('footer','fd-foot'), summary=node('p','fd-summary');
    let choice=null;
    const close=button('fd-close','×',()=>dialog.close());
    close.setAttribute('aria-label','Close binder choices');
    list.setAttribute('role','group');
    const title=node('div');
    title.append(node('small','fd-kicker',print?'Print assignment':'Fill a binder slot'),node('h2','',subject.title));
    head.append(title,close);
    dialog.setAttribute('aria-label','Binder choices for '+subject.title);
    summary.setAttribute('role','status');
    const apply=button('fd-apply','Choose a copy',()=>{
      if(!choice)return;
      const {copy,target,from,to}=choice;
      const deck=target?.deck||null,card=target?.card||null;
      // The account may have synced a different print while the picker was open.
      if(!window.OddEngine.filePrint(copy.serial,deck,card,{from,to})){
        choose(null,'Could not save. Reopen this card to check its current binder.');
        return;
      }
      dialog.close();
      onChange?.({serial:copy.serial,deck,card});
    });
    foot.append(summary,apply);
    panel.append(head,lead,modes,list,foot);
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
    function describe(row,p,where,extra){
      const details=node('span','fd-details');
      details.append(node('strong','fd-where',where));
      if(extra)details.append(node('span','fd-extra',extra));
      if(p){
        const frame=node('span','fd-art');
        frame.dataset.print=p.serial;
        frame.setAttribute('aria-hidden','true');
        row.append(frame);
        if(row===lead || !observer)paint(frame);
        else observer.observe(frame);
        details.append(node('span','fd-edition',edition(p)),node('span','fd-number',condition(p)),node('span','fd-number',printNumber(p)));
      }
      row.append(details);
    }
    describe(lead,print,source?.deck.title || (print?'Loose in My Cards':deck.title),!print?'Empty slot':null);

    const destinations=print?files.targets(print.subject):[];
    const candidates=pocket?files.candidates(pocket.deck,pocket.card).filter(c=>{
      if(c.serial===print?.serial)return false;
      const other=files.bySerial.get(c.serial);
      return !other || !print || destinations.some(t=>samePocket(t,other));
    }):[];
    candidates.sort((a,b)=>Number(files.bySerial.has(a.serial))-Number(files.bySerial.has(b.serial)));
    const pins=new Set(state.pinnedSets);
    const pinned=t=>pins.has(t.deck.binder?t.deck.id:t.deck.rewardKey);
    const targets=destinations.filter(t=>{
      if(samePocket(t,source))return false;
      const holder=files.slot(t.deck,t.card);
      return !source || !holder || files.targets(holder.subject).some(p=>samePocket(p,source));
    }).sort((a,b)=>pinned(b)-pinned(a)||Number(!!files.slot(a.deck,a.card))-Number(!!files.slot(b.deck,b.card))||
      files.count(b.deck)-files.count(a.deck)||a.deck.title.localeCompare(b.deck.title));

    function choose(selection,message){
      choice=selection;
      const selected=selection?.row;
      list.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
      selected?.setAttribute('aria-pressed','true');
      apply.disabled=!selection;
      apply.textContent=selection?.action||'Confirm';
      summary.textContent=message;
      summary.hidden=!message;
      // The review text takes space from the list. Keep the picked serial
      // visible even when it was the bottom row of a short screen.
      if(selected&&list.scrollHeight>list.clientHeight)selected.scrollIntoView({block:'nearest',behavior:'instant'});
    }
    function option(cls,copy,target){
      const from=files.bySerial.get(copy.serial)||null;
      const to=files.slot(target.deck,target.card)||null;
      const row=button(cls,null,()=>{
        const action=to?'Swap copies':from?'Move copy':'File copy';
        // Same treatment and float can still be two different physical prints.
        const label=p=>to&&edition(to)===edition(copy) ? edition(p)+' · …'+p.serial.slice(-6).toUpperCase() : edition(p);
        const second=to ? label(to)+' → '+(from?.deck.title||'Loose in My Cards') :
          from ? from.deck.title+' will have an empty slot.' : '';
        choose({copy,target,from,to,row,action},[label(copy)+' → '+target.deck.title,second].filter(Boolean).join('\n'));
      });
      row.setAttribute('aria-pressed','false');
      if(cls==='fd-copy'){
        row.dataset.serial=copy.serial;
        describe(row,copy,from?.deck.title||'Loose in My Cards');
      }else{
        row.dataset.deck=target.deck.rewardKey;
        row.dataset.card=target.card.id;
        const progress=files.count(target.deck)+' / '+target.deck.cards.length+' filled';
        describe(row,to,target.deck.title,[pinned(target)&&'Pinned',progress,!to&&'Empty slot'].filter(Boolean).join(' · '));
      }
      const check=node('span','fd-check','✓');check.setAttribute('aria-hidden','true');
      row.append(check);list.append(row);
    }
    function show(mode){
      for(const b of modes.children)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
      observer?.disconnect();
      list.replaceChildren();
      list.scrollTop=0;
      choose(null,'');
      if(mode==='remove'){
        list.setAttribute('aria-label','Remove copy');
        list.append(node('p','fd-notice','This copy will stay in My Cards. Its slot in '+source.deck.title+' will be empty.'));
        choose({copy:print,target:null,from:source,to:null,action:'Remove from binder'},'');
      }else if(mode==='swap'){
        list.setAttribute('aria-label','Choose a copy');
        apply.textContent=source?'Choose a replacement':'Choose a copy';
        for(const copy of candidates)option('fd-copy',copy,pocket);
        if(!candidates.length)list.append(node('p','fd-notice','You have no other copy that fits this slot.'));
      }else{
        list.setAttribute('aria-label','Choose a binder');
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
