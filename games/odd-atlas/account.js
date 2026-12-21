(() => {
  'use strict';
  const prefix='odd-atlas.';
  const legacy=prefix+'collection.v1';
  const lastOwner=prefix+'last-account';
  const legacyOwner=prefix+'local-collection-owner';
  const read=k=>{try{return localStorage.getItem(k);}catch{return null;}};
  const write=(k,v)=>{try{localStorage.setItem(k,v);return true;}catch{return false;}};
  const remove=k=>{try{localStorage.removeItem(k);}catch{}};
  const parse=s=>{try{return JSON.parse(s);}catch{return null;}};
  let owner='', key='', metaKey='', accepted={revision:0,snapshot:null}, conflict=null;
  let message='Opening collection…', phase='loading', enabled=false, onlineIdentity=false, busy=false, repeat=false, timer;
  let initialized=false, hasPassword=null, cloudRevision=null;
  function display(text,tag) {
    message=text; phase=tag;
    document.querySelectorAll('[data-cloud-state]').forEach(el=>{el.textContent=text;});
    document.querySelectorAll('[data-cloud-phase]').forEach(el=>el.dataset.cloudPhase=tag);
    document.dispatchEvent(new Event('atlas:account'));
  }
  const request=async(method,payload)=>{
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),8000);
    try {
      const response=await fetch('/api/odd-market?op=save',{method,cache:'no-store',credentials:'same-origin',signal:controller.signal,
        ...(payload?{headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{})});
      if (response.status===401) return {guest:true};
      if (response.status===409 && method==='PUT') return {stale:true};
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw Error('Cloud unavailable');
      return await response.json();
    } finally {clearTimeout(timeout);}
  };
  async function digest(raw) {
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
    return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
  }
  async function loadAccepted(remote) {
    const saved=parse(read(metaKey));
    if (!saved || !Number.isInteger(saved.revision)) return;
    if (Object.hasOwn(saved,'snapshot')) {remember(saved.revision,saved.snapshot);return;}
    if (saved.digest===null) {accepted={revision:saved.revision,snapshot:null};return;}
    // A different revision can arrive while this device has unsynced changes.
    // Keep that conflict visible when neither available copy matches the last sync.
    const candidates=new Set([read(key),remote?.snapshot]);
    for(const raw of candidates) {
      if(typeof raw==='string' && await digest(raw)===saved.digest) {
        accepted={revision:saved.revision,snapshot:raw};return;
      }
    }
    accepted={revision:saved.revision,snapshot:undefined};
  }
  function remember(revision,snapshot) {
    const update={revision,snapshot};accepted=update;cloudRevision=revision;
    if(snapshot===null){write(metaKey,JSON.stringify({revision,digest:null}));return;}
    digest(snapshot).then(hash=>{
      if(accepted===update) write(metaKey,JSON.stringify({revision,digest:hash}));
    }).catch(()=>{if(accepted===update) write(metaKey,JSON.stringify(update));});
  }
  function snapshot() {return read(key) || JSON.stringify(window.OddEngine.state);}
  function install(raw,eventName='atlas:restored',action) {
    if (!window.OddEngine.applySnapshot(raw)) throw Error('This save needs a newer game edition.');
    if (initialized) window.dispatchEvent(new CustomEvent(eventName,{detail:{action}}));
  }
  // A payout can finish during a pack reveal, after a local edit, or on another
  // device. Only merge a confirmed cash/stamp change against the last synced save.
  // Replacing the whole binder would dismiss the active pack and lose local edits.
  function mergeDeposit(remote) {
    if (!accepted.snapshot || !remote.snapshot || remote.revision<=accepted.revision) return false;
    const base=JSON.parse(accepted.snapshot), next=JSON.parse(remote.snapshot).wallet;
    const stamp=base.wallet?.marketStamp;
    if (!next?.marketStamp || next.marketStamp===stamp || !base.wallet) return false;
    const paid=next.cents-base.wallet.cents;
    if (!Number.isSafeInteger(paid) || paid<0) return false;
    base.wallet.cents=next.cents;
    base.wallet.marketStamp=next.marketStamp;
    if (JSON.stringify(base)!==remote.snapshot) return false;
    const saved=window.OddEngine.campaignTransaction(({wallet})=>{
      if (wallet.marketStamp!==stamp || !Number.isSafeInteger(wallet.cents+paid)) return false;
      wallet.cents+=paid;
      wallet.marketStamp=next.marketStamp;
      return true;
    });
    if (saved) remember(remote.revision,remote.snapshot);
    return saved;
  }
  function compare(remote, fresh=false) {
    if (remote.guest || !remote.owner) {display('Could not verify your account. Sign in or try syncing again.','offline');onlineIdentity=false;return false;}
    if (remote.owner!==owner) {display('Account changed. Reload to open its collection.','switched');enabled=false;return false;}
    cloudRevision=remote.revision;
    const local=snapshot();
    if (remote.snapshot && !window.OddEngine.parseSave(remote.snapshot)) {
      enabled=false;display('A newer game edition is needed for this cloud save.','error');return false;
    }
    if (remote.snapshot===local) {remember(remote.revision,local);return true;}
    if (remote.revision===accepted.revision && (!remote.snapshot || accepted.snapshot===remote.snapshot)) return true;
    if (!fresh && mergeDeposit(remote)) return true;
    if (fresh || local===accepted.snapshot) {
      if (remote.snapshot) install(remote.snapshot);
      remember(remote.revision,remote.snapshot); return true;
    }
    conflict=remote;
    display('Two devices have different progress. Choose a save.','conflict');
    return false;
  }
  function schedule() {
    if (!enabled || conflict) return;
    display('Saving…','saving');
    clearTimeout(timer);timer=setTimeout(()=>cycle(false),180);
  }
  async function cycle(checkRemote,requireSave=false) {
    if (!enabled || conflict) return;
    if (busy) {repeat=true;return;}
    busy=true;
    let initialWrite=false;
    try {
      if (checkRemote || !onlineIdentity) {
        const remote=await request('GET');
        if (remote.guest) {display('Sign in to sync','guest');onlineIdentity=false; return;}
        onlineIdentity=true;
        if (!compare(remote)) return;
        initialWrite=requireSave && !remote.snapshot;
      }
      const raw=snapshot();
      if (initialWrite || raw!==accepted.snapshot) {
        const result=await request('PUT',{owner,revision:accepted.revision,snapshot:raw});
        if(result.guest) {display('Sign in to sync','guest');onlineIdentity=false;return;}
        if(result.stale) {if(compare(await request('GET'))) repeat=true;return;}
        remember(result.revision,raw);
      }
      if(snapshot()===accepted.snapshot) display(accepted.revision?'Saved to account':'Account connected',accepted.revision?'saved':'ready');else repeat=true;
    } catch {display('On this device · sync pending','offline');}
    finally {
      busy=false;
      if(repeat){repeat=false;schedule();}
      // A market check may finish before the first successful sync after reconnecting.
      if(!requireSave && (phase==='saved'||phase==='ready') && pendingDeposit)deposit();
    }
  }
  async function trade(action,input,reviewed){
    if(!owner||!onlineIdentity||conflict)throw Error('Sign in and sync your binder before trading.');
    for(let i=0;busy&&i<80;i++)await new Promise(ok=>setTimeout(ok,100));
    if(busy)throw Error('A save is in progress. Try again.');
    await cycle(true,true);
    if(!enabled||!onlineIdentity||conflict||busy||phase==='offline'||snapshot()!==accepted.snapshot)throw Error('Finish syncing your binder, then review the trade again.');
    const before=snapshot();
    window.WikiBinderSales.verify(action,input,reviewed,before);
    busy=true;clearTimeout(timer);
    let recheck=false;
    try{
      const response=await fetch('/api/odd-market',{method:'POST',credentials:'same-origin',cache:'no-store',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({action,input,revision:accepted.revision}),signal:AbortSignal.timeout(24000)});
      recheck=response.status===409 || response.status>=500;
      const result=await response.json();
      if(result.remote?.owner===owner){
        if(action==='claim'){
          if(!compare(result.remote))throw Error('Sync your account to see the updated balance.');
        }else if(before===snapshot()){remember(result.remote.revision,result.remote.snapshot);install(result.remote.snapshot,'atlas:trade',action);}
        else if(!compare(result.remote)){
          throw Error(result.error || 'Your trade was recorded. Open account settings and choose the cloud save to see the updated binder.');
        }
      }
      if(!response.ok||result.error)throw Error(result.error||'Could not complete the trade.');
      return result;
    }catch(error){
      // A lost response can still mean the server recorded the trade. Refresh the
      // binder, but never submit the purchase again automatically.
      recheck=true;throw error;
    }finally{busy=false;if(recheck && !conflict)await cycle(true,true);else schedule();}
  }
  // Browse only signals that funds are waiting. Claim through the existing
  // revision-checked exchange, which consumes credits and records a receipt.
  let pendingDeposit=false, depositing=false;
  async function deposit() {
    if (!pendingDeposit || depositing || !initialized || !enabled || !onlineIdentity ||
        conflict || document.hidden || navigator.onLine===false) return;
    depositing=true;
    pendingDeposit=false;
    try {
      const result=await trade('claim',{});
      if(result.remote?.owner!==owner || !result.remote.snapshot)throw Error('Deposit not confirmed.');
      window.dispatchEvent(new Event('atlas:deposited'));
    } catch {
      // A lost reply may already have settled. Check the server again on the
      // next market refresh instead of replaying the displayed amount.
      window.dispatchEvent(new Event('atlas:deposit-pending'));
    } finally {depositing=false;}
  }
  window.addEventListener('atlas:market',({detail})=>{
    if(depositing)return;
    pendingDeposit=Boolean(owner && detail.profile && Number.isSafeInteger(detail.proceeds) && detail.proceeds>0);
    deposit();
  });
  function choice(useCloud) {
    if (!conflict) return;
    const other=conflict;
    const kept=write(key+'.recovery',useCloud?snapshot():other.snapshot);
    if (!kept) {display('Device storage is full. Copy your save before choosing.','conflict');return;}
    if(useCloud) install(other.snapshot);
    remember(other.revision,other.snapshot);conflict=null;
    display('Saving…','saving');cycle(true);
  }
  function loadScripts(names) {
    return Promise.all(names.map(src=>new Promise((ok,no)=>{
      const s=document.createElement('script');s.async=false;s.src='./'+src;
      s.onload=ok;s.onerror=no;document.head.append(s);
    })));
  }
  async function start() {
    let remote=null;
    try {remote=await request('GET');} catch {}
    owner=remote?.owner || (remote?.guest?'':read(lastOwner)||'');
    onlineIdentity=Boolean(remote?.owner);
    hasPassword=remote?.hasPassword ?? null;
    if(remote?.owner && Number.isInteger(remote.revision))cloudRevision=remote.revision;
    if (remote?.guest) {
      remove(lastOwner);
      if(read(prefix+'guest.claimed')) {remove(prefix+'guest');remove(prefix+'guest.claimed');}
    }
    if (owner && onlineIdentity) write(lastOwner,owner);
    key=owner?prefix+'account.'+encodeURIComponent(owner):prefix+'guest';
    metaKey=key+'.sync';
    let before=read(key);
    const previous=read(legacy);
    if (!before && previous && (read(legacyOwner)===key || (!remote?.snapshot && !read(legacyOwner)))) {
      before=previous;write(key,before);write(legacyOwner,key);
    }
    if (!before && onlineIdentity && !remote.snapshot && read(prefix+'guest') && !read(prefix+'guest.claimed')) {
      before=read(prefix+'guest');write(key,before);write(prefix+'guest.claimed',key);
    }
    await loadAccepted(remote);
    await loadScripts([...document.querySelectorAll('script[data-game]')].map(s=>s.dataset.game));
    if (window.OddEngine.storageAvailable) {
      enabled=Boolean(owner);
      if (remote?.owner && compare(remote,!before)) {
        if(!before && !remote.snapshot) remember(0,snapshot());
        await cycle(false);
      }
      else if(!remote) display('On this device · sync pending','offline');
      else if(remote.guest) display('Sign in to save','guest');
    } else display('Device save needs attention','error');
    await loadScripts(['app.js']);
    initialized=true;
    deposit();
    window.addEventListener('online',()=>owner?cycle(true):location.reload());
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible') cycle(true);else if(enabled && !busy) cycle(false);});
    if (owner) setInterval(()=>{if(document.visibilityState==='visible') cycle(true);},20000);
  }
  async function cloudBackup(){
    // This is a read-only export, independent of local storage and sync state.
    const remote=await request('GET');
    if(!owner || remote.owner!==owner || typeof remote.snapshot!=='string' || !remote.snapshot)throw Error('Could not read this account save. Your existing collection was not changed.');
    cloudRevision=remote.revision;
    return {snapshot:remote.snapshot,revision:remote.revision};
  }
  window.OddAccount={trade,cloudBackup,get cloudRevision(){return cloudRevision;},get deviceSnapshot(){return read(key);},get storageKey(){return key;},get phase(){return phase;}, get message(){return message;},
    get conflict(){return conflict;}, get recovery(){return read(key+'.recovery');}, changed:schedule,choice, retry:()=>cycle(true), signingOut(){enabled=false;clearTimeout(timer);remove(lastOwner);}, get hasPassword(){return hasPassword;}, get signedIn(){return Boolean(owner);}};
  start().catch(()=>{const target=document.querySelector('#main');target.replaceChildren();const p=document.createElement('p');
    p.textContent='The game could not finish opening.'; const b=document.createElement('button'); b.type='button'; b.className='btn btn-light'; b.textContent='Try again'; b.onclick=()=>location.reload();target.append(p,b);});
})();

