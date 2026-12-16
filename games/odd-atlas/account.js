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
  let initialized=false, hasPassword=null;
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
      if (response.status===409) return {stale:true};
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
    const update={revision,snapshot};accepted=update;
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
  function compare(remote, fresh=false) {
    if (remote.owner!==owner) {display('Account changed. Reload to open its collection.','switched');enabled=false;return false;}
    const local=snapshot();
    if (remote.snapshot && !window.OddEngine.parseSave(remote.snapshot)) {
      enabled=false;display('A newer game edition is needed for this cloud save.','error');return false;
    }
    if (remote.snapshot===local) {remember(remote.revision,local);return true;}
    if (remote.revision===accepted.revision && (!remote.snapshot || accepted.snapshot===remote.snapshot)) return true;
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
  async function cycle(checkRemote) {
    if (!enabled || conflict) return;
    if (busy) {repeat=true;return;}
    busy=true;
    try {
      if (checkRemote || !onlineIdentity) {
        const remote=await request('GET');
        if (remote.guest) {display('Sign in to sync','guest');onlineIdentity=false; return;}
        onlineIdentity=true;
        if (!compare(remote)) return;
      }
      const raw=snapshot();
      if (raw!==accepted.snapshot) {
        const result=await request('PUT',{owner,revision:accepted.revision,snapshot:raw});
        if(result.guest) {display('Sign in to sync','guest');onlineIdentity=false;return;}
        if(result.stale) {if(compare(await request('GET'))) repeat=true;return;}
        remember(result.revision,raw);
      }
      if(snapshot()===accepted.snapshot) display(accepted.revision?'Saved to account':'Account connected',accepted.revision?'saved':'ready');else repeat=true;
    } catch {display('On this device · sync pending','offline');}
    finally {busy=false;if(repeat){repeat=false;schedule();}}
  }
  async function trade(action,input){
    if(!owner||!onlineIdentity||conflict)throw Error('Sign in and sync your binder before trading.');
    for(let i=0;busy&&i<80;i++)await new Promise(ok=>setTimeout(ok,100));
    if(busy)throw Error('A save is in progress. Try again.');
    await cycle(true);
    if(conflict||busy||snapshot()!==accepted.snapshot)throw Error('Finish syncing your binder, then review the trade again.');
    const before=snapshot();busy=true;clearTimeout(timer);
    try{
      const response=await fetch('/api/odd-market',{method:'POST',credentials:'same-origin',cache:'no-store',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({action,input,revision:accepted.revision}),signal:AbortSignal.timeout(24000)});
      const result=await response.json();
      if(result.remote?.owner===owner){
        if(before===snapshot()){remember(result.remote.revision,result.remote.snapshot);install(result.remote.snapshot,'atlas:trade',action);}
        else if(!compare(result.remote)){
          throw Error(result.error || 'Your trade was recorded. Open account settings and choose the cloud save to see the updated binder.');
        }
      }
      if(!response.ok||result.error)throw Error(result.error||'Could not complete the trade.');
      return result;
    }finally{busy=false;schedule();}
  }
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
    window.addEventListener('online',()=>owner?cycle(true):location.reload());
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible') cycle(true);else if(enabled && !busy) cycle(false);});
    if (owner) setInterval(()=>{if(document.visibilityState==='visible') cycle(true);},20000);
  }
  window.OddAccount={trade,get storageKey(){return key;},get phase(){return phase;}, get message(){return message;},
    get conflict(){return conflict;}, get recovery(){return read(key+'.recovery');}, changed:schedule,choice, retry:()=>cycle(true), signingOut(){enabled=false;clearTimeout(timer);remove(lastOwner);}, get hasPassword(){return hasPassword;}, get signedIn(){return Boolean(owner);}};
  start().catch(()=>{const target=document.querySelector('#main');target.replaceChildren();const p=document.createElement('p');
    p.textContent='The game could not finish opening.'; const b=document.createElement('button'); b.type='button'; b.className='btn btn-light'; b.textContent='Try again'; b.onclick=()=>location.reload();target.append(p,b);});
})();
