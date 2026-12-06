(() => {
  'use strict';
  const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n;};
  const action=(label,fn,cls='btn btn-line')=>{const b=el('button',label,cls);b.type='button';b.onclick=fn;return b;};
  function open(mode,onClose) {
    const e=window.OddEngine, ex=window.OddExchange;
    const dialog=el('dialog',undefined,'guide-dlg counter-dlg');dialog.setAttribute('aria-label','Collector’s counter');document.body.append(dialog);
    let policy='each', selection=new Map(), notice='';
    const body=el('section',undefined,'guide-inner');const header=el('div',undefined,'dialog-top');
    header.append(el('span','Collector’s counter','overline'),action('Close',()=>dialog.close()));
    const status=el('p',undefined,'counter-notice');status.setAttribute('role','status');
    dialog.append(header,body);
    function heading(title) {
      e.fieldwork();body.replaceChildren();const head=el('div',undefined,'counter-head');
      head.append(el('h2',title),el('strong',ex.cash(e.state.wallet.cents),'counter-cash'));body.append(head);
      const nav=el('div',undefined,'counter-tabs');
      for(const [id,name] of [['daily','Daily challenges'],['sale','Sell extras']]){
        const b=action(name,()=>{mode=id;notice='';paint();});b.setAttribute('aria-pressed',String(mode===id));nav.append(b);
      }
      body.append(nav);status.textContent=notice;body.append(status);
    }
    function daily(){
      heading('Daily fieldwork');
      const d=e.fieldwork(), reset=new Date((d.day+1)*86400000);
      body.append(el('p','Two optional challenges. The next pair arrives '+reset.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+' local time.'));
      for(const g of ex.today(d)){
        const value=Math.min(g.n,ex.progress(d,g)), claimed=d.claimed.includes(g.key);
        const row=el('div',undefined,'challenge-row'),copy=el('div');
        copy.append(el('strong',g.title),el('small',value+' / '+g.n+' · '+ex.cash(g.cash)+' reward'));
        const progress=el('progress');progress.max=g.n;progress.value=value;progress.setAttribute('aria-label',g.title);copy.append(progress);
        const claim=action(claimed?'Collected':'Collect '+ex.cash(g.cash),()=>{if(e.collectGoal(g.key,d.day))notice=ex.cash(g.cash)+' added to your game balance.';daily();},'btn btn-light');
        claim.disabled=claimed||value<g.n;row.append(copy,claim);body.append(row);
      }
      body.append(el('h3','Story payouts'));
      for(const r of ex.storyRewards){
        const line=el('div',undefined,'story-payout');line.append(el('span',r.title),el('span',(e.state.wallet.storyPaid.includes(r.id)?'Paid · ':'')+ex.cash(r.cents)));body.append(line);
      }
      body.append(el('p','Story payouts arrive automatically when you finish a chapter. Spend your balance on sealed packs in the store.'));
    }
    function sale(){
      heading('Sell extra prints');
      const label=el('label','Keep in my binder','policy-label');
      const choice=el('select');for(const [id,name] of [['each','One of every finish'],['best','Only the best print of each article']]){
        const opt=el('option',name);opt.value=id;opt.selected=id===policy;choice.append(opt);
      }
      choice.onchange=()=>{policy=choice.value;selection.clear();notice='';sale();};label.append(choice);body.append(label);
      body.append(el('p',policy==='each'?'Your last copy of each finish stays in the binder. Standard Commons can be worth as little as a penny.':'Your best print of each article and all Archive rewards stay. Lower finishes can be sold down to zero.'));
      const rows=ex.offers(window.ODD_CARDS,e.state.collection,policy);
      if(!rows.length){body.append(el('p','No extras to sell with this setting. File more packs to find duplicate prints.','empty-sale'));return;}
      const chooseAll=action('Select all extras',()=>{selection=new Map(rows.map(r=>[r.id+'/'+r.finish,r.available]));sale();});
      const chooseNone=action('Clear selection',()=>{selection.clear();sale();});
      const bar=el('div',undefined,'counter-tabs');bar.append(chooseAll,chooseNone);body.append(bar);
      const review=action('Review sale',()=>confirmSale(rows),'btn btn-light');
      const selected=()=>rows.map(r=>({...r,quantity:Math.min(r.available,selection.get(r.id+'/'+r.finish)||0)})).filter(r=>r.quantity>0);
      function update(){const items=selected();const total=items.reduce((sum,r)=>sum+r.quantity*r.unit,0);review.textContent='Review sale · '+ex.cash(total);review.disabled=!items.length;}
      for(const r of rows){
        const row=el('div',undefined,'sale-row'),img=el('img');img.src='./'+r.card.image;img.alt='';
        const copy=el('div');copy.append(el('strong',r.card.title),el('small',r.finish+' · '+ex.cash(r.unit)+' each'),el('small',r.count+' owned · '+r.available+' available'));
        const qty=el('input');qty.type='number';qty.inputMode='numeric';qty.min='0';qty.max=String(r.available);
        const key=r.id+'/'+r.finish;qty.value=String(Math.min(r.available,selection.get(key)||0));qty.setAttribute('aria-label','Quantity of '+r.card.title+', '+r.finish+' to sell');
        qty.oninput=()=>{const n=Math.min(r.available,Math.max(0,Math.floor(Number(qty.value)||0)));if(qty.value!=='')qty.value=String(n);selection.set(key,n);update();};
        row.append(img,copy,qty);body.append(row);
      }
      body.append(review);update();
      function confirmSale(){
        const items=selected();if(!items.length)return;
        const gross=items.reduce((sum,r)=>sum+r.quantity*r.unit,0);
        body.replaceChildren(el('h2','Review your sale'),el('p','These copies will leave your binder. Your decks keep their articles.'));
        for(const r of items){const line=el('div',undefined,'story-payout');line.append(el('span',r.quantity+' × '+r.card.title+' · '+r.finish),el('b',ex.cash(r.quantity*r.unit)));body.append(line);}
        const confirm=action('Sell for '+ex.cash(gross),()=>{
          confirm.disabled=true;const earned=e.sell(policy,items);selection.clear();notice=earned?'Sold. '+ex.cash(earned)+' added to your game balance.':'Your copies changed. Review the updated quantities.';sale();
        },'btn btn-light');
        const actions=el('div',undefined,'counter-tabs');actions.append(action('Back',sale),confirm);body.append(actions);dialog.scrollTop=0;
      }
    }
    function paint(){if(mode==='daily')daily();else sale();}
    const dayTimer=setInterval(()=>{if(mode==='daily' && e.state.wallet.daily.day!==ex.day())daily();},1000);
    dialog.addEventListener('close',()=>{clearInterval(dayTimer);dialog.remove();onClose?.();},{once:true});
    paint();dialog.showModal();
  }
  window.OddCounter={open};
})();
