(() => {
  'use strict';
  const make=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
  const btn=(label,fn)=>{const b=make('button',label);b.type='button';b.className='btn btn-line';b.onclick=fn;return b;};
  window.OddDecks={open(api) {
    const dialog=document.createElement('dialog');dialog.className='guide-dlg decks-dlg';dialog.setAttribute('aria-label','Your decks');
    document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    let active=-1;
    const library=()=>(Array.isArray(api.state.story.decks)?api.state.story.decks:[]).filter(d=>d && typeof d.name==='string' && Array.isArray(d.cards));
    const available=window.ODD_CARDS.filter(c=>api.owned(c.id));
    function show() {
      const decks=library(),deck=decks[active],top=make('div');top.className='dialog-top';
      top.append(make('span','Collection binder'),btn('Close',()=>dialog.close()));
      const body=make('section');body.className='guide-inner';dialog.replaceChildren(top,body);
      if(!deck) {
        body.append(make('h2','Your decks'));
        if(!decks.length)body.append(make('p','Give a deck a name and pick the articles you want to keep together.'));
        decks.forEach((d,i)=>body.append(btn(d.name+' · '+d.cards.length+' cards',()=>{active=i;show();})));
        const form=make('form');const label=make('label','New deck name');const input=make('input');input.maxLength=48;input.required=true;input.placeholder='e.g. Things that fly';label.append(input);
        const create=make('button','Create deck');create.className='btn btn-light';form.append(label,create);
        form.onsubmit=e=>{e.preventDefault();const name=input.value.trim();if(!name)return;decks.push({name,cards:[]});api.state.story.decks=decks;api.save();active=decks.length-1;show();};
        body.append(form);return;
      }
      body.append(btn('All decks',()=>{active=-1;show();}),make('h2',deck.name));
      const count=make('p');body.append(count);
      const update=()=>{count.textContent=deck.cards.length+' cards in this deck';};
      update();
      if(!available.length)body.append(make('p','File a pack to choose your first cards.'));
      const grid=make('div');grid.className='deck-grid';
      for(const card of available){
        const b=make('button');b.type='button';const img=make('img');img.src='./'+card.image;img.alt='';b.append(img,make('span',card.title));
        b.setAttribute('aria-pressed',String(deck.cards.includes(card.id)));
        b.onclick=()=>{const i=deck.cards.indexOf(card.id);if(i<0)deck.cards.push(card.id);else deck.cards.splice(i,1);api.save();b.setAttribute('aria-pressed',String(i<0));update();};
        grid.append(b);
      }
      body.append(grid);
    }
    show();dialog.showModal();
  }};
})();
