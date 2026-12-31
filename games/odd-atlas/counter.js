(() => {
  'use strict';
  const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n;};
  const action=(label,fn,cls='btn btn-line')=>{const b=el('button',label,cls);b.type='button';b.onclick=fn;return b;};
  function open(mode,onClose,initialGoal,closeLabel='Close') {
    const e=window.OddEngine, ex=window.OddExchange;
    const art={openPacks:'discoball',packStyles:'origami',foilSubjects:'opal',sorting:'curiositycabinet',quick:'paperclip',stunt:'labyrinth',lostFound:'cardcatalog',doubleBill:'camera',readingList:'letterlocking',
      tour:'hotair',caseChain:'pneumatictube',returns:'deadletter',remixRun:'pennyblack',nightShift:'luna'};
    const caseArt={1:'greatwave',2:'theremin',4:'camera',5:'bubblewrap',6:'cube',7:'ammonite'};
    const dialog=el('dialog',undefined,'guide-dlg counter-dlg');dialog.setAttribute('aria-label','Collector’s counter');document.body.append(dialog);
    if(mode!=='sale'){
      dialog.classList.add('challenge-board');
      dialog.setAttribute('aria-label','Challenges');
    }
    let policy='each', selection=new Map(), notice='';
    const body=el('section',undefined,'guide-inner');const header=el('div',undefined,'dialog-top');
    header.append(el('span','Collector’s counter','overline'),action(closeLabel,()=>dialog.close()));
    const status=el('p',undefined,'counter-notice');status.setAttribute('role','status');
    dialog.append(header,body);
    function heading(title) {
      e.fieldwork();body.replaceChildren();const head=el('div',undefined,'counter-head');
      head.append(el('h2',title),el('strong',ex.cash(e.state.wallet.cents),'counter-cash'));body.append(head);
      const nav=el('div',undefined,'counter-tabs');
      if(mode!=='sale')for(const [id,name] of [['daily','Daily'],['weekly','Weekly'],['monthly','Monthly']]){
        const b=action(name,()=>{
          mode=id;notice='';paint();dialog.scrollTop=0;
          body.querySelector('.counter-tabs [aria-pressed=true]')?.focus({preventScroll:true});
        });
        const record=e.state.wallet[id];
        const ready=ex.goalsFor(id,record).filter(g=>!record.claimed.includes(g.key)&&ex.progress(record,g)>=g.n).length;
        if(ready)b.append(el('span',String(ready),'job-ready'));
        b.setAttribute('aria-pressed',String(mode===id));nav.append(b);
      }
      if(mode!=='sale')body.append(nav);status.textContent=notice;body.append(status);
    }
    let displayedPeriod=null,displayedDay=null;
    const firstTries=(score,goal)=>'First try · '+Math.min(score.first,goal.firstTarget)+' / '+goal.firstTarget;
    function sortingRoom(scope,start) {
      const period=e.fieldwork(scope);
      const goal=WikiSortingRoom.goal(scope,start);
      const saved=WikiSortingRoom.status(period,goal);
      const daily=scope==='daily',practice=daily && saved.done;
      const index=practice?0:saved.index;
      if(period.day!==start || (!practice && saved.done))return paint();
      const ticket=WikiSortingRoom.ticket(scope,start,index);
      const number=index+1;
      const overline=practice?'Practice · Already completed':daily?'Daily · One question':
        index>=goal.n?'Monthly · Extra puzzle '+(number-goal.n):'Monthly · Drawer '+(1+Math.floor(index/6))+' of 4 · '+number+'/24';
      const room=el('section',null,'sorting-room');
      const back=action('‹ Challenges',()=>{paint();dialog.scrollTop=0;});
      const label=el('div',overline,'sort-meta');
      const title=el('h2',ticket.title);
      title.tabIndex=-1;
      const clue=el('div',null,'sort-clue');
      clue.append(el('strong',ticket.prompt),el('p',ticket.clue));
      const options=el('div',null,'sort-options');
      const retry='First try missed. Try again to continue. Extra puzzles can make up the difference.';
      const scored=goal.firstTarget && saved.first<goal.firstTarget;
      const response=el('p',!scored?'Choose one answer. You can revise it before moving on.':
        period.sortingMissed?retry:'Only your first answer counts toward 18. You can retry to solve the puzzle.','sort-feedback');
      response.setAttribute('role','status');
      room.append(back,label,title);
      const score=el('div',firstTries(saved,goal),'sort-meta');
      if(!daily){
        const drawers=el('div',null,'sort-drawers');
        drawers.setAttribute('aria-hidden','true');
        for(let i=0;i<4;i++){
          const drawer=el('progress');drawer.max=6;drawer.value=Math.min(6,Math.max(0,index-6*i));
          drawers.append(drawer);
        }
        room.append(drawers);
        if(goal.firstTarget)room.append(score);
      }
      room.append(clue,options,response);
      for(const card of ticket.choices){
        const pick=action(card.article,()=>{
          if(!options.isConnected || pick.disabled)return;
          const active=e.fieldwork(scope);
          if(active.day!==start || WikiSortingRoom.status(active,goal).index!==saved.index)return paint();
          const result=practice || (!goal.firstTarget && card!==ticket.answer)
            ? (card===ticket.answer?'correct':'miss')
            : WikiSortingRoom.choose(e,scope,start,index,card.id);
          if(!result){
            response.textContent='Could not save. Choose your answer again to retry.';
            return;
          }
          if(result==='miss'){
            pick.disabled=true;
            response.textContent=scored?retry:'That doesn’t fit the evidence. Try again.';
            return;
          }
          const current=WikiSortingRoom.status(e.state.wallet[scope],goal);
          if(goal.firstTarget)score.textContent=firstTries(current,goal);
          const solved=el('div',null,'sort-solved');
          const heading=el('strong',card.article);
          heading.tabIndex=-1;
          solved.append(el('small','✓ Solved'),heading,el('p',ticket.reason));
          const subject=ticket.subject && ODD_CARDS.find(c=>c.id===ticket.subject);
          if(subject?.url){
            const article=el('a','Read about '+subject.article+' ↗');
            article.href=subject.url;article.target='_blank';article.rel='noopener noreferrer';
            solved.append(article);
          }
          if(!daily && index<goal.n)room.querySelectorAll('progress')[Math.floor(index/6)].value=1+index%6;
          const done=current.done,extra=!done && current.solved>=goal.n;
          const next=action(practice?'Back to board':done?'View reward':extra?'Next extra puzzle ›':number%6?'Next puzzle ›':'Open next drawer ›',()=>{
            if(done){paint();dialog.scrollTop=0;}
            else sortingRoom(scope,start);
          },'btn btn-light');
          options.replaceWith(solved);
          response.textContent=practice?'Practice complete. Your original credit still counts.':done?'Complete · '+ex.cash(goal.cash)+' ready to claim.':
            extra?'All 24 solved. Get '+(goal.firstTarget-current.first)+' more right on the first try.':number+' of '+goal.n+' saved. You can come back anytime.';
          room.append(next);
          heading.focus({preventScroll:true});
          next.scrollIntoView({block:'nearest'});
        });
        options.append(pick);
      }
      body.replaceChildren(room);
      dialog.scrollTop=0;title.focus({preventScroll:true});
    }
    function brief(goal,period,copy,value){
      const step=WikiChallenges.next(period,goal);
      copy.append(el('span',goal.detail,'job-detail'));
      if(WikiChallenges.tooLate(e.state.wallet,goal,period)){
        copy.append(el('span','Too few days left for this reward. You can still play for today’s prizes.','job-next'));
        return;
      }
      if(value && (goal.key==='packStyles' || goal.key==='foilSubjects')){
        const titles=period[goal.key].map(id=>goal.key==='packStyles'
          ? e.packTitle(id) : ODD_CARDS.find(card=>card.id===id)?.title);
        if(titles.some(Boolean))copy.append(el('span','Counted · '+titles.filter(Boolean).join(' · '),'job-next'));
      }
      if(goal.key==='nightShift' && !WikiChallenges.waiting(e.state.wallet,goal,period)){
        const daily=e.state.wallet.daily;
        const next=daily.lostFound?.length?'Mystery card':daily.mysterySolved?.length?'Lost & Found':'Lost & Found → Mystery card';
        copy.append(el('span','Today · '+next,'job-next'));
      }
      if(!step || goal.n===1)return;
      const tour=goal.fastRequired && WikiRacePass.status(period,goal);
      if(tour?.replay){
        const label=el('label','Pick a route to improve','job-next');
        const picker=el('select',null,'tour-replay');
        const rule=el('span',step.rule.detail,'job-next');
        const draft=window.WikiArchives?.checkpoint('tour-monthly').scope;
        for(const route of goal.steps){
          if(tour.fast.has(route.path))continue;
          const resume=draft===route.path;
          const option=el('option',(resume?'Resume · ':'')+route.label);
          option.value=route.path;
          option.selected=resume;
          if(resume)rule.textContent=route.rule.detail;
          picker.append(option);
        }
        picker.onchange=()=>{rule.textContent=goal.steps.find(s=>s.path===picker.value).rule.detail;};
        label.append(picker);
        copy.append(label,rule);
        return picker;
      }
      if(tour)value=tour.completed;
      if(goal.cryptic){
        copy.append(el('span','Clue '+(value+1)+' · '+step.clue,'job-next'));
        return;
      }
      if (goal.key==='doubleBill' || goal.key==='caseChain') {
        copy.append(el('span',goal.steps.map((s,i)=>(i<value?'✓ ':'')+s.label).join(' → '),'job-next'));
        return;
      }
      const line=el('details',null,'job-list');
      const hint=step.rule?.detail || step.detail;
      line.append(el('summary','Next · '+step.label));
      const list=el('ol');
      goal.steps.forEach((s,i)=>{
        const item=el('li',(i<value?'✓ ':'')+s.label+(tour?.fast.has(s.path)?' · Fast':''));
        if(i===value)item.setAttribute('aria-current','step');
        list.append(item);
      });
      line.append(list);
      copy.append(line);
      if(hint)copy.append(el('span',hint,'job-next'));
    }
    function play(goal,scope,period,requested) {
      if(e.fieldwork().day!==displayedDay || e.fieldwork(scope).day!==period.day)return paint();
      if(goal.key==='sorting')return sortingRoom(scope,period.day);
      if(goal.path==='packs'){
        dialog.close();
        location.hash='packs';
        return;
      }
      if(goal.deck){
        window.OddCatalogBrowser.open(e,id=>{dialog.close();window.OddSelectPack(id);},goal.cryptic?'index':'decks',goal.deck,{scope,day:period.day,goal});
        return;
      }
      const current=e.state.wallet[scope];
      const path=requested ? WikiChallenges.next(current,goal,requested)?.path : WikiChallenges.path(e.state.wallet,goal,current);
      if(!path || (requested && requested!==path))return paint();
      dialog.close();
      window.dispatchEvent(new CustomEvent('atlas:challenge',{detail:path}));
    }
    function challengePage() {
      const period=e.fieldwork(mode);
      displayedPeriod=period.day;displayedDay=e.state.wallet.daily.day;
      heading('Challenges');
      const reset=ex.nextReset(mode,period.day);
      const local=reset.toLocaleString(undefined,{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
      const goals=ex.goalsFor(mode,period);
      const paid=goals.filter(g=>period.claimed.includes(g.key)).length;
      const meta=el('div',null,'job-meta');
      meta.append(el('span',paid+' of '+goals.length+' claimed'),el('span','Resets '+local));
      body.append(meta);
      const active=WikiChallenges.goals(mode,period.day);
      const cash=ex.cash(active.reduce((sum,g)=>sum+g.cash,0));
      const pack=e.challengePack(active.find(g=>g.key==='readingList'));
      body.append(el('p',cash+' game cash'+(pack?' + '+pack.title+' booster':''),'am-total'));
      if(mode==='monthly')WikiMonthly.panel(body,e.state);
      if(paid===goals.length)body.append(el('p','Every reward collected. The clerk has gone for tea.','job-done'));
      const statusOf=goal=>period.claimed.includes(goal.key)?2:ex.progress(period,goal)>=goal.n?0:1;
      for(const goal of goals.slice().sort((a,b)=>statusOf(a)-statusOf(b))){
        const value=Math.min(goal.n,ex.progress(period,goal)), claimed=period.claimed.includes(goal.key);
        const row=el('div',undefined,'challenge-row'),copy=el('div');
        const reward=e.challengePack(goal);
        const prize=ex.cash(goal.cash)+(reward?' + '+reward.title+' booster':'');
        const scope=mode;
        row.dataset.goal=goal.key;
        const image=el('img');
        image.src='./assets/cards/'+(art[goal.key] || caseArt[goal.steps?.[0].path] || 'orrery')+'.webp';
        image.alt='';
        row.append(image);
        const kicker=el('small',goal.kind || 'Previous board','job-kicker');
        const sorting=goal.key==='sorting' && goal.firstTarget?WikiSortingRoom.status(period,goal):null;
        kicker.append(el('span',goal.fastRequired?WikiRacePass.status(period,goal).label:(sorting?sorting.solved:value)+' / '+goal.n));
        copy.append(kicker,el('strong',goal.title));
        if(sorting)copy.append(el('span',firstTries(sorting,goal)+(sorting.solved===goal.n && !sorting.done?' · Extra puzzles ready':''),'job-next'));
        const replay=!claimed && value<goal.n && brief(goal,period,copy,value);
        copy.append(el('small',prize,'job-prize'));
        if(goal.n>1 && value<goal.n){
          const extra=sorting && sorting.solved===goal.n;
          const bar=el('progress');bar.max=extra?goal.firstTarget:goal.n;
          bar.value=extra?sorting.first:sorting?sorting.solved:value;
          bar.setAttribute('aria-label',extra?'Correct on first try':goal.title);copy.append(bar);
        }
        const claim=action(claimed?'Claimed':'Claim reward',async()=>{
          claim.disabled=true;
          let success;
          try {
            success=await e.claimChallenge(goal.key,period.day,scope);
            notice=success?prize+' received.':'This reward has changed or could not be saved.';
          }catch{notice='This reward could not be saved. Try again.';}
          if(dialog.open && mode===scope){
            paint();
            dialog.scrollTop=0;
            if(success)window.AtlasFeedback?.reward(body.querySelector('.counter-cash'));
          }
        },'btn btn-light');
        claim.disabled=claimed||value<goal.n;
        row.dataset.state=claimed?'claimed':value>=goal.n?'ready':'active';row.append(copy);
        if(claimed && scope==='daily' && goal.key==='sorting'){
          copy.append(el('small','✓ Claimed','claim-state'));
          row.append(action('Play again',()=>sortingRoom(scope,period.day),'btn btn-line job-play'));
        }
        else if(claimed)row.append(el('small','✓ Claimed','claim-state'));
        else if(value>=goal.n)row.append(claim);
        else if(WikiChallenges.waiting(e.state.wallet,goal,period))row.append(el('small','✓ Done today','claim-state'));
        else {
          const label=replay?'Retry':goal.path==='packs'?'Pack room':goal.cryptic?'Search Atlas':goal.deck?'Find cards':goal.kind==='Wiki Race'?'Race':value?'Continue':'Play';
          const start=action(label+' ›',()=>play(goal,scope,period,replay?.value),'btn btn-line job-play');
          start.setAttribute('aria-label',label+' · '+goal.title);
          row.append(start);
        }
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
          return window.OddBinder.cardFace(r.id,r.finish,{interactive:false,compact:true,condition:first?.grade,serial:first?.serial});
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
      if(ex.cadences.includes(mode)&&(e.fieldwork(mode).day!==displayedPeriod || e.state.wallet.daily.day!==displayedDay)){notice='';paint();}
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
    if(initialGoal==='sorting')sortingRoom(mode,displayedPeriod);
    if(initialGoal==='readingList'){
      const period=e.fieldwork(mode);
      const hunt=ex.goalsFor(mode,period).find(g=>g.key==='readingList');
      const target=body.querySelector('[data-goal="readingList"] button');
      if(hunt&&target){
        if(ex.progress(period,hunt)<hunt.n)play(hunt,mode,period);
        else target.focus();
      }
    }
  }
  window.OddCounter={open};
})();
