(() => {
  'use strict';
  const finishes=['Archive','Full Art','Illustrator','Holographic','Standard'];
  const multiplier={'Standard':1,'Holographic':5,'Illustrator':20,'Full Art':30};
  const prices={Common:[1,1,1,1,1,2,2,3],Uncommon:[5,8,12,18,22],Rare:[45,75,120,160,200],Mythic:[400,700,1000,1500]};
  const cash=cents=>'$'+(cents/100).toFixed(2);
  function price(card,finish) {
    if (card.campaignCompanion && Object.hasOwn(multiplier,finish)) return card.campaignValue * multiplier[finish];
    if (!Object.hasOwn(multiplier,finish) || !prices[card.rarity]) return 0;
    const hash=Array.from(card.id).reduce((n,c)=>(31*n+c.charCodeAt(0))>>>0,1);
    const tier=prices[card.rarity];
    return tier[hash%tier.length]*multiplier[finish];
  }
  function offers(cards,collection,policy) {
    const rows=[];
    for(const card of cards) {
      const counts=collection[card.id];if(!counts)continue;
      const best=finishes.find(f=>counts[f]>0);
      for(const finish of finishes){
        const unit=price(card,finish), count=counts[finish]||0;
        const available=count-(policy==='best' && finish!==best?0:1);
        if(unit && available>0)rows.push({id:card.id,card,finish,count,unit,available});
      }
    }
    return rows.sort((a,b)=>b.unit-a.unit || a.card.title.localeCompare(b.card.title));
  }
  const day=()=>Math.floor(Date.now()/86400000);
  const freshDay=()=>({day:day(),packs:0,seen:[],sets:[],wraps:[],claimed:[]});
  const fresh=()=>({cents:0,storyPaid:[],daily:freshDay()});
  const goals=[
    [{key:'packs',n:1,title:'File a pack',cash:10},{key:'seen',n:2,title:'Inspect two different articles',cash:5}],
    [{key:'sets',n:3,title:'File cards from three sets',cash:10},{key:'seen',n:3,title:'Inspect three different articles',cash:8}],
    [{key:'wraps',n:2,title:'File two different wrappers',cash:15},{key:'seen',n:1,title:'Inspect an article',cash:5}],
    [{key:'packs',n:2,title:'File two packs',cash:15},{key:'seen',n:2,title:'Inspect two different articles',cash:5}]
  ];
  const today=d=>goals[d.day%goals.length];
  const progress=(d,goal)=>goal.key==='packs'?d.packs:d[goal.key].length;
  function valid(w) {
    const d=w?.daily, counter=n=>Number.isSafeInteger(n)&&n>=0;
    const list=(v,max)=>Array.isArray(v)&&v.length<=max&&v.every(s=>typeof s==='string'&&s.length<=64);
    return w && counter(w.cents) && list(w.storyPaid,3) && w.storyPaid.every(k=>['cinema','post','bird'].includes(k)) && d &&
      counter(d.day) && counter(d.packs) && ['seen','sets','wraps','claimed'].every(k=>list(d[k],10000));
  }
  function roll(w) {if(day()>w.daily.day) w.daily=freshDay();return w.daily;}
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
  const buyPrice=p=>p.id==='midnight'?25:p.id==='transit'?100:p.parent?150:75;
  window.OddExchange={finishes,cash,price,offers,fresh,valid,roll,today,progress,payStories,storyRewards,buyPrice,day};
})();
