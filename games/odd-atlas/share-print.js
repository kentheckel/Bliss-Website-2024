// Share one physical print. A PNG is local. A revocable link is created only
// on request and resolves through the signed-in exchange, never the save URL.
(() => {
  'use strict';
  const cards=new Map(window.ODD_CARDS.map(card=>[card.id,card]));
  const tokenOK=value=>typeof value==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
  const label=(card,copy)=>OddBinder.editionLabel({card,kind:copy.finish,grade:copy.grade,serial:copy.serial});
  const condition=copy=>(copy.grade/1e6).toFixed(6);
  function lookup(copy){
    if(!copy||!Number.isInteger(copy.grade)||copy.grade<0||copy.grade>=1e6||
       typeof copy.serial!=='string'||!/^[a-z0-9]{12,36}$/.test(copy.serial)||
       !['Standard','Holographic','Full Art','Illustrator','Archive'].includes(copy.finish))return;
    return cards.get(copy.subject);
  }
  function el(tag,text,cls){
    const node=document.createElement(tag);
    if(text!=null)node.textContent=text;
    if(cls)node.className=cls;
    return node;
  }
  function button(text,action,cls=''){
    const b=el('button',text,'ws-button '+cls);
    b.type='button';b.onclick=action;return b;
  }
  function sheet(title){
    const dialog=el('dialog',null,'ws-dialog'),top=el('header'),body=el('div',null,'ws-body');
    const close=button('×',()=>dialog.close(),'ws-close');
    close.setAttribute('aria-label','Close');
    dialog.setAttribute('aria-label',title);
    top.append(el('h2',title),close);dialog.append(top,body);
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    document.body.append(dialog);dialog.showModal();
    return {dialog,body};
  }

  // Resolve art through the same card renderer as My Cards. Never export a
  // cross-origin image that the browser can't read, or drop its attribution.
  async function artwork(card,copy){
    const face=OddBinder.cardFace(card.id,copy.finish,{serial:copy.serial,condition:copy.grade,compact:true,interactive:false});
    const img=face.querySelector('.ob-illustration')||face.querySelector('img');
    const atlas=img?.hasAttribute('data-atlas-art-id');
    const edition=window.WikiSpecialPrints?.edition(copy.serial);
    let meta=atlas?await OddWorldAtlas.art(card,edition):null;
    if(atlas&&!meta)return null;
    if(card.campaignCompanion){
      const line=OACampaignCollection.creditLine(card),links=line?.querySelectorAll('a');
      if(links?.length>=2)meta={credit:line.firstChild.textContent.replace(/ · $/,''),
        license:links[0].textContent,url:links[1].href};
    }
    const src=meta?.src||img?.getAttribute('src');
    if(!src)return null;
    const art=await decodeArt(src,meta);
    if(art&&copy.finish==='Full Art'&&edition?.word&&edition.plate&&!edition.photo){
      // Only the game's fixed vector ornaments enter this image. Never serialize
      // the card DOM, article text, player fields or remote photography into SVG.
      const svg='<svg xmlns="http://www.w3.org/2000/svg" width="916" height="652" '+
        'viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" color="#202122">'+
        edition.plate+'</svg>';
      const plate=await decodeArt('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)).catch(()=>null);
      art.plate=plate?.image;
    }
    return art;
  }
  async function decodeArt(src,meta) {
    const image=new Image();
    image.crossOrigin='anonymous';image.referrerPolicy='no-referrer';image.src=src;
    await image.decode();
    if(!image.naturalWidth||!image.naturalHeight)return null;
    return {image,meta};
  }

  function poster(card,copy,art){
    const canvas=el('canvas');canvas.width=1080;canvas.height=1350;
    const c=canvas.getContext('2d');
    const brass='#ebca8d',paper='#fff5d9';
    const foil=c.createLinearGradient(0,0,1080,1150);
    const colors=copy.finish==='Holographic'?['#ecaacc','#cdf9ef','#ffe1a4','#afc8ff','#ffc7dd']:
      ['#aa7944',brass,'#fff3cf','#cca05c','#f7da98'];
    colors.forEach((color,i)=>foil.addColorStop(i/(colors.length-1),color));
    function write(text,x,y,font,color=paper,align='left',max=918){
      c.font=font;c.fillStyle=color;c.textAlign=align;c.fillText(text,x,y,max);
    }
    function frame(x,y,w,h,r,color,width){
      c.beginPath();c.roundRect(x,y,w,h,r);
      if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke();}
      else{c.fillStyle=color;c.fill();}
    }
    function star(x,y,r,color){
      c.beginPath();
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8,d=i%2?.19*r:i%4?.55*r:r;
        c.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d);
      }
      c.closePath();c.fillStyle=color;c.fill();
    }
    // Reflow the entry into the whole image and title area. No network read
    // is needed to share a card from an offline collection.
    function article(){
      const ink='#202122',blue='#315ea9',rule='#a2a9b1',width=816;
      const note=window.ODD_ARTICLE_NOTES?.[card.id];
      const info=window.WikiAlmanac?.current?.(card);
      const lead=info?.lead||card.desc||note?.shortLead||card.printLead||note?.text||'';
      const entry=(info?.paragraph||card.atlas?.intro||lead).replace(/\s*\(\s*\)/g,'').trim();
      const facts=[...(info?.facts?.length?info.facts:note?.facts||[])];
      if(card.atlas?.category)facts.push(['Category',card.atlas.category]);
      if(card.atlas?.qid)facts.push(['Wikidata',card.atlas.qid]);
      if(Number.isSafeInteger(card.readership)&&card.readershipPeriod){
        facts.push(['Page views',card.readership.toLocaleString('en-US')+' · '+card.readershipPeriod]);
      }
      function lines(text,font){
        c.font=font;
        const result=[];
        let line='';
        for(const word of text.split(/\s+/)){
          const next=line?line+' '+word:word;
          if(line&&c.measureText(next).width>width){result.push(line);line=word;}
          else line=next;
        }
        if(line)result.push(line);
        return result;
      }
      frame(78,182,924,830,16,foil);
      frame(82,186,916,822,12,'#fff');
      write('Wikipedia',132,254,'42px Georgia,serif',ink);
      write('The Free Encyclopedia',948,251,'26px Georgia,serif','#54595d','right');
      frame(132,278,width,2,1,rule);
      let y=300;
      const title=card.title;
      const size=lines(title,'66px Georgia,serif').length>2?46:66;
      const heading=size+'px Georgia,serif';
      for(const line of lines(title,heading)){
        y+=size+4;
        write(line,132,y,heading,ink,'left',width);
      }
      frame(132,y+17,width,2,1,rule);
      y+=43;
      // Prefer the complete lead. Reduce type for long entries before trimming.
      let font,body,step;
      for(const px of [42,38,34,30]){
        font=px+'px sans-serif';
        body=lines(entry,font);
        step=Math.round(px*1.3);
        if(y+step*body.length<=951)break;
      }
      const limit=Math.floor((951-y)/step);
      for(const [i,line] of body.slice(0,limit).entries()){
        const text=i===limit-1&&body.length>limit?line+'…':line;
        write(text,132,y+step-10,font,ink,'left',width);
        y+=step;
      }
      y+=24;
      for(const [key,value] of facts){
        if(y+64>971)break;
        frame(132,y,width,64,0,'#f8f9fa');
        frame(132,y,246,64,0,'#eaecf0');
        frame(132,y,width,1,0,rule);
        write(key,148,y+42,'bold 28px sans-serif',ink,'left',214);
        write(value,395,y+42,'29px sans-serif',blue,'left',537);
        y+=64;
      }
      write(label(card,copy).toUpperCase(),540,1076,'bold 31px monospace',brass,'center');
    }
    const field=c.createRadialGradient(256,74,30,480,630,1010);
    field.addColorStop(0,'#315d4a');field.addColorStop(1,'#091713');
    c.fillStyle=field;c.fillRect(0,0,1080,1350);
    frame(31,31,1018,1288,44,foil,4);frame(44,44,992,1262,34,'#e9d9ad66',1);
    star(118,112,42,foil);
    write('WikiTCG',178,134,'64px Georgia,serif');
    write((card.rarity||'Collector').toUpperCase()+'   /   № '+String(card.number).padStart(3,'0'),996,122,
      'bold 29px monospace',brass,'right',470);
    if(art){
      frame(78,182,924,660,16,foil);
      frame(82,186,916,652,12,'#e6e5d4');
      c.save();c.clip();
      const image=art.image,scale=Math.min(916/image.naturalWidth,652/image.naturalHeight);
      const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
      c.drawImage(image,540-w/2,512-h/2,w,h);
      if(art.plate)c.drawImage(art.plate,82,186,916,652);
      c.restore();
      if(art.meta?.caption)write(art.meta.caption,540,871,'22px sans-serif','#c8d7cd','center');
      write(label(card,copy).toUpperCase(),540,909,'bold 31px monospace',brass,'center');
      const title=card.title;
      c.font='90px Georgia,serif';
      if(c.measureText(title).width<=1100||!title.includes(' ')){
        write(title,540,1049,'90px Georgia,serif',paper,'center');
      }else{
        const breaks=[...title.matchAll(/ /g)].map(m=>m.index);
        const middle=breaks.sort((a,b)=>Math.abs(a-title.length/2)-Math.abs(b-title.length/2))[0];
        write(title.slice(0,middle),540,994,'67px Georgia,serif',paper,'center');
        write(title.slice(middle+1),540,1068,'67px Georgia,serif',paper,'center');
      }
    }else article();
    frame(80,1109,920,2,1,foil);
    write('FLOAT',82,1161,'24px monospace',brass);
    write(condition(copy),82,1211,'bold 39px monospace');
    write('SERIAL',998,1161,'24px monospace',brass,'right');
    write(copy.serial,998,1210,'30px monospace',paper,'right',620);
    const info=art?.meta;
    if(info){
      write(info.credit+' · '+info.license,540,1256,'22px sans-serif','#c8d7cd','center');
      if(info.url)write(info.url,540,1284,'19px sans-serif','#c8d7cd','center');
    }else if(!art&&card.url){
      write('Wikipedia contributors · CC BY-SA',540,1256,'22px sans-serif','#c8d7cd','center');
      write(card.url,540,1284,'19px sans-serif','#c8d7cd','center');
    }else star(540,1260,24,foil);
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error()),'image/png'));
  }

  // Prepare the file before the user taps. Safari requires a fresh gesture for
  // both navigator.share and clipboard access, even after a short network call.
  async function prepareImage(dialog,area,card,copy,options){
    const placeholder=el('p','Preparing image…');
    area.append(placeholder);
    let timer;
    try{
      const art=await Promise.race([artwork(card,copy).catch(()=>null),
        new Promise(resolve=>{timer=setTimeout(()=>resolve(null),6000);})]);
      if(!dialog.open)return;
      const blob=await poster(card,copy,art).catch(()=>poster(card,copy,null));
      if(!dialog.open)return;
      const url=URL.createObjectURL(blob),image=el('img');
      dialog.addEventListener('close',()=>URL.revokeObjectURL(url),{once:true});
      image.src=url;image.alt=card.title+' · '+label(card,copy)+' · Float '+condition(copy)+' · '+copy.serial;
      const actions=el('div',null,'ws-row'),download=el('a','Save image','ws-button');
      download.href=url;download.download='WikiTCG-'+copy.serial+'.png';
      const notice=el('p');notice.setAttribute('role','status');
      const file=new File([blob],download.download,{type:'image/png'});
      if(navigator.share&&navigator.canShare?.({files:[file]})){
        actions.append(button('Share image',async()=>{
          try{await navigator.share({files:[file],title:card.title});}
          catch(error){if(error.name!=='AbortError')notice.textContent='Use Save image to keep a copy.';}
        },'ws-light'));
      }
      actions.append(download);
      area.replaceChildren(image);
      options.replaceChildren(el('h4','Share an image'),actions,notice);
    }catch{placeholder.textContent='Image unavailable. You can still share a link.';}
    finally{clearTimeout(timer);}
  }

  function signIn(host){
    const login=el('a','Sign in','ws-button ws-light');login.href='./player/';
    host.append(el('p','Sign in to use collector links and your display case.'),login);
  }
  function open(copy,onChanged,{pin:pinOnly=false}={}){
    const card=lookup(copy);if(!card)return;
    const {dialog,body}=sheet(pinOnly?'Display case':'Share this print');
    const preview=el('div',null,'ws-preview'),side=el('section',null,'ws-tools');
    const summary=el('section',null,'ws-summary'),caption=el('div',null,'ws-caption');
    const options=el('section',null,'ws-export');
    const controls=el('div'),note=el('p');note.setAttribute('role','status');
    caption.append(el('span',label(card,copy),'ws-edition'),el('h3',card.title),
      el('span','Float '+condition(copy),'ws-grade'),el('code','#'+copy.serial));
    caption.append(button('View in 3D',()=>WikiInspectCard.open([copy],copy),'ws-text'));
    summary.append(preview,caption);
    body.append(summary,side,options);
    side.append(controls,note);
    if(pinOnly){
      const face=OddBinder.cardFace(copy.subject,copy.finish,{interactive:false,compact:true,serial:copy.serial,condition:copy.grade});
      preview.classList.add('ws-pin-preview');preview.append(face);
    }else prepareImage(dialog,preview,card,copy,options);
    if(!window.OddAccount?.signedIn){signIn(controls);return;}
    const {serial}=copy;
    let state,busy=false;
    let changed=false;
    function notify(){
      if(!dialog.open&&changed&&onChanged){changed=false;onChanged();}
    }
    dialog.addEventListener('close',notify,{once:true});
    async function changeProfile(action){
      await action();changed=true;notify();
    }
    async function refresh(action,message){
      if(busy)return;
      busy=true;note.textContent=action?'Updating…':'Checking this print…';
      controls.inert=true;
      try{
        if(action)await action();
        state=await WikiSocial.call('status',{serial});
        draw();
        note.textContent=message||'';
      }catch(error){
        // A lost response can still have changed the server. Re-read status
        // before allowing another pin toggle or link operation.
        controls.replaceChildren(button('Refresh status',()=>refresh()));
        note.textContent=error.message||'Could not check this print.';
      }finally{busy=false;controls.inert=false;}
    }
    function draw(){
      const links=el('div',null,'ws-row'),picks=el('div',null,'ws-choices');
      const linkGroup=el('section',null,'ws-links');
      linkGroup.append(el('h4','Direct link'),
        el('p','Anyone signed in with the link can see this print and your collector name.'),links);
      controls.replaceChildren(picks,linkGroup);
      if(tokenOK(state.token)){
        const url=location.origin+location.pathname+'#shared/'+state.token;
        const field=el('input');field.type='text';field.readOnly=true;field.value=url;field.hidden=true;
        field.setAttribute('aria-label','Direct link to this print');field.onclick=()=>field.select();
        if(navigator.share)links.append(button('Share link',async()=>{
          try{await navigator.share({title:card.title+' · WikiTCG',url});}
          catch(error){if(error.name!=='AbortError')note.textContent='Try Copy link instead.';}
        },'ws-light'));
        links.append(button('Copy link',async()=>{
          try{await navigator.clipboard.writeText(url);note.textContent='Link copied.';}
          catch{field.hidden=false;field.focus();field.select();note.textContent='Copy the selected link.';}
        }));
        const revoke=button('Revoke link',()=>refresh(()=>WikiSocial.call('unshare',{serial}),'Link revoked.'),'ws-text');
        links.append(revoke);
        linkGroup.append(field);
      }else links.append(button('Create link',()=>refresh(()=>WikiSocial.call('share',{serial}),'Link ready to share.'),'ws-light'));
      function choice(title,detail,control){
        const row=el('div',null,'ws-choice'),label=el('div');
        label.append(el('strong',title),el('p',detail));row.append(label);
        if(control)row.append(control);
        picks.append(row);
      }
      const pin=button(state.pinned?'Unpin':'Pin card',()=>refresh(
        ()=>changeProfile(async()=>{
          // The original showcase command toggles. A stale sheet on a second
          // device must not undo a pin the player just made on the first.
          const current=await WikiSocial.call('status',{serial});
          if(current.pinned===state.pinned)await OddAccount.trade('showcase',{copies:[copy]});
        }),state.pinned?'Removed from your display case.':'Pinned to your display case.'));
      pin.setAttribute('aria-pressed',String(state.pinned));
      pin.classList.add('ws-light');
      choice('Display case',state.pinned?'Public on your profile':'Pin publicly on your profile',pin);
      if(pinOnly){
        linkGroup.remove();
        if(changed)controls.append(button('Back to cards',()=>dialog.close(),'ws-text'));
        return;
      }
      const game=OddEngine.state;
      const reward=window.WikiMonthly?.isSerial(serial);
      const eligible=!reward&&OddExchange.price(card,copy.finish)&&!WikiFiling.index(game).bySerial.has(serial)&&
        !(game.story?.excludePrintStars!==false&&game.story?.printStars?.[serial]);
      if(state.forTrade||eligible){
        const mark=button(state.forTrade?'Remove trade mark':'For trade',()=>refresh(
          ()=>changeProfile(()=>WikiSocial.call('mark',{serial,enabled:!state.forTrade})),state.forTrade?'Trade mark removed.':'Marked for trade with friends.'));
        mark.setAttribute('aria-pressed',String(state.forTrade));
        choice('Private trades',state.forTrade?'Friends can offer a trade':'Only friends can see this mark',mark);
      }else choice('Private trades',reward?'Monthly trophies stay in your collection.':'Only loose, unprotected market prints can be marked for trade.');
    }
    refresh();
  }

  async function visit(token){
    const {dialog,body}=sheet('Shared print');
    body.classList.add('ws-visit');
    if(!tokenOK(token)){body.append(el('p','This link is incomplete.'));return;}
    if(!window.OddAccount?.signedIn){signIn(body);return;}
    body.append(el('p','Opening print…'));
    try{
      const {copy,name}=await WikiSocial.call('shared',{token});
      if(!dialog.open)return;
      const card=lookup(copy);
      if(!card)throw Error('This print is unavailable.');
      const stage=el('div',null,'ws-stage');
      stage.append(WikiInspectCard.stage(copy));
      body.replaceChildren(el('p','Shared by '+(name||'a collector')),el('h3',card.title),stage,
        el('strong',label(card,copy)),el('p','Float '+condition(copy)),el('code',copy.serial));
    }catch(error){
      body.replaceChildren(el('p',error.message||'This shared print is no longer available.'),
        button('Try again',()=>{dialog.close();visit(token);}));
    }
  }
  window.WikiShare={open,visit};
})();
