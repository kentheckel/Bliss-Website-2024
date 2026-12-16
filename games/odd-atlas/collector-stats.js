(() => {
  'use strict';

  const number = n => n.toLocaleString('en-US');
  const currency = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
  const cash = cents => currency.format(cents/100);
  const sum = rows => rows.reduce((total,n)=>total+n,0);
  const bump = (map,key,n=1) => map.set(key,(map.get(key)||0)+n);
  const by = field => (a,b) => b[field]-a[field] || a.title.localeCompare(b.title);
  const totalCopies = holding => sum(window.OddExchange.finishes.map(f=>holding[f]||0));
  const el = (tag,cls,text) => {
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(text!=null)n.textContent=text;
    return n;
  };
  const button = (cls,label,action) => {
    const b=el('button',cls,label); b.type='button'; b.onclick=action; return b;
  };

  // Reconstruct a lower bound for pre-counter saves. Serial stamps give a UTC
  // day and a wrapper code, never a pack ticket. Seven distinct original pulls
  // prove one opening. A later buyer must not inherit the seller's openings.
  function packRanks(state,book,serials){
    const engine=window.OddEngine, known=new Map(Object.entries(state.wallet.openedByType||{}));
    for(let act=1;act<=3;act++){
      if(state.story['niWrapper'+act]?.filed)known.set('oa-campaign-'+act,1);
    }
    if(serials && sum([...known.values()])<state.packsOpened){
      const firstSale=new Map(), stamps=new Map(), recovered=new Map();
      for(const sale of book?.sales||[]){
        if(sale.seller!==book.profile && sale.buyer!==book.profile)continue;
        const old=firstSale.get(sale.serial);
        if(!old || sale.id<old.id)firstSale.set(sale.serial,sale);
      }
      for(const [serial,sale] of firstSale){
        if(sale.seller===book.profile)serials.add(serial);
        else serials.delete(serial);
      }
      for(const serial of serials){
        if(/^p[a-z0-9]{19}(z[a-z0-9]+)?$/.test(serial))bump(stamps,serial.slice(0,8));
      }
      for(const origins of [state.wallet.localOrigins,book?.buybacks?.origins]){
        for(const [stamp,n] of Object.entries(origins||{}))bump(stamps,stamp,n);
      }
      for(const [stamp,n] of stamps){
        const pack=engine.packFromStamp(stamp);
        if(pack && n>=7)bump(recovered,pack.id,Math.floor(n/7));
      }
      // Current packs have both a counter and serials. Never add the two.
      const combined=new Map(known);
      for(const [id,n] of recovered)combined.set(id,Math.max(n,known.get(id)||0));
      if(sum([...combined.values()])<=state.packsOpened){
        for(const [id,n] of combined)known.set(id,n);
      }
    }
    const rows=new Map();
    for(const [id,n] of known){
      const pack=window.OddMerch.canonical(id)||engine.gear.pack(id);
      const key=pack?.id||id,act=id.slice(-1);
      if(!rows.has(key))rows.set(key,{title:pack?.title||'Act '+act+' pack',
        art:pack?.art||'campaign-art/wrapper-'+act+'.svg',count:0});
      rows.get(key).count+=n;
    }
    return [...rows.values()].sort(by('count'));
  }

  // Every acquired copy is in the binder, held for a listing or auction, or
  // sold. Count each disposition once, across all finishes of the same article.
  function report(state,cardById,book){
    const subjects=new Map(), wallet=state.wallet;
    const verified=!window.OddAccount.signedIn || !!book;
    const serials=verified && state.packsOpened>sum(Object.values(wallet.openedByType||{})) ? new Set() : null;
    const rowFor=id=>{
      const card=cardById(id);
      const key=card ? window.OACampaignCollection.subjectKey(card) : id;
      if(!subjects.has(key))subjects.set(key,{card,title:card?.title||id,owned:0,held:0,sold:0,cents:0,best:0});
      return subjects.get(key);
    };
    let owned=0,held=0,market=0,shop=0,marketCash=0,shopCash=0,bought=0,spent=0;
    for(const [id,holding] of Object.entries(state.collection)){
      const n=totalCopies(holding);
      if(!n)continue;
      owned+=n;
      rowFor(id).owned+=n;
      if(serials)for(const group of Object.values(holding.serials||{}))for(const serial of group)serials.add(serial);
    }
    function hold(copy){
      held++; rowFor(copy.subject).held++; serials?.add(copy.serial);
    }
    for(const l of book?.listings||[])if(l.mine)hold(l);
    for(const a of book?.auctions||[])if(a.collect || (a.mine && !a.closed))hold(a);
    function sale(id,copies,cents,best){
      const row=rowFor(id);
      row.sold+=copies; row.cents+=cents; row.best=Math.max(row.best,best);
    }
    for(const s of book?.sales||[]){
      if(s.seller===book.profile){
        market++; marketCash+=s.price; sale(s.subject,1,s.price,s.price);
      }
      if(s.buyer===book.profile){bought++; spent+=s.price;}
    }
    for(const source of [wallet.localBuybacks,book?.buybacks?.cards]){
      for(const [id,r] of Object.entries(source||{})){
        shop+=r.copies; shopCash+=r.cents; sale(id,r.copies,r.cents,r.best);
      }
    }
    const cards=[...subjects.values()];
    for(const row of cards)row.count=row.owned+row.held+row.sold;
    cards.sort(by('count'));
    const sales=cards.filter(c=>c.sold).sort(by('cents'));
    const packs=packRanks(state,book,serials);
    const editions=Object.entries(state.pulledEditions).filter(([,n])=>n>0)
      .map(([title,count])=>({title,count})).sort(by('count'));
    const honors=Object.values(wallet.deckHonors||{});
    const periods={daily:structuredClone(wallet.daily),weekly:structuredClone(wallet.weekly),monthly:structuredClone(wallet.monthly)};
    window.OddExchange.roll(periods);
    return {cards,packs,sales,editions,owned,held,bought,spent,market,shop,marketCash,shopCash,
      earned:marketCash+shopCash,sold:market+shop,highest:sales.slice().sort(by('best'))[0],
      decks:honors.length,rewards:sum(honors.map(h=>h.cents)),unique:cards.filter(c=>c.owned).length,
      collected:owned+held+market+shop,opened:state.packsOpened,identified:sum(packs.map(p=>p.count)),periods,
      verified,partial:!!book && !book.buybacks};
  }

  function facts(...pairs){
    const box=el('dl','cs-facts');
    for(const [label,value] of pairs){
      const pair=el('div');
      pair.append(el('dt','',label),el('dd','',typeof value==='number'?number(value):value));
      box.append(pair);
    }
    return box;
  }
  function art(row){
    if(row?.art){
      const img=el('img','cs-wrapper');
      img.alt='';img.loading='lazy';img.src=row.art;
      img.onerror=()=>{img.onerror=null;img.src='assets/pack-wikitcg.svg';};
      return img;
    }
    return window.WikiDeckGallery.cover(row.card,row.title);
  }
  function record(label,row,value,tab,change){
    const item=button('cs-record',null,()=>change(tab));
    const name=el('span','cs-name');
    name.append(el('small','',label),el('strong','',row.title));
    const arrow=el('span','cs-chevron','›'); arrow.ariaHidden='true';
    item.append(art(row),name,el('b','',value),arrow);
    return item;
  }
  const note=text=>el('p','cs-note',text);
  const heading=text=>el('h3','',text);

  function rankings(parent,choices,initial){
    const tools=el('div','cs-tools'), select=el('select'), search=el('input');
    for(const [key,opt] of Object.entries(choices))select.add(new Option(opt.label,key));
    select.setAttribute('aria-label','Rank by');
    select.value=initial;
    search.type='search'; search.placeholder='Search rankings';search.setAttribute('aria-label',search.placeholder);
    const list=el('ol','cs-list'), caption=note(''), empty=note('No matches.');
    const more=button('cs-more','Show more',()=>draw(true));
    if(Object.keys(choices).length>1)tools.append(select);
    tools.append(search);
    parent.append(tools,caption,list,empty,more);
    function draw(append=false){
      const {rows,field,format,detail,hint}=choices[select.value];
      const q=search.value.trim().toLowerCase();
      if(!append)list.replaceChildren();
      const start=list.children.length;
      let found=0,rank=0;
      caption.textContent=hint;
      for(let i=0;i<rows.length;i++){
        const row=rows[i], value=row[field];
        if(!i||value!==rows[i-1][field])rank=i+1;
        if(q&&!row.title.toLowerCase().includes(q))continue;
        if(found++<start)continue;
        if(found>start+30)break;
        const entry=el('li',rank===1?'cs-first':''), label=el('div','cs-name');
        entry.tabIndex=-1;
        entry.append(el('span','cs-rank',number(rank)));
        if(row.card||row.art)entry.append(art(row));
        const bar=el('span','cs-bar');
        bar.style.setProperty('--share',100*value/rows[0][field]+'%');
        label.append(el('strong','',row.title),bar);
        if(detail)label.append(el('small','',detail(row)));
        entry.append(label,el('b','',(format||number)(value)));
        list.append(entry);
      }
      empty.hidden=found!==0;
      more.hidden=found<=list.children.length;
      if(append)list.children[start]?.focus({preventScroll:true});
    }
    search.oninput=()=>draw();
    select.onchange=()=>{search.value='';draw();};
    draw();
  }

  function render(body,page,r,change,retry,loading){
    const current=r.verified;
    const coverage=number(r.identified)+' of '+number(r.opened)+' packs identified by type. Older packs without enough matching prints stay in the total.';
    body.replaceChildren();
    if(!current){
      const warning=el('div','cs-warning');
      warning.append(note(loading?'Checking your sales…':'Showing this binder only. Connect to see your sales and listed cards.'));
      if(!loading)warning.append(button('cs-retry','Retry',retry));
      body.append(warning);
    }else if(r.partial)body.append(note('Shop history is unavailable. Sales totals cover the marketplace and any saved guest sales.'));
    if(page==='Overview'){
      body.append(facts(['Packs opened',r.opened],['In binder',r.owned],
        [r.partial?'Recorded sales':'Cards sold',current?r.sold:'—'],['Decks completed',r.decks]));
      const best=r.cards[0], pack=r.packs[0], high=r.highest;
      body.append(heading('Personal records'));
      if(best)body.append(record(current?'Most collected':'Most in binder',best,'×'+number(best.count),'Cards',change));
      if(pack)body.append(record('Most opened',pack,'×'+number(pack.count),'Packs',change));
      if(high&&current)body.append(record('Highest sale',high,cash(high.best),'Sales',change));
      if(!best&&!pack)body.append(note('Open a pack to start your records.'));
      if(r.opened>r.identified)body.append(note(coverage));
      body.append(heading('Collection'),facts(['Unique articles',r.unique],['Deck rewards',cash(r.rewards)],
        ['Cards collected',current? r.collected:'—'],['Sale proceeds',current?cash(r.earned):'—']));
    }else if(page==='Cards'){
      body.append(facts(['In binder',r.owned],['Unique articles',r.unique],
        ['Held in market',current?r.held:'—'],['Cards collected',current?r.collected:'—']));
      if(!r.cards.length){body.append(note('Your cards will appear here after your first pack.'));return;}
      body.append(heading('Card rankings'));
      const choices={
        collected:{label:'Most collected',rows:r.cards,field:'count',
          detail:c=>number(c.owned)+' in binder'+(c.held?' · '+number(c.held)+' held':'')+(c.sold?' · '+number(c.sold)+' sold':''),
          hint:'Counts each copy you acquired, including purchases, rewards and copies you sold. All editions of an article count together.'},
        binder:{label:'Most in binder',rows:r.cards.filter(c=>c.owned).sort(by('owned')),field:'owned',
          hint:'All editions currently in your binder, combined by article.'}
      };
      if(!current)delete choices.collected;
      rankings(body,choices,current?'collected':'binder');
    }else if(page==='Packs'){
      const {daily,weekly,monthly}=r.periods;
      body.append(facts(['All openings',r.opened],['Today',daily.packs],['This week',weekly.packs],['This month',monthly.packs]));
      body.append(heading('Pack rankings'));
      if(r.opened>r.identified)body.append(note(coverage));
      const choices={
        types:{label:'Most opened',field:'count',rows:r.packs,
          hint:'Openings by pack type. Collector’s Editions count separately.'},
        editions:{label:'Editions pulled',field:'count',rows:r.editions,
          hint:'Recorded pulls by edition. Selling a card keeps its pull in this count.'}
      };
      if(!r.packs.length)delete choices.types;
      if(!r.editions.length)delete choices.editions;
      if(Object.keys(choices).length)rankings(body,choices,r.packs.length?'types':'editions');
      else body.append(note('Your next pack will start the rankings.'));
    }else if(current){
      body.append(facts(['Cards sold',r.sold],['Game cash earned',cash(r.earned)],
        ['Marketplace',number(r.market)+' · '+cash(r.marketCash)],['Shop buybacks',r.partial?'—':number(r.shop)+' · '+cash(r.shopCash)]));
      if(r.sales.length){
        body.append(heading('Sales by card'));
        const desc=c=>number(c.sold)+' sold · '+cash(c.cents)+' total';
        rankings(body,{
          best:{label:'Highest sale',rows:r.sales.slice().sort(by('best')),field:'best',format:cash,detail:desc,
            hint:'Your highest price for one copy of each article.'},
          sold:{label:'Most sold',rows:r.sales.slice().sort(by('sold')),field:'sold',detail:c=>cash(c.cents)+' total',
            hint:'Completed sales, including auctions. Active listings stay out of the count.'},
          total:{label:'Most earned',rows:r.sales,field:'cents',format:cash,detail:c=>number(c.sold)+' sold',
            hint:'Total game cash earned per article, including unclaimed proceeds.'}
        },'best');
      }else body.append(note('No completed sales yet. A listing counts once the card sells.'));
      if(window.OddAccount.signedIn)body.append(heading('Marketplace purchases'),facts(['Cards bought',r.bought],['Game cash spent',cash(r.spent)]));
    }
  }

  function summary(state,cardById){
    let book=null, dialog=null, page='Overview', loading=false, request=0, stats;
    const open=button('cs-summary',null,show);
    open.setAttribute('aria-haspopup','dialog');
    const cells=['Packs opened','In binder','Cards sold'].map(label=>{
      const cell=el('span'), n=el('b');
      cell.append(n,el('small','',label)); open.append(cell); return n;
    });
    open.append(el('span','cs-link','My stats ›'));
    function paint(){
      const local=sum(Object.values(state.wallet.localBuybacks||{}).map(r=>r.copies));
      const sold=local+sum(Object.values(book?.buybacks?.cards||{}).map(r=>r.copies))+
        (book?.sales||[]).reduce((n,s)=>n+(s.seller===book.profile?1:0),0);
      cells[0].textContent=number(state.packsOpened);
      cells[1].textContent=number(sum(Object.values(state.collection).map(totalCopies)));
      cells[2].textContent=window.OddAccount.signedIn&&!book?(loading?'…':'—'):number(sold);
      cells[2].nextSibling.textContent=book&&!book.buybacks?'Known sales':'Cards sold';
    }
    function draw(){
      if(!dialog?.open)return;
      const body=dialog.querySelector('.cs-body');
      for(const b of dialog.querySelectorAll('nav button'))b.setAttribute('aria-pressed',String(page===b.textContent));
      stats??=report(state,cardById,book);
      render(body,page,stats,change,()=>refresh(false),loading);
      body.scrollTop=0;
    }
    function change(next){
      page=next;
      draw();
      dialog.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    }
    function show(){
      if(dialog?.open)return;
      page='Overview';
      const d=dialog=el('dialog','cs-dialog'), head=el('header'), nav=el('nav');
      d.setAttribute('aria-label','My stats');
      nav.setAttribute('aria-label','Stat categories');
      const close=button('cs-close','×',()=>d.close());
      close.setAttribute('aria-label','Close stats');
      head.append(el('h2','','My stats'),close);
      for(const label of ['Overview','Cards','Packs','Sales'])nav.append(button('',label,()=>change(label)));
      const body=el('section','cs-body');body.tabIndex=0;
      d.append(head,nav,body);
      d.addEventListener('close',()=>{
        d.remove();
        if(dialog===d){dialog=null;stats=null;}
        if(open.isConnected)open.focus({preventScroll:true});
      },{once:true});
      document.body.append(d);d.showModal();
      draw();
      if(window.OddAccount.signedIn)refresh(true,true);
    }
    async function refresh(cached=true,opening=false){
      const token=++request;
      if(!opening)stats=null;
      loading=window.OddAccount.signedIn;
      paint(); if(!loading){draw();return;}
      if(!book)draw();
      try{
        const latest=await window.WikiMarket.book(cached);
        if(!latest.profile||!Array.isArray(latest.sales))throw Error('No account history');
        if(token!==request)return;
        if(opening && book===latest){loading=false;return;}
        book=latest;
      }catch{
        if(token!==request)return;
        book=null;
      }
      loading=false;stats=null;
      if(open.isConnected){paint();draw();}
    }
    window.addEventListener('hashchange',()=>dialog?.close(),{once:true});
    return {button:open,refresh};
  }

  window.WikiStats={summary};
})();
