(() => {
  'use strict';
  function changes(pulls, api) {
    // The whole pack is filed together. Only the serial in a pocket earns
    // progress, including a duplicate that filled a different binder.
    const filing=window.WikiFiling.index(api.state);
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
      if(count===row.total)row.lastPull=pulls[added.at(-1)];
      rows.push({...row,count});
    }
    const priority = r => r.count === r.total ? 4 : r.pinned ? 3 :
      r.count === r.total-1 ? 2 : r.deck.second ? 1 : 0;
    const compare = (a,b) => priority(b)-priority(a) || b.count/b.total-a.count/a.total ||
      b.gain-a.gain || a.deck.title.localeCompare(b.deck.title);
    return {rows:rows.sort(compare),hints:hints.map(matches=>matches.sort(compare))};
  }
  const title = deck => deck.campaign ? 'Campaign binder' : deck.title;
  function hint(matches) {
    if (!matches?.length) return '';
    const {deck,count,total}=matches[0];
    const name=title(deck);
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
  function reveal(event) {
    const {pull,pack,anchor,progress}=event;
    if(pack.replay || !pack.faceUp || pack.cards[pack.index]?.serial!==pull.serial)return;
    if(progress && progress.serial!==pull.serial)return;
    // Keep the existing reward queue and its timing. The stack removes this
    // label on every turn, including backtracking and the hidden eighth card.
    window.OddCelebration.newPull(event);
    if(!progress || progress.count!==progress.total)return;
    const label=anchor.closest('.os-room')?.querySelector('.os-hint .oc-pull-count');
    if(!label)return;
    const book=el('span','wp-final-book');
    book.setAttribute('aria-hidden','true');
    book.append(el('i',''));
    label.classList.add('wp-final-pull');
    label.prepend(book);
  }
  function receipt(run,api,leave) {
    const {rows}=changes(run.flatMap(pack=>pack.cards),api);
    const box=el('section','wp-gains');
    if (!rows.length) return null;
    box.setAttribute('aria-label','Binder progress');
    const n=rows.length;
    box.append(el('h3','',n+' binder'+(n===1?'':'s')+' advanced'+(run.length>1?' in '+run.length+' packs':'')));
    const rest=el('details','wp-rest');
    rest.append(el('summary','','Show '+(n-3)+' more'));
    function show({deck,count,total,gain,missing,pinned,lastPull}) {
      const line=el('button','wp-gain');
      line.type='button';
      const last=missing.length===1 && !deck.campaign;
      const words=el('span','wp-words');
      const finisher=lastPull && window.ODD_CARDS.find(c=>c.id===lastPull.id);
      words.append(el('strong','',(pinned?'★ ':'')+title(deck)),el('small','',
        finisher?'Complete ✓ · Final card · '+finisher.title:last?'Find my last card · '+missing[0].title:'+'+gain+' filled · '+missing.length+' left'));
      const meter=el('progress','');
      meter.max=total; meter.value=count;
      meter.setAttribute('aria-label',title(deck)+' collected');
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
    rows.slice(0,3).forEach(row=>box.append(show(row)));
    if (n>3) {
      rest.ontoggle=()=>{
        if (rest.open && rest.childElementCount===1) rows.slice(3).forEach(row=>rest.append(show(row)));
      };
      box.append(rest);
    }
    return box;
  }
  window.WikiPackProgress={changes,hint,reveal,receipt};
})();
