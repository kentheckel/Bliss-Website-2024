(function(){
'use strict';
let floors={},available=false;
const ex=()=>window.OddExchange,e=()=>window.OddEngine;
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
function btn(text,fn){const b=node('button',text,'btn btn-line');b.type='button';b.onclick=fn;return b;}
const fmt=n=>(n/1000000).toFixed(6);
async function book(){const r=await fetch('/api/odd-market',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('Could not load current listings.');const data=await r.json();if(!Array.isArray(data.listings))throw Error('Could not load current listings.');floors=data.floors;available=true;return data;}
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
function open(onClose){
 const d=node('dialog',null,'guide-dlg counter-dlg');d.setAttribute('aria-label','Card marketplace');
 const head=node('div',null,'dialog-top'),title=node('h2','Card marketplace'),section=node('section',null,'guide-inner'),status=node('p','Loading listings…');status.setAttribute('role','status');
 head.append(title,btn('Close',()=>d.close()));d.append(head,status,section);document.body.append(d);d.showModal();
 let data=null,generation=0,mode='buy',working=false,search='',order='price';
 const cards=new Map(window.ODD_CARDS.map(c=>[c.id,c]));
 async function refresh(message){const turn=++generation;try{const next=await book();if(turn!==generation||!d.open)return;data=next;status.textContent=message||'';paint();}catch(err){status.textContent=err.message;section.replaceChildren(btn('Retry',()=>refresh()));}}
 function confirmTrade(label,description,op,input){section.replaceChildren(node('h3',label),node('p',description),btn('Back',paint),btn(label,async()=>{if(working)return;working=true;section.querySelectorAll('button').forEach(b=>b.disabled=true);try{if(op==='list'&&window.WikiFavorites.protected(input.copies[0].serial))throw Error('This favorite is protected.');await window.OddAccount.trade(op,input);await refresh(op==='list'?'Listed. Your print is held for the buyer.':op==='buy'?'Purchased. The print is in your binder.':op==='claim'?'Proceeds added to your game balance.':'Listing canceled. The print is back in your binder.');}catch(err){await refresh(err.message);}finally{working=false;}}));}
 function paint(){if(!data)return;const signed=window.OddAccount?.signedIn;
  section.replaceChildren();const tabs=node('div',null,'counter-tabs');
  for(const [id,label] of [['buy','Browse listings'],['list','List a card'],['mine','My listings']]){const b=btn(label,()=>{mode=id;search='';paint();});b.setAttribute('aria-pressed',String(mode===id));tabs.append(b);}section.append(tabs);
  if(!signed)section.append(node('p','Sign in to a collector account to buy or list a card.'));
  if(mode==='list'){if(!signed)return;const form=node('div',null,'trade-form'),filter=node('input'),choice=node('select'),price=node('input');
   filter.placeholder='Find an owned card';filter.setAttribute('aria-label','Find an owned card');choice.setAttribute('aria-label','Choose the exact copy to list');price.type='number';price.min='0.01';price.step='0.01';price.max='100000';price.setAttribute('aria-label','Asking price in game dollars');price.placeholder='Price in game dollars';
   let options=[];const update=()=>{options=[];choice.replaceChildren();for(const [id,c] of Object.entries(e().state.collection)){
     const card=cards.get(id);if(!card||!card.title.toLowerCase().includes(filter.value.trim().toLowerCase()))continue;
     for(const f of ex().finishes){if(!ex().price(card,f))continue;const grades=c.prints?.[f]||[],earned=grades.length-(c.purchased?.[f]||0);
      for(let i=0;i<grades.length;i++){if(options.length>=250)break;const s=c.serials?.[f]?.[i];if(!s||window.WikiFavorites.protected(s))continue;const opt=node('option',card.title+' · '+f+' · '+fmt(grades[i])+processLabel(id,f,grades[i],s)+(i>=earned?' · purchased pack':''));opt.value=String(options.length);choice.append(opt);options.push({subject:id,finish:f,serial:s,label:opt.textContent});}}}
     review.disabled=!options.length;hint.textContent=options.length?'Choose a copy by its float.':'No tradable copies match. Archive rewards stay in your binder.';};
   const hint=node('p'),review=btn('Review listing',()=>{const selected=options[Number(choice.value)],ask=Math.round(Number(price.value)*100);if(!selected||!price.checkValidity()||!Number.isSafeInteger(ask)||ask<1){status.textContent='Enter an asking price in game dollars.';return;}confirmTrade('List for '+ex().cash(ask),selected.label+' will leave your binder until it sells or you cancel.','list',{copies:[{subject:selected.subject,finish:selected.finish,serial:selected.serial}],ask});});filter.oninput=update;form.append(window.WikiFavorites.control(update),filter,choice,price,review,hint);section.append(form);update();return;}
  if(mode==='mine'&&data.proceeds)section.append(btn('Collect '+ex().cash(data.proceeds),()=>confirmTrade('Collect proceeds',ex().cash(data.proceeds)+' will move to your game balance.','claim',{})));
  const filtered=data.listings.filter(l=>mode==='mine'?l.mine:true);
  const ranks=new Map(),editions=new Map();
  for(const l of data.listings){const k=l.subject+'/'+l.finish;if(!editions.has(k))editions.set(k,[]);editions.get(k).push(l);}
  for(const copies of editions.values()){copies.sort((a,b)=>a.grade-b.grade);let rank=0;copies.forEach((l,i)=>{if(i===0||l.grade!==copies[i-1].grade)rank=i+1;ranks.set(l.serial,[rank,copies.length]);});}
  const sort=node('select');sort.setAttribute('aria-label','Sort listings');
  for(const [value,label] of [['price','Lowest price first'],['grade','Best float first']]){const o=node('option',label);o.value=value;o.selected=value===order;sort.append(o);}
  const results=node('div'),input=node('input');input.placeholder='Find a listed card';input.setAttribute('aria-label','Find a listed card');input.value=search;
  function render(){results.replaceChildren();const shown=filtered.filter(l=>(cards.get(l.subject)?.title||l.subject).toLowerCase().includes(search.toLowerCase())).sort((a,b)=>order==='grade'?a.grade-b.grade||a.ask-b.ask:a.ask-b.ask||a.grade-b.grade);
   if(!shown.length)results.append(node('p',search?'No matching listings.':mode==='mine'?'You have no active listings.':'No cards listed yet. The first collector to list a card sets its asking price.'));
   for(const l of shown){const name=cards.get(l.subject)?.title||l.subject,line=node('div',null,'market-line'),detail=node('div');detail.append(node('strong',name),node('small',l.finish+' · '+fmt(l.grade)+processLabel(l.subject,l.finish,l.grade,l.serial)+' · '+ex().cash(l.ask)),node('small','Float rank '+ranks.get(l.serial)[0]+' of '+ranks.get(l.serial)[1]+' listed for this printing'));const b=btn(l.mine?'Cancel listing':ex().cash(l.ask),()=>confirmTrade(l.mine?'Cancel listing':'Buy for '+ex().cash(l.ask),name+' · '+l.finish+' · '+fmt(l.grade),l.mine?'cancel':'buy',{serial:l.serial,ask:l.ask}));b.disabled=!signed;line.append(detail,b);results.append(line);}}
  input.oninput=()=>{search=input.value;render();};sort.onchange=()=>{order=sort.value;render();};section.append(input,sort,results,btn('Refresh listings',()=>refresh()));render();
 }
 d.addEventListener('close',()=>{generation++;d.remove();onClose?.();},{once:true});refresh();
}
window.WikiMarket={open,book,unit,rankList,bulk};
})();
