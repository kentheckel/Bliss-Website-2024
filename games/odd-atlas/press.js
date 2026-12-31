(() => {
  'use strict';
  const engine=window.OddEngine, cards=new Map(ODD_CARDS.map(c=>[c.id,c]));
  function el(tag,text,cls){
    const n=document.createElement(tag);
    if(text)n.textContent=text;
    if(cls)n.className=cls;
    return n;
  }
  function button(label,run){
    const b=el('button',label,'btn btn-line');b.type='button';b.onclick=run;return b;
  }
  function bestPack(rows){
    const trending=new Set(rows.map(r=>r.id));
    let best,score=0;
    for(const pack of OddMerch.editions){
      if(pack.collectorBase)continue;
      const core=engine.featuredFor(pack.id);
      const value=core.filter(c=>trending.has(c.id)).length/Math.sqrt(core.length||1);
      if(value>score){score=value;best=pack;}
    }
    return best;
  }
  async function draw(board,api){
    const page=el('section',null,'wp-news');
    const message=el('p','Checking the latest two complete days of English Wikipedia readership…');
    page.append(el('small','WIKITCG   /   ENGLISH EDITION'),el('h2','The Atlas Gazette'),message);
    board.replaceChildren(page);
    if(window.WikiNight)board.append(window.WikiNight.classified());
    let issue;
    try{
      const r=await fetch('/api/odd-market?op=press',{signal:AbortSignal.timeout(20000)});
      if(r.ok)issue=(await r.json()).issue;
    }catch{}
    if(!page.isConnected)return;
    if(!issue?.stories?.length){
      message.textContent='The next issue is waiting on two consecutive daily reports from Wikimedia.';
      page.append(button('Check again',()=>draw(board,api)));return;
    }
    const rows=issue.stories.filter(r=>cards.has(r.id));
    message.textContent=issue.publication+' UTC · Biggest gains among cards in both daily top 1,000 lists. '+(issue.active?
      'Dealers look here first and can pay up to 25% more within their budgets.':'Market bonus unavailable.');
    const lead=cards.get(rows[0]?.id);
    if(!lead)return;
    const banner=el('div',null,'wp-lead');
    const previews=rows.map(r=>({subject:r.id,finish:'Standard',preview:true}));
    const print=OddBinder.cardFace(lead.id,'Standard',{interactive:false,compact:true});
    const headline=el('div');
    headline.append(el('small','ON THE RISE'),el('h3',lead.title),el('p',lead.desc),button('Look for this card',()=>WikiMarket.open(null,lead)));
    banner.append(window.WikiInspectCard.trigger(print,previews,previews[0],'The Atlas Gazette'),headline);page.append(banner);
    const pack=bestPack(rows);
    if(pack){
      const reward=el('div',null,'wp-issue');
      const period=engine.fieldwork();
      const claimed=engine.state.story.lastPressIssue>=issue.publication||engine.state.story.pressDay===period.day;
      reward.append(el('strong','Featured booster · '+pack.title),el('p','Open three packs today to earn a related booster. Regular pull odds apply.'));
      const b=button(claimed?'Booster claimed':period.packs<3?period.packs+' / 3 opened today':'Claim this issue’s booster',async()=>{
        b.disabled=true;
        const ok=await engine.claimPress(issue.publication,period.day,pack.id).catch(()=>false);
        b.textContent=ok?'Added to your pack shelf':'Reopen this issue to check your reward.';
        if(ok)api.toast('Booster added');
      });
      b.disabled=claimed||period.packs<3;
      reward.append(b);page.append(reward);
    }
    page.append(el('h3','The daily chart'));
    for(const r of rows){
      const card=cards.get(r.id),a=el('a',card.title),row=el('div',null,'wp-news-row');
      a.href=card.url;a.target='_blank';a.rel='noopener noreferrer';
      row.append(a,el('span',r.views.toLocaleString()+' views · +'+r.gain.toLocaleString()),button('Market',()=>WikiMarket.open(null,card)));
      page.append(row);
    }
    for(const [title,url] of [['Wikimedia · report day',issue.url],['Previous day',issue.previous]]){
      const a=el('a',title);a.href=url;a.target='_blank';a.rel='noopener noreferrer';page.append(a);
    }
  }
  window.WikiPress={draw,bestPack};
})();
