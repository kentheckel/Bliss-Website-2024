(() => {
  'use strict';
  const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n;};
  const action=(label,fn,cls='btn btn-line')=>{const b=el('button',label,cls);b.type='button';b.onclick=fn;return b;};
  function open(mode,onClose) {
    const e=window.OddEngine, ex=window.OddExchange;
    const dialog=el('dialog',undefined,'guide-dlg counter-dlg');dialog.setAttribute('aria-label','Collector’s counter');document.body.append(dialog);
    let policy='each', selection=new Map(), notice='';
    const body=el('section',undefined,'guide-inner');const header=el('div',undefined,'dialog-top');
    header.append(el('span','Collector’s counter','overline'),action('Close',()=>dialog.close()));
    const status=el('p',undefined,'counter-notice');status.setAttribute('role','status');
    dialog.append(header,body);
    function heading(title) {
      e.fieldwork();body.replaceChildren();const head=el('div',undefined,'counter-head');
      head.append(el('h2',title),el('strong',ex.cash(e.state.wallet.cents),'counter-cash'));body.append(head);
      const nav=el('div',undefined,'counter-tabs');
      for(const [id,name] of [['daily','Daily'],['weekly','Weekly'],['monthly','Monthly']]){
        const b=action(name,()=>{
          mode=id;notice='';paint();dialog.scrollTop=0;
          body.querySelector('.counter-tabs [aria-pressed=true]')?.focus({preventScroll:true});
        });b.setAttribute('aria-pressed',String(mode===id));nav.append(b);
      }
      if(mode!=='sale')body.append(nav);status.textContent=notice;body.append(status);
    }
    let displayedPeriod=null;
    function challengePage() {
      const period=e.fieldwork(mode);
      displayedPeriod=period.day;
      heading('Challenges');
      const reset=ex.nextReset(mode,period.day);
      const local=reset.toLocaleString(undefined,{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
      body.append(el('p','Next reset '+local+'.'));
      const goals=ex.goalsFor(mode,period);
      const statusOf=goal=>period.claimed.includes(goal.key)?2:ex.progress(period,goal)>=goal.n?0:1;
      for(const goal of goals.slice().sort((a,b)=>statusOf(a)-statusOf(b))){
        const value=Math.min(goal.n,ex.progress(period,goal)), claimed=period.claimed.includes(goal.key);
        const row=el('div',undefined,'challenge-row'),copy=el('div');
        const reward=e.challengePack(goal);
        const prize=ex.cash(goal.cash)+(reward?' + '+reward.title+' booster':'');
        copy.append(el('strong',goal.title),el('small',value+' / '+goal.n+' · '+prize));
        const bar=el('progress');bar.max=goal.n;bar.value=value;bar.setAttribute('aria-label',goal.title);copy.append(bar);
        if(goal.deck){
          const browse=action('Explore this deck',()=>{
            window.OddCatalogBrowser.open(e,id=>{dialog.close();window.OddSelectPack(id);},'decks',goal.deck);
          });
          copy.append(browse);
        }
        const scope=mode;
        const claim=action(claimed?'Claimed':'Claim reward',async()=>{
          claim.disabled=true;
          let success;
          try {
            success=await e.claimChallenge(goal.key,period.day,scope);
            notice=success?prize+' received.':'This reward has changed or could not be saved.';
          }catch{notice='This reward could not be saved. Try again.';}
          if(dialog.open && mode===scope){
            paint();
            if(success)window.AtlasFeedback?.reward(body.querySelector('.counter-cash'));
          }
        },'btn btn-light');
        claim.disabled=claimed||value<goal.n;
        row.dataset.state=claimed?'claimed':value>=goal.n?'ready':'active';row.append(copy);
        if(claimed)copy.append(el('small','Claimed','claim-state'));
        else if(value>=goal.n)row.append(claim);
        body.append(row);
      }
      if(mode==='daily'){
        body.append(el('h3','Story payouts'));
        for(const reward of ex.storyRewards){
          const line=el('div',undefined,'story-payout');
          line.append(el('span',reward.title),el('span',(e.state.wallet.storyPaid.includes(reward.id)?'Paid · ':'')+ex.cash(reward.cents)));
          body.append(line);
        }
      }
    }
    let hasQuote=false,loadingQuote=false,quoteError='',bulkQuery='',salePending=false,keepOpen=false;
    function sale(){
      dialog.classList.add('bulk-counter');
      dialog.setAttribute('aria-label','Bulk sell');heading('Sell cards');
      const desk=el('div',undefined,'trading-mat'),stack=el('button',undefined,'desk-stack'),quote=el('div',undefined,'desk-quote');
      stack.type='button';
      stack.setAttribute('aria-haspopup','dialog');
      stack.onclick=()=>{
        const items=selected();
        const prints=(items.length?items:rows).flatMap(row=>
          row.copies.slice(0,row.quantity??row.available).map(c=>({...c,subject:row.id,finish:row.finish})));
        if(prints.length)window.WikiInspectCard.open(prints,prints[0],items.length?'Selected prints':'Extra prints');
      };
      quote.append(el('small','BUYBACK OFFER'),el('strong',ex.cash(0)),el('span','Choose extra prints below'));
      desk.append(stack,quote);
      const routes=el('div',undefined,'counter-routes');
      const list=action('Bulk list cards',()=>{
        const collection=e.state.collection,protection=window.WikiBinderSales.policy(),exclude=e.state.story.excludePrintStars;
        window.WikiMarket.open(()=>{
          if(!dialog.open)return;
          if(collection!==e.state.collection||protection!==window.WikiBinderSales.policy()||exclude!==e.state.story.excludePrintStars){
            selection.clear();hasQuote=false;sale();
          }
        },null,false,undefined,null,'bulkList');
      });
      routes.append(el('strong','Instant buyback'),list);body.append(routes);
      const rules=el('details',undefined,'desk-rules');rules.append(el('summary','How offers work'));body.append(rules);
      const keep=el('details',undefined,'counter-keep');
      keep.open=keepOpen;keep.ontoggle=()=>{if(keep.isConnected)keepOpen=keep.open;};
      keep.append(el('summary','What stays in my collection'));
      keep.append(window.WikiFavorites.control(()=>{selection.clear();sale();}));
      keep.append(window.WikiBinderSales.control(()=>{selection.clear();notice='';sale();}));
      body.append(keep);
      if(!document.querySelector('.collector-market-room[open]'))rules.append(action('Card marketplace',()=>window.WikiMarket.open()));
      if(!hasQuote){
        if(!loadingQuote&&!quoteError){loadingQuote=true;window.WikiMarket.book().then(()=>{hasQuote=true;},()=>{
          if(!navigator.onLine&&!window.OddAccount?.signedIn)hasQuote=true;
          else quoteError='Current listings could not be loaded.';
        }).finally(()=>{loadingQuote=false;if(dialog.isConnected&&mode==='sale')sale();});}
        body.append(el('p',quoteError||'Checking the lowest listed prices…'));
        if(quoteError)body.append(action('Retry',()=>{quoteError='';sale();}));
        return;
      }
      rules.append(el('p','The shop takes the lower of catalog value and the lowest other listing, then pays 25% of that amount. Offers range from 1¢ to $5 per eligible copy. Collectors set their own marketplace prices.'));
      const label=el('label','Keep in my collection','policy-label');
      const choice=el('select');for(const [id,name] of [['each','One of every finish'],['best','Only the best print of each article']]){
        const opt=el('option',name);opt.value=id;opt.selected=id===policy;choice.append(opt);
      }
      choice.onchange=()=>{policy=choice.value;selection.clear();notice='';sale();};label.append(choice);keep.append(label);
      rules.append(el('p',policy==='each'?'Your best copy of each finish stays in your collection. Standard Commons can be worth as little as a penny.':'Your best print of each article and all Archive rewards stay. Lower finishes can be sold down to zero if loose.'));
      rules.append(el('p','Choose quantities below, then review the sale to collect game cash. Cards from free refills and earned packs can be sold. Cards from purchased packs can be listed in the player marketplace.'));
      const rows=ex.offers(window.ODD_CARDS,e.state.collection,policy);
      rules.append(el('p','Prints filed in binders are protected. Swap or remove them in My Cards.'));
      if(!rows.length){body.append(el('p','No eligible extras yet. File a free refill pack to find duplicates, or change which prints you keep.','empty-sale'));return;}
      const eligible=el('span',undefined,'bulk-count');
      const matches=()=>rows.filter(r=>(r.card.title+' '+r.finish).toLowerCase().includes(bulkQuery.trim().toLowerCase()));
      const chooseAll=action('Select all',()=>{for(const r of matches())selection.set(r.id+'/'+r.finish,r.available);sale();});
      const chooseNone=action('Clear selection',()=>{selection.clear();sale();});
      const bar=el('div',undefined,'bulk-buttons');bar.append(eligible,chooseAll,action('Standard extras only',()=>{
        selection.clear();
        for(const r of matches())if(r.finish==='Standard')selection.set(r.id+'/'+r.finish,r.available);
        sale();
      }));
      const checkout=el('div',undefined,'bulk-checkout');
      const review=action('Review sale',()=>confirmSale(),'btn btn-light');
      const selected=()=>rows.map(r=>({...r,quantity:Math.min(r.available,selection.get(r.id+'/'+r.finish)||0)})).filter(r=>r.quantity>0);
      function update(){const items=selected();
        const number=items.reduce((n,r)=>n+r.quantity,0);
        quote.lastChild.textContent=number?number+' selected':'Choose extra prints below';
        quote.querySelector('strong').textContent=ex.cash(items.reduce((n,r)=>n+r.quantity*r.unit,0));
        stack.setAttribute('aria-label',items.length?'Inspect selected prints in 3D':'Inspect extra prints in 3D');
        stack.replaceChildren(...(items.length?items:rows).slice(0,3).map(r=>{
          const first=r.copies[0];
          const face=window.OddBinder.cardFace(r.id,r.finish,{interactive:false,compact:true,condition:first?.grade,serial:first?.serial});
          face.inert=true;return face;
        }));
        const total=items.reduce((sum,r)=>sum+r.quantity*r.unit,0);
        const tooMany=window.OddAccount?.signedIn&&number>5000;
        review.textContent=tooMany?'Choose up to 5,000 prints':'Review sale · '+ex.cash(total);
        review.disabled=!items.length||tooMany;checkout.hidden=!items.length;
      }
      const search=el('input');search.type='search';search.placeholder='Find extras by card or finish';
      search.setAttribute('aria-label',search.placeholder);search.value=bulkQuery;
      const results=el('div',undefined,'bulk-results');
      function drawRows(){
        results.replaceChildren();const shown=matches();let offset=0;
        const more=action('Show more extras',()=>page(true));
        function page(focus=false){
          more.remove();const start=offset;
          for(const r of shown.slice(offset,offset+30)){
            const row=el('div',undefined,'sale-row'),copy=el('div');
            copy.append(el('strong',r.card.title),el('small',r.finish+' · '+ex.cash(r.unit)+' each'),el('small',r.count+' owned · '+r.available+' available'), window.WikiMarketHistory.prices(r.card,r.finish));
            const qty=el('input');qty.type='number';qty.inputMode='numeric';qty.min='0';qty.max=String(r.available);
            const key=r.id+'/'+r.finish;qty.value=String(Math.min(r.available,selection.get(key)||0));qty.setAttribute('aria-label','Quantity of '+r.card.title+', '+r.finish+' to sell');
            qty.oninput=()=>{const n=Math.min(r.available,Math.max(0,Math.floor(Number(qty.value)||0)));if(qty.value!=='')qty.value=String(n);selection.set(key,n);update();};
            row.append(window.WikiDeckGallery.cover(r.card),copy,qty);results.append(row);offset++;
          }
          const total=shown.reduce((n,r)=>n+r.available,0);
          eligible.textContent=total+' extra '+(total===1?'print':'prints');
          chooseAll.textContent=bulkQuery.trim()?'Select matches':'Select all';
          chooseAll.disabled=!total;
          if(offset<shown.length)results.append(more);
          if(focus)results.children[start]?.querySelector('input')?.focus({preventScroll:true});
        }
        if(!shown.length)results.append(el('p','No extras match your search.'));
        page();
      }
      search.oninput=()=>{bulkQuery=search.value;drawRows();};
      checkout.append(chooseNone,review);
      body.append(search,bar,results,checkout);
      rules.insertAdjacentElement('beforebegin',desk);
      drawRows();update();
      function confirmSale(){
        const items=selected();if(!items.length)return;
        const gross=items.reduce((sum,r)=>sum+r.quantity*r.unit,0);
        body.replaceChildren(el('h2','Review your sale'),el('p','Only loose copies will be sold. All binder slots stay filled as they are.'));
        for(const r of items){const line=el('div',undefined,'story-payout');line.append(el('span',r.quantity+' × '+r.card.title+' · '+r.finish),el('b',ex.cash(r.quantity*r.unit)));body.append(line);}
        const confirm=action('Sell for '+ex.cash(gross),async()=>{
          if(salePending)return;
          salePending=true;actions.querySelectorAll('button').forEach(b=>b.disabled=true);
          let earned;
          try{earned=await window.WikiMarket.bulk(policy,items);selection.clear();notice=earned?'Sold. '+ex.cash(earned)+' added to your game balance.':'Sale could not be saved. Review the quantities.';}
          catch(err){notice=err.message;}
          salePending=false;hasQuote=false;
          if(dialog.open){
            sale();
            if(earned)window.AtlasFeedback?.reward(body.querySelector('.counter-cash'));
          }
        },'btn btn-light');
        const actions=el('div',undefined,'counter-tabs');actions.append(action('Back',sale),confirm);body.append(actions);dialog.scrollTop=0;
      }
    }
    function paint(){if(ex.cadences.includes(mode))challengePage();else sale();}
    function checkReset(){
      if(ex.cadences.includes(mode)&&e.fieldwork(mode).day!==displayedPeriod){notice='';paint();}
    }
    function refreshChallenges(){if(ex.cadences.includes(mode) && dialog.open)paint();}
    const dayTimer=setInterval(checkReset,1000);
    window.addEventListener('storage',refreshChallenges);
    window.addEventListener('atlas:restored',refreshChallenges);
    document.addEventListener('visibilitychange',checkReset);
    window.addEventListener('atlas:fieldwork',refreshChallenges);
    dialog.addEventListener('close',()=>{
      clearInterval(dayTimer);
      window.removeEventListener('storage',refreshChallenges);
      window.removeEventListener('atlas:restored',refreshChallenges);
      document.removeEventListener('visibilitychange',checkReset);
      window.removeEventListener('atlas:fieldwork',refreshChallenges);
      dialog.remove();onClose?.();
    },{once:true});
    paint();dialog.showModal();
  }
  window.OddCounter={open};
})();
