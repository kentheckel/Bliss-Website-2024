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
    const hunt=`<button type="button" class="shop-find" data-hunt>${icon('search',17)} <span>${activeHunt?esc((engine.owned(activeHunt.id)?'Found · ':'Hunting · ')+activeHunt.title):'Find a card to hunt'}</span></button>`;
    const bag=engine.state.pocket, stock=engine.stock();
    const fan=packFan(stock.stock);
    const tiles=Object.entries(stock.stock).filter(([,quantity])=>quantity>0).map(([id,quantity])=>{
      const pack=get(id);
      return `<button type="button" data-stock-pack="${id}" data-open="${id}" aria-label="Open ${esc(pack.title)}, ${quantity} sealed" data-stock="${quantity}" aria-current="${id===current.id}"><img src="./${pack.art}" alt=""><span>${esc(pack.title)}</span><b aria-label="${quantity} sealed">×${quantity}</b></button>`;
    }).join('');
    const header=`<section class="hero shop-hero" aria-label="Pack shelf">
      <div class="shop-header"><h2>Your packs · <span data-stock-total>${stock.total}</span></h2><button type="button" class="shop-ink" data-shop>${icon('pack',17)} <b>Booster shop</b></button></div>
      ${window.WikiWorkshop.door()}
      <div class="shop-shelf" data-owned-shelf role="group" aria-label="Your sealed packs">${tiles}</div>`;
    if(!stock.total){
      return header+`<div class="hero-scene shop-scene shelf-rest"><div class="chart" aria-hidden="true"></div>
        <div class="refill-exhibit">${window.WikiWorkshop.slotArt(0)}<div><span class="overline">Workshop · Tray 1</span><h3>${esc(window.WikiWorkshop.label(0))}</h3><span class="refill-clock" data-w-clock="0"></span></div></div>
        </div><div class="shelf-rest-actions"><span>Your shelf is empty.</span><button type="button" class="btn btn-light" data-empty-shop>Browse boosters</button></div>${hunt}</section>`;
    }
    return header+`
      <div class="hero-scene shop-scene theme-${group.id}"><div class="chart" aria-hidden="true"></div>
       ${fan}
       <span class="scene-badge">${icon('spark',12)} ${esc(families[group.id] || group.family)}</span><span class="scene-met">7 CARDS</span><i class="corner corner-l" aria-hidden="true"></i><i class="corner corner-r" aria-hidden="true"></i>
      </div>
      <div class="hero-details shop-details"><div data-pack-description>${description(current)}</div>
      <button type="button" data-pool class="shop-pool">View pool <b>${engine.poolFor(current.id).length}</b></button></div>
      <div class="shop-order"><p data-pocket-line></p><div class="pocket-actions"><button type="button" class="btn btn-light" data-open="${current.id}">${icon('pack',17)} Open packs</button></div></div>
      ${hunt}
    </section>`;
  }
  function bindShelfFan(main,current,onSelect,entering){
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
    const motion=window.matchMedia('(prefers-reduced-motion: no-preference)');
    const flights=[];
    function stopFlights(){
      for(const flight of flights)flight.cancel();
      flights.length=0;
    }
    let scrolling=false;
    function select(i,audible=false){
      const old=layers[index], front=layers[i];
      old.tabIndex=-1;
      old.classList.remove('fan-front');
      index=i;
      front.tabIndex=0;
      front.classList.add('fan-front');
      front.classList.toggle('fan-picked',audible || (old===front && entering));
      if(document.activeElement===old)front.focus({preventScroll:true});
      prev.disabled=i===0;
      next.disabled=i===layers.length-1;
      counter.textContent=(i+1)+' / '+layers.length;
      if(audible && old!==front)window.AtlasFeedback?.play('shuffle');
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
    function pose(deal=false,shift=0){
      const step=pitch();
      if(!step)return;
      const position=strip.scrollLeft/step;
      const center=clamp(Math.round(position));
      if(center!==index)select(center,scrolling);
      // Only update the visible part of a shelf holding up to 1,000 packs.
      const radius=Math.ceil(strip.clientWidth/(2*step))+4;
      for(let i=clamp(center-radius);i<=clamp(center+radius);i++){
        const node=layers[i], delta=i-position, depth=Math.min(5,Math.abs(delta));
        node.style.zIndex=String(100-Math.round(depth*15));
        const before=node.style.transform;
        node.style.transform='translate(-50%,'+(depth*2.5)+'%) rotate('+Math.max(-18,Math.min(18,delta*5))+'deg) scale('+(1-depth*.04)+')';
        // The scroll position and snap targets are final immediately. Move only
        // the visible wrappers from their prior positions on button/keyboard steps.
        if((deal || shift) && node.animate && motion.matches){
          const from=deal ? 'translate(-50%,12%) translateX('+(-delta*step)+'px) scale(.85)' :
            'translateX('+shift+'px) '+before;
          flights.push(node.animate([{transform:from},{transform:node.style.transform}],{
            duration:deal?420:210,delay:deal?depth*26:0,fill:'backwards',easing:'cubic-bezier(.2,.78,.25,1)'
          }));
        }
      }
    }
    select(index);
    strip.scrollLeft=index*pitch();
    pose(entering);
    // Native snap can also move when a phone rotates or a shelf is restored.
    // Only play a rustle for input-driven steps.
    for(const type of ['pointerdown','wheel'])strip.addEventListener(type,()=>{scrolling=true;},{passive:true});
    strip.addEventListener('scrollend',()=>{scrolling=false;});
    strip.addEventListener('scroll',()=>{
      if(scrolling)stopFlights();
      pose();
    },{passive:true});
    for(const button of [prev,next])button.onclick=()=>{
      stopFlights();
      scrolling=false;
      const before=strip.scrollLeft;
      select(clamp(index+Number(button.dataset.fanStep)),true);
      strip.scrollLeft=index*pitch();
      pose(false,strip.scrollLeft-before);
    };
  }
  function openPool(p,dialog,topBar,api) {
    const pool=engine.poolFor(p.id), group=base(p);
    const groups=new Map();
    for(const card of pool){
      const name=card.set==='press-inserts'?group.title+' exclusive':card.atlas?.shelf||nameOf(card.set)||group.title;
      groups.set(name,(groups.get(name)||0)+1);
    }
    const owned=pool.filter(c=>engine.owned(c.id)).length;
    dialog.querySelector('#guide-content').innerHTML=topBar('Pack pool')+`<section class="guide-inner shop-guide">
      <h2 id="guide-title">${esc(p.title)}</h2>
      <p>${owned} of ${pool.length} articles in My Cards · 7 draws per pack</p>
      <details><summary>What’s inside</summary>
      <div class="shop-pool-groups">${Array.from(groups,([name,n])=>`<div><strong>${esc(name)}</strong><span>${n}</span></div>`).join('')}</div>
      ${group.focusSet?`<p>Four subjects come from ${esc(nameOf(group.focusSet))}. Three come from the rest of this pool.</p>`:''}</details>
      <p>Chance per pack, any finish, before surprise replacements. Tap an article to inspect the card.</p>
      <input type="search" placeholder="Search this pack" aria-label="Search this pack">
      <label class="pool-missing"><input type="checkbox"> Missing only</label>
      <ul class="shop-checklist"></ul>
      <button type="button" class="btn btn-line" data-pool-more>Show more articles</button>
      </section>`;
    const list=dialog.querySelector('.shop-checklist'),more=dialog.querySelector('[data-pool-more]');
    const search=dialog.querySelector('.shop-guide input[type=search]'),missing=dialog.querySelector('.pool-missing input');
    const percent=new Intl.NumberFormat(undefined,{style:'percent',maximumSignificantDigits:3});
    let results=[],shown=0;
    function next(){
      for(const card of results.slice(shown,shown+40)){
        const item=document.createElement('li'),b=document.createElement('button');
        const odds=engine.pullChance(p.id,card.id);
        const chance=odds>=1-1e-12?'Guaranteed':odds>.9995?'>99.9%':percent.format(odds);
        b.type='button';b.dataset.article=card.id;
        b.innerHTML=`<span>${esc(card.title)}<small>${engine.owned(card.id)?'In My Cards':esc(card.rarity)}</small></span><b>${chance} ›</b>`;
        b.onclick=()=>{
          if(engine.owned(card.id)&&api)return api.inspect(card.id);
          const sample={subject:card.id,finish:'Standard',preview:true};
          window.WikiInspectCard.open([sample],sample,p.title);
        };
        item.append(b);list.append(item);
      }
      shown=list.childElementCount;more.hidden=shown>=results.length;
    }
    function update(){
      const query=window.OddBinder.printSearch.fold(search.value.trim());
      results=pool.filter(c=>(!missing.checked||!engine.owned(c.id))&&
        (!query||window.OddBinder.printSearch.fold(c.title).includes(query)));
      list.replaceChildren();shown=0;next();
      if(!results.length){
        const empty=document.createElement('li');
        empty.textContent=missing.checked&&!query?'You own every article in this pack.':'No matching articles.';
        list.append(empty);
      }
    }
    search.oninput=missing.onchange=update;more.onclick=next;update();
    dialog.querySelector('[data-close]').onclick=()=>dialog.close();
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
    dialog.querySelector('[data-close]').focus({preventScroll:true});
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
    window.WikiWorkshop.tick(root);
    const setText=(node,value)=>{if(node&&node.textContent!==value)node.textContent=value;};
    const line=root.querySelector('[data-pocket-line]');
    const next=bag.workshop.trays.flat().find(t=>t.id===id);
    setText(line,n+' of this type · '+v.total+' sealed'+(next?' · '+engine.gear.specs[next.kind].name:''));
  }
  function duration(seconds) {
    if(seconds>=3600 && seconds%3600===0)return (seconds/3600)+' h';
    if(seconds>=60 && seconds%60===0)return (seconds/60)+' min';
    return seconds+' s';
  }
  function openStore(dialog,topBar,refresh,selected,actions){return window.OddStore.open(dialog,topBar,refresh,selected,actions);}
  window.OddPackRoom={get,shelf,bindShelfFan,tick,openStore,openPool};
})();
