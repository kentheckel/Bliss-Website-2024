(() => {
  'use strict';
  const catalog = new Map(window.ODD_CARDS.map(c => [c.id,c]));
  const topics = new Map((window.ODD_SETS||[]).map(set=>[set.id,set.title]));
  const call = (op,input) => window.WikiSocial.call(op,input);
  const changed = () => window.dispatchEvent(new CustomEvent('wiki:friends'));
  const title = c => catalog.get(c.subject)?.title || c.subject;
  const edition = c => window.OddBinder.editionLabel({card:catalog.get(c.subject)||{id:c.subject},kind:c.finish,grade:c.grade,serial:c.serial});
  const grade = c => (c.grade/1e6).toFixed(6);
  const named = p => window.WikiIdentity ? WikiIdentity.named(p) : !!p?.name;
  const publicName = p => window.WikiIdentity?.label(p) || p.name || 'Unnamed collector';
  // Nicknames belong to the viewer's save. Never change a social or trade payload.
  const nickname = p => p.relation==='friend' ? window.OddEngine?.state?.story?.club?.friendLabels?.[p.id] : '';
  const name = p => nickname(p) || publicName(p);
  const code = p => String(p.code || p.id.slice(0,8)).toUpperCase();
  const count = (n,word) => Number(n || 0).toLocaleString() + ' ' + word + (n === 1 ? '' : 's');
  const decks = () => new Map([...window.OddCatalogBrowser.collectingDecks(),...window.OACampaignCollection.rewardDecks].map(d => [d.rewardKey,d]));
  function node(tag,text,cls) {
    const n=document.createElement(tag);
    if(text!=null)n.textContent=text;
    if(cls)n.className=cls;
    return n;
  }
  const box = cls => node('div',null,'wf-'+cls);
  const note = text => node('p',text,'wf-note');
  const sub = text => node('span',text,'wf-sub');
  const section = text => node('h3',text,'wf-section');
  function button(text,onclick,cls='wf-btn') {
    const b=node('button',text,cls); b.type='button'; b.onclick=onclick;
    return b;
  }
  function searchInput(label) {
    const input=node('input',null,'wf-input');
    input.type='search';input.placeholder=label;input.setAttribute('aria-label',label);
    return input;
  }
  function link(label,href) {
    const a=node('a',label,'wf-btn');a.href=href;
    a.onclick=()=>{for(const d of document.querySelectorAll('dialog.wf-room[open],dialog.collector-market-room[open]'))d.close();};
    return a;
  }
  let news={friends:0,activity:0,trades:0};
  function badge(data=news) {
    news=data;
    const total=news.friends+news.activity+news.trades;
    for(const a of document.querySelectorAll('[data-page="friends"],[data-friends]')){
      a.toggleAttribute('data-has-news',total>0);
      if(total)a.setAttribute('aria-description',count(total,'new update'));
      else a.removeAttribute('aria-description');
      const hint=a.querySelector('small');
      if(hint)hint.textContent=total?count(total,'new update'):'Display cases & trades';
    }
    for(const b of document.querySelectorAll('[data-friend-tab]')) {
      const n=news[b.dataset.friendTab]||0;
      if(n){b.dataset.count=n>99?'99+':String(n);b.setAttribute('aria-description',count(n,'new update'));}
      else{delete b.dataset.count;b.removeAttribute('aria-description');}
    }
  }
  const symbols={
    friends:'M2 20a7 7 0 0 1 14 0M15 5a3.5 3.5 0 0 1 0 6.6M17 14a7 7 0 0 1 5 6M12.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
    add:'M2 20a7 7 0 0 1 14 0M12.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M19 7v7m-3.5-3.5h7',
    activity:'M2 12h5l3-9 4 18 3-9h5',
    trades:'M3 7h17l-4-4M21 17H4l4 4',
    me:'M4 21a8 8 0 0 1 16 0M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    pin:'m14 3 7 7-4 1-4 5-1 3-7-7 3-1 5-4 1-4ZM8.5 15.5 3 21',
    arrow:'m9 6 6 6-6 6',
    copy:'M9 9h12v12H9zM15 6V3H3v12h3',
    share:'M12 15V3m-5 5 5-5 5 5M5 12H3v9h18v-9h-2',
    refresh:'M20 10a8 8 0 1 0-1 7M20 4v6h-6'
  };
  function glyph(key) {
    const mark=node('span',null,'wf-glyph');
    mark.setAttribute('aria-hidden','true');
    mark.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" fill="none" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+symbols[key]+'"/></svg>';
    return mark;
  }
  function flourish(){
    const fan=box('fan');
    fan.setAttribute('aria-hidden','true');
    for(let i=0;i<3;i++)fan.append(node('span','✴'));
    return fan;
  }
  function dialog(title,main) {
    const d=main?node('section',null,'wf-room wf-page'):node('dialog',null,'wf-room'),head=node('header',null,'wf-head');
    const back=button('← Back',null,'wf-btn wf-plain'),heading=node(main?'h1':'h2',title);
    const close=button('×',()=>d.close(),'wf-btn wf-close');
    back.hidden=true;close.setAttribute('aria-label','Close');
    const status=node('p',null,'wf-status'),body=box('content');
    status.setAttribute('role','status');body.tabIndex=-1;
    d.setAttribute('aria-label',title);
    const tools=box('tools');
    head.append(back,heading,tools);d.append(head,status,body);
    if(main)main.replaceChildren(d);
    else {
      head.append(close);d.setAttribute('closedby','any');
      d.addEventListener('close',()=>d.remove(),{once:true});
      document.body.append(d);d.showModal();
    }
    const active=()=>d.isConnected && (main?d.dataset.route===location.hash:d.open);
    const scroll=!main?body:getComputedStyle(main).overflowY==='auto'?main:document.scrollingElement;
    // Ignore repeated taps, and never apply a late response to a different view.
    let generation=0,busy=false;
    function reset(label,onBack) {
      generation++;busy=false;body.replaceChildren();tools.replaceChildren();scroll.scrollTop=0;status.textContent='';
      heading.textContent=label;d.setAttribute('aria-label',label);
      back.onclick=onBack;back.hidden=!onBack;
      body.focus({preventScroll:true});
    }
    async function run(task,done,wait='Saving…') {
      if(busy || !active())return;
      const turn=generation;
      busy=true;status.textContent=wait;
      try {
        const data=await task();
        if(!active() || turn!==generation)return;
        busy=false;status.textContent='';done?.(data);
      } catch(error) {
        if(!active() || turn!==generation)return;
        busy=false;
        status.textContent=error.name==='AbortError'?'':error.message || 'Could not connect. Try again.';
      }
    }
    return {d,status,body,reset,run,active,tools,scroll};
  }
  function art(c,compact=true) {
    const frame=node('span',null,'wf-art');
    const face=window.OddBinder.cardFace(c.subject,c.finish,{interactive:false,compact,condition:c.grade,serial:c.serial});
    frame.append(face);
    return frame;
  }
  function card(c,fn) {
    const b=button('',fn,'wf-card');
    b.setAttribute('aria-label','Inspect '+title(c)+' · '+edition(c)+' · '+grade(c));
    b.append(art(c),node('span',title(c),'wf-name'),sub(edition(c)),sub(grade(c)));
    return b;
  }
  // Index only the prints this profile is allowed to show. Keep the original
  // server object intact for sharing, inspection, and trading.
  function indexPrints(profile) {
    const search=window.OddBinder.printSearch;
    const self=profile.relation==='self';
    const story=self?window.OddEngine?.state.story:null;
    const ranks=search.pullRanks(story),totals=new Map(),styles=new Map();
    const copies=profile.collection||[];
    for(const c of copies)totals.set(c.subject,(totals.get(c.subject)||0)+1);
    const entries=copies.map(copy=>{
      const {subject,finish:kind,grade,serial}=copy;
      const card=catalog.get(subject)||{id:subject,title:subject};
      const row={copy,card,kind,grade,serial,total:totals.get(subject),tier:search.tier(card),pullOrder:ranks.get(serial)||0};
      Object.assign(row,search.describePrint(row));
      if(topics.has(card.set))row.terms+=' '+search.fold(topics.get(card.set));
      if(row.family)styles.set(row.family,(styles.get(row.family)||0)+1);
      row.favorite=!!story?.printStars?.[serial];
      return row;
    });
    return {entries,styles};
  }
  function selectField(label,choices,container){
    const field=node('label'),select=node('select');
    select.setAttribute('aria-label',label);
    for(const [value,name] of choices)select.add(new Option(name,value));
    field.append(node('span',label),select);container.append(field);
    return select;
  }
  function identity(p,label,fn) {
    const item=fn?button('',fn,'wf-id'):box('id');
    const avatar=node('span',named(p)||nickname(p)?[...name(p)][0]?.toUpperCase():'?','wf-avatar');
    avatar.setAttribute('aria-hidden','true');
    if(/^data:image\/jpeg;base64,/.test(p.avatar)) {
      const img=node('img',null,'wf-avatar');img.src=p.avatar;img.alt='';item.append(img);
    } else item.append(avatar);
    const info=node('span'),labelName=node('strong',name(p),'wf-name');
    labelName.dir='auto';info.append(labelName);
    if(!named(p)&&!nickname(p))info.append(sub('Temporary name'));
    if(nickname(p)&&named(p)&&name(p)!==publicName(p))info.append(sub(publicName(p)));
    info.append(sub(label));
    item.append(info);return item;
  }
  // Use bounded batches even for a friend's entire collection.
  function grid(items,draw,empty,initial=24) {
    const list=box('grid');let offset=0;
    if(!items.length)list.append(note(empty));
    const more=button('Show more',()=>append(true));
    function append(focus) {
      more.remove();
      const start=offset;
      for(const item of items.slice(start,start+(focus?24:Math.max(initial,24)))){list.append(draw(item));offset++;}
      if(offset<items.length)list.append(more);
      if(focus)list.children[start]?.focus({preventScroll:true});
    }
    append(false);return list;
  }
  function inspect(profile,copy,onChange,copies=[copy],label='Print details') {
    const {d,body,run}=dialog(label);
    d.classList.add('wf-inspector');
    const view=box('detail'),info=box('info'),actions=box('actions');
    const fromPins=copies.length>0 && copies.every(c=>profile.pins.includes(c));
    info.setAttribute('aria-live','polite');
    function show(next) {
      copy=next;
      const c=catalog.get(copy.subject);
      info.replaceChildren(node('span',name(profile),'wf-tag'),node('h3',title(copy),'wf-title'),
        note(edition(copy)),note([c?.rarity,'Float '+grade(copy)].filter(Boolean).join(' · ')),
        node('span','#'+copy.serial,'wf-serial'),actions);
      if(c?.desc)info.append(note(c.desc));
      update(profile);
    }
    function update(p) {
      profile=p;
      const self=p.relation==='self',friend=p.relation==='friend';
      actions.replaceChildren();
      const marked=(p.forTrade||[]).some(x=>x.serial===copy.serial);
      if(self && p.pins.some(pin=>pin.serial===copy.serial)){
        if('featured' in p){
          if(p.featured===copy.serial)actions.append(node('span','Featured on profile','wf-tag wf-current'));
          else actions.append(button('Feature on profile',()=>save(selected=>call('feature',{serial:selected.serial})),'wf-btn wf-key'));
        }
        actions.append(button('Unpin from display case',()=>save(async selected=>{
          await window.WikiSocial.setPin(selected,false);
        })));
      }
      if(self)actions.append(button('Share, pin or trade',()=>window.WikiShare.open(copy,()=>save()),'wf-btn wf-key'));
      if(friend && window.WikiPrivateTrades && marked) {
        actions.append(button('Offer a trade',()=>window.WikiPrivateTrades.open(p,copy),'wf-btn wf-key'));
      }
      const shared=friend && p.collection?.some(c=>c.serial===copy.serial);
      if(shared && catalog.has(copy.subject) && window.WikiCompare?.findPrint){
        actions.append(button(WikiCompare.findLabel(copy),()=>WikiCompare.findPrint(copy,'Back to print')));
      }
      const reactions=p.reactions?.[copy.serial]||[];
      const canReact=friend && (marked || p.pins.some(x=>x.serial===copy.serial) || shared);
      if(canReact||reactions.length) {
        const line=box('actions');
        for(const emoji of ['🔥','❤️','😂','👀']) {
          const r=reactions.find(item=>item.emoji===emoji);
          if(!canReact && !r?.count)continue;
          const b=button(emoji+(r?.count?' '+r.count:''),()=>save(()=>call('react',{id:p.id,serial:copy.serial,emoji})));
          b.disabled=!canReact;b.setAttribute('aria-pressed',String(!!r?.mine));
          line.append(b);
        }
        actions.append(line);
      }
    }
    function save(task) {
      const selected=copy;
      run(async()=>{
        await task?.(selected);changed();
        return call('profile',{id:profile.id});
      },p=>{
        onChange?.(p);
        if(fromPins && (p.featured!==profile.featured || copies.some(c=>!p.pins.some(pin=>pin.serial===c.serial))))d.close();
        else update(p);
      });
    }
    const stage=window.WikiInspectCard.stage(copy,{copies,dialog:d,onSelect:show});
    view.append(stage,info);body.append(view);
    return d;
  }

  const latestPin=new Map();
  const letterRoute='#friends/envelope';
  function delivery(body){
    const packet=box('delivery'),letter=button('',unseal,'wf-envelope');
    const seal=node('span','R','wf-wax');seal.setAttribute('aria-hidden','true');
    letter.append(node('small','AFTER HOURS   /   BY HAND'),seal,node('strong','Break the seal'));
    function unseal(){
      if(!window.WikiNight.entered())window.WikiDiscovery?.hint?.('friend');
      const slip=box('slip');
      const visit=button(window.WikiNight.entered()?'Return to the counter':'Inspect the removed listing',
        ()=>window.WikiNight.open('home',undefined,'friend'),'wf-btn');
      slip.append(node('small','BOX 404   /   CLOSED TO THE PUBLIC'),
        node('p','“Ask the Booster Shop for 404. If they tell you there’s nothing left, ask what they removed. Turn it over.”'),
        node('em','— The night clerk'),visit);
      packet.replaceChildren(slip);
      visit.focus({preventScroll:true});
    }
    packet.append(letter);
    body.append(packet,link('Back to the pack room','#packs'));
  }
  // Only the fixed route is shared. A receipt, player ID or sign-in query must
  // never be forwarded and no Friends operation is needed to read the note.
  function postbox(body){
    if(!window.WikiNight?.entered())return;
    const post=node('details',null,'wf-postbox');
    const actions=box('actions'),message=note('');
    message.setAttribute('role','status');
    const url=location.origin+location.pathname+letterRoute;
    if(navigator.share){
      const share=button('Share envelope',async()=>{
        if(share.disabled||!window.WikiNight.entered())return;
        share.disabled=true;message.textContent='';
        try{
          await navigator.share({title:'WikiTCG',text:'Someone slipped you a sealed envelope. Look under the wax.',url});
        }catch(error){
          if(error.name!=='AbortError')message.textContent='Couldn’t open sharing. Copy the link instead.';
        }finally{share.disabled=false;}
      },'wf-btn wf-key');
      share.prepend(glyph('share'));actions.append(share);
    }
    const copy=button('Copy envelope link',async()=>{
      if(copy.disabled||!window.WikiNight.entered())return;
      copy.disabled=true;
      try{
        await navigator.clipboard.writeText(url);
        message.textContent='Link copied. Send it to a friend to pass on the clue.';
      }catch{
        const field=node('input',null,'wf-input');
        field.value=url;field.readOnly=true;field.setAttribute('aria-label','Envelope link');
        message.replaceChildren(node('span','Copy this link to share the envelope.'),field);
        field.focus();field.select();
      }finally{copy.disabled=false;}
    });
    copy.prepend(glyph('copy'));actions.append(copy);
    post.append(node('summary','Slip a friend a sealed envelope'),
      note('The night clerk left a clue. Choose who gets the link. It contains no profile or card details.'),actions,message);
    body.append(post);
  }
  let previous;
  function render(main){
    const current=main.querySelector('.wf-page');
    if(current?.dataset.route===location.hash && current.dataset.account===String(window.OddAccount.signedIn)
      && current.dataset.afterHours===String(!!window.WikiNight?.entered()))return;
    const key=location.hash.split('/')[1];
    const id=/^[a-f0-9]{32}$/.test(key)?key:null;
    const tab=location.hash===letterRoute?'envelope':['me','activity','add'].includes(key)?key:'friends';
    open(id,null,tab,main);
  }
  function add(){
    const room=document.querySelector('dialog.wf-directory[open]');
    if(room)room.dispatchEvent(new Event('find-friends'));
    else location.hash='friends/add';
  }
  const showNewTraits=new Set();
  function pickForExhibit({copies,excluded=[],onPick,filter,filterLabel,filterKey}) {
    const used=new Set(excluded);
    const collection=copies.filter(c=>catalog.has(c.subject)&&!used.has(c.serial));
    return open(null,null,'exhibit',null,{collection,onPick,filter,filterLabel,filterKey});
  }
  function open(id,serial,tab='friends',main=null,exhibit=null) {
    const {d,body,run,reset,status,active,tools:headTools,scroll}=dialog('Friends',main);
    d.classList.add('wf-directory');
    if(main){
      d.dataset.route=location.hash;
      d.dataset.account=String(window.OddAccount.signedIn);
      d.dataset.afterHours=String(!!window.WikiNight?.entered());
      scroll.scrollTop=0;
    }
    if(tab==='envelope'){
      reset('A sealed envelope',null);
      delivery(body);return d;
    }
    if(!exhibit&&!window.OddAccount?.signedIn) {
      const welcome=box('welcome');
      welcome.append(flourish(),section(id?'You’ve been invited':'Collect together'),
        note('Sign in to add friends, see their pinned cards and trade with each other.'));
      if(id)welcome.append(note('Friend code · '+id.slice(0,8).toUpperCase()));
      const tools=box('actions'),sign=link('Sign in','./player/');
      sign.classList.add('wf-key');
      tools.append(sign,link('Create an account','./player/?mode=register'));
      welcome.append(tools);body.append(welcome);postbox(body);return d;
    }
    let me;
    function editIdentity(person,done){
      window.WikiIdentity.edit(person,values=>{
        Object.assign(person,values);me=person;
        changed();
        if(active())done();
      });
    }
    function promptForName(person) {
      const item=box('setup');
      item.append(node('strong','Who will your friends see?'),note('Choose a public name and picture so people recognize your requests.'),
        button('Choose a name',()=>editIdentity(person,()=>landing(tab)),'wf-btn wf-key'));
      body.append(item);
    }
    function beforeConnecting(person,proceed){
      const check=current=>{
        me=current;
        if(named(current))proceed();
        else editIdentity(current,()=>{
          // Keep the other collector visible. Saving a name never accepts
          // an invitation or sends one in the background.
          if(id)visit(id);else landing(tab);
          status.textContent='Name saved. Review the friend code before continuing.';
        });
      };
      if(person)check(person);
      else run(()=>call('home'),data=>check(data.me),'Checking your name…');
    }
    function labelFriend(p,fromList=false) {
      const modal=dialog('Private nickname'),input=node('input',null,'wf-input'),buttons=box('actions');
      input.maxLength=40;input.value=nickname(p)||'';input.autocomplete='off';
      input.setAttribute('aria-label','Private nickname');
      function save(value){
        const next=value.trim().replace(/\s+/g,' ');
        if(!window.OddEngine.campaignTransaction(s=>{
          const labels=(s.story.club??={}).friendLabels??={};
          if(next)labels[p.id]=next;
          else delete labels[p.id];
          return true;
        })){modal.status.textContent='Could not save. Check your account and try again.';return;}
        modal.d.close();
        if(active()){if(fromList)landing(tab);else profile(p,true);}
      }
      buttons.append(button('Save nickname',()=>save(input.value),'wf-btn wf-key'));
      if(nickname(p))buttons.append(button('Clear nickname',()=>save('')));
      modal.body.append(identity({...p,relation:'none'},'#'+code(p)),
        note('Only you see this nickname. Their public name and friend code stay the same.'),input,buttons);
      input.focus();
    }
    const inviteLink=p=>location.origin+location.pathname+'#friends/'+p.id;
    function copyText(value,label) {
      function select(){
        const field=node('input',null,'wf-input');field.value=value;field.readOnly=true;field.setAttribute('aria-label',label);
        status.replaceChildren(field);field.focus();field.select();
      }
      if(!navigator.clipboard?.writeText)return select();
      run(async()=>{try{await navigator.clipboard.writeText(value);return true;}catch{return false;}},
        copied=>{if(copied)status.textContent=label+' copied.';else select();},'');
    }
    function invite(p) {
      const url=inviteLink(p);
      if(navigator.share)run(()=>navigator.share({title:'WikiTCG',text:publicName(p)+' on WikiTCG · #'+code(p),url}),null,'');
      else copyText(url,'Invite link');
    }
    function inviteButton(p){
      const b=button('Invite a friend',()=>beforeConnecting(p,()=>invite(p)),'wf-btn wf-key');
      b.prepend(glyph('share'));return b;
    }
    function codeButton(p){
      const b=button(code(p),()=>copyText(code(p),'Friend code'),'wf-btn wf-code');
      b.setAttribute('aria-label','Copy your friend code '+code(p));b.append(glyph('copy'));return b;
    }
    function mutate(op,p,done) {
      const send=()=>run(async()=>{await call(op,{id:p.id});changed();},done);
      if(op==='request'||op==='accept')beforeConnecting(me,send);
      else send();
    }
    function connections(p,done) {
      const actions=box('actions');
      if(p.relation==='incoming')actions.append(
        button('Accept',()=>mutate('accept',p,done),'wf-btn wf-key'),
        button('Decline',()=>mutate('remove',p,done)));
      else if(p.relation==='outgoing')actions.append(button('Cancel request',()=>mutate('remove',p,done)));
      else if(p.relation!=='self' && p.relation!=='friend')actions.append(button('Add friend',()=>mutate('request',p,done),'wf-btn wf-key'));
      return actions;
    }
    const route=key=>'#friends'+(key==='friends'?'':'/'+key);
    function go(key) {
      if(main && location.hash!==route(key))location.hash=route(key);
      else landing(key);
    }
    const home=()=>go('friends');
    d.addEventListener('find-friends',()=>go('add'));
    let lastSearch='';
    function collector(p) {
      if(main){
        previous={from:location.hash,to:route(p.id),top:scroll.scrollTop,query:lastSearch};
        location.hash=route(p.id);
      }else visit(p.id);
    }
    function preview(person,print,sharedPull=false){
      run(()=>call('profile',{id:person.id}),p=>{
        const copy=p.pins.find(c=>c.serial===print.serial) || p.forTrade?.find(c=>c.serial===print.serial)
          || p.collection?.find(c=>c.serial===print.serial) || (p.activity && sharedPull && print);
        if(copy){
          const pins=caseOrder(p);
          if(pins.includes(copy))inspect(p,copy,null,pins,'Display case');
          else inspect(p,copy);
        }
        else status.textContent='This print is no longer on display.';
      },'Opening print…');
    }
    function describe(p,container) {
      container.dataset.theme=p.theme||'Pine';
      if(p.about){
        const bio=node('p',p.about,'wf-intro');bio.dir='auto';
        container.append(bio);
      }
      if(p.connectedAt && p.relation==='friend'){
        const time=new Date(p.connectedAt);
        if(Number.isFinite(+time))container.append(node('p',(p.requestedByMe?'You added them':'They added you')+' · Friends since '+
          time.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}),'wf-since'));
      }
    }
    function askName(p,container){
      if(!('nameRequested' in p))return;
      if(p.nameRequested){container.append(note('Name requested · Waiting for your friend.'));return;}
      const ask=button('Ask for a name',()=>run(()=>call('askName',{id:p.id}),()=>{
        p.nameRequested=true;
        ask.replaceWith(note('Name requested. They’ll see it in Friends → Activity.'));
      },'Asking…'),'wf-btn');
      container.append(ask);
    }
    function row(p) {
      const item=box('row wf-request');
      const when=new Date(p.connectedAt||'');
      const date=p.relation==='incoming'&&Number.isFinite(+when)?' · '+when.toLocaleDateString(undefined,{month:'short',day:'numeric'}):'';
      const person=identity(p,'#'+code(p)+' · '+count(p.total,'card')+date,()=>collector(p));
      person.append(glyph('arrow'));item.append(person);describe(p,item);
      if(!named(p))item.append(note('No display name yet. Check the friend code with them first.'));
      const pin=caseOrder(p)[0];
      if(pin&&catalog.has(pin.subject)) {
        const sample=button('',()=>preview(p,pin),'wf-sample'),info=node('span');
        info.append(sub('Pinned card'),node('strong',title(pin)),sub(edition(pin)));
        sample.append(art(pin),info);item.append(sample);
      }
      if(p.relation==='friend' || p.relation==='self')item.append(button('Visit',()=>collector(p),'wf-btn wf-plain'));
      else item.append(connections(p,home));
      return item;
    }
    function caseOrder(p) {
      const newest=p.featured||latestPin.get(p.id);
      return [...(p.pins||[])].sort((a,b)=>Number(b.serial===newest)-Number(a.serial===newest));
    }
    function person(p) {
      const item=box('person'),pin=caseOrder(p)[0];
      const target=identity(p,'#'+code(p)+' · '+count(p.total,'card'),()=>collector(p));
      target.append(glyph('arrow'));item.append(target);describe(p,item);
      if(pin){
        const b=button('',()=>preview(p,pin),'wf-pin wf-feature');
        b.setAttribute('aria-label','View '+name(p)+'’s pin · '+title(pin));
        const label=node('span','Pinned','wf-tag'),caption=node('span',null,'wf-caption');
        label.prepend(glyph('pin'));
        caption.append(label,node('strong',title(pin),'wf-name'),sub(edition(pin)));
        b.append(caption,art(pin));item.append(b);
      }else{
        const visit=button('View profile',()=>collector(p),'wf-btn wf-plain');
        visit.append(glyph('arrow'));item.append(visit);
      }
      if(!named(p)){
        const controls=box('actions wf-recognize');
        askName(p,controls);
        controls.append(button(nickname(p)?'Edit nickname':'Add nickname',()=>labelFriend(p,true),'wf-btn wf-plain'));
        item.append(controls);
      }
      return item;
    }
    function find(me,empty=false) {
      const well=box('well wf-find'),line=node('form',null,'wf-line'),result=box('results'),q=searchInput('Name or friend code');
      if(empty)well.append(flourish(),section('Find your first friend'),note('Add a friend to see their pinned cards here.'));
      else well.append(section('Find a collector'));
      const submit=button('Find',null,'wf-btn wf-key');submit.type='submit';
      q.autocomplete='off';q.spellcheck=false;
      line.append(q,submit);
      function search() {
        const value=q.value.trim().replace(/^#(?=[a-f0-9]{8}$)/i,'');
        if(!value){q.focus();return;}
        const match=value.match(/(?:^|#friends\/)([a-f0-9]{32})$/i);
        if(match){collector({id:match[1].toLowerCase()});return;}
        if(value.length<2){result.replaceChildren(note('Enter at least two characters.'));q.focus();return;}
        lastSearch=value;
        run(()=>call('search',{q:value}),({people})=>{
          result.replaceChildren(...people.map(row));
          if(!people.length)result.append(note('No matches. Try their eight-character friend code.'));
        },'Searching…');
      }
      line.onsubmit=e=>{e.preventDefault();search();};
      well.append(line,result);
      const info=box('invite'),codeLine=box('line');
      codeLine.append(node('span','Your friend code','wf-sub'),codeButton(me));
      info.append(codeLine,inviteButton(me));
      well.append(info);body.append(well);
      const saved=main && previous?.from===location.hash?previous.query:lastSearch;
      if(saved){q.value=saved;search();}
      if(empty){
        const add=headTools.querySelector('.wf-add');
        if(add)add.onclick=()=>q.focus();
      }
    }
    function directory(data) {
      const {me,incoming,outgoing,friends}=data;
      if(incoming.length)body.append(section('Friend requests'),...incoming.map(row));
      if(friends.length){
        const title=box('line wf-group'),refresh=button('',home,'wf-btn wf-plain');
        refresh.setAttribute('aria-label','Refresh');refresh.append(glyph('refresh'));
        title.append(section('My friends · '+friends.length),refresh);
        const list=box('people');
        list.append(...friends.map(person));body.append(title,list);
      }else{
        find(me,true);
        body.append(button('Refresh',home,'wf-btn wf-plain'));
      }
      if(outgoing.length)body.append(section('Requests sent'),...outgoing.map(row));
      if(friends.length){
        const share=box('invite wf-strip');
        const line=box('line');line.append(sub('Your friend code'),codeButton(me));
        share.append(line,inviteButton(me));body.append(share);
      }
      postbox(body);
    }
    function activity(data) {
      const books=decks();
      if(data.incoming.length)body.append(section('Friend requests'),...data.incoming.map(row));
      body.append(section('Recent activity'));
      if(!data.events.length)body.append(note('New pins, reactions and milestones shared by friends will appear here.'));
      for(const event of data.events) {
        const {kind,copy,key,emoji,at}=event;
        const person=data.friends.find(f=>f.id===event.person.id)||event.person;
        const subject=copy ? title(copy) : 'a card';
        const label={
          pin:'Pinned '+subject,
          pull:'Pulled '+subject+(copy?' · '+grade(copy):''),
          race:'Finished the daily Wiki Race in '+count(Number(key),'click'),
          binder:'Completed '+(books.get(key)?.title || 'a binder'),
          reaction:emoji+' reacted to your '+subject,
          friend:'You’re now friends',
          askName:'Asked you to choose a display name'
        }[kind];
        const item=box('row'),time=new Date(at);
        const owner=kind==='reaction'?data.me:person;
        const view=()=>copy?preview(owner,copy,kind==='pull'):kind==='binder'?visit(owner.id,null,key):collector(owner);
        const text=identity(person,'#'+code(person)+' · '+label,()=>collector(person));
        if(Number.isFinite(time.getTime()))text.lastChild.append(sub(time.toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})));
        item.append(text);
        if(kind==='askName'&&!named(data.me))item.append(button('Choose my name',()=>editIdentity(data.me,()=>landing(tab)),'wf-btn wf-key'));
        if(kind==='binder')item.append(button('See binder',view,'wf-btn wf-plain'));
        if(copy) {
          const b=button('',view,'wf-pin');b.setAttribute('aria-label','View '+subject);b.append(art(copy));item.append(b);
        }
        body.append(item);
      }
      const through=Math.max(0,...data.events.map(e=>Number(e.id)));
      if(through)call('seen',{through}).then(changed).catch(()=>{
        if(active() && tab==='activity')status.textContent='Could not mark activity as read.';
      });
    }
    function addButton(){
      const invite=button('Add friend',()=>go('add'),'wf-btn wf-key wf-add');
      invite.prepend(glyph('add'));headTools.append(invite);
    }
    function nav() {
      const tabs=node('nav',null,'wf-nav');tabs.setAttribute('aria-label','Friends');
      for(const [key,label] of [['friends','People'],['activity','Activity'],['trades','Trades'],['me','My profile']]) {
        if(key==='trades' && !window.WikiPrivateTrades)continue;
        const b=button(label,()=>key==='trades'?window.WikiPrivateTrades.open():go(key));
        b.dataset.friendTab=key;b.setAttribute('aria-label',label);b.prepend(glyph(key));
        if(tab===key)b.setAttribute('aria-current','page');
        tabs.append(b);
      }
      body.append(tabs);badge();
    }
    function landing(next) {
      tab=next;
      const adding=tab==='add';
      reset(adding?'Add friend':'Friends',adding?home:null);
      if(!adding){nav();addButton();}
      const retry=button('Retry',()=>landing(tab));retry.hidden=true;body.append(retry);
      run(()=>call('home'),data=>{
        retry.remove();
        me=data.me;
        if(tab!=='me'&&!named(me))promptForName(me);
        // Older servers have no featured serial. Preserve their activity fallback.
        latestPin.clear();
        for(const e of data.events)if(e.kind==='pin' && !latestPin.has(e.person.id))latestPin.set(e.person.id,e.copy.serial);
        if(tab==='friends')directory(data);
        else if(tab==='activity')activity(data);
        else if(adding){find(data.me);postbox(body);}
        else visit(data.me.id);
        if(main && previous?.from===location.hash){
          scroll.scrollTop=previous.top;previous=null;
        }
      },'Loading friends…').finally(()=>{retry.hidden=false;});
    }
    function back(){
      if(main && previous?.to===location.hash)location.hash=previous.from;
      else go(tab==='me'?'friends':tab);
    }
    function visit(personId,printId,bookKey) {
      if(tab==='me'){reset('Friends');nav();addButton();}
      else reset('Collector',back);
      const retry=button('Retry',()=>visit(personId,printId,bookKey));
      retry.hidden=true;
      body.append(retry);
      run(()=>call('profile',{id:personId}),p=>{
        profile(p);
        if(printId) {
          const copy=p.pins.find(c=>c.serial===printId) || p.forTrade?.find(c=>c.serial===printId) || p.collection?.find(c=>c.serial===printId);
          if(copy){
            const pins=caseOrder(p);
            if(pins.includes(copy))inspect(p,copy,q=>profile(q,true),pins,'Display case');
            else inspect(p,copy,q=>profile(q,true));
          }
          else status.textContent='This print is no longer on display.';
        }
        if(bookKey) {
          const book=p.books?.find(b=>b.key===bookKey);
          if(book)window.WikiSocial.book(p,book);
        }
      },'Opening display case…').finally(()=>{retry.hidden=false;});
    }
    function browse(p,picker=false,backToPreview=null) {
      const top=scroll.scrollTop,offsets=[...body.querySelectorAll('.wi-shelf,.wf-case')].map(n=>n.scrollLeft);
      let pending=false;
      reset(exhibit?'Add to exhibit':picker?'Pin a card':'Collection',()=>{
        if(tab==='pin'||exhibit){d.close();return;}
        if(pending){visit(p.id);return;}
        if(backToPreview)backToPreview();else profile(p);
        scroll.scrollTop=top;
        body.querySelectorAll('.wi-shelf,.wf-case').forEach((n,i)=>{n.scrollLeft=offsets[i]||0;});
      });
      const search=window.OddBinder.printSearch,self=p.relation==='self';
      const panel=box('picker'),controls=box('controls'),shortcuts=box('shortcuts'),fields=box('fields');
      const query=searchInput('Card, edition or print ID');
      query.autocomplete='off';query.spellcheck=false;
      const summary=box('summary'),results=box('results'),total=note(''),hide=node('input');
      total.setAttribute('role','status');
      let {entries,styles}=indexPrints(p),sorted,sortedBy,prices;
      const editions=[...search.editions,['special','Special editions'],['animated','Animated']];
      if(self)editions.push(['favorites','Favorites']);
      if(picker)editions.push(['pinned','Pinned']);
      const finish=selectField('Edition',editions,fields);
      const named=node('optgroup');named.label='In this collection';
      function addStyles(){
        named.replaceChildren();
        for(const [label,n] of [...styles].sort(([a],[b])=>a.localeCompare(b)))
          named.append(new Option(label+' ('+n.toLocaleString()+')','style:'+label));
        if(named.children.length)finish.append(named);
        else named.remove();
      }
      addStyles();
      const sort=selectField('Sort by',search.sorts.filter(([key])=>self||key!=='recent'),fields);
      const preference=search.sortKey+'-profile';
      let order;
      try{order=localStorage.getItem(preference)||localStorage.getItem(search.sortKey);}catch{}
      sort.value=order||'priceDown';
      if(sort.selectedIndex<0)sort.value='priceDown';
      function eligible(c,key){
        if(key==='special')return c.special;
        if(key==='animated')return c.animated;
        if(key==='favorites')return c.favorite;
        if(key.startsWith('style:'))return c.family===key.slice(6);
        return search.matchesEdition(c,key);
      }
      function quick(key,label){
        const b=button('',()=>{
          finish.value=finish.value===key?'':key;
          paint();
        },'wf-quick');
        b.setAttribute('aria-label',label);b.dataset.filter=key;
        b.append(node('strong'),node('span',label));shortcuts.append(b);
      }
      quick('Full Art','Full Art');quick('special','Special editions');quick('animated','Animated');
      function counts(){
        for(const b of shortcuts.children){
          const n=entries.reduce((n,c)=>n+Number(eligible(c,b.dataset.filter)),0);
          b.firstChild.textContent=n.toLocaleString();
          b.setAttribute('aria-description',count(n,'print'));
        }
      }
      counts();
      const clear=button('Clear filters',()=>{
        query.value='';finish.value='';hide.checked=false;
        if(exhibit?.filterKey)showNewTraits.delete(exhibit.filterKey);
        paint();
      },'wf-btn wf-plain');
      summary.append(total);
      if(p.relation==='friend' && Array.isArray(p.collection) && window.WikiCompare){
        summary.append(button('Compare collections',()=>WikiCompare.open(p),'wf-btn wf-plain'));
      }
      if(picker){
        const line=node('label');hide.type='checkbox';
        line.append(hide,'Hide pinned');summary.append(line);
      }else if(exhibit?.filter){
        const line=node('label');hide.type='checkbox';
        hide.checked=showNewTraits.has(exhibit.filterKey);
        line.append(hide,exhibit.filterLabel);summary.append(line);
      }
      summary.append(clear);
      controls.append(shortcuts,query,fields);
      const full=box('line'),manage=button('Show pinned',()=>{
        query.value='';finish.value='pinned';hide.checked=false;paint();
      },'wf-btn wf-plain');
      full.append(note('Case full. Unpin a print to make room.'),manage);
      panel.append(controls,summary,full,results);body.append(panel);
      function updateProfile(next){
        if(!panel.isConnected)return;
        const key=finish.value;
        p=next;pending=false;sorted=null;
        ({entries,styles}=indexPrints(p));
        addStyles();finish.value=key;
        if(finish.selectedIndex<0)finish.value='';
        counts();paint(true);
      }
      async function refreshProfile(){
        changed();
        pending=true;
        if(tab==='pin'){
          // Deliver the new case to the settings form even if the picker
          // closes while the profile request is still in flight.
          try{
            const next=await call('profile',{id:p.id});
            d.dispatchEvent(new CustomEvent('case-update',{detail:next.pins}));
            updateProfile(next);
          }catch(error){status.textContent=error.message||'Could not refresh your display case.';}
        }else if(panel.isConnected)run(()=>call('profile',{id:p.id}),updateProfile,'');
      }
      function draw(row,copies,pinned){
        const c=row.copy;
        const item=card(c,()=>{
          if(exhibit){
            if(!d.open)return;
            d.close();exhibit.onPick(c);
          }else if(picker)window.WikiShare.open(c,refreshProfile,{pin:true});
          else inspect(p,c,next=>{if(self)updateProfile(next);else p=next;},copies,'Collection');
        });
        item.dataset.serial=c.serial;
        if(picker||exhibit)item.setAttribute('aria-label','Choose '+title(c)+' · '+edition(c)+' · '+grade(c));
        if(pinned.has(c.serial)){
          item.append(node('span','Pinned','wf-pinned'));
          item.setAttribute('aria-label',item.getAttribute('aria-label')+' · Pinned');
        }
        let detail;
        if(sort.value==='market')detail=row.market?'Est. '+window.OddExchange.cash(row.market):'No estimate';
        if(sort.value.startsWith('price')&&row.price!=null)detail=row.price?'Buyback '+window.OddExchange.cash(row.price):'No buyback';
        if(sort.value==='copies')detail=row.total.toLocaleString()+(row.total===1?' copy':' copies');
        if(sort.value.startsWith('rare'))detail=row.card.rarity;
        if(detail)item.append(node('span',detail,'wf-value'));
        return item;
      }
      function paint(preserve=false){
        const key=finish.value,order=sort.value,terms=search.fold(query.value.trim()).split(/\s+/).filter(Boolean);
        const pinned=new Set(p.pins.map(c=>c.serial));
        full.hidden=!picker||!(pinned.size>=window.OddEngine?.gear?.caseSize?.(p.completed||0));
        manage.hidden=hide.disabled=key==='pinned';
        if(hide.disabled)hide.checked=false;
        // Search and edition changes narrow the sorted list without pricing
        // thousands of copies again on every keystroke.
        const data=window.WikiMarket?.cachedBook?.();
        if(!sorted||order!==sortedBy||data!==prices){
          sortedBy=order;prices=data;
          if(order==='market')for(const row of entries)row.market=search.estimate(row,data);
          if(order.startsWith('price'))for(const row of entries)row.price=window.WikiMarket?.unit?.(row.card,row.kind);
          sorted=entries.slice().sort(search.compare(order));
        }
        const matches=sorted.filter(row=>(key==='pinned'?pinned.has(row.serial):eligible(row,key))&&
          (!hide.checked||(exhibit?exhibit.filter(row.copy):!pinned.has(row.serial)))&&
          terms.every(t=>t.startsWith('#')?row.serial.toLowerCase().includes(t.slice(1)):row.terms.includes(t)));
        const copies=matches.map(c=>c.copy);
        for(const b of shortcuts.children)b.setAttribute('aria-pressed',String(key===b.dataset.filter));
        clear.hidden=!(terms.length||key||hide.checked);
        total.textContent=count(matches.length,'print');
        const y=scroll.scrollTop,limit=preserve?results.querySelectorAll('.wf-card').length:0;
        results.replaceChildren(grid(matches,c=>draw(c,copies,pinned),
          entries.length?'No prints match. Try another edition or clear your filters.':exhibit?'No more prints to add.':'No prints in this collection yet.',limit));
        if(preserve)scroll.scrollTop=y;
      }
      function orderPrints(){
        paint();
        const market=window.WikiMarket;
        if((sort.value==='market'||sort.value.startsWith('price'))&&market?.book&&!market.cachedBook?.()){
          const key=sort.value;
          market.book(true).then(()=>{
            if(panel.isConnected&&key===sort.value)paint(true);
          }).catch(()=>{}); // Catalog estimates remain usable offline.
        }
      }
      sort.onchange=()=>{
        try{localStorage.setItem(preference,sort.value);}catch{}
        orderPrints();
      };
      hide.onchange=()=>{
        if(exhibit?.filterKey){
          if(hide.checked)showNewTraits.add(exhibit.filterKey);else showNewTraits.delete(exhibit.filterKey);
        }
        paint();
      };
      finish.onchange=query.oninput=()=>paint();
      orderPrints();
    }
    function settings(p) {
      reset('Edit & privacy',()=>visit(p.id));
      const identityPanel=box('well'),buttons=box('actions');
      identityPanel.append(identity(p,'Friend code · #'+code(p)));
      buttons.append(button(named(p)?'Edit profile':'Choose a name',()=>editIdentity(p,()=>settings(p))),codeButton(p));
      identityPanel.append(buttons);
      body.append(identityPanel,section('Who can see my cards?'),
        note('Anyone can see your name, picture, collection totals, pins, published exhibits and public museum, including market guests. Only friends see your trade marks.'));
      function option(label,detail,value) {
        const line=node('label',null,'wf-row wf-toggle'),check=node('input'),text=node('span');
        check.type='checkbox';check.checked=!!value;
        text.append(node('strong',label,'wf-name'),sub(detail));line.append(text,check);body.append(line);return check;
      }
      const sharing=option('Share my collection','Friends can browse my prints, flip through completed binders and see my wishlist.',p.sharing);
      const activity=option('Share milestones','Show my friends special pulls, completed binders and Wiki Race results.',p.activity);
      const actions=box('actions');
      actions.append(button('Save sharing settings',()=>run(()=>call('privacy',{sharing:sharing.checked,activity:activity.checked}),
        ()=>{changed();visit(p.id);}), 'wf-btn wf-key'));
      body.append(actions);
    }
    function published(p){
      return (p.exhibits||[]).map(book=>({
        name:book.name,cover:['Pine','Claret','Ochre'].includes(book.cover)?book.cover:'Pine',
        pieces:(book.items||[]).map(c=>({...c,subject:c.subject||c.id})).filter(c=>catalog.has(c.subject))
      })).filter(book=>book.pieces.length);
    }
    function draftFromPins(p){
      const modal=dialog('Exhibit from pins'),field=node('input',null,'wf-input');
      const pins=caseOrder(p);
      field.maxLength=42;field.placeholder='Exhibit name';field.setAttribute('aria-label','Exhibit name');
      const form=node('form',null,'wf-draft-form');
      const submit=button('Create private draft',null,'wf-btn wf-key');
      submit.type='submit';
      form.append(field,submit);
      modal.body.append(note('Start with '+count(pins.length,'pinned print')+'. You can reorder or remove them without changing your display case.'),form);
      form.onsubmit=e=>{
        e.preventDefault();
        const title=field.value.trim();
        if(!title){modal.status.textContent='Give your exhibit a name.';field.focus();return;}
        let index;
        const ok=OddEngine.campaignTransaction(state=>{
          const all=((state.story.club??={}).books??=[]);
          if(all.length>=20 || !pins.every(c=>state.collection[c.subject]?.serials?.[c.finish]?.includes(c.serial)))return false;
          index=all.length;
          all.push({name:title,cover:['Pine','Ochre','Claret'].includes(p.theme)?p.theme:'Pine',public:false,
            items:pins.map(({subject:id,finish,serial})=>({id,finish,serial}))});
          return true;
        },true);
        if(!ok){
          modal.status.textContent='Could not create this exhibit. Check your pins and free exhibit spaces.';
          return;
        }
        modal.d.close();
        for(const room of document.querySelectorAll('dialog.wf-room[open],dialog.collector-market-room[open]'))room.close();
        location.hash='story/gallery/'+index;
      };
      field.focus();
    }
    function exhibits(p,reopen) {
      const own=p.relation==='self',books=published(p);
      // Draft titles, counts and edit destinations are owner-only.
      const local=own?(window.OddEngine?.state?.story?.club?.books||[]):[];
      const canCreate=own&&local.length<20;
      const matches=(b,book)=>b.public && b.name===book.name && b.items.length===book.pieces.length &&
        b.items.every((c,i)=>c.serial===book.pieces[i].serial);
      if(!books.length&&!own)return;
      const heading=box('line wf-group wf-display');
      heading.append(section('Exhibits'));
      if(canCreate)heading.append(link('New exhibit','#story/gallery/new'));
      body.append(heading);
      if(books.length){
        const covers=box('albums');
        for(const book of books){
          const open=button('',()=>{
            const y=scroll.scrollTop;
            reset('Exhibit',()=>{reopen();scroll.scrollTop=y;});
            const title=box('album-title');
            title.append(node('span',name(p)+' · '+count(book.pieces.length,'print'),'wf-tag'),
              node('h2',book.name,'wf-title'),note('Public exhibit · Tap a card to inspect it in 3D.'));
            if(own){
              const index=local.findIndex(b=>matches(b,book));
              title.append(link('Manage exhibit','#story/gallery'+(index<0?'':'/'+index)));
            }
            body.append(title,grid(book.pieces,c=>card(c,()=>inspect(p,c,next=>Object.assign(p,next),book.pieces,book.name))));
          },'wf-album');
          open.dataset.cover=book.cover;
          const fan=box('album-art'),caption=node('span');
          for(const c of book.pieces.slice(0,3))fan.append(art(c));
          caption.append(node('span','Public · '+count(book.pieces.length,'print'),'wf-tag'),node('strong',book.name,'wf-name'));
          open.append(fan,caption,glyph('arrow'));covers.append(open);
        }
        body.append(covers);
      }
      if(own){
        const detail=box('explain'),actions=box('actions');
        if(!books.length)detail.append(note('Group up to 12 prints around a theme. Only you see your draft until you publish it.'));
        if(!canCreate)detail.append(note('All 20 exhibit spaces are in use.'));
        if(canCreate&&p.pins.length)actions.append(button('Create from pins',()=>draftFromPins(p),'wf-btn wf-key'));
        if(local.length||books.length)actions.append(link('Manage exhibits','#story/gallery'));
        if(actions.childElementCount)detail.append(actions);
        const drafts=box('drafts');
        local.forEach((book,i)=>{
          if(books.some(b=>matches(book,b)))return;
          const tile=link('','#story/gallery/'+i);
          tile.append(node('small',book.public?'Check publication':'Private draft','wf-tag'),
            node('strong',book.name,'wf-name'),sub(book.items.length+' / 12 prints'),glyph('arrow'));
          drafts.append(tile);
        });
        if(drafts.childElementCount)detail.append(drafts);
        if(detail.childElementCount)body.append(detail);
      }
    }
    function profile(source,restore=false,view='') {
      const preview=!!view,asFriend=view==='friend',visible=asFriend&&source.sharing;
      // Build previews from the same audience rules as collector_view. Private
      // drafts never come from the public profile. Previews have no write actions.
      const p=preview?{...source,relation:'preview',reactions:{},forTrade:asFriend?source.forTrade:[],
        collection:visible?source.collection:null,books:visible?source.books:[],wishlist:visible?source.wishlist:[],
        updatedAt:visible?source.updatedAt:null}:source;
      const self=p.relation==='self',friend=p.relation==='friend',y=scroll.scrollTop;
      const positions=restore?[...body.querySelectorAll('.wi-shelf,.wf-case')].map(n=>n.scrollLeft):[];
      const reopen=()=>profile(source,true,view);
      if(preview){
        reset('Profile preview',()=>profile(source));
        const choices=box('views');
        for(const [key,label] of [['friend','As a friend'],['public','As a visitor']]){
          const b=button(label,()=>profile(source,false,key));
          b.setAttribute('aria-pressed',String(view===key));choices.append(b);
        }
        body.append(choices);
      }else if(tab==='me'&&self){reset('Friends');nav();addButton();}
      else reset(self?'My profile':'Collector',back);
      const intro=box('well wf-profile'),tools=box('actions');
      const who=identity(p,'#'+code(p));
      if(self){
        me=p;
        who.append(button(named(p)?'Edit profile':'Choose a name',()=>editIdentity(p,()=>visit(p.id)),'wf-btn wf-key'));
      }
      intro.append(who);describe(p,intro);
      if(!named(p))intro.append(note(self?'Choose a display name so friends recognize your requests.':'No public name yet. Confirm the friend code before connecting.'));
      const stats=box('stats');
      for(const [amount,label] of [[p.total,'Cards'],[p.completed,'Binders'],[p.packs,'Packs opened']]){
        const stat=node('span');stat.append(node('strong',Number(amount||0).toLocaleString()),sub(label));stats.append(stat);
      }
      intro.append(stats);
      if(self){
        const privacy=button('Privacy',()=>settings(p));
        privacy.setAttribute('aria-label','Edit & privacy');
        tools.append(privacy,button('Preview',()=>profile(p,false,'friend')),inviteButton(p));
      }else if(friend){
        if(!named(p))askName(p,tools);
        if(window.WikiCompare && Array.isArray(p.collection))tools.append(button('Compare collections',()=>window.WikiCompare.open(p)));
        if(window.WikiPrivateTrades)tools.append(button('Private trade',()=>window.WikiPrivateTrades.open(p)));
        who.append(button(nickname(p)?'Edit nickname':'Add nickname',()=>labelFriend(p),'wf-btn wf-plain'));
      }else if(!preview)intro.append(connections(p,()=>visit(p.id)));
      if(tools.childElementCount)intro.append(tools);
      body.append(intro);
      const access=box('access');
      if(Array.isArray(p.collection)){
        const go=button('Browse collection',()=>browse(p,false,preview?reopen:null),'wf-btn wf-key');
        go.append(glyph('arrow'));access.append(go);
        if(self){
          const sharing=button(p.sharing?'Shared with friends':'Private · Share with friends',()=>settings(p),'wf-btn wf-plain');
          access.append(sharing);
        }
      }else if(friend||asFriend)access.append(note('This collector keeps their full collection private.'));
      else if(!self&&!preview)access.append(note('You can see public pins and exhibits. Collectors can also share their full collection with friends.'));
      if(access.children.length)body.append(access);
      if(p.updatedAt && Date.now()-Date.parse(p.updatedAt)>86400000)
        body.append(note('Collection last synced '+new Date(p.updatedAt).toLocaleDateString()+'.'));
      const heading=box('line wf-group wf-display'),caseTitle=section('Pinned cards');
      const capacity=window.OddEngine?.gear?.caseSize?.(p.completed||0);
      if(self&&capacity)caseTitle.append(node('small',p.pins.length+' / '+Math.max(p.pins.length,capacity)));
      heading.append(caseTitle);
      if(self && p.collection?.length){
        const pin=button('Pin a card',()=>browse(p,true),'wf-btn wf-plain');
        pin.prepend(glyph('pin'));heading.append(pin);
      }
      body.append(heading);
      if(p.pins.length) {
        const pins=caseOrder(p);
        const display=window.WikiInspectCard.showcase(pins,c=>inspect(p,c,q=>profile(q,true),pins,'Display case'));
        const first=display.querySelector('.wi-pin .wi-plate');
        if(first&&p.featured){first.textContent='Featured';first.classList.add('wf-featured');}
        body.append(display);
        if(self)body.append(note((p.featured?'Public · Your featured print appears beside your name. Tap any pin to feature it or take it down.':'Public display case · Tap a print to unpin it.')+
          (capacity<12&&p.pins.length>=capacity?' Complete three binders per three extra spaces, up to 12.':'')));
      }else if(self){
        const empty=box('empty-case'),copy=node('span');
        copy.append(node('strong','Your display case'),sub(p.collection?.length?'Pin a favorite here to show it on your public profile and in Friends.':'Open a pack to find your first card to pin.'));
        empty.append(flourish(),copy);body.append(empty);
      }else if(!published(p).length&&!p.collection?.length&&!p.forTrade?.length){
        body.append(note('No public cards on display yet.'));
      }else heading.remove();
      exhibits(p,reopen);
      function shelf(label,copies) {
        const shelf=box('case');
        for(const c of copies)shelf.append(card(c,()=>inspect(p,c,q=>profile(q,true),copies,label)));
        body.append(section(label),shelf);
      }
      if(p.forTrade?.length)shelf('For trade',p.forTrade);
      else if(self && window.WikiPrivateTrades)body.append(section('For trade'),
        note('Choose a loose print in My cards and mark it For trade. Only friends can see trade marks.'));
      if(p.books?.length) {
        const byKey=decks(),books=p.books.filter(b=>byKey.has(b.key));
        if(books.length)body.append(section('Completed binders'),grid(books,b=>{
          const deck=byKey.get(b.key),pick=button('',()=>window.WikiSocial.book(p,b),'wf-book');
          pick.append(window.WikiNotebooks.cover(deck),node('span',deck.title,'wf-name'));return pick;
        }));
      }
      if(p.wishlist?.length || self) {
        body.append(section('Wishlist'));
        if(p.wishlist?.length)body.append(grid(p.wishlist,subject=>{
          const b=button('',()=>window.WikiMarket.open(null,catalog.get(subject)),'wf-card');
          b.append(art({subject,finish:'Standard'}),node('span',title({subject}),'wf-name'),sub('Find in market'));return b;
        }));
        if(self)body.append(link('Edit wishlist','#story/watch'));
      }
      if(p.museum||self)body.append(section('Museum'),self?link('My museum','#story/museum'):link('Visit museum','#story/museum/'+p.id));
      if(self||friend)postbox(body);
      if(friend){
        const footer=box('actions');
        footer.append(button('Remove friend',()=>{
          footer.replaceChildren(note('Remove '+name(p)+' and stop sharing friend-only cards?'),
            button('Yes, remove',()=>mutate('remove',p,home),'wf-btn wf-danger'),button('Keep friend',reopen));
        },'wf-btn wf-plain'));
        body.append(footer);
      }
      if(restore){
        scroll.scrollTop=y;
        body.querySelectorAll('.wi-shelf,.wf-case').forEach((n,i)=>{n.scrollLeft=positions[i]||0;});
      }
    }
    if(exhibit){
      browse({relation:'self',collection:exhibit.collection,pins:[]});
    }else if(tab==='pin'){
      function load(){
        reset('Pin a card');
        const retry=button('Retry',load);retry.hidden=true;body.append(retry);
        run(async()=>{
          const {me}=await call('home');
          return call('profile',{id:me.id});
        },p=>browse(p,true),'Loading your cards…').finally(()=>{retry.hidden=false;});
      }
      load();
    }else if(id)visit(id,serial);
    else landing(tab);
    return d;
  }
  window.WikiFriends={open,inspect,render,add,badge,pickForExhibit};
  window.dispatchEvent(new Event('wiki:ready'));
})();
