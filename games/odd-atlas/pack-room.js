(() => {
  'use strict';
  const packs = window.ODD_PACKS;
  const engine = window.OddEngine;
  const sets = window.ODD_SETS;
  const cardById = new Map(window.ODD_CARDS.map(c => [c.id,c]));
  const get = id => packs.find(p => p.id === id) || packs[0];
  const base = p => p.parent ? get(p.parent) : p;
  const nameOf = id => sets.find(s => s.id === id)?.title || id;
  const families = {midnight:'Original sets',nightglass:'Natural world',workshop:'Objects & inventions',detour:'Places & culture'};
  const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function packFan(current, stock, label) {
    const ids=Object.keys(stock).filter(id=>stock[id]>0);
    const at=ids.indexOf(current.id);
    if(at<0)return '';
    const before=ids[(at+ids.length-1)%ids.length], after=ids[(at+1)%ids.length];
    function wrapper(id, position) {
      const pack=get(id), name=esc(pack.title);
      const action=position==='front' ? 'data-open aria-label="'+esc(label+' · '+pack.title)+'"' :
        'data-fan-select="'+id+'" aria-label="Select '+name+'"';
      return `<button type="button" class="fan-wrap fan-${position}" ${action}><img src="./${pack.art}" alt="" draggable="false"><span class="fan-tag">${name}</span></button>`;
    }
    if(ids.length===1)return '<div class="pack-fan" role="group" aria-label="Your sealed packs">'+wrapper(current.id,'front')+'</div>';
    const left=ids.length>2 || at>0 ? wrapper(before,'left') : '';
    const right=ids.length>2 || at===0 ? wrapper(after,'right') : '';
    return `<div class="pack-fan" role="group" aria-label="Choose a sealed pack">${left}${right}${wrapper(current.id,'front')}
      <div class="fan-nav"><button type="button" data-fan-step="-1" data-fan-select="${before}" aria-label="Previous pack type">←</button>
      <span>${at+1} / ${ids.length}</span>
      <button type="button" data-fan-step="1" data-fan-select="${after}" aria-label="Next pack type">→</button></div></div>`;
  }
  function shelf(current, icon) {
    const group = base(current);
    const pool = engine.poolFor(current.id);
    const activeHunt = cardById.get(engine.state.hunt);
    const missing = current.focusSet ? pool.filter(c=>c.set===current.focusSet&&!engine.owned(c.id)).length : 0;
    const chase = !current.focusSet?'':missing===0?'Every article in this set is filed.':missing===1?'One missing article. This pack guarantees it.':missing+' articles missing. One new find guaranteed.';
    const held = engine.state.pending;
    const bag=engine.state.pocket, stock=engine.stock(), available=stock.stock[current.id] || 0;
    const label=held ? 'Resume '+get(held.packType).title : available ? 'Open one pack' : 'Visit the store';
    const fan=packFan(current,stock.stock,label);
    const tiles=Object.entries(stock.stock).filter(([,quantity])=>quantity>0).map(([id,quantity])=>{
      const pack=get(id);
      return `<button type="button" data-select-pack="${id}" data-stock="${quantity}" aria-pressed="${id===current.id}"><img src="./${pack.art}" alt=""><span>${esc(pack.title)}</span><b aria-label="${quantity} sealed">×${quantity}</b></button>`;
    }).join('');
    const header=`<section class="hero shop-hero" aria-label="Pack shelf">
      <div class="shop-header"><h2>Your packs</h2><button type="button" class="shop-ink" data-shop>${icon('pack',17)} <b>Booster shop · <span data-stock-total>${stock.total}</span>/${bag.capacity}</b></button></div>
      <div class="mounted-wrapper"><span>Mounted · <strong data-mounted-name>${esc(get(bag.equipped).title)}</strong></span><b data-mounted-time role="timer"></b></div>
      <div class="shop-shelf" data-owned-shelf role="group" aria-label="Your sealed packs">${tiles}</div>`;
    if(!stock.total && !held && !bag.batch && !bag.openAll){
      const mounted=get(bag.equipped);
      return header+`<div class="hero-scene shop-scene shelf-rest"><div class="chart" aria-hidden="true"></div>
        <div class="refill-exhibit"><img src="./${esc(mounted.art)}" alt=""><div><span class="overline">Next free pack</span><h3>${esc(mounted.title)}</h3><span class="refill-clock" data-refill-clock></span></div></div>
        </div><div class="shelf-rest-actions"><span>Your shelf is empty.</span><button type="button" class="btn btn-light" data-empty-shop>Browse boosters</button></div></section>`;
    }
    return header+`
      <div class="hero-scene shop-scene theme-${group.id}"><div class="chart" aria-hidden="true"></div>
       ${fan || `<button type="button" class="pack-display" data-open aria-label="${esc(label)}" ><img class="pack-image" src="./${group.art}" alt="${esc(group.title)} foil booster wrapper" fetchpriority="high">${(current.parent||current.atlas)?`<span class="shop-band">${esc(current.title)}</span>`:''}</button>`}
       <span class="scene-badge">${icon('spark',12)} ${esc(families[group.id] || group.family)}</span><span class="scene-met">${held?.packType===current.id?held.cards.length:7} CARDS</span><i class="corner corner-l" aria-hidden="true"></i><i class="corner corner-r" aria-hidden="true"></i>
      </div>
      <div class="hero-details shop-details"><div><h2>${esc(current.title)}</h2><p>${esc(current.focusSet?'Four pulls from '+nameOf(current.focusSet)+'. Three more from its expanded pool.':current.description)}</p>${chase?`<p class="shop-progress">${esc(chase)}</p>`:''}</div>
      <button type="button" data-pool class="shop-pool">View pool <b>${pool.length}</b></button></div>
      <div class="shop-order"><p data-pocket-line></p><div class="pocket-actions"><button type="button" class="btn btn-light" data-open>${icon('pack',17)} <span data-open-label>${esc(label)}</span></button>${!held&&!bag.batch&&!bag.openAll?'<button type="button" class="btn btn-line" data-multi>Open 3 packs</button>':''}${(bag.openAll||bag.batch)&&!held?'<button type="button" class="btn btn-line" data-resume-queue>Continue '+(bag.openAll?'opening all':'multipack')+'</button>':''}${bag.openAll?'<button type="button" class="btn btn-line" data-stop-all>Stop opening all</button>':stock.total&&!bag.batch?'<button type="button" class="btn btn-line" data-open-all>Open All Packs</button>':''}</div></div>
      <button type="button" class="shop-find" data-hunt>${icon('search',17)} <span>${activeHunt?esc((engine.owned(activeHunt.id)?'Found · ':'Hunting · ')+activeHunt.title):'Find a card to hunt'}</span></button>
    </section>`;
  }
  function openPool(p, dialog, topBar) {
    const pool = engine.poolFor(p.id), group = base(p);
    const groupIds = [...new Set(pool.map(c=>c.set))];
    dialog.querySelector('#guide-content').innerHTML = topBar('Pack pool') + `<section class="guide-inner shop-guide"><h2 id="guide-title">${esc(p.title)}</h2>
      <p>${pool.length} possible articles · 7 different cards per pack.</p>
      <div class="shop-pool-groups">${groupIds.map(id=>`<div><strong>${esc(id==='press-inserts'?group.title+' exclusive':nameOf(id))}</strong><span>${pool.filter(c=>c.set===id).length}</span></div>`).join('')}</div>
      ${p.signatureSlots?`<p>${p.focusSet?'Four cards come from '+esc(nameOf(p.focusSet))+'. One is new while that set is unfinished.':p.signatureSlots+' featured '+(p.signatureSlots===1?'slot':'slots')+' from this edition.'} The remaining slots sample its wider themed pool.</p>`:p.atlas?`<p>Mount time: ${duration(p.seconds)}. Store price: ${window.OddExchange.cash(p.cost)}. ${p.title==='Top 25 • Issue One'?'Five tier-8 cards, one tier-9 card, then a final card at tier 8 (84%), 9 (15%) or 10 (1%).':'Each eligible subject has draw weight 11 minus its rarity tier.'}</p>`:p.focusSet?`<p>Four of your seven cards always come from ${esc(nameOf(p.focusSet))}. The other three come from the rest of this pool.</p>`:(p.id==='transit'?'<p>Eight articles exclusive to this expansion can appear alongside twelve original subjects.</p>':p.price?'<p>One article in this pool appears only in this family of packs.</p>':'<p>The Midnight pool covers the six original sets.</p>')}
      <details><summary>Show article names</summary><ul class="shop-checklist">${pool.map(c=>`<li><span>${esc(c.title)}</span><small>${engine.owned(c.id)?'In binder':c.packOnly?'Pack exclusive':esc(c.rarity)}</small></li>`).join('')}</ul></details></section>`;
    dialog.querySelector('[data-close]').onclick=()=>dialog.close();
    if(!dialog.open)dialog.showModal();dialog.querySelector('[data-close]').focus({preventScroll:true});
  }
  function tick(root,id,refresh) {
    const bag=engine.state.pocket, v=engine.stock(), n=v.stock[id] || 0;
    const count=root.querySelector('[data-stock-total]'); if(!count)return;
    const tiles=[...root.querySelectorAll('[data-select-pack]')];
    if(refresh && (tiles.length!==Object.values(v.stock).filter(q=>q>0).length ||
        tiles.some(tile=>Number(tile.dataset.stock)!==v.stock[tile.dataset.selectPack]))){refresh();return;}
    if(Number(count.textContent)!==v.total && refresh){refresh();return;}
    count.textContent=v.total;
    const timer=root.querySelector('[data-mounted-time]');
    const hours=Math.floor(v.seconds/3600),minutes=Math.floor(v.seconds/60)%60;
    const time=(hours?hours+':':'')+(hours?String(minutes).padStart(2,'0'):minutes)+':'+String(v.seconds%60).padStart(2,'0');
    timer.textContent=v.full?'Paused · shelf full':'Next pack in '+time;
    const clock=root.querySelector('[data-refill-clock]');if(clock)clock.textContent=time;
    const line=root.querySelector('[data-pocket-line]');
    if(line) line.textContent=engine.state.pending && engine.state.pending.packType!==id ? 'Finish your open pack first. These '+n+' stay sealed.' : n+' sealed on your shelf';
    const multi=root.querySelector('[data-multi]'); if(multi) multi.disabled=n<3;
    const label=root.querySelector('[data-open-label]');
    if(label && !engine.state.pending) label.textContent=n?'Open one pack':'Visit the store';
  }
  function duration(seconds) {
    if(seconds>=3600 && seconds%3600===0)return (seconds/3600)+' h';
    if(seconds>=60 && seconds%60===0)return (seconds/60)+' min';
    return seconds+' s';
  }
  function openStore(dialog,topBar,refresh,selected,actions){return window.OddStore.open(dialog,topBar,refresh,selected,actions);}
  window.OddPackRoom={get,shelf,tick,openStore,openPool};
})();
