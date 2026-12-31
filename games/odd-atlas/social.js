(() => {
  'use strict';
  const returnKey='wiki.social.return';
  const match=hash=>/^#(?:friends(?:\/(?:[a-f0-9]{32}|activity|me|add|envelope))?|shared\/[a-f0-9-]{36})$/.test(hash);
  async function call(op,input={}){
    if(!OddAccount.signedIn)throw Error('Sign in to use Friends.');
    if(op==='mark'&&input.enabled&&window.WikiMonthly?.isSerial(input.serial))
      throw Error('Monthly trophies cannot be marked for trade.');
    if(['status','share','mark','privacy','pin','feature'].includes(op)&&OddAccount.phase!=='saved'&&!await OddAccount.syncNow())
      throw Error('Wait for your cards to finish syncing, then try again.');
    const compressed=op==='profile'&&typeof DecompressionStream==='function';
    if(compressed)input={...input,profileEncoding:'gzip-v1'};
    const response=await fetch('/api/odd-market',{method:'POST',credentials:'same-origin',cache:'no-store',
      headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(23000),
      body:JSON.stringify(op==='friendOffers'?{action:op}:{action:'social',input:{...input,op}})});
    const data=await response.json().catch(()=>null);
    if(!response.ok||!data||data.error)throw Error(data?.error||'Could not open Friends. Check your connection.');
    if(compressed&&typeof data.profileGzip==='string'){
      const bytes=Uint8Array.from(atob(data.profileGzip),c=>c.charCodeAt(0));
      const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      return new Response(stream).json();
    }
    return data;
  }
  // Keep invitations through a player sign-in without redirecting to a supplied URL.
  function route(boot=false){
    let hash=location.hash;
    try{
      const saved=JSON.parse(sessionStorage.getItem(returnKey)||'null');
      if(boot&&OddAccount.signedIn&&!match(hash)&&Date.now()-saved?.time<900000)hash=saved.hash;
      if(boot&&OddAccount.signedIn)sessionStorage.removeItem(returnKey);
      if(!OddAccount.signedIn&&match(hash))sessionStorage.setItem(returnKey,JSON.stringify({hash,time:Date.now()}));
    }catch{}
    if(!match(hash))return false;
    const [kind,key]=hash.split('/');
    if(kind==='#friends'){
      if(hash!==location.hash)history.replaceState(history.state,'',hash);
    }else{
      history.replaceState(history.state,'','#packs');
      WikiShare.visit(key);
    }
    return true;
  }
  function book(profile,entry){
    const deck=[...OddCatalogBrowser.collectingDecks(),...OACampaignCollection.rewardDecks].find(d=>d.rewardKey===entry.key);
    if(!deck)return;
    const bySerial=new Map(profile.collection?.map(c=>[c.serial,c]));
    const slot=(_,card)=>bySerial.get(entry.slots[card.id]);
    const copies=deck.cards.map(c=>slot(deck,c)).filter(Boolean);
    const visit={slot,count:()=>copies.length,candidates:()=>[],
      inspect:c=>WikiFriends.inspect(profile,c,null,copies,deck.title)};
    WikiNotebooks.open(deck,deck.cards,{visitor:visit,owned:()=>false,signal:()=>{},state:{wallet:{},collection:{}}});
  }
  async function setPin(copy,enabled){
    const {serial}=copy;
    const current=await window.WikiSocial.call('status',{serial});
    if(current.pinned===enabled)return;
    if(current.setPin)await window.WikiSocial.call('pin',{serial,enabled});
    else await OddAccount.trade('showcase',{copies:[copy]});
    window.dispatchEvent(new Event('wiki:case'));
  }
  window.WikiSocial={call,route,book,setPin};
})();
