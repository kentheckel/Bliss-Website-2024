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
  function packFan(current, stock) {
    const ids=Object.keys(stock).filter(id=>stock[id]>0);
    const at=ids.indexOf(current.id);
    if(at<0)return '';
    function wrapper(id, position) {
      const pack=get(id), name=esc(pack.title);
      const action='data-open="'+id+'" aria-label="Open '+name+'"';
      return `<button type="button" class="fan-wrap fan-${position}" ${action}><img src="./${pack.art}" alt="" draggable="false"><span class="fan-tag">${name}</span></button>`;
    }
    if(ids.length===1)return '<div class="pack-fan" role="group" aria-label="Your sealed packs">'+wrapper(current.id,'front')+'</div>';
    const hand=[-2,-1,0,1,2].map(d=>wrapper(ids[(at+d+ids.length*2)%ids.length],d===0?'front':d<0?'left':'right')).join('');
    return `<div class="pack-fan" role="group" aria-label="Choose a sealed pack">${hand}
      <div class="fan-nav"><button type="button" data-fan-step="-1" aria-label="Previous pack type">←</button>
      <span aria-live="polite">${at+1} / ${ids.length}</span>
      <button type="button" data-fan-step="1" aria-label="Next pack type">→</button></div></div>`;
  }
  function description(current){
    const pool = engine.poolFor(current.id);
    const missing = current.focusSet ? pool.filter(c=>c.set===current.focusSet&&!engine.owned(c.id)).length : 0;
    const chase = !current.focusSet?'':missing===0?'Every article in this set is filed.':missing===1?'One article left in this set.':missing+' articles left in this set.';
    return `<h2>${esc(current.title)}</h2><p>${esc(current.focusSet?'Four pulls from '+nameOf(current.focusSet)+'. Three more from its expanded pool.':current.description)}</p>${chase?`<p class="shop-progress">${esc(chase)}</p>`:''}`;
  }
  function shelf(current, icon) {
    const group = base(current);
    const activeHunt = cardById.get(engine.state.hunt);
    const bag=engine.state.pocket, stock=engine.stock();
    const fan=packFan(current,stock.stock);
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
    const ids=Array.from(main.querySelectorAll('[data-stock-pack]'),tile=>tile.dataset.stockPack);
    if(!stage || ids.length<2)return;
    let index=ids.indexOf(current.id);
    const layers=Array.from(stage.querySelectorAll('.fan-wrap'),(node,i)=>({node,distance:i-2}));
    function populate(){
      for(const {node,distance} of layers){
        const pack=get(ids[(index+distance+ids.length*2)%ids.length]);
        if(node.dataset.open!==pack.id){
          node.dataset.open=pack.id;node.querySelector('img').src='./'+pack.art;
          node.querySelector('.fan-tag').textContent=pack.title;
          node.setAttribute('aria-label','Open '+pack.title);
        }
        node.className='fan-wrap fan-'+(distance===0?'front':distance<0?'left':'right');
        node.tabIndex=distance===0?0:-1;
        node.inert=Math.abs(distance)>1;
      }
    }
    function pose(offset){
      for(const {node,distance} of layers){
        const pos=distance+offset,depth=Math.abs(pos);
        node.style.transform='translateX('+(-50+46*pos)+'%) translateY('+(11*depth)+'px) rotate('+(11*pos)+'deg) scale('+(1-.09*Math.min(depth,2))+')';
        node.style.zIndex=String(10-Math.round(depth*4));
        node.style.opacity=String(Math.max(0,Math.min(1,2-depth)));
      }
    }
    const motion=window.OddTear.bindFanMotion(stage,{width:()=>layers[0].node.offsetWidth,pose,busy:active=>stage.toggleAttribute('data-dragging',active),commit(step){
      index=(index+step+ids.length)%ids.length;
      for(const layer of layers)layer.distance=((layer.distance-step+7)%5)-2;
      populate();
      const pack=get(ids[index]),group=base(pack);
      const scene=stage.closest('.shop-scene');
      scene.className='hero-scene shop-scene theme-'+group.id;
      scene.querySelector('.scene-badge').lastChild.textContent=' '+(families[group.id]||group.family);
      main.querySelector('[data-pack-description]').innerHTML=description(pack);
      main.querySelector('[data-pool] b').textContent=engine.poolFor(pack.id).length;
      main.querySelector('.shop-order [data-open]').dataset.open=pack.id;
      for(const tile of main.querySelectorAll('[data-stock-pack]'))tile.setAttribute('aria-current',String(tile.dataset.stockPack===pack.id));
      stage.querySelector('.fan-nav span').textContent=(index+1)+' / '+ids.length;
      onSelect(pack.id);
    }});
    populate();pose(0);
    for(const button of stage.querySelectorAll('[data-fan-step]'))button.onclick=()=>motion.step(Number(button.dataset.fanStep));
  }
  function openPool(p, dialog, topBar) {
    const pool = engine.poolFor(p.id), group = base(p);
    const groupIds = [...new Set(pool.map(c=>c.set))];
    dialog.querySelector('#guide-content').innerHTML = topBar('Pack pool') + `<section class="guide-inner shop-guide"><h2 id="guide-title">${esc(p.title)}</h2>
      <p>${pool.length} possible articles · 7 different cards per pack.</p>
      <div class="shop-pool-groups">${groupIds.map(id=>`<div><strong>${esc(id==='press-inserts'?group.title+' exclusive':nameOf(id))}</strong><span>${pool.filter(c=>c.set===id).length}</span></div>`).join('')}</div>
      ${p.focusSet?`<p>Four subjects come from ${esc(nameOf(p.focusSet))}. Three come from the rest of this pool.</p>`:''}
      <details><summary>Articles &amp; pull chances</summary><p>Chance per pack, counting all finishes.</p><ul class="shop-checklist"></ul></details></section>`;
    const details=dialog.querySelector('.shop-guide details');
    details.ontoggle=()=>{
      const list=details.querySelector('.shop-checklist');
      if(!details.open||list.childElementCount)return;
      const percent=new Intl.NumberFormat(undefined,{style:'percent',maximumSignificantDigits:3});
      list.innerHTML=pool.map(c=>{
        const chance=engine.pullChance(p.id,c.id);
        const status=engine.owned(c.id)?'In binder':c.packOnly?'Pack exclusive':c.rarity;
        return `<li><span>${esc(c.title)}<small>${esc(status)}</small></span><b>${percent.format(chance)}</b></li>`;
      }).join('');
    };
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
    const setText=(node,value)=>{if(node&&node.textContent!==value)node.textContent=value;};
    for(const b of root.querySelectorAll('[data-mount-slot]')){
      const m=bag.mounts?.[Number(b.dataset.mountSlot)];if(!m){refresh?.();return;}
      const left=engine.gear.nowReady(m);

      setText(b,left?Math.floor(left/3600)+'h '+Math.floor(left/60)%60+'m '+left%60+'s':v.full?'Pocket full':'Refilling…');
    }
    setText(timer,v.full?'Paused · shelf full':'Next pack in '+time);
    const clock=root.querySelector('[data-refill-clock]');setText(clock,bag.mounts&&!v.seconds?"Refilling…":time);
    const line=root.querySelector('[data-pocket-line]');
    setText(line,n+' sealed on your shelf');
  }
  function duration(seconds) {
    if(seconds>=3600 && seconds%3600===0)return (seconds/3600)+' h';
    if(seconds>=60 && seconds%60===0)return (seconds/60)+' min';
    return seconds+' s';
  }
  function openStore(dialog,topBar,refresh,selected,actions){return window.OddStore.open(dialog,topBar,refresh,selected,actions);}
  window.OddPackRoom={get,shelf,bindShelfFan,tick,openStore,openPool};
})();
