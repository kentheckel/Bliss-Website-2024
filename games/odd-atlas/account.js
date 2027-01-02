(() => {
  'use strict';
  const prefix='odd-atlas.';
  const legacy=prefix+'collection.v1';
  const guest=prefix+'guest',guestOwner=guest+'.claimed';
  const lastOwner=prefix+'last-account';
  const legacyOwner=prefix+'local-collection-owner';
  const read=k=>{try{return localStorage.getItem(k);}catch{return null;}};
  const write=(k,v)=>{try{localStorage.setItem(k,v);return true;}catch{return false;}};
  const remove=k=>{try{localStorage.removeItem(k);}catch{}};
  const parse=s=>{try{return JSON.parse(s);}catch{return null;}};
  let owner='', key='', metaKey='', accepted={revision:0,snapshot:null}, conflict=null;
  let message='Opening collection…', phase='loading', enabled=false, onlineIdentity=false, busy=false, repeat=false, timer;
  let initialized=false, hasPassword=null, cloudRevision=null, checkedAt=null, cloudMounts=null;
  let retryTimer, retryDelay=2000, queuedRead=false, checking=false, applying=false;
  let lastSent=null, bootCopy=null, trading=false, expired=false, migrationBlocked=false;
  const paused=()=>migrationBlocked || expired || Boolean(owner && !applying &&
    (checking || trading || conflict || ['error','switched','offline','guest'].includes(phase)));
  // The game still writes every action to its normal device slot synchronously.
  // Keep the common ancestor outside that storage quota for three-way reconciliation.
  // The separate in-flight marker below also covers a suspended tab losing its PUT reply.
  let database;
  async function checkpoint(value){
    if(!owner || !window.indexedDB)return null;
    try{
      database ||= new Promise((resolve,reject)=>{
        const op=indexedDB.open('odd-atlas-sync',1);
        op.onupgradeneeded=()=>op.result.createObjectStore('confirmed');
        op.onsuccess=()=>resolve(op.result);
        op.onerror=op.onblocked=reject;
      });
      const db=await database;
      return await new Promise((resolve,reject)=>{
        const tx=db.transaction('confirmed',value?'readwrite':'readonly');
        const store=tx.objectStore('confirmed');
        const op=store.get(key);
        op.onsuccess=()=>{
          if(value && !(op.result?.revision>value.revision))store.put(value,key);
        };
        tx.oncomplete=()=>resolve(op.result);
        tx.onabort=tx.onerror=reject;
      });
    }catch{return null;} // Private browsing can disable IndexedDB. Keep normal sync.
  }
  function display(text,tag) {
    message=text; phase=tag;
    document.querySelectorAll('[data-cloud-state]').forEach(el=>{el.textContent=text;});
    document.querySelectorAll('[data-cloud-phase]').forEach(el=>el.dataset.cloudPhase=tag);
    document.dispatchEvent(new Event('atlas:account'));
  }
  const request=async(method,payload,known=false)=>{
    const current=known && accepted.snapshot ? accepted : null;
    const body=payload && JSON.stringify(payload);
    // The gateway counts the UTF-8 envelope, including JSON escapes around
    // the nested snapshot. Don't repeatedly send an impossible request.
    if(body && body.length*3>4_400_000 && new TextEncoder().encode(body).length>4_400_000)return {tooLarge:true};
    const controller=new AbortController();
    // Mobile uploads can wait behind the exchange's 23-second upstream deadline.
    const timeout=setTimeout(()=>controller.abort(),28000);
    try {
      const response=await fetch('/api/odd-market?op=save',{method,cache:'no-store',credentials:'same-origin',signal:controller.signal,
        ...(current?{headers:{'X-Wiki-Revision':String(current.revision)}}:{}),
        ...(payload?{headers:{'Content-Type':'application/json'},body}:{})});
      if (response.status===401) return {guest:true};
      if (response.status===409 && method==='PUT') return {stale:true};
      if (response.status===413 && method==='PUT') return {tooLarge:true};
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw Error('Cloud unavailable');
      const result=await response.json();
      if(result.unchanged){
        if(result.owner!==owner)return result;
        if(!current || result.revision!==current.revision)throw Error('Unverified save');
        return {...result,snapshot:current.snapshot};
      }
      return result;
    } finally {clearTimeout(timeout);}
  };
  async function digest(raw) {
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
    return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
  }
  async function loadAccepted(remote) {
    if(!owner)return;
    const flight=parse(read(key+'.inflight'));
    if(remote?.owner===owner && remote.snapshot && flight?.revision+1===remote.revision &&
       flight.digest===await digest(remote.snapshot)){
      // Only accept the exact bytes that reached this account. A later local
      // action may already have replaced them in the device slot.
      remember(remote.revision,remote.snapshot);
      return;
    }
    let timeout;
    const stored=await Promise.race([checkpoint(),new Promise(ok=>{
      timeout=setTimeout(()=>ok(null),650);
    })]);
    clearTimeout(timeout);
    const saved=parse(read(metaKey));
    if(stored?.snapshot && Number.isSafeInteger(stored.revision) && (!saved || stored.revision>=saved.revision)){
      accepted=stored;return;
    }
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
    // This runs before the engine can validate the incoming record.
    cloudMounts=p?(Array.isArray(p.mounts)?p.mounts:[{id:p.equipped}]).map(m=>m?.id||null):null;
  }
  function remember(revision,snapshot) {
    if(revision===accepted.revision && accepted.snapshot===snapshot && revision>0)return;
    const update={revision,snapshot};accepted=update;noteCloud(revision,snapshot);
    if(owner)void checkpoint(update);
    lastSent=null;
    if(snapshot===null){write(metaKey,JSON.stringify({revision,digest:null}));return;}
    digest(snapshot).then(hash=>{
      if(accepted===update) write(metaKey,JSON.stringify({revision,digest:hash}));
    }).catch(()=>{if(accepted===update) write(metaKey,JSON.stringify(update));});
  }
  // Only the persisted bytes belong in a receipt or a PUT. A missing device
  // slot must never be reconstructed from an uncommitted in-memory edit.
  function snapshot() {return read(key);}
  // Writes to individual boards are synchronous on disk. Batch them into
  // the next revision, including when a tab goes into the background.
  let draftsPending = false, draftTimer, transferredGuest;
  function draftChanged() {
    if (!enabled || !owner || conflict) return;
    draftsPending = true;
    if (paused() || draftTimer) return;
    if (phase !== 'saving') display('Saving…','saving');
    draftTimer = setTimeout(()=>{draftTimer=undefined;void cycle(false);},450);
  }
  function flushDrafts() {
    if (!draftsPending) return;
    clearTimeout(draftTimer);
    draftTimer=undefined;
    draftsPending=window.WikiArchives?.flushDrafts(key,transferredGuest)===false;
    if (!draftsPending) transferredGuest=undefined;
  }
  function install(raw,expectedRaw,eventName='atlas:restored',action,purchase) {
    if (initialized && eventName==='atlas:restored' && window.OddEngine.storeDrafts) {
      const incoming=parse(raw), local=parse(expectedRaw);
      const drafts=incoming?.story?.archiveDrafts;
      if (drafts && local?.story) {
        const previous=local.story.archiveDrafts || {};
        local.story.archiveDrafts=drafts;
        // Compare wire records here. Only the drafts may change during an
        // active reveal. The engine checks the same device bytes at commit.
        if (JSON.stringify(local)===raw) {
          if (!window.OddEngine.storeDrafts(drafts,expectedRaw)) throw Error('Could not store puzzle progress.');
          const changed=Object.keys(drafts).filter(slot=>JSON.stringify(previous[slot])!==JSON.stringify(drafts[slot]));
          window.dispatchEvent(new CustomEvent('atlas:drafts',{detail:changed}));
          return;
        }
      }
    }
    applying=true;
    try{
      if (!window.OddEngine.applySnapshot(raw,purchase,expectedRaw)) throw Error('Could not store the account copy. Check device storage and other open tabs.');
    }finally{applying=false;}
    if (initialized) window.dispatchEvent(new CustomEvent(eventName,{detail:{action}}));
  }
  function installAccountCopy(raw,expectedRaw){
    try{install(raw,expectedRaw);return true;}
    catch{
      // Leave both originals exportable even if the validated remote save
      // is larger than this device's remaining storage.
      enabled=false;
      display(snapshot()!==expectedRaw?
        'Another tab changed your collection. Both copies are safe. Reload to review them.':
        'Could not store the account copy. Download both backups, free up space and reload.','error');
      return false;
    }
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
    applying=true;
    let saved;
    try{
      saved=window.OddEngine.campaignTransaction(({wallet})=>{
        if (wallet.marketStamp!==stamp || !Number.isSafeInteger(wallet.cents+paid)) return false;
        wallet.cents+=paid;
        wallet.marketStamp=next.marketStamp;
        return true;
      });
    }finally{applying=false;}
    if (saved) remember(remote.revision,remote.snapshot);
    return saved;
  }
  // Reconstruct only the effects of production on the disposable ancestor.
  // An appended tray item must account for one pack, one XP and (in the
  // Foundry) one fuel. Never classify an upgrade, purchase or tray removal
  // as a refill just because the clock advanced in the same save.
  function matchProduction(rack,after) {
    const w=rack.workshop, next=after?.workshop;
    if(!next || !rack.mounts || !after.mounts || !w.trays || !next.trays)return false;
    const stock=new Map(Object.entries(rack.stock)), xp=new Map(Object.entries(w.xp));
    const unlocks=new Set(),now=Date.now();
    for(const [i,m] of rack.mounts.entries()){
      const tray=w.trays[i], additions=next.trays[i]?.slice(tray.length);
      if(!additions?.length)continue;
      const n=after.mounts[i],kind=w.machines[i];
      if(!m || !kind || n?.id!==m.id || !(n.since>m.since) || n.since>now)return false;
      for(const item of additions){
        if(item.kind!==kind)return false;
        stock.set(item.id,(stock.get(item.id)||0)+1);
        if(!rack.unlocked.includes(item.id))unlocks.add(item.id);
        xp.set(kind,(xp.get(kind)||0)+1);
        if(kind==='foundry'){
          if(!w.fuel)return false;
          w.fuel--;
        }
        tray.push(item);
      }
      m.since=n.since;
      if(!i)rack.since=n.since;
    }
    // Different slots can finish interleaved, including identical pack IDs.
    // Compare each count independently of insertion order.
    const matches=(expected,actual)=>actual && expected.size===Object.keys(actual).length &&
      Object.entries(actual).every(([k,n])=>expected.get(k)===n);
    if(!matches(stock,after.stock) || !matches(xp,next.xp))return false;
    rack.stock=after.stock;
    w.xp=next.xp;
    for(const id of after.unlocked.slice(rack.unlocked.length)){
      if(!unlocks.delete(id))return false;
      rack.unlocked.push(id);
    }
    return !unlocks.size;
  }
  // Replay independent preferences on the branch with gameplay. Inventory,
  // spending, rewards and the trade stamp always travel together. Even two
  // positive cash deltas can represent the very same deposit or bounty.
  function reconcile(local,remote){
    if(!accepted.snapshot || !remote.snapshot || remote.revision<=accepted.revision)return false;
    // Reconcile logical records. A preference saved while offline can have
    // upgraded the device format while the common ancestor is still legacy.
    const {parseSave,serializeSave=JSON.stringify}=window.OddEngine;
    const base=parseSave(accepted.snapshot),device=parseSave(local),cloud=parseSave(remote.snapshot);
    if(!base || !device || !cloud || base.wallet?.marketHold || device.wallet?.marketHold ||
       cloud.wallet?.marketHold || device.wallet?.marketStamp!==base.wallet?.marketStamp)return false;
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    function replay(light,game){
      // Copy only the parts of the ancestor that replay can change.
      // Avoid duplicating the entire print ledger for each replay attempt.
      const original={...base,story:{...base.story},wallet:parse(JSON.stringify(base.wallet)),pocket:parse(JSON.stringify(base.pocket))};
      const out={...game,story:{...game.story}};
      // Drafts are independent of receipts, purchases and pack clocks.
      // Ignore only this field when proving that the light branch is safe.
      if (window.WikiArchives && (device.story.archiveDrafts || cloud.story.archiveDrafts)) {
        out.story.archiveDrafts=WikiArchives.mergeDrafts(device.story.archiveDrafts,cloud.story.archiveDrafts);
        if (light.story.archiveDrafts) original.story.archiveDrafts=light.story.archiveDrafts;
        else delete original.story.archiveDrafts;
      }
      for(const name of ['sound','hunt','pinnedSets']){
        if(same(light[name],base[name]))continue;
        if(!same(game[name],base[name]) && !same(game[name],light[name]))return null;
        out[name]=original[name]=light[name];
      }
      // A game update may increase a previously earned bounty on both devices.
      // Re-run the engine's one-time check on install. Never sum wallet values.
      const prior=original.wallet?.deckHonors||{};
      for(const [id,mark] of Object.entries(prior)){
        const paid=light.wallet?.deckHonors?.[id]?.cents;
        if(paid>mark.cents && paid===window.OddEngine.honorValue?.(id) && game.wallet?.deckHonors?.[id]?.cents>=mark.cents){
          original.wallet.cents+=paid-mark.cents;
          mark.cents=paid;
        }
      }
      // Two active screens may both refill the same mounted wrapper. A
      // branch with *only* clock-generated stock can be recomputed next tick.
      const rack=original.pocket,after=light.pocket;
      if(rack?.workshop){
        if(!matchProduction(rack,after))return null;
        // Keep the exact rolls when the active device didn't touch the rack.
        // Otherwise let its clocks settle, without adding the same pack twice.
        if(same(base.pocket,game.pocket))out.pocket=after;
      }else if(rack?.mounts && after?.mounts && rack.stock && after.stock && after.since>=rack.since){
        for(const [i,m] of rack.mounts.entries()){
          const n=after.mounts[i];
          if(!m || n?.id!==m.id || !(n.since>m.since))continue;
          const added=after.stock[m.id]-(rack.stock[m.id]||0);
          if(!Number.isSafeInteger(added) || added<0 || n.since>Date.now())return null;
          if(added)rack.stock[m.id]=after.stock[m.id];
          m.since=n.since;
          if(i===0)rack.since=n.since;
        }
      }
      if(!same(original,light))return null;
      try{return serializeSave(out);}catch{return null;}
    }
    const result=replay(device,cloud) || replay(cloud,device);
    if(!result || !window.OddEngine.parseSave(result))return false;
    if(result!==local){
      try{install(result,local);}catch{return false;}
    }else if(snapshot()!==local)return false;
    remember(remote.revision,remote.snapshot);
    return true;
  }
  function compare(remote) {
    if (remote.guest || !remote.owner) {display('Could not verify your account. Sign in or try syncing again.','offline');onlineIdentity=false;return false;}
    if (remote.owner!==owner) {display('Account changed. Reload to open its collection.','switched');enabled=false;return false;}
    if(!Number.isSafeInteger(remote.revision) || remote.revision<accepted.revision ||
       (!remote.snapshot && (remote.revision!==0 || accepted.revision>0))){
      display('Waiting for the latest account save. Your device copy is safe.','offline');
      onlineIdentity=false;retryLater();return false;
    }
    const local=snapshot();
    if(!local){
      enabled=false;
      display('Device save unavailable. Reload to check your account copy.','error');return false;
    }
    // An evicted device slot may still have valid sync metadata. A generated
    // starter save must never replace the account, even after an offline boot.
    const fresh=bootCopy!==null && local===bootCopy;
    if(!fresh && remote.revision===accepted.revision && remote.snapshot && remote.snapshot===accepted.snapshot && local===remote.snapshot){
      bootCopy=null;
      checkedAt=Date.now();return true;
    }
    noteCloud(remote.revision,remote.snapshot);
    if (remote.snapshot && !window.OddEngine.parseSave(remote.snapshot)) {
      enabled=false;
      const v=parse(remote.snapshot)?.version;
      const supported=window.OddEngine.saveVersion??window.OddEngine.state.version;
      display(v>supported?'Update WikiTCG to read this save.':'Account save could not be verified. Both copies have been kept.','error');return false;
    }
    if (remote.snapshot===local) {bootCopy=null;remember(remote.revision,local);return true;}
    if(fresh && remote.snapshot){
      if(!installAccountCopy(remote.snapshot,local))return false;
      bootCopy=null;
      remember(remote.revision,remote.snapshot);
      return true;
    }
    bootCopy=null;
    if(lastSent && remote.revision===lastSent.revision+1 && remote.snapshot===lastSent.snapshot){
      remember(remote.revision,remote.snapshot);
    }
    if (remote.revision===accepted.revision && (!remote.snapshot || accepted.snapshot===remote.snapshot)) {
      // A previous client could record the trade revision before the device
      // accepted the print. Never upload a pre-trade wallet over that receipt.
      if(remote.snapshot && (parse(local)?.wallet?.marketStamp||null)!==(parse(remote.snapshot)?.wallet?.marketStamp||null)){
        conflict=remote;display('Your account has a different trade history. Compare the two collections.','conflict');return false;
      }
      return true;
    }
    if (mergeDeposit(remote)) return true;
    if (local===accepted.snapshot) {
      if (remote.snapshot && !installAccountCopy(remote.snapshot,local))return false;
      remember(remote.revision,remote.snapshot); return true;
    }
    if(reconcile(local,remote))return true;
    conflict=remote;
    display('Both copies have changes. Play is paused to protect your cards and cash.','conflict');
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
    if(!checking && !trading)display('Saving…','saving');
    // Start on the current turn. Changes while a write is in flight share
    // the next snapshot and are flushed as soon as the server acknowledges it.
    if(busy){repeat=true;return;}
    if(timer)return;
    const job=timer={};
    Promise.resolve().then(()=>{if(timer===job)cycle(false);});
  }
  async function cycle(checkRemote,requireSave=false) {
    if (!enabled || conflict) return;
    if (busy) {repeat=true;queuedRead ||= checkRemote;return;}
    timer=undefined;
    checkRemote ||= queuedRead;
    queuedRead=false;
    busy=true;
    let initialWrite=false;
    try {
      if (checkRemote || !onlineIdentity) {
        const remote=await request('GET',null,true);
        if (remote.guest) {display('Sign in to sync · device copy retained','guest');onlineIdentity=false;clearRetry();return;}
        onlineIdentity=true;
        if (!compare(remote)) return;
        initialWrite=requireSave && !remote.snapshot;
      }
      // Never send a memory-only or unrecognized device save to the cloud.
      if(!window.OddEngine.storageAvailable){enabled=false;display('Device save needs attention. Download your backup.','error');return;}
      flushDrafts();
      const raw=snapshot();
      if (initialWrite || raw!==accepted.snapshot) {
        if(!window.OddEngine.parseSave(raw)){enabled=false;display('This device save could not be verified. Download your backup.','error');return;}
        // Persist a small receipt before transport. The whole latest save is
        // already on disk, including edits made while this request is pending.
        const revision=accepted.revision;
        lastSent={revision,snapshot:raw};
        try{write(key+'.inflight',JSON.stringify({revision,digest:await digest(raw)}));}
        catch{remove(key+'.inflight');}
        if(!enabled || conflict)return;
        const result=await request('PUT',{owner,revision,snapshot:raw});
        if(result.tooLarge){
          enabled=false;
          display('This save is too large to sync. Your device and account copies are safe. Download both backups.','error');return;
        }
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
      if(!queuedRead && snapshot()===accepted.snapshot){
        clearRetry();checking=false;
        if (draftsPending && draftTimer) display('Saving…','saving');
        else if (draftsPending) display('Puzzle saved locally. Check device and account save space.','draft-local');
        else display(accepted.revision?'Saved to account':'Account connected',accepted.revision?'saved':'ready');
      }else repeat=true;
    } catch {onlineIdentity=false;display('On this device · sync pending','offline');retryLater();}
    finally {
      busy=false;
      if(repeat || queuedRead){
        repeat=false;
        if(phase!=='offline' && phase!=='guest' && enabled && !conflict){
          if(queuedRead)void cycle(true);else schedule();
        }
      }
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
    if(!owner||conflict||trading)throw Error('Sign in and sync your binder before trading.');
    for(let i=0;busy&&i<80;i++)await new Promise(ok=>setTimeout(ok,100));
    if(busy)throw Error('A save is in progress. Try again.');
    await cycle(true,true);
    if(!enabled||!onlineIdentity||paused()||busy||snapshot()!==accepted.snapshot)throw Error('Finish syncing your binder, then review the trade again.');
    const before=snapshot();
    window.WikiBinderSales.verify(action,input,reviewed,before);
    busy=true;timer=undefined;
    // Deposits and read receipts can settle after the player leaves the inbox.
    // Neither changes owned prints. Merge their stamp without replacing an open pack.
    const background=action==='claim'||action==='seen';
    trading=!background;
    let recheck=false;
    try{
      const response=await fetch('/api/odd-market',{method:'POST',credentials:'same-origin',cache:'no-store',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({action,input,revision:accepted.revision}),signal:AbortSignal.timeout(24000)});
      recheck=response.status===409 || response.status>=500;
      const result=await response.json();
      if(result.remote && (result.remote.owner!==owner || !Number.isSafeInteger(result.remote.revision) ||
         result.remote.revision<accepted.revision || !window.OddEngine.parseSave(result.remote.snapshot))){
        throw Error('Checking the latest trade receipt. Do not submit again.');
      }
      if(result.remote?.owner===owner){
        if(background){
          if(!compare(result.remote))throw Error('Sync your account to see the latest update.');
        }else if(before===snapshot()){
          // A rejected trade can also carry an updated account. Only a
          // successful buy may choose a pocket before rewards are calculated.
          const purchase=action==='buy' && response.ok && !result.error && reviewed?.pocket
            ? {...reviewed.pocket,serial:input.serial} : undefined;
          install(result.remote.snapshot,before,'atlas:trade',action,purchase);
          remember(result.remote.revision,result.remote.snapshot);
        }
        else if(!compare(result.remote)){
          throw Error(result.error || 'A trade and device progress overlap. Both saves have been kept for review.');
        }
      }
      if(!response.ok||result.error)throw Error(result.error||'Could not complete the trade.');
      return result;
    }catch(error){
      // A lost response can still mean the server recorded the trade. Refresh the
      // binder, but never submit the purchase again automatically.
      recheck=true;throw error;
    }finally{
      trading=false;
      busy=false;
      if((queuedRead || recheck) && !conflict){
        checking=true;
        display('Checking account…','checking');
        await cycle(true,true);
      }
      else schedule();
    }
  }
  // Browse only signals that funds are waiting. Claim through the existing
  // revision-checked exchange, which consumes credits and records a receipt.
  let pendingDeposit=false, depositing=false;
  async function deposit() {
    if (!pendingDeposit || depositing || !initialized || !enabled || !onlineIdentity ||
        paused() || document.hidden || navigator.onLine===false) return;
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
    if(useCloud){try{install(other.snapshot,local);}catch{display('Could not store the account copy. Your backup is retained.','conflict');return;}}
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
    const claimed=read(guestOwner);
    if (remote?.guest || (!owner&&claimed)) {
      // An expired cookie is different from an explicit logout. Do not open
      // the previous account or start a parallel guest playthrough.
      expired=Boolean(read(lastOwner));
      if(claimed){
        // Older clients could mark a guest as transferred even if the new
        // slot was never written. Keep the sole copy for that login only.
        // A guest may itself be an upgraded legacy collection. Transfer its
        // old ownership too, or signing out would recreate it for the next guest.
        if((read(claimed)||!read(guest))&&(read(legacyOwner)!==guest||write(legacyOwner,claimed))){
          remove(guest);
          if(!read(guest))remove(guestOwner);
          else expired=true;
        }else expired=true;
      }
    }
    if (owner && onlineIdentity) write(lastOwner,owner);
    key=owner?prefix+'account.'+encodeURIComponent(owner):expired&&claimed?prefix+'signed-out':guest;
    let before=read(key);
    // Never let a small starter save replace a larger guest or legacy save
    // that could not be copied. Retry an interrupted ownership marker only
    // when the two copies still match byte for byte.
    function migrate(source,marker){
      const prior=read(marker);
      if(expired||(prior&&prior!==key))return;
      if(remote?.snapshot&&!(source===legacy&&prior===key))return;
      if(before&&prior)return;
      const value=read(source);
      if(!value||(before&&before!==value))return;
      if((!before&&(!write(key,value)||read(key)!==value))||(!prior&&!write(marker,key))){
        migrationBlocked=true;
        key=source;
        return;
      }
      before=value;
    }
    migrate(legacy,legacyOwner);
    if(!migrationBlocked&&onlineIdentity){
      migrate(guest,guestOwner);
      // Follow the same verified transfer as the guest collection. Signing
      // into an unrelated existing binder never claims this browser's drafts.
      if(!migrationBlocked && before && read(guestOwner)===key && read(guest))transferredGuest=guest;
    }
    metaKey=key+'.sync';
    if(!migrationBlocked)await loadAccepted(remote);
    if(remote?.owner && Number.isInteger(remote.revision))noteCloud(remote.revision,remote.snapshot);
    // Another tab may write before the engine starts, or between its first
    // save and the remaining scripts. Only the exact startup normalization
    // of a known copy (or an empty slot) can be safely superseded.
    window.OddAccount.booted=(source,written)=>{
      if(owner && (source===null || source===accepted.snapshot || source===remote?.snapshot))bootCopy=written;
    };
    try{
      await loadScripts([...document.querySelectorAll('script[data-game]')].map(s=>s.dataset.game));
      // Older cached engines do not report the bytes they consumed.
      if(!window.OddEngine.saveVersion)window.OddAccount.booted(before,snapshot());
    }finally{delete window.OddAccount.booted;}
    if(migrationBlocked){
      display('Your original collection is safe. Free up device storage, then reload to finish copying it.','error');
    }else if (window.OddEngine.storageAvailable) {
      enabled=Boolean(owner);
      // Import only the authenticated player's previous device-only puzzles,
      // after comparing the binder with the account's latest revision.
      draftsPending=enabled;
      if(enabled && accepted.snapshot && !remote?.guest)void checkpoint(accepted);
      // Engine initialization may normalize an already-synced local snapshot.
      // That is not a new player edit and must not manufacture a conflict.
      if (remote?.owner && compare(remote)) {
        await cycle(false,!remote.snapshot);
      }
      else if(!remote) {display('On this device · sync pending','offline');retryLater();}
      else if(remote.guest) display(expired?'Sign in again to continue your saved game.':'Sign in to save','guest');
    } else display('Device save needs attention','error');
    // Register before app.js so a due mount cannot refill from a stale device
    // while the foreground request is still on the wire.
    // iOS can suspend a tab before a debounced PUT finishes. The device
    // snapshot is already durable; reconcile it immediately on return.
    const resume=()=>{
      if(document.hidden || !owner || !enabled || conflict)return;
      if(checking && busy && queuedRead)return;
      checking=true;
      display('Checking account…','checking');
      void cycle(true);
    };
    window.addEventListener('offline',()=>{
      if(enabled && owner && !conflict){
        onlineIdentity=false;
        display('Offline. Progress is on this device. Reconnecting automatically…','offline');
      }
    });
    window.addEventListener('online',()=>owner?resume():location.reload());
    window.addEventListener('pageshow',resume);
    window.addEventListener('focus',resume);
    window.addEventListener('pagehide',()=>{if(enabled && !busy && (draftsPending || snapshot()!==accepted.snapshot))cycle(false);});
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')resume();else if(enabled && !busy && (draftsPending || snapshot()!==accepted.snapshot))cycle(false);});
    if(owner)setInterval(()=>{
      if(!document.hidden && !busy && navigator.onLine!==false && Date.now()-(checkedAt||0)>=9000)void cycle(true);
    },10000);
    await loadScripts(['app.js']);
    initialized=true;
    deposit();
  }
  async function cloudBackup(){
    // This is a read-only export, independent of local storage and sync state.
    const remote=await request('GET');
    if(!owner || remote.owner!==owner || typeof remote.snapshot!=='string' || !remote.snapshot)throw Error('Could not read this account save. Your existing collection was not changed.');
    noteCloud(remote.revision,remote.snapshot);
    return {snapshot:remote.snapshot,revision:remote.revision};
  }
  // The cloud must contain the actual bounty receipt before we say it synced.
  // A stale wallet balance is not proof; the player may have spent their cash.
  function binderRewardSaved(key,cents){
    const mark=parse(accepted.snapshot)?.wallet?.deckHonors?.[key];
    return Boolean(mark && mark.cents>=cents);
  }
  window.OddAccount={trade,cloudBackup,syncNow,draftChanged,get draftsPending(){return draftsPending;},binderRewardSaved,get paused(){return paused();},get expired(){return expired;},get checkedAt(){return checkedAt;},get cloudMounts(){return cloudMounts?.slice()||null;},get cloudRevision(){return cloudRevision;},get deviceSnapshot(){return read(key);},get storageKey(){return key;},get phase(){return phase;}, get message(){return message;},
    get conflict(){return conflict;}, get recovery(){return read(key+'.recovery');}, changed:schedule,choice, retry:syncNow, signingOut(){enabled=false;timer=undefined;clearRetry();remove(lastOwner);}, get hasPassword(){return hasPassword;}, get signedIn(){return Boolean(owner);}};
  // Keep the cover through the last extension and a complete layout frame.
  const cover=document.getElementById('atlas-launch');
  if(cover) document.body.classList.add('atlas-booting');
  // Count visible frames so a busy startup cannot skip the entire deal.
  function dealLaunch(){
    const wings=cover?.querySelectorAll('.fan-wing');
    if(wings?.length!==2)return;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    if(reduced.matches){
      wings.forEach(wing=>wing.setAttribute('data-dealing',''));
      return;
    }
    return new Promise(done=>{
      let last,elapsed=0;
      function frame(now){
        if(document.hidden){last=undefined;requestAnimationFrame(frame);return;}
        elapsed+=last===undefined?0:Math.min(50,now-last);
        last=now;
        const t=reduced.matches?1:Math.min(1,elapsed/620);
        const angle=23*t*t*(3-2*t);
        wings.forEach((wing,i)=>{
          wing.setAttribute('data-dealing','');
          wing.setAttribute('transform','rotate('+(i?angle:-angle)+' 120 165)');
        });
        if(t<1)requestAnimationFrame(frame);
        else done();
      }
      requestAnimationFrame(frame);
    });
  }
  const deal=dealLaunch();
  async function revealGame(){
    if(!cover)return;
    await deal;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      cover.remove();
      document.body.classList.remove('atlas-booting');
    }));
  }
  start().catch(()=>{const target=document.querySelector('#main');target.replaceChildren();const p=document.createElement('p');
    p.textContent='The game could not finish opening.'; const b=document.createElement('button'); b.type='button'; b.className='btn btn-light'; b.textContent='Try again'; b.onclick=()=>location.reload();target.append(p,b);}).finally(revealGame);
})();



