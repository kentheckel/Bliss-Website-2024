/* Return to Sender — an WikiTCG story expansion. */
(() => {
  'use strict';

  const rooms = [
    { title: 'The window letter', place: 'West Pier Post Office', medium: 'Air letter', year: '1943',
      hints: ['Look at the incomplete postmark in the middle of each crease.', 'Fold the edge carrying the same shape as the middle. Work from the top down.', 'The first and last creases fold from the left. The middle crease folds from the right.'] },
    { title: 'The borrowed label', place: 'Museum of Small Things', medium: 'Night gallery', year: '1968',
      hints: ['The museum counts anything behind glass. The bird obeys a different set of rules.', 'Preview the gallery after closing. An exit sign stays lit when the exhibit lights go out.', 'Take the loose label. Attach it to the bird perched on the exit sign while the lights are off.'] },
    { title: 'A bird in the cut', place: 'Projection booth B', medium: 'Nine-frame workprint', year: '1979',
      hints: ['Scrub the film. A paper wing ends in a red tip, even when the bird moves.', 'Look for one continuous piece of film that shows a different kind of bird.', 'Cut frames four, five and six. Mark four as the first frame and six as the last.'] },
    { title: 'A gutter full of wind', place: 'Inside the printing press', medium: 'Movable type', year: 'Outside time',
      hints: ['You are the dot. Walk behind AIR to push it one square. An arrow into a wall costs nothing.', 'Begin by pushing AIR down once. Walk around its right side and push it left.', 'From the original layout walk right, down, up, right, right, down, down, left, left, up, left, down.'] },
    { title: 'One small correction', place: 'The living encyclopedia', medium: 'Revision desk', year: 'Today',
      hints: ['Each source supports one claim. Read the donor wording on the museum slip closely.', 'A donation receipt identifies an owner. It cannot establish there was only one paper bird in 1943.', 'Cite the window letter for the maker, the receipt for the donor, and strike the claim about the only surviving bird.'] }
  ];
  const transitions = [
    ['The letter takes flight.', 'A date stamp clicks. Sixty lamps snap on. Your envelope is hanging in a museum, and somebody has filed it under Ornithology.'],
    ['The exit sign starts to flicker.', 'The bird shakes the dust from one wing. The light flickers exactly twenty-four times. When the room comes back, the world has sprocket holes.'],
    ['Something slips between frames.', 'The bird flies out through the right edge of the film. Following it, you land hard on a printer’s tray. From down here, a full stop is big enough to stand on.'],
    ['An entire sentence lifts off.', 'Air rushes up between the letters. You catch the last comma and sail into the margin of an encyclopedia. Someone has already tried to tell this story.'],
    ['A name makes it home.', 'The footnote slips off the screen in the shape of a bird. Back at the post office, Nell turns it over. Somebody has finally written back.']
  ];
  const foldedMarks = [
    ['circle', 'circle', 'star', 'FOR', 'BY'],
    ['star', 'diamond', 'diamond', 'OLD', 'TOM'],
    ['star', 'star', 'circle', 'ROOK', 'POST']
  ];
  const artifacts = [
    {id:'brass', name:'Clockwork swift', info:'A brass toy. Its wing bears a winding key.'},
    {id:'quill', name:'Feather study', info:'Six feather specimens pinned flat. Each tip is white.'},
    {id:'exit', name:'Exit sign', info:'A little red corner peeks above the sign. It casts two shadows.'}
  ];
  const film = [
    ['A hand opens.',0], ['A bent red corner lifts.',1], ['Two creased wings spread.',2],
    ['A round head turns.',3], ['A feather brushes the lens.',4], ['Claws leave the perch.',5],
    ['The red corner clears the sill.',6], ['The paper bird slips outside.',7], ['An empty window.',8]
  ];
  const claims = ['Nell Rook folded the red-tipped bird.', 'Tom Rook gave the bird to the museum.', 'This was the only paper bird made during the war.'];
  const sources = [
    ['Window letter', 'West Pier, 1943', '“I made you a bird out of this letter, Tom. See if you can get it to fly. Love, Nell Rook.”'],
    ['Accession slip', 'Museum of Small Things, 1968', '“Donor: Tom Rook. One folded paper bird with a red gummed corner. Maker field left blank.”']
  ];
  const layout = ['######','#....#','#..#.#','#....#','#.#..#','######'].join('');
  const initialBox = { player: 7, air: 14 }, vent = 25;
  const directions = {up:-6, left:-1, down:6, right:1};
  const clampInt = (x, lo, hi, def) => Number.isInteger(x) && x >= lo && x <= hi ? x : def;
  const button = (label, action, extra='') => '<button type="button" data-act="'+action+'" '+extra+'>'+label+'</button>';
  const svg = (body, box='0 0 160 100') => '<svg aria-hidden="true" viewBox="'+box+'" fill="none" xmlns="http://www.w3.org/2000/svg">'+body+'</svg>';
  const bird = (x=0,y=0,k=1) => '<g transform="translate('+x+' '+y+') scale('+k+')"><path d="m2 39 30-8L13 4l39 22 17-19-5 28 20 5-22 5-13 16-10-15-37-7Z" fill="#eee7cf" stroke="#272a2a" stroke-width="1.7" stroke-linejoin="round"/><path d="m13 4 39 22-13 20 25-11M2 39l37 7" stroke="#797368" stroke-width="1.3"/><path d="m69 7-3 15-6-6Z" fill="#bf3437"/></g>';
  const fullStamp = type => type==='circle' ? '<circle cx="20" cy="20" r="14"/>' : type==='diamond' ? '<path d="m20 2 16 18-16 18L4 20Z"/>' : '<path d="m20 2 5 12 13 1-10 9 3 13-11-7-11 7 3-13-10-9 13-1Z"/>';
  function stamp(type, side) {
    return '<span class="sp-half sp-'+side+'" aria-label="'+side+' half of '+type+'">'+svg('<g stroke="currentColor" stroke-width="3">'+fullStamp(type)+'</g>', '0 0 40 40')+'</span>';
  }

  function render(container, host) {
    const {progress:p, save, reward, exit} = host;
    p.furthest = clampInt(p.furthest,0,5,0);
    p.room = clampInt(p.room,0,Math.min(p.furthest,4),Math.min(p.furthest,4));
    if (!p.pages || typeof p.pages!=='object' || Array.isArray(p.pages)) p.pages={};
    const root = document.createElement('section');
    root.className='sp-expansion';
    container.replaceChildren(root);
    let status='', indexOpen=false, dragging=null;
    const data = () => p.pages[p.room] || (p.pages[p.room]={});
    const write = () => save();
    const showStatus = value => { status=value; fresh(); };
    function complete() {
      const i=p.room;
      data().solved=true; p.furthest=Math.max(p.furthest,i+1);
      status=''; write(); fresh(true);
      if (i===4) reward();
    }
    function go(i) {
      p.room=i; indexOpen=false; status=''; write(); fresh(true);
    }
    function roomBody() {
      return [letter,museum,movie,press,editor][p.room](data());
    }
    function fresh(top=false) {
      const focus=root.contains(document.activeElement) ? document.activeElement : null;
      const key=focus?.dataset.act, arg=focus?.dataset.v;
      const cue = top ? '.sp-head h2' : null;
      const scene=rooms[p.room], s=data();
      const solved=!!s.solved;
      root.dataset.scene=p.room;
      const hints=clampInt(s.hints,0,3,0);
      const tools='<div class="sp-tools">'+button('Story hub','exit')+button(indexOpen?'Close itinerary':'Itinerary','index','aria-expanded="'+indexOpen+'"')+'</div>';
      const index=indexOpen?'<nav class="sp-itinerary" aria-label="Return to Sender rooms">'+rooms.map((item,i)=>i<=p.furthest ? button((i+1)+'. '+item.title,'go','data-v="'+i+'" '+(i===p.room?'aria-current="step"':'')) : '<span>'+(i+1)+'. Unvisited page</span>').join('')+'</nav>':'';
      const head='<header class="sp-head"><p class="sp-kicker">Return to Sender · Page '+(p.room+1)+' of '+rooms.length+' <span>/</span> '+scene.medium+'</p><h2 tabindex="-1">'+scene.title+'</h2><p class="sp-dateline">'+scene.place+' · '+scene.year+'</p></header>';
      const escape=solved?'<div class="sp-crossing"><span class="sp-jump">'+(p.room===4?'Revision accepted':'Page break')+'</span><h3>'+transitions[p.room][0]+'</h3><p>'+transitions[p.room][1]+'</p><div class="sp-actions">'+(p.room<4?button('Follow the bird','next','class="sp-primary"'):button('Return to the story hub','exit','class="sp-primary"'))+button('Replay this room','replay')+'</div></div>':'';
      root.innerHTML=tools+index+head+(solved?escape:roomBody())+
        (solved?'':'<div class="sp-help"><div aria-live="polite" class="sp-response">'+status+'</div><details '+(s.helpOpen?'open':'')+'><summary>Field hint</summary><p>'+scene.hints.slice(0,Math.max(1,hints)).join(' ')+'</p>'+(hints<3?button('Another hint','hint'):'')+'</details></div>');
      root.querySelector('.sp-help details')?.addEventListener('toggle',e=>{const val=e.currentTarget.open; if(root.contains(e.currentTarget)&&val!==!!s.helpOpen){s.helpOpen=val; if(val&&!s.hints)s.hints=1; write();}});
      if (top) root.querySelector(cue)?.focus({preventScroll:false});
      else if (key) [...root.querySelectorAll('[data-act]')].find(n=>n.dataset.act===key&&n.dataset.v===arg)?.focus({preventScroll:true});
    }

    function letter(s) {
      const folds=Array.isArray(s.folds)?s.folds:[];
      const rows=foldedMarks.map(([left,middle,right,wordL,wordR],i)=>{
        const side=folds[i], active=side==='l'||side==='r', pattern=side==='l'?left:right;
        const edge=(loc,type)=>button(stamp(type,loc==='l'?'left':'right')+'<small>'+ (loc==='l'?'Left':'Right') +' edge</small>','fold','class="sp-flap" data-v="'+i+loc+'" aria-label="Fold '+(loc==='l'?'left':'right')+' edge, crease '+(i+1)+', '+type+'" aria-pressed="'+(side===loc)+'"');
        return '<div class="sp-crease">'+edge('l',left)+'<div class="sp-window"><span class="sp-stamp">'+(active?stamp(pattern,'left'):'<i></i>')+stamp(middle,'right')+'</span><b>'+(active?(side==='l'?wordL:wordR):'· · ·')+'</b></div>'+edge('r',right)+'</div>';
      }).join('');
      return '<article class="sp-letter"><div class="sp-posthead"><span>Air letter</span><strong>3d</strong></div><p class="sp-script">Somewhere by the west pier,<br>November 1943</p><p>My dear little brother,</p><p>We’ve spent three evenings under the station clock. I made you something that can get out. Fold the edges until the three broken postmarks are whole. Your address is inside.</p><p class="sp-sig">Love, Nell Rook</p><div class="sp-folds">'+rows+'</div><p class="sp-note">Choose one edge per crease. The two halves of each postmark should meet.</p>'+button('Post the folded letter','post','class="sp-primary"')+'</article>';
    }
    function museum(s) {
      const dark=!!s.dark, picked=!!s.picked;
      const objects=artifacts.map(o=>{
        let pic;
        if(o.id==='brass') pic=svg('<path d="m21 57 30-10 14-26 6 26 22-5 16-11-4 18 14 4-21 5-19 15H58l-8-12Z" fill="#af9363" stroke="#292a25" stroke-width="2"/><path d="M75 51v18m-6 0h13" stroke="#443924" stroke-width="3"/><ellipse cx="73" cy="74" rx="8" ry="4" stroke="#443924" stroke-width="3"/>');
        if(o.id==='quill') pic=svg('<path d="M54 79Q58 45 92 19Q108 48 56 70" fill="#ded9c5"/><path d="m53 83 37-58m-28 40 15-6m-7-5 14-6" stroke="#6b736d" stroke-width="2"/>');
        if(o.id==='exit') pic=svg('<rect x="13" y="47" width="132" height="38" rx="4" fill="'+(dark?'#7bfbab':'#366d5f')+'"/><text x="40" y="73" font-family="sans-serif" font-weight="900" font-size="25" fill="'+(dark?'#073a29':'#ecf6e8')+'">EXIT</text>'+bird(79,12,.56));
        return button(pic+'<span>'+o.name+'</span>','object','data-v="'+o.id+'" class="sp-object sp-obj-'+o.id+'" aria-label="'+(picked?'Attach label to ':'Inspect ')+o.name+'"');
      }).join('');
      return '<article class="sp-gallery '+(dark?'sp-dark':'')+'"><p class="sp-placard">Night staff report a paper bird changing perches after closing. Restore its missing label wherever you find it.</p><div class="sp-specimens">'+objects+'</div><div class="sp-gallerybar">'+button(dark?'Switch gallery lights on':'Switch gallery lights off','lights','aria-pressed="'+dark+'"')+button('<strong>Paper bird</strong><small>Loose accession label</small>','label','class="sp-loose" aria-pressed="'+picked+'" draggable="true"')+'</div><p class="sp-note">'+(picked?'Label in hand. Touch its owner, or drag the label onto it.':'Examine the gallery. Pick up the loose label when you have found its owner.')+'</p></article>';
    }
    function picture(n) {
      const bg='<rect width="160" height="100" fill="#cfccbf"/><path d="M108 14h40v58h-40z" fill="#73766e"/><path d="M112 18h32v50h-32z" fill="#e7e3cd"/><path d="M128 18v50m-16-25h32" stroke="#8e8f80" stroke-width="3"/><path d="M0 82h160" stroke="#a29f92"/>';
      if(n===8)return svg(bg);
      if(n>=3&&n<=5) {
        const k=n-3;
        return svg(bg+'<g transform="translate('+(2+k*10)+' '+(9-k*4)+')"><path d="m32 59 22-2q5-14 16-17 12-30 26-9 3 9-3 19-9 17-33 16l-20 2z" fill="#343b37"/><path d="m94 32 12 3-11 3" fill="#646351"/><circle cx="88" cy="32" r="2" fill="white"/><path d="m65 64-2 9m10-9v9M55 49l19 4-16 5" stroke="#7c8276" stroke-width="2"/></g>');
      }
      const positions=[[22,51,.45],[34,39,.56],[49,24,.68],[0,0,1],[0,0,1],[0,0,1],[93,17,.55],[126,11,.35]];
      return svg(bg+bird(...positions[n]));
    }
    function movie(s) {
      const f=clampInt(s.frame,0,8,0), start=clampInt(s.start,0,8,-1), end=clampInt(s.end,0,8,-1);
      return '<article class="sp-film"><p class="sp-filmnote">Editor’s pencil <span>“That is a real bird in the middle. Mark the first and last frames of the live bird, then make the splice. Both marked frames will be cut.”</span></p><div class="sp-projector">'+picture(f)+'<div><span>Frame '+(f+1)+' / 9</span><b>'+film[f][0]+'</b></div></div><label class="sp-scrub">Scrub the workprint <input data-role="scrub" type="range" min="1" max="9" step="1" value="'+(f+1)+'"></label><div class="sp-cells">'+film.map((v,i)=>button(String(i+1),'frame','data-v="'+i+'" aria-label="View frame '+(i+1)+'" aria-pressed="'+(f===i)+'" class="'+(i>=start&&i<=end&&start>=0?'sp-cut':'')+'"')).join('')+'</div><div class="sp-actions">'+button('First frame · '+(start<0?'unmarked':start+1),'markin')+button('Last frame · '+(end<0?'unmarked':end+1),'markout')+button('Make the splice','splice','class="sp-primary"')+'</div></article>';
    }
    function board(s) {
      if(!Array.isArray(s.moves)) s.moves=[];
      const result={...initialBox};
      for(const dir of s.moves.slice(0,2048)) {
        if(!Object.hasOwn(directions,dir)) continue;
        const d=directions[dir], n=result.player+d, b=n===result.air? n+d:result.air;
        if(layout[n]==='.' && layout[b]==='.') { result.player=n; result.air=b; }
      }
      return result;
    }
    function press(s) {
      const pos=board(s);
      const grid=[...layout].map((c,i)=>'<span class="sp-tile '+(c==='#'?'sp-metal':'')+(i===vent?' sp-vent':'')+'">'+(i===pos.air?'AIR':i===pos.player?'<b>●</b>':i===vent?'↑':'')+'</span>').join('');
      return '<article class="sp-press"><p>In the gutter between two printed lines, words have weight. Move the dot behind <b>AIR</b> to push it one square at a time. Land AIR on the ↑ square to free the bird.</p><div class="sp-board" role="img" aria-label="Printing tray. Full stop row '+(Math.floor(pos.player/6))+', column '+(pos.player%6)+'. AIR row '+Math.floor(pos.air/6)+', column '+(pos.air%6)+'. Updraft row 4, column 1. The interior is four by four. Two interior walls are at row 2, column 3 and row 4, column 2.">'+grid+'</div><div class="sp-dirpad">'+[['up','↑'],['left','←'],['down','↓'],['right','→']].map(([d,a])=>button(a,'move','class="sp-dir-'+d+'" data-v="'+d+'" aria-label="Move '+d+'"')).join('')+'</div><p class="sp-note">Use the direction pad, swipe the tray, or use your arrow keys.</p><div class="sp-actions">'+button('Undo a move','undo')+button('Reset tray','resettray')+'</div></article>';
    }
    function editor(s) {
      const changes=Array.isArray(s.changes)?s.changes:[];
      const slips=sources.map(([title,year,quote],i)=>'<details class="sp-source"><summary>['+(i+1)+'] '+title+'</summary><small>'+year+'</small><p>'+quote+'</p></details>').join('');
      return '<article class="sp-wiki"><div class="sp-articlehead"><small>Talk &nbsp; / &nbsp; Edit source</small><h3>West Pier paper bird</h3></div><p>The archive asks you to check three sentences before this entry goes to print. Cite a source for each supported sentence. Strike any claim that the sources cannot establish.</p><div class="sp-sources">'+slips+'</div><div class="sp-revision">'+claims.map((v,i)=>'<label class="'+(changes[i]==='strike'?'sp-struck':'')+'"><span>'+v+'</span><select data-claim="'+i+'" aria-label="Edit claim '+(i+1)+'">'+[['','Choose an edit'],['letter','[1] Window letter'],['slip','[2] Accession slip'],['strike','Strike sentence']].map(([val,label])=>'<option value="'+val+'" '+((changes[i]||'')===val?'selected':'')+'>'+label+'</option>').join('')+'</select></label>').join('')+'</div>'+button('Publish correction','publish','class="sp-primary"')+'</article>';
    }
    function move(dir) {
      const s=data(), pos=board(s), d=directions[dir], n=pos.player+d;
      if(layout[n]!=='.'||(n===pos.air&&layout[n+d]!=='.')) return showStatus('Solid type. Approach from another side.');
      if(s.moves.length>=2048) return showStatus('The galley is full. Reset the tray to try a shorter route.');
      s.moves.push(dir); status=''; write();
      if(board(s).air===vent) complete(); else fresh();
    }
    function place(id) {
      const s=data(), o=artifacts.find(x=>x.id===id); if(!o) return;
      if(!s.picked) return showStatus(o.info);
      if(id==='exit'&&s.dark) return complete();
      return showStatus(id==='exit'?'The gallery is still open. The bird slips behind the sign. Try after closing.':id==='brass'?'The label falls off the brass. This bird has a key instead of a crease.':'The label says paper. The feather tips in this case are white.');
    }
    function act(a,arg) {
      const s=data(); status='';
      if(a==='exit') return exit();
      if(a==='index'){indexOpen=!indexOpen;return fresh();}
      if(a==='go') { const i=Number(arg); if(i<=p.furthest&&i>=0&&i<=4)go(i); return; }
      if(a==='next'&&s.solved&&p.room<4)return go(p.room+1);
      if(a==='replay'&&s.solved){p.pages[p.room]={}; write(); return fresh(true);}
      if(s.solved) return;
      switch(a) {
        case 'hint': s.helpOpen=true; s.hints=Math.min(3,Math.max(1,s.hints||0)+1); break;
        case 'fold': { const i=Number(arg[0]); (s.folds||=[])[i]=arg[1]; break; }
        case 'post': if(['l','r','l'].every((v,i)=>s.folds?.[i]===v)) return complete(); return showStatus('The postmaster holds the letter to the window. One or more stamps still have mismatched halves.');
        case 'lights': s.dark=!s.dark; break;
        case 'label': s.picked=!s.picked; break;
        case 'object': return place(arg);
        case 'frame': s.frame=Number(arg); break;
        case 'markin': s.start=s.frame||0; break;
        case 'markout': s.end=s.frame||0; break;
        case 'splice': if(s.start===3 && s.end===5) return complete(); return showStatus('The print snags. Check the first and last frames of the live bird shot. Both marked frames will be removed.');
        case 'move': return move(arg);
        case 'undo': board(s); s.moves.pop(); break;
        case 'resettray': s.moves=[]; break;
        case 'publish': if(['letter','slip','strike'].every((v,i)=>s.changes?.[i]===v)) return complete(); return showStatus('The copy editor returns the proof. Check who made the bird, who donated it, and what either source can actually prove.');
        default: return;
      }
      write(); fresh();
    }
    root.addEventListener('click',e=>{const target=e.target.closest('[data-act]'); if(target&&root.contains(target)) act(target.dataset.act,target.dataset.v);});
    root.addEventListener('dragstart',e=>{if(e.target.closest('[data-act="label"]')){e.dataTransfer?.setData('text/plain','odd-bird-label'); dragging='label';}});
    root.addEventListener('dragover',e=>{if(dragging==='label'&&e.target.closest('[data-act="object"]')) e.preventDefault();});
    root.addEventListener('drop',e=>{const obj=e.target.closest('[data-act="object"]'); if(dragging==='label'&&obj){e.preventDefault(); data().picked=true; write(); place(obj.dataset.v);} dragging=null;});
    root.addEventListener('dragend',()=>{dragging=null;});
    let touch=null;
    root.addEventListener('pointerdown',e=>{if(e.target.closest('.sp-board')){touch={x:e.clientX,y:e.clientY}; e.target.setPointerCapture?.(e.pointerId);}});
    root.addEventListener('pointercancel',()=>{touch=null;});
    root.addEventListener('pointerup',e=>{if(!touch)return; const x=e.clientX-touch.x,y=e.clientY-touch.y; touch=null; if(Math.max(Math.abs(x),Math.abs(y))>15)move(Math.abs(x)>Math.abs(y)?(x>0?'right':'left'):(y>0?'down':'up'));});
    root.addEventListener('keydown',e=>{if(p.room===3&&!data().solved&&e.key.startsWith('Arrow')&&Object.hasOwn(directions,e.key.slice(5).toLowerCase())) {e.preventDefault();move(e.key.slice(5).toLowerCase());}});
    function scrub(target) {
      const s=data(), f=Number(target.value)-1;
      s.frame=f; status=''; write();
      const screen=root.querySelector('.sp-projector'); screen.innerHTML=picture(f)+'<div><span>Frame '+(f+1)+' / 9</span><b>'+film[f][0]+'</b></div>';
      root.querySelectorAll('[data-act="frame"]').forEach((node,i)=>node.setAttribute('aria-pressed',String(i===f)));
    }
    root.addEventListener('input',e=>{if(e.target.matches('[data-role="scrub"]'))scrub(e.target);});
    root.addEventListener('change',e=>{if(e.target.matches('[data-claim]')){(data().changes||=[])[Number(e.target.dataset.claim)]=e.target.value; e.target.closest('label').classList.toggle('sp-struck',e.target.value==='strike'); write();}});
    fresh();
  }
  window.OddExpansion=Object.freeze({render});
})();
