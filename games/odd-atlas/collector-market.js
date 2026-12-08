(function(){
'use strict';
let floors={},available=false;
const ex=()=>window.OddExchange,e=()=>window.OddEngine;
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
function btn(text,fn){const b=node('button',text,'btn btn-line');b.type='button';b.onclick=fn;return b;}
const fmt=n=>(n/1000000).toFixed(6);
async function book(){const r=await fetch('/api/odd-market',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('Could not load current listings.');const data=await r.json();if(!Array.isArray(data.listings))throw Error('Could not load current listings.');floors=data.floors;available=true;return data;}
function unit(card,finish){return ex().buyback(ex().price(card,finish),floors[card.id+'/'+finish]);}
function processLabel(id,finish,grade){const name=window.WikiPrintTreatment(id,finish,grade);return name?' · '+name:'';}
function rankList(parent,grades,id,finish){if(!grades?.length)return;const serials=e().state.collection[id]?.serials?.[finish]||[];const nums=grades.map((grade,i)=>({grade,serial:serials[i]})).sort((a,b)=>a.grade-b.grade);
 const info=node('details',null,'print-ranks'),summary=node('summary',nums.length===1?'Print condition · '+fmt(nums[0].grade):'Compare '+nums.length+' copies · lowest float first');info.append(summary,node('div','Lower floats are better. Copies are compared within this finish.'));
 const ol=node('ol');let start=0;const more=btn('More copies',page);
 function page(){for(const {grade,serial} of nums.slice(start,start+100)){
   const li=node('li',fmt(grade)+processLabel(id,finish,grade)+(grade===nums[0].grade?' · Personal best':''));
   if(serial)li.append(window.WikiFavorites.star(serial,fmt(grade)));ol.append(li);
 }start+=100;more.hidden=start>=nums.length;}
 page();info.append(ol,more);parent.append(info);}
async function bulk(policy,items){
 if(!window.OddAccount?.signedIn){let data;try{data=await book();}catch{if(available||navigator.onLine)throw Error('Current prices are unavailable. Try again.');}
  if(items.some(i=>unit(i.card,i.finish)!==i.unit))throw Error('Prices changed. Review your sale again.');return e().sell(policy,items);}
 const copies=[];
 for(const row of items){const c=e().state.collection[row.id],grades=c?.prints?.[row.finish]||[],ids=c?.serials?.[row.finish]||[];
  if(!c||c[row.finish]!==row.count)throw Error('Your binder changed. Review this sale again.');
  const earned=grades.length-(c.purchased?.[row.finish]||0);
  const best=ex().finishes.find(f=>c[f]>0);
  const chosen=ex().eligibleCopies(c,row.finish,policy!=='best'||row.finish===best).slice(0,row.quantity);
  if(chosen.length!==row.quantity)throw Error('Your binder changed. Review this sale again.');
  copies.push(...chosen.map(x=>({subject:row.id,finish:row.finish,serial:x.serial,quote:row.unit})));
 }
 return (await window.OddAccount.trade('bulk',{policy,copies})).cash;
}
function open(onClose,initialCard,settings=false,choosePack=id=>window.WikiOpenShop(id)){
 const d=node('dialog',null,'guide-dlg counter-dlg collector-market-room');d.setAttribute('aria-label','Card marketplace');
 const head=node('div',null,'dialog-top'),title=node('h2','Card marketplace'),section=node('section',null,'guide-inner'),status=node('p','Loading listings…');status.setAttribute('role','status');
 const profileButton=btn('Seller profile',()=>openProfile(false));
 const editButton=btn('Profile settings',()=>openProfile(true));
 const close=btn('Close',()=>d.close());
 head.append(title,close);
 const tools=node('nav',null,'exchange-stations');tools.setAttribute('aria-label','Marketplace services');
 const hero=node('header',null,'exchange-hero'),identity=node('div',null,'exchange-identity');
 identity.append(profileButton,editButton);hero.append(identity);
 const actions=[
   ['Browse listings','Cards for sale',()=>{settings=false;mode='buy';paint();}],
   ['List a card','Choose a copy and price',()=>{settings=false;mode='list';paint();}],
   ['My listings','Sales and proceeds',()=>{settings=false;mode='mine';paint();}],
   ['Bulk sell','Trade your extras for cash',()=>window.OddCounter.open('sale',()=>refresh())],
   ['Find packs for a deck','Hunt a missing pull',()=>window.OddCatalogBrowser.findDeckPacks(e(),goPack)],
   ['Find a specific card','Search the article index',()=>window.OddCatalogBrowser.open(e(),goPack,'index')]
 ];
 for(const [label,hint,fn] of actions){const b=btn(label,fn);b.title=hint;tools.append(b);}
 function goPack(id){d.addEventListener('close',()=>choosePack(id),{once:true});d.close();}
 d.append(head,hero,tools,status,section);document.body.append(d);d.showModal();
 let data=null,onlyMissing=false,binderQuery='',generation=0,mode='buy',working=false,search=initialCard?.title||'',order='price';
 const cards=new Map(window.ODD_CARDS.map(c=>[c.id,c]));
 function signIn(){const a=node('a','Sign in to your player account','btn btn-light');a.href='./player/';return a;}
 function openProfile(editing){
   mode=editing?'settings':'profile';
   if(data?.profile){profile(data.profile,editing);focusPanel();return;}
   section.replaceChildren(node('h2',editing?'Profile settings':'My seller profile'));
   if(window.OddAccount?.signedIn){section.append(node('p','Your seller profile is unavailable.'),btn('Reload profile',()=>refresh()));}
   else{section.append(node('p','Sign in to choose your seller name, upload a profile picture and showcase cards from your binder.'),signIn());}
 }
 async function refresh(message){
   const turn=++generation;
   try{const next=await book();if(turn!==generation||!d.open)return;data=next;status.textContent=message||'';
     const avatar=data.profiles?.[data.profile]?.avatar;
     profileButton.replaceChildren();
     if(avatar){const img=node('img');img.src=avatar;img.alt='';profileButton.append(img);}
     profileButton.append('My seller profile');
   }catch(err){if(turn!==generation||!d.open)return;data=null;status.textContent=err.message;}
   paint();
 }
 function history(subject,serial){
   const sales=(data.sales||[]).filter(s=>s.subject===subject);
   const box=node('details');box.append(node('summary','Completed sales · '+sales.length));
   for(const s of sales){
     const edition=s.finish+processLabel(subject,s.finish,s.grade);
     box.append(node('p',[ex().cash(s.price),edition,fmt(s.grade),s.sold_at?new Date(s.sold_at).toLocaleString():'Date unavailable',s.serial===serial?'This exact print':'',s.game_trade?'Game-run trade':''].filter(Boolean).join(' · ')));
   }
   return box;
 }
 function sellerName(id){return data.profiles?.[id]?.name||data.listings.find(l=>l.seller===id)?.dealer||'Collector '+id.slice(0,6);}
 function profile(id,editing=false){
   const info=data.profiles?.[id]||{}, own=id===data.profile;
   section.replaceChildren(btn('Back to listings',()=>{mode='buy';paint();}),node('h2',sellerName(id)));
   const badge=node('span',null,'mx-badge');
   if(info.avatar){const img=node('img');img.src=info.avatar;img.alt='Seller profile picture';badge.append(img);}
   else badge.append(node('span',sellerName(id).split(/\s+/).slice(0,2).map(w=>w[0]).join('')));
   section.querySelector('h2').prepend(badge);
   const stats=info.stats||{};
   if(stats.packs!=null)section.append(node('p',stats.packs+' packs opened · '+stats.total+' cards owned'));
   const counts={Pulled:stats.pulls||{},Bought:{},Sold:{}};
   for(const sale of data.sales||[]){
     const edition=window.WikiPrintTreatment(sale.subject,sale.finish,sale.grade)||sale.finish;
     for(const [key,who] of [['Bought',sale.buyer],['Sold',sale.seller]])if(who===id)counts[key][edition]=(counts[key][edition]||0)+1;
   }
   for(const [label,values] of Object.entries(counts))if(Object.keys(values).length)section.append(node('p',label+' since tracking began · '+Object.entries(values).map(([k,n])=>n+' '+k).join(', ')));
   if(stats.completed!=null)section.append(node('p',stats.completed+' decks completed'));
   const allDecks=[...window.OddCatalogBrowser.collectingDecks(),...window.OACampaignCollection.rewardDecks];
   for(const key of info.deckPins||[]){const deck=allDecks.find(d=>d.rewardKey===key);if(deck)section.append(node('p','Featured deck · '+deck.title));}
   if(own&&!editing)section.append(btn('Profile settings',()=>profile(id,true)));
   if(own&&editing){
     section.append(node('h3','Profile settings'));
     const deckPins=new Set(info.deckPins||[]);
     const deckPicker=node('fieldset');deckPicker.append(node('legend','Feature completed decks'));
     for(const deck of allDecks.filter(d=>e().state.wallet.deckHonors?.[d.rewardKey])){const label=node('label'),check=node('input');check.type='checkbox';check.checked=deckPins.has(deck.rewardKey);check.onchange=()=>check.checked?deckPins.add(deck.rewardKey):deckPins.delete(deck.rewardKey);label.append(check,deck.title);deckPicker.append(label);}
     section.append(deckPicker);
     const name=node('input');name.placeholder='Public seller name';name.value=info.name||'';name.maxLength=40;
     const file=node('input');file.type='file';file.accept='image/*';file.setAttribute('aria-label','Profile picture');
     const nameLabel=node('label','Public seller name'),fileLabel=node('label','Profile picture');
     nameLabel.append(name);fileLabel.append(file);
     section.append(nameLabel,fileLabel,btn('Save public profile',async()=>{
       try{let avatar=info.avatar||'';
         if(file.files[0]){const bmp=await createImageBitmap(file.files[0]);const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
           const side=Math.min(bmp.width,bmp.height);canvas.getContext('2d').drawImage(bmp,(bmp.width-side)/2,(bmp.height-side)/2,side,side,0,0,96,96);bmp.close();avatar=canvas.toDataURL('image/jpeg',0.75);}
         await window.OddAccount.trade('profile',{name:name.value,avatar,deckPins:[...deckPins]});mode='profile';await refresh('Public profile saved.');
       }catch(err){status.textContent=err.message;}
     }));
     const search=node('input');search.type='search';search.placeholder='Find a card to pin';search.setAttribute('aria-label',search.placeholder);
     const matches=node('div');
     async function changePin(copy){
       if(working)return;working=true;
       try{await window.OddAccount.trade('showcase',{copies:[copy]});await refresh('Showcase updated.');profile(id,true);}
       catch(err){status.textContent=err.message;}finally{working=false;}
     }
     function searchPins(){matches.replaceChildren();const q=search.value.trim().toLowerCase();if(!q)return;
       for(const card of cards.values()){if(!card.title.toLowerCase().includes(q))continue;
         const owned=e().state.collection[card.id];if(!owned)continue;
         for(const [finish,ids] of Object.entries(owned.serials||{})){ids.forEach((serial,i)=>{if(matches.childElementCount>=40||data.showcase?.some(s=>s.serial===serial))return;
           matches.append(btn('Pin '+card.title+' · '+finish+' · '+fmt(owned.prints[finish][i]),()=>changePin({serial,subject:card.id,finish})));});}
         if(matches.childElementCount>=40)break;
       }}
     search.oninput=searchPins;section.append(search,matches);
     for(const c of (data.showcase||[]).filter(c=>c.seller===id))section.append(btn('Unpin '+(cards.get(c.subject)?.title||c.subject)+' · '+fmt(c.grade),()=>changePin(c)));
   }
   const pins=(data.showcase||[]).filter(c=>c.seller===id);
   section.append(node('h3','Showcase'),shelf(pins,c=>tile(c,edition(c),'Inspect print',()=>{const notes=detailLayout(c,()=>profile(id));notes.append(history(c.subject,c.serial));}),'No showcased prints yet.'));
   section.append(node('h3','For sale'),shelf(data.listings.filter(l=>l.seller===id),listingTile,'No active listings.'));

 }
 function edition(copy){return window.WikiPrintTreatment(copy.subject,copy.finish,copy.grade)||copy.finish;}
 function face(copy){
   const stage=node('div',null,'mx-stage'),card=window.OddBinder.cardFace(copy.subject,copy.finish,{condition:copy.grade,interactive:false,compact:true});
   card.inert=true;stage.append(card);return stage;
 }
 function titleOf(copy){return cards.get(copy.subject)?.title||copy.subject;}
 function focusPanel(){
   const heading=section.querySelector('h2,h3');if(!heading)return;
   heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'});
 }
 function shelf(items,draw,empty){
   const list=node('div',null,'mx-gallery');
   if(!items.length){list.append(node('p',empty,'mx-empty'));return list;}
   let cursor=0;const more=btn('Show more cards',next);
   function next(){more.remove();for(const item of items.slice(cursor,cursor+24))list.append(draw(item));cursor+=24;if(cursor<items.length)list.append(more);}
   next();return list;
 }
 function tile(copy,detail,action,click){
   const item=node('article',null,'mx-tile'),caption=node('div',null,'mx-caption'),button=btn(action,click);
   const preview=btn('',click);preview.className='mx-cover';preview.setAttribute('aria-label',action+' · '+titleOf(copy));preview.append(face(copy));
   caption.append(node('h3',titleOf(copy)),node('span',detail),button);item.append(preview,caption);return item;
 }
 function detailLayout(copy,back){
   const panel=node('div',null,'mx-detail'),notes=node('div',null,'mx-notes');
   notes.append(node('h2',titleOf(copy)),node('p',[copy.finish,edition(copy)===copy.finish?'':edition(copy),'Float '+fmt(copy.grade)].filter(Boolean).join(' · '),'mx-edition'));
   panel.append(face(copy),notes);section.replaceChildren(btn('← Back',back),panel);focusPanel();return notes;
 }
 function listingTile(l){return tile(l,[...new Set([l.finish,edition(l)])].join(' · '),'View · '+ex().cash(l.ask),()=>listing(l));}
 function listing(l){
   const notes=detailLayout(l,paint);
   notes.append(node('strong',ex().cash(l.ask),'mx-price'));
   if(l.seller)notes.append(btn((l.dealer?'Game dealer · ':'Seller · ')+sellerName(l.seller),()=>profile(l.seller)));
   const peers=data.listings.filter(p=>p.subject===l.subject&&p.finish===l.finish);
   notes.append(node('small','Float rank '+(1+peers.filter(p=>p.grade<l.grade).length)+' of '+peers.length+' listed'));
   if(l.expires_at)notes.append(node('small','Available until '+new Date(l.expires_at).toLocaleString()));
   if(l.mine||window.OddAccount?.signedIn){
     const label=l.mine?'Cancel listing':'Buy for '+ex().cash(l.ask);
     notes.append(btn(label,()=>confirmTrade(label,titleOf(l)+' · '+edition(l),l.mine?'cancel':'buy',{serial:l.serial,ask:l.ask},l,()=>listing(l))));
   }else notes.append(signIn());
   notes.append(history(l.subject,l.serial));
 }
 function sellBinder(){
   const filter=node('input'),results=node('div');filter.type='search';filter.placeholder='Search your binder';filter.setAttribute('aria-label',filter.placeholder);filter.value=binderQuery;
   section.append(filter,window.WikiFavorites.control(draw),results);
   function draw(){
     const groups=[];
     for(const [subject,owned] of Object.entries(e().state.collection)){
       const card=cards.get(subject);if(!card||!card.title.toLowerCase().includes(filter.value.trim().toLowerCase()))continue;
       const copies=[];
       for(const finish of ex().finishes){
         if(!ex().price(card,finish))continue;
         (owned.serials?.[finish]||[]).forEach((serial,i)=>{
           const grade=owned.prints?.[finish]?.[i];
           if(serial&&Number.isInteger(grade)&&!window.WikiFavorites.protected(serial))copies.push({subject,finish,serial,grade});
         });
       }
       if(copies.length)groups.push(copies);
     }
     groups.sort((a,b)=>titleOf(a[0]).localeCompare(titleOf(b[0])));
     results.replaceChildren(shelf(groups,copies=>tile(copies[0],copies.length+' eligible '+(copies.length===1?'copy':'copies'),'Choose print',()=>pickPrint(copies)),'No eligible cards match. Protected favorites stay in your binder.'));
   }
   filter.oninput=()=>{binderQuery=filter.value;draw();};draw();
 }
 function pickPrint(copies){
   section.replaceChildren(btn('← Your binder',paint),node('h2',titleOf(copies[0])),node('p','Choose the exact print to list.'));
   const groups=new Map();for(const c of copies){const label=[...new Set([c.finish,edition(c)])].join(' · ');if(!groups.has(label))groups.set(label,[]);groups.get(label).push(c);}
   const filters=node('div',null,'mx-filters'),results=node('div');section.append(filters,results);
   function show(label){for(const b of filters.children)b.setAttribute('aria-pressed',String(b.textContent===label));results.replaceChildren(shelf(groups.get(label).sort((a,b)=>a.grade-b.grade),c=>tile(c,'Float '+fmt(c.grade)+' · #'+c.serial.slice(-6),'Set price',()=>pricePrint(c,copies))));}
   for(const label of groups.keys())filters.append(btn(label,()=>show(label)));
   show(groups.keys().next().value);focusPanel();
 }
 function pricePrint(c,copies){
   const notes=detailLayout(c,()=>pickPrint(copies)),price=node('input'),label=node('label','Asking price in game dollars');
   price.type='number';price.min='0.01';price.step='0.01';price.max='100000';price.required=true;price.placeholder='0.00';label.append(price);
   const floor=data.floors?.[c.subject+'/'+c.finish];notes.append(label,node('small',floor?'Lowest other listing · '+ex().cash(floor):'No competing listing for this finish.'));
   notes.append(btn('Review listing',()=>{
     if(!price.reportValidity())return;const ask=Math.round(Number(price.value)*100);
     confirmTrade('List for '+ex().cash(ask),'This copy will be held for the buyer until it sells or you cancel.','list',{copies:[{subject:c.subject,finish:c.finish,serial:c.serial}],ask},c,()=>pricePrint(c,copies));
   }),history(c.subject,c.serial));
   const pinned=(data.showcase||[]).some(s=>s.serial===c.serial);
   notes.append(btn(pinned?'Remove from showcase':'Pin to showcase',async()=>{if(working)return;working=true;try{await window.OddAccount.trade('showcase',{copies:[c]});await refresh('Showcase updated.');}catch(err){status.textContent=err.message;}finally{working=false;}}));
 }
 function confirmTrade(label,description,op,input,copy,back=paint){const notes=copy?detailLayout(copy,back):section;if(!copy)section.replaceChildren(btn('Back',back));notes.append(node('h3',label),node('p',description),btn(label,async()=>{if(working)return;working=true;section.querySelectorAll('button').forEach(b=>b.disabled=true);try{if(op==='list'&&window.WikiFavorites.protected(input.copies[0].serial))throw Error('This favorite is protected.');await window.OddAccount.trade(op,input);await refresh(op==='list'?'Listed. Your print is held for the buyer.':op==='buy'?'Purchased. The print is in your binder.':op==='claim'?'Proceeds added to your game balance.':'Listing canceled. The print is back in your binder.');}catch(err){await refresh(err.message);}finally{working=false;}}));}
 function paint(){
  if(settings){settings=false;mode='settings';}
  Array.from(tools.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(['buy','list','mine'][i]===mode)));
  if(mode==='profile'||mode==='settings'){openProfile(mode==='settings');return;}
  const signed=window.OddAccount?.signedIn;
  section.replaceChildren(node('h2',mode==='list'?'List a card':mode==='mine'?'My listings':'Cards for sale'));
  if(!signed&&mode!=='buy'){section.append(node('p','Sign in to manage your listings.'),signIn());return;}
  if(!data){section.append(btn('Reload listings',()=>refresh()));return;}
  if(mode==='list'){sellBinder();return;}
  if(mode==='mine'&&data.proceeds)section.append(btn('Collect '+ex().cash(data.proceeds),()=>confirmTrade('Collect proceeds',ex().cash(data.proceeds)+' will move to your game balance.','claim',{})));
  const filtered=data.listings.filter(l=>mode==='mine'?l.mine:true);
  const sort=node('select');sort.setAttribute('aria-label','Sort listings');
  for(const [value,label] of [['price','Lowest price first'],['grade','Best float first']]){const o=node('option',label);o.value=value;o.selected=value===order;sort.append(o);}
  const results=node('div'),input=node('input');input.placeholder='Find a listed card';input.setAttribute('aria-label','Find a listed card');input.value=search;
  function render(){results.replaceChildren();const q=search.toLowerCase().trim();const packIds=new Set();if(q)for(const pack of window.OddMerch.editions.filter(p=>p.title.toLowerCase().includes(q)))for(const c of e().poolFor(pack.id))packIds.add(c.id);const shown=filtered.filter(l=>!onlyMissing||mode!=='buy'||!e().owned(l.subject)).filter(l=>packIds.has(l.subject)||(cards.get(l.subject)?.title||l.subject).toLowerCase().includes(search.toLowerCase())).sort((a,b)=>order==='grade'?a.grade-b.grade||a.ask-b.ask:a.ask-b.ask||a.grade-b.grade);
   results.replaceChildren(shelf(shown,listingTile,search?'No matching listings.':mode==='mine'?'You have no active listings. Choose List a card to get started.':onlyMissing?'No listed cards are missing from your binder.':'No cards are listed yet.'));
  }
  input.oninput=()=>{search=input.value;render();};sort.onchange=()=>{order=sort.value;render();};if(mode==='buy'){const missing=btn('Missing from my binder',()=>{onlyMissing=!onlyMissing;missing.setAttribute('aria-pressed',String(onlyMissing));render();});missing.setAttribute('aria-pressed',String(onlyMissing));section.append(missing);}
  const bar=node('div',null,'mx-toolbar');bar.append(input,sort);section.append(bar,results,btn('Refresh listings',()=>refresh()));render();
 }
 if(settings)paint();
 d.addEventListener('close',()=>{generation++;d.remove();onClose?.();},{once:true});refresh();
}
async function cardLink(parent,card){const link=btn('Check Card Market',()=>open(null,card));parent.append(link);try{const data=await book();const asks=data.listings.filter(l=>l.subject===card.id&&!l.mine).map(l=>l.ask);link.textContent=asks.length?'Buy now from '+ex().cash(Math.min(...asks)):'Card Market · no copies listed';}catch{}}
window.WikiMarket={open,settings:()=>open(null,null,true),cardLink,book,unit,rankList,bulk};
})();
