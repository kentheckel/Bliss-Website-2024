// All offers are for exact loose spares. Listed or traded copies have already
// left the inventory. Rebuild this list inside the transaction before removing one.
(() => {
  'use strict';
  const cards=new Map(ODD_CARDS.map(c=>[c.id,c]));
  const week=()=>Math.floor((Date.now()-Date.UTC(2026,11,28))/604800000);
  const title=p=>cards.get(p.subject).title;
  const stamp=p=>WikiSpecialPrints.edition(p.serial)?.key;
  const sort=(a,b)=>b.grade-a.grade||a.serial.localeCompare(b.serial);
  function spares(state){
    const guard=WikiBinderSales.locks(state),loose=[];
    for(const [subject,c] of Object.entries(state.collection)){
      const card=cards.get(subject);
      if(!card||!OddEngine.drawable(subject)||card.campaignFinish)continue;
      const held=OddExchange.finishes.reduce((n,f)=>n+(c[f]||0),0);
      if(held<2)continue;
      const eligible=[];
      for(const finish of OddExchange.finishes){
        if(finish==='Archive'||finish==='Illustrator')continue;
        (c.serials?.[finish]||[]).forEach((serial,i)=>{
          const grade=c.prints[finish][i];
          if(!Number.isInteger(grade)||state.story.printStars?.[serial]||guard.blocks(subject,serial,finish)||
            WikiSpecialPrints.edition(serial)?.night)return;
          eligible.push({subject,finish,grade,serial,limit:held-1});
        });
      }
      for(const p of eligible)loose.push(p);
    }
    return loose.sort(sort);
  }

  const daily=[
    ['creases','Folded corners','One spare Standard with a float of at least 0.800000.',
      p=>p.grade>=800000,'origami','invisible'],
    ['photos','The darkroom','Two spare Standards with a float below 0.200000.',
      p=>p.grade<200000,'camera','struck'],
    ['dots','Three of a kind','Three different spare Standard subjects. Any condition.',
      ()=>true,'discoball','deleted']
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
    return [
      {id:'wood',name:'Splinters wanted',note:'A spare Plywood with a float of 0.900000 or higher. Standard or Holographic. “The worse, the better.”',
        subject:'q219803',key:'splinter',n:1,points:3,
        pick:pile=>take(pile,1,p=>p.subject==='q219803'&&p.grade>=900000&&['Standard','Holographic'].includes(p.finish))},
      {id,name,note,subject,key,n:index+1,points:1,
        pick:pile=>take(pile,index+1,p=>p.finish==='Standard'&&accept(p),index===2)},
      {id:'stack',name:'“Don’t ask.”',note:'47 loose Standards of the same common subject. I’ll take the most worn copies first.',
        subject:'paperclip',key:'struck',n:47,points:4,
        pick:pile=>{
          const groups=new Map();
          for(const p of pile){
            const c=cards.get(p.subject);
            if(p.finish!=='Standard'||!(c.rarity==='Common'||c.popularityTier<=2))continue;
            if(!groups.has(p.subject))groups.set(p.subject,[]);
            const rows=groups.get(p.subject);if(rows.length<p.limit)rows.push(p);if(rows.length===47)return rows;
          }
          return [...groups.values()].sort((a,b)=>b.length-a.length)[0]||[];
        }},
      {id:'ice',name:'Cold storage',note:'Three different Ice subjects plus one spare Standard Hockey puck at 0.800000 or higher.',
        subject:'q508918',key:'invisible',n:4,points:5,
        pick:pile=>take(pile,3,p=>stamp(p)==='ice'&&(p.subject!=='q508918'||p.limit>=2),true)
          .concat(take(pile,1,p=>p.subject==='q508918'&&p.finish==='Standard'&&p.grade>=800000))}
    ];
  }
  const redeemed=(red,id,w)=>red.bounties?.[id]?.week>=w;
  function redeem(ctx,job,picks,w,gift){
    return ctx.transact((state,red,credit)=>{
      if(w!==week()||redeemed(red,job.id,w))return false;
      const required=job.pick(spares(state));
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
  function render(ctx){
    const {body}=ctx,w=week(),pile=spares(ctx.state);
    const label=new Date(Date.UTC(2026,11,28)+(w+1)*604800000).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
    body.append(el('h2','Wanted','nr-title'),el('p','New requests '+label+'. Only spare, unfiled copies qualify. Favorites and night prints stay with you.','nr-muted'));
    const grid=el('div','','nr-shelves');body.append(grid);
    for(const job of jobs()){
      const picks=job.pick(pile),done=redeemed(ctx.red,job.id,w);
      const offer=el('article','','nr-wanted');
      offer.dataset.job=job.id;
      const gift={subject:job.subject,finish:'Full Art',grade:40404,serial:ctx.mint(job.subject,'Full Art',job.key)};
      const prize=button(edition(gift)+' · +'+job.points+' trust',()=>ctx.inspect(gift),'nr-prize');
      const review=button(done?'Collected':picks.length+' / '+job.n+' ready'+(picks.length===job.n?' · Review':''),()=>{
        body.replaceChildren(el('h2',job.name,'nr-title'),el('p','You receive','nr-muted'),prize,el('p','You permanently give up '+picks.length+' '+(picks.length===1?'print':'prints')+'. Tap a row to inspect the exact copy.','nr-muted'));
        const items=el('div','','nr-give');
        for(const p of picks)items.append(button(title(p)+' · '+p.finish+' · '+(p.grade/1e6).toFixed(6)+' · № '+p.serial.slice(0,12).toUpperCase(),()=>ctx.inspect(p,picks),'nr-copy'));
        const submit=button('Trade '+picks.length+' for '+WikiSpecialPrints.byKey(job.key).name,()=>{
          submit.disabled=true;
          const ok=redeem(ctx,job,picks,w,gift);
          ctx.refresh();
          ctx.notice(ok?edition(gift)+' filed · +'+job.points+' trust':'Offer changed or unavailable. No prints traded.');
          if(ok)ctx.inspect(gift);
        });
        body.append(items,button('Keep my cards',ctx.refresh,'nr-back'),submit);
        body.closest('dialog').scrollTop=0;
      });
      review.disabled=done||picks.length!==job.n;
      offer.append(el('h3',job.name),el('p',job.note),prize);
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
