// The Red Link. Every durable change goes through the same ledger as binder rewards.
(() => {
  'use strict';
  const engine = window.OddEngine, state = engine.state;
  const cards = new Map(ODD_CARDS.map(c => [c.id,c]));
  const cash = OddExchange.cash;
  const sections = new Map();
  const names = ['Stranger','Regular','Trusted','Insider','Accomplice'];
  const levels = [0,1,5,12,24];
  const trust = () => state.story.redLink?.trust || 0;
  const rank = () => levels.filter(n => trust() >= n).length - 1;
  const entered = () => state.story.redLink?.found === true;
  const today = () => Math.floor(Date.now()/86400000);
  const weekNumber = () => Math.floor((today()+3)/7);
  // Every fourth Monday the clerk leaves a puzzle instead of working the desk.
  const letters = [
    ['I have a face you see almost every night. Turn me over and you might find Earth.', 'q405', 'One small step.'],
    ['The clerk sent me back for being too well made. Under my last layer is a message about ice.', 'q219803', 'Look for the grain.'],
    ['A keeper climbs my stairs. My eye sweeps the sea, looking for ships.', 'lighthouse', 'A light on the coast.']
  ];
  const date = n => new Date(n*86400000).toISOString().slice(0,10);
  const el = (tag,cls,label) => {
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(label!=null)n.textContent=label;
    return n;
  };
  const button = (label,fn,cls='nr-btn') => {
    const b=el('button',cls,label);b.type='button';b.onclick=fn;return b;
  };
  const mint = (id,finish,key) => {
    if(!cards.has(id)||!OddExchange.finishes.includes(finish)||key&&!/^[a-z0-9]{1,15}$/.test(key))
      throw Error('Unrecognized print');
    return crypto.randomUUID().replaceAll('-','').slice(0,20)+(key?'z'+key:'');
  };
  const card = c => {
    const face=OddBinder.cardFace(c.subject,c.finish,{condition:c.grade,serial:c.serial,compact:true,interactive:false});
    face.inert=true;
    return face;
  };
  const inspect = (c,all=[c]) => WikiInspectCard.open(all,c,'The Red Link');
  let room, content, status, page, balance, back, creditPack, changed=false;
  function notice(text){
    if(status)status.textContent=text;
  }
  function transact(fn,discover=false){
    if(OddAccount.paused){notice('Saving is paused. Check your account before continuing.');return false;}
    if(!discover && !entered())return false;
    const ok=engine.campaignTransaction((s,credit,file)=>{
      if(!discover && !entered())return false;
      const red=s.story.redLink??={found:true,trust:0};
      creditPack=file;
      try{
        if(fn(s,red,credit)!==true)return false;
        // Reject malformed sub-game saves before they can brick a collection.
        return Number.isSafeInteger(red.trust) && red.trust>=0 && !!engine.parseSave(JSON.stringify(s));
      }finally{creditPack=null;}
    },true);
    if(ok){
      changed=true;
      if(balance)balance.textContent=cash(state.wallet.cents);
    }else notice('Couldn’t save this change. Check your collection and try again.');
    return !!ok;
  }
  function context(){
    return {body:content,state,red:state.story.redLink,cash,card,inspect,mint,notice,
      transact:fn=>transact(fn),creditPack:pack=>{
        if(!creditPack)throw Error('No transaction in progress');
        creditPack(pack);
      },
      refresh:()=>render(page),home:()=>render('home'),rank:rank(),trust:trust()};
  }
  function roomShell(after){
    const d=room=el('dialog','nr-room');
    d.setAttribute('aria-label','The Red Link');
    const nav=el('header','nr-nav');
    back=button('‹ Counter',()=>render('home'),'nr-back');
    balance=el('strong','nr-cash',cash(state.wallet.cents));
    const close=button('×',()=>d.close(),'nr-close');
    close.setAttribute('aria-label','Leave the night market');
    nav.append(back,el('span','nr-mark','Nº 404'),balance,close);
    status=el('p','nr-status');status.setAttribute('role','status');
    content=el('section','nr-body');
    d.append(nav,content,status);document.body.append(d);
    d.addEventListener('close',()=>{
      d.remove();
      if(room===d){
        room=null;
        if(changed){changed=false;window.dispatchEvent(new Event('atlas:filing'));}
        after?.();
      }
    },{once:true});
    d.addEventListener('click',e=>{if(e.target===d && !d.contains(document.elementFromPoint(e.clientX,e.clientY)))d.close();});
    d.showModal();
  }
  function render(key){
    if(!room?.open)return;
    page=entered()?key:'door';
    const next=el('section','nr-body');
    content.replaceWith(next);content=next;
    back.hidden=page==='home'||page==='door';
    notice('');
    if(page==='door')door();
    else if(page==='drawer')drawer();
    else if(page==='home'||!sections.has(page))home();
    else sections.get(page).render(context());
    room.scrollTop=0;
    content.tabIndex=-1;content.focus({preventScroll:true});
  }
  function open(key='home',after){
    if(!room?.open)roomShell(after);
    render(key);
  }
  window.addEventListener('atlas:restored',()=>room?.close());
  window.addEventListener('hashchange',()=>room?.close());

  function door(){
    const entry=el('div','nr-entry');
    entry.append(el('small','nr-label','Removed listing   /   404'));
    const face=el('div','ob-card nr-ticket');
    face.dataset.finish='Standard';
    face.innerHTML='<small>ATLAS PRINT WORKS</small><b>DO NOT<br>TURN OVER</b><span>VOID &nbsp; · &nbsp; 404</span>';
    const model=WikiInspectCard.create(face);
    const reverse=model.element.querySelector('.wi-mirror').firstElementChild;
    reverse.className='nr-door';
    reverse.innerHTML='<small>THE NIGHT CLERK</small><i></i><span>Knock to enter</span>';
    const surface=button('',null,'nr-surface');
    surface.setAttribute('aria-label','Turn the removed card over');
    const enter=()=>{
      if(!transact((s,red)=>{red.found=true;return true;},true))return;
      window.dispatchEvent(new Event('atlas:night-bell'));
      render('home');
    };
    const flip=button('Flip card',()=>model.flip());
    function side(){
      const behind=model.element.dataset.side==='back';
      flip.textContent=behind?'Open the red door':'Flip card';
      flip.onclick=behind?enter:()=>model.flip();
      surface.setAttribute('aria-label',behind?'Knock to enter':'Turn the removed card over');
    }
    const observer=new MutationObserver(side);
    observer.observe(model.element,{attributes:true,attributeFilter:['data-side']});
    room.addEventListener('close',()=>observer.disconnect(),{once:true});
    const turn={...model,flip:()=>model.element.dataset.side==='back'?enter():model.flip()};
    surface.onclick=e=>{if(!e.detail)turn.flip();};
    surface.append(model.element);WikiInspectCard.bind(surface,()=>turn);
    entry.append(surface,el('p','','Drag to turn · Tap to inspect'),flip);content.append(entry);
  }
  function envelope(away){
    const r=state.story.redLink, first=!r.welcome;
    const week=weekNumber();
    if(!first && !away)return;
    function claim(){
      const c={subject:first?'deadletter':'letterlocking',finish:'Full Art',grade:40404,serial:mint(first?'deadletter':'letterlocking','Full Art',first?'deleted':'invisible')};
      if(!transact((s,red,credit)=>{
        if(week!==weekNumber() || (first?red.welcome:(!red.welcome||red.letter>=week||week%4!==0)))return false;
        credit(c.subject,c.finish,c.grade,true,c.serial);
        if(first){red.welcome=true;red.box=c.serial.slice(0,5).toUpperCase();}
        red.letter=week;red.trust++;
        return true;
      }))return;
      render('home');notice('Letter filed in My Cards · +1 trust');inspect(c);
    }
    function puzzle(){
      const [clue,answer,hint]=letters[(week/4)%letters.length];
      const slip=el('article','nr-wanted nr-riddle');
      slip.append(el('small','nr-label','PRIVATE   /   BOX '+(r.box||'404')),el('h3','','Which print am I?'),el('p','',clue));
      const help=el('p','','Solve this for a free Invisible Ink print.');
      help.setAttribute('role','status');
      for(const [,id] of letters){
        const pick=button(cards.get(id).title,()=>{
          if(id===answer)return claim();
          pick.disabled=true;help.textContent='A pencilled hint · '+hint;
        });
        pick.dataset.answer=id;slip.append(pick);
      }
      slip.append(help);
      b.replaceWith(slip);
      slip.tabIndex=-1;slip.focus({preventScroll:true});
    }
    const b=button('',first?claim:puzzle,'nr-letter');
    b.append(el('i','', 'R'),el('strong','',first?'A letter addressed to you':'Private delivery · Box '+(r.box||'404')),el('span','',first?'Break the seal · Free print':'A riddle in invisible ink'));
    content.append(b);
  }
  function home(){
    const r=state.story.redLink,level=rank(),week=weekNumber();
    const away=r.welcome&&week%4===0&&!(r.letter>=week);
    const banner=el('div','nr-banner');
    banner.innerHTML='<div class="nr-light" aria-hidden="true"><i></i></div><small class="nr-label">AFTER HOURS &nbsp; / &nbsp; THE NIGHT CLERK</small><h2>The Red Link</h2>';
    const lines=['“The good stuff’s upstairs. What did you ruin?”','“I had a perfectly good Moon. Then they printed Earth on the back.”','“Once I sold the same man forty-seven identical cards. He came back for one more.”','“Fetch me a board with a split in it. I’m fixing a drawer.”'];
    const line=!r.welcome?'“Oh, good. You brought the bad stuff.”':away?'The lamp is cold. Someone left an envelope under your name.':lines[today()%lines.length];
    if(away)banner.classList.add('nr-away');
    banner.append(el('p','',line));content.append(banner);
    const progress=el('div','nr-trust');
    progress.append(el('b','',names[level]),el('span','',trust()+' trust'));
    if(level<4){
      const p=el('progress');p.max=levels[level+1];p.value=trust();p.setAttribute('aria-label','Trust');
      progress.append(p,el('span','',names[level+1]+' at '+p.max));
    }
    content.append(progress);envelope(away);
    const shelves=el('div','nr-shelves');
    for(const [id,section] of sections){
      const b=button('',()=>render(id),'nr-shelf');
      b.dataset.shelf=id;
      b.append(el('i','',({singles:'♠',bounties:'◎',packs:'✧',books:'▤',club:'♣'})[id]||'◇'),
        el('strong','',section.title),el('span','',section.description),el('b','','›'));
      shelves.append(b);
    }
    const drawerButton=button(level===4?'◆   Open the bottom drawer':'⚿   Locked drawer   ·   24 trust',()=>render('drawer'),'nr-drawer');
    if(away&&r.passed!==week){
      content.append(button('Browse the counter · Save the puzzle for later',()=>{
        if(transact((s,red)=>{if(week!==weekNumber())return false;red.passed=week;return true;}))render('home');
      },'nr-drawer'));
    }else content.append(shelves,drawerButton);
  }
  function drawer(){
    content.append(el('h2','nr-title','The bottom drawer'));
    for(const [i,label] of ['Prints, Wanted and Estate Sale','Packs and The Other Half','Three private binders','Auction, Black Book and early preview','A key to the drawer'].entries()){
      const item=el('div','nr-rank');
      item.append(el('b','',names[i]),el('span','',label),el('b','',rank()>=i?'✓':levels[i]));
      content.append(item);
    }
    content.append(el('p','nr-muted','Earn trust by opening letters, buying from the counter and completing requests.'));
    if(rank()<4)return;
    const claimed=state.story.redLink.drawer;
    if(claimed){content.append(el('p','nr-muted','You own the master key. Look for the numbered plate in My Cards.'));return;}
    content.append(el('p','nr-note','A tiny brass drawer holds the key to the entire archive. The clerk has crossed out the price.'),button('Take the master key',()=>{
      const serial=mint('cardcatalog','Full Art','masterkey');
      if(transact((s,r,credit)=>{
        if(r.drawer||rank()<4)return false;
        r.drawer=serial;credit('cardcatalog','Full Art',404,true,serial);return true;
      })){render('drawer');inspect({subject:'cardcatalog',finish:'Full Art',grade:404,serial});}
    }));
  }

  // One shared window display per UTC day. The actual print is issued only at checkout.
  const stock=[
    ['q405','wrongback',465],['deadletter','deleted',175],['pennyblack','invisible',265],
    ['q2','wrongback',465],['lighthouse','struck',325],['nautilus','salt',290],
    ['voyager','deleted',380],['letterlocking','invisible',235],['cube','struck',540],
    ['pigeonpost','deleted',155],['magiclantern','invisible',280],['greatwave','salt',450],
    ['pneumatictube','struck',210],['q219803','splinter',725],['chladni','invisible',350]
  ];
  function singles(ctx){
    const day=today(),r=ctx.red;
    const lots=Array.from({length:3},(_,i)=>{
      const [subject,key,cost]=stock[(day*3+i)%stock.length];
      const serial=mint(subject,'Full Art',key);
      return {subject,key,cost,serial,finish:'Full Art',grade:(day*31337+i*371849)%1000000};
    });
    content.append(el('h2','nr-title','Under the counter'),el('p','nr-muted','Three prints · '+date(day)+' UTC · One of each per collector. Tap a print to inspect both sides.'));
    const grid=el('div','nr-lots');content.append(grid);
    for(const c of lots){
      const n=el('article','nr-lot'),owned=r.buys?.[c.key]>=day;
      const preview=button('',()=>inspect(c,lots),'nr-print');
      preview.setAttribute('aria-label','Inspect '+cards.get(c.subject).title);
      preview.append(card(c));
      const buy=button(owned?'Sold':cash(c.cost)+' · Review',()=>{
        const bill=el('div','nr-bill');
        const confirm=button('Buy for '+cash(c.cost),()=>{
          if(transact((s,red,credit)=>{
            if(day!==today()||red.buys?.[c.key]>=day||s.wallet.cents<c.cost)return false;
            s.wallet.cents-=c.cost;(red.buys??={})[c.key]=day;red.trust++;
            credit(c.subject,c.finish,c.grade,true,c.serial);return true;
          })){
            render('singles');notice(cards.get(c.subject).title+' filed · +1 trust');inspect(c);
          }else {render('singles');notice('Check your balance, today’s stock and save status.');}
        });
        confirm.disabled=state.wallet.cents<c.cost;
        bill.append(el('b','',confirm.disabled?'Need '+cash(c.cost-state.wallet.cents)+' more':'Keep '+cash(state.wallet.cents-c.cost)),confirm,button('Cancel',()=>bill.replaceWith(buy),'nr-back'));
        buy.replaceWith(bill);
      });buy.disabled=owned;
      n.append(preview,el('strong','',cards.get(c.subject).title),el('span','',WikiSpecialPrints.byKey(c.key).name),buy);
      grid.append(n);
    }
    if(ctx.rank>=3){
      const preview=el('details','nr-muted nr-advance');
      preview.append(el('summary','','Insider · Tomorrow’s delivery'));
      for(let i=0;i<3;i++){
        const [id,key,cost]=stock[((day+1)*3+i)%stock.length];
        preview.append(el('p','',cards.get(id).title+' · '+WikiSpecialPrints.byKey(key).name+' · '+cash(cost)));
      }
      content.append(preview);
    }
  }
  sections.set('singles',{title:'Under the counter',description:'Three prints · Changes daily',render:singles});
  function listing(dest,query,after){
    if(query.trim()!=='404')return false;
    const removed=button('1 listing removed.',()=>open('home',after),'nr-redlink');
    dest.replaceChildren(el('p','','0 matching packs.'),removed);
    return true;
  }
  function bookmark(host,after){
    if(!host||!entered()||host.querySelector('.nr-bookmark'))return;
    host.prepend(button('The Red Link',()=>open('home',after),'nr-bookmark'));
  }
  function classified(){
    const ad=el('aside','nr-ad');
    ad.append(el('small','','CLASSIFIEDS   /   BOX 404'),el('strong','','Wanted · Damaged Plywood'),
      el('span','','Water damage preferred. Mint copies returned at your expense. Search the Booster Shop for 404. Ask for the night clerk.'));
    return ad;
  }
  window.WikiNight={register:(key,section)=>sections.set(key,section),open,entered,bookmark,listing,classified};
})();
