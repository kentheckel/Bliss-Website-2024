(() => {
  'use strict';
  const finishes=['Archive','Full Art','Illustrator','Holographic','Standard'];
  const multiplier={'Standard':1,'Holographic':5,'Illustrator':20,'Full Art':30};
  const prices={Common:[1,1,1,1,1,2,2,3],Uncommon:[5,8,12,18,22],Rare:[45,75,120,160,200],Mythic:[400,700,1000,1500]};
  const cash=cents=>'$'+(cents/100).toFixed(2);
  function price(card,finish) {
    if (!Object.hasOwn(multiplier,finish)) return 0;
    if(card.campaignCompanion)return card.campaignValue*multiplier[finish];
    if(card.source==='catalog')return card.atlas.saleValue*multiplier[finish];
    if(!prices[card.originalRarity || card.rarity])return 0;
    const hash=Array.from(card.id).reduce((n,c)=>(31*n+c.charCodeAt(0))>>>0,1);
    const tier=prices[card.originalRarity || card.rarity];
    return tier[hash%tier.length]*multiplier[finish];
  }
  function buyback(catalog,ask=catalog) {
    if(!catalog)return 0;
    return Math.max(1,Math.min(500,Math.floor(Math.min(catalog,ask)/4)));
  }
  // Earned grades come first. Shop grades occupy the tail and stay in the binder.
  function saleQuantity(counts,finish,protectBest) {
    const total=counts[finish]||0, shop=counts.purchased?.[finish]||0, earned=total-shop;
    if (!protectBest || !earned) return earned;
    if (!shop) return earned-1;
    const grades=counts.prints[finish], split=grades.length-shop;
    let bestEarned=Infinity, bestShop=Infinity;
    for(let i=0;i<grades.length;i++){
      if(i<split)bestEarned=Math.min(bestEarned,grades[i]);
      else bestShop=Math.min(bestShop,grades[i]);
    }
    return earned-(bestEarned<bestShop?1:0);
  }
  function eligibleCopies(counts,finish,protectBest,filed=window.WikiFiling.index(window.OddEngine.state).bySerial,isFavorite=window.WikiFavorites.protected) {
    const grades=counts.prints?.[finish]||[], ids=counts.serials?.[finish]||[];
    const earned=grades.length-(counts.purchased?.[finish]||0);
    const count=saleQuantity(counts,finish,protectBest);
    // If two best grades tie, keep a filed or starred one when possible.
    const locked=copy=>filed.has(copy.serial)||isFavorite(copy.serial);
    return grades.slice(0,earned).map((grade,i)=>({grade,serial:ids[i]}))
      .sort((a,b)=>b.grade-a.grade||Number(locked(a))-Number(locked(b))).slice(0,count)
      .filter(copy=>copy.serial&&!locked(copy));
  }
  function offers(cards,collection,policy,guard=window.WikiBinderSales.locks()) {
    const rows=[];
    for(const card of cards) {
      const counts=collection[card.id];if(!counts)continue;
      const best=finishes.find(f=>counts[f]>0);
      for(const finish of finishes){
        const unit=price(card,finish) ? (window.WikiMarket?.unit(card,finish) || buyback(price(card,finish))) : 0, count=counts[finish]||0;
        if(!count||!unit)continue;
        const copies=eligibleCopies(counts,finish,policy!=='best' || finish===best,guard.locked);
        if(copies.length)rows.push({id:card.id,card,finish,count,unit,available:copies.length,copies});
      }
    }
    return rows.sort((a,b)=>b.unit-a.unit || a.card.title.localeCompare(b.card.title));
  }
  const millisecondsPerDay=86400000;
  const day=()=>Math.floor(Date.now()/millisecondsPerDay);
  const dayDate=n=>new Date(n*millisecondsPerDay);
  const calendarDay=(year,month,date)=>Math.floor(Date.UTC(year,month,date)/millisecondsPerDay);
  const cadences=['daily','weekly','monthly'];

  function periodStart(cadence,at) {
    if(cadence==='weekly')return at-(at+3)%7;
    if(cadence==='monthly'){
      const date=dayDate(at);
      return calendarDay(date.getUTCFullYear(),date.getUTCMonth(),1);
    }
    return at;
  }
  function nextReset(cadence,start) {
    if(cadence==='monthly'){
      const date=dayDate(start);
      return new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,1));
    }
    return dayDate(start+(cadence==='weekly'?7:1));
  }
  function freshPeriod(start,extended=false) {
    const period={day:start,packs:0,seen:[],sets:[],wraps:[],claimed:[]};
    if(extended)period.deckArticles=[];
    return period;
  }
  const fresh=()=>({cents:0,storyPaid:[],daily:freshPeriod(day())});
  const dailyGoals=[
    [{key:'packs',n:1,title:'File a pack',cash:30},{key:'seen',n:2,title:'Inspect two different articles',cash:15}],
    [{key:'sets',n:3,title:'File cards from three sets',cash:30},{key:'seen',n:3,title:'Inspect three different articles',cash:24}],
    [{key:'wraps',n:2,title:'File two different wrappers',cash:45},{key:'seen',n:1,title:'Inspect an article',cash:15}],
    [{key:'packs',n:2,title:'File two packs',cash:45},{key:'seen',n:2,title:'Inspect two different articles',cash:15}]
  ];
  const weeklyThemes=['Pocket Puzzles','On the Ice','Egg-Laying Mammals','The Paint Box','Silicon Valley & Beyond','The Social Web'];
  const monthlyThemes=['Beyond the Map','Can You Believe Your Eyes?','Messages That Outlive Us','The Midnight Collection'];
  const weeklyRoutes=[
    {key:'wraps',n:3,title:'File three different wrappers',cash:150},
    {key:'sets',n:6,title:'File cards from six different sets',cash:150},
    {key:'packs',n:5,title:'File five packs',cash:150}
  ];
  const monthlyRoutes=[
    {key:'wraps',n:7,title:'File seven different wrappers',cash:600},
    {key:'seen',n:16,title:'Inspect sixteen different articles',cash:600},
    {key:'sets',n:10,title:'File cards from ten different sets',cash:600}
  ];
  const deckIds=new Map((window.OddWorldAtlas?.decks||[]).map(deck=>[deck.title,new Set(deck.cards.map(card=>card.id))]));
  const dailyThemes=['Pocket Puzzles','The Paint Box','Egg-Laying Mammals','The Social Web','On the Ice','Silicon Valley & Beyond'];
  const dailyMix=[
    {key:'sets',n:2,title:'File cards from two different sets',cash:12},
    {key:'packs',n:2,title:'File two packs',cash:12},
    {key:'rarities',n:2,title:'File cards from two rarity tiers',cash:15},
    {key:'wraps',n:2,title:'File two different wrappers',cash:15}
  ];
  function dailyTheme(at){return dailyThemes[at%dailyThemes.length];}
  function dailyBoard(record){
    const index=record.day;
    // Keep legacy keys and their rewards on the board until the same reset.
    const original=dailyGoals[index%dailyGoals.length];
    const mix=dailyMix.filter(g=>!original.some(old=>old.key===g.key));
    const count=[5,7,9,6,8][index%5], inspected=2+index%2;
    const deck=dailyTheme(index), needed=Math.min(deckIds.get(deck)?.size||1,1+index%2);
    return [...original,
      {key:'filedSubjects',n:count,title:'File '+count+' different subjects from packs',cash:15},
      {key:'inspectSets',n:inspected,title:'Inspect articles from '+inspected+' different sets',cash:12},
      {key:'dailyDeck',deck,n:needed,title:'Inspect '+needed+(needed===1?' article':' different articles')+' from '+deck,cash:15},
      mix[Math.floor(index/4)%mix.length]];
  }
  function goalsFor(cadence,record) {
    if(cadence==='daily')return dailyBoard(record);
    const date=dayDate(record.day);
    const weekly=cadence==='weekly';
    const index=weekly?Math.floor((record.day+3)/7):date.getUTCFullYear()*12+date.getUTCMonth();
    const themes=weekly?weeklyThemes:monthlyThemes, routes=weekly?weeklyRoutes:monthlyRoutes;
    const theme=themes[index%themes.length];
    const needed=Math.min(weekly?3:8,deckIds.get(theme)?.size||1);
    const board=[routes[index%routes.length],{
      key:'deckArticles',deck:theme,n:needed,cash:weekly?225:1000,
      title:(weekly?'Inspect ':'File ')+needed+' different articles from '+theme
    }];
    if(weekly){
      const count=[24,30,36,28][index%4], inspected=4+index%3, visits=2+index%2;
      const last=board[0].key==='packs'
        ? {key:'rarities',n:3,title:'File cards from three rarity tiers',cash:36}
        : {key:'packs',n:8+index%4,title:'File '+(8+index%4)+' packs',cash:36};
      board.push({key:'filedSubjects',n:count,title:'File '+count+' different subjects from packs',cash:36},
        {key:'inspectSets',n:inspected,title:'Inspect articles from '+inspected+' different sets',cash:30},
        {key:'activeDays',n:visits,title:'File a pack or inspect an article on '+visits+' different days',cash:42},last);
    }
    if(!weekly)board.push(
      {key:'filedSubjects',n:40,title:'Field survey: file 40 different subjects',cash:300},
      {key:'rarities',n:5,title:'Rarity sampler: file five different rarity tiers',cash:200}
    );
    return board;
  }
  const today=d=>goalsFor('daily',d);
  const progress=(d,goal)=>goal.key==='packs'?d.packs:(d[goal.key]?.length||0);
  const counter=n=>Number.isSafeInteger(n)&&n>=0;
  const list=(v,max)=>Array.isArray(v)&&v.length<=max&&v.every(s=>typeof s==='string'&&s.length<=64);
  const metricLimits={filedSubjects:48,inspectSets:16,dailyDeck:8,rarities:12,activeDays:7};
  function validPeriod(d,extended) {
    return d && counter(d.day) && Number.isFinite(dayDate(d.day).getTime()) && counter(d.packs) &&
      ['seen','sets','wraps','claimed'].every(k=>list(d[k],10000)) && (!extended||list(d.deckArticles,80)) &&
      Object.entries(metricLimits).every(([key,limit])=>d[key]===undefined||list(d[key],limit));
  }
  function valid(w) {
    return w && counter(w.cents) && list(w.storyPaid,3) && w.storyPaid.every(k=>['cinema','post','bird'].includes(k)) &&
      validPeriod(w.daily,false) && ['weekly','monthly'].every(c=>w[c]===undefined || (validPeriod(w[c],true) && w[c].day===periodStart(c,w[c].day) && w[c].day<=w.daily.day));
  }
  function noteDistinct(list,value,limit) {
    if(list.length>=limit || list.includes(value))return false;
    list.push(value);return true;
  }
  function recordMetric(period,key,value) {
    if(!value)return false;
    return noteDistinct(period[key] ||= [],value,metricLimits[key]);
  }
  let cardSets;
  function setForId(id){
    cardSets ||= new Map((window.ODD_CARDS||[]).map(card=>[card.id,card.set]));
    return cardSets.get(id);
  }
  function restoreMetrics(period,cadence) {
    if(period.inspectSets!==undefined)return;
    period.inspectSets=[];
    const members=cadence==='daily'?deckIds.get(dailyTheme(period.day)):null;
    for(const id of period.seen){
      recordMetric(period,'inspectSets',setForId(id));
      if(members?.has(id))recordMetric(period,'dailyDeck',id);
    }
  }
  function roll(w) {
    const previous=w.daily, observed=Math.max(day(),previous.day);
    const changedDay=previous.day<observed;
    for(const cadence of ['weekly','monthly']){
      const start=periodStart(cadence,observed);
      if(w[cadence]?.day===start)continue;
      const p=freshPeriod(start,true);
      // A v6 save proves which actions occurred today; older days have no event ledger.
      if(w[cadence]===undefined && previous.day>=start){
        p.packs=previous.packs;
        for(const key of ['seen','sets','wraps'])p[key]=[...new Set(previous[key])].slice(0,32);
        if(cadence==='weekly'){
          const members=deckIds.get(goalsFor(cadence,p)[1].deck);
          p.deckArticles=p.seen.filter(id=>members?.has(id));
        }
      }
      w[cadence]=p;
    }
    if(previous.day>=w.weekly.day && (previous.packs||previous.seen.length))
      recordMetric(w.weekly,'activeDays',String(previous.day));
    if(changedDay)w.daily=freshPeriod(observed);
    restoreMetrics(w.daily,'daily');
    restoreMetrics(w.weekly,'weekly');
    return w.daily;
  }
  function onInspect(wallet,id) {
    roll(wallet);
    let changed=recordMetric(wallet.weekly,'activeDays',String(wallet.daily.day));
    for(const cadence of cadences){
      const p=wallet[cadence];
      if(noteDistinct(p.seen,id,32))changed=true;
      if(cadence!=='monthly' && recordMetric(p,'inspectSets',setForId(id)))changed=true;
      if(cadence==='daily' && deckIds.get(dailyTheme(p.day))?.has(id) && recordMetric(p,'dailyDeck',id))changed=true;
      if(cadence==='weekly' && deckIds.get(goalsFor(cadence,p)[1].deck)?.has(id)){
        if(noteDistinct(p.deckArticles,id,32))changed=true;
      }
    }
    return changed;
  }
  function onFile(wallet,packId,cards) {
    roll(wallet);
    recordMetric(wallet.weekly,'activeDays',String(wallet.daily.day));
    for(const cadence of cadences){
      const p=wallet[cadence];p.packs=Math.min(Number.MAX_SAFE_INTEGER,p.packs+1);
      noteDistinct(p.wraps,packId,32);
      const members=cadence==='monthly'?deckIds.get(goalsFor(cadence,p)[1].deck):null;
      for(const card of cards){
        noteDistinct(p.sets,card.set,32);
        recordMetric(p,'filedSubjects',card.canonicalId||card.id);
        recordMetric(p,'rarities',card.rarity);
        if(members?.has(card.id))noteDistinct(p.deckArticles,card.id,32);
      }
    }
  }
  const storyRewards=[
    {id:'cinema',title:'The Last Showing',cents:150,test:s=>s.step===8 && (!s.lanternRequired || s.lanternSolved)},
    {id:'post',title:'The Night Post',cents:200,test:s=>s.chapterTwo?.step===5},
    {id:'bird',title:'Return to Sender',cents:300,test:s=>s.transit?.furthest===5}
  ];
  function payStories(w,story) {
    for(const item of storyRewards) if(!w.storyPaid.includes(item.id)&&item.test(story)){
      w.storyPaid.push(item.id);w.cents=Math.min(Number.MAX_SAFE_INTEGER,w.cents+item.cents);
    }
  }
  const boxSize = 20;
  function buyPrice(pack, quantity = 1) {
    if (!pack || !Number.isSafeInteger(quantity) || quantity < 1) return null;
    const unit = pack.atlas ? pack.cost : pack.id === 'midnight' ? 25 : pack.id === 'transit' ? 100 : pack.parent ? 150 : 75;
    // Seventeen singles pay for each complete box of twenty; loose packs are full price.
    const total = unit * (Math.floor(quantity / boxSize) * 17 + quantity % boxSize);
    return Number.isSafeInteger(total) && total > 0 ? total : null;
  }
  window.OddExchange={finishes,cash,price,buyback,offers,eligibleCopies,fresh,valid,roll,today,progress,goalsFor,nextReset,cadences,onFile,onInspect,payStories,storyRewards,buyPrice,day};
})();

