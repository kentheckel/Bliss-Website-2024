// One worldwide press. Only the exchange knows the draw order or issues
// numbered prints. A proof and a reservation are never inventory.
(() => {
  'use strict';
  const title='Last twelve off the press',day=86400000;
  const pad=(n,len=2)=>String(n).padStart(len,'0');
  const date=t=>new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',year:'numeric',
    hour:'numeric',minute:'2-digit',timeZoneName:'short'});
  const prefix=n=>'t'+pad(n,6);
  const el=(tag,cls,text)=>{
    const n=document.createElement(tag);
    if(cls)n.className=cls;if(text!=null)n.textContent=text;
    return n;
  };
  function button(text,click,cls='nt-link'){
    const b=el('button',cls,text);b.type='button';b.onclick=click;return b;
  }
  function valid(d,issue){
    return d&&Number.isSafeInteger(d.issue)&&d.issue>0&&(!issue||d.issue===issue)&&
      d.price===1200&&d.finish==='Full Art'&&d.grade===12&&ODD_CARDS.some(c=>c.id===d.subject)&&
      ['upcoming','entry','draw','sold','closed'].includes(d.phase)&&
      [d.opens,d.closes,d.ends,d.now,d.issued,d.entrants].every(Number.isSafeInteger)&&
      d.issued>=0&&d.issued<=12&&d.entrants>=d.issued&&
      typeof d.entered==='boolean'&&typeof d.purchased==='boolean'&&
      (d.number==null||Number.isInteger(d.number)&&d.number>=1&&d.number<=12&&d.entered)&&
      (!d.purchased||d.number&&new RegExp('^'+prefix(d.issue)+'[a-f0-9]{11}'+pad(d.number)+'ztwelve$').test(d.serial))&&
      (['sold','closed'].includes(d.phase)||Number.isSafeInteger(d.until));
  }
  function copyFor(d,state){
    const {issue,subject,finish,grade,serial}=d;
    const book=state.collection[subject];
    const index=d.purchased?book?.serials?.[finish]?.indexOf(serial):-1;
    if(index>=0&&book.prints?.[finish]?.[index]===grade)return {subject,finish,serial,grade};
    return {subject,finish,grade,preview:true,serial:prefix(issue)+'0'.repeat(13)+'ztwelve'};
  }
  function schedule(d){
    const guide=el('details','nt-guide');
    guide.append(el('summary','','Draw dates & rules'),
      el('p','','One free entry per account in the first 48 hours. The clerk shuffles all entries once. Up to twelve collectors get first choice, one copy each. Nothing is charged automatically.'));
    const dates=el('dl');
    const line=(label,t)=>dates.append(el('dt','',label),el('dd','',date(t)));
    line('Entries open',d.opens);line('First draw',d.closes);
    line('Waitlist 1',d.closes+2*day);line('Waitlist 2',d.closes+4*day);
    line('Press closes',d.ends);
    guide.append(dates,el('p','','Each expired hold passes to the next name on the list. The final wave lasts 24 hours. Any numbers left unclaimed when the press closes are retired forever.'));
    return guide;
  }
  // The counter rebuilds its wallet and content together after a trade.
  // Carry only a request to recheck this issue across that synchronous render.
  let checkout;
  function render(ctx){
    const receipt=checkout,root=el('section','nt-press'),stage=el('div','nt-stage');
    const live=el('div','nt-notice');live.setAttribute('role','status');
    root.append(el('h2','nr-title',title),live,stage);ctx.body.append(root);
    let latest=0,ticket=0;
    const current=id=>ticket===id&&root.isConnected&&root.closest('dialog')?.open!==false;
    function busy(text){
      stage.replaceChildren();live.textContent=text;
      return ++ticket;
    }
    function failure(issue,problem){
      live.textContent=problem;
      stage.append(button('Refresh status',()=>load(issue),'nr-btn'));
    }
    async function load(issue,enter=false,after=null){
      const id=busy(enter?'Filing your free entry…':'Checking the press…');
      try{
        // A first-time visitor may still have the discovery on this device
        // alone. File it with the account before the clerk checks entry.
        if(enter){
          const synced=await OddAccount.syncNow?.();
          if(!current(id))return;
          if(!synced||!OddAccount.signedIn)return failure(issue,'Finish syncing your account, then refresh to enter.');
        }
        const url='/api/odd-market'+(enter?'':'?op=twelveStatus'+(issue?'&issue='+issue:''));
        const res=await fetch(url,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(15000),
          ...(enter?{method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({action:'twelveEnter',input:{issue}})}:{})});
        const d=res.ok&&await res.json();
        if(!current(id))return;
        if(!valid(d,issue)||enter&&!d.entered)throw Error();
        latest=Math.max(latest,d.issue);
        const copy=copyFor(d,ctx.state);
        live.textContent=after&&!d.purchased?'Purchase unconfirmed. Check your balance and reservation before trying again.':
          enter?'Entry recorded. No charge.':'';
        show(id,d,copy);
        if(after&&d.purchased&&!copy.preview&&d.number===after.number&&d.subject===after.subject)ctx.inspect(copy);
      }catch{
        if(!current(id))return;
        failure(issue,enter?'Entry unconfirmed. Refresh to check whether your name is in the draw.':
          after?'Refresh to check your receipt before trying again.':'The press is unavailable. Check your connection and try again.');
      }
    }
    async function purchase(d){
      const id=busy('Checking the reservation and filing your print…');
      try{await OddAccount.trade('twelveBuy',{issue:d.issue,ask:d.price});}
      catch{/* A lost response may still have settled. Read the receipt, never retry the purchase. */}
      if(!current(id))return;
      checkout={issue:d.issue,number:d.number,subject:d.subject};
      try{ctx.refresh();}finally{checkout=null;}
    }
    function show(id,d,copy){
      const {issue,number,phase,entered,purchased,issued}=d;
      const charge=ctx.cash(d.price),signed=OddAccount.signedIn;
      const subject=ODD_CARDS.find(c=>c.id===d.subject).title;
      const closed=phase==='sold'||phase==='closed',wave=Math.floor((d.now-d.opens)/(2*day));
      const nav=el('div','nt-issues');
      const step=(label,to)=>button(label,()=>{if(current(id))load(to);});
      const prev=step('‹ Earlier',issue-1);prev.disabled=issue<=1;
      nav.append(prev,el('strong','','Issue '+pad(issue,3)),issue<latest?step('Later ›',issue+1):step('Refresh'));
      const press=el('article','nt-sheet'),intro=el('div','nt-intro'),actions=el('div','nt-actions');
      const proof=button('',()=>{if(current(id))ctx.inspect(copy);},'nt-proof');
      proof.setAttribute('aria-label','Inspect '+subject+(copy.preview?' proof':' number '+number));
      proof.append(ctx.card(copy),el('span','',copy.preview?'Inspect proof':'Inspect my print'));
      const header=el('span','nt-label'),line=el('p','nt-line'),time=el('p','nt-until');
      function state(label,caption,deadline){
        header.textContent=label;line.textContent=caption;
        if(deadline)time.textContent=deadline+' '+date(d.until);
      }
      if(purchased){
        state('Purchased · '+pad(number)+'/12',copy.preview?
          'This is your purchase receipt. That copy isn’t in My Cards on this device.':'Your numbered print is in My Cards.');
      }else if(closed){
        state(issued===12?'Sold out':'Issue closed',issued===12?'All twelve numbers have been issued.':
          'The clerk retired the remaining numbers. This edition will never be printed again.');
      }else if(phase==='upcoming'){
        state('Coming up','Free to enter for 48 hours. A reserved copy costs '+charge+' in game cash.','Entry opens');
      }else if(phase==='entry'){
        state(entered?'You’re in the draw':'Entries open',entered?
          'Return after the draw to see if a number is held for you. No automatic charge.':
          '48 hours to enter. Pay '+charge+' in game cash only if you choose to buy.','Draw on');
        if(!entered&&signed)actions.append(button('Enter for free',()=>{
          if(current(id)&&OddAccount.signedIn)load(issue,true);
        },'nr-btn'));
      }else if(number){
        const label=pad(number)+'/12',balance=ctx.state.wallet.cents;
        state('Reserved · '+label,'Only you can buy this number for '+charge+' during this hold.','Hold ends');
        const review=button('Review purchase · '+charge,()=>{
          if(!current(id))return;
          const confirm=button('Buy '+label+' for '+charge,()=>{
            if(current(id)&&OddAccount.signedIn&&actions.contains(confirm))purchase(d);
          },'nr-btn');
          actions.replaceChildren(el('span','','Game cash · '+ctx.cash(balance)+' → '+ctx.cash(balance-d.price)),
            confirm,button('Cancel',()=>{actions.replaceChildren(review);review.focus();}));
          confirm.focus();
        },'nr-btn');
        if(signed&&balance<d.price)actions.append(el('strong','','Need '+ctx.cash(d.price-balance)+' more in game cash.'));
        else if(signed)actions.append(review);
      }else if(entered&&wave<3){
        state('Waitlist · Wave '+wave,'No number held now. The next wave offers unclaimed numbers to the next names drawn.','Check again');
      }else{
        state(entered?'Final wave':'Entries closed',entered?'No number reserved for you this time.':
          'Only collectors who entered during the first 48 hours can buy this issue.',null);
        time.textContent='Press closes '+date(d.ends);
      }
      if(!signed&&!closed){
        const link=el('a','nr-btn',phase==='entry'?'Sign in to enter':phase==='upcoming'?'Sign in before the draw':'Sign in to check your place');
        link.href='./player/';actions.append(link);
      }
      intro.append(header,el('h3','',subject),el('p','nt-spec','Full Art · Float 0.000012'),line,time);
      const count=el('div','nt-count'),bars=el('div','nt-bars');bars.setAttribute('aria-hidden','true');
      for(let i=0;i<12;i++)bars.append(el('i',i<issued?'nt-ink':''));
      count.append(el('b','',issued+' of 12 issued worldwide'),el('span','',d.entrants+' '+(d.entrants===1?'entry':'entries')),bars);
      press.append(proof,intro,actions,count);
      const controls=el('div','nt-foot');
      if(issue<latest)controls.append(step('Latest issue'));
      else if(closed)controls.append(step('Check for next issue'));
      stage.replaceChildren(nav,press,controls,schedule(d));
      ctx.ledger?.(stage,copy);
    }
    load(receipt?.issue,false,receipt);
  }
  window.WikiNightTwelve={render};
  WikiNight.register('twelve',{title,description:'12 worldwide · Free draw',render});
})();
