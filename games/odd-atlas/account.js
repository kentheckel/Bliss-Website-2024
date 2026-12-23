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
  let initialized=false, hasPassword=null, cloudRevision=null, checkedAt=null, cloudMounts=null;
  let retryTimer, retryDelay=2000;
  function display(text,tag) {
    message=text; phase=tag;
    document.querySelectorAll('[data-cloud-state]').forEach(el=>{el.textContent=text;});
    document.querySelectorAll('[data-cloud-phase]').forEach(el=>el.dataset.cloudPhase=tag);
    document.dispatchEvent(new Event('atlas:account'));
  }
  const request=async(method,payload)=>{
    const controller=new AbortController();
    // Mobile uploads can wait behind the exchange's 23-second upstream deadline.
    const timeout=setTimeout(()=>controller.abort(),28000);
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
  function noteCloud(revision,snapshot){
    cloudRevision=revision;checkedAt=Date.now();
    const p=parse(snapshot)?.pocket;
    cloudMounts=p?(p.mounts||[{id:p.equipped}]).map(m=>m?.id||null):null;
  }
  function remember(revision,snapshot) {
    const update={revision,snapshot};accepted=update;noteCloud(revision,snapshot);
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
    noteCloud(remote.revision,remote.snapshot);
    const local=snapshot();
    if (remote.snapshot && !window.OddEngine.parseSave(remote.snapshot)) {
      enabled=false;
      const v=parse(remote.snapshot)?.version;
      display(v>8?'Update WikiTCG to read this save.':'Account save could not be verified. Both copies have been kept.','error');return false;
    }
    if (remote.snapshot===local) {remember(remote.revision,local);return true;}
    if (remote.revision===accepted.revision && (!remote.snapshot || accepted.snapshot===remote.snapshot)) {
      // A previous client could record the trade revision before the device
      // accepted the print. Never upload a pre-trade wallet over that receipt.
      if(remote.snapshot && (parse(local)?.wallet?.marketStamp||null)!==(parse(remote.snapshot)?.wallet?.marketStamp||null)){
        conflict=remote;display('Your account has a different trade history. Compare the two collections.','conflict');return false;
      }
      return true;
    }
    if (!fresh && mergeDeposit(remote)) return true;
    if (fresh || local===accepted.snapshot) {
      if (remote.snapshot) install(remote.snapshot);
      remember(remote.revision,remote.snapshot); return true;
    }
    conflict=remote;
    display('Two devices have different progress. Choose a save.','conflict');
    return false;
  }
  function clearRetry(){clearTimeout(retryTimer);retryTimer=undefined;retryDelay=2000;}
  function retryLater(){
    if(!enabled || conflict || document.hidden || !owner || retryTimer || navigator.onLine===false)return;
    retryTimer=setTimeout(()=>{retryTimer=undefined;cycle(true);},retryDelay);
    retryDelay=Math.min(30000,retryDelay*2);
  }
  function schedule() {
    if (!enabled || conflict) return;
    display('Saving…','saving');
    // Start on the current turn. Changes while a write is in flight share
    // the next snapshot and are flushed as soon as the server acknowledges it.
    if(busy){repeat=true;return;}
    if(timer)return;
    const job=timer={};
    Promise.resolve().then(()=>{if(timer===job)cycle(false);});
  }
  async function cycle(checkRemote,requireSave=false) {
    if (!enabled || conflict) return;
    if (busy) {repeat=true;return;}
    timer=undefined;
    busy=true;
    let initialWrite=false;
    try {
      if (checkRemote || !onlineIdentity) {
        const remote=await request('GET');
        if (remote.guest) {display('Sign in to sync · device copy retained','guest');onlineIdentity=false;clearRetry();return;}
        onlineIdentity=true;
        if (!compare(remote)) return;
        initialWrite=requireSave && !remote.snapshot;
      }
      // Never send a memory-only or unrecognized device save to the cloud.
      if(!window.OddEngine.storageAvailable){enabled=false;display('Device save needs attention. Download your backup.','error');return;}
      const raw=snapshot();
      if (initialWrite || raw!==accepted.snapshot) {
        if(!window.OddEngine.parseSave(raw)){enabled=false;display('This device save could not be verified. Download your backup.','error');return;}
        const result=await request('PUT',{owner,revision:accepted.revision,snapshot:raw});
        if(result.guest) {display('Sign in to sync · device copy retained','guest');onlineIdentity=false;clearRetry();return;}
        if(result.stale) {
          const revision=accepted.revision;
          if(compare(await request('GET'))){
            if(accepted.revision!==revision || snapshot()===accepted.snapshot) repeat=true;
            else {display('Cloud rejected this save · device copy retained','offline');retryLater();}
          }
          return;
        }
        if(!Number.isSafeInteger(result.revision)||result.revision<=accepted.revision)throw Error('Save acknowledgement missing');
        remember(result.revision,raw);
      }
      if(snapshot()===accepted.snapshot){clearRetry();display(accepted.revision?'Saved to account':'Account connected',accepted.revision?'saved':'ready');}else repeat=true;
    } catch {onlineIdentity=false;display('On this device · sync pending','offline');retryLater();}
    finally {
      busy=false;
      if(repeat){repeat=false;if(phase!=='offline' && phase!=='guest')schedule();}
      // A market check may finish before the first successful sync after reconnecting.
      if(!requireSave && (phase==='saved'||phase==='ready') && pendingDeposit)deposit();
    }
  }
  async function syncNow(){
    timer=undefined;
    for(let i=0;busy&&i<300;i++)await new Promise(ok=>setTimeout(ok,100));
    if(!owner||!enabled||conflict||busy)return false;
    await cycle(true,true);
    return Boolean(phase==='saved' && !conflict && snapshot()===accepted.snapshot);
  }
  async function trade(action,input,reviewed){
    if(!owner||conflict)throw Error('Sign in and sync your binder before trading.');
    for(let i=0;busy&&i<80;i++)await new Promise(ok=>setTimeout(ok,100));
    if(busy)throw Error('A save is in progress. Try again.');
    await cycle(true,true);
    if(!enabled||!onlineIdentity||conflict||busy||phase==='offline'||snapshot()!==accepted.snapshot)throw Error('Finish syncing your binder, then review the trade again.');
    const before=snapshot();
    window.WikiBinderSales.verify(action,input,reviewed,before);
    busy=true;timer=undefined;
    let recheck=false;
    try{
      const response=await fetch('/api/odd-market',{method:'POST',credentials:'same-origin',cache:'no-store',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({action,input,revision:accepted.revision}),signal:AbortSignal.timeout(24000)});
      recheck=response.status===409 || response.status>=500;
      const result=await response.json();
      if(result.remote?.owner===owner){
        if(action==='claim'){
          if(!compare(result.remote))throw Error('Sync your account to see the updated balance.');
        }else if(before===snapshot()){install(result.remote.snapshot,'atlas:trade',action);remember(result.remote.revision,result.remote.snapshot);}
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
    const other=conflict,local=snapshot();
    if(!useCloud){
      const device=parse(local),cloud=parse(other.snapshot);
      // Trades are authoritative on the server. A stale device cannot erase
      // an already settled sale or purchase, even after an explicit choice.
      if(!device || !window.OddEngine.parseSave(local) || device.wallet?.marketHold || (device.wallet?.marketStamp||null)!==(cloud?.wallet?.marketStamp||null)){
        display('Cloud has newer marketplace activity or the device save cannot be verified. Download both copies before choosing.','conflict');return;
      }
    }
    const kept=write(key+'.recovery',useCloud?local:other.snapshot);
    if (!kept) {display('Device storage is full. Both copies are unchanged. Free space and try again.','conflict');return;}
    if(useCloud){try{install(other.snapshot);}catch{display('Could not store the account copy. Your backup is retained.','conflict');return;}}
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
    if(remote?.owner && Number.isInteger(remote.revision))noteCloud(remote.revision,remote.snapshot);
    await loadScripts([...document.querySelectorAll('script[data-game]')].map(s=>s.dataset.game));
    if (window.OddEngine.storageAvailable) {
      enabled=Boolean(owner);
      // Engine initialization may normalize an already-synced local snapshot.
      // That is not a new player edit and must not manufacture a conflict.
      if (remote?.owner && compare(remote,!before || before===accepted.snapshot)) {
        await cycle(false,!remote.snapshot);
      }
      else if(!remote) {display('On this device · sync pending','offline');retryLater();}
      else if(remote.guest) display('Sign in to save','guest');
    } else display('Device save needs attention','error');
    await loadScripts(['app.js']);
    initialized=true;
    deposit();
    // iOS can suspend a tab before a debounced PUT finishes. The device
    // snapshot is already durable; reconcile it immediately on return.
    const resume=()=>{if(!document.hidden && owner)cycle(true);};
    window.addEventListener('online',()=>owner?resume():location.reload());
    window.addEventListener('pageshow',resume);
    window.addEventListener('focus',resume);
    window.addEventListener('pagehide',()=>{if(enabled && !busy && snapshot()!==accepted.snapshot)cycle(false);});
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')resume();else if(enabled && !busy && snapshot()!==accepted.snapshot)cycle(false);});
    if (owner) setInterval(resume,20000);
  }
  async function cloudBackup(){
    // This is a read-only export, independent of local storage and sync state.
    const remote=await request('GET');
    if(!owner || remote.owner!==owner || typeof remote.snapshot!=='string' || !remote.snapshot)throw Error('Could not read this account save. Your existing collection was not changed.');
    noteCloud(remote.revision,remote.snapshot);
    return {snapshot:remote.snapshot,revision:remote.revision};
  }
  window.OddAccount={trade,cloudBackup,syncNow,get checkedAt(){return checkedAt;},get cloudMounts(){return cloudMounts?.slice()||null;},get cloudRevision(){return cloudRevision;},get deviceSnapshot(){return read(key);},get storageKey(){return key;},get phase(){return phase;}, get message(){return message;},
    get conflict(){return conflict;}, get recovery(){return read(key+'.recovery');}, changed:schedule,choice, retry:syncNow, signingOut(){enabled=false;timer=undefined;clearRetry();remove(lastOwner);}, get hasPassword(){return hasPassword;}, get signedIn(){return Boolean(owner);}};
  start().catch(()=>{const target=document.querySelector('#main');target.replaceChildren();const p=document.createElement('p');
    p.textContent='The game could not finish opening.'; const b=document.createElement('button'); b.type='button'; b.className='btn btn-light'; b.textContent='Try again'; b.onclick=()=>location.reload();target.append(p,b);});
})();



