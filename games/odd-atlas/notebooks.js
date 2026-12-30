(() => {
  'use strict';

  const bindings = {
    moon: 'Midnight sky', fern: 'Herbarium', plan: 'Blueprint',
    linen: 'Composition', voyage: 'Travel journal', deco: 'Art deco'
  };
  const classics = {
    'after-dark': ['moon','luna'], 'natural-history': ['fern','ammonite'],
    'human-ingenuity': ['plan','astrolabe'], 'desk-drawer': ['linen','slinky'],
    'field-trip': ['voyage','hotair'], 'side-quests': ['deco','theremin']
  };
  const node = (tag, cls, text) => {
    const item = document.createElement(tag);
    if (cls) item.className = cls;
    if (text != null) item.textContent = text;
    return item;
  };
  function button(cls, label, action) {
    const b = node('button',cls,label);
    b.type = 'button';
    b.onclick = action;
    return b;
  }
  function link(label, href, cls) {
    const a = node('a', cls, label);
    a.href = href;
    return a;
  }
  const number = n => String(n).padStart(2,'0');
  const preference = (deck,field) => window.OddAccount.storageKey+'.notebook.'+field+'.'+deck.rewardKey;
  function read(deck,field) {
    try { return localStorage.getItem(preference(deck,field)); } catch { return null; }
  }
  function keep(deck,field,value) {
    try { localStorage.setItem(preference(deck,field),String(value)); } catch {}
  }
  function binding(deck) {
    const saved = read(deck,'binding');
    if (Object.hasOwn(bindings,saved) || window.WikiMastery.ownedAwards(deck).includes(saved)) return saved;
    if (deck.second) return ({'after-dark-ii':'moon','natural-history-ii':'fern','human-ingenuity-ii':'plan','desk-drawer-ii':'linen','field-trip-ii':'voyage','side-quests-ii':'deco'})[deck.id] || 'fern';
    if (classics[deck.id]) return classics[deck.id][0];
    const subject = deck.title+' '+(deck.shelf || '');
    if (/night|sky|space|astro|cosmos|moon/i.test(subject)) return 'moon';
    if (/plant|animal|living world|ocean|nature|biolog/i.test(subject)) return 'fern';
    if (/science|math|technolog|machine|engine/i.test(subject)) return 'plan';
    if (/geography|travel|countr|cities|world atlas/i.test(subject)) return 'voyage';
    if (/art[s ]|music|cinema|theat/i.test(subject)) return 'deco';
    const seed = [...deck.rewardKey].reduce((a,c)=>(31*a+c.charCodeAt(0))>>>0,0);
    return Object.keys(bindings)[seed % Object.keys(bindings).length];
  }

  // The covers use the same licensed subject art and offline fallback as Decks.
  function cover(deck,style=binding(deck)) {
    const book = node('span','nb-cover');
    book.dataset.binding = style;
    if (deck.second) book.classList.add('nb-second');
    book.setAttribute('aria-hidden','true');
    const subject = deck.cards.find(c=>c.id===classics[deck.id]?.[1]) ||
      deck.cards.find(c=>c.image && !c.source) ||
      deck.cards.find(c=>c.atlas?.filename) || deck.cards[0];
    const art = window.WikiDeckGallery.cover(subject,deck.title,subject.atlas?.shelf || deck.shelf || 'WikiTCG');
    const frame = node('span','nb-frame');
    frame.append(art);
    const title = node('span','nb-title',deck.title);
    if (deck.title.length>17) title.classList.add('nb-long');
    if (deck.title.length>34) title.classList.add('nb-longer');
    book.append(node('span','nb-spine'),node('span','nb-imprint','✦  WikiTCG  ✦'),frame,title,
      node('span','nb-edition',(deck.second?'Vol. II · ':'')+deck.cards.length+' cards'),node('span','nb-ribbon'));
    return book;
  }

  function entry(books) {
    const a = link('', '#binder/completed','nb-entry');
    const stack = node('span','nb-stack');
    stack.setAttribute('aria-hidden','true');
    for (const name of ['fern','deco','moon']) {
      const spine = node('i',null,'✦');
      spine.dataset.binding = name;
      stack.append(spine);
    }
    const copy = node('span');
    copy.append(node('strong',null,'Completed binders'),node('small',null,books.length ?
      books.length+(books.length===1?' notebook':' notebooks')+' on your shelf' : 'Finish a set to unlock its notebook'));
    a.append(stack,copy,node('span','nb-entry-arrow','→'));
    return a;
  }

  function shelf(host,books,open) {
    const root = node('section','nb-shelf');
    const head = node('div','nb-shelf-head');
    const name = node('div');
    name.append(link('‹  Binder','#binder','nb-return'),node('h1',null,'Completed binders'));
    head.append(name);
    const racks = node('div','nb-racks');
    const search = node('input');
    search.type = 'search';
    search.placeholder = 'Find a notebook';
    search.setAttribute('aria-label',search.placeholder);
    if (books.length>6) head.append(search);
    const draw = () => {
      const query = search.value.trim().toLocaleLowerCase();
      racks.replaceChildren();
      for (const deck of books) {
        if (!deck.title.toLocaleLowerCase().includes(query)) continue;
        const holder = node('div','nb-holder');
        const pick = button('nb-pick','',()=>open(deck));
        pick.setAttribute('aria-label','Open '+deck.title+' · '+deck.cards.length+' cards');
        pick.title = deck.title;
        pick.dataset.notebook = deck.rewardKey;
        pick.append(cover(deck));
        holder.append(pick);
        racks.append(holder);
      }
      if (!racks.childElementCount) {
        const empty = node('div','nb-empty');
        if (books.length) empty.append(node('p',null,'No matching notebooks.'),button('btn btn-line','Clear search',()=>{
          search.value=''; draw(); search.focus();
        }));
        else empty.append(node('h2',null,'Your first shelf is waiting.'),
          node('p',null,'File a copy in every pocket to unlock a notebook. You keep the notebook if you move a card later.'),
          link('Browse decks','#decks','btn btn-light'));
        racks.append(empty);
      }
    };
    search.oninput = draw;
    draw();
    root.append(head,racks);
    host.replaceChildren(root);
    host.scrollTop=0;
    window.scrollTo({top:0,behavior:'instant'});
    host.focus({preventScroll:true});
  }

  function sleeve(card,api,deck,filing) {
    const pocket = node('div','nb-sleeve');
    const print=deck && filing.slot(deck,card);
    const subject=print?.subject || card.id;
    const copies=api.state.collection[subject];
    // A prize on the endpaper commemorates an award, not another slot.
    const finish=print?.finish || (deck ? (deck.edition?'Full Art':'Standard') : api.finish(subject));
    const grades=copies?.prints?.[finish] || [];
    const condition=deck ? print?.grade : grades.reduce((best,g)=>best==null || g<best ? g : best, null);
    const serial=deck ? print?.serial : copies?.serials?.[finish]?.[grades.indexOf(condition)];
    if(serial)pocket.dataset.serial=serial;
    const previewEdition=!print && card.editionKeys ? window.WikiSpecialPrints.byKey(card.editionKeys[0]) : undefined;
    const face=window.OddBinder.cardFace(subject,finish,{compact:true,interactive:false,condition,serial,previewEdition});
    face.inert = true;
    pocket.append(face);
    const changeable=deck && filing.candidates(deck,card).length>(print?1:0);
    if (print || !deck) {
      const inspect = button('nb-inspect','',()=>api.visitor?api.visitor.inspect(print):window.OddBinder.inspect(subject,api,finish,{serial,condition}));
      inspect.setAttribute('aria-label','Inspect '+card.title+' · '+(card.campaignFinish || finish));
      pocket.append(inspect);
    } else {
      pocket.classList.add('nb-reference');
      if(!changeable){
        const tag = node('span','nb-tag',card.editionLabel||'Reference');
        tag.setAttribute('aria-label',card.title+' · No copy filed in this binder');
        pocket.append(tag);
      }
    }
    if(changeable){
      const swap=button('nb-swap',print?'Choose copy':'File copy',()=>
        window.WikiFilingDialog.open({serial,deck,card}));
      swap.setAttribute('aria-label',(print?'Choose copy of ':'File ')+card.title+' in '+deck.title);
      swap.onpointerdown=event=>event.stopPropagation();
      pocket.append(swap);
    }
    return pocket;
  }

  function endpaper(deck,group,api,filing) {
    const end = node('div','nb-end');
    const count = filing.count(deck);
    const mark = api.state.wallet.deckHonors?.[deck.rewardKey];
    const award = deck.bonus || (deck.binder && window.ODD_CARDS.find(c=>c.completesSet===deck.id));
    end.append(node('div','nb-seal','✓'),node('span','nb-attest','Collection complete'),
      node('strong',null,deck.title));
    if (award && api.owned(award.id)) {
      const prize = sleeve(award,api);
      end.append(prize,node('span','nb-award',award.title+' · Reward print'));
    }
    if (mark) end.append(node('span','nb-earned',window.OddExchange.cash(mark.cents)+' earned'));
    end.append(node('span','nb-total',count+' of '+group.length+' currently held'));
    if (count<group.length) end.append(node('small',null,'Reference images mark pockets without a filed copy.'));
    return end;
  }

  function open(deck,group,api) {
    const dialog = node('dialog','nb-reader');
    dialog.setAttribute('aria-label',deck.title+' notebook');
    dialog.dataset.binding = binding(deck);
    const origin = document.activeElement;
    const header = node('div','nb-header');
    const title = node('h2',null,deck.title);
    const customize = button('nb-change','Cover',choose);
    const close = button('nb-close','×',()=>dialog.close());
    close.setAttribute('aria-label','Close notebook');
    function applyCover(style) {
      keep(deck,'binding',style);
      dialog.dataset.binding=style;
      for(const old of document.querySelectorAll('.nb-pick, .nb-inside')) {
        if(old.dataset.notebook===deck.rewardKey || old.closest('.nb-reader')===dialog) old.replaceChildren(cover(deck,style));
      }
      api.signal?.('paper');
    }
    const goals=button('nb-change wm-goals','Mastery',()=>window.WikiMastery.menu(deck,api,applyCover,cover));
    if(api.visitor)header.append(title,close);else header.append(customize,title,goals,close);
    const stage = node('div','nb-stage');
    const book = node('div','nb-book');
    const pages = node('div','nb-pages');
    const rings = node('div','nb-rings');
    rings.setAttribute('aria-hidden','true');
    rings.append(node('i'),node('i'),node('i'));
    book.append(pages,rings);
    stage.append(book);
    const footer = node('div','nb-footer');
    const previous = button('nb-step','‹',()=>go(index-step));
    const next = button('nb-step','›',()=>go(index+step));
    previous.setAttribute('aria-label','Previous page');
    next.setAttribute('aria-label','Next page');
    const jump = node('select','nb-jump');
    jump.setAttribute('aria-label','Jump to page');
    jump.onchange = ()=>go(Number(jump.value));
    const hint = node('span','nb-hint','Swipe to turn  ·  Tap a card to inspect');
    stage.append(hint);
    const status = node('span','nb-status');
    status.setAttribute('role','status');
    footer.append(previous,jump,next,status);
    dialog.append(header,stage,footer);
    document.body.append(dialog);
    const wide = matchMedia('(min-width: 720px), (orientation: landscape) and (min-width: 560px)');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const count = Math.ceil(group.length/4);
    let filing=api.visitor||window.WikiFiling.index(api.state);
    let step, last, index = api.visitor?0:Number(read(deck,'page')) || 0;
    let turn, drag, frame, ignoreClick = false;

    function leaf(n) {
      const side = step===2 && n%2===0 ? 'left' : 'right';
      const page = node('div','nb-page nb-'+side);
      page.dataset.page = n;
      const heading = node('div','nb-running');
      heading.append(node('span',null,deck.title),node('span',null,n<count ? number(n+1) : '✦'));
      page.append(heading);
      if (n<count) {
        const grid = node('div','nb-grid');
        for (const card of group.slice(n*4,n*4+4)) grid.append(sleeve(card,api,deck,filing));
        page.append(grid);
      } else if (n===last+step-1) {
        page.append(endpaper(deck,group,api,filing));
      } else {
        const inside = node('div','nb-inside');
        inside.append(cover(deck));
        page.append(inside);
      }
      return page;
    }
    const spread = i => step===2 ? [leaf(i),leaf(i+1)] : [leaf(i)];
    function label(i) {
      if (i>=count) return 'Completion seal';
      return (step===2 && i+1<count ? 'Pages '+(i+1)+'–'+(i+2) : 'Page '+(i+1))+' of '+count;
    }
    function update() {
      previous.disabled = index===0;
      next.disabled = index===last;
      jump.value = String(index);
      status.textContent = label(index);
      book.style.setProperty('--position',last ? index/last : 0);
      hint.hidden = index!==0 || !pages.querySelector('.nb-inspect');
      if(!api.visitor)keep(deck,'page',index);
    }
    function layout() {
      cancelAnimationFrame(frame);
      drag = turn = null;
      step = wide.matches ? 2 : 1;
      last = Math.floor(count/step)*step;
      index = Math.max(0,Math.min(last,Math.floor(index/step)*step));
      book.dataset.spread = step;
      jump.replaceChildren();
      for (let n=0;n<=last;n+=step) jump.add(new Option(label(n),n));
      pages.replaceChildren(...spread(index));
      update();
    }

    // Keep the old and incoming sheets mounted during the turn. On a spread
    // the reverse of the lifted sheet becomes the opposite page at the gutter.
    function prepare(target) {
      if (turn || target<0 || target>last || target===index) return false;
      pages.querySelector('.nb-lift')?.remove();
      const from = Array.from(pages.children), to = spread(target);
      const forward = target>index;
      const front = forward ? from[step-1] : (step===2 ? from[0] : to[0]);
      const back = step===2 ? to[forward ? 0 : 1] : null;
      turn = {from,to,target,front,back,forward,progress:0};
      pages.append(...to);
      for (const page of to) page.style.zIndex = '1';
      from[forward ? 0 : step-1].style.zIndex = '2';
      pages.inert = true;
      paint(0);
      return true;
    }
    function paint(p) {
      const {front,back,forward} = turn;
      turn.progress=p;
      const angle = step===2 ? (forward ? -180 : 180)*p : -94*(forward ? p : 1-p);
      function tilt(page,angle) {
        page.style.zIndex='3';
        page.style.transform='rotateY('+angle+'deg)';
        page.style.setProperty('--shade',String(.32*Math.sin(Math.PI*p)));
      }
      tilt(front,angle);
      if (back) tilt(back,angle+(forward ? 180 : -180));
    }
    function settle(commit) {
      const {from,to,target} = turn;
      const discard = commit ? from : to;
      discard.forEach(page=>page.remove());
      for (const page of pages.children) page.removeAttribute('style');
      pages.inert = false;
      turn=null;
      if (commit) index=target;
      update();
      if (commit && !reduced.matches) {
        const seal=pages.querySelector('.nb-seal');
        seal?.animate([{transform:'scale(1.45) rotate(-19deg)',opacity:.3},
          {transform:'scale(.88) rotate(4deg)',offset:.65},{transform:'scale(1)'}],{duration:340,easing:'ease-out'});
      }
    }
    function finish(commit) {
      const start = performance.now(), p=turn.progress;
      const distance = (commit ? 1 : 0)-p;
      const duration = (step===2 ? 480 : 385)*Math.sqrt(Math.abs(distance));
      if (commit) api.signal('flip');
      if (reduced.matches || !duration) { settle(commit); return; }
      function tick(now) {
        const t = Math.max(0,Math.min(1,(now-start)/duration));
        paint(p+distance*t*t*(3-2*t));
        if (t<1) frame=requestAnimationFrame(tick);
        else settle(commit);
      }
      frame=requestAnimationFrame(tick);
    }
    function go(target) {
      if (prepare(target)) finish(true);
      else jump.value=String(index);
    }

    book.onpointerdown = e=>{
      if (e.button!==0 || !e.isPrimary || turn) return;
      ignoreClick=false;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:e.timeStamp};
    };
    book.onpointermove = e=>{
      if (!drag || drag.id!==e.pointerId) return;
      const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
      if (!turn) {
        if (Math.max(Math.abs(dx),Math.abs(dy))<9) return;
        if (Math.abs(dx)<Math.abs(dy) || !prepare(index+(dx<0?step:-step))) {
          drag=null; ignoreClick=true; return;
        }
        ignoreClick=true;
        book.setPointerCapture(e.pointerId);
      }
      const advance=dx*(turn.forward?-1:1);
      if (!reduced.matches) paint(Math.max(0,Math.min(1,advance/(pages.clientWidth*.78))));
    };
    function release(e) {
      if (!drag || e.pointerId!==drag.id) return;
      if (turn) {
        const distance=(e.clientX-drag.x)*(turn.forward?-1:1);
        const speed=distance/Math.max(1,e.timeStamp-drag.start);
        finish(e.type==='pointerup' && (distance>Math.min(92,pages.clientWidth*.2) || (distance>22 && speed>.35)));
      }
      drag=null;
    }
    book.onpointerup=book.onpointercancel=release;
    // Touch starts with implicit capture on a card. Its lost-capture event
    // bubbles when the book takes over the drag and must not end the turn.
    book.onlostpointercapture=e=>{if (e.target===book) release(e);};
    book.addEventListener('click',e=>{
      if (ignoreClick && e.detail) {e.preventDefault();e.stopPropagation();}
    },true);
    dialog.onkeydown=e=>{
      if (e.target.closest('dialog')!==dialog || e.target===jump || e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
        e.preventDefault();
        go(index+(e.key==='ArrowLeft'?-step:step));
      }
    };

    function choose() {
      const menu = node('dialog','nb-choices');
      menu.setAttribute('aria-label','Notebook cover');
      const top = node('div','nb-choice-head');
      const cancel = button('nb-close','×',()=>menu.close());
      cancel.setAttribute('aria-label','Close cover choices');
      top.append(node('h2',null,'Choose a cover'),cancel);
      const options = node('div','nb-options');
      const choices={...bindings};
      for(const style of window.WikiMastery.ownedAwards(deck))if(window.WikiMastery.styles[style])choices[style]=window.WikiMastery.styles[style][1];
      for (const [style,name] of Object.entries(choices)) {
        const pick = button('nb-choice',name,()=>{
          applyCover(style);
          menu.close();
        });
        pick.setAttribute('aria-pressed',dialog.dataset.binding===style);
        pick.prepend(cover(deck,style));
        options.append(pick);
      }
      menu.append(top,options);
      dialog.append(menu);
      menu.onclose=()=>menu.remove();
      menu.showModal();
    }

    const dismiss = ()=>dialog.close();
    const controller = new AbortController();
    const {signal} = controller;
    wide.addEventListener('change',layout,{signal});
    if(!api.visitor)window.addEventListener('atlas:filing',()=>{
      filing=window.WikiFiling.index(api.state);
      layout();
    },{signal});
    for (const name of ['hashchange','atlas:trade','atlas:restored']) window.addEventListener(name,dismiss,{signal});
    window.addEventListener('storage',e=>{
      if(e.key===window.OddAccount.storageKey || e.key===null) dismiss();
    },{signal});
    dialog.onclose = ()=>{
      controller.abort();
      cancelAnimationFrame(frame);
      dialog.remove();
      if (origin?.isConnected) origin.focus({preventScroll:true});
      if (!api.visitor && window.OddEngine.peekReward()) api.showRewards();
    };
    dialog.showModal();
    layout();
    close.focus({preventScroll:true});
    api.signal('draw');
    if (!reduced.matches) {
      const jacket=cover(deck);
      jacket.classList.add('nb-lift');
      pages.append(jacket);
      const animation=jacket.animate([{transform:'rotateY(0deg)'},{transform:'rotateY(-106deg)'}],
        {duration:610,easing:'cubic-bezier(.44,0,.18,1)',fill:'forwards'});
      animation.onfinish=()=>jacket.remove();
    }
  }
  window.WikiNotebooks = {entry,shelf,open,cover,binding};
})();
