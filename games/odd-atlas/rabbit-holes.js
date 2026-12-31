(() => {
  'use strict';
  const E=window.OddEngine;
  const byId=new Map(window.ODD_CARDS.map(c=>[c.id,c]));
  const trails=[
    {id:'post',title:'Return flight',seal:'PARIS · 1870',hue:'#923b2b',
      ids:['balloonmail','pigeonpost'],
      prompt:'A letter can leave besieged Paris by air. The wind refuses to bring it back. Find the two mail services that made a round trip possible.',
      clues:['The outbound postbag floated beneath a basket.','The return courier flew back to its own loft.'],
      puzzle:'Which service returned the reply to Paris?',answer:'pigeonpost',
      note:'The balloons took homing pigeons out with the mail. The birds came home carrying tiny photographs of dispatches.',
      link:'https://postalmuseum.si.edu/object/npm_0.260305.10.36.3',source:'Examine the microfilm at the Smithsonian'},
    {id:'shadow',title:'The red shadow',seal:'UMBRA · III',hue:'#39365d',
      ids:['q525','q2','q405'],
      prompt:'One light source. One shadow. One red satellite. Assemble the three bodies involved in a lunar eclipse.',
      clues:['The star we orbit.','Our home planet.','Our nearest natural satellite.'],
      puzzle:'Tap in order along the path of the light, starting at the star.',order:['q525','q2','q405'],
      note:'For a lunar eclipse the Earth stands between the Sun and the Moon. Light filtered through our atmosphere can color the Moon copper red.'},
    {id:'loom',title:'The woven program',seal:'LYON · 1839',hue:'#225e61',
      ids:['jacquard','q46633','q7259'],
      prompt:'A silk portrait hangs beside a calculating machine. Find the loom that read cards, the designer of the Analytical Engine and the woman who wrote notes on it.',
      clues:['Look in Lost in Transit for a machine that weaves.','His surname starts with Babb.','Her first name was Ada.'],
      puzzle:'Trace the holes down the loom card. Read each row left to right, adding the values of the punched columns. Enter the three digits.',
      code:'526',note:'A punched card could control the pattern of a loom. Charles Babbage proposed using cards to instruct his Analytical Engine. Ada Lovelace saw how the machine might weave algebraic patterns.'},
    {id:'film',title:'A bird in a cage',seal:'OPTICS · IV',hue:'#22513e',
      ids:['thaumatrope','q972417','q6293','q11425'],
      prompt:'Find the two-sided spinning toy, a way to photograph movement in sequence, the strip that records images and the art of making still pictures move.',
      clues:['A disk with a string on each side.','Time and photography, in one word.','The light-sensitive strip inside a camera.','Drawings that move.'],
      puzzle:'One face shows a bird. The other shows a cage. Which object makes the two appear together when spun?',answer:'thaumatrope',
      note:'A thaumatrope combines images from two sides of a disk. A sequence of still frames lets an animator create the illusion of movement.'},
    {id:'orbit',title:'The long way out',seal:'DEEP SPACE · VII',hue:'#25466c',
      ids:['q308','q313','q2','q111','q319','q193','voyager'],
      prompt:'Find the six planets from Mercury through Saturn and the record sent beyond them. The record is your boarding pass.',
      clues:['Closest to our star.','Second planet.','Home.','The red planet.','The largest planet.','The sixth planet.','A golden message aboard two spacecraft.'],
      puzzle:'Chart a path out from the Sun. Tap the six planets in order, then send the record on its way.',order:['q308','q313','q2','q111','q319','q193','voyager'],
      note:'The Voyager probes carried images and sounds from Earth. The golden records continue outward long after the last planet on this chart.'}
  ];
  const node=(tag,text,cls)=>{
    const el=document.createElement(tag);
    if (text!=null) el.textContent=text;
    if(cls) el.className=cls;
    return el;
  };
  const action=(text,fn,cls)=>{
    const b=node('button',text,cls);b.type='button';b.onclick=fn;return b;
  };
  const record=t=>E.state.story.trails?.[t.id] || {};
  const seen=(t,id)=>record(t).found?.includes(id);
  function mark(t,id) {
    if (!t.ids.includes(id)) return false;
    if (seen(t,id)) return true;
    return E.campaignTransaction(s=>{
      const page=(s.story.trails??={})[t.id]??={found:[]};
      page.found.push(id);return true;
    });
  }
  const heldClues=t=>t.ids.filter(id=>seen(t,id)&&E.owned(id)).length;
  const ready=t=>heldClues(t)===t.ids.length;
  const solution=t=>t.order?.join('|') || t.answer || t.code;
  function solve(t,guess) {
    if(record(t).solved) return true;
    if(guess!==solution(t))return false;
    return E.campaignTransaction(s=>{
      if(!ready(t))return false;
      s.story.trails[t.id].solved=true;
      return true;
    });
  }
  function link(label,url) {
    const a=node('a',label+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
  }
  function spread(t) {
    const scene=node('figure',null,'rh-plate');
    scene.style.setProperty('--ink',t.hue);
    const art=node('div',null,'rh-pair');
    for(const id of [t.ids[0],t.ids.at(-1)]) {
      const card=byId.get(id),frame=node('div',null,'rh-picture');
      frame.append(window.WikiDeckGallery.cover(card,card.title),node('span',card.title));
      art.append(frame);
    }
    art.append(node('b',t.seal,'rh-stamp'));
    scene.append(art,node('figcaption',t.note));
    if(t.link)scene.append(link(t.source,t.link));
    return scene;
  }
  const draft = (t,warn) => WikiArchives.checkpoint('trail-'+t.id,t.ids.join('|'),warn);
  function puzzle(t,body,draw) {
    const msg=node('p');msg.setAttribute('role','status');
    const field=node('div',null,'rh-choices');
    const checkpoint=draft(t,text=>msg.textContent=text);
    const saved=checkpoint.data;
    const attempt=guess=>{
      if(!ready(t))return draw();
      if(guess!==solution(t)){
        msg.textContent=t.order?'That order didn’t fit. Tap Reset to try again.':t.code?'Add the punched columns in each row, top to bottom.':'Try another card.';
        return;
      }
      if(solve(t,guess)){checkpoint.clear();draw();}
      else msg.replaceChildren(node('span','Could not save the discovery. '),action('Retry',()=>attempt(guess)));
    };
    body.append(node('h3',t.puzzle),field,msg);
    if (t.code) {
      const grid=node('div',null,'rh-punch');
      for(const value of ['4','2','1','●','–','●','–','●','–','●','●','–'])grid.append(node('span',value));
      grid.setAttribute('aria-label','Columns 4, 2, 1. Holes in columns 4 and 1, then 2, then 4 and 2.');
      const digits=node('input');digits.inputMode='numeric';digits.maxLength=3;
      digits.placeholder='Three digits';digits.setAttribute('aria-label',digits.placeholder);
      digits.value=typeof saved.code==='string'?saved.code.slice(0,3):'';
      digits.oninput=()=>checkpoint.write(digits.value?{code:digits.value}:null);
      field.append(grid,digits,action('Run the loom',()=>attempt(digits.value.trim())));return;
    }
    const path=t.order && Array.isArray(saved.path) && saved.path.length<=t.ids.length &&
      new Set(saved.path).size===saved.path.length && saved.path.every(id=>t.ids.includes(id)) ? saved.path : [];
    const showPath=()=>msg.textContent=path.map(x=>byId.get(x).title).join(' → ');
    showPath();
    if(path.length===t.ids.length){
      if(path.join('|')===solution(t))msg.replaceChildren(action('Retry',()=>attempt(path.join('|'))));
      else msg.textContent='That order didn’t fit. Tap Reset to try again.';
    }
    for(const id of t.ids.slice(1).reverse().concat(t.ids[0])){
      const b=action(byId.get(id).title,()=>{
        if(!t.order)return attempt(id);
        b.disabled=true;path.push(id);showPath();
        checkpoint.write({path});
        if(path.length===t.ids.length)attempt(path.join('|'));
      });
      b.disabled=path.includes(id);
      field.append(b);
    }
    if(t.order)field.append(action('Reset',()=>{checkpoint.clear();draw();}));
  }
  function open(t,api,refresh=()=>{}) {
    const dialog=node('dialog',null,'rh-dialog');
    dialog.setAttribute('aria-label',t.title);
    const body=node('section',null,'rh-paper');
    dialog.style.setProperty('--ink',t.hue);
    dialog.append(body);document.body.append(dialog);
    function draw() {
      const done=record(t).solved;
      body.replaceChildren(action('Close',()=>dialog.close(),'rh-close'),node('small',done?'DISCOVERY FILED':'RABBIT HOLES  /  '+t.ids.length+' CARDS'),node('h2',t.title));
      if(done){body.append(spread(t));return;}
      body.append(node('p',t.prompt));
      const count=heldClues(t);
      body.append(node('strong',count+'/'+t.ids.length+' matched and owned'));
      if(ready(t)){body.append(node('p','Solve the final puzzle to unlock the illustrated page. You keep all your cards.'));puzzle(t,body,draw);return;}
      body.append(node('p','Search a title and tap the match to record a clue. Each ✓ means you also own the card. Any finish counts.'));
      const list=node('ol',null,'rh-slots');
      for(const [i,id] of t.ids.entries()){
        const row=node('li'),c=byId.get(id);
        if(seen(t,id)){
          row.append(node('strong',(E.owned(id)?'✓ ':'')+c.title+(E.owned(id)?'':' · Need a copy')),link('Wikipedia',c.url));
          if(!E.owned(id))row.append(action('Find card',()=>{
            dialog.close();
            document.querySelector('.ob-inspector[open]')?.close();
            window.OddCatalogBrowser.showCardRoutes(c,api);
          }));
        }else row.textContent=t.clues[i];
        list.append(row);
      }
      const search=node('input');search.type='search';search.placeholder='Search all card titles';search.setAttribute('aria-label',search.placeholder);
      const results=node('div',null,'rh-results');results.setAttribute('aria-live','polite');
      search.oninput=()=>{
        results.replaceChildren();
        const q=search.value.toLowerCase().trim();if(!q)return;
        const matches=window.ODD_CARDS.filter(c=>!c.campaignFinish&&!c.campaignCompanion&&c.title.toLowerCase().includes(q));
        matches.sort((a,b)=>Number(b.title.toLowerCase()===q)-Number(a.title.toLowerCase()===q)||Number(E.owned(b.id))-Number(E.owned(a.id))||a.title.length-b.title.length);
        for(const c of matches.slice(0,10)){
          const b=action(c.title+(E.owned(c.id)?' · Owned':''),()=>{
            if(!t.ids.includes(c.id)){b.textContent=c.title+' · Try another lead';return;}
            if(mark(t,c.id))draw();else results.textContent='Could not save that clue. Try again.';
          });
          results.append(b);
        }
        if(!matches.length)results.textContent='Try a shorter article title.';
      };
      body.append(list,search,results);
    }
    const update=()=>{if(dialog.open)draw();};
    const resume=event=>{if(event.detail.includes('trail-'+t.id))update();};
    window.addEventListener('atlas:drafts',resume);
    window.addEventListener('atlas:trade',update);
    dialog.addEventListener('close',()=>{
      window.removeEventListener('atlas:drafts',resume);
      window.removeEventListener('atlas:trade',update);
      dialog.remove();refresh();
    },{once:true});
    draw();dialog.showModal();return dialog;
  }
  function attach(parent,id,api) {
    for(const t of trails.filter(t=>t.ids.includes(id))) {
      const b=action('',()=>{
        if(!mark(t,id)){b.textContent='Unable to save clue. Try again.';return;}
        open(t,api,paint);
      },'rh-invite');
      function paint(){b.textContent=(record(t).solved?'✦ View discovery · ':'✉ Open clue · ')+t.title;}
      paint();parent.append(b);
    }
  }
  function library(board,api) {
    function read(t) {
      // Keep the current puzzle addressable on reload and from Resume.
      const route='#story/trails/'+t.id;
      history.replaceState(history.state,'',route);
      const leave=()=>dialog.close();
      const dialog=open(t,api,()=>{
        window.removeEventListener('hashchange',leave);
        if(location.hash===route)history.replaceState(history.state,'','#story/trails');
        draw();
      });
      window.addEventListener('hashchange',leave);
    }
    function draw(){
      const total=trails.filter(t=>record(t).solved).length;
      board.replaceChildren(node('p',total+' / '+trails.length+' discoveries · Start with one matching card. Identify and own every card at the same time, then solve the puzzle. You keep the cards and unlock an illustrated page. There’s no cash prize.'));
      for(const t of trails) {
        const anchor=t.ids.find(id=>E.owned(id)),r=record(t);
        const label=r.solved?'View spread':ready(t)?(draft(t).time?'Resume final puzzle':'Solve final puzzle'):r.found?'Resume · '+heldClues(t)+'/'+t.ids.length+' matched and owned':anchor?'Open clue':'Find '+byId.get(t.ids[0]).title;
        board.append(action(t.title+' · '+label,()=>{
          if(!r.found&&!anchor)return window.OddCatalogBrowser.showCardRoutes(byId.get(t.ids[0]),api);
          if(!r.found&&!mark(t,anchor))return api.toast('Could not save. Try again.');
          read(t);
        },'rh-file'));
      }
    }
    draw();
    const requested=location.hash.split('/')[2];
    const active=trails.find(t=>t.id===requested);
    if(active && !document.querySelector('.rh-dialog[open]'))read(active);
  }
  window.WikiTrails={attach,library,trails,mark,solve,spread,draft};
})();
