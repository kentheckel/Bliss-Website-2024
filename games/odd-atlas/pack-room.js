(() => {
  'use strict';
  const packs = window.ODD_PACKS;
  const engine = window.OddEngine;
  const sets = window.ODD_SETS;
  const cardById = new Map(window.ODD_CARDS.map(c => [c.id,c]));
  const get = id => packs.find(p => p.id === id) || packs[0];
  const base = p => p.parent ? get(p.parent) : p;
  const nameOf = id => sets.find(s => s.id === id)?.title || id;
  const families = {midnight:'All subjects',nightglass:'Natural world',workshop:'Objects & inventions',detour:'Places & culture'};
  const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function shelf(current, icon) {
    const broad = packs.filter(p => !p.parent);
    const group = base(current);
    const children = packs.filter(p => p.parent === group.id);
    const pool = engine.poolFor(current.id);
    const activeHunt = cardById.get(engine.state.hunt);
    const missing = current.focusSet ? pool.filter(c=>c.set===current.focusSet&&!engine.owned(c.id)).length : 0;
    const chase = !current.focusSet?'':missing===0?'Every article in this set is filed.':missing===1?'One missing article. This pack guarantees it.':missing+' articles missing. One new find guaranteed.';
    const held = engine.state.pending;
    const bag=engine.state.pocket, stock=engine.stock(), available=stock.stock[current.id] || 0;
    const label=held ? 'Resume '+get(held.packType).title : bag.batch ? 'Next pack in multipack' : available ? 'Tear open a pack' : 'Visit the store';
    const branches = children.length ? `<div class="shop-focus" role="group" aria-label="Narrow this pack"><span>Focus</span>${[group,...children].map(p=>`<button type="button" data-select-pack="${p.id}" aria-pressed="${p.id===current.id}">${p===group?'All':esc(p.title)}</button>`).join('')}</div>` : '';
    return `<section class="hero shop-hero" aria-label="Pack shelf">
      <div class="shop-header"><h2>Pack shelf</h2><button type="button" class="shop-ink" data-shop>${icon('pack',17)} <b>Store · <span data-stock-total>${stock.total}</span>/${bag.capacity}</b></button></div>
      <div class="shop-shelf" role="group" aria-label="Pack families">${broad.map(p=>`<button type="button" data-select-pack="${p.id}" aria-pressed="${p.id===group.id}"><img src="./${p.art}" alt=""><span>${esc(p.id==='midnight'?'Midnight':p.id==='transit'?'Transit':p.title)}</span></button>`).join('')}</div>
      <div class="hero-scene shop-scene theme-${group.id}"><div class="chart" aria-hidden="true"></div>
       <button type="button" class="pack-display" data-open aria-label="${esc(label)}" ><img class="pack-image" src="./${group.art}" alt="${esc(group.title)} foil booster wrapper" fetchpriority="high">${current.parent?`<span class="shop-band">${esc(current.title)}</span>`:''}</button>
       <span class="scene-badge">${icon('spark',12)} ${esc(families[group.id] || group.family)}</span><span class="scene-met">${held?.packType===current.id?held.cards.length:7} CARDS</span><i class="corner corner-l" aria-hidden="true"></i><i class="corner corner-r" aria-hidden="true"></i>
      </div>
      ${branches}
      <div class="hero-details shop-details"><div><h2>${esc(current.title)}</h2><p>${esc(current.focusSet?'Four pulls from '+nameOf(current.focusSet)+'. Three more from '+group.title+'.':current.description)}</p>${chase?`<p class="shop-progress">${esc(chase)}</p>`:''}</div>
      <button type="button" data-pool class="shop-pool">View pool <b>${pool.length}</b></button></div>
      <div class="shop-order"><p data-pocket-line></p><div class="pocket-actions"><button type="button" class="btn btn-light" data-open>${icon('pack',17)} <span data-open-label>${esc(label)}</span></button>${!held&&!bag.batch?'<button type="button" class="btn btn-line" data-multi>Open 3 packs</button>':''}</div></div>
      <button type="button" class="shop-find" data-hunt>${icon('search',17)} <span>${activeHunt?esc((engine.owned(activeHunt.id)?'Found · ':'Hunting · ')+activeHunt.title):'Find a card to hunt'}</span></button>
    </section>`;
  }
  function openPool(p, dialog, topBar) {
    const pool = engine.poolFor(p.id), group = base(p);
    const groupIds = [...new Set(pool.map(c=>c.set))];
    dialog.querySelector('#guide-content').innerHTML = topBar('Pack pool') + `<section class="guide-inner shop-guide"><h2 id="guide-title">${esc(p.title)}</h2>
      <p>${pool.length} possible articles · 7 different cards per pack.</p>
      <div class="shop-pool-groups">${groupIds.map(id=>`<div><strong>${esc(id==='press-inserts'?group.title+' exclusive':nameOf(id))}</strong><span>${pool.filter(c=>c.set===id).length}</span></div>`).join('')}</div>
      ${p.focusSet?`<p>Four of your seven cards always come from ${esc(nameOf(p.focusSet))}. The other three come from the rest of this pool.</p>`:(p.id==='transit'?'<p>Eight articles exclusive to this expansion can appear alongside twelve original subjects.</p>':p.price?'<p>One article in this pool appears only in this family of packs.</p>':'<p>The Midnight pool covers the six original sets.</p>')}
      <details><summary>Show article names</summary><ul class="shop-checklist">${pool.map(c=>`<li><span>${esc(c.title)}</span><small>${engine.owned(c.id)?'In binder':c.packOnly?'Pack exclusive':esc(c.rarity)}</small></li>`).join('')}</ul></details></section>`;
    dialog.querySelector('[data-close]').onclick=()=>dialog.close();
    if(!dialog.open)dialog.showModal();dialog.querySelector('[data-close]').focus({preventScroll:true});
  }
  function tick(root,id) {
    const bag=engine.state.pocket, v=engine.stock(), n=v.stock[id] || 0;
    const count=root.querySelector('[data-stock-total]'); if(count) count.textContent=v.total;
    const line=root.querySelector('[data-pocket-line]');
    if(line) line.textContent=n+' sealed · '+(v.full?'Pocket full':get(bag.equipped).title+' in '+String(Math.floor(v.seconds/60))+':'+String(v.seconds%60).padStart(2,'0'));
    const multi=root.querySelector('[data-multi]'); if(multi) multi.disabled=n<3;
    const label=root.querySelector('[data-open-label]');
    if(label && !engine.state.pending && !bag.batch) label.textContent=n?'Tear open a pack':'Visit the store';
  }
  function openStore(dialog, topBar, refresh, selected) {
    const body=dialog.querySelector('#guide-content'), bag=engine.state.pocket;
    const ex=window.OddExchange;
    const owned=window.ODD_CARDS.filter(c=>engine.owned(c.id)).length;
    const next=window.OddPocket.nextUpgrade(bag);
    const options=packs.map(p=>{
      const equipped=bag.equipped===p.id, unlocked=bag.unlocked.includes(p.id), at=window.OddPocket.unlockAt[p.id];
      const price=ex.buyPrice(p);
      const buyButton=unlocked?`<button type="button" class="btn btn-line" data-buy="${p.id}" ${engine.state.wallet.cents<price||engine.stock().full?'disabled':''}>Buy · ${ex.cash(price)}</button>`:'';
      const action=equipped?'Equipped':unlocked?'Equip':owned>=at?'Unlock & equip':'Needs '+at+' articles';
      return `<div class="store-row"><img src="./${p.art}" alt=""><div><strong>${esc(p.title)}</strong><small>${engine.stock().stock[p.id]||0} sealed</small></div><div class="store-controls">${buyButton}<button type="button" data-equip="${p.id}" class="btn btn-line" ${equipped||(!unlocked&&owned<at)?'disabled':''}>${action}</button></div></div>`;
    }).join('');
    body.innerHTML=topBar('Pack room')+`<section class="guide-inner shop-guide"><h2 id="guide-title">Pocket store</h2><p>Equip a wrapper to make one sealed pack every minute, even while you’re away. Packs already in your pocket keep their wrappers.</p>
      <div class="pocket-up"><h3>${bag.capacity}-pack pocket</h3>${next?`<p>File ${next.requirement} packs to unlock ${next.capacity} slots. You’ve filed ${engine.state.packsOpened}.</p><button type="button" data-upgrade class="btn btn-light" ${engine.state.packsOpened<next.requirement?'disabled':''}>Upgrade to ${next.capacity} slots</button>`:'<p>All pocket upgrades collected.</p>'}</div>
      <div class="counter-head"><h3>Pack types</h3><strong class="counter-cash">${ex.cash(engine.state.wallet.cents)}</strong></div><p>${owned} articles collected. Buy adds one sealed pack immediately.</p>${options}</section>`;
    body.querySelector('[data-close]').onclick=()=>dialog.close();
    const repaint=id=>{refresh();openStore(dialog,topBar,refresh,id);};
    body.querySelector('[data-upgrade]')?.addEventListener('click',()=>{if(engine.upgrade()) repaint();});
    body.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>{if(engine.buy(b.dataset.buy)) repaint(b.dataset.buy);});
    body.querySelectorAll('[data-equip]').forEach(b=>b.onclick=()=>{if(engine.equip(b.dataset.equip)) repaint(b.dataset.equip);});
    if(!dialog.open)dialog.showModal();
    (body.querySelector('[data-equip="'+selected+'"]:not(:disabled)')||body.querySelector('[data-close]')).focus({preventScroll:true});
  }
  window.OddPackRoom={get,shelf,tick,openStore,openPool};
})();
