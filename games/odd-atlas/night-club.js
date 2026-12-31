// The Red Link · two authenticated collectors can make the same spread without
// transferring a print. Neither the partner's name nor their inventory is saved.
(() => {
  'use strict';
  const cards=new Map(ODD_CARDS.map(c=>[c.id,c]));
  const subjects=['q184296','q214334','q972417','q48584','q2307829','q384071','q204221','q14371','q174923','q845304','q228039','q187483'];
  const priorSubjects=['origami','camera','discoball','astrolabe','aurora','firefly','ammonite','nautilus','opal','hotair','greatwave','luna'];
  const retired=['aurora','cube','greatwave','voyager','dodo','axolotl','pulsar','moai','theremin','nautilus','coelacanth','astrolabe'];
  const lots=['q187483','q204221','q17023954','q219831','q184296','q384071','q182324','q226730','q691783','q942','q174923','q2620078'];
  const route=('luna nautilus camera bubblewrap hotair curling firefly opal astrolabe paperclip greatwave dodo '+
    'lighthouse ammonite orrery fortunecookie discoball theremin aurora amber cyanotype slinky funicular origami '+
    'pulsar coelacanth voyager cube sailingstones moai chladni axolotl labyrinth lavalamp wombat jackalope').split(' ');
  const journey=('q182324 q313742 q14371 q2307829 q48584 q41207 q11254 q161258 q179430 q3387426 q37930 q581730 '+
    'q376 q1172965 q46335 q510 q219803 q173350 q174923 q184296 q768575 q384071 q43010 q435 '+
    'q179904 q204221 q972417 q16629185 q1078201 q1975704 q12004 q856 q446 q159964 q10464 q11469').split(' ');
  const today=()=>new Date().toISOString().slice(0,7);
  const label=issue=>new Date(issue+'-01T00:00:00Z').toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'});
  const period=issue=>Number(issue.slice(0,4))*12+Number(issue.slice(5))-1;
  const foil='Full Art';
  const issueCard=(subject,serial,grade=977000)=>({subject,finish:foil,serial,grade});
  const member=p=>p?.relation==='friend'&&/^[a-f0-9]{32}$/.test(p.id);
  const initial=p=>p.name?.match(/[A-Za-z]/)?.[0].toLowerCase()||'x';
  const side=half=>Number(half[19]);
  const stamp=(serial,i)=>serial[16+i];
  const nameOf=id=>cards.get(id)?.title||id;
  const owned=(s,c)=>s.collection[c.subject]?.serials?.[c.finish]?.includes(c.serial);
  const grant=(credit,c)=>credit(c.subject,c.finish,c.grade,true,c.serial);
  const marks={1:'Left',2:'Right'};
  // Stable matching marks only. Authorization comes from a fresh Friends response.
  function code(value){
    let a=2166136261,b=31;
    for(const ch of value){a=Math.imul(a^ch.charCodeAt(0),16777619);b=Math.imul(b,31)+ch.charCodeAt(0);}
    return [a,b].map(n=>(n>>>0).toString(16).padStart(8,'0')).join('');
  }
  function mark(issue,me,friend){
    return code([issue,...[me.id,friend.id].sort()].join('/'));
  }
  function partnerHalf(issue,record,other){
    // Friends who enrolled on opposite sides of the catalog change still
    // share the same issue and partner mark. Restore each collector's edition.
    const {half}=record,month=period(issue)%12;
    const editions=[subjects[month],priorSubjects[month]];
    const mate=other.find(c=>editions.includes(c.subject)&&c.finish===foil&&c.grade===977000&&
      /^t[a-z0-9]{18}[12]zhalf$/.test(c.serial)&&c.serial.slice(0,17)===half.slice(0,17)&&side(c.serial)!==side(half));
    return mate&&issueCard(record.subject,mate.serial);
  }
  function clerkHalf(subject,half){
    const pos=3-side(half);
    return issueCard(subject,half.slice(0,17)+(pos===1?'c0':'0c')+pos+'zhalf');
  }
  function restore(subject,half,mate){
    const [left,right]=side(half)===1?[half,mate.serial]:[mate.serial,half];
    return issueCard(subject,'r'+half.slice(1,17)+stamp(left,1)+stamp(right,2)+side(half)+'zrestored',13170);
  }
  function scan(state,subject){
    const counts=state.collection[subject];
    for(const finish of OddExchange.finishes){
      const ids=counts?.serials?.[finish];
      if(!ids)continue;
      const i=ids.findIndex(serial=>!serial.endsWith('zhalf'));
      if(i>=0)return {subject,finish,serial:ids[i],grade:counts.prints[finish][i]};
    }
  }
  function spread(state,record,issue,copies){
    const other=new Map();
    for(const c of copies)if(!other.has(c.subject)&&!c.serial?.endsWith('zhalf'))other.set(c.subject,c);
    return Array.from({length:20},(_,i)=>{
      const itinerary=record.catalog?journey:route;
      const subject=itinerary[(period(issue)*7+i)%itinerary.length],mine=side(record.half)===i%2+1;
      const copy=mine?scan(state,subject):record.clerk?
        {subject,finish:'Standard',preview:true,grade:4000+i*523}:other.get(subject);
      return {mine,subject,copy};
    });
  }

  function node(tag,text,style){
    const el=document.createElement(tag);
    if(text!=null)el.textContent=text;
    if(style)el.className='ncl-'+style;
    return el;
  }
  function button(text,fn,style='btn'){
    const b=node('button',text,style);b.type='button';b.onclick=fn;return b;
  }
  const note=text=>node('p',text,'note');
  const row=()=>node('div',null,'row');
  function display(ctx,c,title,copies=[c]){
    const b=button('',()=>ctx.inspect(c,copies),'art');
    b.setAttribute('aria-label','Inspect '+title+' in 3D');
    b.append(ctx.card(c));return b;
  }
  function save(ctx,fn,message,reaction){
    const ok=ctx.transact(fn);
    ctx.refresh();
    ctx.notice(ok?message:'Nothing changed. Check your save and the latest issue.');
    if(ok&&reaction)ctx.react?.(reaction);
    return ok;
  }
  // The game owns the scroll container. Never repaint a different panel when
  // a request resolves after closing, changing issue, or switching accounts.
  let tab='pair',picked='',ownerKey;
  function render(ctx){
    const root=node('section',null,'club');
    ctx.body.replaceChildren(root);
    if(ownerKey!==OddAccount.storageKey){tab='pair';picked='';ownerKey=OddAccount.storageKey;}
    if(ctx.rank<1){root.append(note('Earn 1 trust to meet a partner.'));return;}
    const month=today(),issues=ctx.red.club?.issues||{};
    const issue=tab==='sale'||!issues[picked]?month:picked;
    const nav=row();
    for(const [id,title] of [['pair','The Other Half'],['book','Traveling Binder'],['sale','Auction']]){
      const b=button(title,()=>{tab=id;ctx.refresh();},'tab');
      b.setAttribute('aria-pressed',String(tab===id));nav.append(b);
    }
    root.append(nav);
    const bar=row(),head=node('strong',label(issue),'month');
    bar.append(head);
    const old=Object.keys(issues).filter(k=>/^\d{4}-(0[1-9]|1[0-2])$/.test(k)&&k<month).sort().reverse();
    if(tab!=='sale'&&old.length){
      const select=node('select',null,'pick');
      select.setAttribute('aria-label','Open issue');
      for(const item of [month,...old])select.add(new Option(item===month?'Current issue':label(item),item));
      select.value=issue;
      select.onchange=()=>{picked=select.value===month?'':select.value;ctx.refresh();};bar.append(select);
    }
    root.append(bar);
    if(tab==='sale'){sale(ctx,root,issue);if(ctx.rank>=3)showcase(ctx,root,issue);return;}
    const record=issues[issue],info=node('div',null,'pane'),status=node('p',null,'note');
    status.setAttribute('role','status');
    root.append(info,status);
    let busy=false;
    const active=()=>root.isConnected&&OddAccount.storageKey===ownerKey&&root.closest('dialog')?.open!==false;
    async function request(task,done){
      if(busy||!active())return;
      busy=true;status.textContent='Checking with Friends…';
      try{
        const result=await task();
        if(!active())return;
        status.textContent='';done(result);
      }catch(error){
        if(active()){
          // A revoked friendship must also remove scans from an open spread.
          if(record)info.replaceChildren();
          status.textContent=error.message||'Unable to reach Friends. Try again.';
        }
      }
      finally{busy=false;}
    }
    const subject=record?.subject||subjects[period(issue)%12];
    if(!record){
      if(tab==='book'){
        info.append(node('h3','Two collectors. One route.','title'),
          note('First pick a partner in The Other Half. Collect ten subjects each across five spreads. Your book stays open after the month ends.'),
          button('Find my partner',()=>{tab='pair';ctx.refresh();},'key'));
        return;
      }
      const sample=issueCard(subject,'t0000000000000000x01zhalf');
      const art=display(ctx,{...sample,preview:true},nameOf(subject));
      info.append(art,node('h3',nameOf(subject)+' · a torn pair','title'),
        note('One free half each month. Choose each other here, then join the halves to earn two consecutive editions, one for each of you. The clerk can stand in.'),
        note('Your half stays in My Cards. No cards change hands.'));
      const engraving=node('input',null,'pick');
      engraving.maxLength=1;
      engraving.placeholder='Optional initial · A–Z';
      engraving.setAttribute('aria-label','Optional initial for your print');
      info.append(engraving,note('Leave blank for your profile initial with friends, or X with the clerk.'));
      const choices=row(),picker=node('div',null,'pane');
      function enroll(me,friend){
        const clerk=!friend,pos=clerk||me.id<friend.id?1:2;
        const series=clerk?ctx.mint(subject,foil,'half').slice(0,16):mark(issue,me,friend);
        const letter=initial({name:engraving.value||(!clerk&&me.name)||'x'});
        const half='t'+series+(pos===1?letter+'0':'0'+letter)+pos+'zhalf';
        const copy=issueCard(subject,half);
        save(ctx,(s,r,credit)=>{
          if((r.trust||0)<1||issue!==today()||r.club?.issues?.[issue]||owned(s,copy))return false;
          ((r.club??={}).issues??={})[issue]={half,subject,clerk,catalog:true};
          grant(credit,copy);
          return true;
        },'Filed your '+marks[pos].toLowerCase()+' half.');
      }
      if(OddAccount.signedIn){
        choices.append(button('Choose a friend',()=>request(()=>WikiSocial.call('home'),({me,friends})=>{
          const people=friends.filter(p=>member(p)&&me.id!==p.id);
          picker.replaceChildren(note(people.length?'Both players choose one another this month. Friends can see matching halves through collection sharing or public pins. No message is sent.':'Add a friend from the Friends menu, or choose the clerk.'));
          for(const friend of people){
            const b=button('Pair with '+friend.name+' · '+friend.code.toUpperCase(),()=>{
              if(busy)return;
              picker.replaceChildren(note('Choose '+friend.name+' for '+label(issue)+'? You can switch to the clerk later.'),
                button('Claim my free half',()=>enroll(me,friend),'key'),button('Cancel',()=>ctx.refresh()));
            });
            picker.append(b);
          }
        }),'key'));
      }else info.append(note('Sign in and add a friend to team up with another collector.'));
      choices.append(button('Play with the clerk',()=>{if(!busy)enroll();}));
      info.append(choices,picker);
      return;
    }

    // Visual copies remain ephemeral. Access is checked again immediately
    // before a reward, including after an old spread was left open.
    async function readPartner(){
      if(record.clerk)return {name:'Night clerk',copies:[],mate:clerkHalf(subject,record.half)};
      if(!OddAccount.signedIn)throw Error('Sign in to check with your partner.');
      const {me,friends}=await WikiSocial.call('home');
      const friend=friends.find(p=>member(p)&&mark(issue,me,p)===record.half.slice(1,17));
      if(!friend)throw Error('Your partner is unavailable. The clerk can complete this issue with you.');
      const profile=await WikiSocial.call('profile',{id:friend.id});
      if(!member(profile)||profile.id!==friend.id)throw Error('This collector is no longer connected.');
      const copies=profile.collection||profile.pins||[];
      return {name:friend.name,copies,mate:partnerHalf(issue,record,copies),private:!profile.collection,myCode:me.code};
    }
    function verify(fn){
      if(record.clerk)fn({name:'Night clerk',copies:[],mate:clerkHalf(subject,record.half)});
      else return request(readPartner,fn);
    }
    function commit(check,success){
      save(ctx,(s,r,credit)=>{
        const live=r.club?.issues?.[issue];
        if(!live||live.half!==record.half||live.clerk!==record.clerk||!owned(s,issueCard(subject,live.half)))return false;
        return check(s,r,credit,live);
      },success);
    }
    function show({name,copies,mate,private:limited,myCode}){
      info.replaceChildren();
      if(tab==='pair'){
        if(record.restored){
          const c=issueCard(subject,record.restored,13170);
          const art=display(ctx,c,nameOf(subject));
          art.classList.add('ncl-joined');
          info.append(art,node('h3','Restored · '+record.restored.slice(17,19).toUpperCase().split('').join(' + '),'title'),
            note(nameOf(subject)+' · № '+record.restored.slice(0,20).toUpperCase()+' · +1 trust earned'),
            button('Open Traveling Binder',()=>{tab='book';ctx.refresh();},'key'));
        }else{
          const pair=node('div',null,'pair');
          const half=issueCard(subject,record.half);
          for(const copy of side(record.half)===1?[half,mate]:[mate,half]){
            if(copy)pair.append(display(ctx,copy,marks[side(copy.serial)]+' half'));
            else pair.append(node('span','?','empty'));
          }
          info.append(pair,node('h3',nameOf(subject),'title'),
            note(marks[side(record.half)]+' · You   /   '+marks[3-side(record.half)]+' · '+name));
          if(mate)info.append(button('Join the halves · +1 trust',()=>verify(fresh=>{
            if(!fresh.mate){show(fresh);return;}
            commit((s,r,credit,live)=>{
              if(live.restored)return false;
              const copy=restore(subject,live.half,fresh.mate);
              if(owned(s,copy))return false;
              grant(credit,copy);live.restored=copy.serial;WikiNight.awardTrust(r,1);return true;
            },record.clerk?'Restored print filed.':'Restored print filed. Your partner can claim theirs separately.');
          }),'key'));
          else {
            info.append(note('Ask '+name+' to choose you in The Other Half. Refresh after both saves sync. A private collector can pin the half publicly or use the clerk.'));
            if(issue===today()&&myCode&&navigator.clipboard?.writeText){
              const invitation='WikiTCG · Search 404 in the shop, flip the removed card, then open The Other Half. Choose me ('+myCode.toUpperCase()+') for '+label(issue)+'.';
              info.append(button('Copy invitation',async()=>{
                try{await navigator.clipboard.writeText(invitation);status.textContent='Copied. Share the invitation with '+name+'.';}
                catch{status.textContent=invitation;}
              }));
            }
          }
        }
      }else if(!mate){
        info.append(note('Your partner’s matching half is still missing. Check The Other Half or play with the clerk.'));
      }else{
        const pages=spread(ctx.state,record,issue,copies);
        book(ctx,info,record,pages,name,()=>verify(fresh=>{
          if(!fresh.mate){show(fresh);return;}
          commit((s,r,credit,live)=>{
            if(live.sealed||spread(s,live,issue,fresh.copies).some(p=>!p.copy))return false;
            live.sealed=true;WikiNight.awardTrust(r,3);return true;
          },'Traveling Binder sealed · +3 trust');
        }));
        if(limited)info.append(note('Only your partner’s public pins are visible. The clerk can complete the other page.'));
      }
    }
    if(record.clerk||tab==='pair'&&record.restored)show({name:'Night clerk',copies:[],mate:clerkHalf(subject,record.half)});
    else verify(show);
    if(!record.clerk){
      const actions=row(),fallback=row();
      actions.append(button('Refresh partner',()=>{if(!busy)ctx.refresh();}),
        button('Partner unavailable?',()=>{
          fallback.replaceChildren(note('Finish this issue with the clerk. You keep the same half. This cannot be undone.'),
            button('Switch to clerk',()=>commit((s,r,credit,live)=>{
              if(live.clerk)return false;
              live.clerk=true;return true;
            },'The clerk will finish this issue with you.'), 'key'),button('Cancel',()=>fallback.replaceChildren()));
        }));
      root.append(actions,fallback);
    }
  }

  function book(ctx,info,record,pages,name,onSeal){
    const count=pages.filter(p=>p.copy).length;
    info.append(node('h3','Traveling Binder','title'),
      note('Ten subjects each. These are live scans. Originals stay with their collectors, even when filed in another book.'),
      node('strong',record.sealed?'Sealed · +3 trust paid':count+' / 20 scans · Seal for +3 trust','stamp'));
    const controls=row(),paper=node('div',null,'book');
    let page=0;
    function paint(){
      const prev=button('‹ Back',()=>{if(page>0){page--;paint();}});
      const next=button('Next ›',()=>{if(page<4){page++;paint();}});
      prev.disabled=page===0;next.disabled=page===4;
      controls.replaceChildren(prev,node('strong',(page+1)+' / 5','month'),next);
      paper.replaceChildren();
      for(let k=0;k<2;k++){
        const group=pages.filter((p,i)=>i%2===k),mine=group[0].mine;
        const column=node('div',null,'page'),owner=mine?'You':name;
        column.append(node('strong',owner+' · '+group.filter(p=>p.copy).length+'/10','owner'));
        for(const {subject,copy} of group.slice(page*2,page*2+2)){
          const title=nameOf(subject);
          const slot=copy?display(ctx,copy,owner+' · '+title):button('Find',()=>OddCatalogBrowser.showCardRoutes(cards.get(subject),OddEngine,id=>{
            document.querySelector('#guide-dialog[open]')?.close();
            window.WikiOpenShop(id);
          }),'missing');
          if(!copy)slot.setAttribute('aria-label','Find '+title);
          column.append(slot,node('span',title,'caption'),
            node('small',!copy?'Empty':copy.preview?'Clerk’s scan':'№ '+copy.serial.slice(13,20).toUpperCase(),'caption'));
        }
        paper.append(column);
      }
    }
    paint();info.append(controls,paper);
    if(count===20&&!record.sealed)info.append(button('Seal binder · +3 trust',onSeal,'key'));
  }

  // A window scan is a private souvenir. It never files, sells or reserves a print.
  function roughest(state){
    const spare=[],guard=WikiBinderSales.locks(state);
    for(const [subject,c] of Object.entries(state.collection)){
      const total=OddExchange.finishes.reduce((n,f)=>n+(c[f]||0),0);
      if(total<2||!cards.has(subject))continue;
      for(const finish of OddExchange.finishes){
        (c.serials?.[finish]||[]).forEach((serial,i)=>{
          const grade=c.prints[finish][i];
          if(grade>=900000&&!state.story.printStars?.[serial]&&!guard.blocks(subject,serial,finish)){
            spare.push({subject,finish,serial,grade});
          }
        });
      }
    }
    return spare.sort((a,b)=>b.grade-a.grade||a.serial.localeCompare(b.serial));
  }
  function showcase(ctx,root,issue){
    const saved=ctx.red.club?.stamps?.[issue],copies=saved?[saved]:roughest(ctx.state);
    const box=node('section',null,'pane'),glass=node('div',null,'window');
    root.append(box);
    box.append(node('h3','Roughest spare','title'),
      note('“It was like that when I got it.” Show one loose spare of 0.900000 or worse. Private scan only. You keep the card.'));
    if(!copies.length){
      box.append(note('No matches yet. Favorites, filed prints and last copies stay out of the window.'));return;
    }
    const pick=node('select',null,'pick');
    pick.setAttribute('aria-label','Choose a battered spare');
    const text=p=>nameOf(p.subject)+' · '+p.finish+' · '+(p.grade/1e6).toFixed(6);
    if(!saved){
      for(const [i,p] of copies.entries())pick.add(new Option(text(p)+' · № '+p.serial.slice(13,20).toUpperCase(),String(i)));
      if(copies.length>1)box.append(pick);
    }
    const selected=()=>copies[pick.selectedIndex>0?pick.selectedIndex:0];
    pick.onchange=()=>{
      const copy=selected();
      glass.replaceChildren(display(ctx,{...copy,preview:true},nameOf(copy.subject)),node('span',text(copy),'plate'));
    };
    pick.onchange();box.append(glass);
    if(saved)box.append(node('strong','✦  Battered & proud · '+label(issue),'stamp'));
    else box.append(button('Stamp this scan',()=>{
      const chosen=selected();
      save(ctx,(s,r)=>{
        if(issue!==today()||!(r.trust>=12)||r.club?.stamps?.[issue])return false;
        const live=roughest(s).find(c=>c.serial===chosen.serial&&c.subject===chosen.subject&&c.grade===chosen.grade&&c.finish===chosen.finish);
        if(!live)return false;
        ((r.club??={}).stamps??={})[issue]=live;return true;
      },'Stamped for '+label(issue)+'. Nothing sold or moved.');
    },'key'));
  }

  // An individual sealed-bid challenge. No public listing or player escrow.
  function sale(ctx,root,issue){
    if(ctx.rank<3){root.append(note('The auction opens at Insider · 12 trust.'));return;}
    const last=ctx.red.club?.bids?.[issue],n=period(issue),subject=last?(last.subject||retired[n%12]):lots[n%12];
    const copy={subject,finish:foil,serial:last?.serial||ctx.mint(subject,foil,'hammer'),grade:1000+n%987};
    const offers=['Mrs. Vale','The Archivist','Room 6'].map((dealer,i)=>({dealer,
      price:250+parseInt(code(issue+'/'+i).slice(0,8),16)%1250}));
    const high=Math.max(...offers.map(o=>o.price)),cash=ctx.cash;
    const block=node('div',null,'pane');
    root.append(block);
    block.append(display(ctx,{...copy,preview:!last?.won},nameOf(subject)),
      node('h3',nameOf(subject)+' · Hammer edition','title'),
      note('One sealed bid per month against three simulated dealers. Highest bid wins immediately. Ties go to the dealer. Winners pay one cent over the highest dealer bid. Losing costs nothing.'));
    if(last){
      block.append(node('strong',last.won?'Sold to you · '+cash(last.paid):'Outbid · No charge','stamp'));
      for(const {dealer,price} of [{dealer:'Your limit',price:last.limit},...offers]){
        const line=row();line.append(node('span',dealer),node('strong',cash(price)));block.append(line);
      }
      block.append(note('The next lot arrives on the first day of the month at 00:00 UTC.'));return;
    }
    const form=node('form',null,'pane'),input=node('input',null,'pick');
    input.type='text';input.inputMode='decimal';input.maxLength=10;
    input.placeholder='0.00';input.setAttribute('aria-label','Maximum bid in game cash');
    const review=button('Review bid',null,'key'),prompt=node('div',null,'pane');
    review.type='submit';
    form.append(note('Your limit in game cash · '+cash(ctx.state.wallet.cents)+' available'),input,review,prompt);
    block.append(form);
    input.oninput=()=>prompt.replaceChildren();
    form.onsubmit=event=>{
      event.preventDefault();
      const amount=input.value.trim().replace(',','.');
      const limit=Math.round(Number(amount)*100);
      if(!/^\d+(?:\.\d{1,2})?$/.test(amount)||!Number.isSafeInteger(limit)||limit<1||limit>ctx.state.wallet.cents){
        prompt.replaceChildren(note('Enter a positive amount within your balance, with up to two decimal places.'));return;
      }
      prompt.replaceChildren(note('Bid up to '+cash(limit)+' for this print? This uses your only bid for '+label(issue)+'.'),
        button('Submit sealed bid',()=>save(ctx,(s,r,credit)=>{
          if(issue!==today()||!(r.trust>=12)||r.club?.bids?.[issue]||s.wallet.cents<limit||owned(s,copy))return false;
          const won=limit>high,paid=won?high+1:0;
          if(won){s.wallet.cents-=paid;grant(credit,copy);}
          ((r.club??={}).bids??={})[issue]={limit,won,paid,serial:copy.serial,subject};
          return true;
        },limit>high?'Hammer fell at '+cash(high+1)+'. Print filed.':'Outbid. No charge.',
        limit>high?{kind:'auction',title:nameOf(subject),subject,key:'hammer',cost:high+1}:null),'key'));
    };
  }
  window.WikiNight.register('club',{title:'The Other Half',description:'A friend, a traveling binder and a private auction.',render});
})();
