// The clerk sells a physical book. Only serials placed by its owner leave
// the loose pile. The dealer's glued-in starter prints live in this book alone.
(() => {
  'use strict';
  const cards=new Map(window.ODD_CARDS.map(c=>[c.id,c]));
  const estate={
    id:'estate', title:'The Estate Sale', owner:'M. Bell  ·  Lot 07',
    price:450, prize:5000, trust:0, cover:'Pacific sunset',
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
    id:'twins',title:'Double Life',owner:'Records  ·  Before & after',
    price:1200,prize:20000,trust:5,cover:'Patina',
    blurb:'Twelve subjects, two lives each. Pair one pristine copy below 0.050000 with another at 0.900000 or above.',
    slots:'paperclip firefly slinky chladni bubblewrap origami funicular ammonite lighthouse cyanotype opal cube'.split(' ')
      .flatMap(subject=>[{subject,wear:'Pristine'},{subject,wear:'Ruined'}])
  };
  const redacted={
    id:'redacted',title:'The Redacted Files',owner:'Special archive  ·  File 20',
    price:800,prize:10000,trust:5,cover:'Declassified',
    blurb:'Three clues survived the censor. Find each card in your collection and file a print to uncover the next clue.',
    slots:[
      ['paperclip','A bent wire that keeps this file together.'],
      ['lighthouse','A lighthouse keeper cut the glass into concentric steps to send the beam farther.'],
      ['ammonite','A fossil hunter found the coiled, chambered shell of an extinct cephalopod.'],
      ['fortunecookie','The message was hidden inside a folded dessert.'],
      ['chladni','Sand on a vibrating plate drew patterns named for a German physicist.'],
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
    id:'errors',title:'The Counterfeit Collection',owner:'Print room  ·  Rejects',
    price:1500,prize:25000,trust:5,cover:'Off register',
    blurb:'Five of each printing error. Check Factory Rejects and the clerk’s loose prints for all four kinds.',
    slots:Array.from({length:5},()=>['misprint','double','struck','wrongback'].map(key=>({key}))).flat()
  };
  const black={
    id:'black',title:'The Black Book',owner:'Private ledger  ·  No. 404',
    price:5000,prize:60000,trust:12,cover:'Gilt edges',
    blurb:'Forty-eight Red Link originals. Find four of each signature edition, then choose twenty-four more. Torn halves need to be reunited first.',
    slots:['wrongback','struck','salt','deleted','invisible','splinter'].flatMap(key=>run(key,4)).concat(run('night',24))
  };
  const volumes=[estate,twins,redacted,errors,black];
  // First printings are immutable. Resolve the checklist from the individual
  // purchase, including during startup, offline validation and account switches.
  const reprints={
    estate:{...estate,owner:'M. Bell  ·  Polar archive',cover:'Midnight sun',
      blurb:'The last expedition of a polar photographer. Eleven prints are bound into the diary. Track down the missing thirteen.',
      slots:'q25322 q33609 q788 q47568 q25231 q45776 q72751 q26685 q223 q1542432 q132868 q26800 q797 q104437 q28997 q181388 q44725 q40994 q25587 q43262 q5428 q39624 q58767 q69564'.split(' ').map(subject=>({subject})),
      notes:[
        'Sold the bear portrait to pay for a second coat. A cold day for art. • M.',
        'The puffin came back every morning. By Friday it was waiting for me to set up.',
        'I followed the bird over Greenland. It kept going. My film ran out.',
        'The dogs crossed the Yukon with six cameras and one very nervous passenger.',
        'One set of tusks, two dark eyes. The only sitter who ever slept through my flash.',
        'The railway was warm enough to thaw the shutter. By then the reindeer had gone.'
      ]},
    twins:{...twins,owner:'Materials  ·  Before & after',
      blurb:'From polished copper to chipped porcelain. Pair twelve materials in pristine condition below 0.050000 and in ruins at 0.900000 or higher.',
      slots:'q753 q34095 q39782 q483269 q860451 q11427 q744 q758 q130693 q11469 q40861 q13085'.split(' ').flatMap(subject=>[{subject,wear:'Pristine'},{subject,wear:'Ruined'}])},
    redacted:{...redacted,owner:'Restricted archive  ·  File 20',
      blurb:'A spy left twenty leads. Only three are legible. Solve a clue and file the matching print from My Cards to uncover the next lead.',
      slots:[
        ['q46335','A crooked E gave away the machine that struck each letter through a ribbon.'],
        ['q11472','A blank sheet of pressed pulp held the impression of the message above it.'],
        ['q43812','A booklet of border stamps. The photograph has been replaced.'],
        ['q102626','Two eyepieces watched the hotel from across the square.'],
        ['q721587','An operator tapped a key. A distant station copied the message. Name the method of transmission.'],
        ['q165950','The profession of stealing secrets for another country.'],
        ['q150758','A wartime German machine with rotors and a glowing alphabet.'],
        ['q124425','A metal stage drape was the nickname for a divided Europe.'],
        ['q5086','This barrier split a German city until 1989.'],
        ['q128160','For thirteen days in 1962 the world watched an island south of Florida.'],
        ['q177397','A Nevada test site with a two-digit name and a lot of sky watchers.'],
        ['q47528','Reflected radio waves put a blip on the controller’s screen.'],
        ['q26540','The camera rode aboard one of these. Sputnik 1 was the first artificial one.'],
        ['q34777','The radiograph showed a second key inside the case.'],
        ['q8475','Police in different countries used this organization to coordinate the search.'],
        ['q176763','What a court might admit to establish a disputed fact.'],
        ['q221836','One burst of light betrayed the photographer in the alley.'],
        ['q691823','A click let light into the camera for a fraction of a second.'],
        ['q6293','The courier hid a light-sensitive strip of 35 mm negatives in his coat lining.'],
        ['q601413','The last print developed under a dim red lamp in this room.']
      ].map(([subject,clue])=>({subject,clue}))},
    errors:{...errors},
    black:{...black}
  };
  function volume(id,state){
    const original=volumes.find(book=>book.id===id);
    if(!original)return;
    const record=state.story?.redLink?.books?.[id];
    return !record||record.version===2?reprints[id]:original;
  }
  const boundFinish=(book,i)=>book===estate&&i===12?'Illustrator':'Standard';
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
  const concealed=(slot,page,i)=>slot.clue&&!page[i];
  // Count earlier gaps, not lifetime solves. An old save can have later
  // pockets filled out of order, and taking a print out reopens its lead.
  const sealedBy=(page,i)=>Math.max(0,page.slice(0,i).filter(p=>!p).length-2);
  const eligibleClue=(page,i)=>sealedBy(page,i)===0;
  const number=n=>String(n).padStart(2,'0');
  const visibleGrade=p=>(p.grade/1e6).toFixed(6);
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
    if(books)for(const {id} of volumes){
      const record=books[id];
      if(!record)continue;
      const book=volume(id,state);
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
      result.set(volume(id,state).title,{total:page.length,filled:page.filter(Boolean).length});
    }
    return result;
  }

  function purchase(ctx,book){
    return ctx.transact((state,red)=>{
      if(red.books?.[book.id]||book!==reprints[book.id]||(red.trust||0)<book.trust||state.wallet.cents<book.price)return false;
      const starters={};
      for(const i of book.bound||[]){
        const subject=book.slots[i].subject,finish=boundFinish(book,i);
        starters[i]={subject,finish,serial:ctx.mint(subject,finish),grade:146300+(i*73271)%775000};
      }
      (red.books??={})[book.id]={version:2,slots:{},starters,paid:0};
      state.wallet.cents-=book.price;
      WikiNight.awardTrust(red,1);
      return true;
    });
  }

  const lastPocket=(page,i)=>!page[i]&&page.every((p,j)=>p||i===j);
  // Manual filing and confirmed checkout share the same one-time completion reward.
  function fill(state,book,page,i,{subject,finish,serial}){
    const red=state.story.redLink,record=red.books[book.id];
    if(!record.paid&&lastPocket(page,i)){
      if(!Number.isSafeInteger(state.wallet.cents+book.prize))return false;
      state.wallet.cents+=book.prize;
      record.paid=book.prize;
      WikiNight.awardTrust(red,2);
    }
    record.slots[i]={subject,finish,serial};
    return true;
  }
  function completion(ctx,book,paid){
    return paid?'Refilled · '+ctx.cash(paid)+' already paid on first completion':
      '+'+ctx.cash(book.prize)+' deposited · +2 trust · '+book.cover+' cover unlocked';
  }

  // Reserve the delivered serial before ordinary binders can auto-file it.
  // Recheck the actual grade against the exact pocket, including Double Life pairs.
  function filePurchase(state,{nightPocket,key,id,serial}){
    const {bookId,index:i}=nightPocket,book=volume(bookId,state),slot=book?.slots[i];
    const record=state.story.redLink?.books?.[bookId];
    // A saved checkout from an earlier version must not solve a clue.
    if(!record?.slots||!slot||slot.clue||slot.subject!==id||key!=='night:'+book.title||book.bound?.includes(i))return false;
    const {pages,locked}=inventory(state),page=pages.get(bookId);
    if(page[i]||locked.has(serial))return false;
    const c=state.collection[id];
    for(const finish of OddExchange.finishes){
      const n=c?.serials?.[finish]?.indexOf(serial)??-1;
      if(n<0||n>=c[finish])continue;
      const copy={subject:id,finish,serial,grade:c.prints[finish][n]};
      return fits(slot,copy)&&fill(state,book,page,i,copy);
    }
    return false;
  }

  function change(ctx,book,i,old,chosen,confirmed=false){
    let receipt='';
    const ok=ctx.transact((state,red)=>{
      const record=red.books?.[book.id],slot=book.slots[i];
      if(!record||volume(book.id,state)!==book||!slot||book.bound?.includes(i))return false;
      const {pages,locked}=inventory(state),page=pages.get(book.id);
      if(page[i]?.serial!==old?.serial||(!chosen&&!confirmed&&page.every(Boolean)))return false;
      if(concealed(slot,page,i)&&!eligibleClue(page,i))return false;
      const plan=WikiFiling.index(state),files=state.story.binderFiles;
      if(chosen){
        const {serial,subject,finish,grade}=chosen;
        const counts=state.collection[subject],n=counts?.serials?.[finish]?.indexOf(serial)??-1;
        if(locked.has(serial)||plan.bySerial.has(serial)||n<0||n>=counts[finish]||
            counts.prints[finish][n]!==grade||!fits(slot,chosen))return false;
        const paid=record.paid;
        if(!fill(state,book,page,i,chosen))return false;
        if(lastPocket(page,i))receipt=completion(ctx,book,paid);
        if(files)files.loose=files.loose.filter(id=>id!==serial);
      }else{
        if(!old)return false;
        delete record.slots[i];
      }
      if(old&&files&&!files.loose.includes(old.serial))files.loose.push(old.serial);
      return true;
    });
    if(!ok){ctx.refresh();ctx.notice('Couldn’t save this move. Check the latest copies and try again.');return;}
    if(receipt)view.receipt=receipt;
    view.slot=null;view.anchor=i;view.swap=false;
    window.dispatchEvent(new Event('atlas:filing'));
    ctx.refresh();
  }

  const start=(id='',slot=null)=>({id,leaf:Math.floor((slot||0)/4),slot,receipt:'',limit:10,filter:'all',flip:false});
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
  const coverKey=(book,earned)=>'night:'+book.id+(earned?':paid':'');
  function cover(book,earned){
    const wrap=el('span','cover');
    wrap.dataset.volume=book.id;
    wrap.setAttribute('aria-hidden','true');
    if(earned)wrap.classList.add('nk-earned');
    const print=el('img','photo');
    const edition=book===reprints[book.id]?2:1;
    wrap.dataset.print=String(edition);
    print.src=window.WikiJackets.photo(coverKey(book,earned));
    print.alt='';
    const series=el('span','series','Red Link');
    series.append(el('span','folio','№ '+number(volumes.findIndex(v=>v.id===book.id)+1)));
    wrap.append(series,print,el('span','emboss',book.title.replace(/ (\S+)$/,'\n$1')),
      el('span','imprint',earned?book.cover:edition===1?'First printing':'Second printing'));
    return wrap;
  }

  function shelf(ctx,root){
    const {pages}=inventory(ctx.state);
    const list=el('div','shelf');
    for(const {id} of volumes){
      const book=volume(id,ctx.state);
      const page=pages.get(book.id),paid=ctx.red.books?.[book.id]?.paid;
      const b=button('',()=>{view=start(book.id);ctx.refresh();},'offer');
      b.dataset.book=book.id;
      const words=el('span','words');
      words.append(el('small','tag',page?(page.filter(Boolean).length+' / '+page.length+' filed'):book.owner),
        el('strong','title',book.title),el('span','sub',book.blurb),
        el('b','link',page?'Open binder →':'View '+book.slots.length+' cards · '+(ctx.trust>=book.trust?ctx.cash(book.price):book.trust+' trust')+' →'));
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
      if(ok)ctx.react?.({kind:'binder',id:book.id,title:book.title,cost:book.price,bound:book.bound?.length||0});
    },'primary');
    buy.disabled=!canBuy;
    const details=el('div','preview');
    const words=el('div','words');
    words.append(el('p','sub',book.blurb),el('strong','pay','First completion · '+ctx.cash(book.prize)+' + '+book.cover+' cover'));
    details.append(cover(book,false),words);
    if(book.bound)details.append(el('p','sub','Bound prints stay inside this binder. You can inspect them in 3D, but they can’t be sold or traded.'));
    details.append(buy);root.append(details);
  }

  function finder(ctx,book,i,root){
    const page=inventory(ctx.state).pages.get(book.id);
    const slot=book.slots[i];
    const paid=ctx.red.books?.[book.id]?.paid;
    const deck=page?{night:true,title:book.title,filled:page.filter(Boolean).length,cards:book.slots,
      nightPocket:{bookId:book.id,index:i},rewardKey:'night:'+book.title,
      previewLine:listing=>{
        if(!fits(slot,listing))return 'Doesn’t fit '+book.title+' · '+rule(slot);
        if(inventory(ctx.state).pages.get(book.id)?.[i])return 'This pocket is filled. Your current copy will stay in place.';
        return 'File this copy in '+book.title+' at checkout.';
      }}:undefined;
    const back=()=>{
      if(!root.isConnected)return;
      if(page&&lastPocket(page,i)&&inventory(ctx.state).pages.get(book.id)?.every(Boolean)){
        view.receipt=completion(ctx,book,paid);
        view.slot=null;
      }
      if(view.slot===null)view.anchor=i;
      ctx.refresh();
    };
    OddCatalogBrowser.showCardRoutes(cards.get(book.slots[i].subject),OddEngine,id=>{
      document.querySelector('#guide-dialog[open]')?.close();
      window.WikiOpenShop(id);
    },deck,deck?back:undefined);
    document.querySelector('.card-finder[open]')?.addEventListener('close',()=>{
      // Checkout closes the finder early. Wait for Back to binder if the
      // buyer keeps browsing so the grid reflects all purchases.
      if(!document.querySelector('.collector-market-room[open]'))back();
    },{once:true});
  }
  function sources(ctx,book,i,root){
    const slot=book.slots[i];
    if(slot.subject){
      root.append(button('Find copies & packs',()=>finder(ctx,book,i,root)));
      return;
    }
    const visit=ctx.visit||WikiNight.open;
    const factory=['double','misprint','struck'].includes(slot.key);
    const pack=factory?'Factory Rejects':slot.key==='salt'?'The Shipwreck':'';
    if(pack)root.append(el('small','sub','Look for '+pack+' on the weekly shelf.'),
      button('Check forbidden packs',()=>visit('packs')));
    if(!['misprint','double'].includes(slot.key))root.append(el('small','sub','The clerk rotates three individual prints every day.'),
      button('Check daily prints',()=>visit('singles')));
  }
  function choices(ctx,book,i,root,old=null,refresh=ctx.refresh){
    const slot=book.slots[i];
    const matches=[];
    for(const subject of slot.subject?[slot.subject]:Object.keys(ctx.state.collection)){
      if(!cards.has(subject))continue;
      const c=ctx.state.collection[subject];
      if(!c)continue;
      for(const finish of OddExchange.finishes){
        for(const [j,serial] of (c.serials?.[finish]||[]).entries()){
          const copy={serial,grade:c.prints[finish][j],finish,subject};
          if(serial!==old?.serial&&fits(slot,copy))matches.push(copy);
        }
      }
    }
    // An unfiled clue never sends a collector to a preselected shop listing.
    if(slot.clue&&!old&&!matches.length)return false;
    const filing=WikiFiling.index(ctx.state);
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
      inspect.append(ctx.card(copy));
      const edition=OddBinder.editionLabel({...copy,kind:copy.finish,card});
      words.append(el('strong',null,card.title),el('small',null,edition+' · '+visibleGrade(copy)),
        el('small','serial','№ '+copy.serial.toUpperCase()));
      if(home)words.append(el('small','where','Filed in '+home.title+
        (home.cards&&filing.count(home)===home.cards.length?' · Complete':'')));
      const action=home?button('Manage',()=>home.night?openPrint(copy.serial):WikiFilingDialog.open({serial:copy.serial,onChange:refresh})):
        button(old?'Swap':'File',()=>change(ctx,book,i,old,copy),'primary');
      action.setAttribute('aria-label',(home?'Manage ':old?'Swap ':'File ')+card.title+' · '+edition+' · '+visibleGrade(copy));
      row.append(inspect,words,action);
      list.append(row);
    }
    root.append(list);
    if(matches.length>view.limit)root.append(button('Show more',()=>{view.limit+=20;refresh();}));
    if(!slot.clue||old)sources(ctx,book,i,root);
    return true;
  }

  const normalizeTitle=text=>OddBinder.printSearch.fold(text).replace(/[^\p{L}\p{N}]/gu,'');
  function lead(ctx,book,page,i,root,owned){
    const sealed=sealedBy(page,i);
    if(sealed){
      root.append(el('div','note','Sealed. File '+sealed+' more '+(sealed===1?'print':'prints')+' in earlier pockets to read this clue.'));
      return;
    }
    const target=book.slots[i];
    root.append(el('div','lead',target.clue));
    if(!owned){
      root.append(el('p','sub','This is a preview. Own the binder to file a print from My Cards.'));
      return;
    }
    const form=el('form','lookup'),label=el('label'),field=el('input'),check=el('button','primary','Check My Cards');
    field.type='text';field.placeholder='Card title';field.autocomplete='off';
    field.autocapitalize='off';field.spellcheck=false;field.enterKeyHint='search';field.required=true;
    check.type='submit';
    label.append(el('span','tag','Which card fits this clue?'),field);
    form.append(label,check);
    const results=el('div','matches'),status=el('p','sub');
    status.setAttribute('role','status');
    const hint='Enter the title of a card you own. Only a filed print opens the next clue.';
    status.textContent=hint;
    root.append(form,status,results);
    // The lookup exists only in this open pocket. Never distinguish a
    // correct but unowned subject from a wrong guess, even for torn halves.
    function lookup(){
      const live=inventory(ctx.state).pages.get(book.id);
      if(!live||volume(book.id,ctx.state)!==book||live[i]||!eligibleClue(live,i)){ctx.refresh();return;}
      results.replaceChildren();
      const answer=normalizeTitle(field.value),full=title(target.subject);
      const correct=answer&&(answer===normalizeTitle(full)||answer===normalizeTitle(full.replace(/\s*\([^()]*\)$/,'')));
      status.textContent=correct&&choices(ctx,book,i,results,null,lookup)?
        'Lead matched. Choose a loose print to file.':'No matching print in My Cards. Check the title or keep hunting.';
    }
    field.oninput=()=>{results.replaceChildren();status.textContent=hint;};
    form.onsubmit=event=>{
      event.preventDefault();
      view.limit=10;lookup();
    };
  }

  function pocket(ctx,book,page,root,owned){
    const i=view.slot,copy=page[i],slot=book.slots[i],bound=book.bound?.includes(i);
    root.append(button(view.flip?'‹  Page '+(view.leaf+1):'‹  Back to checklist',()=>{
      view.slot=null;view.anchor=i;view.swap=false;ctx.refresh();
    },'back'),
      el('div','tag','Pocket '+number(i+1)));
    if(concealed(slot,page,i)){lead(ctx,book,page,i,root,owned);return;}
    root.append(el('h3','title',copy?title(copy.subject):name(slot)));
    if(slot.wear||slot.key&&copy)root.append(el('small','pay',rule(slot)));
    if(!owned&&!copy){sources(ctx,book,i,root);return;}
    if(!copy){choices(ctx,book,i,root);return;}
    const inspect=button('',()=>ctx.inspect(copy,page.filter(Boolean)),'show');
    inspect.setAttribute('aria-label','Inspect '+title(copy.subject)+' in 3D');
    inspect.append(ctx.card(copy));
    root.append(inspect,button('Inspect in 3D',inspect.onclick));
    if(bound){root.append(el('p','sub','Original estate print · Permanently bound'));return;}
    root.append(el('small','serial','№ '+copy.serial.toUpperCase()+' · '+visibleGrade(copy)));
    if(view.swap){
      root.append(el('p','sub','Swapping returns this copy to My Cards and keeps this pocket filled.'),
        button('Cancel swap',()=>{view.swap=false;ctx.refresh();},'back'));
      choices(ctx,book,i,root,copy);return;
    }
    root.append(button('Swap copy',()=>{view.swap=true;view.limit=10;ctx.refresh();},'primary'),
      WikiFavorites.star(copy.serial,title(copy.subject)+' '+visibleGrade(copy)));
    const complete=page.every(Boolean);
    root.append(el('p',complete?'note':'sub',(complete?'This will reopen '+book.title+'. ':'')+
      'Removing this copy leaves an empty pocket. The print returns to your loose collection.'+
      (ctx.red.books[book.id].paid?' You keep your first completion reward.':'')),
      button('Return to My Cards',()=>change(ctx,book,i,copy,null,complete)));
  }

  // Only compute a filing plan once for a grid, including the 48 flexible
  // pockets in The Black Book. An unfiled copy can qualify for several slots.
  function availability(state){
    const plan=WikiFiling.index(state),stats=new Map();
    function add(key,code){if(code>(stats.get(key)||0))stats.set(key,code);}
    for(const [subject,c] of Object.entries(state.collection)){
      for(const finish of OddExchange.finishes){
        for(const [j,serial] of (c.serials?.[finish]||[]).entries()){
          if(!serial||serial.slice(20)==='zhalf')continue;
          const grade=c.prints[finish][j],home=plan.bySerial.get(serial)?.deck;
          const code=!home?3:plan.count(home)===home.cards.length?1:2;
          add(subject,code);
          if(grade<50000)add(subject+'/Pristine',code);
          if(grade>=900000)add(subject+'/Ruined',code);
          const copy={serial,subject,finish,grade},key=stamp(copy);
          if(key&&fits({key},copy))add('stamp/'+key,code);
          if(fits({key:'night'},copy))add('stamp/night',code);
        }
      }
    }
    return slot=>stats.get(slot.subject?slot.subject+(slot.wear?'/'+slot.wear:''):'stamp/'+slot.key)||0;
  }
  function grid(ctx,book,page,root,owned){
    const sheet=el('section');sheet.className='ob-binder binder-detail nk-checklist';
    sheet.setAttribute('aria-label',book.title+' checklist');
    const filters=el('div');filters.className='ob-filters';
    filters.setAttribute('role','group');filters.setAttribute('aria-label','Show pockets');
    const list=el('div');list.className='ob-grid';
    const status=book.id==='redacted'?null:availability(ctx.state);
    const options=[['all','All'],['missing','Missing'],['owned','Collected'],['starred','★ Favorites']];
    if(owned)for(const [id,label] of options){
      const b=button(label,()=>{view.filter=id;ctx.refresh();});
      b.className=id===view.filter?'is-current':'';
      b.dataset.obFilter=id;b.setAttribute('aria-pressed',String(id===view.filter));filters.append(b);
    }
    if(owned)sheet.append(filters);
    sheet.append(list);
    root.append(sheet);
    const visible=page.filter(copy=>copy&&(!owned||view.filter!=='starred'||WikiFavorites.has(copy.serial)));
    let anchor;
    book.slots.forEach((slot,i)=>{
      const copy=page[i],bound=book.bound?.includes(i);
      if(owned&&(view.filter==='missing'&&copy||view.filter==='owned'&&!copy||
        view.filter==='starred'&&(!copy||!WikiFavorites.has(copy.serial))))return;
      const cell=el('div');cell.className='ob-pocket';
      cell.dataset.pocket=String(i);list.append(cell);
      if(view.anchor!=null&&(!anchor||i<=view.anchor))anchor=cell;
      const enter=()=>{view.slot=i;view.leaf=Math.floor(i/4);view.limit=10;view.swap=false;ctx.refresh();};
      if(copy){
        const caption=title(copy.subject);
        cell.classList.add('is-filled');
        if(copy.serial)cell.dataset.serial=copy.serial;
        const stack=el('div');stack.className='ob-pocket-stack';
        const inspect=button('',()=>ctx.inspect(copy,visible));inspect.className='ob-pocket-button';
        inspect.setAttribute('aria-label','Inspect '+caption+' · '+(bound?'Bound':copy.finish)+' in 3D');
        stack.append(inspect,ctx.card(copy));
        if(copy.serial&&WikiFavorites.has(copy.serial)){
          const star=el('span',null,'★');star.className='pocket-star';stack.append(star);
        }
        const manage=button(bound?'Bound print':'Change copy',enter);
        manage.className='mc-slot-action';manage.dataset.slot=String(i);
        manage.setAttribute('aria-label',(bound?'View bound print':'Change copy')+' · '+caption);
        cell.append(stack,manage);
        if(slot.wear||slot.key)cell.append(el('small','requirement',slot.wear?slot.wear+' · '+visibleGrade(copy):name(slot)));
        if(!bound&&window.WikiMarket)cell.append(WikiMarketHistory.prices(cards.get(copy.subject),copy.finish,copy.serial,{grade:copy.grade}));
        return;
      }
      const hidden=concealed(slot,page,i),ready=hidden&&eligibleClue(page,i),code=hidden?0:status(slot);
      const caption=hidden?'File '+number(i+1):name(slot);
      const label=hidden?(ready?'Read clue':'Sealed'):['Missing','In full binder','Filed elsewhere','Loose copy'][code];
      const action=hidden?label:code&&owned?'Choose copy':slot.subject?'Copies & packs':'Where to find';
      const gap=button('',()=>{
        // A purchase may have arrived after the grid was drawn.
        if(hidden){enter();return;}
        const hasCopies=slot.subject&&OddExchange.finishes.some(f=>ctx.state.collection[slot.subject]?.[f]);
        if(slot.subject&&!slot.wear&&!hasCopies)finder(ctx,book,i,root);
        else enter();
      });gap.className='ob-card-back hunt-card';
      gap.dataset.slot=String(i);
      gap.setAttribute('aria-label',['Pocket '+number(i+1),caption,slot.wear,label].filter(Boolean).join(' · '));
      if(hidden)gap.classList.add('nk-secret');
      else if(slot.subject)gap.append(WikiDeckGallery.cover(cards.get(slot.subject),caption,book===reprints[book.id]?'':'WikiTCG'));
      else {
        gap.dataset.edition=slot.key;
        const seal=el('span','seal',({wrongback:'☾',struck:'Ⅱ',salt:'≈',deleted:'▰',invisible:'✧',splinter:'Ⅲ',misprint:'!',double:'◍'})[slot.key]||'404');
        seal.setAttribute('aria-hidden','true');gap.append(seal);
      }
      const seq=el('span',null,'№ '+number(i+1));seq.className='ob-back-number';
      const words=el('span');words.className='hunt-card-info';
      if(!hidden)words.append(el('small',null,label));
      words.append(el('strong',null,caption));
      if(slot.wear)words.append(el('span','requirement',rule(slot)));
      const cta=el('span',null,action+(hidden&&!ready?'':' →'));cta.className='hunt-card-link';
      words.append(cta);
      gap.append(seq,words);
      cell.append(gap);
    });
    if(!list.children.length)sheet.append(el('p','sub',view.filter==='starred'?'No favorites here yet.':
      view.filter==='missing'?'Every pocket is filled.':'No cards filed yet.'),button('Show all pockets',()=>{view.filter='all';ctx.refresh();}));
    if(anchor)requestAnimationFrame(()=>{
      if(!anchor.isConnected)return;
      anchor.scrollIntoView({block:'center',behavior:'instant'});
      anchor.querySelector('button')?.focus({preventScroll:true});
    });
    view.anchor=null;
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
      if(copy)face.append(ctx.card(copy));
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
    if(book.id==='twins')root.append(el('small','sub','Pristine below 0.050000 · Ruined at or above 0.900000'));
    if(book.notes)root.append(el('div','note',leaf===0&&page[1]?
      book===estate?'There she is! Keep the Aurora. I found the negative tucked in my coat. • M.':
        'You found the bear! Keep the print. I still have the coat. • M.':book.notes[leaf]));
  }

  function render(ctx){
    const root=el('div','books'),book=volume(view.id,ctx.state);
    ctx.body.replaceChildren(root);
    if(!book){shelf(ctx,root);return;}
    const page=inventory(ctx.state).pages.get(book.id),paid=ctx.red.books?.[book.id]?.paid;
    root.dataset.book=book.id;
    const bar=el('div','bar');
    bar.append(button('‹  All binders',()=>{view=start();ctx.refresh();},'back'),
      el('small','tag',page?page.filter(Boolean).length+' / '+page.length+' filed':book.owner));
    root.append(bar,el('h2','title',book.title));
    const contents=page||book.slots.map((s,i)=>book.bound?.includes(i)?
      {preview:true,subject:s.subject,finish:boundFinish(book,i)}:null);
    if(view.receipt){
      const receipt=el('div','receipt');
      receipt.setAttribute('role','status');
      receipt.append(cover(book,true),el('strong','title','Binder complete'),el('p','pay',view.receipt),
        button('Open completed book',()=>{view.receipt='';ctx.refresh();},'primary'),
        window.WikiJackets.credit(coverKey(book,true)));
      root.append(receipt);return;
    }
    if(view.slot!==null){pocket(ctx,book,contents,root,!!page);return;}
    if(!page)preview(ctx,root,book);
    else {
      root.append(el('small','pay',paid?ctx.cash(paid)+' paid · '+book.cover+' cover':
        'Complete for '+ctx.cash(book.prize)+' + '+book.cover+' cover'));
      const meter=el('progress','progress');
      meter.max=page.length;meter.value=page.filter(Boolean).length;
      meter.setAttribute('aria-label',book.title+' progress');root.append(meter);
      root.append(button(view.flip?'View all cards':'Flip through pages',()=>{
        view.flip=!view.flip;ctx.refresh();
      }));
    }
    root.append(window.WikiJackets.credit(coverKey(book,paid)));
    if(view.flip&&page)spread(ctx,book,page,root);
    else grid(ctx,book,contents,root,!!page);
  }
  window.WikiNightBooks={assignments,progress,open,openPrint,filePurchase};
  window.WikiNight.register('books',{title:'Night binders',description:'The estate shelf and the clerk’s private editions.',render});
})();
