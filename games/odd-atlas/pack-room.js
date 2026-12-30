(() => {
  'use strict';
  const packs = window.ODD_PACKS;
  const engine = window.OddEngine;
  const sets = window.ODD_SETS;
  const cardById = new Map(window.ODD_CARDS.map(c => [c.id,c]));
  const get = id => engine.gear.pack(id) || packs[0];
  const base = p => p.parent ? get(p.parent) : p;
  const nameOf = id => sets.find(s => s.id === id)?.title || id;
  const families = {midnight:'Original sets',nightglass:'Natural world',workshop:'Objects & inventions',detour:'Places & culture'};
  const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function packFan(stock) {
    const copies=[];
    for(const [id,count] of Object.entries(stock)){
      if(!count)continue;
      const pack=get(id), name=esc(pack.title);
      for(let i=1;i<=count;i++){
        copies.push(`<div class="fan-slot"><button type="button" class="fan-wrap" data-open="${esc(id)}" tabindex="-1" aria-label="Open ${name}, pack ${i} of ${count}"><img loading="lazy" src="./${esc(pack.art)}" alt="" draggable="false"><span class="fan-tag">${name}</span></button></div>`);
      }
    }
    if(!copies.length)return '';
    return `<div class="pack-fan" role="group" aria-label="Choose a sealed pack">
      <div class="fan-strip" tabindex="-1">${copies.join('')}</div>
      <div class="fan-nav"><button type="button" data-fan-step="-1" aria-label="Previous pack">←</button>
      <span aria-live="polite"></span>
      <button type="button" data-fan-step="1" aria-label="Next pack">→</button></div></div>`;
  }
  function description(current){
    // A focused booster covers only part of its binder's full checklist.
    const deck = current.focusSet && window.OddCatalogBrowser.collectingDecks().find(d=>d.binder && d.id===current.focusSet);
    const filled = deck && window.WikiFiling.index(engine.state).count(deck);
    const chase = !deck?'':deck.title+' · '+filled+' of '+deck.cards.length+' slots filled'+(filled===deck.cards.length?' ✓':'');
    return `<h2>${esc(current.title)}</h2><p>${esc(current.focusSet?'Four pulls from '+nameOf(current.focusSet)+'. Three more from its expanded pool.':current.description)}</p>${chase?`<p class="shop-progress">${esc(chase)}</p>`:''}`;
  }
  function shelf(current, icon) {
    const group = base(current);
    const activeHunt = cardById.get(engine.state.hunt);
    const bag=engine.state.pocket, stock=engine.stock();
    const fan=packFan(stock.stock);
    const tiles=Object.entries(stock.stock).filter(([,quantity])=>quantity>0).map(([id,quantity])=>{
      const pack=get(id);
      return `<button type="button" data-stock-pack="${id}" data-open="${id}" aria-label="Open ${esc(pack.title)}, ${quantity} sealed" data-stock="${quantity}" aria-current="${id===current.id}"><img src="./${pack.art}" alt=""><span>${esc(pack.title)}</span><b aria-label="${quantity} sealed">×${quantity}</b></button>`;
    }).join('');
    const header=`<section class="hero shop-hero" aria-label="Pack shelf">
      <div class="shop-header"><h2>Your packs</h2><button type="button" class="shop-ink" data-shop>${icon('pack',17)} <b>Booster shop · <span data-stock-total>${stock.total}</span>/${bag.capacity}</b></button></div>
      ${bag.mounts?'<div class="mount-rack">'+bag.mounts.map((m,i)=>`<div class="mount-entry"><span><small>${i===2?'Specialty · '+esc(engine.gear.theme()):'Mount '+(i+1)}</small><b>${m?esc(get(m.id).title):'Empty mount'}</b></span>${m?`<span role="timer" data-mount-slot="${i}"></span><button type="button" data-mount-shop="${i}">Change</button>`:'<button type="button" data-mount-shop="'+i+'">Choose pack</button>'}</div>`).join('')+'</div>':`<div class="mounted-wrapper"><span>Mounted · <strong data-mounted-name>${esc(get(bag.equipped).title)}</strong></span><b data-mounted-time role="timer"></b></div>`}
      <div class="shop-shelf" data-owned-shelf role="group" aria-label="Your sealed packs">${tiles}</div>`;
    if(!stock.total){
      const mounted=get(bag.equipped);
      return header+`<div class="hero-scene shop-scene shelf-rest"><div class="chart" aria-hidden="true"></div>
        <div class="refill-exhibit"><img src="./${esc(mounted.art)}" alt=""><div><span class="overline">Next free pack</span><h3>${esc(mounted.title)}</h3><span class="refill-clock" data-refill-clock></span></div></div>
        </div><div class="shelf-rest-actions"><span>Your shelf is empty.</span><button type="button" class="btn btn-light" data-empty-shop>Browse boosters</button></div></section>`;
    }
    return header+`
      <div class="hero-scene shop-scene theme-${group.id}"><div class="chart" aria-hidden="true"></div>
       ${fan}
       <span class="scene-badge">${icon('spark',12)} ${esc(families[group.id] || group.family)}</span><span class="scene-met">7 CARDS</span><i class="corner corner-l" aria-hidden="true"></i><i class="corner corner-r" aria-hidden="true"></i>
      </div>
      <div class="hero-details shop-details"><div data-pack-description>${description(current)}</div>
      <button type="button" data-pool class="shop-pool">View pool <b>${engine.poolFor(current.id).length}</b></button></div>
      <div class="shop-order"><p data-pocket-line></p><div class="pocket-actions"><button type="button" class="btn btn-light" data-open="${current.id}">${icon('pack',17)} Open packs</button></div></div>
      <button type="button" class="shop-find" data-hunt>${icon('search',17)} <span>${activeHunt?esc((engine.owned(activeHunt.id)?'Found · ':'Hunting · ')+activeHunt.title):'Find a card to hunt'}</span></button>
    </section>`;
  }
  function bindShelfFan(main,current,onSelect){
    const stage=main.querySelector('.pack-fan');
    if(!stage)return;
    const strip=stage.querySelector('.fan-strip');
    const layers=Array.from(strip.querySelectorAll('.fan-wrap'));
    const [prev,next]=stage.querySelectorAll('[data-fan-step]');
    const counter=stage.querySelector('.fan-nav span');
    const first=layers.findIndex(node=>node.dataset.open===current.id);
    const count=layers.filter(node=>node.dataset.open===current.id).length;
    // Start with up to two copies on the left so a five-pack hand is visible.
    let index=Math.max(0,first+Math.min(2,Math.floor((count-1)/2)));
    const clamp=i=>Math.max(0,Math.min(i,layers.length-1));
    const pitch=()=>strip.firstElementChild.offsetWidth;
    function select(i){
      const old=layers[index], front=layers[i];
      old.tabIndex=-1;
      old.classList.remove('fan-front');
      index=i;
      front.tabIndex=0;
      front.classList.add('fan-front');
      if(document.activeElement===old)front.focus({preventScroll:true});
      prev.disabled=i===0;
      next.disabled=i===layers.length-1;
      counter.textContent=(i+1)+' / '+layers.length;
      if(old.dataset.open===front.dataset.open)return;
      const pack=get(front.dataset.open),group=base(pack);
      const scene=stage.closest('.shop-scene');
      scene.className='hero-scene shop-scene theme-'+group.id;
      scene.querySelector('.scene-badge').lastChild.textContent=' '+(families[group.id]||group.family);
      main.querySelector('[data-pack-description]').innerHTML=description(pack);
      main.querySelector('[data-pool] b').textContent=engine.poolFor(pack.id).length;
      main.querySelector('.shop-order [data-open]').dataset.open=pack.id;
      for(const tile of main.querySelectorAll('[data-stock-pack]'))tile.setAttribute('aria-current',String(tile.dataset.stockPack===pack.id));
      onSelect(pack.id);
    }
    function pose(){
      const step=pitch();
      if(!step)return;
      const position=strip.scrollLeft/step;
      const center=clamp(Math.round(position));
      if(center!==index)select(center);
      // Only update the visible part of a shelf holding up to 1,000 packs.
      const radius=Math.ceil(strip.clientWidth/(2*step))+4;
      for(let i=clamp(center-radius);i<=clamp(center+radius);i++){
        const node=layers[i], delta=i-position, depth=Math.min(5,Math.abs(delta));
        node.style.zIndex=String(100-Math.round(depth*15));
        node.style.transform='translate(-50%,'+(depth*2.5)+'%) rotate('+Math.max(-18,Math.min(18,delta*5))+'deg) scale('+(1-depth*.04)+')';
      }
    }
    select(index);
    strip.scrollLeft=index*pitch();
    pose();
    strip.addEventListener('scroll',pose,{passive:true});
    for(const button of [prev,next])button.onclick=()=>{
      select(clamp(index+Number(button.dataset.fanStep)));
      strip.scrollLeft=index*pitch();
      pose();
    };
  }
  function openPool(p, dialog, topBar) {
    const pool = engine.poolFor(p.id), group = base(p);
    const groupIds = [...new Set(pool.map(c=>c.set))];
    dialog.querySelector('#guide-content').innerHTML = topBar('Pack pool') + `<section class="guide-inner shop-guide"><h2 id="guide-title">${esc(p.title)}</h2>
      <p>${pool.length} possible articles · 7 different cards per pack.</p>
      <div class="shop-pool-groups">${groupIds.map(id=>`<div><strong>${esc(id==='press-inserts'?group.title+' exclusive':nameOf(id))}</strong><span>${pool.filter(c=>c.set===id).length}</span></div>`).join('')}</div>
      ${p.focusSet?`<p>Four subjects come from ${esc(nameOf(p.focusSet))}. Three come from the rest of this pool.</p>`:'<p>Each pack contains seven different subjects. Inspect a subject to see its pull chance.</p>'}
      <details><summary>Show article names</summary><ul class="shop-checklist">${pool.map(c=>`<li><span>${esc(c.title)}</span><small>${engine.owned(c.id)?'In My Cards':c.packOnly?'Pack exclusive':esc(c.rarity)}</small></li>`).join('')}</ul></details></section>`;
    dialog.querySelector('[data-close]').onclick=()=>dialog.close();
    if(!dialog.open)dialog.showModal();dialog.querySelector('[data-close]').focus({preventScroll:true});
  }
  function tick(root,id,refresh) {
    if(refresh && root.querySelector('.pack-fan[data-dragging]'))return;
    const bag=engine.state.pocket, v=engine.stock(), n=v.stock[id] || 0;
    const count=root.querySelector('[data-stock-total]'); if(!count)return;
    const tiles=[...root.querySelectorAll('[data-stock-pack]')];
    if(refresh && (tiles.length!==Object.values(v.stock).filter(q=>q>0).length ||
        tiles.some(tile=>Number(tile.dataset.stock)!==v.stock[tile.dataset.stockPack]))){refresh();return;}
    if(Number(count.textContent)!==v.total && refresh){refresh();return;}
    if(count.textContent!==String(v.total))count.textContent=v.total;
    const timer=root.querySelector('[data-mounted-time]');
    const hours=Math.floor(v.seconds/3600),minutes=Math.floor(v.seconds/60)%60;
    const time=(hours?hours+':':'')+(hours?String(minutes).padStart(2,'0'):minutes)+':'+String(v.seconds%60).padStart(2,'0');
    for(const b of root.querySelectorAll('[data-mount-slot]')){
      const m=bag.mounts?.[Number(b.dataset.mountSlot)];if(!m){refresh?.();return;}
      const left=engine.gear.nowReady(m);

      b.textContent=left?Math.floor(left/3600)+'h '+Math.floor(left/60)%60+'m '+left%60+'s':v.full?'Pocket full':'Refilling…';
    }
    const setText=(node,value)=>{if(node&&node.textContent!==value)node.textContent=value;};
    setText(timer,v.full?'Paused · shelf full':'Next pack in '+time);
    const clock=root.querySelector('[data-refill-clock]');setText(clock,bag.mounts&&!v.seconds?"Refilling…":time);
    const line=root.querySelector('[data-pocket-line]');
    setText(line,n+' of this type · '+v.total+' sealed in total');
  }
  function duration(seconds) {
    if(seconds>=3600 && seconds%3600===0)return (seconds/3600)+' h';
    if(seconds>=60 && seconds%60===0)return (seconds/60)+' min';
    return seconds+' s';
  }
  function openStore(dialog,topBar,refresh,selected,actions){return window.OddStore.open(dialog,topBar,refresh,selected,actions);}
  window.OddPackRoom={get,shelf,bindShelfFan,tick,openStore,openPool};
})();
