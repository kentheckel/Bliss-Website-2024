(() => {
  'use strict';
  // Index pockets by every qualifying subject. A story print can fill an Atlas
  // pocket, but original binder sets require the actual subject.
  let index;
  function pockets() {
    if (index) return index;
    index = new Map();
    const substitutes = new Map();
    for (const card of window.ODD_CARDS) {
      if (!card.canonicalId || card.id === card.canonicalId) continue;
      if (!substitutes.has(card.canonicalId)) substitutes.set(card.canonicalId, []);
      substitutes.get(card.canonicalId).push(card.id);
    }
    const campaign = window.OACampaignCollection;
    for (const deck of [...window.OddCatalogBrowser.collectingDecks(), ...campaign.rewardDecks]) {
      const slots = deck.cards.map(card => {
        const ids = deck.binder || card.campaignFinish ? [card.id] :
          deck.campaign ? campaign.companionOptions(card).map(c => c.id) :
          [card.id, ...(substitutes.get(card.id) || [])];
        return { card, ids };
      });
      const book = {deck, slots};
      for (const slot of slots) for (const id of slot.ids) {
        if (!index.has(id)) index.set(id, new Set());
        index.get(id).add(book);
      }
    }
    return index;
  }
  function changes(pulls, api) {
    // A tear credits the whole pack. Reconstruct the state at each flip so the
    // counter never gives away the face-down cards still in the player's hand.
    const order = new Map();
    const touched = new Set();
    pulls.forEach((pull,i) => {
      if (!pull.isNew || order.has(pull.id) || !api.owned(pull.id)) return;
      order.set(pull.id,i);
      for (const book of pockets().get(pull.id) || []) touched.add(book);
    });
    const rows = [], hints = pulls.map(()=>[]);
    const pins = new Set(api.state.pinnedSets);
    for (const {deck,slots} of touched) {
      const added = [], missing = [];
      let count = 0;
      for (const {card,ids} of slots) {
        let at = Infinity;
        for (const id of ids) if (api.owned(id)) at = Math.min(at,order.get(id) ?? -1);
        if (at === Infinity) missing.push(card);
        else if (at === -1) count++;
        else added.push(at);
      }
      if (!added.length) continue;
      const row = { deck, missing, gain:added.length, total:slots.length,
        pinned:pins.has(deck.binder ? deck.id : deck.rewardKey) };
      added.sort((a,b)=>a-b);
      for (const i of added) hints[i].push({...row,count:++count});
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
  function receipt(run,api,leave) {
    const {rows}=changes(run.flatMap(pack=>pack.cards),api);
    const box=el('section','wp-gains');
    if (!rows.length) return null;
    box.setAttribute('aria-label','Binder progress');
    const n=rows.length;
    box.append(el('h3','',n+' binder'+(n===1?'':'s')+' advanced'+(run.length>1?' in '+run.length+' packs':'')));
    const rest=el('details','wp-rest');
    rest.append(el('summary','','Show '+(n-3)+' more'));
    function show({deck,count,total,gain,missing,pinned}) {
      const line=el('button','wp-gain');
      line.type='button';
      const last=missing.length===1 && !deck.campaign;
      const words=el('span','wp-words');
      words.append(el('strong','',(pinned?'★ ':'')+title(deck)),el('small','',
        !missing.length?'Complete ✓':last?'Find my last card · '+missing[0].title:'+'+gain+' filled · '+missing.length+' left'));
      const meter=el('progress','');
      meter.max=total; meter.value=count;
      meter.setAttribute('aria-label',title(deck)+' collected');
      line.append(words,el('b','',count+' / '+total),meter);
      line.classList.toggle('wp-last',last);
      line.onclick=()=>{
        leave();
        if (last) window.OddCatalogBrowser.showCardRoutes(missing[0],api,window.OddSelectPack);
        else location.hash=deck.campaign?'#binder/campaign':
          deck.binder?'#binder/'+deck.id:'#decks/'+encodeURIComponent(deck.rewardKey);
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
  window.WikiPackProgress={changes,hint,receipt};
})();
