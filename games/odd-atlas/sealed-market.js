(() => {
  'use strict';
  const cash = n => window.OddExchange.cash(n);
  const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const packs = new Map(window.ODD_PACKS.map(p=>[p.id,p]));
  let latest, pending;
  async function book() {
    if (!pending) pending = fetch('/api/odd-market?op=packs',{cache:'no-store',credentials:'same-origin'})
      .then(async response => {
        const data=await response.json();
        if (!response.ok || !Array.isArray(data.retail) || !Array.isArray(data.listings)) throw Error('Pack market unavailable. Try refreshing.');
        latest=data;
        return data;
      }).finally(()=>{pending=null;});
    return pending;
  }
  function offer(id) { return latest?.retail.find(r=>r.pack===id && r.ends>Date.now()); }
  function liveListings(id) { return (latest?.listings||[]).filter(l=>l.pack===id); }
  const reset = ends => new Date(ends).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  const supply = rows => rows.reduce((n,r)=>n+r.qty,0);
  function retailLabel(id) {
    const r=offer(id);
    return r ? (r.left?r.cadence+' drop · '+r.left+' left':'Sold out') : 'Out of rotation';
  }
  function open({pack='',tab='browse',onClose}={}) {
    const d=document.createElement('dialog');
    d.className='guide-dlg counter-dlg collector-market-room sealed-market';
    d.setAttribute('aria-labelledby','sealed-market-title');
    d.innerHTML='<header class="mx-mast"><div class="mx-brand"><h1 id="sealed-market-title">Pack market</h1></div><span class="sealed-wallet"></span><button type="button" class="btn btn-line" data-exit>Close</button></header>'+
      '<div class="sealed-body"><nav class="market-aisle" aria-label="Pack market"><button data-tab="browse">Buy packs</button><button data-tab="sell">Sell packs</button><button data-tab="mine">My listings</button></nav><p role="status" class="sealed-notice"></p><section data-panel></section></div>';
    const panel=d.querySelector('[data-panel]'), status=d.querySelector('[role=status]');
    let data, query='',selected=pack, busy=false,turn=0;
    document.body.append(d); d.showModal();
    d.querySelector('[data-exit]').onclick=()=>{if(!busy)d.close();};
    d.addEventListener('cancel',ev=>{if(busy)ev.preventDefault();});
    d.addEventListener('close',()=>{d.remove();onClose?.();},{once:true});
    const signed=()=>window.OddAccount.signedIn;
    const signLink='<a class="btn btn-light" href="./player/?from=marketplace">Sign in to trade</a>';
    const wallet=()=>window.OddEngine.state.wallet.cents;
    const free=()=>window.OddEngine.state.pocket.capacity-window.OddEngine.stock().total;
    const wrap=p=>'<img src="./'+esc(p.art)+'" alt="" loading="lazy">';
    const listings=id=>data.listings.filter(r=>r.pack===id);
    const summary=id=>{
      const rows=listings(id), p=packs.get(id);
      return [retailLabel(id)+' · retail '+cash(window.OddExchange.buyPrice(p)),
        rows.length?supply(rows)+' listed from '+cash(rows[0].unit):'No player listings',
        data.lastSales[id]?'Last sold '+cash(data.lastSales[id]):''].filter(Boolean).join(' · ');
    };
    async function reload(message='') {
      const version=++turn;
      try {const next=await book();if(!d.open||version!==turn)return;data=next;status.textContent=message;paint();}
      catch(err){if(!d.open||version!==turn)return;status.textContent=[message,err.message].filter(Boolean).join(' ');panel.innerHTML='<button class="btn btn-line" data-reload>Refresh market</button>';panel.querySelector('button').onclick=()=>reload();}
    }
    async function submit(action,input,message) {
      if(busy)return;
      busy=true;d.inert=true;
      try {await window.OddAccount.trade(action,input); if(action==='packList'){tab='mine';selected='';} await reload(message);}
      catch(err){await reload(err.message);}
      finally {busy=false;d.inert=false;}
    }
    function row(p,detail,button,attrs) {
      return '<article class="sealed-row">'+wrap(p)+'<div><h3>'+esc(p.title)+'</h3><p>'+esc(detail)+'</p></div><button class="btn btn-line" '+attrs+'>'+esc(button)+'</button></article>';
    }
    function drawBrowse(target) {
      const grouped=new Map();
      for(const l of data.listings) {
        const p=packs.get(l.pack);
        if(!p || selected && p.id!==selected || !p.title.toLowerCase().includes(query.toLowerCase().trim()))continue;
        if(!grouped.has(p.id))grouped.set(p.id,[]);
        grouped.get(p.id).push(l);
      }
      target.innerHTML=[...grouped].map(([id,rows])=>row(packs.get(id),
        supply(rows)+' sealed · from '+cash(rows[0].unit)+' each · '+retailLabel(id),'View offers','data-offers="'+esc(id)+'"')).join('') ||
        '<p class="sealed-empty">'+(selected?'Nobody has listed this pack yet.':'No matching packs are listed.')+'</p>';
      for(const b of target.querySelectorAll('[data-offers]'))b.onclick=()=>showOffers(b.dataset.offers);
    }
    function showOffers(id) {
      const p=packs.get(id), rows=listings(id);
      panel.innerHTML='<button class="market-back" data-back>← All pack listings</button><h2>'+esc(p.title)+'</h2><p>'+esc(summary(id))+'</p>'+
        rows.map(l=>row(p,l.qty+' available · '+cash(l.unit)+' each', l.mine?'Your listing':'Buy packs','data-lot="'+esc(l.lot)+'"')).join('');
      panel.querySelector('[data-back]').onclick=()=>{selected='';paint();};
      for(const b of panel.querySelectorAll('[data-lot]'))b.onclick=()=>tradeForm(data.listings.find(l=>l.lot===b.dataset.lot));
    }
    function tradeForm(l) {
      const p=packs.get(l.pack), action=l.mine?'packWithdraw':'packBuy';
      const limit=Math.min(free(),l.qty,l.mine?Infinity:Math.floor(wallet()/l.unit));
      panel.innerHTML='<button class="market-back" data-back>← Listings</button><div class="sealed-detail">'+wrap(p)+'<div><h2>'+esc(p.title)+'</h2><p>'+l.qty+' available · '+cash(l.unit)+' each</p><p>'+free()+' free shelf slots</p></div></div>'+
        (!signed()?signLink:limit<1?'<p>'+(!free()?'Open a pack to make room on your shelf.':'You need more game cash.')+'</p>':
          '<form><label>Quantity<input type="number" name="qty" min="1" max="'+limit+'" step="1" value="1" required></label><button class="btn btn-light"></button></form>');
      panel.querySelector('[data-back]').onclick=paint;
      const form=panel.querySelector('form'); if(!form)return;
      const update=()=>{const qty=form.qty.valueAsNumber;form.querySelector('button').textContent=l.mine?'Return '+(qty||0)+' to shelf':'Buy '+(qty||0)+' · '+cash((qty||0)*l.unit);};
      form.oninput=update;update();
      form.onsubmit=ev=>{ev.preventDefault();const qty=form.qty.valueAsNumber;submit(action,{lot:l.lot,pack:l.pack,qty,unit:l.unit},qty+' sealed '+(qty===1?'pack':'packs')+' added to your shelf.');};
    }
    function drawSell() {
      const held=Object.entries(window.OddEngine.stock().stock).filter(([id,n])=>n>0&&packs.has(id)).sort(([a],[b])=>packs.get(a).title.localeCompare(packs.get(b).title));
      if(!held.length){panel.innerHTML='<h2>Sell sealed packs</h2><p>Your pack shelf is empty.</p>';return;}
      if(!held.some(([id])=>id===selected))selected=held[0][0];
      const p=packs.get(selected), rows=listings(selected), heldCount=held.find(([id])=>id===selected)[1];
      const suggested=rows[0]?.unit||data.lastSales[selected]||window.OddExchange.buyPrice(p);
      panel.innerHTML='<h2>Sell sealed packs</h2><label>From your shelf<select data-picker>'+held.map(([id,n])=>'<option value="'+esc(id)+'" '+(id===selected?'selected':'')+'>'+esc(packs.get(id).title)+' ×'+n+'</option>').join('')+'</select></label>'+
        '<div class="sealed-detail">'+wrap(p)+'<div><h3>'+esc(p.title)+'</h3><p>'+esc(summary(selected))+'</p></div></div>'+
        '<form><label>Packs to list<input type="number" name="qty" value="'+heldCount+'" min="1" max="'+heldCount+'" step="1" required></label>'+
        '<label>Game dollars per pack<input type="number" name="price" value="'+(suggested/100).toFixed(2)+'" min="0.01" max="100000" step=".01" required></label>'+
        '<p class="sealed-estimate"></p><button class="btn btn-light">List packs</button></form>';
      panel.querySelector('[data-picker]').onchange=ev=>{selected=ev.target.value;drawSell();};
      const form=panel.querySelector('form');
      const values=()=>({pack:selected,qty:form.qty.valueAsNumber,unit:Math.round(form.price.valueAsNumber*100)});
      const update=()=>{const {qty,unit}=values();form.querySelector('p').textContent=form.checkValidity()?'If all sell, you receive '+cash(qty*unit)+'. Buyers can buy any quantity.':'';};
      form.oninput=update;update();
      form.onsubmit=ev=>{ev.preventDefault();const input=values();submit('packList',input,'Listed '+input.qty+' sealed at '+cash(input.unit)+' each.');};
    }
    function paint() {
      d.querySelector('.sealed-wallet').textContent=cash(wallet());
      for(const b of d.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',String(b.dataset.tab===tab));
      if(!data)return;
      if(tab!=='browse'&&!signed()){panel.innerHTML='<p>Sign in to sell packs and collect proceeds.</p>'+signLink;return;}
      if(tab==='sell'){drawSell();return;}
      if(tab==='mine'){
        const mine=data.listings.filter(r=>r.mine&&packs.has(r.pack));
        panel.innerHTML='<h2>My pack listings</h2>'+(data.proceeds?'<button class="btn btn-light" data-claim>Collect market proceeds · '+cash(data.proceeds)+'</button>':'')+
          (mine.map(r=>row(packs.get(r.pack),r.qty+' remaining · '+cash(r.unit)+' each','Withdraw','data-withdraw="'+esc(r.lot)+'"')).join('')||'<p>You have no active pack listings.</p>');
        for(const b of panel.querySelectorAll('[data-withdraw]'))b.onclick=()=>tradeForm(mine.find(r=>r.lot===b.dataset.withdraw));
        panel.querySelector('[data-claim]')?.addEventListener('click',()=>submit('claim',{},'Market proceeds added to your game balance.'));
        return;
      }
      panel.innerHTML='<h2>'+(selected?esc(packs.get(selected)?.title||selected):'Sealed packs for sale')+'</h2>'+
        (selected?'<button class="market-back" data-clear>Show all packs</button>':'<label>Find a pack<input type="search" placeholder="Pack name"></label>')+'<div data-results></div>';
      const dest=panel.querySelector('[data-results]');drawBrowse(dest);
      const search=panel.querySelector('input');if(search){search.value=query;search.oninput=()=>{query=search.value;drawBrowse(dest);};}
      panel.querySelector('[data-clear]')?.addEventListener('click',()=>{selected='';query='';paint();});
    }
    for(const b of d.querySelectorAll('[data-tab]'))b.onclick=()=>{if(busy)return;tab=b.dataset.tab;selected='';query='';status.textContent='';paint();};
    status.textContent='Loading pack listings…';paint();reload();
  }
  window.WikiPackMarket={book,offer,liveListings,retailLabel,reset,open};
})();
