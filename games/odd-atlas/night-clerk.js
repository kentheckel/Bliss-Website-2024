// The desk answers with a printed note. A cue only moves the current line
// and never keeps an idle timer or requests an illustration.
(() => {
  'use strict';
  function mount(line,room,initial){
    const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let animation,disposed=false;
    function stop(){animation?.cancel();animation=null;}
    function cue(kind){
      stop();
      if(disposed||motion?.matches||document.hidden||!room.open||!line.isConnected)return;
      const offset=kind==='shuffle'?'translateX(12px)':kind==='delight'?'scale(.965)':'translateY(5px)';
      animation=line.animate?.([{opacity:.15,transform:offset},{opacity:1,transform:'none'}],
        {duration:kind==='blink'?135:240,easing:'ease-out'});
    }
    motion?.addEventListener?.('change',stop);
    document.addEventListener?.('visibilitychange',stop);
    cue(initial);
    return {cue,dispose(){
      disposed=true;stop();
      motion?.removeEventListener?.('change',stop);
      document.removeEventListener?.('visibilitychange',stop);
    }};
  }

  // Deals are receipts, never inputs to prices, drops or saves.
  function reply({kind,id,title,key,given,count,grade,bound,first,cost},format){
    const name=title?.length>42?'that print':title;
    const subject=given?.length>38?'the same card':given;
    if(kind==='reply')return ['delight','You heard it too? Good. I thought it was the kettle.'];
    if(kind==='trade')return ({
      wood:grade>=980000?['delight','There’s barely any Plywood left. It’s perfect.']:
        ['study','Plywood at '+(grade/1000000).toFixed(6)+'? I can smell the basement.'],
      stack:['shuffle',count+' copies of '+subject+'. Now. Where did I put the forty-eighth?'],
      photos:['wink','Two prints that clean? I’ll have to dust the darkroom.'],
      creases:['study','That crease in '+subject+' is older than the shop.'],
      dots:['shuffle','Three different subjects. Let’s see if anyone notices the fourth.'],
      ice:['shiver','Three Ice prints and a battered puck. I can’t feel my fingers.']
    })[id];
    if(kind==='pack')return ({
      rejects:first?['delight','Factory Rejects! The inspector signed off on those. Twice.']:
        ['wink','Back for more mistakes? I’ve been saving the good ones.'],
      evidence:['study','I counted seven. Then I looked through the hole and counted eight.'],
      links:['shuffle','You got all the way there from the Moon?'],
      wreck:['shiver','I hung those up to dry three winters ago.'],
      sheet:['study','Seven cards on one sheet. Have you got steady hands?'],
      regret:['nod','I did say I’d regret selling that one.'],
      stock:['wink','I wondered where that wrapper had gone.']
    })[id];
    if(kind==='binder')return ({
      estate:['study','Bell glued '+bound+' prints in that diary. I still have glue on the desk.'],
      twins:['nod','Keep the pristine ones away from my coffee.'],
      redacted:['wink','I knew the spy who kept that file. No, I didn’t.'],
      errors:['shuffle','A whole book of errors. My finest work.'],
      black:['delight','The Black Book. I was beginning to think I’d outlive it.']
    })[id];
    if(kind==='auction')return ['delight',name+' for '+format(cost)+'. You beat them by a penny.'];
    if(kind==='key')return ['wink','That key opens everything except the till. I checked.'];
    if(kind==='letter')return ['wink','Keep the envelope. I like your chances here.'];
    if(kind==='single')return ({
      wrongback:['wink','You bought '+name+'. The back may disagree.'],
      invisible:['study','Tilt '+name+' toward the light. Just a little.'],
      salt:['shiver','Mind the salt on '+name+'. It gets in the hinges.'],
      struck:['delight','One '+name+'. One '+name+'. I do beg your pardon.'],
      deleted:['wink',name+'? Never heard of it. Neither have you.'],
      splinter:['study','Careful with '+name+'. I’m still pulling splinters out of the ledger.']
    })[key];
  }
  window.WikiNightClerk={mount,reply};
})();
