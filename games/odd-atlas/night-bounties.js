// All offers are for exact loose spares. Listed or traded copies have already
// left the inventory. Rebuild this list inside the transaction before removing one.
(() => {
  'use strict';
  const cards=new Map(ODD_CARDS.map(c=>[c.id,c]));
  const week=()=>Math.floor((Date.now()-Date.UTC(2026,11,28))/604800000);
  const title=p=>cards.get(p.subject).title;
  const stamp=p=>WikiSpecialPrints.edition(p.serial)?.key;
  const sort=(a,b)=>b.grade-a.grade||a.serial.localeCompare(b.serial);
  function inventory(state){
    const guard=WikiBinderSales.locks(state),loose=[],heldBack=[],filed=new Map(),counts=new Map();
    // Use the same exact placements and completed-book sale policy as My Cards.
    for(const p of guard.filed.values()){
      const d=p.deck;
      counts.set(d.rewardKey,d.night?d.filled:(counts.get(d.rewardKey)||0)+1);
      if(!filed.has(p.subject))filed.set(p.subject,[]);
      filed.get(p.subject).push(p);
    }
    const location=d=>{
      if(d.half)return d.title;
      const n=counts.get(d.rewardKey)||0,total=d.cards.length;
      const status=n===total?' · Complete':state.wallet.deckHonors?.[d.rewardKey]||
        d.binder&&state.rewards['mastery:'+d.id]?' · Previously complete':'';
      return d.title+' · '+n+'/'+total+status;
    };
    for(const [subject,c] of Object.entries(state.collection)){
      const card=cards.get(subject);
      if(!card||!OddEngine.drawable(subject)||card.campaignFinish)continue;
      const held=OddExchange.finishes.reduce((n,f)=>n+(c[f]||0),0);
      for(const finish of OddExchange.finishes){
        if(finish==='Archive'||finish==='Illustrator')continue;
        (c.serials?.[finish]||[]).forEach((serial,i)=>{
          const grade=c.prints[finish][i];
          if(!Number.isInteger(grade))return;
          const copy={subject,finish,grade,serial,limit:held-1};
          const reasons=[],slot=guard.filed.get(serial);
          if(slot)reasons.push(location(slot.deck));
          else if(guard.blocks(subject,serial,finish)){
            const names=guard.extras(copy)?.map(p=>p.deck.title)||[];
            reasons.push('Protected extras · '+names.join(', '));
          }
          if(state.story.printStars?.[serial])reasons.push('Favorite');
          if(WikiSpecialPrints.edition(serial)?.night)reasons.push('Night print');
          if(held<2)reasons.push('Last copy');
          if(reasons.length)heldBack.push({...copy,reasons,slot});
          else loose.push(copy);
        });
      }
    }
    return {loose:loose.sort(sort),heldBack,filed,location};
  }

  const daily=[
    ['creases','Folded corners','One spare Standard with a float of at least 0.800000.',
      p=>p.grade>=800000,'q1811550','invisible'],
    ['photos','The darkroom','Two spare Standards with a float below 0.200000.',
      p=>p.grade<200000,'q972417','struck'],
    ['dots','Three of a kind','Three different spare Standard subjects. Any condition.',
      ()=>true,'q3115080','deleted']
  ];
  function jobs(){
    const index=((week()%daily.length)+daily.length)%daily.length;
    const [id,name,note,accept,subject,key]=daily[index];
    const take=(pile,n,match,unique=false)=>{
      const picks=[],seen=new Map();
      for(const p of pile)if(match(p)&&(seen.get(p.subject)||0)<(unique?1:p.limit)){
        seen.set(p.subject,(seen.get(p.subject)||0)+1);picks.push(p);if(picks.length===n)break;
      }
      return picks;
    };
    const plywood=p=>p.subject==='q219803'&&p.grade>=900000&&['Standard','Holographic'].includes(p.finish);
    const everyday=p=>p.finish==='Standard'&&accept(p);
    const common=p=>p.finish==='Standard'&&(cards.get(p.subject).rarity==='Common'||cards.get(p.subject).popularityTier<=2);
    const ice=p=>stamp(p)==='ice',puck=p=>p.subject==='q508918'&&p.finish==='Standard'&&p.grade>=800000;
    return [
      {id:'wood',name:'Splinters wanted',note:'A spare Plywood with a float of 0.900000 or higher. Standard or Holographic. “The worse, the better.”',
        subject:'q219803',key:'splinter',n:1,points:3,
        matches:plywood,pick:pile=>take(pile,1,plywood)},
      {id,name,note,subject,key,n:index+1,points:1,
        matches:everyday,pick:pile=>take(pile,index+1,everyday,index===2)},
      {id:'stack',name:'“Don’t ask.”',note:'47 loose Standards of the same common subject. I’ll take the most worn copies first.',
        subject:'q159964',key:'struck',n:47,points:4,matches:common,
        pick:pile=>{
          const groups=new Map();
          for(const p of pile){
            if(!common(p))continue;
            if(!groups.has(p.subject))groups.set(p.subject,[]);
            const rows=groups.get(p.subject);if(rows.length<p.limit)rows.push(p);if(rows.length===47)return rows;
          }
          return [...groups.values()].sort((a,b)=>b.length-a.length)[0]||[];
        }},
      {id:'ice',name:'Cold storage',note:'Three different Ice subjects plus one spare Standard Hockey puck at 0.800000 or higher.',
        subject:'q508918',key:'invisible',n:4,points:5,
        matches:p=>ice(p)||puck(p),
        pick:pile=>take(pile,3,p=>ice(p)&&(p.subject!=='q508918'||p.limit>=2),true)
          .concat(take(pile,1,puck))}
    ];
  }
  const redeemed=(red,id,w)=>red.bounties?.[id]?.week>=w;
  function redeem(ctx,job,picks,w,gift){
    return ctx.transact((state,red,credit)=>{
      if(w!==week()||redeemed(red,job.id,w))return false;
      const required=job.pick(inventory(state).loose);
      if(required.length!==job.n||required.some((p,i)=>p.serial!==picks[i]?.serial||p.grade!==picks[i].grade||
        p.subject!==picks[i].subject||p.finish!==picks[i].finish))return false;
      const removed=new Set();
      for(const p of required){
        const c=state.collection[p.subject],ids=c.serials[p.finish],i=ids.indexOf(p.serial);
        if(i<0||removed.has(p.serial))return false;
        const purchased=c.purchased?.[p.finish]||0;
        if(i>=ids.length-purchased)c.purchased[p.finish]--;
        ids.splice(i,1);c.prints[p.finish].splice(i,1);c[p.finish]--;removed.add(p.serial);
      }
      if(state.story.myPackPrints)state.story.myPackPrints=state.story.myPackPrints.filter(id=>!removed.has(id));
      credit(gift.subject,gift.finish,gift.grade,true,gift.serial);
      red.trust+=job.points;(red.bounties??={})[job.id]={week:w,serial:gift.serial};
      return true;
    });
  }
  function el(tag,text,cls){
    const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;
  }
  function button(label,click,cls='nr-btn'){
    const b=el('button',label,cls);b.type='button';b.onclick=click;return b;
  }
  const edition=p=>title(p)+' · '+(WikiPrintTreatment(p.subject,p.finish,p.grade,p.serial)||p.finish);
  function describe(p){
    const style=WikiPrintTreatment(p.subject,p.finish,p.grade,p.serial);
    return title(p)+' · '+p.finish+(style?' · '+style:'')+' · '+(p.grade/1e6).toFixed(6)+' · № '+p.serial.toUpperCase();
  }
  function showProtected(ctx,job,copies){
    const {body}=ctx;
    const list=el('div','','nw-protected');
    const more=button('Show more',append,'nr-back');
    // A broad job can match thousands of one-off copies. Lead with binder
    // matches and keep the rest searchable without mounting every card.
    const priority=p=>p.slot?0:p.reasons.includes('Favorite')?1:2;
    copies.sort((a,b)=>priority(a)-priority(b)||sort(a,b));
    let start=0,visible=copies;
    const search=el('input','','nw-search');
    search.type='search';search.placeholder='Search protected cards or binders';
    search.setAttribute('aria-label',search.placeholder);
    search.oninput=()=>{
      const query=search.value.trim().toLowerCase();
      visible=query?copies.filter(p=>[title(p),p.serial,p.finish,...p.reasons].join(' ').toLowerCase().includes(query)):copies;
      start=0;list.replaceChildren();
      if(!visible.length)list.append(el('p','No protected matches found.','nr-muted'));
      append();
    };
    function append(){
      const stop=Math.min(start+12,visible.length);
      for(;start<stop;start++){
        const p=visible[start],row=el('div','','nw-row');
        const inspect=button(describe(p),()=>ctx.inspect(p,[p]),'nr-copy');
        row.append(inspect,el('strong',p.reasons.join(' · '),'nw-reason'));
        if(p.slot&&!p.slot.deck.half){
          row.append(button(p.slot.deck.night?'View night binder':'Manage in binder',()=>{
            // The regular picker owns swaps, explicit removal and completion warnings.
            // Return to fresh offers, never resume a pre-approved trade.
            if(!WikiFilingDialog.open({serial:p.serial,onChange:ctx.refresh}))ctx.refresh();
          },'nr-back'));
        }
        list.append(row);
      }
      more.hidden=start>=visible.length;
    }
    append();
    body.replaceChildren(button('‹ Wanted',ctx.refresh,'nr-back'),el('h2',job.name,'nr-title'),
      el('p','These matches stay with you. A binder change is a separate action. You’ll review the trade again afterward.','nr-muted'),
      ...(copies.length>12?[search]:[]),list,more);
    body.closest('dialog').scrollTop=0;
  }
  function receipt(stock,picks){
    const counts=new Map();
    for(const p of picks)counts.set(p.subject,(counts.get(p.subject)||0)+1);
    const summary=el('section','','nw-safe');
    summary.append(el('strong','From My Cards · Loose copies only'));
    for(const [subject,taken] of counts){
      const p=picks.find(item=>item.subject===subject);
      const left=p.limit+1-taken;
      summary.append(el('span',title(p)+' · '+taken+' leaving · '+left+(left===1?' original kept':' originals kept')));
      for(const copy of stock.filed.get(subject)||[]){
        summary.append(el('small','Stays in '+stock.location(copy.deck)+' · № '+copy.serial.slice(0,12).toUpperCase()));
      }
    }
    summary.append(el('b','No binder loses a card.'));
    return summary;
  }
  function render(ctx){
    const {body}=ctx,w=week(),stock=inventory(ctx.state);
    const label=new Date(Date.UTC(2026,11,28)+(w+1)*604800000).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
    body.append(el('h2','Wanted','nr-title'),el('p','New requests '+label+'. Only spare, unfiled copies qualify. Favorites and night prints stay with you.','nr-muted'));
    const grid=el('div','','nr-shelves');body.append(grid);
    for(const job of jobs()){
      const picks=job.pick(stock.loose),done=redeemed(ctx.red,job.id,w);
      const matches=done?[]:stock.heldBack.filter(job.matches);
      const offer=el('article','','nr-wanted');
      offer.dataset.job=job.id;
      const gift={subject:job.subject,finish:'Full Art',grade:40404,serial:ctx.mint(job.subject,'Full Art',job.key)};
      const prize=button(edition(gift)+' · +'+job.points+' trust',()=>ctx.inspect(gift),'nr-prize');
      const review=button(done?'Collected':picks.length+' / '+job.n+' ready'+(picks.length===job.n?' · Review':''),()=>{
        body.replaceChildren(el('h2',job.name,'nr-title'),el('p','You receive','nr-muted'),prize,receipt(stock,picks),el('p','You permanently give up '+picks.length+' '+(picks.length===1?'print':'prints')+'. Tap a row to inspect the exact copy.','nr-muted'));
        const items=el('div','','nr-give');
        for(const p of picks)items.append(button(describe(p),()=>ctx.inspect(p,picks),'nr-copy'));
        const submit=button('Trade '+picks.length+' for '+WikiSpecialPrints.byKey(job.key).name,()=>{
          submit.disabled=true;
          const ok=redeem(ctx,job,picks,w,gift);
          ctx.refresh();
          ctx.notice(ok?edition(gift)+' filed · +'+job.points+' trust':'Offer changed or unavailable. No prints traded.');
          if(ok){
            ctx.inspect(gift);
            const first=picks[0];
            ctx.react?.({kind:'trade',id:job.id,title:title(gift),subject:gift.subject,key:job.key,
              count:picks.length,given:title(first),grade:first.grade,finish:first.finish});
          }
        });
        body.append(items,button('Keep my cards',ctx.refresh,'nr-back'),submit);
        body.closest('dialog').scrollTop=0;
      });
      review.disabled=done||picks.length!==job.n;
      offer.append(el('h3',job.name),el('p',job.note));
      if(!done)offer.append(prize);
      if(!done&&job.id==='stack'&&picks.length){
        offer.append(el('small',title(picks[0])+' · You keep at least one copy.','nw-hint'));
      }
      if(matches.length){
        const blocked=button(matches.length+' protected · See why',()=>showProtected(ctx,job,matches),'nw-why');
        blocked.dataset.protected=job.id;
        offer.append(blocked);
      }
      if(!done&&picks.length){
        const hold=button('Set aside matches',()=>{
          const rows=el('div','','nr-give');
          for(const p of picks){
            const row=el('div','','nr-hold');
            const label=title(p)+' · '+p.finish+' · '+(p.grade/1e6).toFixed(6);
            row.append(button(label+' · № '+p.serial.slice(0,12).toUpperCase(),()=>ctx.inspect(p,picks),'nr-copy'),
              WikiFavorites.star(p.serial,label));
            rows.append(row);
          }
          const tip=ctx.state.story.excludePrintStars===false?
            'You currently allow sales of favorites. Turn on “Exclude favorites from selling” to protect them in a bulk sale.':
            'Favorite a print to keep it out of bulk sales. Remove the star in My Cards to offer it to the clerk again.';
          body.replaceChildren(el('h2',job.name,'nr-title'),el('p',tip,'nr-muted'),rows,button('Done',ctx.refresh));
          body.closest('dialog').scrollTop=0;
        },'nr-prize');
        hold.dataset.hold=job.id;
        offer.append(hold);
      }
      offer.append(review);grid.append(offer);
    }
  }
  WikiNight.register('bounties',{title:'Wanted',description:'Trade loose spares for special prints',render});
})();
