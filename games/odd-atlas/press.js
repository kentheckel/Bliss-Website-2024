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
    const packs=button('Go to Pack Room',api.openPacks);
    const rules=el('p','Open three packs today. Repeats count. Claim one booster per day and only once per issue.');
    const details=el('details');
    details.append(el('summary','Which packs count?'),el('p','A Pack Room pack counts when you open it, a Night pack when you buy it, and a story pack when you file it. Unopened stock and replayed reveals add nothing.'));
    page.append(el('small','WIKITCG   /   ENGLISH EDITION'),el('h2','The Atlas Gazette'),message);
    page.append(rules,details);
    board.replaceChildren(page);
    if(window.WikiNight)board.append(window.WikiNight.classified());
    let issue;
    try{
      const r=await fetch('/api/odd-market?op=press',{signal:AbortSignal.timeout(20000)});
      if(r.ok)issue=(await r.json()).issue;
    }catch{}
    if(!page.isConnected)return;
    if(!issue?.stories?.length){
      message.textContent='No issue available right now. You can still open packs toward today’s goal.';
      page.append(packs,button('Check again',()=>draw(board,api)));return;
    }
    const rows=issue.stories.filter(r=>cards.has(r.id));
    message.textContent=issue.publication+' UTC · Biggest gains among cards in both daily top 1,000 lists. '+(issue.active?
      'Dealers look here first and can pay up to 25% more within their budgets.':'Market bonus unavailable.');
    const lead=cards.get(rows[0]?.id);
    if(!lead){message.textContent='No matching cards in this issue. Check again for the next issue.';page.append(packs);return;}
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
      const state=engine.pressStatus(issue.publication,period.day);
      const status=el('p',{
        today:'You claimed today’s booster. Check back after the daily reset.',
        issue:'You already claimed this issue. Wait for a newer issue.',
        expired:'This issue is too old to claim. Check back for a newer issue.',
        reset:'The day changed. Refresh the issue.',
        opening:'Return here after opening three packs to claim your booster.',
        ready:'Ready to claim. The booster goes to your pack shelf with regular pull odds.'
      }[state]);
      status.setAttribute('role','status');
      reward.append(el('strong','Featured booster · '+pack.title),rules,details,el('div',Math.min(period.packs,3)+'/3 packs opened today','ar-progress'),status);
      if(state!=='ready')reward.append(packs);
      if(state==='ready'){
        const b=button('Claim this issue’s booster',async()=>{
          b.disabled=true;
          const ok=await engine.claimPress(issue.publication,period.day,pack.id).catch(()=>false);
          if(ok){status.textContent='Booster added to your pack shelf.';b.replaceWith(packs);api.toast('Booster added');}
          else {status.textContent='Could not confirm the claim. Refresh the issue to check progress.';b.replaceWith(button('Refresh issue',()=>draw(board,api)));}
        });
        reward.append(b);
      }
      if(state==='reset')reward.append(button('Refresh issue',()=>draw(board,api)));
      page.insertBefore(reward,banner);
    }else rules.after(el('p','This issue has no matching booster. Check back for the next issue.'),packs);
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
