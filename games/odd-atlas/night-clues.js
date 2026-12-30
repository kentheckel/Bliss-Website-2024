// A slip of paper can ride behind the seven paid cards. Only those seven
// have serials, appear in binder progress, or contribute to pack statistics.
(() => {
  'use strict';
  const day=()=>Math.floor(Date.now()/86400000);
  const state=()=>window.OddEngine.state;
  const found=()=>state().story.redLink?.found;
  const pending=()=>state().story.nightPost;
  const message='Search the Booster Shop for 404. Open the removed listing and turn it over.';
  function deal(s){
    if(s.story.nightPost?.sent)return false;
    if(s.story.redLink?.found){
      if(!s.story.redLink.requestedPost)return false;
      s.story.nightPost={sent:true};
      delete s.story.redLink.requestedPost;
      return true;
    }
    // Schedule once, in the same transaction as the first normal pack.
    // Reopening a tab or inspecting a pack never rerolls the invitation.
    const post=s.story.nightPost??={first:day(),draws:0,seed:parseInt(crypto.randomUUID().slice(0,8),16),
      limit:s.story.nightStudy?.limit??window.WikiDiscovery?.lastDraw??15};
    // Pre-study saves already have a scheduled slip on the original 3–15 range.
    const limit=Number.isInteger(post.limit)&&post.limit>=9&&post.limit<=21?post.limit:15;
    post.draws++;
    if(post.draws<3+post.seed%(limit-2) && day()-post.first<5)return false;
    post.sent=true;
    return true;
  }
  function slip(){
    const card=document.createElement('div');
    card.className='nr-insert';
    card.innerHTML='<div><small>WIKITCG · PRIVATE MAIL</small><strong>VIII</strong><b>This pack contains<br>seven cards.</b><i>R</i><small>TURN ME OVER</small></div>'+
      '<div><small>THE NIGHT CLERK</small><em>Meet me downstairs.</em><b>404</b><p>'+message+'</p><small>KEEP THIS BETWEEN US</small></div>';
    return card;
  }
  // A collapsed hint has not yet shown the player how to find the listing.
  function onRead(details,clue){
    details.ontoggle=()=>{
      if(details.open&&!found())window.WikiDiscovery?.hint?.(clue);
    };
  }
  function shelf(main){
    const post=pending(),rail=main.querySelector('.rail');
    if(found()||!rail||!post||(!post.sent&&day()-post.first<5))return;
    const mail=document.createElement('details');
    mail.className='nr-mail';
    const label=document.createElement('summary');
    label.textContent=post.sent?'A folded note from your pack':'An envelope under your packs';
    const p=document.createElement('p');p.textContent=message;
    const b=document.createElement('button');b.type='button';b.textContent='Inspect the removed listing';
    const route=post.sent?'note':'fallback';
    onRead(mail,route);
    b.onclick=()=>WikiNight.open('home',undefined,route);
    mail.append(label,p,b);rail.prepend(mail);
  }
  // Two different days per seven. Showing the same visit again doesn't
  // generate a fresh encounter or depend on the player's account identity.
  const slot=()=>((pending()?.seed||0)+day())%7;
  function whisper(host){
    if(found()||!host||slot()!==2||host.querySelector('.nr-whisper'))return;
    const clue=document.createElement('details');clue.className='nr-whisper';
    clue.innerHTML='<summary>The merchant leans closer…</summary><p>“There’s another shop downstairs. Try 404 in the booster search. You didn’t hear it from me.”</p>';
    onRead(clue,'merchant');
    host.prepend(clue);
  }
  function dealer(host){
    if(found()||!host||slot()!==5||host.querySelector('.nr-stranger'))return;
    const caller=document.createElement('details');caller.className='nr-stranger';
    caller.innerHTML='<summary><b>NightClerk404</b> · Game dealer · 1 listing withdrawn</summary><p>“They struck my listing from the board. Search 404 in the Booster Shop. Check the back.”</p>';
    onRead(caller,'dealer');
    host.prepend(caller);
  }
  function stamp(face,serial,grade){
    if(found()||grade<920000||!Number.isInteger(grade)||!serial||face.dataset.night)return;
    // One in seventeen badly damaged serials. The position follows the surviving paper.
    let code=grade;
    for(const ch of serial)code=(Math.imul(code,31)+ch.charCodeAt(0))>>>0;
    if(code%17)return;
    const label=document.createElement('span');label.className='nr-fragment';
    label.textContent='BOOSTER SHOP · 404';
    face.append(label);
    window.WikiDiscovery?.observe?.(label,'stamp');
  }
  window.WikiNightClues={deal,slip,shelf,whisper,dealer,stamp,message};
})();
