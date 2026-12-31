(() => {
 'use strict';
 function draw({section,data,copy,btn,node,face,edition,titleOf,sellerName,navigate,refresh,focusPanel,status,backToListing}){
   const desk=node('div',null,'wt-desk');
   section.replaceChildren(desk);
   let busy=false;
   function start(title,back){
     desk.replaceChildren();
     if(back)desk.append(backToListing?btn('Back to listing',backToListing):btn('← Trades',copy?()=>navigate('trades'):home));
     desk.append(node('h2',title));
     focusPanel();
   }
   function print(c){
     const t=node('div',null,'wt-copy');
     t.append(face(c),node('strong',titleOf(c)),node('small',edition(c)+' · '+(c.grade/1e6).toFixed(6)),node('small','#'+c.serial.slice(-8)));
     return t;
   }
   function cards(parent,list){
     const row=node('div',null,'wt-row');
     for(const c of list)row.append(print(c));
     parent.append(row);
   }
   function action(label,input){
     const b=btn(label,async()=>{
       if(busy)return;
       busy=true;b.disabled=true;status.textContent='Checking both sides…';
       try{
         await OddAccount.trade('swap',input);
         await refresh(input.verb==='collect'?'Card added to your collection.':'Trade updated.');
       }catch(error){status.textContent=error.message;b.after(node('p',error.message,'wt-error'));b.disabled=false;}
       finally{busy=false;}
     });
     return b;
   }
   const monthly=serial=>window.WikiMonthly?.isSerial(serial);
   const mine=data.listings.filter(c=>c.mine&&!monthly(c.serial));
   function compose(target,old,selection=new Map(),query=''){
     if(monthly(target.serial)){status.textContent='Monthly trophies cannot be traded.';home();return;}
     start(old?'Make a counteroffer':'Offer a trade',true);
     desk.append(node('p','You get · '+(target.dealer||sellerName(target.seller))));
     cards(desk,[target]);
     desk.append(node('h3','You give · up to 3 listed cards'));
     if(!mine.length){desk.append(node('p','List a card to make your first offer. Buyers can still purchase it while a trade is pending.'),btn('List a card',()=>navigate('list',old?null:target)));return;}
     const picked=node('div'),options=node('div',null,'wt-picker'),search=node('input');
     search.type='search';search.placeholder='Card, edition or print ID';search.setAttribute('aria-label','Find one of your listings');search.value=query;
     let limit=36;
     const review=btn('Review offer',()=>{
       const bundle=[...selection.values()];
       start('Review your trade',true);
       desk.append(node('h3','You get'));cards(desk,[target]);
       desk.append(node('h3','You give'));cards(desk,bundle);
       desk.append(node('p',target.dealer?'A matching dealer trade completes immediately. Pick up your print here.':'If accepted, these prints change hands immediately. The offer closes in 24 hours or when a listing ends.'),
         action(target.dealer?'Trade if accepted':old?'Send counteroffer':'Send offer',{verb:old?'counter':'send',id:old?.id,wanted:target.serial,seller:target.seller,give:[...selection.keys()]}),
         btn('Change cards',()=>compose(target,old,selection,search.value)));
     });
     function paint(){
       const q=search.value.trim().toLowerCase();
       options.replaceChildren();picked.replaceChildren();review.disabled=!selection.size;
       for(const c of selection.values())picked.append(btn('Remove '+titleOf(c)+' · '+edition(c)+' · …'+c.serial.slice(-8),()=>{selection.delete(c.serial);paint();}));
       for(const c of mine){
         if(selection.has(c.serial)||q&&!(titleOf(c)+' '+c.finish+' '+edition(c)+' '+c.serial).toLowerCase().includes(q))continue;
         if(options.childElementCount>=limit){
           options.append(btn('Show more listings',()=>{const next=limit;limit+=36;paint();options.children[next]?.focus();}));
           break;
         }
         const add=btn('+ '+titleOf(c)+' · '+edition(c)+' · '+(c.grade/1e6).toFixed(6)+' · …'+c.serial.slice(-8),()=>{selection.set(c.serial,c);paint();});
         add.disabled=selection.size>=3;options.append(add);
       }
       if(!options.childElementCount)options.append(node('p',q?'No other listings match.':'All of your listings are selected.'));
     }
     search.oninput=()=>{limit=36;paint();};
     desk.append(picked,review,search,options,node('p',target.dealer?'Dealers value the actual edition and condition. A favorite subject earns 50% extra. Your asking price has no effect.':'Your cards remain for sale until the trade is accepted.'));
     paint();
   }
   function home(){
     start('Trades');
     desk.append(btn('Refresh trades',()=>refresh()));
     if(!Array.isArray(data.swaps)){desk.append(node('p','Trades are unavailable in this market.'));return;}
     for(const p of data.pickups||[]){
       const box=node('article',null,'wt-offer');
       box.append(node('h3','Ready to collect'));cards(box,[p]);box.append(action('Add to collection',{verb:'collect',serial:p.serial}));desk.append(box);
     }
     for(const o of data.swaps){
       const box=node('article',null,'wt-offer'),one=o.prints.filter(c=>c.serial===o.wanted),many=o.prints.filter(c=>o.give.includes(c.serial));
       box.append(node('h3',(o.incoming?'From ':'To ')+sellerName(o.other)),node('small','Expires '+new Date(o.expires).toLocaleString()),node('h4','You get'));
       cards(box,o.incoming?many:one);box.append(node('h4','You give'));cards(box,o.incoming?one:many);
       if(o.incoming&&(monthly(o.wanted)||o.give.some(monthly))){
         box.append(node('p','Monthly trophies cannot be traded.'),action('Decline',{verb:'decline',id:o.id}));
       }else if(o.incoming){
         box.append(btn('Review trade',()=>{
           start('Review trade with '+sellerName(o.other),true);
           desk.append(node('h3','You get'));cards(desk,many);
           desk.append(node('h3','You give'));cards(desk,one);
           desk.append(node('p','Accepting removes these listings immediately. Pick up your new cards in Trades.'),
             action('Accept trade',{verb:'accept',id:o.id}));
         }),action('Decline',{verb:'decline',id:o.id}));
         for(const c of many)box.append(btn('Counter for '+titleOf(c)+' · '+edition(c),()=>compose(c,o)));
       }else box.append(action('Withdraw offer',{verb:'withdraw',id:o.id}));
       desk.append(box);
     }
     const pins=new Set(OddEngine.state.pinnedSets),files=window.WikiFiling.index(OddEngine.state);
     const picks=new Map();
     for(const c of data.listings){
       if(c.mine||monthly(c.serial)||picks.has(c.subject))continue;
       // A standard print cannot fill an edition pocket. Check physical
       // assignments too, so a spare the collector already owns wins.
       const wanted=files.targets(c.subject,c).some(({deck,card})=>
         pins.has(deck.binder?deck.id:deck.rewardKey)&&!files.slot(deck,card)&&
         !files.candidates(deck,card).some(p=>!files.bySerial.has(p.serial)));
       if(wanted)picks.set(c.subject,c);
       if(picks.size===6)break;
     }
     desk.append(node('h3',picks.size?'Missing from your pinned binders':'Start a trade'),
       node('p','Choose a listing and offer up to three of your listed cards. No cash changes hands.'));
     for(const c of picks.values())desk.append(btn(titleOf(c)+' · '+edition(c),()=>compose(c)));
     desk.append(btn('Browse listings',()=>navigate('buy')));
   }
   if(copy)compose(copy);else home();
 }
 window.WikiTrades={draw};
})();
