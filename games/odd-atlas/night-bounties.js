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
          if(window.WikiMonthly?.isSerial(serial))reasons.push('Monthly trophy');
          else if(slot)reasons.push(location(slot.deck));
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

  const rotating=[
    ['creases','Folded corners','Float 0.800000 or higher',
      p=>p.grade>=800000,'q1811550','invisible'],
    ['photos','The darkroom','2 Standards · Float below 0.200000 each',
      p=>p.grade<200000,'q972417','struck'],
    ['dots','Three of a kind','3 Standards · Different subjects, any float',
      ()=>true,'q3115080','deleted']
  ];
  const rotation=w=>((w%rotating.length)+rotating.length)%rotating.length;
  function jobs(w){
    const index=rotation(w);
    const [id,name,note,accept,subject,key]=rotating[index];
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
      {id:'ice',name:'Cold storage',subject:'q508918',key:'invisible',n:4,points:5,
        parts:[
          {name:'Ice',n:3,match:ice,distinct:true,note:'3 Ice editions · Different subjects, any float'},
          {name:'Hockey puck',n:1,match:puck,subject:'q508918',note:'Standard · Float 0.800000 or higher'}
        ],
        pick:pile=>take(pile,3,p=>ice(p)&&(p.subject!=='q508918'||p.limit>=2),true)
          .concat(take(pile,1,puck))},
      {id:'wood',name:'Splinters wanted',
        subject:'q219803',key:'splinter',n:1,points:3,
        parts:[{name:'Plywood',n:1,match:plywood,subject:'q219803',note:'Standard or Holographic · Float 0.900000 or higher'}],
        pick:pile=>take(pile,1,plywood)},
      {id,name,subject,key,n:index+1,points:1,
        parts:[{name:'Standard',n:index+1,match:everyday,note,distinct:index===2}],
        pick:pile=>take(pile,index+1,everyday,index===2)},
      {id:'stack',name:'“Don’t ask.”',
        subject:'q159964',key:'struck',n:47,points:4,
        parts:[{name:'Common',n:47,match:common,note:'47 Standards · Same common subject'}],
        pick:pile=>{
          const groups=new Map();
          for(const p of pile){
            if(!common(p))continue;
            if(!groups.has(p.subject))groups.set(p.subject,[]);
            const rows=groups.get(p.subject);if(rows.length<p.limit)rows.push(p);if(rows.length===47)return rows;
          }
          return [...groups.values()].sort((a,b)=>b.length-a.length)[0]||[];
        }}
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
      WikiNight.awardTrust(red,job.points);(red.bounties??={})[job.id]={week:w,serial:gift.serial};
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
  const float=p=>(p.grade/1e6).toFixed(6);
  function advice(p){
    if(p.reasons.includes('Monthly trophy'))return 'Monthly trophies stay with you. Find a regular copy.';
    if(p.limit===0)return 'Your only copy of '+title(p)+(p.slot?' is in '+p.slot.deck.title:' stays with you')+'. Find another copy.';
    if(p.slot)return 'Filed in '+p.slot.deck.title+'. Find a loose copy or swap this one in the binder first.';
    if(p.reasons.includes('Favorite'))return 'Use a different copy or remove the star in My Cards.';
    if(p.reasons.includes('Night print'))return 'Night prints stay with you. Find a regular copy.';
    return 'Your binder settings also protect spare copies of this card.';
  }
  function showPart(ctx,job,part,copies,matched,tip,back,explain=false){
    const {body}=ctx;
    const returnLink=button('‹ Wanted',back,'nr-back');
    body.replaceChildren(returnLink,el('h2',part.name,'nr-title'),
      el('p',job.name+' · '+part.note,'nr-muted'));
    if(tip&&!explain)body.append(el('p',tip,'nr-muted'));
    body.append(el('p','You keep at least one copy of each subject, in any edition. Favorites and cards in binders stay put.','nr-muted'));
    const sources=el('div','','nw-sources');
    function finder(card){
      const behind=new Set(document.querySelectorAll('dialog[open]'));
      OddCatalogBrowser.showCardRoutes(card,OddEngine,id=>{
        document.querySelector('#guide-dialog[open]')?.close();
        window.WikiOpenShop(id);
      });
      // A finder can hand off to the market, shop or a pack opening.
      // Rebuild matches only when the collector returns to this request.
      const resume=()=>queueMicrotask(()=>{
        if(!returnLink.isConnected||!body.closest('dialog')?.open)return;
        const next=[...document.querySelectorAll('dialog[open]')].find(d=>!behind.has(d));
        if(next)next.addEventListener('close',resume,{once:true});
        else back();
      });
      document.querySelector('.card-finder[open]')?.addEventListener('close',resume,{once:true});
    }
    if(part.subject){
      sources.append(el('p','Check the finish and float before buying. The finder shows all copies.','nr-muted'),
        button('Find '+part.name+' copies & packs',()=>finder(cards.get(part.subject))));
    }else if(part.name==='Ice'){
      sources.append(el('p','Look for “Ice” on a Full Art card. An ordinary card about snow or hockey won’t count. Choose a subject to find copies and packs.','nr-muted'));
      const options=el('div','','nw-options');
      const deck=OddCatalogBrowser.collectingDecks().find(d=>d.rewardKey==='edition:ice');
      for(const card of deck?.cards||[]){
        if(!matched.some(p=>p.subject===card.id))options.append(button(card.title,()=>finder(card),'nr-copy'));
      }
      sources.append(options);
    }else{
      const hint=job.id==='stack'?'Your largest eligible stack fills automatically, most worn first. You need a 48th copy of the subject to keep.':
        job.id==='dots'?'Look for three titles in My Cards with more than one copy each.':
        'Check the float in My Cards. Lower numbers mean less wear. The most worn qualifying spares fill these slots first.';
      const browse=button('View loose Standards in My Cards',()=>{
        const sort=job.id==='creases'?'high':job.id==='photos'?'low':'copies';
        const search=job.id==='stack'&&matched.length?title(matched[0]):'';
        body.closest('dialog').close('navigate');
        OddBinder.openCards({scope:'loose',finish:'Standard',sort,search,returnLabel:'Back to Wanted',onReturn:()=>{
          // Recompute matches after filing or starring. Only reopen a requirement,
          // never a matched print or a review. An expired job stays on the board.
          WikiNight.open('bounties');
          const offer=document.querySelector('.nr-room[open] [data-job="'+job.id+'"]');
          if(!offer)return;
          offer.scrollIntoView({block:'center'});
          const why=explain&&offer.querySelector('[data-protected]');
          (why||offer.querySelector('.nw-pile,button.nw-slot[data-state=empty]'))?.click();
        }});
      });
      sources.append(el('p',hint,'nr-muted'),browse);
    }
    if(!explain)body.append(sources);
    body.closest('dialog').scrollTop=0;
    if(!copies.length)return;
    const list=el('div','','nw-protected');
    const more=button('Show more',append,'nr-back');
    // A broad job can match thousands of one-off copies.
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
        row.append(el('span',advice(p),'nw-advice'));
        if(p.slot&&p.limit>0&&!p.slot.deck.half){
          row.append(button(p.slot.deck.night?'View night binder':'Manage in binder',()=>{
            // The regular picker owns swaps, explicit removal and completion warnings.
            // Return to fresh offers, never resume a pre-approved trade.
            if(!WikiFilingDialog.open({serial:p.serial,onChange:back}))back();
          },'nr-back'));
        }
        list.append(row);
      }
      more.hidden=start>=visible.length;
    }
    append();
    body.append(el('h3','Why these copies can’t be traded','nw-subtitle'),
      ...(copies.length>12?[search]:[]),list,more);
    if(explain)body.append(sources);
  }
  function thumbnail(ctx,copy,symbol){
    const frame=el('span',copy?'':symbol,'nw-face');
    if(copy)frame.append(ctx.card(copy));
    else frame.setAttribute('aria-hidden','true');
    return frame;
  }
  function reward(ctx,job,gift){
    const prize=button('',()=>ctx.inspect(gift),'nr-prize');
    const name=WikiSpecialPrints.byKey(job.key).name;
    const info=el('span','','nw-label');
    info.append(el('small','You get · +'+job.points+' trust','nw-kicker'),el('strong',title(gift)),el('span',name+' edition'));
    prize.setAttribute('aria-label','Inspect reward · '+title(gift)+' · '+name+' · +'+job.points+' trust');
    prize.append(thumbnail(ctx,gift),info,el('span','Inspect ↗','nw-link'));
    return prize;
  }
  function partTip(stock,part,matched,blocked){
    if(matched.length===part.n)return '';
    if(part.subject){
      const copy=blocked[0];
      if(copy)return advice(copy);
      const other=[...stock.loose,...stock.heldBack].find(p=>p.subject===part.subject&&
        (p.finish==='Standard'||part.name==='Plywood'&&p.finish==='Holographic'));
      if(other)return 'Your '+part.name+' has a float of '+float(other)+'. Find a more worn copy.';
    }
    if(part.name==='Ice'){
      if(stock.loose.some(p=>p.subject==='q508918'&&p.limit<2&&part.match(p))){
        return 'You need to keep one puck. Find a different Ice subject or another Hockey puck.';
      }
      if(blocked.length===1)return advice(blocked[0]);
      if(stock.loose.filter(part.match).length>matched.length)return 'Two Ice cards with the same title fill just one slot.';
    }
    if(part.n===47)return (matched.length?title(matched[0])+' · ':'')+'Most worn first. Keep at least one copy.';
    return '';
  }
  // Draw each requirement independently. A lone Standard puck always belongs
  // in slot four, even when none of the three Ice slots has a match.
  function addPart(ctx,offer,job,part,offset,stock,picks,back){
    const matched=picks.filter(part.match);
    const blocked=stock.heldBack.filter(p=>part.match(p)&&
      (!part.distinct||!matched.some(m=>m.subject===p.subject))&&
      (job.id!=='stack'||!matched.length||p.subject===matched[0].subject));
    const priority=p=>p.slot?0:p.reasons.includes('Favorite')?1:2;
    blocked.sort((a,b)=>priority(a)-priority(b)||sort(a,b));
    const tip=partTip(stock,part,matched,blocked);
    const details=()=>showPart(ctx,job,part,blocked,matched,tip,back);
    const section=el('section','','nw-part');
    const group=el('div','','nw-slots');
    group.dataset.size=String(part.n);
    section.setAttribute('aria-label',part.name+' · '+matched.length+' of '+part.n+' matched');
    if(part.n!==1)section.append(el('strong',part.note,'nw-rule'));
    if(job.id==='stack'){
      const pile=button('',details,'nw-pile');
      pile.setAttribute('aria-label',matched.length+' of 47 Standards matched. See requirements.');
      for(let i=0;i<part.n;i++){
        const mark=el('span','','nw-slot');
        mark.dataset.slot=String(i);mark.dataset.state=i<matched.length?'matched':'empty';
        pile.append(mark);
      }
      group.append(pile);
      if(matched.length===part.n)section.append(el('strong',title(matched[0]),'nw-rule'));
    }else{
      for(let i=0;i<part.n;i++){
        const p=matched[i],specific=!!part.subject,held=specific&&blocked[0];
        const slot=button('',p?()=>ctx.inspect(p,picks):details,'nw-slot');
        const name=part.name+(part.n>1?' '+(i+1):'');
        const status=p?'✓ Matched':held?(held.limit===0?'Only copy':held.slot?'In binder':'Unavailable'):
          part.name==='Ice'||specific?'Find ↗':'Needed · Why?';
        slot.dataset.slot=String(offset+i);
        slot.dataset.state=p?'matched':held?'held':'empty';
        slot.setAttribute('aria-label',name+' · '+part.note+' · '+(p?'Inspect matched '+describe(p):status+' · See requirements'));
        const label=el('span','','nw-label');
        label.append(el('strong',name));
        if(part.n===1)label.append(el('span',part.note));
        if(p)label.append(el('span',(specific?p.finish:title(p))+' · '+float(p),'nw-print'));
        label.append(el('b',status,'nw-state'));
        slot.append(thumbnail(ctx,p,part.name==='Ice'?'❄':String(offset+i+1).padStart(2,'0')),label);
        group.append(slot);
      }
    }
    section.append(group);
    if(tip)section.append(el('small',tip,'nw-hint'));
    if(blocked.length){
      const why=button('Why '+(blocked.length===1?'this '+part.name+' copy doesn’t':'some '+part.name+' copies don’t')+' count ›',
        ()=>showPart(ctx,job,part,blocked,matched,tip,back,true),'nw-why');
      why.dataset.protected=job.id;
      section.append(why);
    }
    offer.append(section);
    return part.n-matched.length;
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
  function reviewTrade(ctx,job,stock,picks,w,gift,back){
    const {body}=ctx;
    const items=el('div','','nr-give');
    picks.forEach((p,i)=>items.append(button((i+1)+'. '+describe(p),()=>ctx.inspect(p,picks),'nr-copy')));
    body.replaceChildren(button('‹ Wanted',back,'nr-back'),el('h2',job.name,'nr-title'),
      el('p','You permanently give up '+picks.length+' '+(picks.length===1?'print':'prints')+'. Tap to inspect each copy.','nr-muted'),
      items,receipt(stock,picks),reward(ctx,job,gift));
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
    body.append(button('Keep my cards',back,'nr-back'),submit);
    body.closest('dialog').scrollTop=0;
  }
  function render(ctx){
    const {body}=ctx,w=week(),stock=inventory(ctx.state);
    const label=new Date(Date.UTC(2026,11,28)+(w+1)*604800000).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
    body.append(el('h2','Wanted','nr-title'),
      el('p','Spare cards fill these slots automatically. You keep at least one copy of each subject. Binder cards and favorites stay put. Nothing leaves until you confirm.','nr-muted'));
    if(ctx.rank>=4){
      const [id,name,note,,subject,key]=rotating[rotation(w+1)];
      const preview=el('details','','nr-muted nr-advance');
      preview.append(el('summary','Lookout · Next week’s request'),
        el('strong',name+' · '+label),el('p',id==='creases'?'1 Standard · '+note:note),
        el('p','Reward · '+cards.get(subject).title+' · '+WikiSpecialPrints.byKey(key).name+' · +1 trust'));
      body.append(preview);
    }
    const grid=el('div','','nr-shelves');body.append(grid);
    for(const job of jobs(w)){
      const offer=el('article','','nr-wanted');
      offer.dataset.job=job.id;
      grid.append(offer);
      const heading=el('header','','nw-heading');
      heading.append(el('h3',job.name));offer.append(heading);
      if(redeemed(ctx.red,job.id,w)){
        const done=button('Collected · '+WikiSpecialPrints.byKey(job.key).name,()=>{},'nw-review');
        done.disabled=true;
        offer.append(done);
        continue;
      }
      const picks=job.pick(stock.loose);
      const gift={subject:job.subject,finish:'Full Art',grade:40404,serial:ctx.mint(job.subject,'Full Art',job.key)};
      heading.append(el('span',picks.length+' / '+job.n+' matched','nw-count'));
      offer.append(el('span','You give','nw-kicker'));
      const room=body.closest('dialog');
      let top=0;
      const back=()=>{ctx.refresh();room.scrollTop=top;};
      offer.addEventListener('click',()=>{top=room.scrollTop;},true);
      let offset=0;
      const missing=[];
      for(const part of job.parts){
        const left=addPart(ctx,offer,job,part,offset,stock,picks,back);
        const unit=part.name==='Common'?(left===1?'more copy':'more copies'):
          part.name==='Hockey puck'?'puck':part.name==='Standard'&&left>1?'Standards':part.name;
        if(left)missing.push(left+' '+unit);
        offset+=part.n;
      }
      offer.append(reward(ctx,job,gift));
      if(picks.length){
        const hold=button('★ Keep a matched card out of the trade',()=>{
          const rows=el('div','','nr-give');
          for(const p of picks){
            const row=el('div','','nr-hold');
            const label=title(p)+' · '+p.finish+' · '+(p.grade/1e6).toFixed(6);
            row.append(button(label+' · № '+p.serial.slice(0,12).toUpperCase(),()=>ctx.inspect(p,picks),'nr-copy'),
              WikiFavorites.star(p.serial,label));
            rows.append(row);
          }
          const tip='Star a card to keep it. The clerk will look for another spare. Remove the star in My Cards to offer it again.'+
            (ctx.state.story.excludePrintStars===false?' Your settings still allow bulk sales of favorites.':'');
          body.replaceChildren(el('h2',job.name,'nr-title'),el('p',tip,'nr-muted'),rows,button('Done',back));
          body.closest('dialog').scrollTop=0;
        },'nw-why');
        hold.dataset.hold=job.id;
        offer.append(hold);
      }
      const review=button(missing.length?'Still need '+missing.join(' + '):'Review trade · '+picks.length+(picks.length===1?' card':' cards'),
        ()=>reviewTrade(ctx,job,stock,picks,w,gift,back),'nw-review');
      review.disabled=!!missing.length;
      offer.append(review);
    }
    body.append(el('p','New requests '+label+'.','nr-muted'));
  }
  WikiNight.register('bounties',{title:'Wanted',description:'Trade loose spares for special prints',render});
})();