(() => {
  const engine=()=>window.OddEngine;
  const saved=()=>engine().state.story;
  const has=id=>!!id && saved().printStars?.[id]===true;
  const excluded=()=>saved().excludePrintStars!==false;
  const any=counts=>Object.values(counts?.serials||{}).some(list=>list.some(has));
  function change(update) {return engine().campaignTransaction(state=>{update(state.story);return true;});}
  function star(id,label){
    const b=document.createElement('button');b.type='button';b.className='copy-star';b.dataset.copyStar=id;
    function paint(){const on=has(id);b.textContent=on?'★ Favorited':'☆ Favorite';b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',(on?'Unfavorite ':'Favorite ')+label);}
    b.addEventListener('printstar',paint);
    b.onclick=()=>{
      const scope=b.closest('dialog')||document;
      const ok=change(story=>{if(!story.printStars||typeof story.printStars!=='object')story.printStars={};if(has(id))delete story.printStars[id];else story.printStars[id]=true;});
      if(!ok){b.textContent='Could not save · retry';return;}
      document.querySelectorAll('[data-copy-star]').forEach(other=>other.dispatchEvent(new Event('printstar')));
      const on=has(id);
      window.AtlasFeedback?.play(on?'favorite':'unfavorite');
      if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
      // A save can redraw the row. Only pulse the star in the active view.
      const target=b.isConnected?b:scope.querySelector('[data-copy-star="'+CSS.escape(id)+'"]');
      target?.animate?.(on?[
        {transform:'scale(.94)',boxShadow:'0 0 0 0 #f4cf8380'},
        {transform:'scale(1.08)',boxShadow:'0 0 0 2px #f4cf8380',offset:.32},
        {transform:'none',boxShadow:'0 0 0 7px #f4cf8300'}
      ]:[{transform:'scale(.92)'},{transform:'none'}],{duration:on?360:180,easing:'ease-out'});
    };
    paint();return b;
  }
  function control(refresh){
    const label=document.createElement('label'),box=document.createElement('input');label.className='favorite-policy';
    box.type='checkbox';box.checked=excluded();box.onchange=()=>{const ok=change(s=>{s.excludePrintStars=box.checked;});if(!ok)box.checked=excluded();refresh();};
    label.append(box,'Exclude favorites from selling');return label;
  }
  window.WikiFavorites={has,any,star,control,protected:id=>excluded()&&has(id)};
})();
