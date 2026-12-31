// The Red Link. Every durable change goes through the same ledger as binder rewards.
(() => {
  'use strict';
  const engine = window.OddEngine, state = engine.state;
  const cards = new Map(ODD_CARDS.map(c => [c.id,c]));
  const cash = OddExchange.cash;
  const sections = new Map();
  const ranks = [
    {name:'Stranger',trust:0,stamps:0,perk:'Prints, Wanted and Estate Sale'},
    {name:'Regular',trust:1,stamps:0,perk:'Packs and The Other Half'},
    {name:'Trusted',trust:5,stamps:0,perk:'Three private binders'},
    {name:'Insider',trust:12,stamps:0,perk:'Auction, Black Book and tomorrow’s prints'},
    {name:'Lookout',trust:24,stamps:2,perk:'A look at next week’s Wanted request'},
    {name:'Confidant',trust:48,stamps:4,perk:'See the next three days of prints'},
    {name:'Accomplice',trust:84,stamps:7,perk:'The master key'}
  ];
  const last=ranks.length-1,goal=ranks[last];
  const trust = () => state.story.redLink?.trust || 0;
  // Each collector's seven-day windows start with their first earned stamp,
  // independent of weekly stock, account age and optional discovery analytics.
  const weekMs=7*86400000;
  const period=(first,time)=>Math.floor((time-first)/weekMs);
  function stamps(red){
    const times=red?.trustStamps;
    if(!Array.isArray(times)||times.length>goal.stamps)return [];
    return times.every((t,i)=>Number.isSafeInteger(t)&&t>0&&t<8640000000000000&&
      (!i||period(times[0],t)>period(times[0],times[i-1])))?times:[];
  }
  // All trust awards, including binder completions at marketplace checkout, share
  // the same save transaction. A failed save rolls back both the points and stamp.
  function awardTrust(red,points){
    if(!Number.isSafeInteger(points)||points<1)throw Error('Invalid trust award');
    red.trust=(red.trust||0)+points;
    if(red.drawer)return;
    const times=stamps(red),now=Date.now();
    if(!times.length||times.length<goal.stamps&&period(times[0],now)>period(times[0],times.at(-1))){
      red.trustStamps=[...times,now];
    }
  }
  function rank(red=state.story.redLink){
    // A key already issued under the original rules is permanent.
    if(red?.drawer)return last;
    const n=stamps(red).length;
    return ranks.filter(r=>(red?.trust||0)>=r.trust&&n>=r.stamps).length-1;
  }
  const entered = () => state.story.redLink?.found === true;
  const today = () => Math.floor(Date.now()/86400000);
  const weekNumber = () => Math.floor((today()+3)/7);
  // Every fourth Monday the clerk leaves a puzzle instead of working the desk.
  const letters = [
    ['I have a face you see almost every night. Turn me over and you might find Earth.', 'q405', 'One small step.'],
    ['The clerk sent me back for being too well made. Under my last layer is a message about ice.', 'q219803', 'Look for the grain.'],
    ['I keep the time of a port I left months ago. A sailor checks me against the sun.', 'q2307829', 'A clock for finding longitude.']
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
      if(discover && s.story.redLink?.found)return false;
      const red=s.story.redLink??={found:true,trust:0};
      creditPack=file;
      try{
        if(fn(s,red,credit)!==true)return false;
        // Reject malformed sub-game saves before they can brick a collection.
        return Number.isSafeInteger(red.trust) && red.trust>=0 && !!engine.parseSave((engine.serializeSave||JSON.stringify)(s));
      }finally{creditPack=null;}
    },true);
    if(ok){
      changed=true;
      if(balance)balance.textContent=cash(state.wallet.cents);
    }else notice('Couldn’t save this change. Check your collection and try again.');
    return !!ok;
  }
  let fromBook=false;
  function context(){
    return {body:content,state,red:state.story.redLink,cash,card,inspect,mint,notice,react,
      ledger:window.WikiOwlLedger?.add,transact:fn=>transact(fn),creditPack:pack=>{
        if(!creditPack)throw Error('No transaction in progress');
        creditPack(pack);
      },
      refresh:()=>render(page),home:()=>render('home'),visit:key=>{fromBook=page==='books';render(key);},rank:rank(),trust:trust()};
  }
  // Keep the native top layer for keyboard navigation, nested card inspection
  // and the pack opener. The market itself owns the full viewport and scroll.
  let returnTo,voice=0,clerk,speech,receipt;
  function releaseClerk(){
    clerk?.dispose();clerk=null;speech=null;
  }
  function absent(){
    const r=state.story.redLink,week=weekNumber();
    return !r||r.welcome&&week%4===0&&!(r.letter>=week);
  }
  // A receipt belongs to one visit. Don't run it behind a pack or 3D print,
  // or let an old dialog's close event address the next collector.
  function react(deal){
    const response=window.WikiNightClerk?.reply(deal,cash);
    if(!response||!room?.open||absent())return;
    const [action,words]=response,owner=content;
    function deliver(){
      if(!room?.open||content!==owner||absent())return;
      receipt=words;
      if(speech){
        speech.textContent='“'+words+'”';
        clerk?.cue(action);return;
      }
      const aside=el('aside','nr-response'),portrait=el('div','nr-portrait');
      const painting=el('div','nr-painting');
      portrait.setAttribute('aria-hidden','true');
      portrait.append(painting);
      const text=el('div','nr-words');
      text.append(el('small','nr-speaker','The Night Clerk'),el('span','nr-line','“'+words+'”'));
      aside.setAttribute('role','status');
      aside.append(portrait,text);
      content.prepend(aside);
      clerk=window.WikiNightClerk.mount(painting,room,action);
    }
    const over=document.querySelector('#pack-dialog[open],dialog.wi-gallery[open]');
    if(over)over.addEventListener('close',deliver,{once:true});
    else deliver();
  }
  const sound=kind=>window.AtlasFeedback?.play(kind);
  const glyph=(path,cls='')=>{
    const n=el('i',cls);
    n.setAttribute('aria-hidden','true');
    n.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
    return n;
  };
  const emblem='<svg viewBox="0 0 144 40" fill="none" stroke="currentColor" aria-hidden="true">'+
    '<path d="M0 20h42m-30-4h21m-21 8h21m69-4h42m-33-4h21m-21 8h21M72 1v5m-8-3 2 5m14-5-2 5M56 6l4 5m28-5-4 5M72 39v-5m-8 3 2-5m14 5-2-5m-22 2 4-5m28 5-4-5"/>'+
    '<path d="M46 20l4-4 4 4-4 4zm44 0 4-4 4 4-4 4z" fill="currentColor"/>'+
    '<g class="nr-eye"><path d="M55 20Q72 0 89 20Q72 40 55 20Z" stroke-width="1.6"/><circle cx="72" cy="20" r="7"/><circle fill="currentColor" cx="72" cy="20" r="3"/></g></svg>';
  function roomShell(after){
    const d=room=el('dialog','nr-room');
    returnTo=null;fromBook=false;page='';voice=0;receipt=null;
    d.setAttribute('aria-label','The Red Link');
    const nav=el('header','nr-nav');
    back=button('‹ Counter',()=>{sound('slide');render(fromBook?'books':'home');},'nr-back');
    const mark=el('span','nr-mark','Nº 404');
    const eye=el('span','nr-sign');eye.innerHTML=emblem;
    balance=el('strong','nr-cash',cash(state.wallet.cents));
    balance.setAttribute('aria-live','polite');
    const wallet=el('span','nr-wallet');
    wallet.append(glyph('<ellipse cx="12" cy="6" rx="8" ry="3.25"/><path d="M4 6v11c0 4.6 16 4.6 16 0V6M4 11.5c0 4.6 16 4.6 16 0"/>'),balance);
    const close=button('',()=>d.close(),'nr-close');
    close.append(el('span','','Leave'),glyph('<path d="M10 4H5v16h5M9 12h12m-5-5 5 5-5 5"/>'));
    close.setAttribute('aria-label','Leave the night market');
    nav.append(back,mark,eye,wallet,close);
    status=el('p','nr-status');status.setAttribute('role','status');
    content=el('section','nr-body');
    d.append(nav,content,status);document.body.append(d);
    d.addEventListener('close',()=>{
      d.remove();
      if(room===d){
        releaseClerk();receipt=null;room=null;
        if(changed){changed=false;window.dispatchEvent(new Event('atlas:filing'));}
        after?.();
      }
    },{once:true});
    d.showModal();
  }
  function render(key,route='other'){
    if(!room?.open)return;
    balance.textContent=cash(state.wallet.cents);
    releaseClerk();
    const previous=page;
    page=entered()?(sections.has(key)||key==='drawer'?key:'home'):'door';
    const returning=page==='home'&&previous!=='home'&&returnTo;
    const next=el('section','nr-body');
    room.dataset.page=page;
    next.dataset.arrival=!previous||previous==='door'?'first':returning?'return':previous===page?'refresh':'forward';
    content.replaceWith(next);content=next;
    if(page!=='packs'&&page!=='singles')fromBook=false;
    back.textContent=fromBook?'‹ Binders':'‹ Counter';
    back.hidden=page==='home'||page==='door';
    notice('');
    if(page==='door')door(route);
    else if(page==='drawer')drawer();
    else if(page==='home')home();
    else {
      sections.get(page).render(context());
      if(['books','club','packs'].includes(page)){
        const head=el('h2','nr-dept',sections.get(page).title);
        content.prepend?.(head);
      }
    }
    content.tabIndex=-1;
    const target=returning&&content.querySelector(returning.selector);
    (target||content).focus({preventScroll:true});
    room.scrollTop=returning?returning.top:0;
    if(returning)returnTo=null;
  }
  function open(key='home',after,route='other'){
    fromBook=false;
    if(!room?.open){
      roomShell(after);
      if(entered())sound('deskBell');
    }
    render(key,route);
  }
  window.addEventListener('atlas:restored',()=>room?.close());
  window.addEventListener('hashchange',()=>room?.close());

  function door(route){
    const entry=el('div','nr-entry');
    entry.append(el('small','nr-label','Removed listing   /   404'),el('h2','nr-title','Nothing to see here.'));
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
      if(!transact((s,red)=>{
        red.found=true;
        window.WikiDiscovery?.enter?.(s,route);
        return true;
      },true))return;
      window.dispatchEvent(new Event('atlas:night-bell'));
      render('home');
    };
    const flip=button('Flip card',()=>model.flip());
    function side(){
      const behind=model.element.dataset.side==='back';
      entry.dataset.side=behind?'back':'front';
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
      const c={subject:first?'q37930':'q401',finish:'Full Art',grade:40404,serial:mint(first?'q37930':'q401','Full Art',first?'deleted':'invisible')};
      if(!transact((s,red,credit)=>{
        if(week!==weekNumber() || (first?red.welcome:(!red.welcome||red.letter>=week||week%4!==0)))return false;
        credit(c.subject,c.finish,c.grade,true,c.serial);
        if(first){red.welcome=true;red.box=c.serial.slice(0,5).toUpperCase();}
        red.letter=week;awardTrust(red,1);
        return true;
      }))return;
      sound('seal');render('home');notice('Letter filed in My Cards · +1 trust');inspect(c);
      react({kind:'letter'});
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
    b.append(el('i','', 'R'),el('strong','',first?'A letter addressed to you':'Private delivery · Box '+(r.box||'404')),el('span','',first?'Break the seal · Free print':'A riddle in invisible ink'),el('b','','›'));
    content.append(b);
  }
  const whispers=[
    'Keep your voice down. The cards are listening.',
    'I had a perfectly good Moon. Then they printed Earth on the back.',
    'Once I sold a man forty-seven identical cards. He came back for one more.',
    'The worse the Plywood, the better the price. Long story.',
    'Try tilting the invisible ink into the light.',
    'The last owner of that binder left notes in the margins.',
    'A torn card is half a conversation. Bring a friend.',
    'I change the window at midnight. Greenwich time.'
  ];
  function changeLine(line,first,away,spoken=false){
    const start=first?'Oh, good. You brought the bad stuff.':away?'The lamp is cold. Someone left a letter.':whispers[today()%whispers.length];
    const words=receipt&&!away?receipt:voice?whispers[(today()+voice)%whispers.length]:start;
    line.textContent='“'+words+'”';
    if(spoken){
      sound('paper');
      if(!window.matchMedia?.('(prefers-reduced-motion:reduce)').matches){
        line.animate?.([{opacity:.1,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:250});
      }
    }
  }
  function scene(r,away){
    const banner=el('div','nr-banner');
    if(away)banner.classList.add('nr-away');
    const painting=el('div','nr-painting');
    painting.setAttribute('aria-hidden','true');
    painting.innerHTML='<i class="nr-glow"></i><i class="nr-rain"></i>';
    const dust=el('div','nr-dust');dust.setAttribute('aria-hidden','true');
    for(let i=0;i<14;i++)dust.append(el('i'));
    const title=el('h2','nr-wordmark');
    title.innerHTML='<small>The</small> <em>Red</em> Link';
    const line=el('span','nr-line');line.setAttribute('aria-live','polite');
    const talk=button('',event=>{
      receipt=null;voice=voice%whispers.length+1;
      changeLine(line,!r.welcome,away,true);
      // The same tap also asks for a tip. Aim at his hand to cut the deck.
      const box=event.detail&&painting.getBoundingClientRect?.();
      const x=box&&(event.clientX-box.left)/box.width,y=box&&(event.clientY-box.top)/box.height;
      const cards=x>.35&&x<.62&&y>.39&&y<.69;
      clerk?.cue(cards?'shuffle':['wink','shuffle','study','delight'][(voice-1)%4]);
    },'nr-talk');
    const label=el('span','nr-speaker',away?'Out for the evening':'The Night Clerk');
    if(!away)label.append(glyph('<path d="M5 6h14q2 0 2 2v7q0 2-2 2h-7l-5 4v-4H5q-2 0-2-2V8q0-2 2-2Z"/><path d="M8 11.5h.1m3.9 0h.1m3.9 0h.1" stroke-width="2.2"/>'));
    talk.disabled=!!away;
    if(!away)talk.title='Ask the Night Clerk for another tip';
    talk.append(label,line);banner.append(painting,dust,title,talk);
    if(away)voice=0;
    changeLine(line,!r.welcome,away);
    content.append(banner);
    if(!away){
      speech=line;
      clerk=window.WikiNightClerk?.mount(painting,room,content.dataset.arrival==='first'?'greet':'blink');
    }
  }
  function visit(id,selector='[data-shelf="'+id+'"]'){
    receipt=null;
    returnTo={selector,top:room.scrollTop};
    sound('slide');
    if(id==='books')WikiNightBooks.open();
    else render(id);
  }
  function rankStrip(level){
    const progress=button('',()=>visit('drawer','.nr-trust'),'nr-trust');
    const current=trust(),n=stamps(state.story.redLink).length,next=ranks[level+1];
    progress.append(glyph('<path d="m12 2 2.9 6.1L22 9l-5 4.8 1.2 7L12 17.6l-6.2 3.2 1.2-7L2 9l7.1-.9Z"/>'),el('b','',ranks[level].name));
    const p=el('progress');p.max=1;
    p.value=next?Math.min(current/next.trust,next.stamps?n/next.stamps:1):1;
    p.setAttribute('aria-label',next?'Progress to '+next.name:'Highest rank');
    progress.append(p,el('span','',current+' trust'),el('small','',next?n+'/'+goal.stamps+' stamps':'Highest rank'),el('i','','›'));
    content.append(progress);
  }
  function home(){
    const r=state.story.redLink,level=rank(),week=weekNumber();
    const away=absent();
    scene(r,away);
    rankStrip(level);
    envelope(away);
    window.WikiNightReply?.render(context());
    const shelves=el('div','nr-shelves');
    const available=[0,1,2].filter(i=>!(r.buys?.[lotAt(today(),i)[1]]>=today())).length;
    const count=Object.keys(r.books||{}).length;
    const hints={
      singles:window.WikiNightFourth?.hint(r)||(available?available+' left today':'Sold out today'),
      bounties:'Trade loose spares',
      packs:level?'Three weekly lots':'Unlock at 1 trust',
      books:count?count+' of 5 owned':'Preview five books',
      club:level?'Pair up or bid':'Unlock at 1 trust',
      drawer:level===last?(r.drawer?'Master key filed':'Claim the key'):goal.trust+' trust + '+goal.stamps+' stamps'
    };
    const options=[...sections,['drawer',{title:level===last?'Bottom drawer':'Locked drawer'}]];
    for(const [id,section] of options){
      const b=button('',()=>visit(id),id==='drawer'?'nr-shelf nr-drawer':'nr-shelf');
      b.dataset.shelf=id;
      const object=el('i','nr-object');object.setAttribute('aria-hidden','true');
      const copy=el('span','nr-caption');
      copy.append(el('strong','',section.title),el('span','',hints[id]||section.description));
      const arrow=el('b','nr-arrow','›');arrow.setAttribute('aria-hidden','true');
      b.append(object,copy,arrow);
      shelves.append(b);
    }
    if(away&&r.passed!==week){
      content.append(button('Browse the counter · Save the puzzle for later',()=>{
        if(transact((s,red)=>{if(week!==weekNumber())return false;red.passed=week;return true;}))render('home');
      },'nr-btn nr-pass'));
    }else content.append(shelves);
    if(!state.story.nightPost?.sent){
      const post=el('div','nr-postscript');
      if(r.requestedPost)post.append(el('p','nr-muted','“Check behind the seventh card in your next regular pack.”'));
      else post.append(button('Slip an eighth card into my next regular pack',()=>{
        if(transact((s,red)=>{
          if(s.story.nightPost?.sent||red.requestedPost)return false;
          red.requestedPost=true;
          return true;
        }))render('home');
      },'nr-back'),el('small','','One invitation on the house · No trade value'));
      content.append(post);
    }
  }
  function stampLedger(level){
    const times=stamps(state.story.redLink),n=times.length,next=ranks[level+1];
    const ledger=el('section','nr-ledger'),row=el('div','nr-marks');
    row.setAttribute('aria-hidden','true');
    for(let i=0;i<goal.stamps;i++){
      const mark=el('span','nr-mark-slot');
      if(i<n){
        mark.dataset.ink='true';
        mark.append(glyph('<path d="M2 12Q12 -2 22 12Q12 26 2 12Z"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="2" fill="currentColor"/>'));
      }else mark.textContent=String(i+1);
      row.append(mark);
    }
    ledger.append(el('strong','',ranks[level].name+' · '+trust()+' trust'),
      el('span','nr-stamp-count',n+' of '+goal.stamps+' weekly stamps'),row);
    const need=[];
    if(trust()<next.trust)need.push((next.trust-trust())+' more trust point'+(next.trust-trust()===1?'':'s'));
    if(n<next.stamps)need.push((next.stamps-n)+' more stamp'+(next.stamps-n===1?'':'s'));
    ledger.append(el('b','',need.join(' and ')+' to reach '+next.name+'.'));
    if(n<goal.stamps){
      const reset=n?times[0]+(period(times[0],times.at(-1))+1)*weekMs:0;
      const firstTip=trust()?'Your points carried over. Earn trust again for your first stamp.':'Open the clerk’s letter for your first stamp.';
      const tip=Date.now()>=reset?(n?'Your next stamp is ready. Earn trust to collect it.':firstTip):
        'Stamped this week. Next stamp opens '+new Date(Math.ceil(reset/60000)*60000).toLocaleString(undefined,
          {month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'})+'.';
      ledger.append(el('span','',tip));
    }
    content.append(ledger);
    content.append(el('p','nr-muted','Your first stamp starts a seven-day week. Earn trust each week for one stamp. Extra points count too. Miss a week and you keep your stamps.'));
  }
  function drawer(){
    const level=rank();
    content.append(el('i','nr-object'),el('h2','nr-title','The bottom drawer'));
    if(level<last)stampLedger(level);
    else if(state.story.redLink.drawer)content.append(el('p','nr-muted','Accomplice · Your master key has already been issued.'));
    else content.append(el('p','nr-note','A tiny brass drawer holds the key to the entire archive. The clerk has crossed out the price.'),button('Take the master key',()=>{
      const serial=mint('q228039','Full Art','masterkey');
      if(transact((s,r,credit)=>{
        if(r.drawer||rank(r)!==last)return false;
        r.drawer=serial;credit('q228039','Full Art',404,true,serial);return true;
      })){render('drawer');inspect({subject:'q228039',finish:'Full Art',grade:404,serial});react({kind:'key'});}
    }));
    for(const [i,r] of ranks.entries()){
      const item=el('div','nr-rank');
      if(level===i)item.dataset.current='true';
      const cost=el('small','',i<=level?'✓':r.trust+' trust');
      if(i>level&&r.stamps)cost.append(el('span','','+ '+r.stamps+' stamps'));
      item.append(el('b','',r.name),el('span','',r.perk),cost);
      content.append(item);
    }
    content.append(el('p','nr-muted','Earn trust from letters, Wanted trades, daily prints, new pack designs, Night binders and club projects.'));
  }

  // One shared window display per UTC day. The actual print is issued only at checkout.
  // Each line is a proof with its own float, price and collector's story.
  // Keep matching Wrong Backs on consecutive days. No starter pool fallback.
  const stock=[
    ['q435','deleted',610,404404,'The only surviving entry in a library’s overdue ledger.'],
    ['q313742','struck',325,200002,'Two exposures. The room in the second one has no door.'],
    ['q3387426','salt',485,938217,'This jellyfish still glows through three layers of packing paper.'],
    ['q405','wrongback',465,196907,'Filed under Earth. You’ll see why when you turn it over.'],
    ['q384071','invisible',380,1679,'The message is there. Tilt it until the ink catches.'],
    ['q239788','splinter',590,944701,'Smuggled out inside the lid of a humidor.'],
    ['q2','wrongback',465,196920,'Yesterday’s Moon is missing a back. This is where it ended up.'],
    ['q193663','deleted',270,52000,'Someone wiped the recording. The label reads “Take 52.”'],
    ['q581730','struck',355,99999,'The inspector stamped the grade twice, then resigned.'],
    ['q110283','salt',595,974301,'From a chart drawer that froze shut. Still smells of rope.'],
    ['q11391','invisible',410,365,'The print inspector signed this one in ultraviolet.'],
    ['q8355','splinter',560,901704,'I found the missing corner rattling inside the violin.'],
    ['q3887','wrongback',510,8,'The sun vanished for eight seconds in the press room.','Lunar eclipse'],
    ['q204221','deleted',715,80000,'The archivist numbered every page except this one.'],
    ['q159964','struck',310,102102,'Look closely. The type moved between impressions.'],
    ['q44235','wrongback',510,9,'The sun plate turned up behind this one.','Solar eclipse'],
    ['q2307829','salt',525,871812,'This watch came back running eleven minutes slow.'],
    ['q174923','invisible',440,101010,'An invisible drawing of something that was never there.'],
    ['q337907','splinter',465,929901,'A knife mark continues past the picture into the border.'],
    ['q179904','struck',305,60060,'The second impression landed one grain of sand late.'],
    ['q464928','deleted',355,131313,'Somebody removed the ending. I prefer it this way.'],
    ['q1975704','invisible',495,19,'Kill the desk lamp. The fish brought its own.'],
    ['q182324','salt',825,992301,'The teeth of a bronze gear left an imprint in the sleeve.'],
    ['q12004','splinter',335,914008,'Count the rings. There’s a year missing.'],
    ['q227467','wrongback',535,1,'The atomic clock came back with a sundial warranty.','Sundial'],
    ['q46335','struck',295,222222,'Every key typed twice. The clerk charged me for two.'],
    ['q216798','invisible',545,7,'Seven flecks of blue beneath an apparently blank proof.'],
    ['q80793','wrongback',535,120000,'Runs on sunlight. The instructions call for an atomic clock.','Atomic clock'],
    ['q1078201','salt',625,956114,'We had to fold the fish to fit it through the hatch.'],
    ['q305949','splinter',510,980007,'Stone on one side. Bark on the other. Don’t ask me how.'],
    ['q20075','deleted',450,404,'An erased stop between two stations on the night line.'],
    ['q11388','invisible',395,940,'Hold at an angle. The heat signature is faint but legible.'],
    ['q670887','splinter',370,930818,'The tube was empty. The message was in the bamboo itself.'],
    ['q510','salt',725,990911,'The pressure flattened the raised lettering.'],
    ['q1172965','struck',385,24048,'Two frames slipped into the same second.'],
    ['q59103','deleted',590,197203,'The final transmission was crossed out in black ink.']
  ];
  const lotAt=(day,i)=>stock[(((day-20817)*3+i)%stock.length+stock.length)%stock.length];
  const reverseName=id=>stock.find(l=>l[0]===id&&l[1]==='wrongback')?.[5];
  function singles(ctx){
    const day=today(),r=ctx.red;
    const lots=Array.from({length:3},(_,i)=>{
      const [subject,key,cost,grade,note]=lotAt(day,i);
      const serial=mint(subject,'Full Art',key);
      return {subject,key,cost,serial,finish:'Full Art',grade,note};
    });
    content.append(el('h2','nr-title','Under the counter'),el('p','nr-muted','Everyone sees the same three prints. One of each per collector, with your own serial. New stock at midnight UTC.'));
    const grid=el('div','nr-lots');content.append(grid);
    for(const c of lots){
      const n=el('article','nr-lot'),owned=r.buys?.[c.key]>=day;
      n.dataset.lot='Lot 0'+(lots.indexOf(c)+1);
      const preview=button('',()=>inspect(c,lots),'nr-print');
      preview.setAttribute('aria-label','Inspect '+cards.get(c.subject).title);
      preview.append(card(c));
      const buy=button(owned?'Sold':cash(c.cost)+' · Review',()=>{
        const bill=el('div','nr-bill');
        const confirm=button('Buy for '+cash(c.cost),()=>{
          if(transact((s,red,credit)=>{
            if(day!==today()||red.buys?.[c.key]>=day||s.wallet.cents<c.cost)return false;
            s.wallet.cents-=c.cost;(red.buys??={})[c.key]=day;awardTrust(red,1);
            credit(c.subject,c.finish,c.grade,true,c.serial);return true;
          })){
            render('singles');notice(cards.get(c.subject).title+' filed · +1 trust');inspect(c);
            react({kind:'single',key:c.key,title:cards.get(c.subject).title});
          }else {render('singles');notice('Check your balance, today’s stock and save status.');}
        });
        confirm.disabled=state.wallet.cents<c.cost;
        bill.append(el('b','',confirm.disabled?'Need '+cash(c.cost-state.wallet.cents)+' more':'Keep '+cash(state.wallet.cents-c.cost)),confirm,button('Cancel',()=>bill.replaceWith(buy),'nr-back'));
        buy.replaceWith(bill);
      });buy.disabled=owned;
      const entry=state.collection[c.subject];
      const count=entry?.serials?.['Full Art']?.filter(id=>WikiSpecialPrints.edition(id)?.key===c.key).length||0;
      n.append(preview,el('strong','',cards.get(c.subject).title),el('span','',WikiSpecialPrints.byKey(c.key).name+' · '+(c.grade/1e6).toFixed(6)),
        el('p','nr-scribble','“'+c.note+'”'),el('small','nr-copycount',count?count+' of this edition owned':engine.owned(c.subject)?'New edition for you':'Missing from My Cards'),buy);
      ctx.ledger?.(n,c);
      grid.append(n);
    }
    window.WikiNightFourth?.render(ctx);
    if(ctx.rank>=3){
      const preview=el('details','nr-muted nr-advance');
      const days=ctx.rank>=5?3:1;
      preview.append(el('summary','',days===1?'Insider · Tomorrow’s delivery':'Confidant · The next three deliveries'));
      for(let offset=1;offset<=days;offset++){
        if(days>1)preview.append(el('strong','',date(day+offset)+' UTC'));
        for(let i=0;i<3;i++){
          const [id,key,cost]=lotAt(day+offset,i);
          preview.append(el('p','',cards.get(id).title+' · '+WikiSpecialPrints.byKey(key).name+' · '+cash(cost)));
        }
      }
      content.append(preview);
    }
  }
  sections.set('singles',{title:'Under the counter',description:'Three prints · Changes daily',render:singles});
  function listing(dest,query,after){
    if(query.trim()!=='404')return false;
    const removed=button('1 listing removed.',()=>open('home',after,'search'),'nr-redlink');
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
    if(!entered())window.WikiDiscovery?.observe?.(ad,'gazette');
    return ad;
  }
  window.WikiNight={reverseName,register:(key,section)=>sections.set(key,section),open,entered,bookmark,listing,classified,awardTrust,rank};
})();
