(() => {
  'use strict';
  // When a player goes back to file a previous pull, the card that finishes
  // a binder can be earlier in the stack than the other cards in its receipt.
  const finishers=new WeakMap();
  function changes(pulls, api, filing=window.WikiFiling.index(api.state)) {
    // The whole pack is filed together. Only the serial in a pocket earns
    // progress, including a duplicate that filled a different binder.
    const order=new Map(), touched=new Set();
    pulls.forEach(({id,serial,finish},i)=>{
      if(!serial || order.has(serial))return;
      const print=filing.bySerial.get(serial);
      if(!print || print.subject!==id || (finish && print.finish!==finish) || print.deck.night)return;
      order.set(serial,i);
      touched.add(print.deck);
    });
    const rows = [], hints = pulls.map(()=>[]);
    const pins = new Set(api.state.pinnedSets);
    for (const deck of touched) {
      const added = [], missing = [];
      let count = 0;
      for (const card of deck.cards) {
        const print=filing.slot(deck,card);
        if (!print) missing.push(card);
        else if (order.has(print.serial)) added.push(order.get(print.serial));
        else count++;
      }
      if (!added.length) continue;
      const row = { deck, missing, gain:added.length, total:deck.cards.length,
        pinned:pins.has(deck.binder ? deck.id : deck.rewardKey) };
      added.sort((a,b)=>a-b);
      for (const i of added) hints[i].push({...row,count:++count,serial:pulls[i].serial});
      if(count===row.total){
        const last=added.find(i=>finishers.get(pulls[i])===deck)??added.at(-1);
        row.lastPull=pulls[last];
      }
      rows.push({...row,count});
    }
    // Start on the same binder the Pack Room will suggest. Only consider
    // checklists actually advanced by the new serials, never prior holdings.
    const first=api.state.packsOpened===1;
    const priority = r => r.count === r.total ? 4 : r.pinned ? 3 :
      r.count === r.total-1 ? 2 : r.deck.second ? 1 : 0;
    const rank=r=>r.count===r.total?3:r.pinned?2:r.deck.campaign?0:1;
    const compare = (a,b) => {
      if(first){
        return rank(b)-rank(a) || a.missing.length-b.missing.length ||
          b.count-a.count || a.deck.title.localeCompare(b.deck.title);
      }
      return priority(b)-priority(a) || b.count/b.total-a.count/a.total ||
        b.gain-a.gain || a.deck.title.localeCompare(b.deck.title);
    };
    return {rows:rows.sort(compare),hints:hints.map(matches=>matches.sort(compare))};
  }
  function hint(matches) {
    if (!matches?.length) return '';
    const {deck,count,total}=matches[0];
    const name=deck.title;
    return (name.length>30 ? name.slice(0,28)+'…' : name) + ' · ' + count + '/' + total +
      (count===total ? ' complete!' : count===total-1 ? ' · One left!' : '') +
      (matches.length>1 ? '  +'+(matches.length-1)+' more' : '');
  }
  function el(tag,cls,text) {
    const node=document.createElement(tag);
    node.className=cls;
    if (text!=null) node.textContent=text;
    return node;
  }
  // The whole pack is already saved. Count only uncovered copies for display,
  // but validate moves against the actual pockets, including the hidden cards.
  function placement(pack,index,filing,state) {
    const pull=pack.cards[index], serial=pull?.serial;
    const print=filing.prints.get(serial), from=filing.bySerial.get(serial);
    if(!print || print.subject!==pull.id || print.finish!==pull.finish || from?.deck.night ||
       pack.replay || index>pack.index)return {others:[]};
    const hidden=new Map();
    for(const item of pack.cards.slice(pack.index+1)){
      const book=filing.bySerial.get(item.serial)?.deck;
      if(book)hidden.set(book,(hidden.get(book)||0)+1);
    }
    const describe=({deck,card})=>{
      const actual=filing.count(deck);
      return {deck,card,actual,count:actual-(hidden.get(deck)||0),total:deck.cards.length,serial,
        pinned:state.pinnedSets.includes(deck.binder?deck.id:deck.rewardKey)};
    };
    const current=from && describe(from);
    // Never open a gap in a finished binder here. The full filing dialog
    // in My Cards has a separate confirmation for that operation.
    if(current && current.actual===current.total)return {current,others:[]};
    const available=new Map();
    for(const target of filing.targets(pull.id,print)){
      const {deck,card}=target;
      if(deck===from?.deck || available.has(deck) || filing.slot(deck,card))continue;
      available.set(deck,describe(target));
    }
    const others=[...available.values()];
    const priority=r=>r.count+1===r.total?2:r.pinned?1:0;
    others.sort((a,b)=>priority(b)-priority(a)||b.count/b.total-a.count/a.total||a.deck.title.localeCompare(b.deck.title));
    return {current,others:!current && others.length<2 ? [] : others};
  }

  const marks={
    book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    up:'m5 15 7-7 7 7', check:'M4 12l5 5L20 6', right:'m9 6 6 6-6 6',
    trip:'M2 18 8 8l4 7 3-5 7 8z M18 5a1.5 1.5 0 1 0 0 .1',
    art:'M9 14 19 3q4-1 2 3L11 16M10 16q1 5-8 5c3-2 0-8 7-7z',
    moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12ZM17 3v6m-3-3h6',
    leaf:'M5 19Q2 9 19 4Q19 20 5 19ZM4 21 15 10'
  };
  function mark(key){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    svg.innerHTML='<path d="'+marks[key]+'"/>';
    return svg;
  }
  function button(cls,action){
    const b=el('button',cls);
    b.type='button';
    b.onclick=action;
    return b;
  }
  function option(row,here,action){
    const {deck,count,total}=row;
    const b=button('wp-option'+(here?' is-current':''),action);
    b.setAttribute('aria-pressed',String(here));
    const style=window.WikiNotebooks.binding(deck);
    const symbol=({moon:'moon',voyage:'trip',deco:'art',fern:'leaf'})[style]||'book';
    const cover=el('span','wp-cover wp-'+symbol);
    cover.append(mark(symbol));
    const words=el('span','wp-words');
    const stats=el('small','',here?'Filed here · '+count+'/'+total:count+' → '+(count+1)+'/'+total);
    if(!here && count+1===total)stats.append(el('b','',' · Completes this binder'));
    words.append(el('strong','',deck.title),stats);
    b.append(cover,words,mark(here?'check':'right'));
    return b;
  }
  function trigger(current,others,open){
    const b=button('wp-choose',open);
    const label=el('span','oc-pull-count wp-filed');
    const name=current?current.deck.title:'My Cards';
    label.append(mark('book'),el('span','',name));
    if(current){
      label.append(el('b','',current.count+'/'+current.total));
      label.style.setProperty('--oc-collected',100*current.count/current.total+'%');
      label.style.setProperty('--wp-before',(current.count-1)/current.count);
    }
    const more=el('span','wp-more'), count=others.length;
    const text=count+(current?' other':'')+' binder'+(count===1?'':'s');
    const words=el('span','',text);
    const finish=others.find(r=>r.count+1===r.total);
    if(finish)words.append(el('small','','✦ Finish '+finish.deck.title));
    more.append(words,mark('up'));
    b.append(label,more);
    b.setAttribute('aria-label',(current?'Filed in '+name+', '+current.count+' of '+current.total:'In My Cards')+
      '. Choose from '+text+(finish?'. Finish '+finish.deck.title:''));
    b.setAttribute('aria-expanded','false');
    return b;
  }
  function chooser(strip,current,others,active,move,subject){
    const toggle=trigger(current,others,expand);
    if(subject)toggle.setAttribute('aria-label',subject+'. '+toggle.getAttribute('aria-label'));
    strip.append(toggle);
    const close=()=>subject?collapse():resize(strip,collapse);
    function collapse(){
      panel.remove();
      toggle.hidden=false;
      toggle.setAttribute('aria-expanded','false');
      toggle.focus({preventScroll:true});
    }
    const panel=el('section','wp-choices');
    panel.setAttribute('aria-label',subject?'Choose a binder for '+subject:'Choose a binder');
    function expand(){
      if(!active())return;
      if(subject)strip.parentElement.querySelector('.wp-close')?.click();
      const head=el('div','wp-heading','Choose a binder');
      const dismiss=button('wp-close',close);
      dismiss.textContent='×';
      dismiss.setAttribute('aria-label','Keep current placement');
      head.append(dismiss);
      const list=el('div','wp-options');
      if(current)list.append(option(current,true,close));
      for(const row of others)list.append(option(row,false,()=>{
        if(active() && panel.isConnected)move(row);
      }));
      panel.replaceChildren(head,list);
      function show(){
        toggle.hidden=true;
        toggle.setAttribute('aria-expanded','true');
        strip.append(panel);
      }
      if(subject){
        show();
        panel.scrollIntoView({block:'nearest'});
      }else resize(strip,show);
      list.firstChild.focus({preventScroll:true});
    }
  }
  // Animate the space taken from the card, leaving Next card stationary.
  function resize(strip,change){
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches || !strip.animate){
      change();
      return;
    }
    const height=strip.offsetHeight;
    strip.getAnimations().forEach(a=>a.cancel());
    change();
    strip.animate([{height:height+'px',overflow:'clip'},{height:strip.offsetHeight+'px',overflow:'clip'}],
      {duration:215,easing:'ease-out'});
  }
  function fileChoice(pull,current,row){
    return window.OddEngine.filePrint(pull.serial,row.deck,row.card,{
      from:current,fromCount:current?.actual,toCount:row.actual
    });
  }
  function moveError(){
    const msg=el('small','wp-error','Move not saved. Check the binder choices and try again.');
    msg.setAttribute('role','alert');
    return msg;
  }
  function opening(pack,api){
    let filing=window.WikiFiling.index(api.state);
    return ({index,fresh,anchor,strip,primary,torn,canChoose})=>{
      const pull=pack.cards[index], fallback=strip.textContent;
      const active=()=>canChoose() && window.OddEngine.opening===pack;
      function paint(celebrate){
        const {current,others}=placement(pack,index,filing,api.state);
        const interactive=others.length>0;
        strip.classList.toggle('wp-hit',!!current);
        if(interactive){
          strip.textContent=torn?fallback:'';
          chooser(strip,current,others,active,row=>move(current,row));
        }else{
          strip.textContent=current?(torn?fallback+' · ':'')+hint([current]):fallback;
        }
        if(celebrate)reveal({pull,pack,api,anchor,progress:current,index,interactive});
      }
      function move(current,row){
        const saved=fileChoice(pull,current,row);
        filing=window.WikiFiling.index(api.state);
        resize(strip,()=>paint(saved));
        if(saved)api.signal('seal');
        else strip.append(moveError());
        (strip.querySelector('.wp-choose')||primary).focus({preventScroll:true});
      }
      paint(fresh);
    };
  }
  function summaryChoice(pack,index,filing,api,button,refresh){
    const {current,others}=placement(pack,index,filing,api.state);
    if(!others.length)return;
    const pull=pack.cards[index];
    const strip=el('div','wp-summary-choice');
    button.after(strip);
    chooser(strip,current,others,()=>strip.isConnected,row=>{
      const saved=fileChoice(pull,current,row);
      if(saved){
        if(row.actual+1===row.total)finishers.set(pull,row.deck);
        api.signal('seal');
      }
      // A move can open a pocket for another copy in this same receipt.
      refresh(button);
      const next=button.nextElementSibling;
      const toggle=next?.matches('.wp-summary-choice') && next.querySelector('.wp-choose');
      if(saved && toggle)next.classList.add('wp-refiled');
      if(!saved)(toggle?next:button).after(moveError());
      (toggle||button).focus({preventScroll:true});
    },button.querySelector('.oc-row-copy strong').textContent);
  }
  function finisher(run,deck){
    return run.flatMap(pack=>pack.cards).find(pull=>finishers.get(pull)===deck);
  }
  function reveal(event) {
    const {pull,pack,anchor,progress,index=pack.index}=event;
    if(pack.replay || !pack.faceUp || index>pack.index || pack.cards[index]?.serial!==pull.serial)return;
    if(progress && progress.serial!==pull.serial)return;
    // Keep the existing reward queue and its timing. The stack removes this
    // label on every turn, including backtracking and the hidden eighth card.
    window.OddCelebration.newPull(event);
    if(!progress || progress.count!==progress.total)return;
    finishers.set(pull,progress.deck);
    const label=anchor.closest('.os-room')?.querySelector('.os-hint .oc-pull-count');
    if(!label)return;
    const book=el('span','wp-final-book');
    book.setAttribute('aria-hidden','true');
    book.append(el('i',''));
    label.classList.add('wp-final-pull');
    label.prepend(book);
  }
  function receipt(run,api,leave,rows=changes(run.flatMap(pack=>pack.cards),api).rows,firstPack=false,expanded=false) {
    const box=el('section','wp-gains');
    if (!rows.length) return null;
    box.setAttribute('aria-label','Binder progress');
    const n=rows.length;
    box.append(el('h3','',n+' binder'+(n===1?'':'s')+' advanced'+(run.length>1?' in '+run.length+' packs':'')));
    const visible=firstPack?1:3;
    const rest=el('details','wp-rest');
    rest.append(el('summary','','Show '+(n-visible)+' more'+(firstPack?(n===2?' binder':' binders'):'')));
    function show({deck,count,total,gain,missing,pinned,lastPull}) {
      const line=el('button','wp-gain');
      line.type='button';
      const last=missing.length===1 && !deck.campaign;
      const words=el('span','wp-words');
      const closest=firstPack&&deck===rows[0].deck&&!deck.campaign&&!pinned;
      const finisher=lastPull && window.ODD_CARDS.find(c=>c.id===lastPull.id);
      words.append(el('strong','',(pinned?'★ ':'')+deck.title),el('small','',
        finisher?'Complete ✓ · Final card · '+finisher.title:last?'Find my last card · '+missing[0].title:(closest?'Closest · ':'')+'+'+gain+' filled · '+missing.length+' left'));
      const meter=el('progress','');
      meter.max=total; meter.value=count;
      meter.setAttribute('aria-label',deck.title+' collected');
      line.append(words,el('b','',count+' / '+total),meter);
      line.classList.toggle('wp-last',last);
      line.classList.toggle('wp-finished',Boolean(finisher));
      line.onclick=()=>{
        leave();
        if (last) window.OddCatalogBrowser.showCardRoutes(missing[0],api,window.WikiOpenShop,deck);
        else location.hash=deck.campaign?'#binder/campaign':
          '#binder/'+encodeURIComponent(deck.binder?deck.id:deck.rewardKey);
      };
      return line;
    }
    rows.slice(0,visible).forEach(row=>box.append(show(row)));
    const lead=rows[0];
    if(firstPack&&!lead.deck.campaign&&!lead.pinned&&lead.missing.length){
      box.append(el('p','wp-first-pin','Open this binder and pin it for free to track it in Packs.'));
    }
    if (n>visible) {
      rest.ontoggle=()=>{
        if (rest.open && rest.childElementCount===1) rows.slice(visible).forEach(row=>rest.append(show(row)));
      };
      if(expanded){rest.open=true;rest.ontoggle();}
      box.append(rest);
    }
    return box;
  }
  window.WikiPackProgress={changes,hint,placement,opening,reveal,receipt,summaryChoice,finisher};
})();
