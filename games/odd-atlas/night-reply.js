// The Reply · a receiver in the Red Link. Loaded before the engine so the
// first save of a new print (including a trade or a cloud snapshot) dates it.
(() => {
  'use strict';
  const source='q384071',reward='q181508',foil='Full Art',day=86400000;
  const clues=[
    ['q184356','“Our first word crossed the sky. Find the telescope with a dish instead of a lens.”'],
    ['q412','“We recognize the two figures. Find the engraved greeting bolted to probes 10 and 11.”'],
    ['q116434','“The golden disc arrived safely. We need Edison’s machine with a horn and a needle.”']
  ];
  const article=id=>window.ODD_CARDS.find(c=>c.id===id);
  const paper=(s,id)=>s.collection[id]?.serials?.[foil]||[];
  const signals=s=>paper(s,source).filter(id=>/^[a-z0-9]{20}zinvisible$/.test(id));
  function track(s){
    const prior=s.story.nightReceiver,held=signals(s);
    const receipt=s.story.redLink?.buys?.invisible;
    const legacy=Number.isInteger(receipt)&&receipt>=20818&&(receipt-20818)%12===0;
    if(!held.length&&!prior&&!legacy)return;
    const now=Date.now(),since={};
    for(const serial of held){
      const old=prior?.[serial];
      since[serial]=Number.isSafeInteger(old)&&old>0?old:now;
    }
    // Old receipts only record a UTC day. Use its end, never its start.
    // Match the original 12-day rotation, the grade and a single held copy.
    // Remember an empty shelf even if a sale predates this update. Otherwise
    // an old receipt could backdate a new purchase on the player market.
    if(!prior&&held.length===1&&legacy&&(receipt+1)*day<now&&
        s.collection[source].prints?.[foil]?.[paper(s,source).indexOf(held[0])]===1679)
      since[held[0]]=(receipt+1)*day;
    s.story.nightReceiver=since;
  }
  function ready(s){
    const since=s.story.nightReceiver;
    return signals(s).filter(id=>Number.isSafeInteger(since?.[id])&&since[id]>0&&Date.now()-since[id]>=7*day);
  }
  const frequency=serial=>String(1000+parseInt(serial.slice(0,6),36)%9000);
  const el=(tag,cls,text)=>{
    const n=document.createElement(tag);n.className='ns-'+cls;
    if(text!=null)n.textContent=text;
    return n;
  };
  function button(text,fn){
    const b=el('button','key',text);b.type='button';b.onclick=fn;return b;
  }
  // The print holds its signal after the first tilt so touch users can let
  // go and read it. No save or animation work runs on each pointer move.
  function attach(face,serial){
    if(face.dataset.subject!==source||!ready(window.OddEngine.state).includes(serial))return;
    const label=el('span','signal');
    label.setAttribute('role','status');
    face.append(label);
    const reveal=()=>{
      if(label.firstChild)return;
      const found=window.OddEngine.state.story.redLink?.found;
      label.append(el('small','call','WE HEARD YOU'),el('b','dial',frequency(serial)),
        el('small','call',found?'TUNE AT THE COUNTER':'BOOSTER SHOP · 404'));
    };
    if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)reveal();
    return (turn,lift)=>{if(!label.firstChild&&Math.hypot(turn,lift)>.12)reveal();};
  }

  // Scans are observations. No cards change owner, leave a binder or lose
  // a favorite. Once recorded the transmission survives a later trade.
  const held=(s,id)=>OddExchange.finishes.some(f=>s.collection[id]?.[f]>0&&s.collection[id]?.serials?.[f]?.length);
  const valid=r=>Array.isArray(r?.scans)&&r.scans.length<=clues.length&&r.scans.every((id,i)=>id===clues[i][0]);
  const normalize=text=>text.toLowerCase().replace(/[^a-z0-9]+/g,'').replace(/^the/,'');
  function render(ctx){
    const {state,body}=ctx,serial=ready(state)[0];
    if(!serial&&!state.story.redLink?.reply)return;
    const box=el('details','receiver'),summary=el('summary','summary'),panel=el('div','panel');
    const status=el('p','status');
    status.setAttribute('role','status');
    box.append(summary,panel,status);body.append(box);
    function update(){
      const r=state.story.redLink?.reply;
      if(r&&!valid(r)){status.textContent='Unreadable transmission. Check your save.';return;}
      const n=r?.scans.length;
      summary.replaceChildren(el('i','wave'),el('span','station','ARECIBO  /  02'),
        el('strong','headline',!r?'Something answered.':r.reward?'The Reply · Filed':n===3?'Transmission complete':'The Reply · '+n+' of 3 scanned'));
      panel.replaceChildren();status.textContent='';
      const saved=ok=>{
        if(!ok){status.textContent='Couldn’t save that. Reopen the counter and check your collection.';return false;}
        update();summary.focus({preventScroll:true});return true;
      };
      const ask=(numeric,submit)=>{
        const form=el('form','tuner'),input=el('input','entry'),send=el('button','key',numeric?'Tune in':'Scan');
        input.placeholder=numeric?'Four digits':'Card title';
        input.setAttribute('aria-label',numeric?'Four-digit frequency':'Card title for clue '+(n+1));
        input.autocomplete='off';input.maxLength=numeric?4:80;
        if(numeric)input.inputMode='numeric';
        send.type='submit';
        form.onsubmit=e=>{e.preventDefault();submit(input.value.trim());};
        form.append(input,send);panel.append(form);
      };
      if(!r){
        panel.append(el('p','help','Tilt or spin your Invisible Ink print. Enter the four digits that appear.'),
          button('Inspect Arecibo message',()=>ctx.inspect({subject:source,serial,finish:foil,
            grade:state.collection[source]?.prints?.[foil]?.[paper(state,source).indexOf(serial)]})));
        ask(true,value=>{
          const match=s=>ready(s).some(id=>frequency(id)===value);
          if(!match(state)){status.textContent='Only static. Check the digits on your print.';return;}
          saved(ctx.transact((s,red)=>{
            if(red.reply||!match(s))return false;
            red.reply={scans:[]};return true;
          }));
        });
        return;
      }
      const rewardCopy=id=>({subject:reward,serial:id,finish:foil,grade:1679});
      if(n===clues.length){
        panel.append(el('p','clue','“We played your record. Please send more music.”'));
        if(r.reward){
          if(paper(state,reward).includes(r.reward))panel.append(button('Inspect Extraterrestrial life',()=>ctx.inspect(rewardCopy(r.reward))));
          else panel.append(el('p','help','The original print has left your collection. The clerk kept the message.'));
        }else panel.append(button('Collect The Reply · Full Art',()=>{
          const id=ctx.mint(reward,foil,'reply');
          if(saved(ctx.transact((s,red,credit)=>{
            const current=red.reply;
            if(!valid(current)||current.scans.length!==clues.length||current.reward)return false;
            current.reward=id;credit(reward,foil,1679,true,id);return true;
          }))){
            ctx.inspect(rewardCopy(id));ctx.react({kind:'reply'});
          }
        }));
        return;
      }
      const slots=el('div','slots');
      clues.forEach(([id],i)=>{
        const cell=el('span','slot',i<n?'✓ '+article(id).title:'0'+(i+1));
        cell.dataset.state=i<n?'done':i===n?'live':'next';
        slots.append(cell);
      });
      const [id,clue]=clues[n],card=article(id);
      panel.append(slots,el('p','clue',clue),
        el('p','help','Scan any edition you own. Even binder cards stay exactly where they are.'));
      function scan(){
        if(r.known&&!held(state,id)){status.textContent='You still need a copy of '+card.title+'.';return;}
        saved(ctx.transact((s,red)=>{
          const current=red.reply;
          if(!valid(current)||current.scans.length!==n||current.reward)return false;
          if(held(s,id)){current.scans.push(id);delete current.known;}
          else current.known=true;
          return true;
        }));
      }
      if(r.known){
        panel.append(el('strong','solved','Signal matched · '+card.title),
          button('Scan my copy',scan),
          button('Find copies & packs',()=>OddCatalogBrowser.showCardRoutes(card,OddEngine,window.WikiOpenShop)));
      }else ask(false,value=>{
        if(normalize(value)!==normalize(card.title)){
          status.textContent='No signal. Try another card title.';return;
        }
        scan();
      });
    }
    update();
  }
  window.WikiNightReply={track,attach,render};
})();
