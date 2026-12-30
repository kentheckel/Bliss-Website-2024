(() => {
  'use strict';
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
      face.inert=true;frame.append(face);
    }
    return frame;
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
      const side=box('ft-side');side.append(label(title+' · '+copies.length));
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
  function open(profile,copy){
    const d=node('dialog','wf-room ft-desk'),bar=node('header','wf-head'),titleBar=node('h2','');
    const back=button('← Back',null,'wf-plain'),close=button('×',()=>d.close(),'wf-close');
    close.setAttribute('aria-label','Close');bar.append(back,titleBar,close);
    const status=node('p','wf-status'),body=box('wf-content'),foot=box('ft-foot');
    status.setAttribute('role','status');body.tabIndex=-1;
    d.append(bar,status,body,foot);document.body.append(d);
    d.addEventListener('close',()=>d.remove(),{once:true});
    let writing=false,turn=0;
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
      page('Private trades');
      status.textContent=message||'Opening your trades…';
      const current=turn;
      try{
        const {offers,pickups}=await WikiSocial.call('friendOffers');
        if(!d.open||turn!==current)return;
        status.textContent=message||'';
        const active=offers.filter(o=>o.status==='open'||(!o.incoming&&o.status==='expired'));
        const history=offers.filter(o=>!active.includes(o));
        const tools=box('wf-actions');
        tools.append(button('Refresh',()=>inbox()));
        if(profile)tools.prepend(button('New offer',browse,'wf-key'));
        if(!active.length&&!pickups.length){
          body.append(heading('Trade with a friend'),note('Open a friend’s profile and pick a print under For trade. To show your own, open a card in My Cards and choose Share or pin this copy, then For trade.'));
        }
        body.append(tools);
        if(pickups.length){
          body.append(heading('Ready to collect'),note('Add these prints to your collection, one at a time.'));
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
            lead.append(node('strong','wf-name',(o.incoming?'From ':'To ')+o.otherName),
              node('span','wf-sub',o.status==='expired'?'Expired · Reclaim prints':
                'Expires '+new Date(o.expires).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})));
            const summary=box('ft-offer');
            for(const [name,items] of [['Get',o.incoming?o.give:[o.wanted]],['Give',o.incoming?[o.wanted]:o.give]]){
              const side=box('ft-part');
              side.append(label(name),node('span','wf-sub',items.map(title).join(' · ')));
              summary.append(side);
            }
            row.append(lead,summary,node('span','wf-tag',o.status==='expired'?'Reclaim →':'Review →'));body.append(row);
          }
        }
        list('Incoming',active.filter(o=>o.incoming));
        list('Sent',active.filter(o=>!o.incoming));
        if(history.length){
          body.append(heading('Recent trades'));
          for(const o of history.slice(0,24)){
            const row=box('wf-row');row.append(label(o.status),note(o.otherName+' · '+title(o.wanted)));body.append(row);
          }
        }
      }catch(error){
        if(turn!==current||!d.open)return;
        status.textContent=[message,error.message||'Cannot refresh right now.'].filter(Boolean).join(' ');
        body.append(button('Refresh trades',()=>inbox()));
      }
    }
    function choose(copies,select,wishes=new Set()){
      const search=node('input','wf-input'),results=box('ft-results'),count=note('');
      search.type='search';search.placeholder='Search name, edition or serial';search.setAttribute('aria-label',search.placeholder);
      const sorted=copies.slice().sort((a,b)=>Number(wishes.has(b.subject))-Number(wishes.has(a.subject))||title(a).localeCompare(title(b))||a.grade-b.grade);
      let filtered,shown;
      const more=button('Show more',append);
      function append(){
        more.remove();
        for(const p of filtered.slice(shown,shown+20)){
          const tile=button('',()=>select(p),'ft-choice');
          tile.dataset.serial=p.serial;
          tile.setAttribute('aria-label',title(p)+' · '+edition(p)+' · '+grade(p)+' · '+p.serial);
          tile.append(preview(p));
          if(wishes.has(p.subject))tile.append(label('On wishlist'));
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
    const chosen=new Map(),name=profile?.name||'your friend';
    function browse(){
      selecting=false;chosen.clear();page('Choose a print',()=>inbox());
      body.append(heading(name+' · For trade'));
      if(!profile.forTrade?.length){body.append(note('Your friend has no prints marked for trade yet.'));return;}
      choose(profile.forTrade,p=>compose(p));
    }
    function compose(target){
      selecting=true;
      page('Make an offer',browse);
      const first=box('ft-target');
      first.append(label('You get from '+name),preview(target,[target]));body.append(first,heading('Choose up to three prints'),
        note('Filed cards and protected copies stay out. Your friend’s wishlist matches come first.'));
      const ready=owned().filter(p=>p.serial!==target.serial);
      for(const [serial,p] of chosen)if(!ready.some(item=>same(item,p)))chosen.delete(serial);
      if(!ready.length){body.append(note('No eligible prints right now. Open My Cards to review your favorites and binder placements.'));return;}
      const tray=box('ft-tray');
      const review=button('Review offer',()=>confirmSend(target),'wf-key');
      foot.append(tray,review);
      function paint(){
        tray.replaceChildren();review.disabled=!chosen.size;
        if(!chosen.size)tray.append(note('Select a print to give.'));
        else for(const p of chosen.values()){
          const b=button('× '+title(p)+' · '+grade(p),()=>toggle(p));
          b.setAttribute('aria-label','Remove '+title(p)+' · '+grade(p));
          tray.append(b);
        }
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
      body.append(note('These prints leave your collection now. Only this friend can accept within 24 hours. If the offer expires, withdraw it here. Collect returned prints here after withdrawal or decline.'));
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
      details((incoming?'From ':'To ')+o.otherName,incoming?give:[wanted],incoming?[wanted]:give,!incoming);
      if(incoming){
        const valid=owned().some(c=>same(c,wanted));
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
    else if(!profile)inbox();
    else if(profile.relation!=='friend'){page('Private trades');body.append(note('Add this collector as a friend to trade.'));}
    else if(copy&&profile.forTrade?.some(c=>same(c,copy)))compose(copy);
    else browse();
    return d;
  }
  window.WikiPrivateTrades={open};
})();
