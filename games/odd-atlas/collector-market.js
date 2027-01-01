(function(){
'use strict';
let floors={},available=false;
const ex=()=>window.OddExchange,e=()=>window.OddEngine;
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
function btn(text,fn){const b=node('button',text,'btn btn-line');b.type='button';b.onclick=fn;return b;}
const fmt=n=>(n/1000000).toFixed(6);
let snapshot, pending, freshUntil = 0;
window.addEventListener('atlas:trade', () => { snapshot = pending = null; freshUntil = 0; });
function sellerReceipts(data){
  if(!window.OddAccount?.signedIn || !data.profile)return [];
  // A print can change hands more than once. Identify receipts by sale, not serial.
  return (data.sales||[]).filter(s=>s.seller===data.profile).sort((a,b)=>b.id-a.id);
}
function auctionPickups(data){
  return window.OddAccount?.signedIn?(data.auctions||[]).filter(l=>l.collect&&l.closed):[];
}
// A relisted print or a change in price is a new match. Remember only live matches.
const listingKey=l=>[l.serial,l.listed_at,l.ask].join('/');
const huntKey=h=>h.deck.rewardKey+'/'+listingKey(h.offer);
let noticeRead;
function noticeThrough(profile){
  return noticeRead&&noticeRead.profile===profile?noticeRead.until:0;
}
function listingAlerts(data){
  const hunts=window.WikiFinalHunt?.alerts(data)||[];
  const seen=new Set(hunts.map(h=>h.offer.serial));
  const wanted=(window.AtlasClub?.alerts(data)||[]).filter(l=>!seen.has(l.serial));
  const wishes=wanted.map(listingKey),targets=hunts.map(huntKey);
  return {wanted,hunts,wishes,targets};
}
function inboxFor(data){
  const saved=e().state.story.club?.salesRead;
  const read=saved?.profile===data.profile ? saved : null;
  const opened=new Set(read?.opened||[]);
  const sales=sellerReceipts(data);
  const fresh=sales.filter(s=>s.id>(read?.through||0) && !opened.has(s.id));
  // A settled auction has both a receipt and a generic sale notice. Show the richer one.
  const notices=(data.notices||[]).filter(n=>{
    if(n.message!=='Your card sold')return true;
    const lot=data.auctions?.find(a=>a.id===n.lot && a.mine && a.closed);
    return !lot || !sales.some(s=>s.serial===lot.serial && s.price===lot.price && Date.parse(s.sold_at)>=Date.parse(lot.ends));
  });
  const through=noticeThrough(data.profile);
  const messages=notices.map(n=>!n.seen&&n.id<=through?{...n,seen:true}:n);
  const unread=messages.filter(n=>!n.seen).length+fresh.length;
  const {wanted,hunts,wishes,targets}=listingAlerts(data);
  const known=new Set(read?.matches||[]);
  const newWanted=wishes.filter(key=>!known.has(key)).length;
  const newHunts=targets.filter(key=>!known.has(key)).length;
  return {sales,fresh,notices:messages,unread,wanted,hunts,matches:[...wishes,...targets],newWanted,newHunts};
}
let activity=0, requests=0, newRequests=0, latestSocialCheck=0, sender, needsName=false, later=false;
function identityPrompt(){
  const target=document.querySelector('[data-collector-setup]');
  if(!target)return;
  target.hidden=!needsName||later||!window.OddAccount?.signedIn;
  if(!target.hidden){
    const text=node('div');
    text.append(node('strong','What should friends call you?'),node('small','Choose a public name and picture for requests and trades.'));
    target.replaceChildren(text,btn('Choose a name',()=>{location.hash='friends/me';}),
      btn('Later',()=>{later=true;target.hidden=true;}));
  }
}
function forgetMarket(){snapshot=pending=null;freshUntil=0;}
window.addEventListener('wiki:case',forgetMarket);
window.addEventListener('wiki:identity',()=>{
  latestSocialCheck++;needsName=false;identityPrompt();forgetMarket();checkFriends();
});
window.addEventListener('atlas:market',({detail})=>{
  if(detail?.profile&&window.WikiIdentity){
    needsName=!WikiIdentity.named(detail.profiles?.[detail.profile]);
    identityPrompt();
  }
});
async function checkFriends(readProfile){
  if(!window.WikiSocial||!window.OddAccount?.signedIn||document.hidden)return;
  const turn=++latestSocialCheck;
  let hasUpdates=activity||newRequests;
  try{
    const data=await WikiSocial.call('summary');
    const {incoming=0,unread=0}=data;
    hasUpdates=incoming||unread;
    if(turn!==latestSocialCheck)return;
    if(typeof data.needsName==='boolean'){needsName=data.needsName;identityPrompt();}
    const profile=readProfile||snapshot?.profile;
    const key='wikitcg.requests.seen.'+OddAccount.storageKey;
    let known=[];
    try{
      const stored=JSON.parse(localStorage.getItem(key));
      if(Array.isArray(stored))known=stored;
    }catch{}
    let pending=incoming,updates=unread;
    // Requests are actionable even after the bell has been cleared. Never accept or
    // dismiss one here. Compare sender IDs so a replacement request still counts.
    if((incoming&&(readProfile||known.length))||(readProfile&&unread)){
      const home=await WikiSocial.call('home');
      if(turn!==latestSocialCheck)return;
      if(profile&&home.me?.id!==profile)throw Error('Profile changed.');
      const ids=home.incoming.map(person=>person.id);
      if(readProfile){
        const through=Math.max(0,...home.events.map(event=>Number(event.id)));
        if(unread&&through)await WikiSocial.call('seen',{through});
        updates=0;
        if(ids.length||known.length)localStorage.setItem(key,JSON.stringify(ids));
        known=ids;
      }
      pending=ids.filter(id=>!known.includes(id)).length;
    }else if(!incoming&&known.length)localStorage.removeItem(key);
    if(turn!==latestSocialCheck)return;
    requests=incoming;newRequests=pending;activity=updates;sender=data.sender;
    updateBell(snapshot||{sales:[],notices:[],listings:[]});
    for(const b of document.querySelectorAll('[data-friend-alerts]'))updateFriendButton(b);
  }catch{
    // An unavailable Friends service must not block market notifications.
    if(readProfile&&hasUpdates)throw Error('Friend updates could not be marked read.');
  }
}
function friendLabel(){
  if(requests&&sender?.code){
    const label=window.WikiIdentity?.label(sender)||'Collector';
    return 'Friend request from '+label+' · #'+sender.code.toUpperCase()+(requests>1?' and '+(requests-1)+' more':'');
  }
  if(requests)return 'Friends · '+requests+(requests===1?' request':' requests');
  return 'Friends'+(activity?' · '+activity+' new':'');
}
function updateFriendButton(button){
  button.textContent=friendLabel();
  button.classList.toggle('mx-request',requests>0);
}
const pollFriends=()=>checkFriends();
window.addEventListener('wiki:friends',pollFriends);
function updateBell(data){
  const bell=document.querySelector('#auction-bell');
  if(!bell)return;
  const {unread,newWanted,newHunts,notices}=inboxFor(data);
  const socialCount=activity+newRequests;
  const count=unread+newWanted+socialCount+newHunts;
  const trades=notices.filter(n=>!n.seen && /^Private /.test(n.message)).length;
  window.WikiFriends?.badge({friends:requests,activity,trades});
  const pickups=auctionPickups(data).length;
  // A pickup is still actionable after its notice was read. Don't count it twice.
  bell.toggleAttribute('data-pickup',pickups>0);
  bell.title=pickups?'Auction cards ready · '+pickups:'Notifications · 115 honors Wikipedia’s January 15 birthday';
  bell.querySelector('span').textContent=count ? (count>115?'115+':String(count)) : '';
  bell.setAttribute('aria-label','Notifications'+(unread?', '+unread+' unread':'')+
    (pickups?', '+pickups+' auction '+(pickups===1?'card':'cards')+' ready':'')+
    (newHunts?', '+newHunts+' final card alerts':'')+(newWanted?', '+newWanted+' wishlist listings':'')+(socialCount?', '+socialCount+' friend updates':''));
}
function markSalesRead(profile,id,single=false,matches){
  if(!profile||(!id&&!matches))return;
  const saved=e().campaignTransaction(state=>{
    const club=state.story.club??={};
    const previous=club.salesRead?.profile===profile ? club.salesRead : {};
    const through=Math.max(previous.through||0,single?0:id);
    const opened=new Set((previous.opened||[]).filter(n=>n>through));
    if(single && id>through)opened.add(id);
    club.salesRead={profile,through,opened:[...opened],matches:matches??previous.matches??[]};
    return true;
  });
  if(!saved)throw Error('Could not save the read status. Please try again.');
  if(snapshot)updateBell(snapshot);
}
// The notice ID sequence is independent of sales. Hold the exact opening
// watermark while saving, including across fast closes, reopens and stale polls.
async function markNoticesRead(profile,until){
  if(!until)return;
  if(until<=noticeThrough(profile))return noticeRead.saving;
  if(noticeRead?.saving){
    await noticeRead.saving;
    return markNoticesRead(profile,until);
  }
  const previous=noticeRead;
  const cursor=noticeRead={profile,until};
  if(snapshot)updateBell(snapshot);
  try{
    cursor.saving=window.OddAccount.trade('seen',{until});
    await cursor.saving;
  }catch(error){
    noticeRead=previous;
    if(snapshot)updateBell(snapshot);
    throw error;
  }finally{cursor.saving=null;}
}
for(const event of ['atlas:restored','wiki:hunt','atlas:filing'])window.addEventListener(event,()=>{if(snapshot)updateBell(snapshot);});
let lastHuntAlerts='';
window.addEventListener('atlas:ledger',()=>{
  const next=JSON.stringify(e().state.story.huntAlerts||[]);
  if(next!==lastHuntAlerts&&snapshot)updateBell(snapshot);
  lastHuntAlerts=next;
});
const automatic='Sales and refunds deposit automatically';
let depositText=automatic;
function depositLabel(){
  const label=node('small',depositText,'mx-deposit');
  label.setAttribute('role','status');
  return label;
}
function showDeposit(text){
  depositText=text;
  for(const label of document.querySelectorAll('.mx-deposit'))label.textContent=text;
}
window.addEventListener('atlas:deposited',()=>showDeposit(automatic));
window.addEventListener('atlas:deposit-pending',()=>showDeposit('Deposit pending · retries automatically'));
function cachedBook(){return snapshot && Date.now()<freshUntil ? snapshot : null;}
function book(allowCached = false) {
  if (pending) return pending;
  if (allowCached && cachedBook()) return Promise.resolve(snapshot);
  const request = fetch('/api/odd-market', {credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(12000)})
    .then(async response => {
      if (!response.ok) throw Error('Could not load current listings.');
      const data = await response.json();
      if (!Array.isArray(data.listings)) throw Error('Could not load current listings.');
      if (pending !== request) return book(true);
      floors = data.floors || {};
      available = true;
      snapshot = data;
      updateBell(data);
      freshUntil = Date.now() + 30000;
      showDeposit(data.proceeds>0 ? 'Auto-deposit pending · '+ex().cash(data.proceeds) : automatic);
      window.dispatchEvent(new CustomEvent('atlas:market',{detail:data}));
      return data;
    }).finally(() => { if (pending === request) pending = null; });
  pending = request;
  return request;
}
function unit(card,finish){return ex().buyback(ex().price(card,finish),floors[card.id+'/'+finish]);}
function processLabel(id,finish,grade,serial){const name=window.WikiPrintTreatment(id,finish,grade,serial);return name?' · '+name:'';}
function rankList(parent,grades,id,finish){if(!grades?.length)return;const serials=e().state.collection[id]?.serials?.[finish]||[];const nums=grades.map((grade,i)=>({grade,serial:serials[i]})).sort((a,b)=>a.grade-b.grade);
 const info=node('details',null,'print-ranks'),summary=node('summary',nums.length===1?'Print condition · '+fmt(nums[0].grade):'Compare '+nums.length+' copies · lowest float first');info.append(summary,node('div','Lower floats are better. Copies are compared within this finish.'));
 const ol=node('ol');let start=0;const more=btn('More copies',page);
 function page(){for(const {grade,serial} of nums.slice(start,start+100)){
   const li=node('li',fmt(grade)+processLabel(id,finish,grade,serial)+(grade===nums[0].grade?' · Personal best':''));
   if(serial)li.append(window.WikiFavorites.star(serial,fmt(grade)));ol.append(li);
 }start+=100;more.hidden=start>=nums.length;}
 page();info.append(ol,more);parent.append(info);}
async function bulk(policy,items){
 if(!window.OddAccount?.signedIn){try{await book();}catch{if(available||navigator.onLine)throw Error('Current prices are unavailable. Try again.');}
  if(items.some(i=>unit(i.card,i.finish)!==i.unit))throw Error('Prices changed. Review your sale again.');return e().sell(policy,items);}
 const copies=[],guard=window.WikiBinderSales.locks();
 for(const row of items){const c=e().state.collection[row.id];
  if(!c||c[row.finish]!==row.count)throw Error('Your binder changed. Review this sale again.');
  const best=ex().finishes.find(f=>c[f]>0);
  const chosen=ex().eligibleCopies(c,row.finish,policy!=='best'||row.finish===best,guard.locked).slice(0,row.quantity);
  if(chosen.length!==row.quantity||chosen.some((x,i)=>x.serial!==row.copies[i]?.serial))throw Error('Your binder changed. Review this sale again.');
  copies.push(...chosen.map(x=>({subject:row.id,finish:row.finish,serial:x.serial,quote:row.unit})));
 }
 return (await window.OddAccount.trade('bulk',{policy,copies})).cash;
}
function matchesBounty(b,c,data){
 return !b.filled && Date.parse(b.expires)>Date.now() && b.subject===c.subject && b.finish===c.finish &&
   Number.isInteger(c.grade) && c.grade<b.maxGrade && (!b.stamp||c.serial.slice(20)==='z'+b.stamp) &&
   (!b.originalOnly||!(data.sales||[]).some(s=>s.serial===c.serial));
}
function revealBounty(pull){
 const host=node('span'),c={subject:pull.id,finish:pull.finish,serial:pull.serial,grade:pull.condition};
 book(true).then(data=>{
   const b=(data.bounties||[]).find(b=>matchesBounty(b,c,data));
   if(b)host.append(btn(b.dealer+' offers '+ex().cash(b.amount)+' · View bounty',()=>open(null,null,false,undefined,c,'bounties')));
 }).catch(()=>{});return host;
}
// The deck finder also opens without a return-to-binder callback. Its card
// still carries the pocket requirements, including the allowed print stamps.
function fitsFinder(card,copy){
 if(card?.bounty)return !card.bounty.originalOnly&&matchesBounty(card.bounty,copy,{});
 if(card?.request){
   const {stamp,treatment}=card.request;
   return card.id===copy.subject && card.finish===copy.finish &&
     (!stamp||copy.serial.slice(20)==='z'+stamp) &&
     (treatment===undefined||window.WikiPrintTreatment(copy.subject,copy.finish,copy.grade,copy.serial)===treatment);
 }
 return card?.id===copy.subject && (!card.editionKeys||
   window.WikiFiling.accepts({edition:true},card,copy));
}
function requestable(card){
 return card && !card.bounty && !card.request && !card.campaignFinish && !card.campaignCompanion &&
   !['story','mastery'].includes(card.source) && (!card.editionKeys ||
     window.WikiSpecialPrints.pool(card).some(opt=>card.editionKeys.includes(opt.key)));
}
function canPost(book){
 return window.OddAccount?.signedIn && Array.isArray(book.offers) &&
   book.offers.filter(o=>o.mine&&!o.ready).length<e().gear.offerSlots(e().state.packsOpened);
}
function open(onClose,initialCard,settings=false,choosePack=id=>window.WikiOpenShop(id),initialPrint=null,startMode=null,{onListed,origin,visit={},resumeSell}={}){
 // Finder, seller, and notification dialogs keep their own return paths.
 const storefront=window.OddStore;
 const shopping=storefront&&!origin&&!startMode&&!initialCard&&!initialPrint&&!settings&&!onClose;
 const saved=shopping?visit.market:null;
 const protection=window.WikiBinderSales;
 const sourcePrint=initialPrint;
 const d=node('dialog',null,'guide-dlg counter-dlg collector-market-room');d.setAttribute('closedby','any');
 const head=node('header',null,'mx-mast'),brand=node('div',null,'mx-brand'),wallet=node('div',null,'mx-wallet');
 const section=node('section',null,'guide-inner'),status=node('p',startMode==='alerts'?'Loading notifications…':'Loading listings…','mx-status');
 status.setAttribute('role','status');
 const heading=node('h1');
 brand.append(heading);
 const balance=node('strong');wallet.append(node('span','Game cash'),balance);
 const close=btn('×',()=>d.close());close.className='store-close';close.setAttribute('aria-label','Close');
 head.append(brand,wallet,close);
 const rail=node('div',null,'mx-rail'),tools=node('nav',null,'exchange-stations');
 tools.setAttribute('aria-label','Trading');
 let purchased=false;
 let mode=resumeSell?.mode||startMode|| (initialPrint?'list':settings?'settings':'buy'), data=null, generation=0, working=false;
 // The bell opens an inbox. Keep marketplace navigation for alerts reached via More.
 function updateHeader(){
   const inbox=startMode==='alerts'&&mode==='alerts';
   heading.textContent=inbox?'Notifications':shopping?'Shop':'Card Marketplace';
   d.setAttribute('aria-label',inbox?'Notifications':'Card marketplace');
   d.classList.toggle('mx-inbox',inbox);
   rail.hidden=wallet.hidden=inbox;
   return inbox;
 }
 let {search=initialCard?.title||'',order='price',finish='',onlyMissing=false,affordable=false,sellerType='',
   marketPages=1,filtersOpen=false}=saved||{};
 let binderQuery='',binderPages=1,draft,mineSection='active',updateShelf,lastPick;
 if(shopping){
   head.classList.add('shop-mast');
   brand.insertAdjacentHTML('afterend',storefront.switcher(true));
   const market=head.querySelector('[data-store-market]');
   market.autofocus=true;
   market.onclick=()=>{if(!working){if(mode!=='buy'||!section.querySelector('.mx-query'))navigate('buy');else d.scrollTop=0;}};
   head.querySelector('[data-store-boosters]').onclick=()=>{
     if(working)return;
     if(mode==='buy')visit.market={search,order,finish,onlyMissing,affordable,sellerType,marketPages,filtersOpen,
       scroll:section.querySelector('.mx-query')?d.scrollTop:resultPosition?.y||0};
     storefront.remember('boosters');
     window.AtlasFeedback?.play('browse');
     d.close();
     window.WikiOpenShop(undefined,undefined,visit);
   };
 }
 let alertPane='sales',saleLimit=24,loadNext=null,salesBack='mine';
 const inboxFilters={order:'new',q:'',recent:false,days:'all'};
 let visitAlerts,salesDay;
 const readStatus=node('div',null,'mx-read-status');
 readStatus.setAttribute('role','status');
 const report={group:'card',rank:'count',order:'new',days:'all',buyer:'all',q:'',recent:false,limit:24,detail:null,metric:'earned'};
 function openSales(from){
   salesBack=from;
   if(from==='alerts')Object.assign(report,inboxFilters,{buyer:'all',limit:24});
   else report.recent=false;
   report.detail=null;
   navigate('sales');
 }
 // Restore the original result (including the rare-print carousel) after inspection.
 let resultPosition,tradeOffer,tradeBack;
 function rememberResult(button){
   resultPosition={y:d.scrollTop,top:button.getBoundingClientRect().top,x:section.querySelector('.mx-cabinet-rail')?.scrollLeft||0,
     index:[...section.querySelectorAll('.mx-cover,.mx-cabinet-print,.mx-featured-lot')].indexOf(button)};
 }
 function returnToResults(){
   paint();
   restoreResults();
 }
 function restoreResults(position=resultPosition){
   if(!position){focusPanel();return;}
   const carousel=section.querySelector('.mx-cabinet-rail');
   if(carousel)carousel.scrollLeft=position.x;
   const {y,index,top}=position;
   const items=section.querySelectorAll('.mx-cover,.mx-cabinet-print,.mx-featured-lot');
   const target=position.lucky?section.querySelector('[data-lucky]'):items[Math.min(index,items.length-1)];
   function align(){
     // A new sale confirmation above the grid can change the row's absolute offset.
     if(mode==='list' && target)d.scrollTop+=target.getBoundingClientRect().top-top;
     else d.scrollTop=y;
   }
   align();
   target?.focus({preventScroll:true});
   // Cached price strips may add a line after the cards have been inserted.
   if(target)requestAnimationFrame(()=>{if(target.isConnected)align();});
 }
 const cards=new Map(window.ODD_CARDS.map(c=>[c.id,c]));
 const extra=node('details',null,'game-menu mx-more'),summary=node('summary','More'),sheet=node('div',null,'menu-sheet');
 const profileButton=btn('Seller profile',()=>navigate('profile'));
 const editButton=btn('Profile settings',()=>navigate('settings'));
 extra.append(summary,sheet);
 function navigate(next,requested){
   if(working)return;
   if(!['list','bulkList','mine'].includes(next))tradeOffer=tradeBack=null;
   // A suggested print on the Trades page has no originating listing.
   else if(requested&&!tradeOffer)tradeOffer={target:requested,profile:data.profile};
   resultPosition=null;filtersOpen=false;
   if(mode!==next){search=next==='buy'?(initialCard?.title||''):'';finish='';marketPages=1;}
   mode=next;status.textContent='';paint();focusPanel();
 }
 for(const [id,label] of [['buy','Browse'],['auctions','Auctions'],['list','Sell'],['mine','My listings']]){
   const b=btn(label,()=>navigate(id));b.dataset.mode=id;tools.append(b);
 }
 const bounty=btn('Collector bounties',()=>navigate('bounties')),alerts=btn('Market alerts',()=>{
   if(working)return;
   visitAlerts=null;
   inboxFilters.recent=false;
   navigate('alerts');
 });
 const offersButton=btn('Standing offers',()=>{
   // A filtered market opened from an offer is already above that board.
   if(initialCard?.request?.returnToOffer){d.close();initialCard.request.returnToOffer();}
   else navigate('offers');
 }),tradesButton=btn('Trades',()=>navigate('trades'));
 tradesButton.hidden=bounty.hidden=true;
 sheet.append(tradesButton,offersButton,bounty,alerts,btn('Bulk sell',()=>window.OddCounter.open('sale',()=>refresh())),
   node('hr'),btn('Find packs for a binder',()=>window.OddCatalogBrowser.findDeckPacks(e(),goPack)),
   btn('Find a specific card',()=>window.OddCatalogBrowser.open(e(),goPack,'index')),
   node('hr'),profileButton,editButton);
 function goPack(id){d.addEventListener('close',()=>choosePack(id),{once:true});d.close();}
 rail.append(tools,extra);d.append(head,rail,status,section);updateHeader();document.body.append(d);d.showModal();
 function signIn(){const a=node('a','Sign in to your player account','btn btn-light');a.href='./player/?from=marketplace';return a;}
 function openProfile(editing){
   mode=editing?'settings':'profile';
   if(data?.profile){profile(data.profile,editing);return;}
   section.replaceChildren(node('h2',editing?'Profile settings':'My seller profile'));
   if(window.OddAccount?.signedIn){section.append(node('p','Your seller profile is unavailable.'),btn('Reload profile',()=>refresh()));}
   else{section.append(node('p','Sign in to choose your seller name, upload a profile picture and showcase cards from your collection.'),signIn());}
 }
 async function refresh(message,useCached=false){
   const turn=++generation;
   if(mode==='alerts'&&!window.OddAccount?.signedIn){status.textContent='';paint();return;}
   try{const next=await book(useCached);if(turn!==generation||!d.open)return;data=next;status.textContent=message||'';
     tradesButton.hidden=!Array.isArray(data.swaps);
     bounty.hidden=!Array.isArray(data.bounties);
     const avatar=data.profiles?.[data.profile]?.avatar;
     profileButton.replaceChildren();
     if(avatar){const img=node('img');img.src=avatar;img.alt='';profileButton.append(img);}
     profileButton.append('My seller profile');
   }catch(err){if(turn!==generation||!d.open)return;data=null;status.textContent=[message,mode==='alerts'?'Could not load notifications.':err.message].filter(Boolean).join(' ');}
   // Check the live seller before bringing back any in-progress asks.
   const resume=data&&resumeSell?.mode===mode&&resumeSell.profile===data.profile?resumeSell:null;
   if(data)resumeSell=null;
   if(resume)({binderQuery,binderPages,draft,tradeOffer}=resume);
   if(data&&tradeOffer&&tradeOffer.profile!==data.profile)tradeOffer=tradeBack=null;
   paint();
   if(resume){
     if(resume.keepOpen)section.querySelector('.mx-sell-keep')?.setAttribute('open','');
     d.scrollTop=resume.scroll;
     section.querySelector('input[type=search]')?.focus({preventScroll:true});
   }
 }
 // The first listing for each seller supplies the same fallback as Array.find.
 // Rebuild only when the listing snapshot changes (refresh, sale, new book).
 let indexedListings, firstDealerBySeller;
 function sellerName(id){
   const name=data.profiles?.[id]?.name;
   if(name)return name;
   if(indexedListings!==data.listings){
     indexedListings=data.listings;
     firstDealerBySeller=new Map();
     for(const l of indexedListings)if(!firstDealerBySeller.has(l.seller))firstDealerBySeller.set(l.seller,l.dealer);
   }
   return firstDealerBySeller.get(id)||'Collector '+id.slice(0,6);
 }
 function profile(id,editing=false,back,pages=1){
   const info=data.profiles?.[id]||{}, own=id===data.profile;
   section.replaceChildren(back?btn('Back to listing',back):btn('Back to listings',()=>navigate('buy')),node('h2',sellerName(id)));
   const badge=node('span',null,'mx-badge');
   if(info.avatar){const img=node('img');img.src=info.avatar;img.alt='Seller profile picture';badge.append(img);}
   else badge.append(node('span',sellerName(id).split(/\s+/).slice(0,2).map(w=>w[0]).join('')));
   section.querySelector('h2').prepend(badge);
   if(own&&!editing&&window.OddAccount?.signedIn){
     const sold=sellerReceipts(data);
     const summary=node('div',null,'mx-sale-summary');
     summary.append(node('strong',sold.length.toLocaleString()+' sold · '+ex().cash(sold.reduce((sum,s)=>sum+s.price,0))),btn('My sales',()=>openSales('profile')));
     section.append(summary);
   }
   const stats=info.stats||{};
   if(data.profiles?.[id] && !editing)section.append(btn('Collector profile',()=>window.WikiFriends.open(id)));
   if(stats.museum)window.WikiMuseum.visitLink(section,id);
   window.AtlasClub.profile(section,stats.exhibits);
   if(stats.packs!=null)section.append(facts([['Packs opened',stats.packs],['Cards owned',stats.total],['Decks completed',stats.completed||0]]));
   const counts={Pulled:stats.pulls||{},Bought:{},Sold:{}};
   for(const sale of data.sales||[]){
     const printName=edition(sale);
     for(const [key,who] of [['Bought',sale.buyer],['Sold',sale.seller]])if(who===id)counts[key][printName]=(counts[key][printName]||0)+1;
   }
   for(const [label,values] of Object.entries(counts))if(Object.keys(values).length)section.append(node('p',label+' since tracking began · '+Object.entries(values).map(([k,n])=>n+' '+k).join(', ')));
   const allDecks=[...window.OddCatalogBrowser.collectingDecks(),...window.OACampaignCollection.rewardDecks];
   for(const key of info.deckPins||[]){const deck=allDecks.find(d=>d.rewardKey===key);if(deck)section.append(node('p','Featured deck · '+deck.title));}
   const pins=(data.showcase||[]).filter(c=>c.seller===id);
   const capacity=e().gear.caseSize(own?Object.keys(e().state.wallet.deckHonors||{}).length:stats.completed||0);
   if(own&&!editing)section.append(btn('Edit seller profile',()=>navigate('settings')));
   if(own&&editing){
     section.append(node('h3','Profile settings'));
     const deckPins=new Set(info.deckPins||[]);
     const deckPicker=node('fieldset');deckPicker.append(node('legend','Feature completed decks'));
     for(const deck of allDecks.filter(d=>e().state.wallet.deckHonors?.[d.rewardKey])){const label=node('label'),check=node('input');check.type='checkbox';check.checked=deckPins.has(deck.rewardKey);check.onchange=()=>check.checked?deckPins.add(deck.rewardKey):deckPins.delete(deck.rewardKey);label.append(check,deck.title);deckPicker.append(label);}
     if(deckPicker.childElementCount>1)section.append(deckPicker);
     const name=node('input');name.placeholder='Public seller name';name.value=window.WikiIdentity&&!WikiIdentity.named(info)?'':info.name||'';name.maxLength=40;
     const file=node('input');file.type='file';file.accept='image/*';file.setAttribute('aria-label','Profile picture');
     const nameLabel=node('label','Public seller name'),fileLabel=node('label','Profile picture');
     nameLabel.append(name);fileLabel.append(file);
     section.append(node('p','Your display name and picture also appear in Friends. Choose a name people recognize.'),nameLabel,fileLabel,btn('Save public profile',async()=>{
       if(working)return;working=true;
       try{
         const reason=window.WikiIdentity?.validate(name.value);
         if(reason){name.focus();throw Error(reason);}
         const current=await book(false);
         if(current.profile!==id)throw Error('Your account changed. Reopen your profile.');
         const previous=current.profiles?.[id]||{};
         if((previous.name||'')!==(info.name||'')||(previous.avatar||'')!==(info.avatar||''))throw Error('Your profile changed. Reopen settings to see the latest version.');
         let avatar=info.avatar||'';
         if(file.files[0]){const bmp=await createImageBitmap(file.files[0]);const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
           const side=Math.min(bmp.width,bmp.height);canvas.getContext('2d').drawImage(bmp,(bmp.width-side)/2,(bmp.height-side)/2,side,side,0,0,96,96);bmp.close();avatar=canvas.toDataURL('image/jpeg',0.75);}
         await window.OddAccount.trade('profile',{name:window.WikiIdentity?.clean(name.value)||name.value,avatar,deckPins:[...deckPins]});mode='profile';await refresh('Public profile saved.');
       }catch(err){status.textContent=err.message;}finally{working=false;}
     }));
   }
   // Keep unsaved name, photo and deck edits intact while choosing prints.
   const display=node('div');section.append(display);
   function renderCase(shown){
     display.replaceChildren();
     if(own&&editing){
       display.append(node('p','Complete three decks for each additional three spaces, up to twelve.'));
       display.append(btn('Pin a card',()=>{
         if(working)return;
         const picker=window.WikiFriends.open(null,null,'pin');
         picker.addEventListener('case-update',({detail})=>{
           if(!d.open||!display.isConnected)return;
           data={...data,showcase:[...(data.showcase||[]).filter(c=>c.seller!==id),...detail.map(c=>({...c,seller:id}))]};
           renderCase(detail);
         });
       }));
       for(const c of shown)display.append(btn('Unpin '+(cards.get(c.subject)?.title||c.subject)+' · '+fmt(c.grade),async()=>{
         if(working)return;working=true;
         try{
           await window.WikiSocial.setPin(c,false);
           const next=await window.WikiSocial.call('profile',{id});
           if(!display.isConnected)return;
           data={...data,showcase:[...(data.showcase||[]).filter(x=>x.seller!==id),...next.pins.map(x=>({...x,seller:id}))]};
           renderCase(next.pins);status.textContent='Showcase updated.';
         }
         catch(err){status.textContent=err.message;}finally{working=false;}
       }));
     }
     display.append(node('h3','Collector’s display case · '+shown.length+' / '+Math.max(capacity,shown.length)));
     if(shown.length){
       const prices=c=>window.WikiMarketHistory.prices(cards.get(c.subject),c.finish,c.serial);
       display.append(window.WikiInspectCard.showcase(shown,c=>window.WikiInspectCard.open(shown,c,'Display case',prices)));
     }else display.append(node('p','No showcased prints yet.','mx-empty'));
   }
   renderCase(pins);
   section.append(node('h3','For sale'),nestedListings(data.listings.filter(l=>l.seller===id),n=>profile(id,editing,back,n),pages));

 }
 function edition(copy){return window.WikiPrintTreatment(copy.subject,copy.finish,copy.grade,copy.serial)||copy.finish;}
 function face(copy){
   const stage=node('div',null,'mx-stage'),card=window.OddBinder.cardFace(copy.subject,copy.finish,{condition:copy.grade,serial:copy.serial,interactive:false,compact:true});
   stage.append(card);return stage;
 }
 // Trade and offer previews have their own controls below the art. Inspection
 // must never submit a trade or change the print selected for sale.
 function inspectFace(copy){
   const label=copy.preview?'Edition preview':'Print details';
   const view=window.WikiInspectCard.trigger(face(copy),[copy],copy,label);
   view.classList.add('mx-inspect');
   view.append(node('span','View in 3D'));
   return view;
 }
 function previewSelection(cell,select,copies){
   function sync(){
     const chosen=copies.find(c=>c.serial===select.value);
     if(chosen)cell.querySelector('.mx-inspect').replaceWith(inspectFace(chosen));
   }
   select.addEventListener('change',sync);
   sync();
 }
 function titleOf(copy){return cards.get(copy.subject)?.title||copy.subject;}
 function focusPanel(){
   const target=section.querySelector('h2,h3')||heading;
   d.scrollTop=0;target.tabIndex=-1;target.focus({preventScroll:true});
 }
 function shelf(items,draw,empty,pages=1,onMore){
   const list=node('div',null,'mx-gallery');
   if(!items.length){list.append(node('p',empty,'mx-empty'));return list;}
   let cursor=0;const more=btn('Show more cards',()=>{onMore?.();append(24,true);});
   function append(count,focus=false){
     more.remove();const start=cursor;
     for(const item of items.slice(start,start+count)){list.append(draw(item));cursor++;}
     if(cursor<items.length)list.append(more);
     if(focus)list.children[start]?.querySelector('button')?.focus({preventScroll:true});
   }
   append(24*pages);return list;
 }
 function tile(copy,detail,action,click){
   const item=node('article',null,'mx-tile'),caption=node('div',null,'mx-caption');
   const preview=btn('',()=>{
     if(!section.querySelector('.mx-print-choice'))rememberResult(preview);
     click();
   });preview.className='mx-cover';preview.setAttribute('aria-label',action+' · '+titleOf(copy));preview.append(face(copy));
   const heading=node('h3',titleOf(copy));
   caption.append(heading,node('span',detail),window.WikiMarketHistory.prices(cards.get(copy.subject),copy.finish,copy.serial));
   if(action!=='View listing')caption.append(node('span',action,'mx-next'));
   item.append(preview,caption);return item;
 }
 function facts(rows){
   const box=node('dl',null,'mx-facts');
   for(const [label,value] of rows){const row=node('div');row.append(node('dt',label),node('dd',value));box.append(row);}
   return box;
 }
 function listingEdition(c){return [...new Set([c.finish,edition(c)])].join(' · ');}
 function detailLayout(copy,back){
   const panel=node('div',null,'mx-detail'),notes=node('div',null,'mx-notes');
   notes.append(node('h2',titleOf(copy)),node('p',listingEdition(copy),'mx-edition'),
     facts([['Rarity',cards.get(copy.subject)?.rarity||'Unclassified'],['Float',fmt(copy.grade)],['Print ID','…'+copy.serial.slice(-8)]]));
   notes.append(window.WikiMarketHistory.prices(cards.get(copy.subject),copy.finish,copy.serial));
   const stage=node('div',null,'mx-stage mx-inspector');
   stage.append(window.WikiInspectCard.stage(copy));
   panel.append(stage,notes);section.replaceChildren(btn('← Back',back),panel);focusPanel();return notes;
 }
 function listingTile(l,back=returnToResults){
   const item=tile(l,listingEdition(l),'View listing',()=>listing(l,back));
   const caption=item.querySelector('.mx-caption');
   const ticket=node('div',null,'mx-ticket');
   ticket.append(caption.querySelector('h3'),node('strong',ex().cash(l.ask)));
   caption.querySelector('span').append(node('span','Float '+fmt(l.grade),'mx-grade'));
   caption.prepend(ticket);
   caption.insertBefore(node('small',l.mine?'Your listing':l.dealer||(l.seller?sellerName(l.seller):'Collector'),'mx-seller'),caption.querySelector('.mh-prices'));
   item.querySelector('.mx-cover').setAttribute('aria-label','View listing · '+titleOf(l)+' · '+listingEdition(l)+' · '+ex().cash(l.ask));
   return item;
 }
 // A trip to the counter or to Sell may refresh the book while a listing is
 // open. Rebuild its previous comparison from the current book in the same order.
 function currentListing(target){
   return data.listings.find(l=>l.serial===target.serial&&l.seller===target.seller&&l.subject===target.subject&&
     l.finish===target.finish&&!!l.mine===!!target.mine&&(!l.expires_at||Date.parse(l.expires_at)>Date.now()));
 }
 function restoreComparison(parent,position){
   resultPosition=parent.outer;
   const live=new Map(data.listings.map(c=>[c.serial,c]));
   const copies=parent.serials.map(id=>live.get(id)).filter(Boolean);
   if(!copies.length){returnToResults();return;}
   compareCopies(copies,parent.pages);
   restoreResults(position);
 }
 // A comparison or a seller's shelf has its own page and scroll position.
 // Leave the outer result (including its carousel position) intact.
 function nestedListings(items,redraw,pages,comparing=false){
   const outer=resultPosition;
   function back(){
     const here=resultPosition;
     if(comparing)return restoreComparison(back.context(),here);
     resultPosition=outer;
     redraw(pages);
     restoreResults(here);
   }
   back.context=()=>({outer,pages,serials:comparing?items.map(c=>c.serial):null});
   return shelf(items,l=>listingTile(l,back),'No active listings.',pages,()=>pages++);
 }
 function compareCopies(copies,pages=1){
   section.replaceChildren(btn('← Back to results',returnToResults),node('h2',titleOf(copies[0])),
     nestedListings(copies,null,pages,true));
   focusPanel();
 }
 function comparison(c){
   const same=x=>x.subject===c.subject&&x.finish===c.finish&&edition(x)===edition(c);
   const asks=data.listings.filter(x=>same(x)&&x.serial!==c.serial&&!x.mine).map(x=>x.ask);
   const last=(data.sales||[]).find(x=>same(x));
   return {floor:asks.length?Math.min(...asks):null,last};
 }
 // Keep the inspected print and its parent view under the counter. Neither
 // a dealer price nor a live bid is reserved while the player earns cash.
 function fundingOptions(copy,gap,auction,back){
   const panel=node('div',null,'mx-funding');
   const owner=data.profile;
   const noun=auction?'auction':'listing';
   let challenge='daily',goal,challengeLabel='View challenges';
   for(const scope of ex().cadences){
     const period=e().fieldwork(scope);
     const hunt=ex().goalsFor(scope,period).find(g=>g.key==='readingList'&&g.cash>=gap);
     if(!hunt||period.claimed.includes(hunt.key))continue;
     challenge=scope;goal='readingList';
     const ready=ex().progress(period,hunt)>=hunt.n;
     challengeLabel=ready?'View reward':hunt.cryptic?'Open riddles':'Open card hunt';
     const label=scope[0].toUpperCase()+scope.slice(1);
     panel.append(node('small','In Challenges → '+label+', '+(ready?'claim your card hunt reward':
       hunt.cryptic?'solve the 12 Archive riddles':'find '+hunt.n+' cards in '+hunt.deck)+' for '+ex().cash(hunt.cash)+'.'));
     break;
   }
   function earn(label,tab,initial){
     const action=btn(label,()=>{
       const scroll=d.scrollTop;
       window.OddCounter.open(tab,()=>resume(action,scroll),initial,'Back to '+noun);
     });
     action.dataset.marketEarn=tab;
     panel.append(action);
   }
   earn(challengeLabel,challenge,goal);
   earn('Sell extra cards','sale');
   async function resume(action,scroll){
     if(!d.open||!panel.isConnected)return;
     const turn=++generation;
     const valid=()=>turn===generation&&d.open&&panel.isConnected;
     const message=node('small','Checking the '+noun+'…');
     message.setAttribute('role','status');
     panel.replaceChildren(message);
     balance.textContent=ex().cash(e().state.wallet.cents);
     let fresh;
     try{fresh=await book();}
     catch{
       if(valid()){
         message.textContent='Could not check the '+noun+'.';
         const retry=btn('Try again',()=>resume(action,scroll));
         panel.append(retry);retry.focus();
       }
       return;
     }
     if(!valid())return;
     data=fresh;
     if(!window.OddAccount.signedIn||fresh.profile!==owner){d.close();return;}
     const match=auction?(fresh.auctions||[]).find(l=>l.id===copy.id&&l.serial===copy.serial):
       currentListing(copy);
     if(!match||match.subject!==copy.subject||match.finish!==copy.finish){
       resultPosition=back.context?.()?.outer||resultPosition;
       returnToResults();
       status.textContent='This '+noun+' is no longer available.';
       return;
     }
     if(auction)lotPage(match);
     else listing(match,back);
     d.scrollTop=scroll;
     const target=section.querySelector('[data-market-earn="'+action.dataset.marketEarn+'"]')||
       section.querySelector('.mx-funding button,.mx-ask button:not(:disabled),.mx-offer input');
     target?.focus({preventScroll:true});
     if(auction?match.price!==copy.price:match.ask!==copy.ask)
       status.textContent=auction?'The bid changed. Check the current minimum.':'The asking price changed. Review the new price.';
   }
   return panel;
 }
 function listing(l,back=returnToResults){
   const notes=detailLayout(l,back);

   const box=node('div',null,'mx-offer mx-ask');
   box.append(node('small','Asking price'),node('strong',ex().cash(l.ask),'mx-price'));
   const cmp=comparison(l);
   if(cmp.last)box.append(node('span','Last recorded sale of this edition · '+ex().cash(cmp.last.price)));
   if(l.expires_at)box.append(node('span','Available until '+new Date(l.expires_at).toLocaleString()));
   if(l.mine)box.append(btn('Cancel listing',()=>confirmTrade('Cancel listing','Return this exact print to your collection.','cancel',{serial:l.serial,ask:l.ask},l,()=>listing(l,back))));
   else if(!window.OddAccount?.signedIn)box.append(signIn());
   else {
     const enough=e().state.wallet.cents>=l.ask;
     const destination=origin?.deck?.previewLine?.(l) || (fitsFinder(origin?.card,l) ? 'For '+origin.deck.title : 'Add this print to your collection.');
     const buy=btn('Review purchase',()=>confirmTrade('Buy for '+ex().cash(l.ask),destination,'buy',{serial:l.serial,ask:l.ask},l,()=>listing(l,back)));
     buy.disabled=!enough;box.append(buy);
     if(Array.isArray(data.swaps)){
       const offer=btn('Offer a trade',()=>tradeDesk(l,back));
       offer.dataset.offerTrade='';box.append(offer);
     }
     if(!enough){
       const gap=l.ask-e().state.wallet.cents;
       box.append(node('span','You need '+ex().cash(gap)+' more game cash.'));
       box.append(fundingOptions(l,gap,false,back));
     }
   }
   const peers=data.listings.filter(p=>p.subject===l.subject&&p.finish===l.finish&&edition(p)===edition(l));
   notes.querySelector('.mx-edition').after(box);
   if(l.seller){
     const seller=btn((l.dealer?'Game dealer · ':'Seller · ')+sellerName(l.seller),()=>{
       const top=d.scrollTop;
       profile(l.seller,false,()=>{
         const current=currentListing(l);
         if(!current){
           back();
           status.textContent='This listing is no longer available.';
           return;
         }
         listing(current,back);
         d.scrollTop=top;
         section.querySelector('[data-listing-seller]').focus({preventScroll:true});
       });
       focusPanel();
     });
     seller.dataset.listingSeller='';
     notes.append(seller);
   }
   notes.append(node('small','Float rank '+(1+peers.filter(p=>p.grade<l.grade).length)+' of '+peers.length+' listed in this edition. Lower is better.'));
 }
 function filedPrints(){
   const bulk=mode==='bulkList';
   const resumeSell={mode,profile:data.profile,binderQuery,binderPages,draft,tradeOffer,scroll:d.scrollTop,
     keepOpen:!!section.querySelector('.mx-sell-keep[open]')};
   d.close('navigate');
   // The old finder or counter is gone. Reopen only the sell screen, with
   // current holdings and prices, never a confirmation from the previous visit.
   window.OddBinder.openCards({scope:'filed',search:bulk?draft.query:binderQuery,
     returnLabel:bulk?'Back to Bulk list cards':'Back to Sell',
     onReturn:()=>open(null,null,false,undefined,null,shopping?null:mode,{visit,resumeSell})});
 }
 function sellHeader(){
   const header=node('div',null,'mx-sell-heading'),switcher=node('div',null,'mx-sell-switch');
   for(const [id,label] of [['list','One card'],['bulkList','Bulk list cards']]){
     const b=btn(label,()=>{if(mode!==id)navigate(id);});
     b.setAttribute('aria-pressed',String(mode===id));switcher.append(b);
   }
   header.append(node('h2','Sell cards'),switcher);
   section.replaceChildren(header);
   offerShortcut();
 }
 function bulkList(){
   sellHeader();
   draft??=window.WikiBulkList.createDraft();
   window.WikiBulkList.draw({section,draft,cards,node,btn,face,unit,suggestedPrice,submit:submitBatch,filedPrints});
 }
 async function submitBatch(copies){
   if(working||!copies.length)return;
   working=true;rail.inert=true;status.textContent='';
   section.replaceChildren(node('h2','Submitting listings'),node('p','You can close the shop. Check My listings when the exchange finishes.'));
   focusPanel();
   try{
     const receipt=await window.OddAccount.trade('batchList',{copies},{scope:draft.scope});
     const message=Number.isInteger(receipt.listed)?receipt.listed+' listed · '+(copies.length-receipt.listed)+' skipped.':'Batch processed. Check your listings.';
     draft=null;
     if(d.open){mode='mine';mineSection='active';search='';await refresh(message);}
   }catch(err){
     // Trade may have refreshed the collection. Recompute eligibility but
     // preserve the collector’s changes for serials they still own.
     if(d.open)await refresh(err.message);
   }finally{working=false;rail.inert=false;}
 }
 function sellBinder(){
   sellHeader();
   const keep=node('details',null,'mx-sell-keep');
   keep.append(node('summary','Selling protections'),window.WikiFavorites.control(draw),protection.control(draw));
   const filter=node('input'),results=node('div');filter.type='search';filter.placeholder='Search loose prints';filter.setAttribute('aria-label',filter.placeholder);filter.value=binderQuery;
   const bar=node('div',null,'mx-toolbar mx-sell-search');bar.append(filter,keep);
   const hint=node('p','Choose a loose print to set a Buy Now price or start an auction. ','mx-sell-hint');
   hint.append(btn('Manage filed prints in My Cards',filedPrints));
   section.append(bar,hint,results);
   function draw(){
     const groups=[],guard=protection.locks();
     for(const [subject,owned] of Object.entries(e().state.collection)){
       const card=cards.get(subject);if(!card||!card.title.toLowerCase().includes(filter.value.trim().toLowerCase()))continue;
       const copies=[];
       for(const finish of ex().finishes){
         if(!ex().price(card,finish))continue;
         (owned.serials?.[finish]||[]).forEach((serial,i)=>{
           const grade=owned.prints?.[finish]?.[i];
           if(serial&&Number.isInteger(grade)&&!guard.locked.has(serial)&&!window.WikiFavorites.protected(serial))copies.push({subject,finish,serial,grade});
         });
       }
       if(copies.length)groups.push(copies);
     }
     groups.sort((a,b)=>titleOf(a[0]).localeCompare(titleOf(b[0])));
     results.replaceChildren(node('p',groups.length.toLocaleString()+' matching cards','mx-count'),shelf(groups,copies=>{
       const label=copies.length+' loose '+(copies.length===1?'print':'prints');
       return tile(copies[0],label,'Choose print',()=>pickPrint(copies));
     },'No eligible cards match. Check your search and selling protections.',binderPages,()=>binderPages++));
   }
   filter.oninput=()=>{binderQuery=filter.value;binderPages=1;draw();};draw();
 }
 function pickPrint(copies){
   section.replaceChildren(btn('← Loose prints',returnToResults),node('h2',titleOf(copies[0])),node('p','Choose the exact print to list.','mx-print-choice'));
   const groups=new Map();for(const c of copies){const label=[...new Set([c.finish,edition(c)])].join(' · ');if(!groups.has(label))groups.set(label,[]);groups.get(label).push(c);}
   const filters=node('div',null,'mx-filters'),results=node('div');section.append(filters,results);
   function show(label){results.replaceChildren(shelf(groups.get(label).sort((a,b)=>a.grade-b.grade),c=>tile(c,'Float '+fmt(c.grade)+' · #'+c.serial.slice(-6),'Set price',()=>pricePrint(c,copies))));}
   if(groups.size===1){
     filters.append(node('span',groups.keys().next().value,'mx-edition'));
   }else{
     const choose=selectField('Edition',[...groups.keys()].map(label=>[label,label]),groups.keys().next().value,show);
     filters.append(choose);
   }
   show(groups.keys().next().value);focusPanel();
 }
 function suggestedPrice(c){
   return window.WikiCollectionValue.estimate(cards.get(c.subject),c.finish,c.grade,c.serial,data);
 }
 function pricePrint(c,copies,value='',method='list'){
   const notes=detailLayout(c,copies?()=>pickPrint(copies):paint),price=node('input'),label=node('label','Asking price in game dollars');
   const form=node('form',null,'mx-offer');
   price.type='number';price.inputMode='decimal';price.min='0.01';price.step='0.01';price.max='100000';price.required=true;price.placeholder='0.00';
   const suggested=suggestedPrice(c);
   price.value=value || (suggested.center/100).toFixed(2);
   const interest=node('span','Enter a price to check dealer interest.');
   let seq=0,timer;
   function quote(){
     const id=++seq;clearTimeout(timer);
     const ask=Math.round(Number(price.value)*100);
     if(!price.value||!price.validity.valid){interest.textContent='Enter a valid price.';return;}
     interest.textContent='Checking dealers…';
     timer=setTimeout(async()=>{try{
       const response=await fetch('/api/odd-market',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'interest',input:{subject:c.subject,finish:c.finish,serial:c.serial,ask,auction:method==='auction'}})});
       const info=await response.json();if(!response.ok||!Number.isInteger(info.count))throw Error();
       if(id===seq)interest.textContent=info.count+' game dealer'+(info.count===1?'':'s')+' interested at this price';
     }catch{if(id===seq)interest.textContent='Dealer interest unavailable.';}},300);
   }
   const title=node('span',method==='auction'?'Starting bid in game dollars':'Buy Now price in game dollars');
   label.replaceChildren(title,price);price.oninput=quote;
   form.append(selectField('Listing type',[['list','Buy Now'],['auction','24-hour auction']],method,v=>{method=v;title.textContent=v==='auction'?'Starting bid in game dollars':'Buy Now price in game dollars';quote();}),label,interest);
   if(price.value)quote();
   const refs=node('div',null,'mx-refs');
   const guide=node('div');
   guide.append(node('strong','Suggested market price · '+ex().cash(suggested.center)),node('p',suggested.basis));
   for(const [name,cents] of [['Price lower',suggested.low],['Suggested',suggested.center],['Aim higher',suggested.high]]){
     refs.append(btn(name+' · '+ex().cash(cents),()=>{price.value=(cents/100).toFixed(2);price.focus();quote();}));
   }
   form.insertBefore(guide,label);
   const review=btn('Review listing',null);review.type='submit';form.append(refs,review);
   const holdings=e().state.collection[c.subject];
   const plan=protection.plan([c]);
   if(plan.skipped&&!plan.assigned&&!plan.rewards)form.insertBefore(protection.control(()=>pricePrint(c,copies,price.value,method)),guide);
   if(plan.affected.size){
     form.prepend(protection.notice(plan));
     if(plan.skipped){review.disabled=true;review.textContent='Protected from listing';}
   }else if(holdings?.[c.finish]===1)form.prepend(node('p','This is your last '+c.finish+' copy of '+titleOf(c)+'.'));
   form.onsubmit=event=>{
     event.preventDefault();
     if(review.disabled||!price.reportValidity())return;
     const ask=Math.round(Number(price.value)*100);
     confirmTrade((method==='auction'?'Start auction at ':'List for ')+ex().cash(ask),method==='auction'?'Bidding opens for 24 hours. A late challenger leaves two minutes to respond. Collect an unsold print in Auctions.':'Your print will be held here until it sells or you cancel.',method,
       {copies:[{subject:c.subject,finish:c.finish,serial:c.serial}],ask},c,()=>pricePrint(c,copies,price.value,method));
   };
   notes.querySelector('.mx-edition').after(form);
 }
 function purchaseReceipt(copy){
   if(!purchased)origin?.closeFinder();
   purchased=true;
   // Never block the receipt on a second network trip. Drop this exact
   // listing immediately, even if the background refresh fails.
   data={...data,listings:data.listings.filter(l=>l.serial!==copy.serial)};
   const turn=++generation;
   book(true).then(next=>{if(turn===generation && d.open)data=next;}).catch(()=>{});
   if(origin && document.querySelector('.oc-ceremony[open]')){
     // The final card gets the full binder celebration and just one close.
     d.close();
     return;
   }
   const receipt=node('div',null,'mx-receipt');
   // Start the celebration face up, even if the buyer was checking the back.
   const stage=node('div',null,'mx-stage mx-inspector');
   stage.append(window.WikiInspectCard.stage(copy));
   const seal=node('span','✓','mx-seal');
   seal.setAttribute('aria-hidden','true');
   stage.append(seal);
   const notes=node('div',null,'mx-receipt-notes');
   const title=node('h2',titleOf(copy));
   const paid=node('p',listingEdition(copy)+' · '+ex().cash(copy.ask));
   const files=window.WikiFiling.index(e().state);
   const filed=files.bySerial.get(copy.serial);
   const where=filed ? 'Filed in '+filed.deck.title : 'Added to your collection';
   title.setAttribute('aria-label','Purchased '+titleOf(copy)+' for '+ex().cash(copy.ask)+'. '+where+'.');
   const destination=node('p',where,'mx-destination');
   if(filed)destination.append(node('strong',files.count(filed.deck)+' / '+filed.deck.cards.length));
   notes.append(node('strong','Purchase complete','mx-stamp'),title,paid,destination);
   const actions=node('div',null,'mx-receipt-actions');
   if(origin)actions.append(btn('Back to binder',()=>d.close()));
   actions.append(btn(mode==='alerts'?'Back to notifications':'Keep browsing',returnToResults));
   notes.append(actions);
   receipt.append(stage,notes);
   balance.textContent=ex().cash(e().state.wallet.cents);
   status.textContent='';
   section.replaceChildren(receipt);
   d.scrollTop=0;
 }
 function confirmTrade(label,description,op,input,copy,back=paint){
   const notes=copy?detailLayout(copy,back):section;
   if(!copy)section.replaceChildren(btn('← Back',back));
   const review=node('div',null,'mx-offer');
   review.append(node('h3',({postOffer:'Review funded offer',fillOffer:'Sell this print',withdrawOffer:'Withdraw your offer',collectOffer:'Collect your print',bounty:'Review bounty sale',bid:'Review maximum bid',relist:'Review relisting',auction:'Review auction',deliver:'Collect print',list:'Review listing',buy:'Review purchase',cancel:'Withdraw listing'})[op]),node('p',description));
   const wallet=e().state.wallet.cents;
   if(op==='buy'){
     review.classList.add('mx-buy');
     review.append(facts([['Current balance',ex().cash(wallet)],['After purchase',ex().cash(wallet-input.ask)]]));
   }
   if(op==='list')review.append(facts([['You receive when sold',ex().cash(input.ask)]]));
   const listing=['list','auction','relist'].includes(op);
   const sale=listing||op==='bounty'||op==='fillOffer';
   const plan=sale && protection.plan([copy]);
   const submit=btn(label,async()=>{
     if(working||submit.disabled)return;
     let resumeSelling=false,receipt=false;
     working=true;d.setAttribute('aria-busy','true');d.inert=true;
     try{
       if((op==='auction'||op==='list'||op==='bounty'||op==='fillOffer')&&window.WikiFavorites.protected(input.copies[0].serial))throw Error('This favorite is protected.');
       if(op==='buy'){
         submit.textContent='Buying…';
         submit.disabled=true;
         const pocket=fitsFinder(origin?.card,copy) ? {key:origin.deck.rewardKey,id:origin.card.id} : null;
         if(pocket && origin.deck.nightPocket)pocket.nightPocket=origin.deck.nightPocket;
         await window.OddAccount.trade(op,input,{pocket});
         if(d.open){
           receipt=true;
           purchaseReceipt(copy);
         }
         return;
       }else await window.OddAccount.trade(op,input,op==='relist'?{lot:copy}:undefined);
       if(!d.open)return;
       const message={postOffer:'Standing offer funded.',fillOffer:'Print sold. Game cash added to your wallet.',withdrawOffer:'Offer withdrawn. Game cash returned.',collectOffer:'Print collected. Any unused funds returned.',bounty:'Sold to the collector. '+ex().cash(input.ask)+' added to your wallet.',relist:'Relisted for 24 hours.',auction:'Your 24-hour auction is open.',bid:'Bid recorded. Check the auction for the current leader.',deliver:'Print added to your collection.',list:'Listed '+titleOf(copy||{})+' for '+ex().cash(input.ask)+'.',
         cancel:'Listing withdrawn. Your print is back in your collection.'}[op];
       if(op==='list'||op==='auction'){
         if(onListed && copy===sourcePrint){
           d.close();
           onListed(message);
           return;
         }
         resumeSelling=mode==='list' && !!resultPosition;
         if(!resumeSelling){
           if(op==='list'){mode='mine';mineSection='active';search='';}
           else mode='auctions';
         }
       }else if(op==='relist'||op==='bid'||op==='deliver')mode='auctions';
       await refresh(message);
     }catch(err){if(d.open)await refresh(err.message);}
     finally{
       working=false;d.inert=false;d.removeAttribute('aria-busy');
       if(d.open && receipt)focusPanel();
       else if(d.open && resumeSelling && data)restoreResults();
       else if(d.open){status.tabIndex=-1;status.focus({preventScroll:true});status.scrollIntoView({block:'nearest'});}
     }
   });
   if(plan && plan.skipped){
     if(!plan.assigned&&!plan.rewards)review.append(protection.control(()=>confirmTrade(label,description,op,input,copy,back)));
     review.append(protection.notice(plan));
     submit.disabled=true;submit.textContent='Protected from '+(listing?'listing':'sale');
   }
   review.append(submit);
   if(copy)notes.querySelector('.mx-edition').after(review);else notes.append(review);
   review.tabIndex=-1;review.focus({preventScroll:true});d.scrollTop=0;
 }
 function selectField(label,choices,value,change){
   const field=node('label',label),select=node('select');select.setAttribute('aria-label',label);
   for(const [id,title] of choices){const option=node('option',title);option.value=id;select.append(option);}
   select.value=value;select.onchange=()=>change(select.value);field.append(select);return field;
 }
 function cabinetWindow(offers){
   const panel=node('section',null,'mx-cabinet'),head=node('header'),rail=node('div',null,'mx-cabinet-rail');
   panel.setAttribute('aria-label','Collectors Cabinet rare editions');
   const next=Math.min(...offers.map(l=>Date.parse(l.expires_at)));
   head.append(node('h3','Collectors Cabinet'));
   if(Number.isFinite(next))head.append(node('small','Next rotation by '+new Date(next).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})));
   for(const l of offers.sort((a,b)=>b.ask-a.ask)){
     const item=btn('',()=>{rememberResult(item);listing(l);}),caption=node('div',null,'mx-cabinet-caption');
     item.className='mx-cabinet-print';
     item.setAttribute('aria-label','View '+edition(l)+' '+titleOf(l)+' for '+ex().cash(l.ask));
     caption.append(node('span',edition(l)),node('strong',titleOf(l)),node('b',ex().cash(l.ask)));
     item.append(face(l),caption);rail.append(item);
   }
   const auction=(data.auctions||[]).find(a=>a.dealer==='Collectors Cabinet'&&!a.closed);
   if(auction){
     const featured=btn('',()=>{rememberResult(featured);lotPage(auction);});
     featured.classList.add('mx-featured-lot');
     featured.append(node('span','Featured auction'),node('strong',titleOf(auction)),node('b',ex().cash(auction.price)));
     head.append(featured);
   }
   panel.append(head,rail);return panel;
 }
 function listPage(mine){
   let available=data.listings.filter(l=>mine?l.mine:true);
   const bar=node('div',null,'mx-search'),input=node('input'),filters=node('div',null,'mx-filters');
   input.type='search';input.placeholder=mine?'Search your listings':'Search cards, editions, packs or sellers';input.setAttribute('aria-label',input.placeholder);
   input.value=search;
   let packQuery=null,packIds=new Set();
   const searchRow=node('div',null,'mx-query');
   input.placeholder=mine?'My listings':'Search cards';
   const panel=node('div',null,'mx-refine'),total=node('span');
   const trigger=btn('Filters',()=>{filtersOpen=!filtersOpen;syncPanel();});
   trigger.className='mx-filter-toggle';
   function syncPanel(){
     panel.hidden=!filtersOpen;
     trigger.setAttribute('aria-expanded',String(filtersOpen));
   }
   trigger.prepend(filterIcon());trigger.append(total);syncPanel();
   panel.append(bar,filters);searchRow.append(input,trigger,panel);
   function filterIcon(){
     const icon=node('span');icon.setAttribute('aria-hidden','true');
     icon.innerHTML='<svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M1 6h4m4 0h10M1 14h10m4 0h4"/><circle cx="7" cy="6" r="2"/><circle cx="13" cy="14" r="2"/></svg>';
     return icon;
   }
   const editions=[...new Set(available.flatMap(l=>[l.finish,edition(l)]))].sort();
   if(finish&&!editions.includes(finish))editions.push(finish);
   const quick=node('div',null,'mx-quick');
   let lucky;
   const result=node('div');
   function restart(){marketPages=1;render();}
   bar.append(selectField('Edition',[['','All editions'],...editions.map(f=>[f,f])],finish,v=>{finish=v;restart();}),
     selectField('Sort by',[['price','Lowest price'],['high','Highest price'],['grade','Best float'],['new','Newest listing']],order,v=>{order=v;restart();}));
   if(!mine){
     bar.append(selectField('Seller',[['','All sellers'],['collector','Collectors'],['dealer','Game dealers']],sellerType,v=>{sellerType=v;restart();}));
     for(const [key,label,short] of [['missing','Missing from my binders','Missing'],['afford','Within my balance','In budget']]){
       const toggle=btn(short,()=>{if(key==='missing')onlyMissing=!onlyMissing;else affordable=!affordable;
         toggle.setAttribute('aria-pressed',String(key==='missing'?onlyMissing:affordable));restart();});
       toggle.dataset.quick=key;
       toggle.title=label;
       toggle.setAttribute('aria-label',label);
       toggle.setAttribute('aria-pressed',String(key==='missing'?onlyMissing:affordable));quick.append(toggle);
     }
     if(storefront){
       quick.insertAdjacentHTML('beforeend',storefront.luckyButton('card'));
       lucky=quick.querySelector('[data-lucky]');
     }
   }
   const clear=btn('Reset filters',()=>{
     finish=sellerType='';order='price';onlyMissing=affordable=false;
     marketPages=1;filtersOpen=false;paint();
     section.querySelector('.mx-filter-toggle')?.focus({preventScroll:true});
   });
   filters.append(clear);
   const refreshButton=btn('Refresh',async()=>{
     await refresh();
     section.querySelector('.mx-refresh')?.focus({preventScroll:true});
   });
   refreshButton.className='mx-refresh';refreshButton.setAttribute('aria-label','Refresh listings');
   const count=node('span');count.setAttribute('role','status');
   const line=node('div',null,'mx-result-line');line.append(count,refreshButton);
   input.oninput=()=>{search=input.value;restart();};
   let needed;
   function render(){
     const q=search.trim().toLowerCase();
     if(onlyMissing&&!mine&&!needed){
       const state=e().state,files=window.WikiFiling.index(state);
       const pins=new Set(state.pinnedSets);
       needed=new Map();
       for(const deck of [...window.OddCatalogBrowser.collectingDecks(),...window.OACampaignCollection.rewardDecks]){
         if(!deck.binder&&!deck.edition&&!deck.campaign&&!pins.has(deck.rewardKey)&&!files.count(deck)&&!state.wallet.deckHonors?.[deck.rewardKey])continue;
         for(const card of deck.cards)if(!files.slot(deck,card)){
           for(const id of window.WikiFiling.subjects(deck,card)){
             if(!needed.has(id))needed.set(id,[]);
             needed.get(id).push({deck,card});
           }
         }
       }
     }
     if(q!==packQuery){packQuery=q;packIds=new Set();if(q.length>=2)for(const p of window.OddMerch.editions){
       if(p.title.toLowerCase().includes(q))for(const c of e().poolFor(p.id))packIds.add(c.id);
     }}
     const shown=available.filter(l=>{
       if(finish&&l.finish!==finish&&edition(l)!==finish)return false;
       if(!mine&&affordable&&l.ask>e().state.wallet.cents)return false;
       if(!mine&&onlyMissing){
         const pockets=needed.get(l.subject);
         const wanted=pockets ? pockets.some(({deck,card})=>!deck.edition||window.WikiFiling.accepts(deck,card,l)) :
           !e().owned(l.subject);
         if(!wanted)return false;
       }
       if(!mine&&sellerType&&((sellerType==='dealer')!==Boolean(l.dealer)))return false;
       if(!mine&&initialCard&&search===initialCard.title)return fitsFinder(initialCard,l);
       return !q||packIds.has(l.subject)||[titleOf(l),listingEdition(l),l.seller?sellerName(l.seller):''].join(' ').toLowerCase().includes(q);
     }).sort((a,b)=>{
       if(order==='grade')return a.grade-b.grade||a.ask-b.ask;
       if(order==='high')return b.ask-a.ask||a.grade-b.grade;
       if(order==='new')return String(b.listed_at||'').localeCompare(String(a.listed_at||''))||a.serial.localeCompare(b.serial);
       return a.ask-b.ask||a.grade-b.grade;
     });
     if(lucky){
       const choices=shown.filter(copy=>!copy.mine);
       lucky.disabled=!choices.length;
       lucky.onclick=()=>{
         if(!choices.length)return;
         lastPick=storefront.draw(choices,lastPick);
         resultPosition={lucky:true,y:d.scrollTop,x:0};
         listing(lastPick);
         window.AtlasFeedback?.lucky(section.querySelector('.mx-detail .wi-window'));
       };
     }
     const active=Number(!!finish)+Number(order!=='price')+(mine?0:Number(onlyMissing)+Number(affordable)+Number(!!sellerType));
     total.textContent=active?String(active):'';
     clear.hidden=!active;
     count.textContent=shown.length.toLocaleString()+' '+(shown.length===1?'listing':'listings');
     let items=shown,draw=listingTile;
     if(!mine && initialCard && search===initialCard.title){
       // Already looking at one subject. Compare the actual prints directly.
       count.textContent=shown.length+(shown.length===1?' copy':' copies');
       const required=initialCard.request?.rule||initialCard.editionLabel;
       if(required)count.textContent+=' · '+required;
     }else if(!mine){
       const groups=new Map();
       for(const copy of shown){
         if(!groups.has(copy.subject))groups.set(copy.subject,[]);
         groups.get(copy.subject).push(copy);
       }
       items=[...groups.values()];
       count.textContent=items.length.toLocaleString()+' subjects · '+shown.length.toLocaleString()+' copies';
       draw=copies=>{
         if(copies.length===1)return listingTile(copies[0]);
         const cheapest=copies.reduce((a,b)=>a.ask<=b.ask?a:b);
         const stack=tile(copies[0],copies.length+' copies','Compare copies',()=>compareCopies(copies));
         const caption=stack.querySelector('.mx-caption');
         const ticket=node('div',null,'mx-ticket');
         ticket.append(caption.querySelector('h3'),node('strong','From '+ex().cash(cheapest.ask)));
         caption.prepend(ticket);
         stack.querySelector('.mx-cover').setAttribute('aria-label','Compare copies · '+titleOf(cheapest)+' · from '+ex().cash(cheapest.ask));
         return stack;
       };
     }
     const editionSearch=!mine&&initialCard?.editionKeys&&search===initialCard.title;
     const empty=editionSearch&&!active?'No matching copies of '+initialCard.title+' are listed.':
       available.length?'No listings match these filters.':mine?'You have no active listings.':'No prints are listed yet.';
     result.replaceChildren(shelf(items,draw,empty,marketPages,()=>marketPages++));
     if(!mine&&!q&&!finish&&!onlyMissing&&!affordable&&sellerType!=='collector'&&order==='price'){
       const special=shown.filter(l=>l.dealer==='Collectors Cabinet'&&l.finish==='Full Art'&&window.WikiSpecialPrints.edition(l.serial));
       if(special.length)result.prepend(cabinetWindow(special));
       window.WikiNightClues?.dealer(result);
     }
     if(!shown.length&&editionSearch){
       if(active)result.append(btn('Clear filters',()=>clear.click()));
     }else if(!shown.length)result.append(btn(available.length?'Clear filters':'List a card',()=>{
       if(!available.length){navigate('list');return;}search=finish=sellerType='';onlyMissing=affordable=false;marketPages=1;paint();
     }));
   }
   section.append(searchRow);
   if(!mine)section.append(quick);
   section.append(line,result);render();
   if(!mine)updateShelf=async()=>{
     if(!bar.isConnected||document.hidden||working||result.contains(document.activeElement))return;
     const turn=generation;
     try{
       const next=await book();
       if(!bar.isConnected||working||generation!==turn||result.contains(document.activeElement))return;
       if(JSON.stringify(next.listings)===JSON.stringify(available))return;
       data=next;available=next.listings;
       const select=bar.querySelector('select');
       const choices=new Set(available.flatMap(l=>[l.finish,edition(l)]));
       if(finish)choices.add(finish);
       select.replaceChildren(new Option('All editions',''),...[...choices].sort().map(f=>new Option(f,f)));
       select.value=finish;render();
     }catch{/* Keep current listings during a temporary connection failure. */}
   };
 }
 function myListings(){
   offerShortcut();
   const mine=data.listings.filter(l=>l.mine), personal=(data.sales||[]).filter(s=>data.profile&&(s.buyer===data.profile||s.seller===data.profile));
   section.append(facts([['Active listings',mine.length],['Asking total',ex().cash(mine.reduce((n,l)=>n+l.ask,0))],['Cards sold',personal.filter(s=>s.seller===data.profile).length]]));
   section.append(depositLabel());
   const tabs=node('div',null,'mx-filters');
   for(const [id,text] of [['active','Active listings'],['history','Trade history']]){
     const tab=btn(text,()=>{mineSection=id;paint();});tab.setAttribute('aria-pressed',String(mineSection===id));tabs.append(tab);
   }
   tabs.append(btn('My sales',()=>openSales('mine')));
   section.append(tabs);
   if(mineSection==='active'){listPage(true);return;}
   section.append(shelf(personal,s=>{
     const action=s.seller===data.profile?'Sold':'Bought';
     return tile(s,action+' · '+ex().cash(s.price)+(s.game_trade?' · Game-run trade':''),'View receipt',()=>{
       const notes=detailLayout(s,paint);notes.append(facts([['Trade',action],['Settled price',ex().cash(s.price)],['Date',s.sold_at?new Date(s.sold_at).toLocaleString():'Unavailable'],['Counterparty',s.game_trade?'Game-run trader':'Collector']]));
     });
   },'Your completed purchases and sales will appear here.'));
 }
 function auctionSeller(l){
   return l.dealer|| (l.seller?sellerName(l.seller):l.mine?'You':'Collector');
 }
 function lotPage(l,draft){
   const notes=detailLayout(l,returnToResults);
   const minimum=l.price+(l.leader||l.leading?1:0);
   const ended=l.closed||Date.parse(l.ends)<=Date.now();
   const priceLabel=l.closed?(l.leader?'Winning bid':'Opening price'):l.leader?'Current bid':'Opening bid';
   const bidding=facts([['Seller',auctionSeller(l)+(l.mine?' (you)':l.dealer?' · Game dealer':'')],[priceLabel,ex().cash(l.price)],[l.closed?'Winner':'Leading bidder',l.leading?'You':l.leader||'No bids'],[ended?'Ended':'Ends',new Date(l.ends).toLocaleString()]]);
   notes.querySelector('.mx-edition').after(bidding);
   if(l.collect){
     const action=l.mine?'Return to collection':'Collect won card';
     const description=l.mine?'Your auction ended without a bid. Choose a starting bid to relist, or return the print to your collection.':'You won this auction. Collect the print to add it to your collection.';
     bidding.after(node('p',description),btn(action,()=>confirmTrade(action,description,'deliver',{lot:l.id},l,()=>lotPage(l))));
     if(l.mine&&!l.leader){
       const guide=suggestedPrice(l),form=node('form',null,'mx-offer'),label=node('label','New starting bid in game dollars'),input=node('input');
       input.type='number';input.min='0.01';input.max='100000';input.step='0.01';input.required=true;input.value=draft??(guide.center/100).toFixed(2);
       const review=btn('Review relisting',null);review.type='submit';label.append(input);
       form.append(node('strong','Suggested market price · '+ex().cash(guide.center)),node('p',guide.basis),label,review);
       form.onsubmit=ev=>{ev.preventDefault();if(!input.reportValidity())return;const ask=Math.round(Number(input.value)*100);confirmTrade('Relist at '+ex().cash(ask),'Start a new 24-hour auction for this exact print.','relist',{lot:l.id,ask},l,()=>lotPage(l,input.value));};
       bidding.after(form);
     }
     return;
   }
   if(ended||l.mine){
     notes.append(node('p',l.closed?'Auction ended.':ended?'Bidding has ended. The exchange is settling this auction.':'You listed this card. Other collectors can bid until the auction ends.'));
     if(ended&&!l.closed)notes.append(btn('Refresh auctions',()=>refresh()));
     return;
   }
   if(!window.OddAccount?.signedIn){notes.append(signIn());return;}
   const wallet=e().state.wallet.cents;
   if(minimum>10000000){bidding.after(node('p','The current bid has reached the auction limit.'));return;}
   if(!l.leading&&wallet<minimum){
     bidding.after(node('p','You need '+ex().cash(minimum-wallet)+' more game cash to bid.'),
       fundingOptions(l,minimum-wallet,true,returnToResults));
     return;
   }
   const form=node('form',null,'mx-offer'),label=node('label','Your maximum bid in game dollars'),input=node('input');
   // The exchange keeps prior maxima private. A leading bidder has already
   // funded their previous maximum and only pays the difference to raise it.
   input.type='number';input.min=(minimum/100).toFixed(2);input.step='0.01';input.required=true;input.placeholder=input.min;
   input.inputMode='decimal';input.max=l.leading?'100000':(Math.min(10000000,wallet)/100).toFixed(2);
   if(draft!=null)input.value=draft;
   label.append(input);const submit=btn('Review maximum bid',null);submit.type='submit';
   form.append(label,node('p',l.leading?'You’re leading. Enter more than your previous maximum. Only the increase is held.':'Minimum '+ex().cash(minimum)+' · Available '+ex().cash(wallet)+'. Only the leading maximum is held. Unused game cash returns automatically.'),submit);
   form.onsubmit=ev=>{ev.preventDefault();if(!input.reportValidity())return;const maximum=Math.round(Number(input.value)*100);confirmTrade('Bid up to '+ex().cash(maximum),'Your maximum is private. The auction raises your bid by one cent above competing bids, up to your maximum.','bid',{lot:l.id,maximum},l,()=>lotPage(l,input.value));};
   bidding.after(form);
 }
 // The dialog is the scroller on iPhone, tablet and desktop. Keep loaded rows
 // when inspecting a print and append more before the user reaches the end.
 function continuousList(list,items,draw,limit,saveLimit){
   let shown=0;
   function append(end){
     const fragment=document.createDocumentFragment();
     while(shown<items.length && shown<end){
       fragment.append(draw(items[shown],shown));
       shown++;
     }
     list.append(fragment);
     saveLimit(shown);
   }
   append(Math.max(24,limit));
   loadNext=()=>{
     if(!list.isConnected || shown>=items.length){loadNext=null;return;}
     if(list.getBoundingClientRect().bottom<=d.getBoundingClientRect().bottom+480)append(shown+32);
   };
   requestAnimationFrame(()=>loadNext?.());
 }
 d.addEventListener('scroll',()=>loadNext?.(),{passive:true});
 function saleArt(sale){
   const card=cards.get(sale.subject);
   const art=node('span',titleOf(sale).slice(0,1),'mx-sale-art');
   art.setAttribute('aria-hidden','true');
   art.dataset.finish=sale.finish;
   if(card){
     const img=node('img');img.alt='';img.loading='lazy';img.decoding='async';
     art.append(img);
     if(card.source==='catalog')window.OddWorldAtlas.attachImage(img,card,window.WikiSpecialPrints.edition(sale.serial));
     else if(card.image){img.src=card.image;img.onerror=()=>img.remove();}
   }
   return art;
 }
 const saleDates=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
 function saleRow({sale,name,printing,buyer},unread=false){
   const time=Date.parse(sale.sold_at);
   const row=node('li',null,unread?'unread':'');
   const button=btn('',()=>{
     const scroll=d.scrollTop;
     if(unread){
       try{markSalesRead(data.profile,sale.id,true);}
       catch(err){status.textContent=err.message;}
     }
     const notes=detailLayout(sale,()=>{
       paint();
       d.scrollTop=scroll;
       section.querySelector('[data-sale-id="'+sale.id+'"]')?.focus({preventScroll:true});
     });
     notes.querySelector('.mx-edition').after(facts([['Sold for',ex().cash(sale.price)],['Buyer',buyer],
       ['Sold on',Number.isFinite(time)?new Date(time).toLocaleString():'Unavailable']]));
   });
   button.dataset.saleId=sale.id;
   const info=node('span',null,'mx-sale-copy');
   if(unread)info.append(node('span','Unread sale · ','sr-only'));
   info.append(node('strong',name),node('small',printing),node('small','Sold to '+buyer));
   const value=node('span',null,'mx-sale-value');
   value.append(node('b',ex().cash(sale.price)),node('small',Number.isFinite(time)?saleDates.format(time):''));
   button.append(saleArt(sale),info,value);
   row.append(button);return row;
 }
 // Sort the full filtered result before rendering the first page, both here
 // and in My sales. IDs keep prices and timestamps with ties deterministic.
 const tradeSort={new:'Newest first',old:'Oldest first',high:'Highest price',low:'Lowest price',
   name:'Card name A–Z',reverse:'Card name Z–A',buyer:'Buyer A–Z'};
 function receiptRows(sales){
   const dealers=new Map(data.listings.filter(l=>l.dealer).map(l=>[l.seller,l.dealer]));
   return sales.map(s=>{
     const name=titleOf(s),printing=listingEdition(s);
     const person=data.profiles?.[s.buyer]?.name||dealers.get(s.buyer);
     const buyer=s.game_trade?(person?person+' · Dealer':'Game dealer'):(person||'Collector');
     return {sale:s,time:Date.parse(s.sold_at)||0,name,printing,buyer,
       search:[name,printing,buyer,s.game_trade?'dealer':'player'].join(' ').toLowerCase()};
   });
 }
 function sortReceipts(rows,order){
   const compare={new:(a,b)=>b.time-a.time,old:(a,b)=>a.time-b.time,high:(a,b)=>b.sale.price-a.sale.price,
     low:(a,b)=>a.sale.price-b.sale.price,name:(a,b)=>a.name.localeCompare(b.name),
     reverse:(a,b)=>b.name.localeCompare(a.name),buyer:(a,b)=>a.buyer.localeCompare(b.buyer)}[order];
   rows.sort((a,b)=>compare(a,b) || (order==='old'?a.sale.id-b.sale.id:b.time-a.time||b.sale.id-a.sale.id));
 }
 function saleReceipts({sales,fresh}){
   const panel=node('section',null,'mx-sales');
   panel.setAttribute('aria-label','Card sales');
   const totals=node('div',null,'mx-sale-totals'),copy=node('div');
   const {periods,summarize}=window.WikiSaleTrends;
   salesDay=new Date().toDateString();
   copy.setAttribute('role','status');
   const period=selectField('Period',Object.entries(periods),inboxFilters.days,setPeriod);
   period.className='mx-inbox-period';
   const quick=node('div',null,'mx-quick-periods');
   for(const key of ['today','thisWeek','thisMonth']){
     const button=btn('',()=>setPeriod(inboxFilters.days===key?'all':key));
     button.value=key;
     button.append(node('span',periods[key]),node('b'));
     quick.append(button);
   }
   function setPeriod(key){
     inboxFilters.days=key;
     period.querySelector('select').value=key;
     resetList();
   }
   const side=node('div',null,'mx-sale-side'),more=btn('My sales',()=>openSales('alerts'));
   const icon=node('i',null,'mx-trend-icon');
   icon.setAttribute('aria-hidden','true');
   more.prepend(icon);
   side.append(depositLabel(),more);
   totals.append(copy,period,quick,side);
   panel.append(totals);
   const unread=new Set(fresh);
   for(const sale of fresh)visitAlerts.sales.add(sale.id);
   const recentTotal=node('strong');
   if(visitAlerts.sales.size){
     const filter=node('label',null,'mx-since'),check=node('input');
     check.type='checkbox';check.checked=inboxFilters.recent;
     check.onchange=()=>{inboxFilters.recent=check.checked;resetList();};
     filter.append(check,'Since last visit',recentTotal);
     panel.append(filter);
   }
   const tools=node('div',null,'mx-inbox-tools'),query=node('input');
   query.type='search';query.value=inboxFilters.q;query.placeholder='Search sales';
   query.setAttribute('aria-label','Search cards, editions or buyers');
   query.oninput=()=>{inboxFilters.q=query.value;resetList();};
   const sort=selectField('Sort sales',Object.entries(tradeSort),inboxFilters.order,value=>{
     inboxFilters.order=value;
     try{localStorage.setItem('wikitcg.sales.sort.'+data.profile,value);}catch{}
     resetList();
   });
   tools.append(query,sort);
   const results=node('div',null,'mx-inbox-results');
   panel.append(tools,results);section.append(panel);
   const rows=receiptRows(sales);
   function resetList(){saleLimit=24;draw();}
   function draw(){
     loadNext=null;results.replaceChildren();
     const q=inboxFilters.q.trim().toLowerCase();
     const matches=rows.filter(r=>r.search.includes(q)&&(!inboxFilters.recent||visitAlerts.sales.has(r.sale.id)));
     const {selected,sum,quick:amounts}=summarize(matches,inboxFilters.days);
     const n=selected.length;
     if(recentTotal.isConnected){
       const recent=selected.filter(r=>visitAlerts.sales.has(r.sale.id));
       recentTotal.textContent=recent.length.toLocaleString()+' sold · '+ex().cash(recent.reduce((a,r)=>a+r.sale.price,0));
     }
     copy.replaceChildren(node('strong',n.toLocaleString()+(n===1?' card sold':' cards sold')),
       node('span',ex().cash(sum)+(inboxFilters.days==='all'&&!q&&!inboxFilters.recent?' in total sales':' earned')));
     for(const button of quick.children){
       button.setAttribute('aria-pressed',String(inboxFilters.days===button.value));
       button.lastChild.textContent=ex().cash(amounts[button.value]);
     }
     if(!selected.length){
       const empty=node('div',null,'mx-empty');
       empty.append(node('p','No sales match these filters.'),btn('Clear filters',()=>{
         inboxFilters.q='';inboxFilters.recent=false;inboxFilters.days='all';saleLimit=24;
         paint();section.querySelector('.mx-inbox-tools input').focus();
       }));
       results.append(empty);return;
     }
     sortReceipts(selected,inboxFilters.order);
     const list=node('ul',null,'mx-notices mx-receipts');
     results.append(list);
     continuousList(list,selected,r=>saleRow(r,unread.has(r.sale)),saleLimit,n=>saleLimit=n);
   }
   draw();
 }
 function salesReport(){
   const sales=sellerReceipts(data);
   salesDay=new Date().toDateString();
   if(report.recent)for(const sale of inboxFor(data).fresh)visitAlerts.sales.add(sale.id);
   const back=btn('← '+({profile:'Seller profile',alerts:'Notifications',mine:'My listings'}[salesBack]),()=>navigate(salesBack));
   const title=node('div',null,'mx-report-title');
   title.append(node('h2','My sales'),back);
   section.replaceChildren(title);
   if(!sales.length){section.append(node('p','Your completed card sales will appear here.'));return;}
   const panel=node('section',null,'mx-report'),totals=node('div',null,'mx-report-totals');
   const tabs=node('div',null,'mx-sale-tabs'),tools=node('div',null,'mx-sale-tools');
   const results=node('div',null,'mx-report-results');
   const query=node('input');
   query.type='search';query.value=report.q;query.placeholder='Search cards, editions or buyers';
   query.setAttribute('aria-label',query.placeholder);
   const detail=report.detail,individual=detail||report.group==='sales';
   const sortKey=individual?'order':'rank';
   const names={card:'By card',finish:'By finish',sales:'All sales'};
   function select(label,key,options){
     return selectField(label,Object.entries(options),report[key],value=>{
       report[key]=value;report.limit=24;draw();
     });
   }
   for(const [key,label] of Object.entries(names)){
     const tab=btn(label,()=>{
       report.group=key;report.limit=24;report.detail=null;
       salesReport();d.scrollTop=0;
     });
     tab.setAttribute('aria-pressed',String(key===report.group));tabs.append(tab);
   }
   const groupSort={count:'Most copies sold',total:'Most earned',average:'Highest average',high:'Highest sale',last:'Most recent'};
   const {periods,summarize,chart}=window.WikiSaleTrends;
   const buyers={all:'All buyers',game:'Game dealers',player:'Players'};
   if(detail){
     const up=btn('← '+names[report.group],()=>{
       report.detail=null;report.limit=detail.limit;salesReport();d.scrollTop=detail.scroll;
       resultsFocus(detail.index);
     });
     title.replaceChildren(node('h2',detail.name),up);
     const filters=[periods[report.days],buyers[report.buyer]];
     if(report.recent)filters.push('Since last visit');
     if(report.q.trim())filters.push('“'+report.q.trim()+'”');
     panel.append(node('p',filters.join(' · '),'mx-detail-filters'));
   }else{
     panel.append(tabs);
     const filters=node('div',null,'mx-sale-filters');
     filters.append(select('Period','days',periods),select('Buyer','buyer',buyers));
     panel.append(filters);
     if(report.recent){
       const clear=btn('Since last visit ×',()=>{
         report.recent=false;report.limit=24;salesReport();
         section.querySelector('.mx-sale-filters select').focus({preventScroll:true});
       });
       clear.setAttribute('aria-label','Remove Since last visit filter');
       panel.append(clear);
     }
   }
   panel.append(totals);
   if(!detail)tools.append(query);
   tools.append(select('Sort sales',sortKey,individual?tradeSort:groupSort));
   panel.append(tools,results);section.append(panel);
   const rows=receiptRows(sales);
   function resultsFocus(index){
     section.querySelector('[data-rank="'+index+'"]')?.focus({preventScroll:true});
   }
   function draw(){
     loadNext=null;results.replaceChildren();
     const q=report.q.trim().toLowerCase();
     const matches=rows.filter(({sale:s,search})=>search.includes(q) &&
       (!report.recent||visitAlerts.sales.has(s.id)) &&
       (report.buyer==='all'||Boolean(s.game_trade)===(report.buyer==='game')) &&
       (!detail||s[detail.field]===detail.key));
     const summary=summarize(matches,report.days);
     const {selected,sum}=summary,n=selected.length;
     const game=selected.filter(r=>r.sale.game_trade).length;
     totals.replaceChildren(facts([['Copies sold',n.toLocaleString()],['Earned',ex().cash(sum)],['Avg. sale',ex().cash(n?Math.round(sum/n):0)]]),
       node('small',game.toLocaleString()+' bought by dealers · '+(n-game).toLocaleString()+' by players'));
     if(!n){results.append(node('p','No sales match these filters.','mx-empty'));return;}
     const trend=chart(summary,report);
     if(trend)totals.append(trend);
     if(individual){
       sortReceipts(selected,report.order);
       const list=node('ul',null,'mx-notices mx-receipts');
       results.append(list);
       continuousList(list,selected,r=>saleRow(r),report.limit,n=>report.limit=n);
       return;
     }
     const field=report.group==='card'?'subject':'finish',groups=new Map();
     for(const {sale:s,name,time} of selected){
       const key=s[field];
       if(!groups.has(key))groups.set(key,{key,name:field==='subject'?name:key,example:s,count:0,total:0,high:0,last:0});
       const g=groups.get(key);
       g.count++;g.total+=s.price;g.high=Math.max(g.high,s.price);g.last=Math.max(g.last,time);
     }
     const rank=report.rank,ordered=[...groups.values()];
     for(const g of ordered)g.average=g.total/g.count;
     ordered.sort((a,b)=>b[rank]-a[rank] || b.total-a.total || b.count-a.count || a.name.localeCompare(b.name));
     const list=node('ol',null,'mx-rankings');
     results.append(list);
     continuousList(list,ordered,(g,index)=>{
       const row=node('li'),button=btn('',()=>{
         report.detail={field,key:g.key,name:g.name,scroll:d.scrollTop,limit:report.limit,index};
         report.limit=24;salesReport();d.scrollTop=0;
       });
       button.dataset.rank=index;
       const copy=node('span',null,'mx-sale-copy'),value=node('span',null,'mx-sale-value');
       const avg=ex().cash(Math.round(g.average)),total=ex().cash(g.total);
       const units=g.count.toLocaleString()+' sold';
       const metric={count:units,total,average:avg,high:ex().cash(g.high),last:g.last?saleDates.format(g.last):'—'}[rank];
       copy.append(node('strong',g.name),node('small',rank==='count'?total+' earned · '+avg+' avg':units+' · '+(rank==='total'?avg+' avg':total+' earned')));
       value.append(node('b',metric));
       if(rank!=='count')value.append(node('small',{total:'earned',average:'average',high:'top sale',last:'last sold'}[rank]));
       if(rank!=='last'){
         const bar=node('span',null,'mx-sale-bar');
         bar.setAttribute('aria-hidden','true');bar.style.width=(100*g[rank]/(ordered[0][rank]||1))+'%';copy.append(bar);
       }
       button.append(node('span',String(index+1),'mx-rank'));
       if(field==='subject')button.append(saleArt(g.example));
       button.append(copy,value);
       row.append(button);return row;
     },report.limit,n=>report.limit=n);
   }
   query.oninput=()=>{report.q=query.value;report.limit=24;draw();};
   draw();
 }
 // Only entering the inbox acknowledges a snapshot. Repainting it, changing
 // tabs and returning from a receipt must never advance the read markers.
 function beginVisit(feed){
   const {profile,notices=[]}=data;
   const {sales,fresh,matches,newWanted,newHunts}=feed;
   visitAlerts={profile,sales:new Set(fresh.map(s=>s.id)),
     notices:new Set(feed.notices.filter(n=>!n.seen).map(n=>n.id))};
   alertPane=!fresh.length&&(visitAlerts.notices.size||newWanted||newHunts)?'other':'sales';
   if(!profile)return;
   try{
     const saved=localStorage.getItem('wikitcg.sales.sort.'+profile);
     if(Object.hasOwn(tradeSort,saved))inboxFilters.order=saved;
   }catch{}
   const until=Math.max(0,...notices.filter(n=>!n.seen).map(n=>n.id));
   const through=sales[0]?.id||0;
   const last=e().state.story.club?.salesRead;
   const known=last?.profile===profile?last.matches||[]:[];
   const saveMatches=fresh.length||newWanted||newHunts||known.length!==matches.length;
   const visit=visitAlerts;
   readStatus.replaceChildren();
   function attempt(label,save){
     save().catch(()=>{
       if(!d.open||visit!==visitAlerts)return;
       const warning=node('div',null,'mx-read-error');
       const retry=btn('Retry',()=>{
         warning.remove();attempt(label,save);paint();
       });
       warning.append('Couldn’t mark '+label+' as read.',retry);
       readStatus.append(warning);
       if(mode==='alerts'&&readStatus.isConnected)paint();
     });
   }
   if(saveMatches)attempt('sales and matches',async()=>markSalesRead(profile,through,false,matches));
   if(until)attempt('market alerts',()=>markNoticesRead(profile,until));
   attempt('friend updates',()=>checkFriends(profile));
 }
 function matchButton(print,title,detail,open){
   const button=btn('',open),copy=node('span',null,'mx-sale-copy');
   button.classList.add('mx-match');
   copy.append(node('strong',title),node('small',detail));
   if(print.subject)button.append(saleArt(print));
   button.append(copy);
   if(print.ask)button.append(node('b',ex().cash(print.ask)));
   return button;
 }
 function auctionRows(alerts){
   const lots=data.auctions||[];
   if(alerts){
     let feed=inboxFor(data);
     if(!visitAlerts||visitAlerts.profile!==data.profile){
       beginVisit(feed);
       feed=inboxFor(data);
     }
     const {sales,notices,wanted,hunts}=feed;
     const pickups=auctionPickups(data);
     section.append(readStatus);
     if(pickups.length){
       const returns=pickups.filter(l=>l.mine).length,won=pickups.length-returns;
       const actions=[returns?returns+' unsold · Return or relist':'',won?won+' won · Collect':''].filter(Boolean);
       const open=btn(null,()=>navigate('auctions'));
       open.className='mx-pickup';
       const words=node('span');
       words.append(node('strong','Auction cards ready'),node('small',actions.join(' · ')));
       open.append(words,node('b','Review ›'));
       section.append(open);
     }
     const social=btn('',()=>{
       social.closest('dialog')?.close();
       location.hash=requests?'friends':'friends/activity';
     });
     social.dataset.friendAlerts='';updateFriendButton(social);
     const tabs=node('div',null,'mx-sale-tabs mx-inbox-tabs');
     tabs.setAttribute('role','group');
     tabs.setAttribute('aria-label','Notifications');
     if(sales.length){
       for(const [key,label] of [['sales','Sales'],['other','Other alerts']]){
         const tab=btn(label,()=>{
           alertPane=key;paint();d.scrollTop=0;
           section.querySelector('.mx-inbox-tabs [aria-pressed=true]').focus({preventScroll:true});
         });
         tab.setAttribute('aria-pressed',String(alertPane===key));tabs.append(tab);
       }
     }
     tabs.append(social);section.append(tabs);
     if(sales.length&&alertPane==='sales'){saleReceipts(feed);return;}
     if(!notices.length&&!wanted.length&&!hunts.length){
       const empty=node('div',null,'mx-empty mx-inbox-empty');
       empty.append(node('strong',sales.length||pickups.length?'No other alerts yet':'You’re all caught up'),
         node('p',sales.length?'Auction updates, trades and wishlist matches will appear here.':'Sales, auction updates, trades and wishlist matches will appear here.'));
       section.append(empty);return;
     }
     if(hunts.length){
       const matches=node('ul',null,'mx-notices');
       for(const {deck,card,offer} of hunts){
         const row=node('li');
         row.append(matchButton(offer,card.title,[card.editionLabel,deck.title].filter(Boolean).join(' · '),()=>{
           d.close();
           window.dispatchEvent(new CustomEvent('wiki:open-hunt',{detail:{deck,card}}));
         }));
         matches.append(row);
       }
       section.append(node('h3','Final Card Hunt'),matches);
     }
     const recent=node('ul',null,'mx-notices'),earlier=node('ul',null,'mx-notices');
     for(const n of notices){
       const lot=lots.find(x=>x.id===n.lot),row=node('li',null,n.seen?'':'unread');
       if(!n.seen)row.append(node('span','Unread: ','sr-only'));
       if(lot)row.append(matchButton(lot,titleOf(lot),n.message,()=>lotPage(lot)));
       else if(n.message.startsWith('Private ')){
         // A notice records the event, not a pending pickup. It has no offer ID.
         const event=n.message.split(' · ')[0];
         const pickupNotice=['Private offer declined','Private trade accepted','Private trade complete'].includes(event);
         row.append(btn(pickupNotice?event+' · View private trades':n.message,
           ()=>window.WikiPrivateTrades.open(null,null,pickupNotice?{pickupNotice}:null)));
       }
       else if(n.message.startsWith('Trade '))row.append(btn(n.message,()=>navigate('trades')));
       else row.append(node('p',n.message));
       (n.seen&&!visitAlerts.notices.has(n.id)?earlier:recent).append(row);
     }
     if(recent.childElementCount)section.append(node('h3','Since last visit'),recent);
     if(wanted.length){
       section.append(node('h3','On your wishlist'));
       if(startMode==='alerts'){
         const matches=node('ul',null,'mx-notices');
         for(const item of wanted){
           const row=node('li');
           row.append(matchButton(item,titleOf(item),listingEdition(item),()=>listing(item)));
           matches.append(row);
         }
         section.append(matches);
       }else section.append(shelf(wanted,listingTile,''));
     }
     if(earlier.childElementCount)section.append(node('h3',recent.childElementCount?'Earlier':'Market updates'),earlier);
     return;
   }
   const now=Date.now(),active=lots.filter(l=>!l.closed&&Date.parse(l.ends)>now);
   const claimed=lots.filter(l=>l.collect);
   const followed=active.filter(l=>l.mine||l.leading),other=active.filter(l=>!l.mine&&!l.leading);
   const ending=lots.filter(l=>!l.closed&&Date.parse(l.ends)<=now&&(l.mine||l.leading));
   const lotTile=l=>tile(l,[l.mine?'Your auction':l.leading?'You’re leading':'Seller · '+auctionSeller(l),edition(l),
     (l.leader?'Current bid ':'Opening bid ')+ex().cash(l.price),'Ends '+new Date(l.ends).toLocaleString(undefined,{weekday:'short',hour:'numeric',minute:'2-digit'})].join(' · '),'View auction',()=>lotPage(l));
   section.append(btn('Refresh auctions',()=>refresh()));
   if(claimed.length)section.append(node('h3','Ready to collect · '+claimed.length),shelf(claimed,l=>tile(l,[l.mine?'Return or relist':'You won · '+ex().cash(l.price),edition(l),'Seller · '+auctionSeller(l)].join(' · '),l.mine?'View unsold card':'View won card',()=>lotPage(l)),''));
   if(ending.length)section.append(node('p',ending.length+' of your auctions awaiting settlement. Refresh in a minute.'));
   if(followed.length)section.append(node('h3','Your auctions and leading bids'),shelf(followed,lotTile,''));
   if(other.length||!followed.length)section.append(node('h3','Open for bidding'),shelf(other,lotTile,'No open auctions.'));

 }
 function offerForm(prefill){
   const back=btn('← Standing offers',()=>navigate('offers')),title=node('h2','Request a print');
   section.replaceChildren(back,title);
   const form=node('form',null,'mx-offer'),query=node('input'),subject=node('select'),printing=node('select'),price=node('input');
   const field=(label,control)=>{const f=node('label',label);f.append(control);return f;};
   const submit=btn('Review funded offer',null);submit.type='submit';
   query.type='search';query.placeholder='Article title';price.type='number';price.min='.01';price.step='.01';price.required=true;
   price.max='100000';
   const owner=data.profile;
   const funding=node('div',null,'mx-funding');
   const shortfall=node('small');
   shortfall.setAttribute('role','status');
   function updatePrice(){
     const cash=e().state.wallet.cents;
     const gap=Math.max(1,Math.round(Number(price.value)*100))-cash;
     balance.textContent=ex().cash(cash);
     funding.hidden=gap<=0;
     shortfall.textContent=gap>0?'You need '+ex().cash(gap)+' more in game cash.':'';
     submit.disabled=!printing.value||gap>0;
   }
   // Leave the draft mounted under the counter. Recheck the owner and free slot on return.
   async function resumeOffer(){
     if(!d.open||!form.isConnected)return;
     const turn=++generation;
     const valid=()=>turn===generation&&d.open&&form.isConnected;
     form.inert=true;
     status.textContent='Checking your offer slots…';
     let next;
     try{next=await book();}
     catch{
       if(valid()){
         const retry=btn('Try again',resumeOffer);
         status.replaceChildren('Could not check your offer slots. ',retry);
         retry.focus();
       }
       return;
     }
     if(!valid())return;
     status.textContent='';form.inert=false;
     if(!window.OddAccount?.signedIn||next.profile!==owner){d.close();return;}
     data=next;
     if(!canPost(data)){paint();focusPanel();return;}
     updatePrice();price.focus();
   }
   const earn=(label,tab)=>btn(label,()=>window.OddCounter.open(tab,resumeOffer,undefined,'Back to offer'));
   funding.append(shortfall,earn('View challenges','daily'),earn('Sell extra cards','sale'));
   price.oninput=updatePrice;
   function choose(){
     const card=cards.get(subject.value);printing.replaceChildren();
     if(!requestable(card))return updatePrice();
     if(prefill?.editionKeys){
       for(const opt of window.WikiSpecialPrints.pool(card)){
         if(prefill.editionKeys.includes(opt.key))printing.add(new Option('Full Art · '+opt.name,'Full Art/'+opt.key));
       }
       return updatePrice();
     }
     for(const finish of ['Standard','Holographic'])printing.add(new Option(finish+' · Any printing',finish));
     printing.add(new Option('Collector Foil','Holographic/collectorfoil'));
     if([...window.WikiEditions.full,...window.WikiEditions.authoredFull].includes(card.id)){
       printing.add(new Option('Full Art · Any printing','Full Art'));
       if(!card.featurePrint)for(const opt of window.WikiSpecialPrints.pool(card))printing.add(new Option(opt.name,'Full Art/'+opt.key));
     }
     if(['luna','aurora','nautilus','orrery',...window.WikiEditions.illustrators].includes(card.id))printing.add(new Option('Illustrator','Illustrator'));
     updatePrice();
   }
   query.oninput=()=>{
     const q=query.value.trim().toLowerCase();subject.replaceChildren();
     if(q)for(const card of cards.values()){
       if(!requestable(card)||!card.title.toLowerCase().includes(q))continue;
       subject.add(new Option(card.title,card.id));if(subject.length>=60)break;
     }
     choose();
   };
   subject.onchange=choose;
   if(prefill?.id){
     query.value=prefill.title;
     subject.add(new Option(prefill.title,prefill.id));
   }
   choose();
   if(prefill?.editionKeys){
     form.append(node('strong',prefill.title));
     if(!printing.length)form.append(node('p','This edition is unavailable for offers.'));
   }else form.append(field('Search articles',query),field('Subject',subject));
   form.append(field('Edition',printing),field('Offer in game dollars',price),
     node('p','The exchange holds your offer in game cash. If a dealer sells below your price, you collect the difference with the print.'),funding,submit);
   form.onsubmit=ev=>{
     ev.preventDefault();updatePrice();
     if(submit.disabled||!price.reportValidity()||!subject.value||!printing.value)return;
     const ask=Math.round(Number(price.value)*100),[finish,stamp='']=printing.value.split('/');
     confirmTrade('Fund '+ex().cash(ask),'Reserve '+ex().cash(ask)+' for '+subject.selectedOptions[0].text+' · '+printing.selectedOptions[0].text+'.',
       'postOffer',{subject:subject.value,finish,stamp,ask},null,()=>{
         section.replaceChildren(back,title,form);updatePrice();price.focus();
       });
   };
   section.append(form);
   if(prefill?.id)price.focus();else query.focus();
 }
 function inspectProtected(matches){
   return btn('Inspect protected '+(matches.length===1?'print':'prints'),
     ()=>window.WikiInspectCard.open(matches,matches[0],'Protected prints'));
 }
 function offerBoard(){
   // Service availability and the collector's posting limit are independent.
   // A missing board must never look like an enabled, empty marketplace.
   const active=Array.isArray(data.offers),signed=window.OddAccount?.signedIn;
   const overview=node('div',null,'mx-offer mx-standing'),actions=node('div',null,'mx-funding');
   section.append(overview);
   if(!active)overview.append(node('h3','Standing offers are not open yet.'),
     node('p','Posting and selling to standing offers are unavailable. You can still browse current listings.'));
   else overview.append(node('p','Collectors reserve game cash to request a print. Sell a matching loose copy or post your own request.'));
   if(signed){
     const opened=e().state.packsOpened||0,slots=e().gear.offerSlots(opened);
     const next=[20,75,200].find(n=>opened<n);
     if(active){
       const used=data.offers.filter(o=>o.mine&&!o.ready).length;
       overview.append(node('strong','Your offers · '+used+' of '+slots+' slots used'));
       if(used<slots)actions.append(btn('Post a standing offer',()=>offerForm()));
       else if(used)overview.append(node('p','Withdraw an open offer to free a slot.'));
     }
     if(next){
       overview.append(node('p',(active?'Posting slots unlock':'When the board opens, posting slots unlock')+
         ' at 20, 75 and 200 packs opened. '+opened+' / '+next+' toward your next slot.'));
       actions.append(btn('Go to Pack Room',()=>window.OddPackRoom.open({
         returnLabel:'Back to Standing offers',onReturn:()=>open(null,null,false,undefined,null,'offers')
       })));
     }
   }else if(active)actions.append(signIn());
   if(!active||!data.offers.length){
     actions.append(btn('Browse listings',()=>navigate('buy')));
     if(Array.isArray(data.bounties))actions.append(btn('View collector bounties',()=>navigate('bounties')));
   }
   actions.append(btn(active?'Refresh offers':'Check availability',async()=>{
     status.textContent='Checking standing offers…';
     const turn=generation+1;
     await refresh();
     if(turn===generation&&d.open&&mode==='offers'&&data){
       status.textContent=Array.isArray(data.offers)?'Standing offers refreshed.':'Checked just now. The board is still closed.';
       focusPanel();
     }
   }));
   overview.append(actions);
   if(!active)return;
   const board=node('div',null,'mx-gallery');section.append(board);
   const guard=protection.locks();
   for(const o of [...data.offers].sort((a,b)=>Number(b.mine)-Number(a.mine)||Number(b.ready)-Number(a.ready))){
     const copy={subject:o.subject,finish:o.finish,grade:0,serial:o.stamp?'0'.repeat(20)+'z'+o.stamp:''};
     const cell=node('article',null,'mx-tile'),caption=node('div',null,'mx-caption');
     cell.dataset.standingOffer=o.id;
     cell.append(inspectFace({...copy,preview:true}),caption);board.append(cell);
     caption.append(node('small',o.mine?'Your offer':sellerName(o.buyer)),node('h3',titleOf(copy)),node('span',o.stamp?edition(copy):o.finish+' · Any printing'),node('strong',ex().cash(o.amount),'mx-price'));
     if(o.ready)caption.append(btn('Collect print',()=>confirmTrade('Collect print','Add this print to your collection and return '+ex().cash(o.amount-o.paid)+' in change.','collectOffer',{offer:o.id})));
     else if(o.mine)caption.append(btn('Withdraw offer',()=>confirmTrade('Withdraw','Return '+ex().cash(o.amount)+' to your wallet.','withdrawOffer',{offer:o.id})));
     else if(signed){
       const owned=e().state.collection[o.subject],matches=(owned?.serials?.[o.finish]||[]).map((serial,i)=>({...copy,serial,grade:owned.prints[o.finish][i]}))
         .filter(c=>!o.stamp||c.serial.slice(20)==='z'+o.stamp);
       const items=matches.filter(c=>!guard.blocks(c.subject,c.serial,c.finish)&&!window.WikiFavorites.protected(c.serial)).sort((a,b)=>b.grade-a.grade);
       if(!items.length){
         caption.append(node('small','No matching loose print available.'));
         if(matches.length)caption.append(inspectProtected(matches));
         if(cards.has(o.subject)){
           const rule=o.finish+' · '+(o.stamp?edition(copy):'Any printing');
           const find=btn('Find this print',()=>findRequestedPrint(o,rule,cell,true));
           find.dataset.findOffer=o.id;caption.append(find);
         }
         continue;
       }
       const select=node('select');select.setAttribute('aria-label','Select exact print');
       for(const c of items)select.add(new Option(fmt(c.grade)+' · '+edition(c)+' · …'+c.serial.slice(-6),c.serial));
       previewSelection(cell,select,items);
       caption.append(select,btn('Review sale',()=>{const c=items.find(v=>v.serial===select.value);
         confirmTrade('Sell for '+ex().cash(o.amount),'Sell this exact print for '+ex().cash(o.amount)+' in funded game cash.','fillOffer',{offer:o.id,ask:o.amount,copies:[c]},c);}));
     }
   }
   if(!board.childElementCount)board.append(node('p','No standing offers yet.','mx-empty'));
 }
 function findRequestedPrint(b,rule,article,standing=false){
   const card={...cards.get(b.subject),finish:b.finish};
   if(standing)card.request={stamp:b.stamp,label:'Standing offer',rule,back:'‹ Back to offer',returnToOffer:()=>finder.close()};
   else card.bounty={...b,rule};
   if(b.stamp&&b.finish==='Full Art'){
     card.editionKeys=[b.stamp];
     card.editionLabel=window.WikiSpecialPrints.byKey(b.stamp)?.name||b.stamp;
   }
   // Keep this exact board underneath the finder, including any prior seller
   // or binder visit. A pack preview can outlive the finder that launched it.
   const behind=new Set(document.querySelectorAll('dialog[open]'));
   const finder=window.OddCatalogBrowser.showCardRoutes(card,e(),id=>{
     const guide=document.querySelector('#guide-dialog[open]');
     if(guide){behind.delete(guide);guide.close();}
     choosePack(id);
   });
   const resume=()=>queueMicrotask(async()=>{
     if(!d.open||mode!==(standing?'offers':'bounties')||!article.isConnected)return;
     const child=[...document.querySelectorAll('dialog[open]')].find(dialog=>!behind.has(dialog));
     if(child){child.addEventListener('close',resume,{once:true});return;}
     // A purchase, pull or changed filing can make a new copy eligible.
     // Don't interrupt a new review or a manual refresh while waiting.
     const turn=generation;
     let next;
     try{next=await book(!standing);}catch{
       if(article.isConnected&&turn===generation)status.textContent='Could not check '+(standing?'standing offers':'bounties')+'. Refresh offers to try again.';
       return;
     }
     if(!d.open||working||turn!==generation||!article.isConnected)return;
     const top=article.getBoundingClientRect().top;
     data=next;status.textContent='';paint();
     const row=[...section.querySelectorAll(standing?'[data-standing-offer]':'[data-bounty]')].find(el=>
       (standing?el.dataset.standingOffer:el.dataset.bounty)===b.id);
     if(!row){status.textContent='This '+(standing?'offer':'bounty')+' is no longer available.';focusPanel();return;}
     d.scrollTop+=row.getBoundingClientRect().top-top;
     const target=row.querySelector(standing?'select,[data-find-offer]':'select,[data-find-bounty]')||row;
     if(target===row)row.tabIndex=-1;
     target.focus({preventScroll:true});
   });
   finder.addEventListener('close',resume,{once:true});
 }
 function bountyBoard(){
   const board=node('div',null,'mx-gallery mx-bounties'),guard=protection.locks();
   for(const b of data.bounties||[]){
     const example={subject:b.subject,finish:b.finish,grade:0,serial:b.stamp?'0'.repeat(20)+'z'+b.stamp:''};
     const expired=!(Date.parse(b.expires)>Date.now());
     const label=b.filled?'Filled':expired?'Expired':ex().cash(b.amount)+' offered';
     const article=node('article',null,'mx-tile'),caption=node('div',null,'mx-caption');
     article.dataset.bounty=b.id;
     article.append(inspectFace({...example,preview:true}),caption);
     const rule=[b.finish,b.stamp?edition(example):'',b.maxGrade<1000000?'Float under '+fmt(b.maxGrade):'Any float'].filter(Boolean).join(' · ');
     caption.append(node('small',b.dealer+' · Game dealer','mx-seller'),node('h3',titleOf(example)),node('span',rule),node('strong',label,'mx-price'));
     caption.append(node('small',(b.originalOnly?'Player-pulled, never traded · ':'')+'One copy · Ends '+new Date(b.expires).toLocaleDateString()));
     if(!b.filled&&!expired&&window.OddAccount?.signedIn){
       const owned=e().state.collection[b.subject], serials=owned?.serials?.[b.finish]||[];
       const matches=serials.map((serial,i)=>({...example,serial,grade:owned.prints[b.finish][i]}))
         .concat(data.listings.filter(l=>l.mine&&l.subject===b.subject&&l.finish===b.finish).map(l=>({...l,listed:true})))
         .filter(c=>matchesBounty(b,c,data));
       const candidates=matches.filter(c=>!guard.blocks(c.subject,c.serial,c.finish)&&!window.WikiFavorites.protected(c.serial));
       if(candidates.length){
         const choose=node('select');choose.setAttribute('aria-label','Choose exact print of '+titleOf(example));
         candidates.sort((a,z)=>z.grade-a.grade);
         for(const c of candidates)choose.append(new Option((c.listed?'Listed':'Loose')+' · '+fmt(c.grade)+' · …'+c.serial.slice(-8),c.serial));
         if(initialPrint?.serial&&candidates.some(c=>c.serial===initialPrint.serial))choose.value=initialPrint.serial;
         previewSelection(article,choose,candidates);
         caption.append(choose,btn('Review sale for '+ex().cash(b.amount),()=>{
           const c=candidates.find(x=>x.serial===choose.value);
           const input={bounty:b.id,ask:b.amount,serial:c.serial,listed:!!c.listed,copies:[{serial:c.serial,subject:c.subject,finish:c.finish}]};
           confirmTrade('Accept '+ex().cash(b.amount),'Sell this exact print to '+b.dealer+' for '+ex().cash(b.amount)+' in game cash.'+(c.listed?' This closes your Buy Now listing.':''),'bounty',input,c,paint);
         }));
       }else{
         caption.append(node('small','No eligible loose print or listing.'));
         if(matches.length){
           const home=guard.filed.get(matches[0].serial)?.deck?.title;
           caption.append(node('small',home?'Filed in '+home+' · Protected': 'Matching prints are protected.'),inspectProtected(matches));
         }
         if(cards.has(b.subject)){
           const find=btn('Find this print',()=>findRequestedPrint(b,rule,article));
           find.dataset.findBounty=b.id;
           caption.append(find);
         }
       }
     }else if(!b.filled&&!expired)caption.append(signIn());
     board.append(article);
   }
   if(!board.childElementCount)board.append(node('p','No collector offers right now.','mx-empty'));
   section.append(board,btn('Refresh offers',()=>refresh()));
 }
 function offerShortcut(){
   if(!tradeOffer)return;
   const target=tradeOffer.target;
   const row=node('p',titleOf(target)+' · '+edition(target)+' · …'+target.serial.slice(-8)+' ','mx-sell-hint');
   row.append(btn('Return to offer',event=>resumeTrade(event.currentTarget,false)));
   section.append(row);
 }
 async function resumeTrade(button,toListing){
   if(working||!tradeOffer)return;
   const offer=tradeOffer,{target,route}=offer;
   button.disabled=true;status.textContent='Checking the listing…';
   let fresh;
   try{fresh=await book();}
   catch(err){
     if(button.isConnected){button.disabled=false;status.textContent=err.message;}
     return;
   }
   if(!d.open||!button.isConnected||tradeOffer!==offer)return;
   data=fresh;status.textContent='';
   if(!window.OddAccount?.signedIn||data.profile!==offer.profile){navigate('buy');return;}
   const copy=currentListing(target);
   if(!toListing&&copy&&Array.isArray(data.swaps)&&!window.WikiMonthly?.isSerial(copy.serial)){
     tradeDesk(copy);return;
   }
   let back=tradeBack;
   tradeOffer=tradeBack=null;
   if(route){
     ({mode,initialCard,search,order,finish,onlyMissing,affordable,sellerType,marketPages,filtersOpen}=route);
     const parent=route.parent;
     if(copy&&parent?.serials){
       back=()=>restoreComparison(parent,route.position);
       back.context=()=>parent;
     }
     resultPosition=parent&&(!back||!copy)?parent.outer:route.position;
   }else{mode='trades';resultPosition=null;}
   if(copy&&route){
     markStation();
     listing(copy,back||returnToResults);
     d.scrollTop=route.scroll;
     section.querySelector('[data-offer-trade]')?.focus({preventScroll:true});
   }else returnToResults();
   if(!copy||!toListing)status.textContent='This listing is no longer available for trade.';
 }
 function tradeDesk(copy,back){
   if(back){
     // Carry data across a trip to My Cards, never callbacks into a closed dialog.
     tradeBack=back;
     tradeOffer={target:copy,profile:data.profile,route:{mode,initialCard,search,order,finish,onlyMissing,
       affordable,sellerType,marketPages,filtersOpen,scroll:d.scrollTop,position:resultPosition,parent:back.context?.()}};
   }else if(!copy)tradeOffer=tradeBack=null;
   mode='trades';markStation();
   const backToListing=tradeOffer?.route?event=>resumeTrade(event.currentTarget,true):null;
   window.WikiTrades.draw({section,data,copy,btn,node,face:inspectFace,edition,titleOf,sellerName,navigate,refresh,focusPanel,status,backToListing});
 }
 function markStation(){
   extra.open=false;
   summary.classList.toggle('current',['profile','settings','bounties','alerts','offers','trades'].includes(mode));
   for(const tab of tools.children)tab.setAttribute('aria-pressed',String(tab.dataset.mode===(mode==='sales'?'mine':mode==='bulkList'?'list':mode)));
 }
 function paint(){
   loadNext=null;
   // A sale may have arrived while a receipt or another panel was open.
   if((mode==='sales'||mode==='alerts')&&data?.profile&&data.profile===snapshot?.profile)data=snapshot;
   const inbox=updateHeader();
   balance.textContent=ex().cash(e().state.wallet.cents);
   markStation();
   if(mode==='profile'||mode==='settings'){openProfile(mode==='settings');return;}
   if(inbox)section.replaceChildren();
   else section.replaceChildren(node('h2',mode==='offers'?'Standing offers':mode==='bounties'?'Collector bounties':mode==='auctions'?'24-hour auctions':mode==='alerts'?'Notifications':mode==='list'?'List a card':mode==='mine'?'My listings':'Cards for sale',mode==='buy'?'sr-only':''));
   if(!window.OddAccount?.signedIn&&!['buy','auctions','bounties','offers'].includes(mode)){section.append(node('p',mode==='alerts'?'Sign in to see notifications.':mode==='trades'?'Sign in to trade cards with collectors and game dealers.':'Sign in to manage your listings.'),signIn());return;}
   if(!data){section.append(btn(mode==='alerts'?'Reload notifications':'Reload listings',()=>refresh()));return;}
   if(mode==='trades'){tradeDesk();return;}
   if(mode==='sales'){salesReport();return;}
   if(mode==='bulkList'){bulkList();return;}
   if(mode==='offers'){
     if (initialCard && startMode==='offers' && requestable(initialCard) && canPost(data)) {
       const target=initialCard; initialCard=null; offerForm(target);
     } else offerBoard();
     return;
   }
   if(mode==='bounties'){bountyBoard();return;}
   if(mode==='alerts'||mode==='auctions'){auctionRows(mode==='alerts');return;}
   if(mode==='list'){
     if(initialPrint){
       const c=initialPrint;initialPrint=null;
       const holdings=e().state.collection[c.subject];
       if(holdings?.serials?.[c.finish]?.includes(c.serial)&&!window.WikiMonthly?.isSerial(c.serial)&&!window.WikiFavorites.protected(c.serial)){pricePrint(c,null);return;}
       status.textContent='This print is missing or protected. Choose another copy.';
     }
     sellBinder();
   }else if(mode==='mine')myListings();else listPage(false);
 }
 d.addEventListener('cancel',ev=>{if(working)ev.preventDefault();});
 balance.textContent=ex().cash(e().state.wallet.cents);
 const ticker=setInterval(()=>updateShelf?.(),60000);
 function onMarket({detail:next}){
   // Never replace an open receipt, a confirmation, or a different player's inbox.
   if(working||!data||data.profile!==next.profile)return;
   const inbox=mode==='alerts'&&readStatus.isConnected;
   if(!inbox&&!(mode==='sales'&&section.querySelector('.mx-report')))return;
   const latest=book=>(book.sales||[]).reduce((id,s)=>s.seller===book.profile?Math.max(id,s.id):id,0);
   const ready=book=>auctionPickups(book).map(l=>l.id).sort().join(',');
   const updates=book=>{
     const {wishes,targets}=listingAlerts(book);
     return JSON.stringify([book.notices,wishes,targets]);
   };
   const newDay=salesDay!==new Date().toDateString()&&section.querySelector('.mx-sales,.mx-report');
   if(!newDay&&latest(data)===latest(next)&&(!inbox||ready(data)===ready(next)&&updates(data)===updates(next)))return;
   const scroll=d.scrollTop;
   const field=document.activeElement;
   const focused=field.closest('.mx-inbox-tools,.mx-inbox-period,.mx-sale-tools,.mx-sale-filters')?
     field.getAttribute('aria-label'):null;
   const anchor=scroll>0 && [...section.querySelectorAll('[data-sale-id]')].find(b=>b.getBoundingClientRect().bottom>head.getBoundingClientRect().bottom);
   const top=anchor && anchor.getBoundingClientRect().top;
   if(anchor){
     const added=Math.max(0,sellerReceipts(next).length-sellerReceipts(data).length);
     if(inbox)saleLimit+=added;
     else report.limit+=added;
   }
   data=next;paint();d.scrollTop=scroll;
   if(focused){
     const nextField=section.querySelector(field.localName+'[aria-label="'+CSS.escape(focused)+'"]');
     nextField?.focus({preventScroll:true});
     if(field.localName==='input')nextField?.setSelectionRange(field.selectionStart,field.selectionEnd);
   }
   const moved=anchor && section.querySelector('[data-sale-id="'+anchor.dataset.saleId+'"]');
   if(moved)d.scrollTop+=moved.getBoundingClientRect().top-top;
 }
 window.addEventListener('atlas:market',onMarket);
 d.addEventListener('close',()=>{
   clearInterval(ticker);window.removeEventListener('atlas:market',onMarket);generation++;d.remove();
   if(d.returnValue==='navigate')return;
   if(purchased && origin)origin.returnToBinder();
   else onClose?.();
 },{once:true});
 const firstLoad=refresh('',Boolean(origin && initialCard));
 if(saved?.scroll)firstLoad.then(()=>{
   if(d.open&&mode==='buy'&&section.querySelector('.mx-query'))d.scrollTop=saved.scroll;
 });
}
async function cardLink(parent,card,origin){
 const row=node('section',null,'finder-market');
 row.setAttribute('aria-label','Card Marketplace');
 const copy=node('div',null,'finder-market-copy'),status=node('div',null,'finder-market-status');
 status.setAttribute('role','status');
 status.textContent='Checking listings…';
 copy.append(node('strong','Marketplace'),status);
 let target=card;
 const link=btn('Open market',()=>{
   const dialog=row.closest('dialog');
   const refocus=()=>dialog?.querySelector('.finder-market-link')?.focus({preventScroll:true});
   open(refocus,target,false,undefined,null,null,{origin});
 });
 link.className='finder-market-link';
 row.append(copy,link);parent.append(row,window.WikiMarketHistory.prices(card,card.bounty?.finish||(card.request?card.finish:card.editionKeys?'Full Art':card.campaignFinish?'Archive':'Standard')));
 try{
   const data=await book(true);
   if (canPost(data) && requestable(card)) {
     const post=btn('Make an offer',()=>open(null,card,false,undefined,null,'offers',{origin}));
     post.setAttribute('aria-label','Make an offer for '+card.title);
     post.classList.add('wp-offer');
     row.after(post);
   }
   const listed=data.listings.filter(listing=>fitsFinder(card,listing));
   const offers=listed.filter(listing=>!listing.mine);
   if(offers.length){
     const lowest=offers.reduce((price,listing)=>Math.min(price,listing.ask),Infinity);
     const price=node('b',ex().cash(lowest));
     status.replaceChildren(offers.length===1?'1 copy for sale at ':offers.length+' copies for sale from ',price);
     link.textContent='View listings';
     row.classList.add('has-listings');
   }else if(listed.length){
     status.textContent='Only your listings';link.textContent='View listings';
   }else if(card.editionKeys||card.bounty||card.request){
     status.textContent='No matching editions listed';link.textContent='Check market';
   }else{
     status.textContent='No copies listed';link.textContent='Browse market';target=null;
   }
 }catch{
   status.textContent='Couldn’t load listings';
 }
}
const bell=document.querySelector('#auction-bell');
if(bell){
  bell.onclick=()=>open(null,null,false,undefined,null,'alerts');
  const check=()=>{if(!document.hidden&&window.OddAccount?.signedIn)book(true).catch(()=>{});};
  setInterval(check,60000);setInterval(pollFriends,60000);
  window.addEventListener('focus',pollFriends);window.addEventListener('wiki:ready',pollFriends,{once:true});
  window.addEventListener('focus',check);
  document.addEventListener('visibilitychange',check);
  window.addEventListener('online',check);
  check();
}
window.WikiMarket={identityPrompt,revealBounty,open,listPrint:(copy,onListed)=>open(null,null,false,undefined,copy,null,{onListed}),settings:()=>open(null,null,true),cardLink,book,cachedBook,unit,rankList,bulk};
})();
