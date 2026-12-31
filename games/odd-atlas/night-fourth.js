// The Night Clerk's private drawer. No public rotation, no numbered runs.
// The 24-hour hold begins with a free turn of the card, never a page view.
(() => {
  'use strict';
  const day=86400000,finish='Full Art';
  // Match a Wanted receipt or a related subject already in My Cards. These
  // pairings are separate from the three window prints and the starter pool.
  const files=[
    ['ice','Cold storage',['q508918','q41466','q46966'],[
      ['q17241','invisible',495,'One lap and the evidence is gone.'],
      ['q1940083','splinter',535,'That split cost us the game.'],
      ['q3139000','salt',440,'They salted the pond. Terrible idea.']]],
    ['wood','Splinters wanted',['q219803','q239788','q12004'],[
      ['q625122','splinter',590,'There’s a drawer inside the drawer.'],
      ['q3921032','splinter',465,'Six pieces went in. Seven came out.'],
      ['q3858934','struck',485,'I counted all the corners twice.']]],
    ['photos','The darkroom',['q313742','q15328','q768575'],[
      ['q1138868','invisible',470,'Give the image a moment to develop.'],
      ['q209811','struck',535,'Two lenses. Two slightly different alibis.'],
      ['q601413','deleted',510,'Someone switched the lights on.']]],
    ['creases','Folded corners',['q1811550','q37930','q204221'],[
      ['q145780','salt',815,'The salt was already there.'],
      ['q1142040','invisible',455,'Three extra notes between the holes.'],
      ['q913381','deleted',550,'The portrait vanished. The tin’s still good.']]],
    ['dots','Three of a kind',['q3115080','q384071','q405','q2'],[
      ['q217012','invisible',645,'Someone circled a quiet patch of sky.'],
      ['q738628','struck',420,'Funny. I can hear two of them.'],
      ['q131214','deleted',520,'We took it down. It’s still picking things up.']]],
    ['stack','Don’t ask',['q159964','q46335','q174923'],[
      ['q515301','struck',475,'The courier delivered this twice.'],
      ['q35197','struck',555,'I only sat for one portrait.'],
      ['q183731','deleted',405,'Used to hold forty-seven copies. Now it’s blank.']]],
    [null,null,['q510','q3387426','q2307829'],[
      ['q1164536','salt',595,'The ocean floor tapped back.'],
      ['q119253','salt',725,'I had to pay the diver in advance.'],
      ['q130933','invisible',690,'My uncle. He prefers to go unnoticed.']]]
  ];
  const cards=new Map(ODD_CARDS.map(c=>[c.id,c]));
  const stock=files.flatMap(([job,name,links,rows])=>rows.map(([subject,key,cost,line])=>
    ({subject,key,cost,line,job,name,links}))).filter(({subject})=>cards.get(subject)?.source==='catalog'&&OddEngine.drawable(subject));
  const ownsEdition=(state,p)=>state.collection[p.subject]?.serials?.[finish]?.some(s=>WikiSpecialPrints.edition(s)?.key===p.key);
  function eligible(state,red){
    const missing=stock.filter(p=>!ownsEdition(state,p));
    return missing.length>1?missing.filter(p=>p.subject!==red.fourth?.subject):missing;
  }
  const dice=s=>parseInt(s.slice(0,6),16);
  function pick(state,red){
    const choices=eligible(state,red);
    const score=p=>{
      const receipt=red.bounties?.[p.job];
      const linked=p.links.find(id=>OddEngine.owned(id));
      const reason=state.hunt===p.subject?'You’ve been looking for this.':
        receipt?'I remember our '+p.name+' trade.':
        linked?'You have '+cards.get(linked).title+'. This goes with it.':'I kept this out of the window.';
      const score=(state.hunt===p.subject?100:0)+(receipt?30:0)+(linked?10:0)+
        (red.buys?.[p.key]!=null?2:0)+(OddEngine.owned(p.subject)?0:1);
      return {p,reason,score};
    };
    const sorted=choices.map(score).sort((a,b)=>b.score-a.score);
    const best=sorted.filter(c=>c.score===sorted[0].score);
    return best[Math.floor(Math.random()*best.length)];
  }
  // Keep just one durable receipt. A bought or expired offer can never be
  // rerolled by reopening the counter or crossing a daily reset.
  function phase(red){
    if(!red?.found||!(red.trust>=1))return;
    const f=red.fourth;
    if(f){
      if(!Number.isSafeInteger(f.at)||typeof f.serial!=='string')return;
      const age=Date.now()-f.at;
      if(age<0)return;
      if(age<day&&!f.bought)return 'held';
      if(age<(4+dice(f.serial)%3)*day)return;
    }
    if(eligible(OddEngine.state,red).length)return 'sealed';
  }
  function print(f){
    const p=stock.find(s=>s.subject===f.subject);
    if(!p||!/^[0-9a-f]{20}z[a-z]+$/.test(f.serial)||WikiSpecialPrints.edition(f.serial)?.key!==p.key)return;
    const wear=dice(f.serial)%100000;
    return {subject:p.subject,key:p.key,cost:p.cost,finish,serial:f.serial,
      grade:p.key==='salt'?900000+wear:p.key==='splinter'?800000+wear:wear,note:p.line};
  }
  function el(tag,cls,text){
    const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;return n;
  }
  function button(cls,text,click){
    const b=el('button',cls,text);b.type='button';b.onclick=click;return b;
  }
  const hint=red=>({held:'One held for you',sealed:'A fourth card…'})[phase(red)];
  function render(ctx){
    const mode=phase(ctx.red);
    if(!mode)return;
    const panel=el('section','nf-fourth');
    panel.setAttribute('aria-label','The fourth card');
    const intro=ctx.body.querySelector('.nr-muted');
    if(intro)intro.before(panel);else ctx.body.append(panel);
    const {cash}=ctx;
    function stale(){
      ctx.refresh();ctx.notice('Check the hold, your balance and your save before trying again.');
    }
    function reveal(){
      let saved;
      if(!ctx.transact((state,red)=>{
        if(phase(red)!=='sealed')return false;
        const {p,reason}=pick(state,red);
        saved=red.fourth={subject:p.subject,at:Date.now(),serial:ctx.mint(p.subject,finish,p.key),reason};
        return true;
      }))return stale();
      window.AtlasFeedback?.play('turn');
      show(saved,true);
    }
    function show(f,fresh){
      const c=print(f);
      if(!c){panel.remove();return;}
      const title=cards.get(c.subject).title;
      const preview=button('nr-print','',()=>ctx.inspect(c));
      preview.setAttribute('aria-label','Inspect '+title);
      preview.append(ctx.card(c));
      const words=el('div','nf-copy'),actions=el('div','nf-actions');
      const until=new Date(f.at+day).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
      words.append(el('small','nr-label','HELD FOR YOU'),el('h3','',title),
        el('span','',WikiSpecialPrints.byKey(c.key).name+' · '+(c.grade/1e6).toFixed(6)),
        el('p','nf-line','“'+f.reason+' '+c.note+'”'),el('span','nf-until','Yours to buy until '+until));
      function buy(){
        if(!ctx.transact((state,red,credit)=>{
          const current=red.fourth;
          if(phase(red)!=='held'||current.serial!==c.serial||current.subject!==c.subject||
             current.at!==f.at||state.wallet.cents<c.cost||ownsEdition(state,c))return false;
          state.wallet.cents-=c.cost;current.bought=true;
          credit(c.subject,finish,c.grade,true,c.serial);
          WikiNight.awardTrust(red,1);
          return true;
        }))return stale();
        ctx.refresh();ctx.notice(title+' filed · +1 trust');ctx.inspect(c);
        ctx.react({kind:'single',key:c.key,title});
      }
      const funds=ctx.state.wallet.cents;
      const review=button('nr-btn',cash(c.cost)+' · Review',()=>{
        const confirm=button('nr-btn','Buy for '+cash(c.cost),buy);
        actions.replaceChildren(el('span','','Keep '+cash(funds-c.cost)),confirm,
          button('nr-back','Cancel',()=>{actions.replaceChildren(review);review.focus();}));
        confirm.focus();
      });
      if(funds<c.cost||ownsEdition(ctx.state,c)){
        review.disabled=true;
        review.textContent=ownsEdition(ctx.state,c)?'Already collected':'Need '+cash(c.cost-funds)+' more';
      }
      actions.append(review);
      const open=el('div','nf-offer');
      if(fresh)open.dataset.turn='true';
      open.append(preview,words,actions);panel.replaceChildren(open);
      ctx.ledger?.(words,c);
      if(fresh)preview.focus();
    }
    if(mode==='held')return show(ctx.red.fourth,false);
    const slip=button('nf-slip','',reveal);
    const portrait=el('span','nr-portrait'),back=el('span','nf-back','IV');
    portrait.setAttribute('aria-hidden','true');back.setAttribute('aria-hidden','true');
    portrait.append(el('span','nr-painting'));
    const words=el('span','nf-copy');
    words.append(el('span','nr-label','THE FOURTH CARD'),el('span','nf-line','“I’ve been holding this one for you.”'),
      el('span','', 'Turn it over for free. I’ll hold it for 24 hours.'));
    slip.append(portrait,back,words,el('span','nr-btn','Turn over'));
    panel.append(slip);
  }
  window.WikiNightFourth={render,hint};
})();
