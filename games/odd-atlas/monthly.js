// The Archivist's Almanac. A year and month identify a permanent variant,
// independent of the current catalogue order and the collector's timezone.
window.WikiMonthly = (() => {
  'use strict';
  const first='202701';
  const plates=[
    ['aurora','Polar Crown','#70eccc','#073139'],
    ['opal','Heart of Fire','#f4accc','#4e1733'],
    ['nautilus','Spiral Tide','#7bd9fe','#0e3253'],
    ['luna','Moon Garden','#b2e78e','#1c3926'],
    ['hotair','Cloud Kingdom','#ffbf90','#582d38'],
    ['firefly','Lantern Hour','#f2ea8c','#1c372e'],
    ['greatwave','Sea of Glass','#9ae4ff','#1c3461'],
    ['voyager','Golden Echo','#ffce72','#43204d'],
    ['orrery','Clockwork Sky','#edac76','#3d2415'],
    ['jackalope','Wild Hunt','#ff986a','#4f1c13'],
    ['ammonite','Deep Time','#ceb3ff','#301d4b'],
    ['astrolabe','Winter Star','#a5d3ff','#102340']
  ];
  const monthNames='January February March April May June July August September October November December'.split(' ');
  const dateCode=at=>new Date(at).toISOString().slice(0,7).replace('-','');
  const isSerial=serial=>typeof serial==='string' && /^[a-f0-9]{20}zmonth\d{6}$/.test(serial);
  function edition(code) {
    if (!/^\d{4}(0[1-9]|1[0-2])$/.test(code) || code<first) return;
    const year=Number(code.slice(0,4)), month=Number(code.slice(4))-1;
    // In subsequent volumes subjects move to a different month. Never change
    // old issues when adding art. The date and engraving are part of the print.
    const [subject,title,tint,ink]=plates[(month+(year-2027)*5)%12];
    const label=monthNames[month]+' '+year;
    return {key:'month'+code,monthly:true,challengeOnly:true,subject,title,tint,ink,
      code,label,name:title+' · '+label,number:(year-2027)*12+month+1};
  }
  function finished(period) {
    return WikiChallenges.goals('monthly',period.day).filter(g=>OddExchange.progress(period,g)>=g.n).length;
  }
  function eligible(wallet) {
    const period=wallet.monthly;
    if (!period || period.day<Date.UTC(2027,0,1)/86400000) return;
    const code=dateCode(period.day*86400000);
    if (wallet.monthlyPrints?.[code] || code!==dateCode(Date.now()) || wallet.daily.day!==OddExchange.day()) return;
    if (finished(period)===WikiChallenges.goals('monthly',period.day).length) return edition(code);
  }
  function copyOf(state,issue) {
    const serial=state.wallet.monthlyPrints?.[issue.code], subject=issue.subject, finish='Full Art';
    const counts=state.collection[subject];
    const index=serial ? counts?.serials?.[finish]?.indexOf(serial) : -1;
    return index>=0 ? {subject,finish,serial,grade:counts.prints[finish][index]} :
      {subject,finish,preview:true,previewEdition:issue};
  }
  const el=(tag,cls,text)=>{
    const n=document.createElement(tag);n.className=cls;
    if(text)n.textContent=text;
    return n;
  };
  function specimen(issue,copy) {
    const face=OddBinder.cardFace(copy.subject,copy.finish,{
      interactive:false,condition:copy.grade,serial:copy.serial,previewEdition:copy.previewEdition
    });
    return WikiInspectCard.trigger(face,[copy],copy,issue.label+' · Monthly exclusive');
  }
  function panel(parent,state) {
    const period=state.wallet.monthly;
    const code=dateCode(period.day*86400000), future=code<first;
    const issue=edition(future?first:code);
    if (!issue) return;
    const copy=copyOf(state,issue);
    const count=future?0:finished(period);
    const total=WikiChallenges.goals('monthly',period.day).length;
    const panel=el('section','am-prize'), details=el('div','am-info');
    panel.style.setProperty('--am-ink',issue.ink);
    const title=el('h3','',issue.title);
    details.append(el('small','',issue.label+' · Exclusive'),title);
    if(future) details.append(el('p','','Starts January 1 UTC. Finish all five January challenges to earn this Full Art card.'));
    else if(!copy.preview)details.append(el('p','','✓ Earned · In My Cards. This dated print stays in your collection.'));
    else {
      const progress=el('div','am-progress');
      progress.setAttribute('aria-hidden','true');
      for(let i=0;i<total;i++)progress.append(el('i',i<count?'lit':''));
      details.append(progress,el('p','',count+' of '+total+' complete. Finish all five this month to receive this card automatically.'));
    }
    const inspect=specimen(issue,copy);
    const view=el('button','am-view',copy.preview?'Preview card ↗':'Inspect card ↗');
    view.type='button';view.onclick=()=>inspect.click();
    details.append(view);
    panel.append(inspect,details);
    parent.append(panel);
    const previous=Object.keys(state.wallet.monthlyPrints||{}).filter(k=>k<code).sort().reverse();
    if(previous.length){
      const past=el('details','am-past');
      past.append(el('summary','', 'Your past editions · '+previous.length));
      for(const key of previous) {
        const old=edition(key), print=copyOf(state,old);
        if(!print.preview)past.append(specimen(old,print));
      }
      parent.append(past);
    }
  }
  function celebrate(issue) {
    if(!window.WikiInspectCard || !window.OddBinder) return;
    const copy=copyOf(OddEngine.state,issue);
    if(copy.preview)return;
    const dialog=el('dialog','am-reveal');
    dialog.setAttribute('aria-label','Monthly card earned');
    const close=el('button','btn btn-light','Keep in My Cards');
    close.type='button';close.onclick=()=>dialog.close();
    dialog.append(el('small','',issue.label+' · All five completed'),el('h2','',issue.title),
      specimen(issue,copy),el('p','','Your exclusive Full Art card is saved. Tap to turn it over.'),close);
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    document.body.append(dialog);dialog.showModal();
    window.AtlasFeedback?.reward(dialog.querySelector('h2'));
  }
  function engrave(face,print,issue) {
    face.dataset.almanac=issue.code;
    face.style.setProperty('--am-tint',issue.tint);
    face.style.setProperty('--am-ink',issue.ink);
    const band=print.querySelector('.ob-band'), body=print.querySelector('.ob-card-body');
    const name=body.querySelector('.ob-card-name');
    band.replaceChildren(el('span','', 'ALMANAC'),el('span','', '№ '+String(issue.number).padStart(3,'0')));
    body.replaceChildren(el('div','am-date',issue.label),name,el('div','am-title',issue.title));
    print.querySelector('.ob-finish').textContent='Monthly exclusive';
    // A pierced brass bezel with a star and five stones, one for
    // each completed challenge. Use a single drawing even on small thumbnails.
    const border=document.createElementNS('http://www.w3.org/2000/svg','svg');
    border.setAttribute('viewBox','0 0 300 420');
    border.setAttribute('class','am-bezel');
    border.setAttribute('aria-hidden','true');
    let ticks='',stars='',gems='';
    for(let i=-15;i<=15;i++)ticks+='<path transform="rotate('+i*6+')" d="M0 -131v'+(i%5===0?9:4)+'"/>';
    for(let i=0;i<20;i++){
      const x=38+((i*97+issue.number*17)%224),y=63+((i*41+issue.number*7)%100);
      const size=(i%4===0?1.35:.55);
      stars+='<path transform="translate('+x+' '+y+') scale('+size+')" d="M0-5L1-1L4 0L1 1L0 5L-1 1L-4 0L-1-1Z"/>';
    }
    for(let i=-2;i<=2;i++)gems+='<path transform="translate('+(150+i*20)+' 267) scale('+(i===0?1.35:1)+')" d="M0-6L5 0L0 6L-5 0Z"/>';
    border.innerHTML='<g fill="none" stroke="currentColor"><rect x="7" y="7" width="286" height="406" rx="11" stroke-width="2"/>'+
      '<rect x="11" y="11" width="278" height="398" rx="8" stroke-width=".6"/>'+
      '<path d="M22 263V162a128 128 0 1 1 256 0v101l-10 8h-58m-120 0H32Z" stroke-width="1.8"/>'+
      '<path d="M16 265V162a134 134 0 0 1 268 0v103M19 386H281M28 29v20h19M272 29v20h-19M28 53v20m244-20v20"/>'+
      '<g transform="translate(150 162)" stroke-width="1.2">'+ticks+'</g>'+
      '<g fill="var(--am-tint)">'+gems+'</g></g>'+
      '<g fill="#fff6bc" class="am-stars">'+stars+'</g>'+
      '<path fill="#ffe5a1" d="M150 10L154 23 166 26 154 30 150 44 146 30 134 26 146 23Z"/>';
    print.append(border);
  }
  return {isSerial,edition,eligible,copyOf,panel,celebrate,engrave};
})();
