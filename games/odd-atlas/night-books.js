// The clerk sells a physical book. Only serials placed by its owner leave
// the loose pile. The dealer's glued-in starter prints live in this book alone.
(() => {
  'use strict';
  const cards=new Map(window.ODD_CARDS.map(c=>[c.id,c]));
  const estate={
    id:'estate', title:'The Estate Sale', owner:'M. Bell  ·  Lot 07', art:'aurora',
    price:450, prize:5000, trust:0, cover:'Northern lights',
    blurb:'A retired dealer’s road diary. Eleven prints are glued in permanently. Find the missing thirteen.',
    slots:[
      'camera','aurora','lighthouse','firefly',
      'funicular','sailingstones','hotair','astrolabe',
      'nautilus','coelacanth','ammonite','greatwave',
      'luna','opal','amber','origami',
      'cyanotype','labyrinth','chladni','orrery',
      'pulsar','theremin','discoball','voyager'
    ].map(subject=>({subject})),
    bound:[0,2,4,7,9,10,12,14,17,19,22],
    notes:[
      'I sold the Aurora to pay for this book. Still bothers me. • M.',
      'The tram was closed. I climbed all 638 steps with this thing in my bag.',
      'Don’t get these wet. There’s already a little sea in the spine.',
      'Found the moth on the motel sign. Something green would look good beside it.',
      'I wanted to photograph sound. A violin bow and a tin of sand did the trick.',
      'For years I’ve wondered what a record sounds like at the edge of the world.'
    ]
  };
  const twins={
    id:'twins',title:'Double Life',owner:'Records  ·  Before & after',art:'opal',
    price:1200,prize:20000,trust:5,cover:'Patina',
    blurb:'Twelve subjects, two lives each. Pair one pristine copy below 0.050000 with another at 0.900000 or above.',
    slots:'paperclip firefly slinky chladni bubblewrap origami funicular ammonite lighthouse cyanotype opal cube'.split(' ')
      .flatMap(subject=>[{subject,wear:'Pristine'},{subject,wear:'Ruined'}])
  };
  const redacted={
    id:'redacted',title:'The Redacted Files',owner:'Special archive  ·  File 20',art:'letterlocking',
    price:800,prize:10000,trust:5,cover:'Declassified',
    blurb:'Three clues survived the censor. Each print filed uncovers another clue. You can reveal the whole list at any time.',
    slots:[
      ['paperclip','A bent wire that keeps this file together.'],
      ['lighthouse','Rings of glass that shine out to sea.'],
      ['ammonite','A spiral with a fossil record.'],
      ['fortunecookie','The message was hidden inside a folded dessert.'],
      ['chladni','Sand betrayed the vibrations of a metal plate.'],
      ['slinky','This coil fled down the stairs alone.'],
      ['labyrinth','The path to the center has no branches.'],
      ['bubblewrap','Air-filled packaging. A terrible choice for a quiet getaway.'],
      ['moai','Stone figures watching over Rapa Nui.'],
      ['astrolabe','A handheld chart for reading the height of a star.'],
      ['curling','Slide a stone across ice toward the house.'],
      ['sailingstones','These rocks left tracks across a dry lake.'],
      ['theremin','The suspect made music without touching the instrument.'],
      ['discoball','A mirrored globe scattered the spotlight.'],
      ['lavalamp','Wax blobs rose and fell under interrogation.'],
      ['jackalope','The witness saw a rabbit with antlers.'],
      ['pulsar','A signal from a rotating neutron star.'],
      ['wombat','A burrowing marsupial left cubic evidence.'],
      ['dodo','A flightless bird that once lived on Mauritius.'],
      ['camera','A dark room that turns the outside world upside down.']
    ].map(([subject,clue])=>({subject,clue}))
  };
  const run=(key,n)=>Array.from({length:n},()=>({key}));
  const errors={
    id:'errors',title:'The Counterfeit Collection',owner:'Print room  ·  Rejects',art:'pennyblack',
    price:1500,prize:25000,trust:5,cover:'Off register',
    blurb:'Five of each printing error. Check Factory Rejects and the clerk’s loose prints for all four kinds.',
    slots:Array.from({length:5},()=>['misprint','double','struck','wrongback'].map(key=>({key}))).flat()
  };
  const black={
    id:'black',title:'The Black Book',owner:'Private ledger  ·  No. 404',art:'deadletter',
    price:5000,prize:60000,trust:12,cover:'Gilt edges',
    blurb:'Forty-eight Red Link originals. Find four of each signature edition, then choose twenty-four more. Torn halves need to be reunited first.',
    slots:['wrongback','struck','salt','deleted','invisible','splinter'].flatMap(key=>run(key,4)).concat(run('night',24))
  };
  const volumes=[estate,twins,redacted,errors,black];
  const volume=id=>volumes.find(book=>book.id===id);
  const title=id=>cards.get(id)?.title||id;
  const stamp=copy=>copy.serial?.[20]==='z'?copy.serial.slice(21):'';
  function fits(slot,copy){
    if(stamp(copy)==='half')return false;
    if(slot.subject&&copy.subject!==slot.subject)return false;
    if(slot.wear==='Pristine')return copy.grade<50000;
    if(slot.wear==='Ruined')return copy.grade>=900000;
    if(slot.key==='night')return copy.finish==='Full Art'&&!!WikiSpecialPrints.edition(copy.serial)?.night;
    if(slot.key)return stamp(copy)===slot.key&&copy.finish===(
      ['misprint','double'].includes(slot.key)?'Holographic':'Full Art');
    return true;
  }
  const labels={misprint:'Misprint',double:'Double Exposure',night:'Any Red Link print'};
  const name=slot=>slot.key?labels[slot.key]||WikiSpecialPrints.byKey(slot.key)?.name:title(slot.subject);
  const rule=slot=>slot.wear==='Pristine'?'Pristine · < 0.050000':slot.wear==='Ruined'?'Ruined · ≥ 0.900000':name(slot);
  const concealed=(slot,page,i)=>slot.clue&&!page[i]&&!view.reveal&&!view.solved.has(i);
  const eligibleClue=(page,i)=>i<3+page.filter(Boolean).length;
  const number=n=>String(n).padStart(2,'0');
  const visibleGrade=p=>(p.grade/1e6).toFixed(6);
  function art(ctx,copy){
    const face=ctx.card(copy);
    face.inert=true;
    return face;
  }
  const el=(tag,cls,text)=>{
    const node=document.createElement(tag);
    if(cls)node.className='nk-'+cls;
    if(text!=null)node.textContent=text;
    return node;
  };
  function button(text,click,cls='btn'){
    const b=el('button',cls,text);
    b.type='button';b.onclick=click;
    return b;
  }

  // Review the exact serial against today's collection, never the count or
  // position from a previous device. This must not call WikiFiling.index().
  function inventory(state){
    const locked=new Map(), pages=new Map();
    const books=state.story?.redLink?.books;
    if(books)for(const book of volumes){
      const record=books[book.id];
      if(!record)continue;
      const page=book.slots.map((slot,i)=>{
        if(book.bound?.includes(i)){
          const p=record.starters?.[i];
          return p?.serial && p.subject===slot.subject ? p : null;
        }
        const p=record.slots?.[i];
        if(!p?.serial||locked.has(p.serial)||!cards.has(p.subject)||!OddExchange.finishes.includes(p.finish))return null;
        const c=state.collection[p.subject], index=c?.serials?.[p.finish]?.indexOf(p.serial)??-1;
        if(index<0||index>=c[p.finish])return null;
        const copy={subject:p.subject,serial:p.serial,finish:p.finish,grade:c.prints[p.finish][index]};
        if(!fits(slot,copy))return null;
        locked.set(p.serial,book.title);
        return copy;
      });
      pages.set(book.id,page);
    }
    return {locked,pages};
  }
  const assignments=state=>inventory(state).locked;
  function progress(state){
    const result=new Map();
    for(const [id,page] of inventory(state).pages){
      result.set(volume(id).title,{total:page.length,filled:page.filter(Boolean).length});
    }
    return result;
  }

  function purchase(ctx,book){
    return ctx.transact((state,red)=>{
      if(red.books?.[book.id]||(red.trust||0)<book.trust||state.wallet.cents<book.price)return false;
      const starters={};
      for(const i of book.bound||[]){
        const subject=book.slots[i].subject,finish=i===12?'Illustrator':'Standard';
        starters[i]={subject,finish,serial:ctx.mint(subject,finish),grade:146300+(i*73271)%775000};
      }
      (red.books??={})[book.id]={slots:{},starters,paid:0};
      state.wallet.cents-=book.price;
      red.trust=(red.trust||0)+1;
      return true;
    });
  }

  function change(ctx,book,i,old,chosen){
    let receipt='';
    const ok=ctx.transact((state,red)=>{
      const record=red.books?.[book.id],slot=book.slots[i];
      if(!record||!slot||book.bound?.includes(i))return false;
      const {pages,locked}=inventory(state),page=pages.get(book.id);
      if(page[i]?.serial!==old?.serial)return false;
      const plan=WikiFiling.index(state),files=state.story.binderFiles;
      if(chosen){
        const {serial,subject,finish,grade}=chosen;
        const counts=state.collection[subject],n=counts?.serials?.[finish]?.indexOf(serial)??-1;
        if(old||locked.has(serial)||plan.bySerial.has(serial)||n<0||n>=counts[finish]||
            counts.prints[finish][n]!==grade||!fits(slot,chosen))return false;
        record.slots[i]={subject,finish,serial};
        if(files)files.loose=files.loose.filter(id=>id!==serial);
      }else{
        if(!old)return false;
        delete record.slots[i];
        if(files&&!files.loose.includes(old.serial))files.loose.push(old.serial);
      }
      if(chosen&&page.every((p,j)=>p||i===j)){
        if(!record.paid){
          if(!Number.isSafeInteger(state.wallet.cents+book.prize))return false;
          state.wallet.cents+=book.prize;
          record.paid=book.prize;
          red.trust=(red.trust||0)+2;
          receipt='+'+ctx.cash(book.prize)+' deposited · +2 trust · '+book.cover+' cover unlocked';
        }else receipt='Refilled · '+ctx.cash(record.paid)+' already paid on first completion';
      }
      return true;
    });
    if(!ok){ctx.refresh();ctx.notice('Couldn’t save this move. Check the latest copies and try again.');return;}
    if(receipt)view.receipt=receipt;
    view.slot=null;
    window.dispatchEvent(new Event('atlas:filing'));
    ctx.refresh();
  }

  const start=(id='',slot=null)=>({id,leaf:Math.floor((slot||0)/4),slot,receipt:'',limit:10,solved:new Set()});
  let view=start();
  function open(id=''){
    view=start(id);
    window.WikiNight.open('books');
  }
  function openPrint(serial){
    const {pages}=inventory(OddEngine.state);
    for(const [id,page] of pages){
      const i=page.findIndex(copy=>copy?.serial===serial);
      if(i<0)continue;
      view=start(id,i);
      window.WikiNight.open('books');
      return true;
    }
    return false;
  }
  function cover(book,earned){
    const wrap=el('span','cover');
    wrap.dataset.volume=book.id;
    wrap.setAttribute('aria-hidden','true');
    if(earned)wrap.classList.add('nk-earned');
    const print=el('img','photo');
    print.src='./assets/'+(earned&&book===estate?'illustrator':'cards')+'/'+book.art+'.webp';
    print.alt='';
    wrap.append(el('span','spine'),print,el('span','emboss',book.title),el('span','imprint',earned?book.cover:book.owner));
    return wrap;
  }

  function shelf(ctx,root){
    const {pages}=inventory(ctx.state);
    const list=el('div','shelf');
    for(const book of volumes){
      const page=pages.get(book.id),paid=ctx.red.books?.[book.id]?.paid;
      const b=button('',()=>{view=start(book.id);ctx.refresh();},'offer');
      b.dataset.book=book.id;
      const words=el('span','words');
      words.append(el('small','tag',page?(page.filter(Boolean).length+' / '+page.length+' filed'):book.owner),
        el('strong','title',book.title),el('span','sub',book.blurb),
        el('b','link',page?'Open binder →':ctx.trust>=book.trust?'Review · '+ctx.cash(book.price)+' →':book.trust+' trust required'));
      b.append(cover(book,paid),words);list.append(b);
    }
    root.append(list);
  }
  function preview(ctx,root,book){
    const allowed=ctx.trust>=book.trust,canBuy=allowed&&ctx.state.wallet.cents>=book.price;
    const buy=button(canBuy?'Buy binder · '+ctx.cash(book.price):allowed?
      'Need '+ctx.cash(book.price-ctx.state.wallet.cents)+' more':book.trust+' trust required',()=>{
      const ok=purchase(ctx,book);
      ctx.refresh();
      ctx.notice(ok?book.title+' added · +1 trust':'Purchase not saved. Check your balance or reopen the book.');
    },'primary');
    buy.disabled=!canBuy;
    const details=el('div','preview');
    details.append(cover(book,false),el('p','sub',book.blurb));
    if(book.bound)details.append(el('div','note',book.notes[0]),el('p','sub','Bound prints stay inside this binder. You can inspect them in 3D, but they can’t be sold or traded.'));
    details.append(el('strong','pay','First completion · '+ctx.cash(book.prize)+' + '+book.cover+' cover'),buy);
    const contents=el('details','contents');
    contents.append(el('summary',null,(book===redacted?'Spoilers · Reveal checklist':'Preview checklist')+' · '+book.slots.length));
    book.slots.forEach((slot,i)=>contents.append(el('p','sub',number(i+1)+'   '+name(slot)+
      (slot.wear?' · '+slot.wear:'')+(book.bound?.includes(i)?' · Bound':''))));
    details.append(contents);root.append(details);
  }

  function choices(ctx,book,i,root){
    const slot=book.slots[i],filing=WikiFiling.index(ctx.state);
    const matches=[];
    for(const subject of slot.subject?[slot.subject]:Object.keys(ctx.state.collection)){
      if(!cards.has(subject))continue;
      const c=ctx.state.collection[subject];
      if(!c)continue;
      for(const finish of OddExchange.finishes){
        for(const [j,serial] of (c.serials?.[finish]||[]).entries()){
          const copy={serial,grade:c.prints[finish][j],finish,subject};
          if(fits(slot,copy))matches.push(copy);
        }
      }
    }
    // A special print can have no ordinary binder destination at all.
    // Keep its night assignment visible even if it isn't in the retail index.
    const locked=assignments(ctx.state);
    const place=p=>filing.bySerial.get(p.serial)?.deck||
      (locked.has(p.serial)?{night:true,title:locked.get(p.serial)}:null);
    matches.sort((a,b)=>Number(!!place(a))-Number(!!place(b))||a.grade-b.grade);
    const loose=matches.filter(p=>!place(p));
    root.append(el('p','sub',matches.length?
      loose.length+' loose · '+(matches.length-loose.length)+' filed. Only loose prints can go in this pocket.':
      'No matching print in My Cards.'));
    const list=el('div','choices');
    for(const copy of matches.slice(0,view.limit)){
      const card=cards.get(copy.subject),home=place(copy);
      const row=el('div','choice'),words=el('div','words');
      const inspect=button('',()=>ctx.inspect(copy,matches),'thumb');
      inspect.setAttribute('aria-label','Inspect '+card.title+' in 3D');
      inspect.append(art(ctx,copy));
      const edition=OddBinder.editionLabel({...copy,kind:copy.finish,card});
      words.append(el('strong',null,card.title),el('small',null,edition+' · '+visibleGrade(copy)),
        el('small','serial','№ '+copy.serial.toUpperCase()));
      if(home)words.append(el('small','where','Filed in '+home.title));
      const action=home?button('Manage',()=>home.night?openPrint(copy.serial):WikiFilingDialog.open({serial:copy.serial,onChange:()=>ctx.refresh()})):
        button('File',()=>change(ctx,book,i,null,copy),'primary');
      action.setAttribute('aria-label',(home?'Manage ':'File ')+card.title+' · '+edition+' · '+visibleGrade(copy));
      row.append(inspect,words,action);
      list.append(row);
    }
    root.append(list);
    if(matches.length>view.limit)root.append(button('Show more',()=>{view.limit+=20;ctx.refresh();}));
    if(slot.subject)root.append(button('Find copies & packs',()=>{
      OddCatalogBrowser.showCardRoutes(cards.get(slot.subject),OddEngine,id=>{
        // The shop may already be underneath the night market. Reopen it on
        // top of the current pocket so its product detail is reachable.
        document.querySelector('#guide-dialog[open]')?.close();
        window.WikiOpenShop(id);
      });
      document.querySelector('.card-finder[open]')?.addEventListener('close',()=>{
        if(root.isConnected)ctx.refresh();
      },{once:true});
    }));
    else{
      const factory=['double','misprint','struck'].includes(slot.key);
      const pack=factory?'Factory Rejects':slot.key==='salt'?'The Shipwreck':'';
      const singles=!['misprint','double'].includes(slot.key);
      if(pack)root.append(el('small','sub','Look for '+pack+' on the weekly shelf.'),
        button('Check forbidden packs',()=>WikiNight.open('packs')));
      if(singles)root.append(el('small','sub','The clerk rotates three individual prints every day.'),
        button('Check daily prints',()=>WikiNight.open('singles')));
    }
  }

  function solve(ctx,book,page,i,root){
    const target=book.slots[i];
    if(!eligibleClue(page,i)){
      root.append(el('div','note','The ink hasn’t lifted yet. File '+(i-2-page.filter(Boolean).length)+' more prints or reveal the checklist.'));
      return;
    }
    const reveal=()=>{view.solved.add(i);ctx.refresh();};
    root.append(el('div','note',target.clue));
    const options=[target,book.slots[(i+7)%book.slots.length],book.slots[(i+11)%book.slots.length]];
    options.sort((a,b)=>name(a).localeCompare(name(b)));
    for(const answer of options){
      const choice=button(name(answer),()=>{
        if(target===answer){reveal();return;}
        choice.disabled=true;
        ctx.notice('No match. Try the next lead.');
      });
      root.append(choice);
    }
    root.append(button('Reveal answer',reveal,'back'));
  }

  function pocket(ctx,book,page,root){
    const i=view.slot,copy=page[i],slot=book.slots[i],bound=book.bound?.includes(i);
    root.append(button('‹  Page '+(view.leaf+1),()=>{view.slot=null;ctx.refresh();},'back'),
      el('div','tag','Pocket '+number(i+1)));
    if(concealed(slot,page,i)){solve(ctx,book,page,i,root);return;}
    root.append(el('h3','title',copy?title(copy.subject):name(slot)));
    if(slot.wear||slot.key&&copy)root.append(el('small','pay',rule(slot)));
    if(!copy){choices(ctx,book,i,root);return;}
    const inspect=button('',()=>ctx.inspect(copy,page.filter(Boolean)),'show');
    inspect.setAttribute('aria-label','Inspect '+title(copy.subject)+' in 3D');
    inspect.append(art(ctx,copy));
    root.append(inspect,button('Inspect in 3D',inspect.onclick));
    if(bound){root.append(el('p','sub','Original estate print · Permanently bound'));return;}
    root.append(el('p','sub','This will leave an empty pocket here and return the exact print to your loose collection.'+
      (ctx.red.books[book.id].paid?' You keep your first completion reward.':'')),
      button('Return to My Cards',()=>change(ctx,book,i,copy,null)));
  }

  function spread(ctx,book,page,root){
    const leaf=view.leaf,leaves=Math.ceil(page.length/4);
    const nav=el('div','nav');
    function turn(delta){
      if(leaf+delta<0||leaf+delta>=leaves)return;
      view.leaf+=delta;view.direction=delta;ctx.refresh();
    }
    const back=button('‹ Prev',()=>turn(-1)),next=button('Next ›',()=>turn(1));
    back.disabled=leaf===0;next.disabled=leaf===leaves-1;
    const jump=el('select','jump');
    jump.setAttribute('aria-label','Binder page');
    for(let i=0;i<leaves;i++){
      const group=page.slice(i*4,i*4+4);
      jump.add(new Option('Page '+(i+1)+' · '+group.filter(Boolean).length+'/'+group.length,String(i)));
    }
    jump.value=String(leaf);jump.onchange=()=>turn(Number(jump.value)-leaf);
    nav.append(back,jump,next);
    const paper=el('div','paper');
    if(view.direction)paper.classList.add(view.direction>0?'nk-turn':'nk-reverse');
    view.direction=0;
    let touch;
    paper.addEventListener('touchstart',event=>{
      touch=event.touches.length===1?event.touches[0]:null;
    },{passive:true});
    paper.addEventListener('touchend',event=>{
      if(!touch||!event.changedTouches.length)return;
      const end=event.changedTouches[0],dx=end.clientX-touch.clientX,dy=end.clientY-touch.clientY;
      touch=null;
      if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)turn(dx<0?1:-1);
    },{passive:true});
    for(let i=leaf*4;i<Math.min(page.length,leaf*4+4);i++){
      const slot=book.slots[i],copy=page[i],bound=book.bound?.includes(i);
      const pick=button('',()=>{view.slot=i;view.limit=10;ctx.refresh();},'slot');
      pick.dataset.slot=String(i);
      const face=el('span','face');
      if(copy)face.append(art(ctx,copy));
      else face.append(el('span','empty','+'));
      const hidden=concealed(slot,page,i);
      if(hidden)face.classList.add('nk-censored');
      const caption=el('span','caption',hidden?'File '+number(i+1):copy?title(copy.subject):name(slot));
      const label=hidden?eligibleClue(page,i)?'Read clue':'Sealed':slot.wear?
        slot.wear+(copy?' · '+visibleGrade(copy):''):bound?'Bound':copy?'Filed':'Find a copy';
      pick.append(face,caption,el('span','place',label));
      pick.setAttribute('aria-label','Pocket '+number(i+1)+' · '+caption.textContent+' · '+label);
      paper.append(pick);
    }
    root.append(nav,paper);
    if(book===twins)root.append(el('small','sub','Pristine below 0.050000 · Ruined at or above 0.900000'));
    if(book===redacted)root.append(button(view.reveal?'Hide checklist':'Reveal checklist',()=>{view.reveal=!view.reveal;ctx.refresh();}));
    if(book.notes)root.append(el('div','note',leaf===0&&page[1]?
      'There she is! Keep the Aurora. I found the negative tucked in my coat. • M.':book.notes[leaf]));
  }

  function render(ctx){
    const root=el('div','books'),book=volume(view.id);
    ctx.body.replaceChildren(root);
    if(!book){shelf(ctx,root);return;}
    const page=inventory(ctx.state).pages.get(book.id),paid=ctx.red.books?.[book.id]?.paid;
    root.dataset.book=book.id;
    const bar=el('div','bar');
    bar.append(button('‹  All binders',()=>{view=start();ctx.refresh();},'back'),
      el('small','tag',page?page.filter(Boolean).length+' / '+page.length+' filed':book.owner));
    root.append(bar,el('h2','title',book.title));
    if(!page){preview(ctx,root,book);return;}
    if(view.receipt){
      const receipt=el('div','receipt');
      receipt.setAttribute('role','status');
      receipt.append(cover(book,true),el('strong','title','Binder complete'),el('p','pay',view.receipt),
        button('Open completed book',()=>{view.receipt='';ctx.refresh();},'primary'));
      root.append(receipt);return;
    }
    if(view.slot!==null){pocket(ctx,book,page,root);return;}
    root.append(el('small','pay',paid?ctx.cash(paid)+' paid · '+book.cover+' cover':
      'Complete for '+ctx.cash(book.prize)+' + '+book.cover+' cover'));
    spread(ctx,book,page,root);
  }
  window.WikiNightBooks={assignments,progress,open,openPrint};
  window.WikiNight.register('books',{title:'Night binders',description:'The estate shelf and the clerk’s private editions.',render});
})();
