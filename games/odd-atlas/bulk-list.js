// A draft stays in this marketplace window. Nothing is listed until confirmation.
(() => {
  'use strict';
  const pageSize=24, maxAsk=10000000;
  const number=n=>n.toLocaleString('en-US');
  const prints=n=>number(n)+(n===1?' print':' prints');
  const currency=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
  const money=cents=>currency.format(cents/100);
  const percent=n=>(n>0?'+':'')+n+'%';
  function createDraft(){
    return {scope:'extras',adjustment:0,bonus:0,manual:new Map(),excluded:new Set(),seen:new Set(),
      query:'',filter:'',sort:'variety',page:0,rulesOpen:false,filtersOpen:false};
  }
  function includeNewCopies(draft,copies){
    // After hand-picking a batch, keep newly eligible prints out until selected.
    const handPicked=draft.excluded.size>0;
    for(const {serial} of copies){
      if(handPicked&&!draft.seen.has(serial))draft.excluded.add(serial);
      draft.seen.add(serial);
    }
  }
  function automatic(row,draft){
    // Both percentages use the original guide price. Round only once, in cents.
    const rate=100+draft.adjustment+(row.special?draft.bonus:0);
    return Math.max(1,Math.min(maxAsk,Math.round(row.market*rate/100)));
  }
  function askingPrice(row,draft){
    const text=draft.manual.get(row.copy.serial);
    if(text===undefined)return automatic(row,draft);
    if(!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(text))return null;
    const cents=Math.round(Number(text)*100);
    return cents>=1&&cents<=maxAsk?cents:null;
  }
  function totals(rows,draft){
    let count=0,total=0,special=0,custom=0,invalid=0,buyback=0,qualifying=0;
    for(const row of rows){
      if(draft.excluded.has(row.copy.serial))continue;
      count++;
      if(row.special)special++;
      if(row.buyback){qualifying++;buyback+=row.buyback;}
      if(draft.manual.has(row.copy.serial))custom++;
      const ask=askingPrice(row,draft);
      if(ask===null)invalid++;
      else total+=ask;
    }
    return {count,total,special,custom,invalid,buyback,qualifying};
  }
  function listings(rows,draft){
    const copies=[];
    for(const row of rows){
      const {subject,finish,serial}=row.copy;
      if(draft.excluded.has(serial))continue;
      const ask=askingPrice(row,draft);
      if(ask===null)return [];
      copies.push({subject,finish,serial,ask});
    }
    return copies;
  }

  function draw({section,draft,cards,node,btn,face,unit,suggestedPrice,submit,filedPrints}){
    const binder=window.OddBinder,protection=window.WikiBinderSales;
    const panel=node('div',null,'bl-layout'),settings=node('aside',null,'bl-settings');
    const main=node('div',null,'bl-main'),tools=node('div',null,'bl-tools'),grid=node('div',null,'bl-grid');
    const checkout=node('div',null,'bl-checkout');
    const selected=row=>!draft.excluded.has(row.copy.serial);
    let rows=[],matches=[],visible=[];
    function dropdown(label,options,value,onChange){
      const menu=node('select');
      menu.setAttribute('aria-label',label);
      for(const [id,name] of options)menu.add(new Option(name,id,false,id===value));
      menu.onchange=()=>onChange(menu.value);
      return menu;
    }
    function resetPage(){draft.page=0;renderPage();}
    function collect(){
      const plan=protection.listingPlan(cards,draft.scope);
      includeNewCopies(draft,plan.allowed);
      rows=plan.allowed.map(copy=>{
        const card=cards.get(copy.subject),print={card,kind:copy.finish,grade:copy.grade,serial:copy.serial};
        const {terms,special}=binder.printSearch.describePrint(print);
        return {copy,title:card.title,edition:binder.editionLabel(print),terms,special,
          market:suggestedPrice(copy).center,buyback:plan.redeemable.has(copy.serial)?unit(card,copy.finish):0};
      });
      // Lead with one valuable print of each subject, even in a large run of duplicates.
      const ranks=new Map();
      rows.sort((a,b)=>b.market-a.market);
      for(const row of rows){
        row.rank=ranks.get(row.copy.subject)||0;
        ranks.set(row.copy.subject,row.rank+1);
      }
      scopeHint.textContent=draft.scope==='extras'?'Keep your best copy of each edition.':'Includes your last copy of an edition.';
      scopeSummary.textContent=draft.scope==='extras'?'Extras only · Keep best of each edition':'All loose prints · Includes last copies';
      rules.classList.toggle('bl-all',draft.scope==='all');
      notices.replaceChildren();
      limit.hidden=!plan.truncated;
      if(plan.affected.size)notices.append(protection.notice(plan,{batch:true}));
      bonus.input.disabled=!rows.some(row=>row.special);
      renderPage();
    }
    function rescan(){draft.page=0;collect();}
    const rules=node('div',null,'bl-rules'),scopeHint=node('small'),scopeSummary=btn('',()=>{
      draft.rulesOpen=rules.classList.toggle('bl-open');
      scopeSummary.setAttribute('aria-expanded',String(draft.rulesOpen));
    });
    rules.classList.toggle('bl-open',draft.rulesOpen);
    scopeSummary.className='bl-scope-toggle';scopeSummary.setAttribute('aria-expanded',String(draft.rulesOpen));
    const scope=dropdown('Copies to list',[['extras','Extras only'],['all','All loose prints']],draft.scope,value=>{
      draft.scope=value;rescan();
    });
    const scopeLabel=node('label','Copies to list','bl-scope');
    scopeLabel.append(scope,scopeHint);
    const notices=node('div',null,'bl-notices'),limit=node('div','This batch includes the first 5,000 eligible prints.','bl-limit');
    rules.append(scopeSummary,scopeLabel,window.WikiFavorites.control(rescan),protection.control(rescan),notices);
    rules.append(btn('Manage filed prints in My Cards',filedPrints));

    const pricing=node('div',null,'bl-pricing');
    const reset=btn('Reset sliders',()=>{
      draft.adjustment=draft.bonus=0;update();
    });
    const priceTitle=node('div',null,'bl-price-title');
    priceTitle.append(node('h3','Asking prices'),reset);
    function slider(key,label,min){
      const wrap=node('label',null,'bl-slider'),input=node('input'),value=node('output');
      input.type='range';input.min=min;input.max=100;input.step=5;
      input.setAttribute('aria-label',label);
      input.oninput=()=>{draft[key]=Number(input.value);update();};
      wrap.append(node('span',label),value,input);
      function sync(){
        const n=draft[key];
        input.value=n;value.textContent=percent(n);
        input.setAttribute('aria-valuetext',percent(n)+(key==='bonus'?' extra':' from market'));
        input.style.setProperty('--fill',((n-min)*100/(100-min))+'%');
      }
      return {wrap,input,sync};
    }
    const base=slider('adjustment','All prints',-50),bonus=slider('bonus','Special editions',0);
    const priceHint=node('small',null,'bl-price-hint');
    bonus.input.title='Add this percentage of market value on top of the adjustment for all prints.';
    base.input.title='Adjust all market estimates from −50% to +100%. Custom prices stay fixed.';
    pricing.append(priceTitle,base.wrap,bonus.wrap,priceHint);
    settings.append(pricing,rules);

    const search=node('input');search.type='search';search.placeholder='Find a card or edition';
    search.setAttribute('aria-label','Search cards, editions and print IDs');search.value=draft.query;
    search.oninput=()=>{draft.query=search.value;resetPage();};
    const filter=dropdown('Show prints',[['','All prints'],['special','Special editions'],['regular','Regular prints'],
      ['custom','Custom prices'],['selected','Selected'],['excluded','Unselected'],['invalid','Invalid prices']],
      draft.filter,value=>{draft.filter=value;resetPage();});
    const sort=dropdown('Sort prints',[['variety','Variety first'],['high','Highest market'],['low','Lowest market'],['name','Card name']],
      draft.sort,value=>{draft.sort=value;resetPage();});
    const refine=btn('Filters',()=>{
      draft.filtersOpen=tools.classList.toggle('bl-open');
      refine.setAttribute('aria-expanded',String(draft.filtersOpen));
    });
    tools.classList.toggle('bl-open',draft.filtersOpen);
    refine.setAttribute('aria-expanded',String(draft.filtersOpen));
    const menus=node('div',null,'bl-refine');
    menus.append(filter,sort);
    tools.append(search,refine,menus);
    const results=node('div',null,'bl-results'),selectAll=node('label'),check=node('input'),count=node('span');
    check.type='checkbox';check.onchange=()=>{
      for(const row of matches)setSelected(row,check.checked);
      renderPage();
    };
    selectAll.append(check,count);
    const clear=btn('Clear filters',()=>{
      search.value=draft.query='';filter.value=draft.filter='';resetPage();search.focus();
    });
    const only=btn('Select only matches',()=>{
      const keep=new Set(matches);
      for(const row of rows)setSelected(row,keep.has(row));
      renderPage();
    });
    const pages=node('div',null,'bl-pages'),range=node('span');
    const prev=btn('‹',()=>move(-1)),next=btn('›',()=>move(1));
    prev.setAttribute('aria-label','Previous page');next.setAttribute('aria-label','Next page');
    pages.append(prev,range,next);
    results.append(selectAll,only,clear,pages);
    const bottom=node('div',null,'bl-bottom');
    bottom.append(btn('Previous page',()=>move(-1)),btn('Next page',()=>move(1)));
    function move(step){
      draft.page+=step;renderPage();
      results.scrollIntoView({block:'start'});
      grid.querySelector('input')?.focus({preventScroll:true});
    }
    function setSelected(row,on){
      if(on)draft.excluded.delete(row.copy.serial);
      else draft.excluded.add(row.copy.serial);
    }
    function match(row){
      switch(draft.filter){
        case 'special':return row.special;
        case 'regular':return !row.special;
        case 'custom':return draft.manual.has(row.copy.serial);
        case 'selected':return selected(row);
        case 'excluded':return !selected(row);
        case 'invalid':return selected(row)&&askingPrice(row,draft)===null;
        default:return true;
      }
    }
    function renderPage(){
      const q=binder.printSearch.fold(draft.query.trim());
      matches=rows.filter(row=>match(row)&&row.terms.includes(q));
      if(draft.sort==='variety')matches.sort((a,b)=>a.rank-b.rank);
      if(draft.sort==='name')matches.sort((a,b)=>a.title.localeCompare(b.title));
      if(draft.sort==='low')matches.reverse();
      draft.page=Math.min(draft.page,Math.max(0,Math.ceil(matches.length/pageSize)-1));
      const start=draft.page*pageSize,shown=matches.slice(start,start+pageSize);
      range.textContent=number(start+1)+'–'+number(start+shown.length);
      pages.hidden=bottom.hidden=matches.length<=pageSize;
      prev.disabled=bottom.firstChild.disabled=!start;
      next.disabled=bottom.lastChild.disabled=start+shown.length>=matches.length;
      clear.hidden=!draft.query&&!draft.filter;
      refine.textContent=draft.filter||draft.sort!=='variety'?'Filters •':'Filters';
      selectAll.hidden=!matches.length;
      only.hidden=clear.hidden||!matches.length||draft.filter==='invalid'||matches.length===rows.length;
      const copies=shown.map(row=>row.copy);
      visible=shown.map(row=>tile(row,copies));
      grid.replaceChildren(...visible.map(v=>v.item));
      if(!shown.length){
        const empty=node('div',null,'bl-empty');
        if(draft.filter==='invalid'&&!draft.query)empty.append(node('strong','All selected prices are valid.'),node('span','Clear filters to return to the full batch.'));
        else if(!clear.hidden)empty.append(node('strong','No prints match these filters.'),node('span','Clear filters to see the full batch.'));
        else if(draft.scope==='extras')empty.append(node('strong','No extras to list.'),node('span','You’re keeping your best copy of every edition. Check your protections or choose all loose prints.'));
        else empty.append(node('strong','No loose prints to list.'),node('span','Check your protections or remove a print from a binder in My Cards.'));
        if(!rows.length)empty.append(btn('View filed prints in My Cards',filedPrints));
        grid.append(empty);
      }
      update();
    }

    // Leave fields in place while tabbing through corrections. Reapply the
    // invalid-price filter after focus moves out of the grid.
    grid.addEventListener('focusout',()=>{
      if(draft.filter!=='invalid')return;
      requestAnimationFrame(()=>{
        if(grid.isConnected&&draft.filter==='invalid'&&!grid.contains(document.activeElement)&&matches.some(row=>!match(row)))renderPage();
      });
    });

    function tile(row,copies){
      const {copy}=row,serial=copy.serial;
      const item=node('article',null,'bl-print'),pick=node('label',null,'bl-pick'),include=node('input');
      const id=row.title+' · '+row.edition+' · '+(copy.grade/1e6).toFixed(6)+' · '+serial;
      include.type='checkbox';include.setAttribute('aria-label','Include '+id);
      pick.append(include);
      const art=window.WikiInspectCard.trigger(face(copy),copies,copy,'Print details');
      const caption=node('div',null,'bl-caption'),name=node('h3',row.title),edition=node('span',row.edition,'bl-edition');
      const grade=node('span','Float '+(copy.grade/1e6).toFixed(6),'bl-grade');
      name.title=row.title;edition.title=row.edition;
      const reference=node('div',null,'bl-reference'),restore=btn('Reset',()=>{
        draft.manual.delete(serial);update();
        if(draft.filter==='custom'||draft.filter==='invalid')renderPage();
        else input.focus();
      });
      restore.setAttribute('aria-label','Reset price for '+id);
      reference.append(node('span','Market '+money(row.market)),restore);
      const input=node('input'),field=node('label',null,'bl-field'),error=node('small','Enter $0.01 to $100,000.00','bl-error');
      input.type='text';input.inputMode='decimal';input.autocomplete='off';
      input.setAttribute('aria-label','Asking price in game dollars for '+id);
      input.onfocus=()=>input.select();
      input.oninput=()=>{draft.manual.set(serial,input.value);update();};
      input.onblur=()=>{
        if(!draft.manual.has(serial))return;
        const ask=askingPrice(row,draft);
        if(ask!==null){
          input.value=(ask/100).toFixed(2);draft.manual.set(serial,input.value);
        }
      };
      include.onchange=()=>{
        setSelected(row,include.checked);
        if(['selected','excluded','invalid'].includes(draft.filter))renderPage();
        else update();
      };
      field.append(node('span','$'),input,node('span','Ask','bl-tag'));
      caption.append(field,error,reference,name,edition,grade);
      item.append(pick,art,caption);
      if(row.special){
        item.classList.add('bl-special');
        const star=node('span','✦','bl-star');star.title='Special edition';star.setAttribute('aria-label','Special edition');
        item.append(star);
      }
      function sync(){
        const on=selected(row),custom=draft.manual.has(serial),ask=askingPrice(row,draft);
        include.checked=on;input.disabled=!on;
        if(document.activeElement!==input)input.value=custom?draft.manual.get(serial):(ask/100).toFixed(2);
        input.setAttribute('aria-invalid',String(on&&ask===null));
        error.hidden=!(on&&ask===null);
        restore.hidden=!custom;
        field.lastChild.textContent=!on?'Kept':custom?'Custom':'Ask';
        item.classList.toggle('bl-kept',!on);item.classList.toggle('bl-custom',custom);
      }
      return {item,sync};
    }

    const payout=node('div',null,'bl-payout'),total=node('strong'),selection=node('span'),comparison=node('div',null,'bl-buyback');
    const review=btn('Review listings',confirm),fix=btn('',()=>{
      search.value=draft.query='';filter.value=draft.filter='invalid';resetPage();
      grid.querySelector('.bl-field input')?.focus();
    });
    review.classList.add('bl-primary');
    payout.setAttribute('role','status');
    payout.append(selection,total);
    checkout.append(payout,comparison,fix,review);
    function update(){
      base.sync();bonus.sync();
      reset.disabled=!draft.adjustment&&!draft.bonus;
      for(const v of visible)v.sync();
      const summary=totals(rows,draft);
      const n=matches.reduce((sum,row)=>sum+Number(selected(row)),0);
      check.checked=n>0&&n===matches.length;check.indeterminate=n>0&&n<matches.length;
      count.textContent=number(matches.length)+(clear.hidden?' eligible':' matching');
      check.setAttribute('aria-label','Select all '+count.textContent+' prints');
      priceHint.textContent=summary.special
        ? '✦ '+number(summary.special)+(summary.special===1?' special':' specials')+' · '+percent(draft.adjustment+draft.bonus)+' vs. market'
        : 'No special editions selected';
      if(summary.custom)priceHint.append(node('span',number(summary.custom)+' custom '+(summary.custom===1?'price stays':'prices stay')+' fixed'));
      selection.textContent=prints(summary.count)+' · If all sell';
      total.textContent=summary.invalid?'Check prices':money(summary.total);
      comparison.replaceChildren(node('span','Instant buyback estimate'),
        node('strong',money(summary.buyback)+' for '+number(summary.qualifying)+' eligible'));
      review.disabled=!summary.count||!!summary.invalid;
      fix.hidden=!summary.invalid;comparison.hidden=!!summary.invalid;
      fix.textContent='Fix '+number(summary.invalid)+(summary.invalid===1?' price':' prices');
    }

    function confirm(){
      const copies=listings(rows,draft);
      if(!copies.length)return;
      const {count,total,special,custom}=totals(rows,draft);
      const dialog=node('dialog',null,'bl-review');
      dialog.setAttribute('aria-label','Review marketplace listings');
      const back=btn('Keep editing',()=>dialog.close());
      const send=btn('List '+prints(count),()=>{
        if(send.disabled)return;
        send.disabled=true;dialog.close();submit(copies);
      });
      send.classList.add('bl-primary');
      const actions=node('div',null,'bl-actions');
      actions.append(back,send);
      const facts=node('dl');
      for(const [label,value] of [['Prints to list',number(count)],['Special editions',number(special)],
        ['Custom prices',number(custom)],['If all sell',money(total)]]){
        facts.append(node('dt',label),node('dd',value));
      }
      dialog.append(node('h2','Review listings'),facts,
        node('p','These are Buy Now listings. You get game cash as each print sells. Instant buyback is separate.'));
      const outside=count-matches.filter(selected).length;
      if(outside)dialog.append(node('p',prints(outside)+' outside your current filters will also be listed.','bl-warning'));
      if(draft.scope==='all')dialog.append(node('p','All loose prints can include your last copy of an edition.','bl-warning'));
      if(copies.some(c=>window.WikiFavorites.has(c.serial)))dialog.append(node('p','This batch includes favorites.','bl-warning'));
      dialog.append(actions);
      dialog.onclose=()=>dialog.remove();
      section.append(dialog);dialog.showModal();
    }
    main.append(tools,limit,results,grid,bottom);
    panel.append(settings,main);
    section.append(panel,checkout);
    collect();
  }
  window.WikiBulkList={draw,createDraft,includeNewCopies,askingPrice,totals,listings};
})();
