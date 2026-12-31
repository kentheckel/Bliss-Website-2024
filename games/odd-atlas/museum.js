(() => {
 'use strict';
 const E=window.OddEngine, cards=new Map(ODD_CARDS.map(c=>[c.id,c]));
 const halls=['The reading room','After hours','Cabinet of curiosities'];
 const fresh=()=>({published:false,rooms:halls.map(name=>({name,frame:'oak',slots:Array(6).fill(null)}))});
 const current=()=>E.state.story.museum||fresh();
 const books=()=>[...OddCatalogBrowser.collectingDecks(),...OACampaignCollection.rewardDecks];
 const el=(tag,label,cls)=>{
   const item=document.createElement(tag);
   if(label)item.textContent=label;
   if(cls)item.className=cls;
   return item;
 };
 function button(label,fn,cls='btn btn-line'){
   const b=el('button',label,cls);b.type='button';b.onclick=fn;return b;
 }
 function dialog(title){
   const d=el('dialog',null,'mu-dialog'),head=el('header');
   head.append(el('h2',title),button('Close',()=>d.close()));d.append(head);
   d.addEventListener('close',()=>d.remove(),{once:true});
   document.body.append(d);d.showModal();return d;
 }
 function copies(id){
   const c=E.state.collection[id];
   return Object.entries(c?.serials||{}).flatMap(([finish,ids])=>ids.map((serial,i)=>({id,finish,serial,grade:c.prints[finish][i]})));
 }
 function exact(item){
   if(item?.book)return Object.hasOwn(E.state.wallet.deckHonors||{},item.book)?item:null;
   return item&&copies(item.id).find(c=>c.serial===item.serial&&c.finish===item.finish);
 }
 function label(c){
   return (WikiPrintTreatment(c.id,c.finish,c.grade,c.serial)||c.finish)+' · '+(c.grade/1e6).toFixed(6);
 }
 function art(c){
   if(c.book){
     const deck=books().find(d=>d.rewardKey===c.book);
     return deck?WikiNotebooks.cover(deck,c.style||'fern'):el('span','Notebook');
   }
   return OddBinder.cardFace(c.id,c.finish,{condition:c.grade,serial:c.serial,interactive:false,compact:true});
 }
 function compare(id,selected,choose){
   const d=dialog(cards.get(id).title),list=copies(id),old=list.find(c=>c.serial===selected);
   const grid=el('div',null,'mu-compare');
   d.append(el('p','Pick the exact print for this pocket. Both copies stay in your collection.'),grid);
   let index=0;
   const more=button('More copies',page);
   function page(){
     more.remove();
     const sorted=old?[old,...list.filter(c=>c!==old)]:list;
     for(const c of sorted.slice(index,index+12)){
       const b=button('',()=>{if(choose(c))d.close();else d.append(el('p','Unable to save this change.'));},'mu-option');
       b.disabled=c===old;
       b.append(art(c),el('b',c===old?'On display':'Use this copy'),el('small',label(c)),el('small','#'+c.serial.slice(-8)));grid.append(b);
     }
     index+=12;if(index<list.length)d.append(more);
   }
   page();
 }
 function inspectBook(c,book,visitor,api){
   if(!visitor){WikiNotebooks.open(book,book.cards,api);return;}
   const d=dialog(book.title),big=el('div',null,'mu-large');
   big.append(art(c));d.append(big,el('p','Completed notebook · '+book.cards.length+' subjects'));
 }
 function picker(save){
   const d=dialog('Choose a piece'),controls=el('div',null,'mu-tools'),q=el('input'),matches=el('div',null,'mu-compare');
   q.type='search';q.placeholder='Find a print or notebook';q.setAttribute('aria-label',q.placeholder);
   let mode='Cards',cursor=0;
   for(const name of ['Cards','Worn prints','Notebooks']){
     const b=button(name,()=>{mode=name;search();});controls.append(b);
   }
   d.append(controls,q,matches);
   const available=Object.keys(E.state.collection).filter(id=>cards.has(id)&&E.owned(id));
   function search(){
     cursor=0;matches.replaceChildren();d.querySelector('.mu-more')?.remove();
     const query=q.value.trim().toLowerCase();
     for(const b of controls.children)b.setAttribute('aria-pressed',String(b.textContent===mode));
     const options=mode==='Notebooks'?books().filter(b=>E.state.wallet.deckHonors?.[b.rewardKey]&&b.title.toLowerCase().includes(query))
       .map(b=>({book:b.rewardKey,style:WikiNotebooks.binding(b),title:b.title})):
       available.filter(id=>cards.get(id).title.toLowerCase().includes(query))
         .flatMap(id=>copies(id).filter(c=>mode==='Cards'||c.grade>=750000));
     if(mode==='Worn prints')options.sort((a,b)=>b.grade-a.grade);
     if(!options.length){
       const empty=el('div',null,'mu-empty');
       if(mode==='Notebooks'&&!query){
         const binders=el('a','Open My Binders','btn btn-line');
         binders.href='#binder';
         binders.onclick=()=>d.close();
         empty.append(el('p','Complete a binder to display it here.'),binders);
       }else{
         empty.append(el('p',mode==='Notebooks'?'No matching notebooks.':'No matching prints.'));
         if(query)empty.append(button('Clear search',()=>{q.value='';search();q.focus();}));
       }
       matches.append(empty);
     }
     const more=button('Show more',page,'btn btn-line mu-more');
     function page(){
       more.remove();
       for(const c of options.slice(cursor,cursor+16)){
         const b=button('',()=>{
           const piece=c.book?{book:c.book,style:c.style}:{id:c.id,finish:c.finish,serial:c.serial};
           if(save(piece))d.close();
         },'mu-option');
         b.append(art(c),el('strong',c.title||cards.get(c.id).title));
         if(!c.book)b.append(el('small',label(c)),el('small','#'+c.serial.slice(-8)));
         matches.append(b);
       }
       cursor+=16;if(cursor<options.length)d.append(more);
     }
     page();
   }
   q.oninput=search;search();
 }
 function visitLink(host,id){
   const link=el('a','Visit museum','btn btn-line');link.href='#story/museum/'+id;
   link.onclick=()=>host.closest('dialog')?.close();host.append(link);
 }
 async function draw(board,api){
   const profile=location.hash.split('/')[2],view=el('section',null,'mu-view');
   const note=el('p');note.setAttribute('role','status');
   const own=el('a','My museum');own.href='#story/museum';
   board.replaceChildren(view,note);
   let index=0,moving=null,visitor=null,publicName='';
   if(profile){
     view.append(el('p','Opening the collection…'));
     try{
       const data=await WikiMarket.book(),p=data.profiles?.[profile];
       if(!p?.stats?.museum?.rooms?.length)throw Error('This museum is private or unavailable.');
       visitor=p.stats.museum;publicName=p.name;
     }catch(err){view.replaceChildren(el('p',err.message),own);return;}
   }
   function change(fn){
     if(visitor)return false;
     const ok=E.campaignTransaction(s=>{fn(s.story.museum??=fresh());return true;});
     if(ok)paint();else note.textContent='Could not save this room.';
     return ok;
   }
   function put(slot,piece){
     return change(m=>{
       for(const room of m.rooms)for(const [i,old] of room.slots.entries())
         if(old&&(piece.serial?piece.serial===old.serial:piece.book===old.book))room.slots[i]=null;
       m.rooms[index].slots[slot]=piece;
     });
   }
   async function share(published){
     if(!OddAccount.signedIn){note.textContent='Sign in and set a seller name to share your museum.';return;}
     if(published){
       const market=await WikiMarket.book().catch(()=>null);
       if(!market?.profiles?.[market.profile]){note.textContent='Create a seller profile first.';WikiMarket.settings();return;}
       if(!current().rooms.some(r=>r.slots.some(exact))){note.textContent='Hang a piece before opening your museum.';return;}
     }
     if(!change(m=>m.published=published))return;
     note.textContent='Syncing your profile…';
     try{
       const data=await OddAccount.trade('browse',{});
       const shown=Boolean(data.profiles?.[data.profile]?.stats?.museum);
       if(shown!==published)throw Error();
       note.textContent=shown?'Your museum is open. ':'Your museum is private.';
       if(shown){
         const a=el('a','Your public visit link');a.href='#story/museum/'+data.profile;note.append(a);
       }
     }catch{
       note.textContent='Could not confirm visibility. Sync again to update your public profile.';
       note.append(button('Retry sync',()=>share(published)));
     }
   }
   function paint(){
     const m=visitor||current(),room=m.rooms[index],nav=el('div',null,'mu-tools');
     view.replaceChildren();
     if(visitor)view.append(own,el('h2',publicName+'’s museum'));
     else {
       const exhibits=el('a','My exhibits');
       exhibits.href='#story/gallery';
       const help=el('p','Place prints or completed notebooks in your museum. For the weekly reward, open ');
       help.append(exhibits,'.');
       view.append(help);
     }
     for(const [i,r] of m.rooms.entries()){
       const b=button(r.name||halls[i],()=>{index=i;paint();});
       b.setAttribute('aria-pressed',String(index===i));nav.append(b);
     }
     view.append(nav);
     if(moving)view.append(button('Choose a new place or cancel move',()=>{moving=null;paint();}));
     const hall=el('div',null,'mu-room');hall.dataset.wall=String(index);hall.dataset.frame=room.frame;
     hall.append(el('h2',room.name||halls[index]));
     const wall=el('div',null,'mu-wall');hall.append(wall);view.append(hall);
     // Keep the wall's order and omit empty frames, sold copies and notebooks.
     const pieces=room.slots.slice(0,6).map(saved=>visitor?saved:exact(saved));
     const prints=pieces.filter(item=>item&&!item.book&&cards.has(item.id));
     for(let i=0;i<6;i++){
       const saved=room.slots[i],item=pieces[i];
       const deck=item?.book&&books().find(b=>b.rewardKey===item.book);
       const title=deck?.title||cards.get(item?.id)?.title;
       const slot=el('div',null,'mu-slot');
       const picture=button('',()=>{
         if(moving){
           const [from,j]=moving;moving=null;
           change(model=>{
             const a=model.rooms[from].slots,b=model.rooms[index].slots;
             [a[j],b[i]]=[b[i],a[j]];
           });return;
         }
         if(deck)inspectBook(item,deck,visitor,api);
         else if(title)window.WikiInspectCard.open(prints,item,room.name||halls[index]);
         else if(!visitor)picker(piece=>put(i,piece));
       },'mu-frame');
       if(title)picture.append(art(item));
       else if(!visitor)picture.textContent=saved?'Print no longer held · Replace':'+ Place a piece';
       else picture.disabled=true;
       picture.setAttribute('aria-label',title||'Display space '+(i+1));
       slot.append(picture);
       if(title)slot.append(el('b',title),el('small',deck?'Completed notebook':label(item)));
       if(saved&&!visitor&&!moving){
         const tools=el('details'),edit=el('summary','Arrange');
         tools.append(edit,button('Move',()=>{moving=[index,i];paint();}),button('Replace',()=>picker(piece=>put(i,piece))),
           button('Remove',()=>change(model=>model.rooms[index].slots[i]=null)));
         slot.append(tools);
       }
       wall.append(slot);
     }
     if(visitor)return;
     const tools=el('div',null,'mu-tools');
     const name=el('input');name.maxLength=32;name.value=room.name;name.setAttribute('aria-label','Room name');
     tools.append(name,button('Rename',()=>change(model=>model.rooms[index].name=name.value.trim()||halls[index])));
     view.append(tools);
     const frames=el('div',null,'mu-tools'),n=Object.keys(E.state.wallet.deckHonors||{}).length;
     for(const [frame,required] of [['oak',0],['brass',1],['onyx',3]]){
       const locked=n<required,b=button(frame[0].toUpperCase()+frame.slice(1)+(locked?' · '+required+(required===1?' binder':' binders'):''),()=>change(model=>model.rooms[index].frame=frame));
       b.disabled=locked;b.setAttribute('aria-pressed',String(frame===room.frame));frames.append(b);
     }
     view.append(frames,el('p',m.published?'Your rooms, names and displayed pieces update on your public profile when you sync.':'Private. Publishing shares all three room names and displayed pieces on your seller profile.'),
       button(m.published?'Make museum private':'Publish museum',()=>share(!m.published)));
     const directory=button('Visit other museums',async()=>{
       directory.disabled=true;
       try{
         const data=await WikiMarket.book();let count=0;
         const links=el('div',null,'mu-tools');
         for(const [id,p] of Object.entries(data.profiles||{})){
           if(!p.stats?.museum)continue;
           visitLink(links,id);links.lastChild.textContent=id===data.profile?'Your public museum':p.name;count++;
         }
         if(!count)links.append(el('p','No public museums yet.'));
         directory.replaceWith(links);
       }catch(err){note.textContent=err.message;directory.disabled=false;}
     });
     view.append(directory);
   }
   paint();
 }
 window.WikiMuseum={draw,visitLink,compare,exact,copies};
})();
