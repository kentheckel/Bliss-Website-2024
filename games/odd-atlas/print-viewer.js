// The article and sale flow stay in the binder. This viewer owns only the
// currently displayed physical print and its navigation and motion controls.
(() => {
  'use strict';
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  function el(tag,cls,text){
    const item=document.createElement(tag);
    item.className=cls;
    if(text!=null)item.textContent=text;
    return item;
  }
  function button(cls,label,action){
    const b=el('button',cls,label);
    b.type='button';b.onclick=action;
    return b;
  }
  function icon(path){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    const line=document.createElementNS(svg.namespaceURI,'path');
    line.setAttribute('d',path);svg.append(line);
    return svg;
  }

  function mount({dialog,panel,close,head,details,prints,start,miniPrint,editionLabel,gradeLabel,render,filing}){
    const n=prints.length;
    let current=start,model,gesture;
    const header=el('div','mc-header'),body=el('div','mc-body');
    const stage=el('div','mc-stage'),surface=el('div','mc-surface');
    const preview=el('div','mc-preview'),frame=el('div','ob-face-frame');
    const other=[el('div','mc-wing mc-left'),el('div','mc-wing mc-right')];
    const tools=el('div','mc-actions'),counter=el('span','mc-index');
    const aside=el('div','mc-side'),tray=el('div','mc-rail'),info=el('div','mc-info');
    const sheet=el('div','mc-sheet');
    const legend=el('p','mc-legend',n+' copies · Condition, binder and market estimate');
    sheet.append(legend);
    const overview=button('mc-overview',null,()=>grid(sheet.hidden));
    const gridPath='M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z';
    const zoom=button('mc-zoom',null,()=>enlarge(!panel.classList.contains('mc-expanded')));
    const flip=button('mc-flip','Flip',()=>model.flip());
    flip.prepend(icon('M12 2v20M9 5 3 7v10l6 2M15 5l6 2v10l-6 2'));
    const spin=button('mc-spin','Spin',()=>model.spin());
    spin.prepend(icon('M6 7c-2.5 1-4 2.6-4 4.5 0 3 4.5 5.5 10 5.5s10-2.5 10-5.5S17.5 6 12 6H9m4-3-4 3 4 3M7 12v8m10-8v8'));
    const prev=button('mc-prev',null,()=>step(-1)),next=button('mc-next',null,()=>step(1));
    for(const [b,name] of [[prev,'Previous copy'],[next,'Next copy']]){
      b.setAttribute('aria-label',name);b.append(icon('M15 5l-7 7 7 7'));b.hidden=n===1;
    }
    overview.hidden=tray.hidden=n===1;
    overview.append(icon(gridPath),'All '+n);
    overview.setAttribute('aria-expanded','false');
    sheet.hidden=true;
    sheet.classList.toggle('mc-dense',n>9);
    tray.setAttribute('role','group');tray.setAttribute('aria-label','Choose a copy');
    counter.setAttribute('aria-live','polite');
    const hint=el('div','mc-hint',n>1?'Swipe to browse · Hold and drag to turn':'Drag to turn · Tap to flip');
    const controls=el('div','mc-motion');
    controls.append(flip,spin,zoom);
    tools.append(counter,controls);
    surface.append(...other,frame);
    stage.append(surface,prev,next);
    preview.append(stage,tools,hint);
    aside.append(tray,info,details);
    header.append(head,overview,close);
    body.append(preview,aside);
    panel.append(header,body,sheet);

    // The rail and contact sheet share the same buttons and miniature faces.
    // Large sets load art only as a thumbnail approaches the visible area.
    const observer=window.IntersectionObserver&&new IntersectionObserver(entries=>{
      for(const e of entries)if(e.isIntersecting){paint(e.target);observer.unobserve(e.target);}
    },{rootMargin:'240px'});
    function paint(b){
      if(!b.firstChild.firstChild)b.firstChild.append(miniPrint(prints[+b.dataset.index]));
    }
    const choices=n===1?[]:prints.map((c,i)=>{
      const name=editionLabel(c),grade=gradeLabel(c);
      const b=button('mc-thumb',null,()=>{
        const inSheet=!sheet.hidden;
        if(inSheet)grid(false);
        select(i,Math.sign(i-current));
        if(inSheet){
          body.scrollTop=aside.scrollTop=0;
          overview.focus({preventScroll:true});
        }
      });
      b.dataset.index=i;
      b.title=(i+1)+' / '+n+' · '+name+' · '+grade;
      b.setAttribute('aria-label',b.title);
      b.append(el('span','mc-mini'),el('b','',name),el('small','',grade),el('span','mc-owner'),el('span','mc-quote'));
      tray.append(b);
      b.setAttribute('aria-pressed','false');
      if(!observer||n<=15)paint(b);
      else observer.observe(b);
      return b;
    });
    function updateFiling(plan){
      choices.forEach((b,i)=>{
        const owner=plan.bySerial.get(prints[i].serial);
        const complete=owner&&plan.count(owner.deck)===owner.deck.cards.length;
        const where=owner?(complete?'✓ Complete · ':'')+owner.deck.title:'Loose';
        b.classList.toggle('is-filed',!!owner);
        b.querySelector('.mc-owner').textContent=where;
        b.title=(i+1)+' / '+n+' · '+editionLabel(prints[i])+' · '+gradeLabel(prints[i])+' · '+where;
        b.setAttribute('aria-label',b.title);
      });
    }
    updateFiling(filing);
    tray.classList.toggle('mc-two-rows',n>5&&n<=10);
    function center(){
      const pick=choices[current];
      if(!pick||tray.hidden||!sheet.hidden)return;
      paint(pick);
      const left=pick.offsetLeft-(tray.clientWidth-pick.offsetWidth)/2;
      tray.scrollTo({left,behavior:reduced()?'instant':'smooth'});
    }
    function comparePrices(data){
      if(sheet.hidden||!dialog.isConnected)return;
      for(const b of choices){
        const c=prints[+b.dataset.index];
        const guide=window.WikiCollectionValue.estimate(c.card,c.kind,c.grade,c.serial,data);
        const value=guide?'≈ '+window.OddExchange.cash(guide.center):'Protected';
        b.lastChild.textContent=value;
        b.setAttribute('aria-label',b.title+' · '+value);
      }
    }
    function grid(open){
      if(open)enlarge(false);
      sheet.hidden=!open;body.hidden=open;
      overview.setAttribute('aria-expanded',String(open));
      overview.replaceChildren(icon(open?'M8 4 1 12l7 8M2 12h20':gridPath),open?'Back':'All '+n);
      for(const b of choices){
        b.classList.toggle('mc-pick',open);b.classList.toggle('mc-thumb',!open);
        if(!open)b.setAttribute('aria-label',b.title);
      }
      if(open){
        comparePrices(window.WikiMarket.cachedBook());
        window.WikiMarket.book(true).then(comparePrices).catch(()=>{});
      }
      (open?sheet:tray).append(...choices);
      if(open){
        const b=choices[current];
        b.focus({preventScroll:true});
        b.scrollIntoView({block:'nearest',inline:'nearest'});
      }else center();
    }
    function enlarge(expanded){
      panel.classList.toggle('mc-expanded',expanded);
      zoom.setAttribute('aria-pressed',String(expanded));
      zoom.setAttribute('aria-label',expanded?'Reduce card':'Enlarge card');
      zoom.replaceChildren(icon(expanded?'M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6':'M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6'));
      if(!expanded)center();
      body.scrollTop=0;
    }
    function step(delta,offset){select((current+delta+n)%n,delta,offset);}
    function select(i,dir,offset){
      if(model&&i===current)return;
      gesture=null;
      surface.style.removeProperty('transform');
      const old=model?.element;
      current=i;
      const c=prints[i];
      const face=render(c,info);
      face.inert=true;
      model=window.WikiInspectCard.create(face,{serial:c.serial,grade:c.grade,title:c.card.title,finish:c.card.campaignFinish||c.kind});
      frame.replaceChildren(model.element);
      counter.textContent='Copy '+(i+1)+' / '+n;
      tray.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
      choices[i]?.setAttribute('aria-pressed','true');
      if(n>1){
        other.forEach((wing,index)=>{
          const neighbor=prints[(i+(index?1:-1)+n)%n];
          wing.replaceChildren(miniPrint(neighbor));
        });
        center();
      }
      if(dir&&old&&!reduced()){
        // The exiting face keeps moving from the precise drag position.
        // Move the new model, not its frame, so flips remain independent.
        const timing={duration:270,easing:'cubic-bezier(.2,.76,.25,1)'};
        old.classList.add('mc-exiting');
        old.setAttribute('aria-hidden','true');
        frame.append(old);
        old.animate([{transform:offset||'none'},{transform:'translateX('+(-dir*95)+'%) rotate('+(-dir*9)+'deg)',opacity:0}],timing)
          .onfinish=()=>old.remove();
        model.element.animate([{transform:'translateX('+(dir*88)+'%) rotate('+(dir*7)+'deg)',opacity:.42},{transform:'none',opacity:1}],timing);
      }
    }

    // Decide after a few pixels so a gentle wiggle lights the foil. A held
    // drag or a vertical start locks rotation until the pointer is released.
    surface.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||gesture)return;
      gesture={id:e.pointerId,wing:e.target.closest('.mc-wing'),x:e.clientX,y:e.clientY,time:e.timeStamp,mode:''};
      surface.setPointerCapture(e.pointerId);
    };
    surface.onpointermove=e=>{
      const g=gesture;
      if(!g||g.id!==e.pointerId)return;
      const x=e.clientX-g.x,y=e.clientY-g.y;
      if(!g.mode&&Math.hypot(x,y)>9){
        g.mode=n>1&&e.timeStamp-g.time<260&&Math.abs(x)>Math.abs(y)*1.3?'browse':'rotate';
      }
      if(g.mode==='browse'){
        if(!reduced())surface.style.transform='translateX('+Math.max(-160,Math.min(160,x*.75))+'px)';
        model.drag(x*.16,y*.32);
      }else model.drag(x,y);
    };
    function end(e){
      const g=gesture;
      if(!g||g.id!==e.pointerId)return;
      gesture=null;
      const x=e.clientX-g.x,y=e.clientY-g.y;
      const canceled=e.type!=='pointerup';
      const offset=surface.style.transform;
      surface.style.removeProperty('transform');
      if(!canceled&&g.mode==='browse'&&Math.abs(x)>Math.min(54,surface.clientWidth*.14)){
        step(x<0?1:-1,offset);return;
      }
      if(offset&&!reduced())surface.animate([{transform:offset},{transform:'none'}],{duration:180});
      model.release();
      if(!canceled&&!g.mode&&Math.hypot(x,y)<7&&e.timeStamp-g.time<350){
        const wing=g.wing;
        if(wing)step(wing===other[0]?-1:1);
        else model.flip();
      }
    }
    surface.onpointerup=surface.onpointercancel=surface.onlostpointercapture=end;
    surface.oncontextmenu=e=>e.preventDefault();
    dialog.addEventListener('keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
      if(e.key==='Escape'&&(!sheet.hidden||panel.classList.contains('mc-expanded'))){
        e.preventDefault();e.stopImmediatePropagation();
        if(!sheet.hidden){grid(false);overview.focus();}else enlarge(false);
        return;
      }
      if(!sheet.hidden||n<2||!['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();
      step(e.key==='ArrowRight'?1:-1);
      if(tray.contains(document.activeElement))choices[current].focus({preventScroll:true});
    });
    enlarge(false);
    select(start,0);
    return {frame,center,updateFiling,compare:()=>grid(true),destroy:()=>observer?.disconnect()};
  }
  window.WikiPrintViewer={mount};
})();
