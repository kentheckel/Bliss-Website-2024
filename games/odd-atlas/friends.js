(() => {
  'use strict';
  const catalog = new Map(window.ODD_CARDS.map(c => [c.id,c]));
  const call = (op,input) => window.WikiSocial.call(op,input);
  const changed = () => window.dispatchEvent(new CustomEvent('wiki:friends'));
  const title = c => catalog.get(c.subject)?.title || c.subject;
  const edition = c => [...new Set([c.finish,window.WikiPrintTreatment(c.subject,c.finish,c.grade,c.serial)])].filter(Boolean).join(' · ');
  const grade = c => (c.grade/1e6).toFixed(6);
  const name = p => p.name || 'Collector ' + p.code;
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
  function dialog(title) {
    const d=node('dialog',null,'wf-room'),head=node('header',null,'wf-head');
    const back=button('← Back',null,'wf-btn wf-plain'),heading=node('h2',title);
    const close=button('×',()=>d.close(),'wf-btn wf-close');
    back.hidden=true;close.setAttribute('aria-label','Close');
    const status=node('p',null,'wf-status'),body=box('content');
    status.setAttribute('role','status');body.tabIndex=-1;
    d.setAttribute('aria-label',title);d.setAttribute('closedby','any');
    head.append(back,heading,close);d.append(head,status,body);
    d.addEventListener('close',()=>d.remove(),{once:true});
    document.body.append(d);d.showModal();
    // Ignore repeated taps, and never apply a late response to a different view.
    let generation=0,busy=false;
    function reset(label,onBack) {
      generation++;busy=false;body.replaceChildren();body.scrollTop=0;status.textContent='';
      heading.textContent=label;d.setAttribute('aria-label',label);
      back.onclick=onBack;back.hidden=!onBack;
      body.focus({preventScroll:true});
    }
    async function run(task,done,wait='Saving…') {
      if(busy || !d.open)return;
      const turn=generation;
      busy=true;status.textContent=wait;
      try {
        const data=await task();
        if(!d.open || turn!==generation)return;
        busy=false;status.textContent='';done?.(data);
      } catch(error) {
        if(!d.open || turn!==generation)return;
        busy=false;
        status.textContent=error.name==='AbortError'?'':error.message || 'Could not connect. Try again.';
      }
    }
    return {d,status,body,reset,run};
  }
  function art(c,compact=true) {
    const frame=node('span',null,'wf-art');
    const face=window.OddBinder.cardFace(c.subject,c.finish,{interactive:false,compact,condition:c.grade,serial:c.serial});
    face.inert=true;frame.append(face);
    return frame;
  }
  function card(c,fn) {
    const b=button('',fn,'wf-card');
    b.setAttribute('aria-label','Inspect '+title(c)+' · '+edition(c)+' · '+grade(c));
    b.append(art(c),node('span',title(c),'wf-name'),sub(edition(c)),sub(grade(c)));
    return b;
  }
  function identity(p,label,fn) {
    const item=fn?button('',fn,'wf-id'):box('id');
    const avatar=node('span',name(p).slice(0,1).toUpperCase(),'wf-avatar');
    if(/^data:image\/jpeg;base64,/.test(p.avatar)) {
      const img=node('img',null,'wf-avatar');img.src=p.avatar;img.alt='';item.append(img);
    } else item.append(avatar);
    const info=node('span');info.append(node('strong',name(p),'wf-name'),sub(label));
    item.append(info);return item;
  }
  // Use bounded batches even for a friend's entire collection.
  function grid(items,draw,empty) {
    const list=box('grid');let offset=0;
    if(!items.length)list.append(note(empty));
    const more=button('Show more',()=>append(true));
    function append(focus) {
      more.remove();
      const start=offset;
      for(const item of items.slice(start,start+24)){list.append(draw(item));offset++;}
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
      if(self)actions.append(button('Share, pin or trade',()=>window.WikiShare.open(copy,()=>save()),'wf-btn wf-key'));
      if(friend && window.WikiPrivateTrades && marked) {
        actions.append(button('Offer a trade',()=>window.WikiPrivateTrades.open(p,copy),'wf-btn wf-key'));
      }
      const reactions=p.reactions?.[copy.serial]||[];
      const canReact=friend && (marked || p.pins.some(x=>x.serial===copy.serial) || p.collection?.some(x=>x.serial===copy.serial));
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
      run(async()=>{
        await task?.();changed();
        return call('profile',{id:profile.id});
      },p=>{
        onChange?.(p);
        if(fromPins && copies.some(c=>!p.pins.some(pin=>pin.serial===c.serial)))d.close();
        else update(p);
      });
    }
    const stage=window.WikiInspectCard.stage(copy,{copies,dialog:d,onSelect:show});
    view.append(stage,info);body.append(view);
    return d;
  }

  function open(id,serial,tab='friends') {
    const {d,body,run,reset,status}=dialog('Friends');
    if(!window.OddAccount?.signedIn) {
      body.append(section('Collect together'),note('Sign in to visit collectors, share your display case and add friends.'));
      if(id)body.append(note('Friend code · '+id.slice(0,8).toUpperCase()));
      const tools=box('actions');
      tools.append(link('Sign in','./player/'),link('Create an account','./player/?mode=register'));
      body.append(tools);return d;
    }
    const inviteLink=p=>location.origin+location.pathname+'#friends/'+p.id;
    function invite(p) {
      const url=inviteLink(p);
      if(navigator.share)run(()=>navigator.share({title:'WikiTCG',text:'Add me on WikiTCG · '+code(p),url}),null,'');
      else if(navigator.clipboard)run(()=>navigator.clipboard.writeText(url),()=>status.textContent='Invite link copied.','');
      else {
        const field=node('input',null,'wf-input');field.value=url;field.readOnly=true;field.setAttribute('aria-label','Invite link');
        status.replaceChildren(field);field.select();
      }
    }
    function mutate(op,p,done) {
      run(async()=>{await call(op,{id:p.id});changed();},done);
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
    const home=()=>landing('friends');
    function row(p) {
      const item=box('row'),friend=p.relation==='friend';
      const pin=p.pins?.find(c=>c.serial===latestPin.get(p.id)) || p.pins?.[0];
      const detail=friend && pin ? 'Pinned · '+title(pin) : code(p)+' · '+count(p.total,'card');
      item.append(identity(p,detail,()=>visit(p.id)));
      if(friend && pin) {
        const b=button('',()=>visit(p.id,pin.serial),'wf-pin');
        b.setAttribute('aria-label','View '+name(p)+'’s pin · '+title(pin));b.append(art(pin));item.append(b);
      } else if(friend || p.relation==='self') {
        item.append(button('Visit',()=>visit(p.id),'wf-btn wf-plain'));
      } else item.append(connections(p,home));
      return item;
    }
    // The display case itself is unordered. Lead with the latest visible pin.
    const latestPin=new Map();
    function caseOrder(p) {
      const newest=latestPin.get(p.id);
      return [...p.pins].sort((a,b)=>Number(b.serial===newest)-Number(a.serial===newest));
    }
    function directory(data) {
      latestPin.clear();
      for(const e of data.events)if(e.kind==='pin' && !latestPin.has(e.person.id))latestPin.set(e.person.id,e.copy.serial);
      const {me,incoming,outgoing,friends}=data;
      const well=box('well'),line=node('form',null,'wf-line'),result=box('results'),q=searchInput('Name or friend code');
      const submit=button('Find',null,'wf-btn wf-key');submit.type='submit';
      line.append(q,submit);line.onsubmit=e=>{
        e.preventDefault();
        const value=q.value.trim().replace(/^#(?=[a-f0-9]{8}$)/i,'');
        if(!value){q.focus();return;}
        const match=value.match(/(?:^|#friends\/)([a-f0-9]{32})$/i);
        if(match){visit(match[1].toLowerCase());return;}
        run(()=>call('search',{q:value}),({people})=>{
          result.replaceChildren(...people.map(row));
          if(!people.length)result.append(note('No matches. Try their eight-character friend code.'));
        },'Searching…');
      };
      well.append(line,result);
      const info=box('line');
      info.append(node('span','Your code  '+code(me),'wf-tag'),button('Invite a friend',()=>invite(me),'wf-btn wf-plain'));
      well.append(info);body.append(well);
      if(incoming.length)body.append(section('Friend requests'),...incoming.map(row));
      body.append(section('My friends · '+friends.length));
      if(friends.length)body.append(...friends.map(row));
      else body.append(note('Send an invite link or look up a friend above. Their pinned cards will appear here.'));
      if(outgoing.length)body.append(section('Requests sent'),...outgoing.map(row));
      const tools=box('actions');
      tools.append(button('Refresh',home));
      if(window.WikiPrivateTrades)tools.append(button('Private trades',()=>window.WikiPrivateTrades.open()));
      body.append(tools);
    }
    function activity(data) {
      const books=decks();
      if(data.incoming.length)body.append(section('Friend requests'),...data.incoming.map(row));
      body.append(section('Recent activity'));
      if(!data.events.length)body.append(note('New pins, reactions and milestones shared by friends will appear here.'));
      for(const event of data.events) {
        const {person,kind,copy,key,emoji,at}=event;
        const subject=copy ? title(copy) : 'a card';
        const label={
          pin:'Pinned '+subject,
          pull:'Pulled '+subject+(copy?' · '+grade(copy):''),
          race:'Finished the daily Wiki Race in '+count(Number(key),'click'),
          binder:'Completed '+(books.get(key)?.title || 'a binder'),
          reaction:emoji+' reacted to your '+subject,
          friend:'You’re now friends'
        }[kind];
        const item=box('row'),time=new Date(at);
        const owner=kind==='reaction'?data.me:person;
        const view=()=>visit(owner.id,copy?.serial,kind==='binder'?key:null,kind==='pull'?copy:null);
        const text=identity(person,label,view);
        if(Number.isFinite(time.getTime()))text.lastChild.append(sub(time.toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})));
        item.append(text);
        if(copy) {
          const b=button('',view,'wf-pin');b.setAttribute('aria-label','View '+subject);b.append(art(copy));item.append(b);
        }
        body.append(item);
      }
      const through=Math.max(0,...data.events.map(e=>Number(e.id)));
      if(through)call('seen',{through}).then(changed).catch(()=>{
        if(d.open && tab==='activity')status.textContent='Could not mark activity as read.';
      });
    }
    function landing(next) {
      tab=next;reset('Friends');
      const nav=node('nav',null,'wf-nav');nav.setAttribute('aria-label','Friends');
      for(const [key,label] of [['friends','Friends'],['activity','Activity'],['me','My profile']]) {
        const b=button(label,()=>landing(key));b.setAttribute('aria-pressed',String(tab===key));nav.append(b);
      }
      body.append(nav);
      run(()=>call('home'),data=>{
        if(tab==='friends')directory(data);
        else if(tab==='activity')activity(data);
        else visit(data.me.id);
      },'Loading friends…');
    }
    function visit(personId,printId,bookKey,sharedPull) {
      reset('Collector',()=>landing(tab==='me'?'friends':tab));
      const retry=button('Retry',()=>visit(personId,printId,bookKey,sharedPull));
      retry.hidden=true;
      body.append(retry);
      run(()=>call('profile',{id:personId}),p=>{
        profile(p);
        if(printId) {
          const copy=p.pins.find(c=>c.serial===printId) || p.forTrade?.find(c=>c.serial===printId) || p.collection?.find(c=>c.serial===printId) || (p.activity && sharedPull);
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
    function browse(p,picker=false) {
      const previous=body.scrollTop;
      reset(picker?'Choose a print':'Collection',()=>{profile(p);body.scrollTop=previous;});
      const query=searchInput('Search cards, editions or print IDs'),results=box('results');
      const total=note('');
      const list=p.collection||[];
      function paint(){
        const q=query.value.trim().toLowerCase().replace(/^#/,'');
        const matches=q?list.filter(c=>(title(c)+' '+edition(c)+' '+c.serial).toLowerCase().includes(q)):list;
        total.textContent=count(matches.length,'print')+' · '+name(p);
        results.replaceChildren(grid(matches,c=>card(c,()=>picker?
          window.WikiShare.open(c,()=>visit(p.id)):
          inspect(p,c,next=>{p=next;},matches,'Collection')),'No matching prints.'));
      }
      query.oninput=paint;body.append(query,total,results);paint();
    }
    function settings(p) {
      reset('My profile',()=>visit(p.id));
      const identityPanel=box('well');
      identityPanel.append(identity(p,'Friend code · '+code(p)));
      const buttons=box('actions');
      buttons.append(button('Edit name and photo',()=>{
        window.WikiMarket.settings();
        [...document.querySelectorAll('dialog.collector-market-room[open]')].at(-1)?.addEventListener('close',()=>{if(d.open)visit(p.id);},{once:true});
      }),button('Invite a friend',()=>invite(p)));
      identityPanel.append(buttons);
      body.append(identityPanel,section('Who can see my cards?'),
        note('Your display case, public museum and published exhibits are visible on your collector profile. Choose what else your friends can see.'));
      function option(label,detail,value) {
        const line=node('label',null,'wf-row'),check=node('input'),text=node('span');
        check.type='checkbox';check.checked=!!value;
        text.append(node('strong',label,'wf-name'),sub(detail));line.append(check,text);body.append(line);return check;
      }
      const sharing=option('Share my collection','Friends can browse my prints, flip through completed binders and see my wishlist.',p.sharing);
      const activity=option('Share milestones','Show my friends special pulls, completed binders and Wiki Race results.',p.activity);
      const actions=box('actions');
      actions.append(button('Save sharing settings',()=>run(()=>call('privacy',{sharing:sharing.checked,activity:activity.checked}),
        ()=>{changed();visit(p.id);}), 'wf-btn wf-key'));
      body.append(actions);
    }
    function profile(p,restore=false) {
      const self=p.relation==='self',friend=p.relation==='friend',y=body.scrollTop;
      const x=restore&&body.querySelector('.wi-shelf')?.scrollLeft;
      reset(self?'My profile':'Collector',()=>landing(tab==='me'?'friends':tab));
      const intro=box('well'),tools=box('actions');
      intro.append(identity(p,'#'+code(p)+' · '+count(p.total,'card')+' · '+count(p.completed,'binder')));
      if(self)tools.append(button('Edit & privacy',()=>settings(p)),button('Invite a friend',()=>invite(p)));
      else if(friend) {
        if(window.WikiCompare && Array.isArray(p.collection))tools.append(button('Compare collections',()=>window.WikiCompare.open(p),'wf-btn wf-key'));
        if(window.WikiPrivateTrades)tools.append(button('Private trade',()=>window.WikiPrivateTrades.open(p)));
      } else intro.append(connections(p,()=>visit(p.id)));
      if(tools.childElementCount)intro.append(tools);
      body.append(intro);
      function shelf(label,copies) {
        const shelf=box('case');
        for(const c of copies)shelf.append(card(c,()=>inspect(p,c,q=>profile(q,true),copies,label)));
        body.append(section(label),shelf);
      }
      if(p.pins.length) {
        const pins=caseOrder(p);
        body.append(section('Display case'),window.WikiInspectCard.showcase(pins,
          c=>inspect(p,c,q=>profile(q,true),pins,'Display case')));
      }
      else body.append(section('Display case'),note(self?'Pin a favorite print to show it here.':'No cards pinned yet.'));
      const links=box('actions');
      if(self && p.collection?.length)links.append(button('Pin a card',()=>browse(p,true)));
      if(Array.isArray(p.collection))links.append(button('Browse collection',()=>browse(p),'wf-btn wf-key'));
      if(p.museum)links.append(link('Visit museum','#story/museum/'+p.id));
      else if(self)links.append(link('My museum','#story/museum'));
      body.append(links);
      if(p.updatedAt && Date.now()-Date.parse(p.updatedAt)>86400000)
        body.append(note('Collection last synced '+new Date(p.updatedAt).toLocaleDateString()+'.'));
      if(self && !p.sharing)body.append(note('Your full collection is private. Open Edit & privacy to share it with friends.'));
      if(friend && !Array.isArray(p.collection))body.append(note('This collector keeps their full collection private.'));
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
      for(const exhibit of p.exhibits||[]){
        const pieces=(exhibit.items||[]).map(c=>({...c,subject:c.subject||c.id}));
        if(pieces.length)shelf(exhibit.name,pieces);
      }
      if(p.wishlist?.length || self) {
        body.append(section('Wishlist'));
        if(p.wishlist?.length)body.append(grid(p.wishlist,subject=>{
          const b=button('',()=>window.WikiMarket.open(null,catalog.get(subject)),'wf-card');
          b.append(art({subject,finish:'Standard'}),node('span',title({subject}),'wf-name'),sub('Find in market'));return b;
        }));
        if(self)body.append(link('Edit wishlist','#story/watch'));
      }
      if(friend){
        const footer=box('actions');
        footer.append(button('Remove friend',()=>{
          footer.replaceChildren(note('Remove '+name(p)+' and stop sharing friend-only cards?'),
            button('Yes, remove',()=>mutate('remove',p,home),'wf-btn wf-danger'),button('Keep friend',()=>profile(p,true)));
        },'wf-btn wf-plain'));
        body.append(footer);
      }
      if(restore){
        body.scrollTop=y;
        if(x)body.querySelector('.wi-shelf')?.scrollTo({left:x});
      }
    }
    if(id)visit(id,serial);
    else landing(tab);
    return d;
  }
  window.WikiFriends={open,inspect};
})();
