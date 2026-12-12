(() => {
  'use strict';
  const engine=window.OddEngine, exchange=window.OddExchange, merch=window.OddMerch;
  const cash=exchange.cash;
  const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const minutes=seconds=>seconds>=3600 ? (seconds/3600)+' hr' : seconds>=60 ? (seconds/60)+' min' : seconds+' sec';
  const time=pack=>minutes(pack.seconds||60);
  const wrap=(pack,loading='lazy')=>'<img class="market-wrapper" src="./'+esc(pack.art)+'" alt="" loading="'+loading+'" draggable="false">';
  const hues=[['#e0c698','#795136'],['#9cbdb3','#34545b'],['#cdb5c6','#735778'],['#e7ad89','#834c3a'],['#aebbd7','#465874'],['#c7c89b','#585c3e']];
  function displayBox(pack,loading='lazy'){
    return '<span class="market-box">'+wrap(pack,loading)+wrap(pack,loading)+wrap(pack,loading)+'<span class="market-carton"><small>WikiTCG</small><strong>20 boosters</strong></span></span>';
  }
  function ink(pack){
    const hash=Array.from(merch.topic(pack)).reduce((h,c)=>Math.imul(h,31)+c.charCodeAt(0)|0,0);
    const [light,dark]=hues[Math.abs(hash)%hues.length];
    return '--shop-paper:'+light+';--shop-ink:'+dark;
  }

  function open(dialog,topBar,refresh,initialId,actions){
    const body=dialog.querySelector('#guide-content');
    const sealed=window.WikiPackMarket;
    let displayed='';
    const editions=merch.editions;
    const topics=[...new Set(editions.map(pack=>merch.topic(pack)))].sort();
    const bag=()=>engine.state.pocket;
    let topic='',query='',limit=12,scroll=0,browseFormat=1,format=1,processing=false;
    let records=[],map=new Map(),subjectCount=0;
    const search=window.OddPackSearch;
    const tags=window.OddArticleSearchTags;
    const verifiedTags=tags && Object.keys(tags).length ? tags : null;
    let matchById=new Map();
    const missing=id=>!filed.has(id);
    let filed=new Set();
    function inventory(){
      engine.stock();
      filed=new Set(window.ODD_CARDS.filter(c=>engine.owned(c.id)).map(c=>c.canonicalId||c.id));
      subjectCount=filed.size;
      const mounted=new Set(engine.poolFor(bag().equipped).map(c=>c.id));
      records=editions.map(pack=>{
        const pool=engine.poolFor(pack.id);
        const unfiled=pool.filter(card=>missing(card.id));
        const newGround=unfiled.filter(card=>!mounted.has(card.id)).length;
        const level=window.OddPocket.unlockAt[pack.id]||0;
        const available=bag().unlocked.includes(pack.id)||subjectCount>=level;
        return {pack,pool,missing:unfiled.length,newGround,level,available,topic:merch.topic(pack),
          samples:(unfiled.length?unfiled:pool).slice(0,3).map(c=>c.article||c.title),
          fields:search.fields(pack,merch.members(pack),merch.topic(pack)), subjects:pool.map(search.subject)};
      });
      map=new Map(records.map(row=>[row.pack.id,row]));
    }
    function ranked(rows){
      return rows.slice().sort((a,b)=>Number(b.available)-Number(a.available)||
        b.newGround/b.pool.length-a.newGround/a.pool.length||
        b.missing/b.pool.length-a.missing/a.pool.length||
        (a.pack.seconds||60)-(b.pack.seconds||60)||
        exchange.buyPrice(a.pack)-exchange.buyPrice(b.pack)||a.pack.title.localeCompare(b.pack.title));
    }
    function varied(rows){
      const groups=new Map();
      for(const row of rows){if(!groups.has(row.topic))groups.set(row.topic,[]);groups.get(row.topic).push(row);}
      const order=[];
      for(let round=0;order.length<rows.length;round++)
        for(const group of groups.values())if(group[round])order.push(group[round]);
      return order;
    }
    function launchDialog(){
      if(!dialog.open)dialog.showModal();
      const close=body.querySelector('[data-close]');
      close.onclick=()=>dialog.close();
    }
    function bindChoices(parent){
      parent.querySelectorAll('[data-product]').forEach(button=>button.onclick=()=>{
        scroll=dialog.scrollTop;product(button.dataset.product);
      });
    }
    function pocketHtml(){
      const v=engine.stock(),n=window.OddPocket.nextUpgrade(bag());
      return '<details class="market-pocket"><summary>Your pocket · '+v.total+' / '+bag().capacity+' sealed</summary>'+
        (n?'<p>File '+n.requirement.toLocaleString()+' packs to unlock '+n.capacity+' slots. You’ve filed '+engine.state.packsOpened.toLocaleString()+'.</p><button type="button" class="btn btn-line" data-upgrade '+(engine.state.packsOpened<n.requirement?'disabled':'')+'>Upgrade to '+n.capacity+' slots</button>':'<p>All pocket upgrades collected.</p>')+'</details>';
    }
    function mast(browsing=false){
      return '<header class="store-head"><h2 '+(browsing?'id="guide-title"':'')+'>Booster shop</h2>'+
        '<div class="mx-wallet"><span>Game cash</span><strong>'+cash(engine.state.wallet.cents)+'</strong></div>'+
        '<button type="button" class="store-close" data-close aria-label="Close">×</button></header>';
    }
    function evidence(pack){
      const found=matchById.get(pack.id);
      if(!found) return '';
      if(!found.count) return '<span class="market-match">Matches this edition’s name or topic</span>';
      return '<span class="market-match" data-match-count="'+found.count+'"><b>'+found.count+' matching '+(found.count===1?'subject':'subjects')+'</b> · '+esc(found.matches.slice(0,3).join(' · '))+'</span>';
    }
    function packMarket(id='',tab='browse'){
      sealed.open({pack:id,tab,onClose:()=>{if(dialog.open)load(displayed);}});
    }
    function productCard(row){
      const {pack}=row;
      return `<button class="market-tile" type="button" data-product="${pack.id}" style="${ink(pack)}">
        <span class="market-plate">${browseFormat===20?displayBox(pack):wrap(pack)}<span class="market-rate">${browseFormat===20?'Save 15%':esc(time(pack))+' refill'}</span></span>
        <span class="market-caption"><small>${esc(row.topic)}</small><strong>${esc(pack.title)}</strong>
        ${evidence(pack)}<span class="market-drop">${esc(sealed.retailLabel(pack.id))}</span><span>${row.available ? row.missing+' of '+row.pool.length+' uncollected' : 'Unlock at '+row.level+' subjects'}</span>
        <b>${cash(exchange.buyPrice(pack,browseFormat))}${browseFormat===20?' / box':''}</b></span></button>`;
    }
    function grid(){
      const input=search.parse(query,verifiedTags);
      const needle=input.normalized;
      matchById=new Map();
      let rows=ranked(records.filter(row=>!topic||row.topic===topic));
      if(needle){
        rows=rows.filter(row=>{
          const result=search.match(row,input);
          if(result) matchById.set(row.pack.id,result);
          return Boolean(result);
        });
        rows.sort((a,b)=>search.compare(matchById.get(a.pack.id),matchById.get(b.pack.id),input));
      } else if(!topic) rows=varied(rows);
      const dest=body.querySelector('[data-listing]');
      const section=(title,items,detail='')=>'<div class="market-section"><h3>'+esc(title)+'</h3><span>'+esc(detail)+'</span></div><div class="market-grid">'+items.map(productCard).join('')+'</div>';
      const active=rows.filter(row=>sealed.offer(row.pack.id));
      if(needle || topic) {
        const other=rows.filter(row=>!sealed.offer(row.pack.id));
        dest.innerHTML=(active.length?section('In this rotation',active):'')+
          (other.length?section('Outside the shop rotation',other.slice(0,limit),'Check player listings'):'')+
          (other.length>limit?'<button class="market-more" type="button" data-more>Show more packs</button>':'')+
          (!rows.length?'<p>No packs match this search.</p>':'');
      } else {
        dest.innerHTML=['daily','weekly','monthly'].map(cadence=>{
          const items=active.filter(row=>sealed.offer(row.pack.id).cadence===cadence);
          return items.length?section(cadence[0].toUpperCase()+cadence.slice(1)+' packs',items,'Rotates '+sealed.reset(sealed.offer(items[0].pack.id).ends)):'';
        }).join('') || '<p>Refreshing the shop rotation…</p>';
        const pick=active.find(r=>r.available && sealed.offer(r.pack.id).left && r.newGround>0);
        const tile=pick && dest.querySelector('[data-product="'+pick.pack.id+'"]');
        if(tile){const tag=document.createElement('small');tag.textContent='Suggested';tag.title=pick.newGround+' missing subjects outside your mounted pack';tile.classList.add('shop-pick');tile.querySelector('.market-plate').append(tag);}
      }
      bindChoices(dest);
      dest.querySelector('[data-more]')?.addEventListener('click',()=>{const old=limit;limit+=12;grid();dest.querySelectorAll('.market-tile')[old]?.focus({preventScroll:true});});
    }
    function browse(focusId){
      displayed='';inventory();
      body.innerHTML=mast(true)+`<section class="market">
        <div class="market-aisle" role="group" aria-label="Shop by format">
          <button type="button" data-aisle="1" aria-pressed="${browseFormat===1}">Boosters</button>
          <button type="button" data-aisle="20" aria-pressed="${browseFormat===20}">Boxes <span>−15%</span></button>
          <button type="button" data-pack-market>Pack market</button>
          <button type="button" data-store-market>Card Marketplace</button>
        </div>
        <div class="market-search">
          <input type="search" aria-label="Search the shop" data-search placeholder="Pack or subject">
          <select aria-label="Topic" data-topic><option value="">All topics</option>${topics.map(t=>'<option>'+esc(t)+'</option>').join('')}</select>
        </div><div data-listing></div>${pocketHtml()}</section>`;
      launchDialog();
      const search=body.querySelector('[data-search]'),filter=body.querySelector('[data-topic]');
      search.value=query;filter.value=topic;
      search.oninput=()=>{query=search.value;limit=12;grid();};
      filter.onchange=()=>{topic=filter.value;limit=12;grid();};
      body.querySelector('[data-pack-market]').onclick=()=>packMarket();
      body.querySelector('[data-store-market]').onclick=()=>{scroll=dialog.scrollTop;window.WikiMarket.open(()=>{
        if(dialog.open){refresh();browse();body.querySelector('[data-store-market]')?.focus({preventScroll:true});}
      },null,false,id=>product(id));};
      body.querySelector('[data-upgrade]')?.addEventListener('click',()=>{if(engine.upgrade()){refresh();browse();body.querySelector('.market-pocket').open=true;}});
      body.querySelectorAll('[data-aisle]').forEach(button=>button.onclick=()=>{
        browseFormat=Number(button.dataset.aisle);
        for(const option of body.querySelectorAll('[data-aisle]'))option.setAttribute('aria-pressed',String(option===button));
        grid();
      });
      grid();dialog.scrollTop=scroll;
      if(focusId)body.querySelector('[data-product="'+focusId+'"]')?.focus({preventScroll:true});
    }
    function product(id,receipt='',preserve=false,justBought=false){
      const pack=merch.canonical(id);
      if(!pack||!map.has(pack.id)){browse();return;}
      displayed=pack.id;
      const row=map.get(pack.id), offer=sealed.offer(pack.id), available=offer?.left||0;
      const offers=sealed.liveListings(pack.id), lowest=offers[0]?.unit;
      if(!preserve)format=browseFormat;
      const v=engine.stock(),free=bag().capacity-v.total,unit=exchange.buyPrice(pack),price=exchange.buyPrice(pack,format);
      const box=exchange.buyPrice(pack,20),equipped=bag().equipped===pack.id;
      const locked=!row.available,needsMount=!pack.atlas&&!bag().unlocked.includes(pack.id);
      const blockers=[];
      if(!window.OddAccount.signedIn)blockers.push('Sign in to buy sealed packs.');
      if(offer && available<format)blockers.push('Only '+available+' packs remain in this drop.');
      if(locked)blockers.push('Collect '+row.level+' different subjects to unlock this wrapper.');
      else if(needsMount)blockers.push('Mount this original wrapper once to unlock purchases.');
      if(free<format)blockers.push('Needs '+format+' free pocket '+(format===1?'slot':'slots')+'. You have '+free+'.');
      if(engine.state.wallet.cents<price)blockers.push('You need '+cash(price-engine.state.wallet.cents)+' more in game cash.');
      body.innerHTML=mast()+`<section class="market market-product">
        <button type="button" class="market-back" data-back>← Browse boosters</button>
        <div class="market-detail"><div class="market-showcase ${format===20?'is-box':''}" style="${ink(pack)}">${format===20?displayBox(pack,'eager'):wrap(pack,'eager')}</div>
        <div class="market-info"><small>${esc(row.topic)}</small><h2 id="guide-title">${esc(pack.title)}</h2>
        ${pack.fixedPool?'<p>'+esc(pack.description)+'</p>':''}
        <p><strong>${row.missing} of ${row.pool.length}</strong> missing from your binder</p>
        <p class="market-samples">${pack.focusSet ? esc("Four cards from "+window.ODD_SETS.find(s=>s.id===pack.focusSet).title+" per booster.") : evidence(pack)||esc(row.samples.join(" · "))}</p>
        <button type="button" class="market-text" data-store-pool>View possible pulls</button>
        ${(v.stock[pack.id]||0)>0?'<button type="button" class="btn btn-line" data-held-pack>Go to sealed packs · '+v.stock[pack.id]+' owned</button>':''}
        <div class="market-mount"><span><strong>Free refill</strong>One pack every ${esc(time(pack))}</span><button type="button" data-equip="${pack.id}" ${(equipped||locked||!available)?'disabled':''}>${equipped?'Mounted':!available?'Off shelf':locked?'Locked':needsMount?'Unlock & mount':'Mount pack'}</button></div>
        </div></div><div class="market-checkout"><h3>${offer?'Buy sealed packs':'Out of rotation'}</h3>
        ${offer?'<p class="market-drop">'+esc(offer.cadence)+' drop · '+available+' packs left · rotates '+esc(sealed.reset(offer.ends))+'</p>':'<p>This wrapper is off the shop shelf. Check the pack market for sealed copies.</p>'}
        ${offer?`
        <div class="market-formats" role="group" aria-label="Choose booster quantity">
        <button type="button" data-qty="1" aria-pressed="${format===1}"><strong>Single booster</strong><span>7 cards</span><b>${cash(unit)}</b></button>
        <button type="button" data-qty="20" aria-pressed="${format===20}"><strong>Booster box</strong><span>20 packs · 15% off</span><b><s>${cash(unit*20)}</s> ${cash(box)}</b></button></div>
        <div class="market-buy"><span>${free} / ${bag().capacity} pocket slots free</span><button type="button" data-buy="${pack.id}" ${blockers.length?'disabled':''}>Buy ${format===20?'box':'booster'} · ${cash(price)}</button></div>
        <p class="market-help">${esc(blockers.join(' ')||'Purchased packs go straight to your shelf.')}</p>${window.OddAccount.signedIn?'':'<a class="btn btn-line" href="./player/?from=marketplace">Sign in to trade</a>'}`:''}
        <button type="button" class="exchange-door" data-player-offers>${lowest?'Player offers from '+cash(lowest):'Check pack market'} ↗</button>
        ${(v.stock[pack.id]||0)>0?'<button type="button" class="market-text" data-list-held>Sell sealed copies</button>':''}</div>
        <div class="market-purchase-result"><p class="market-receipt" role="status">${esc(receipt)}</p>${justBought?'<button type="button" class="btn btn-light" data-open-purchase>'+esc('Open '+pack.title)+'</button>':''}</div></section>`;
      launchDialog();
      body.querySelector('[data-player-offers]').onclick=()=>packMarket(pack.id);
      body.querySelector('[data-list-held]')?.addEventListener('click',()=>packMarket(pack.id,'sell'));
      const openPurchase=body.querySelector('[data-open-purchase]');
      if(openPurchase){
        openPurchase.onclick=()=>{dialog.close();actions.openPack(pack.id);};
        openPurchase.focus({preventScroll:true});
        openPurchase.scrollIntoView({block:'nearest'});
      }
      body.querySelector('[data-back]').onclick=()=>browse(pack.id);
      body.querySelector('[data-held-pack]')?.addEventListener('click',()=>{dialog.close();window.OddSelectPack(pack.id);});
      body.querySelector('[data-store-pool]').onclick=()=>{
        const top=dialog.scrollTop;window.OddPackRoom.openPool(pack,dialog,topBar);dialog.scrollTop=0;
        const back=body.querySelector('[data-close]');back.textContent='← Back to pack';back.className='btn btn-line';back.setAttribute('aria-label','Back to pack');back.onclick=()=>{product(pack.id,'',true);dialog.scrollTop=top;body.querySelector('[data-store-pool]').focus({preventScroll:true});};
      };
      body.querySelectorAll('[data-qty]').forEach(b=>b.onclick=()=>{format=Number(b.dataset.qty);product(pack.id,'',true);body.querySelector('[data-qty="'+format+'"]').focus({preventScroll:true});});
      body.querySelector('[data-equip]').onclick=()=>{
        if(processing)return;
        const ok=engine.equip(pack.id);refresh();inventory();
        product(pack.id,ok?pack.title+' mounted. Your refill timer is on the shelf.':'Unable to mount this pack.',true);
      };
      body.querySelector('[data-buy]')?.addEventListener('click',async event=>{
        if(processing)return;
        const clicked=event.currentTarget,count=format;
        processing=true;clicked.disabled=true;
        actions.prepareAudio();
        try{
          const ok=await engine.buy(pack.id,count);
          if(ok)actions.purchased(pack.id,count);
          await sealed.book();
          refresh();inventory();
          if(dialog.open&&body.contains(clicked))product(pack.id,ok?count+' sealed '+(count===1?'pack':'packs')+' added to your shelf.':'Purchase could not be completed. Check game cash and pocket space.',true,ok);
        }catch(err){try{await sealed.book();}catch{}if(dialog.open&&body.contains(clicked))product(pack.id,err.message||'Check your shelf before trying again.',true);}
        finally{processing=false;}
      });
      if(!preserve){dialog.scrollTop=0;const title=body.querySelector('#guide-title');title.tabIndex=-1;title.focus({preventScroll:true});}
    }
    const session=Symbol();dialog.packShop=session;
    let timer;
    async function load(id) {
      clearTimeout(timer);
      if(!dialog.open || dialog.packShop!==session)return;
      try {
        const current=await sealed.book();
        if(!dialog.open||dialog.packShop!==session)return;
        if(id){inventory();product(id);}else browse();
        const next=Math.min(...current.retail.map(r=>r.ends));
        timer=setTimeout(()=>{if(body.querySelector('.market'))load(displayed);},Math.max(1000,next-Date.now()+250));
      }catch{
        if(!dialog.open||dialog.packShop!==session)return;
        body.innerHTML=topBar('Pack store')+'<section class="market"><h2 id="guide-title">Booster shop</h2><p>The shop could not load its stock.</p><button class="btn btn-line" data-retry>Try again</button></section>';
        launchDialog();body.querySelector('[data-retry]').onclick=()=>load(id);
      }
    }
    body.innerHTML=topBar('Pack store')+'<section class="market"><h2 id="guide-title">Booster shop</h2><p role="status">Loading this rotation…</p></section>';
    launchDialog();dialog.addEventListener('close',()=>clearTimeout(timer),{once:true});load(initialId);
  }
  window.OddStore={open};
})();
