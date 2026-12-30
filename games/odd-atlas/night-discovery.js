// One measurement per saved collection. No account, card, search text or friend data.
// Set the cap for NEW saves only. Existing slips keep their original draw.
(() => {
  'use strict';
  const lastDraw=15;
  const age=86400000;
  const hints=['eighth','note','fallback','merchant','dealer','stamp','friend','gazette','receipt'];
  const routes=['search','friend','note','fallback'];
  const cohort=()=>window.OddEngine?.state.story.nightStudy;
  const found=()=>window.OddEngine?.state.story.redLink?.found;
  const allowed=()=>!window.navigator?.globalPrivacyControl&&window.navigator?.doNotTrack!=='1';
  const activeId=()=>cohort()?.id||window.OddAccount?.storageKey;
  const get=(key)=>{try{return localStorage.getItem(key);}catch{return null;}};
  const put=(key,value)=>{try{localStorage.setItem(key,value);}catch{}};
  let lastHint,observer,active,started=false;
  const sent=new Set();
  const waiting=new Set();
  function seed(s){
    // Called only on creation of a genuinely empty local slot, before first persist.
    // If a cloud collection exists its entire story replaces this temporary one.
    if(allowed()&&window.crypto?.randomUUID){
      s.story.nightStudy={id:crypto.randomUUID(),start:Date.now(),limit:lastDraw};
    }
  }
  function hint(name){
    if(!allowed()||found()||!hints.includes(name))return;
    // Passing a stamp or receipt on the way to search should not take credit
    // from an invitation the player deliberately opened.
    const passive=['gazette','stamp','receipt'];
    if(passive.includes(name)&&lastHint&&lastHint.id===activeId()&&
      !passive.includes(lastHint.name)&&Date.now()-lastHint.at<1800000)return;
    lastHint={id:activeId(),at:Date.now(),name};
    if(name==='eighth'&&cohort()){
      put('wiki.eighth.'+cohort().id,'1');
      report();
    }
  }
  function observe(element,name){
    if(!allowed()||found()||!window.IntersectionObserver||!hints.includes(name))return;
    // An off-screen classified or the reverse of an unturned card isn't a lead.
    observer??=new IntersectionObserver(items=>{
      for(const item of items){
        const el=item.target;
        if(!item.isIntersecting||item.intersectionRatio<0.6||document.hidden)continue;
        if(el.checkVisibility&&!el.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
        const box=el.getBoundingClientRect();
        const top=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2);
        if(!top||(!el.contains(top)&&!top.contains(el)&&!(el.dataset.discovery==='stamp'&&el.parentElement?.contains(top))))continue;
        observer.unobserve(el);
        hint(el.dataset.discovery);
      }
    },{threshold:0.6});
    element.dataset.discovery=name;
    observer.observe(element);
  }
  // This runs inside the original door transaction. Nothing leaves the browser
  // until the save succeeds. A legacy collection has no knowable first week.
  function enter(s,route){
    if(!allowed()||!window.crypto?.randomUUID)return;
    const previous=s.story.nightStudy;
    if(previous?.entry)return;
    const entry=Date.now();
    const elapsed=entry-lastHint?.at;
    const recent=lastHint&&lastHint.id===activeId()&&elapsed>=0&&elapsed<1800000;
    const clue=['note','friend','fallback'].includes(route)?route:recent?lastHint.name:'none';
    const info=previous||{id:crypto.randomUUID(),start:0,limit:15};
    s.story.nightStudy={...info,entry,route:routes.includes(route)?route:'other',clue,
      packs:Math.min(1000,s.packsOpened),sent:!!s.story.nightPost?.sent,
      opened:get('wiki.eighth.'+info.id)==='1'};
  }
  function report(){
    if(!started||!allowed()||!window.OddEngine?.storageAvailable||window.OddAccount?.paused)return;
    const info=cohort();
    if(!info?.id||typeof info.id!=='string'||info.id.length!==36)return;
    const {id,start,limit,entry=0,route='none',clue='none'}=info;
    const key='wiki.discovery.'+id;
    if(entry&&!found()||!entry&&found()||Date.now()-(start||entry)>63*age)return;
    const state=window.OddEngine.state;
    // Only report activation and meaningful milestones, never an idle page view.
    const packs=info.packs??Math.min(1000,state.packsOpened);
    if(!entry&&!packs&&active!==id&&!get(key))return;
    if(!entry&&Date.now()-start>=7*age&&!get(key))return;
    const opened=!!info.opened||get('wiki.eighth.'+id)==='1';
    const delivered=info.sent??!!state.story.nightPost?.sent;
    const milestone=entry?'entry':opened?'flip':delivered?'insert':packs>=3?'third':packs?'pack':'play';
    const stamp=id+'/'+milestone;
    if(waiting.has(stamp)||sent.has(stamp)||get(key)===milestone)return;
    put(key,'pending:'+milestone);
    waiting.add(stamp);
    const body=JSON.stringify({id,start,limit,entry,route,clue,sent:delivered,opened,packs});
    // No session cookie or referring path is needed. Retrying a milestone is idempotent.
    Promise.resolve().then(()=>fetch('/api/odd-market?op=discovery',{
      method:'POST',body,credentials:'omit',referrerPolicy:'origin',keepalive:true,
      headers:{'Content-Type':'application/json'},signal:window.AbortSignal?.timeout?.(9000)
    })).then(response=>{
      if(response.status!==204)return;
      sent.add(stamp);
      if(get(key)==='pending:'+milestone)put(key,milestone);
    }).catch(()=>{}).finally(()=>waiting.delete(stamp));
  }
  function start(){
    if(started||!allowed()||window.location?.hostname!=='www.antisocialfriendsclub.com')return;
    started=true;
    const play=e=>{
      if(!e.isTrusted||!cohort()||window.OddAccount?.paused)return;
      active=cohort().id;
      report();
      document.removeEventListener('click',play,true);
      document.removeEventListener('keydown',play,true);
    };
    document.addEventListener('click',play,true);
    document.addEventListener('keydown',play,true);
    window.addEventListener('atlas:ledger',()=>queueMicrotask(report));
    window.addEventListener('online',report);
    window.addEventListener('pageshow',report);
    window.addEventListener('pagehide',report);
    window.addEventListener('atlas:night-bell',report);
    report();
  }
  window.WikiDiscovery={seed,start,hint,observe,enter,lastDraw};
})();
