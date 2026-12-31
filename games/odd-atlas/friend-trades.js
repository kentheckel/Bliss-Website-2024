(() => {
  'use strict';
  const collector=p=>p&&(window.OddEngine?.state?.story?.club?.friendLabels?.[p.id]||window.WikiIdentity?.label(p)||p.name)||'your friend';
  const partner=o=>collector({id:o.other,name:o.otherName});
  const catalog=new Map(ODD_CARDS.map(c=>[c.id,c]));
  const title=c=>catalog.get(c.subject)?.title||c.subject;
  const edition=c=>[...new Set([c.finish,window.WikiPrintTreatment(c.subject,c.finish,c.grade,c.serial)])].filter(Boolean).join(' · ');
  const grade=c=>(c.grade/1e6).toFixed(6);
  const same=(a,b)=>a.serial===b.serial&&a.subject===b.subject&&a.finish===b.finish&&a.grade===b.grade;
  const node=(tag,cls,text)=>{
    const n=document.createElement(tag);n.className=cls;
    if(text!=null)n.textContent=text;
    return n;
  };
  const box=cls=>node('div',cls);
  const note=text=>node('p','wf-note',text);
  const label=text=>node('span','wf-tag',text);
  const heading=text=>node('h3','wf-section',text);
  function button(text,run,style='') {
    const b=node('button','wf-btn '+style,text);b.type='button';b.onclick=run;return b;
  }
  function artwork(c) {
    const frame=node('span','wf-art');
    if(catalog.has(c.subject)) {
      const face=OddBinder.cardFace(c.subject,c.finish,{compact:true,interactive:false,condition:c.grade,serial:c.serial});
      frame.append(face);
    }
    return frame;
  }
  function fan(copies){
    const stack=node('span','ft-fan');
    for(const c of copies.slice(0,3))stack.append(artwork(c));
    return stack;
  }
  function direction(text){
    const badge=label(text);
    badge.classList.add('ft-direction');
    return badge;
  }
  function preview(c,group) {
    const line=box('ft-copy'),desc=node('span','ft-caption');
    desc.append(node('strong','wf-name',title(c)),node('span','wf-sub',edition(c)),
      node('span','wf-sub','Float '+grade(c)),node('span','wf-serial','#'+c.serial));
    const art=artwork(c);
    line.append(group?WikiInspectCard.trigger(art,group,c,'Trade details'):art,desc);
    return line;
  }
  function sides(get,give) {
    const row=box('ft-sides'+(get.length>1||give.length>1?' ft-many':''));
    for(const [title,copies] of [['You get',get],['You give',give]]){
      const side=box('ft-side');side.append(direction(title+' · '+copies.length));
      for(const copy of copies)side.append(preview(copy,copies));
      row.append(side);
    }
    return row;
  }
  function owned(){
    const guard=WikiBinderSales.locks(),out=[];
    for(const [subject,c] of Object.entries(OddEngine.state.collection)){
      if(!catalog.has(subject))continue;
      for(const [finish,ids] of Object.entries(c.serials||{})){
        if(finish==='Archive'||!OddExchange.price(catalog.get(subject),finish))continue;
        ids.forEach((serial,i)=>{
          const grade=c.prints?.[finish]?.[i];
          if(!serial||!Number.isInteger(grade)||guard.blocks(subject,serial)||WikiFavorites.protected(serial))return;
          out.push({subject,finish,serial,grade});
        });
      }
    }
    return out;
  }
  function lastCopies(give){
    const subjects=new Map();
    for(const c of give)subjects.set(c.subject,(subjects.get(c.subject)||0)+1);
    const last=[];
    for(const [id,n] of subjects){
      const total=Object.values(OddEngine.state.collection[id]?.serials||{}).reduce((sum,list)=>sum+list.length,0);
      if(n>=total)last.push(title({subject:id}));
    }
    return last;
  }
  function open(profile,copy,resume){
    const d=node('dialog','wf-room ft-desk'),bar=node('header','wf-head'),titleBar=node('h2','');
    const back=button('← Back',null,'wf-plain'),close=button('×',()=>d.close(),'wf-close');
    close.setAttribute('aria-label','Close');bar.append(back,titleBar,close);
    const status=node('p','wf-status'),body=box('wf-content'),foot=box('ft-foot');
    status.setAttribute('role','status');body.tabIndex=-1;
    d.append(bar,status,body,foot);document.body.append(d);
    d.addEventListener('close',()=>d.remove(),{once:true});
    let writing=false,turn=0;
    let fromChooser=false;
    d.addEventListener('cancel',e=>{if(writing)e.preventDefault();});
    d.showModal();
    function page(text,previous){
      turn++;titleBar.textContent=text;d.setAttribute('aria-label',text);
      back.hidden=!previous;back.onclick=previous||null;
      status.textContent='';foot.replaceChildren();body.replaceChildren();body.scrollTop=0;body.focus({preventScroll:true});
    }
    function lock(value){
      writing=value;
      close.disabled=back.disabled=value;foot.inert=body.inert=value;
    }
    async function send(input,success){
      if(writing)return;
      lock(true);status.textContent='Checking your saved collection…';
      try{
        await OddAccount.trade('friendTrade',input);
        window.dispatchEvent(new CustomEvent('wiki:friends'));
        if(d.open)inbox(success);
      }catch(err){
        if(!d.open)return;
        // Lost responses can still have moved cards. Never auto-resend.
        inbox(err.message||'Check your trade status before trying again.');
      }finally{lock(false);}
    }
    async function inbox(message){
      const checkPickups=resume?.pickupNotice;
      page('Private trades',checkPickups?()=>d.close():null);
      status.textContent=message||'Opening your trades…';
      const current=turn;
      try{
        const {offers,pickups}=await WikiSocial.call('friendOffers');
        if(!d.open||turn!==current)return;
        status.textContent=message||'';
        const incoming=[],sent=[],history=[];
        for(const offer of offers){
          if(offer.status==='open'||(!offer.incoming&&offer.status==='expired')){
            (offer.incoming?incoming:sent).push(offer);
          }else if(history.length<24)history.push(offer);
        }
        const tools=box('ft-tools'),refresh=button('↻',()=>inbox(),'ft-refresh');
        refresh.setAttribute('aria-label','Refresh');
        tools.append(button('New offer',pickFriend,'wf-key'),button('Mark my cards',markCards),refresh);
        const empty=!checkPickups&&!incoming.length&&!sent.length&&!pickups.length;
        if(empty){
          const panel=box('ft-empty');
          const emblem=box('ft-emblem');
          emblem.setAttribute('aria-hidden','true');
          emblem.append(node('span','ft-foil','✧'),node('span','ft-arrow','⇄'),node('span','ft-foil','✧'));
          panel.append(emblem,heading('Trade with a friend'),note('Ask for one print and offer up to three of yours. Only you and your friend see the offer.'));
          body.append(panel);
        }
        body.append(tools);
        if(empty)body.append(note('Mark loose copies “For trade” so friends can request them. You keep them until you agree to a trade.'));
        // Notifications have no serial. Only the current desk can say which
        // prints are waiting, and they may come from several different trades.
        if(checkPickups){
          if(pickups.length)body.append(note('Showing pickups from all your private trades.'));
          else body.append(heading('No prints waiting for collection'),note('Collected prints go to My Cards.'));
        }
        if(pickups.length){
          body.append(heading('Ready to collect · '+pickups.length));
          for(const p of pickups){
            const line=box('ft-ready');
            line.append(preview(p,pickups),button('Collect',()=>send({verb:'collect',serial:p.serial},title(p)+' added to your collection.'),'wf-key'));
            body.append(line);
          }
        }
        function list(name,items){
          if(!items.length)return;
          body.append(heading(name+' · '+items.length));
          for(const o of items){
            const row=button('',()=>review(o),'ft-row');
            const lead=box('ft-lead');
            const prompt=node('span','ft-prompt',o.status==='expired'?'Reclaim ›':'Review ›');
            lead.append(node('strong','wf-name',(o.incoming?'From ':'To ')+partner(o)),prompt);
            const summary=box('ft-offer');
            for(const [name,items] of [['You get',o.incoming?o.give:[o.wanted]],['You give',o.incoming?[o.wanted]:o.give]]){
              const side=box('ft-part');
              side.append(direction(name),fan(items),node('span','ft-subjects',items.map(title).join(' · ')));
              summary.append(side);
            }
            row.append(lead,summary,node('span','wf-sub',o.status==='expired'?'Expired · Your prints are ready to reclaim':
              'Expires '+new Date(o.expires).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})));body.append(row);
          }
        }
        let log;
        if(history.length){
          log=node('details','ft-log');
          log.open=!!checkPickups&&!pickups.length;
          log.append(node('summary','wf-section','Recent trades · '+history.length));
          for(const o of history){
            const row=box('wf-row');
            row.append(artwork(o.wanted),note(partner(o)+' · '+title(o.wanted)),label(o.status));log.append(row);
          }
        }
        if(log?.open)body.append(log);
        list('Incoming',incoming);
        list('Sent',sent);
        if(log&&!log.open)body.append(log);
      }catch(error){
        if(turn!==current||!d.open)return;
        status.textContent=[message,error.message||'Cannot refresh right now.'].filter(Boolean).join(' ');
        body.append(button('Refresh trades',()=>inbox()));
      }
    }
    async function pickFriend(){
      page('Choose a friend',()=>inbox());
      const current=turn;
      status.textContent='Getting your friends…';
      try{
        const {friends}=await WikiSocial.call('home');
        if(!d.open||turn!==current)return;
        status.textContent='';
        if(!friends.length){
          body.append(heading('Add your first friend'),note('Search by name or friend code, or send an invite. Once you’re friends you can see each other’s trade lists.'));
          body.append(button('Find friends',()=>{
            d.close();
            window.WikiFriends.add();
          },'wf-key'));
          return;
        }
        body.append(note('Choose whose trade list to browse.'));
        const list=box('ft-people');body.append(list);
        for(const f of friends){
          const pick=button('',async()=>{
            const visit=++turn;
            status.textContent='Opening trade list…';
            try{
              const next=await WikiSocial.call('profile',{id:f.id});
              if(!d.open||turn!==visit)return;
              if(next.relation!=='friend')throw Error('This collector is no longer in your friends list.');
              profile=next;name=collector(profile);fromChooser=true;browse();
            }catch(err){if(d.open&&turn===visit)status.textContent=err.message;}
          },'ft-person');
          const photo=/^data:image\/jpeg;base64,/.test(f.avatar);
          const avatar=node(photo?'img':'span','wf-avatar',photo?'':collector(f)[0]||'✧');
          if(photo){avatar.src=f.avatar;avatar.alt='';}
          const caption=box('ft-caption');
          caption.append(node('strong','wf-name',collector(f)),node('span','wf-sub','#'+(f.code||f.id.slice(0,8)).toUpperCase()));
          pick.append(avatar,caption,node('span','ft-prompt','View ›'));
          list.append(pick);
        }
      }catch(error){
        if(!d.open||turn!==current)return;
        status.textContent=error.message||'Unable to load friends.';
        body.append(button('Try again',pickFriend));
      }
    }
    function findLoosePrints(target){
      const actions=box('wf-actions');
      const next=target?{id:profile.id,target}:{};
      const visit={returnLabel:target?'Return to offer':'Mark my cards',onReturn:()=>open(null,null,next)};
      actions.append(button('My Cards',()=>OddBinder.openCards(visit),'wf-key'),
        button('Pack Room',()=>OddPackRoom.open(visit)));
      body.append(note('Open a pack or review your favorites and binder placements in My Cards.'),actions);
    }
    async function resumeOffer(){
      page('Make an offer',()=>inbox());
      const current=turn;
      status.textContent='Checking the trade list…';
      try{
        // Never assume a copy is still marked or substitute a similar print.
        const fresh=await WikiSocial.call('profile',{id:resume.id});
        if(!d.open||turn!==current)return;
        if(fresh.id!==resume.id||fresh.relation!=='friend'){
          status.textContent='This collector is no longer in your friends list.';
          body.append(button('Choose another friend',pickFriend));
          return;
        }
        profile=fresh;
        name=fresh.name||'your friend';
        const wanted=fresh.forTrade?.find(p=>same(p,resume.target));
        if(wanted)compose(wanted);
        else{
          browse();
          status.textContent='That print is no longer marked for trade.';
        }
      }catch(err){
        if(!d.open||turn!==current)return;
        status.textContent=err.message||'Unable to check this trade.';
        body.append(button('Try again',resumeOffer));
      }
    }
    function markCards(){
      selecting=false;
      page('Mark my cards',()=>inbox());
      body.append(note('Choose a loose print, then tap For trade. Only friends can request it. Filed and protected copies cannot be traded.'));
      const list=owned();
      if(list.length)choose(list,p=>WikiShare.open(p,()=>window.dispatchEvent(new CustomEvent('wiki:friends'))));
      else {body.append(heading('No loose prints yet'));findLoosePrints();}
    }
    function choose(copies,select,wishes=new Set()){
      const search=node('input','wf-input'),results=box('ft-results'),count=note('');
      search.type='search';search.placeholder='Search name, edition or serial';search.setAttribute('aria-label',search.placeholder);
      const sorted=copies.slice().sort((a,b)=>Number(wishes.has(b.subject))-Number(wishes.has(a.subject))||title(a).localeCompare(title(b))||a.grade-b.grade);
      let filtered,shown;
      const more=button('Show more',append,'ft-more');
      function append(){
        more.remove();
        for(const p of filtered.slice(shown,shown+20)){
          const tile=button('',()=>select(p),'ft-choice');
          tile.dataset.serial=p.serial;
          tile.setAttribute('aria-label',title(p)+' · '+edition(p)+' · '+grade(p)+' · '+p.serial);
          const piece=preview(p);
          if(wishes.has(p.subject))piece.querySelector('.ft-caption').prepend(label('On wishlist'));
          tile.append(piece);
          results.append(tile);shown++;
        }
        if(shown<filtered.length)results.append(more);
        update();
      }
      function draw(){
        const q=search.value.trim().toLowerCase().replace(/^#/,'');
        filtered=q?sorted.filter(c=>(title(c)+' '+c.serial+' '+edition(c)).toLowerCase().includes(q)):sorted;
        count.textContent=filtered.length?filtered.length.toLocaleString()+' eligible '+(filtered.length===1?'print':'prints'):'No matching prints.';
        results.replaceChildren();shown=0;append();
      }
      function update(){
        if(!selecting)return;
        for(const b of results.querySelectorAll('.ft-choice')){
          const checked=chosen.has(b.dataset.serial);
          b.setAttribute('aria-pressed',String(checked));b.disabled=!checked&&chosen.size>=3;
        }
      }
      body.append(search,count,results);search.oninput=draw;draw();return update;
    }
    let selecting=false;
    const chosen=new Map();
    let name=collector(profile);
    function browse(){
      selecting=false;chosen.clear();page('Choose a print',fromChooser?pickFriend:()=>inbox());
      body.append(heading(name+' · For trade'));
      const available=(profile.forTrade||[]).filter(c=>!window.WikiMonthly?.isSerial(c.serial));
      if(!available.length){
        body.append(note('Your friend has no prints marked for trade yet.'),button('Choose another friend',pickFriend,'wf-key'));
        return;
      }
      choose(available,p=>compose(p));
    }
    function compose(target){
      selecting=true;
      page('Make an offer',browse);
      const first=box('ft-target');
      first.append(direction('You get from '+name),preview(target,[target]));body.append(first,heading('Choose up to three prints'),
        note('Only loose, unprotected prints. Wishlist matches come first.'));
      const ready=owned().filter(p=>p.serial!==target.serial);
      for(const [serial,p] of chosen)if(!ready.some(item=>same(item,p)))chosen.delete(serial);
      if(!ready.length){body.append(heading('No eligible prints right now'));findLoosePrints(target);return;}
      const tray=box('ft-tray'),counter=node('span','ft-count');
      counter.setAttribute('role','status');
      const review=button('Review offer',()=>confirmSend(target),'wf-key');
      foot.append(counter,tray,review);
      function paint(){
        tray.replaceChildren();review.disabled=!chosen.size;
        counter.textContent=chosen.size+'/3';
        for(const p of chosen.values()){
          const b=button('',()=>toggle(p),'ft-thumb');
          b.append(artwork(p),node('span','ft-x','×'));
          b.setAttribute('aria-label','Remove '+title(p)+' · '+grade(p));
          tray.append(b);
        }
        for(let i=chosen.size;i<3;i++)tray.append(node('span','ft-space','+'));
      }
      function toggle(p){
        if(chosen.has(p.serial))chosen.delete(p.serial);
        else if(chosen.size<3)chosen.set(p.serial,p);
        update();paint();
      }
      const update=choose(ready,toggle,new Set(profile.wishlist||[]));paint();
    }
    function details(who,get,give,reserved=false){
      body.append(heading(who));
      const last=reserved?[]:lastCopies(give);
      if(last.length)body.append(node('p','ft-warning','You’re giving your last copy of '+last.join(', ')+'.'));
      body.append(sides(get,give));
    }
    function confirmSend(target){
      const give=[...chosen.values()];
      page('Review offer',()=>compose(target));
      details('To '+name,[target],give);
      body.append(note('Sending reserves your prints for up to 24 hours. You can withdraw before acceptance or after expiry. Collect returns here after a withdrawal or decline.'));
      body.append(button('Send private offer',()=>send({verb:'send',seller:profile.id,wanted:target,give},'Offer sent. Your prints are reserved.'),'wf-key ft-send'));
    }
    function review(o){
      page('Review trade',()=>inbox());
      const {id,incoming,wanted,give}=o;
      function recover(){
        send({verb:incoming?'decline':'withdraw',id},incoming?'Offer declined.':'Offer withdrawn. Collect your returned prints.');
      }
      if(o.status==='expired'&&!incoming){
        body.append(heading('Offer expired'),note('Withdraw this offer to release your prints, then collect them here.'),...give.map(preview));
        foot.append(button('Withdraw and reclaim',recover,'wf-key'));return;
      }
      details((incoming?'From ':'To ')+partner(o),incoming?give:[wanted],incoming?[wanted]:give,!incoming);
      if(incoming){
        const valid=!give.some(c=>window.WikiMonthly?.isSerial(c.serial))&&owned().some(c=>same(c,wanted));
        const accept=button('Accept trade',()=>send({verb:'accept',id,wanted},'Trade accepted. Collect your new prints.'),'wf-key');
        accept.disabled=!valid;
        body.append(note(valid?'Accepting permanently exchanges these exact prints. Collect yours here after both sides are verified.':'Your requested print is protected or no longer in your collection.'));
        const actions=box('wf-actions');actions.append(button('Decline',recover),accept);body.append(actions);
      }else{
        body.append(note('Your offered prints are reserved. Withdraw before acceptance to get them back.'));
        foot.append(button('Withdraw offer',recover));
      }
    }
    if(!OddAccount.signedIn){page('Private trades');body.append(note('Sign in and sync to trade with friends.'));}
    else if(resume?.pickupNotice)inbox();
    else if(resume?.target)resumeOffer();
    else if(resume)markCards();
    else if(!profile)inbox();
    else if(profile.relation!=='friend'){page('Private trades');body.append(note('Add this collector as a friend to trade.'));}
    else if(copy&&!window.WikiMonthly?.isSerial(copy.serial)&&profile.forTrade?.some(c=>same(c,copy)))compose(copy);
    else browse();
    return d;
  }
  window.WikiPrivateTrades={open};
})();
