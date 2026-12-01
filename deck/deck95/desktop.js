(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const entries = [
    ['welcome', 'home', 'Welcome', 'disc'],
    ['strategy', 'opportunity', 'The strategy layer', 'floppy'],
    ['spurs', 'spurs', 'San Antonio Spurs', 'folder'],
    ['ocho', 'shows', 'The Late Run', 'folder'],
    ['kabu', 'brands', 'Build-A-Bear', 'folder'],
    ['process', 'services', 'The content workflow', 'floppy'],
    ['services', 'together', 'Working together', 'club-computer'],
    ['podmonitor', 'podmonitor', 'PodMonitor', 'research'],
    ['postgame', 'postgame', 'Post Game Analytics', 'research'],
    ['revenue', 'value', 'Revenue & inventory', 'floppy'],
    ['team', 'team', 'The friends club', 'folder'],
    ['start', 'start', 'Start with an audit', 'mail'],
    ['hill', 'bliss', 'A note from Kent', 'trail']
  ];
  const tracks = {
    all:{label:'Full presentation', icon:'disc', chapters:entries.map((_,i)=>i)},
    teams:{label:'Sports team', icon:'folder', chapters:[0,1,2,5,8,9,6,10,11,12]},
    shows:{label:'Show or talent', icon:'research', chapters:[0,1,3,5,7,9,6,10,11,12]},
    brands:{label:'Consumer brand', icon:'floppy', chapters:[0,1,4,5,9,6,10,11,12]}
  };
  const audience = new URL(location.href).searchParams.get('audience');
  let track = Object.hasOwn(tracks, audience) ? audience : 'all';
  const lineup = () => tracks[track].chapters;
  const position = () => lineup().indexOf(current);
  const artDir = '/deck/deck95/art/';
  const mail = 'kent@antisocialfriendsclub.com';
  const pitch = $('#pitch');
  const slide = $('#slide');
  const dialog = $('#os-dialog');
  const menu = $('#system-menu');
  const menuContents = $('#dialog-content');
  const cover = slide.innerHTML;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const segments = $('#segments');
  const ghost = document.createElement('div');
  ghost.className = 'guide-cursor';
  ghost.hidden = true;
  ghost.setAttribute('aria-hidden','true');
  document.body.append(ghost);
  let current = -1;
  let chapterCleanup;
  let menuOwner;
  let activeDialog;
  let lastFocus;
  let tourTimer;
  let touring = false;
  let ghostTimer;
  let escaping = false;
  let hillOpen = false;
  let sound = false;
  let motion = !reducedMotion.matches;
  let soundContext;
  let typed = '';
  let typedAt = 0;
  let photoGesture;

  function changeSound() {
    sound = !sound;
    const button = $('.speaker');
    button.setAttribute('aria-pressed', String(sound));
    button.setAttribute('aria-label', sound ? 'Mute interface sound' : 'Turn interface sound on');
    if (sound) playSound('open');
  }

  function playSound(kind) {
    if (!sound) return;
    try {
      const AudioEngine = window.AudioContext || window.webkitAudioContext;
      if (!AudioEngine) return;
      soundContext ||= new AudioEngine();
      const ctx = soundContext;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const notes = kind === 'escape' ? [392, 494, 587, 784] : kind === 'open' ? [523, 659] : [392];
      notes.forEach((hz, i) => {
        const oscillator = ctx.createOscillator(), gain = ctx.createGain();
        const t = ctx.currentTime + i * .075;
        oscillator.type = 'triangle';
        oscillator.frequency.value = hz;
        gain.gain.setValueAtTime(.0001, t);
        gain.gain.exponentialRampToValueAtTime(.06, t + .009);
        gain.gain.exponentialRampToValueAtTime(.0001, t + .095);
        oscillator.connect(gain); gain.connect(ctx.destination);
        oscillator.start(t); oscillator.stop(t + .1);
      });
    } catch { /* Sound is optional in browsers without web audio output. */ }
  }

  function hillNote() {
    return '<section class="hill-note" aria-labelledby="hill-heading"><div class="hill-note-copy">' +
      '<div class="file-label"><img src="' + artDir + 'trail.png" alt="">A note from Kent</div>' +
      '<h2 id="hill-heading">Yes, I went<br>to the hill<span class="period">.</span></h2>' +
      '<p>As a young creator, I traveled to the real Windows wallpaper location to make a video for my YouTube channel.</p>' +
      '<p>That’s why this hill is on our desktop. The internet has always felt like home.</p>' +
      '<div class="note-actions"><button class="open-action" data-command="escape"><span class="play-marker" aria-hidden="true"></span>Step into the wallpaper</button>' +
      '<button class="text-action" data-command="contact">Talk to Kent</button></div></div>' +
      '<div class="hill-photo"><div class="photo-wallpaper" aria-hidden="true"></div>' +
      '<button class="peel-photo" data-command="peel" aria-label="Lift Kent’s photo to enter the wallpaper" title="Lift the photo"><span class="hill-photo-inner">' +
      '<img draggable="false" src="/deck/assets/images/bliss.webp" alt="A younger Kent with his arms open in front of the real Bliss hill.">' +
      '<span class="photo-caption">The actual hill. Younger me. &nbsp;— Kent</span></span></button>' +
      '<span class="photo-hint"><i class="picture-icon" aria-hidden="true"></i> Lift photo</span></div></section>';
  }

  function go(key, opts = {}) {
    const to = typeof key === 'number' ? key : entries.findIndex(row => row[0] === key);
    if (to < 0 || to >= entries.length || hillOpen || escaping) return;
    closeMenu();
    if (dialog.open) dialog.close();
    restore(false);
    if (!lineup().includes(to)) setTrack('all');
    const [id, hash, name] = entries[to];
    if (to !== current) {
      if (typeof chapterCleanup === 'function') chapterCleanup();
      chapterCleanup = undefined;
      current = to;
      slide.classList.remove('reveal');
      slide.innerHTML = id === 'welcome' ? cover : id === 'hill' ? hillNote() : window.ASFCChapters.render(id);
      if (id !== 'welcome' && id !== 'hill') chapterCleanup = window.ASFCChapters.mount(id, slide);
      if (motion && opts.animate !== false) {
        void slide.offsetWidth;
        slide.classList.add('reveal');
      }
      slide.scrollTop = 0;
      document.body.classList.toggle('last-page', id === 'hill');
      if (id === 'hill') window.ASFCHill?.prepare?.();
      if (opts.animate !== false) playSound('page');
    }
    if (opts.hash !== false && location.hash.slice(1) !== hash) history.replaceState(null, '', '#' + hash);
    $('#prev').disabled = position() <= 0;
    $('#next span').textContent = to === entries.length - 1 ? 'Explore' : 'Next';
    $('#next').setAttribute('aria-label', to === entries.length - 1 ? 'Explore Bliss Hill' : 'Next slide');
    $('#next').title = to === entries.length - 1 ? 'Enter the wallpaper' : 'Next slide (Right arrow)';
    $('#number').textContent = String(position() + 1).padStart(2,'0') + ' / ' + String(lineup().length).padStart(2,'0');
    $('#short-title').textContent = name;
    [...segments.children].forEach((segment, i) => segment.className = i === position() ? 'active' : i < position() ? 'past' : '');
    $('#announcer').textContent = 'Slide ' + (position() + 1) + ' of ' + lineup().length + '. ' + name + '.';
    document.title = 'ASFC / ' + name;
    if (opts.focus) slide.focus({preventScroll:true});
  }

  function setTrack(id) {
    if (!Object.hasOwn(tracks,id)) return;
    track = id;
    const url = new URL(location.href);
    if (id === 'all') url.searchParams.delete('audience');
    else url.searchParams.set('audience', id);
    history.replaceState(null, '', url);
    segments.innerHTML = lineup().map(()=>'<i></i>').join('');
    $('.progress-button').title = tracks[track].label + ' · Open chapter index';
  }

  function step(delta, opts) {
    const sequence = lineup(), next = position() + delta;
    if (next >= 0 && next < sequence.length) go(sequence[next],opts);
    else if (delta > 0 && !touring) enterHill();
  }

  function fromHash() {
    const hash = location.hash.slice(1);
    const index = entries.findIndex(row => row[1] === hash);
    const alias = entries.findIndex(row => row[0] === hash);
    go(index >= 0 ? index : alias >= 0 ? alias : 0, {hash:false, animate:false});
  }

  function closeMenu(focus = false) {
    if (menuOwner) {
      menuOwner.setAttribute('aria-expanded','false');
      if (focus) menuOwner.focus({preventScroll:true});
    }
    menuOwner = null;
    menu.hidden = true;
  }

  function setMotion(on) {
    motion = on;
    document.body.classList.toggle('motion-off', !on);
    if (!on) stopTour();
  }

  function showMenu(name, owner) {
    if (menuOwner === owner && !menu.hidden) { closeMenu(); return; }
    closeMenu();
    const groups = {
      file:[['Open presentation','restore'],['Choose a presentation…','tracks'],['Browse chapters…','index'],['Share presentation…','share'],['Contact Kent…','contact'],[],['Close window','close']],
      view:[['Browse chapters…','index'],[document.body.classList.contains('wide-mode')?'Restore window size':'Maximize window','maximize'],['Full screen','fullscreen'],[],[motion?'Reduce motion':'Enable motion','motion'],[sound?'Mute interface sound':'Enable interface sound','sound']],
      go:[['Previous slide','prev','←'],['Next slide','next','→'],['First slide','welcome','Home'],['Last slide','hill-note','End'],[],[touring?'Stop cursor tour':'Take the cursor tour','tour']],
      help:[['Presentation controls…','help'],['About the wallpaper…','hill-note'],['Contact Kent…','contact']],
      start:[['Agency presentation','restore'],['Choose a presentation…','tracks'],['All chapters…','index'],['Case files…','work'],['Research lab…','research'],['Bliss Hill','hill-note'],[],['Contact Kent…','contact'],['ASFC website','home-site']]
    };
    menu.innerHTML = (name === 'start' ? '<strong class="popup-heading">asfcOS</strong>' : '') + groups[name].map(item => !item.length ? '<hr>' :
      '<button type="button" data-command="' + item[1] + '">' + item[0] + (item[2] ? '<small>' + item[2] + '</small>' : '') + '</button>').join('');
    menuOwner = owner;
    menu.hidden = false;
    owner.setAttribute('aria-expanded','true');
    const box = owner.getBoundingClientRect();
    menu.style.left = Math.max(3, Math.min(innerWidth - menu.offsetWidth - 4, box.left)) + 'px';
    menu.style.top = (name === 'start' ? Math.max(2, box.top - menu.offsetHeight - 4) : Math.min(innerHeight - menu.offsetHeight - 3, box.bottom)) + 'px';
    menu.querySelector('button')?.focus({preventScroll:true});
  }

  function openDialog(title, html, kind) {
    stopTour();
    closeMenu();
    if (!dialog.open) lastFocus = document.activeElement;
    $('#dialog-title').textContent = title;
    menuContents.className = 'dialog-contents dialog-' + kind;
    menuContents.innerHTML = html;
    activeDialog = kind;
    if (!dialog.open) dialog.showModal();
    playSound('open');
  }

  function directory(kind) {
    const selected = (kind === 'index' ? lineup() : kind === 'work' ? [2,3,4] : [7,8]).map(i=>({entry:entries[i],i}));
    const title = kind === 'index' ? 'Browse chapters' : kind === 'work' ? 'Case files' : 'Research lab';
    openDialog(title + ' — Explorer', '<h2>' + title + '</h2><div class="directory-list">' +
      selected.map(({entry:[key,,name,icon],i},rank) => '<button class="dir-file" type="button" data-slide="' + key + '" ' + (i===current?'aria-current="page"':'') + '><img src="' + artDir + icon + '.png" alt=""><span class="file-number">' + String(kind==='index'?rank+1:i+1).padStart(2,'0') + '</span><span>' + name + '</span></button>').join('') + '</div>' +
      (kind==='index'?'<div class="directory-footer"><span>' + tracks[track].label + ' · '+lineup().length+' slides</span><button class="chrome" data-command="tracks">Choose a presentation…</button></div>':''), 'directory');
  }

  function chooseTrack() {
    const descriptions = {
      all:'All three case files, both research tools, and the full agency pitch.',
      teams:'The Spurs, Post Game Analytics, and sponsor inventory.',
      shows:'The Late Run, PodMonitor, and a plan for partner revenue.',
      brands:'Build-A-Bear, packaging, distribution, and sponsor inventory.'
    };
    openDialog('Presentation library', '<h2>Who’s in the room?</h2><p>Choose the chapters for this conversation.</p><div class="track-list">' +
      Object.entries(tracks).map(([id,t])=>'<button class="track-choice" data-track="'+id+'"><img alt="" src="'+artDir+t.icon+'.png"><span><strong>'+t.label+'</strong><small>'+descriptions[id]+'</small></span><span class="track-count">'+t.chapters.length+' slides</span></button>').join('')+'</div>', 'tracks');
  }

  function shareUrl(fromSlide) {
    const url = new URL('https://www.antisocialfriendsclub.com/deck/');
    if (track !== 'all') url.searchParams.set('audience',track);
    if (fromSlide && current > 0) url.hash = entries[current][1];
    return url.href;
  }

  function sharePresentation(fromSlide = false) {
    const toggle = current > 0 ? '<div class="share-choices" aria-label="Starting slide"><button class="chrome" data-command="share-start" aria-pressed="'+!fromSlide+'">First slide</button><button class="chrome" data-command="share-slide" aria-pressed="'+fromSlide+'">This slide</button></div>' : '';
    openDialog('Share — Agency Deck.exe', '<div class="file-label"><img src="'+artDir+'disc.png" alt="">'+tracks[track].label+'</div><h2>Send the deck.</h2>' +
      toggle+'<label class="share-address">Presentation link<input readonly id="share-address" value="'+shareUrl(fromSlide)+'" spellcheck="false"></label><div class="contact-actions"><button class="open-action" data-command="copy-link">Copy link</button><span role="status" class="copy-result"></span></div>', 'share');
  }

  async function copyValue(value, selectForCopy, label) {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        copied = true;
      }
    } catch { /* Use a selectable address if browser clipboard access is unavailable. */ }
    if (!copied) {
      const node = selectForCopy();
      if (node instanceof HTMLInputElement) {node.focus();node.select();}
      else if (node) {
        const range = document.createRange();range.selectNodeContents(node);
        const selection = getSelection();selection.removeAllRanges();selection.addRange(range);
      }
      try {copied = document.execCommand('copy');} catch { /* The selected text remains available for manual copy. */ }
    }
    const status = menuContents.querySelector('.copy-result');
    if (status) status.textContent = copied ? label+' copied.' : 'Selected for copying.';
  }

  function contact() {
    openDialog('Inbox — Contact Kent', '<div class="file-label"><img src="' + artDir + 'mail.png" alt="">Antisocial Friends Club</div><h2>Talk to Kent.</h2>' +
      '<p>Tell us what you’re building, who you want to reach, and where your content lives. We’ll figure out where to start.</p>' +
      '<a class="mail-id" href="mailto:' + mail + '">' + mail + '</a><div class="contact-actions"><a class="open-action" href="mailto:' + mail + '?subject=Let%27s%20talk%20about%20ASFC">Write an email</a>' +
      '<button class="text-action" data-command="copy-mail">Copy address</button><span class="copy-result" role="status"></span></div>', 'contact');
  }

  function minimize() {
    stopTour(); closeMenu();
    pitch.hidden = true;
    $('.restore-invitation').hidden = false;
    $('#task-app').setAttribute('aria-pressed','false');
    $('.restore-invitation button').focus({preventScroll:true});
    slide.querySelectorAll('video').forEach(video => video.pause());
  }

  function restore(focus = true) {
    const wasHidden = pitch.hidden;
    pitch.hidden = false;
    $('.restore-invitation').hidden = true;
    $('#task-app').setAttribute('aria-pressed','true');
    if (focus && wasHidden) slide.focus({preventScroll:true});
  }

  function toggleMaximize() {
    restore(false);
    const wide = document.body.classList.toggle('wide-mode');
    const button = $('[data-command="maximize"]');
    button.setAttribute('aria-pressed',String(wide));
    button.setAttribute('aria-label',wide?'Restore presentation size':'Maximize presentation');
    button.title = wide?'Restore window size':'Maximize';
  }

  function stopTour() {
    clearTimeout(tourTimer); clearTimeout(ghostTimer);
    touring = false;
    ghost.hidden = true;
    $('.tour-running').hidden = true;
  }

  function tourFrame() {
    if (!touring || document.hidden) return;
    const control = slide.querySelector('[role="tab"]:nth-child(2)') || slide.querySelector('.open-action');
    if (control && motion) {
      ghostTimer = setTimeout(() => {
        if (!touring) return;
        const b = control.getBoundingClientRect(), v = slide.getBoundingClientRect();
        if (b.top < v.top || b.bottom > v.bottom || b.left < v.left) return;
        ghost.hidden = false;
        ghost.style.left = Math.round(b.left + b.width/2) + 'px';
        ghost.style.top = Math.round(b.top + b.height/2) + 'px';
        if (control.matches('[role="tab"]')) control.click();
      }, 4200);
    }
    tourTimer = setTimeout(() => {
      if (current >= entries.length - 1) { stopTour(); return; }
      ghost.hidden = true;
      step(1);
      tourFrame();
    }, current === 0 ? 8500 : 17000);
  }

  function beginTour() {
    restore();
    touring = true; $('.tour-running').hidden = false;
    if (current === entries.length-1) go(0);
    tourFrame();
  }

  function finishEscape(toContact) {
    hillOpen = false;
    escaping = false;
    document.body.classList.remove('leaving');
    if (toContact) contact();
    else {
      restore(false);
      (slide.querySelector('[data-command="escape"]') || slide).focus({preventScroll:true});
      $('#announcer').textContent = 'Back at the agency deck.';
    }
  }

  function enterHill() {
    if (escaping || hillOpen) return;
    stopTour(); closeMenu();
    if (dialog.open) dialog.close();
    if (current !== entries.length - 1) go('hill',{animate:false});
    restore(false);
    const gate = slide.querySelector('.hill-photo');
    const gateBox = gate?.getBoundingClientRect();
    const portal = document.createElement('div');
    portal.className = 'hill-portal';
    portal.setAttribute('aria-hidden','true');
    if (gateBox && motion && gateBox.top >= 0 && gateBox.bottom <= innerHeight) {
      portal.style.setProperty('--gate-left', gateBox.left + 'px');
      portal.style.setProperty('--gate-top', gateBox.top + 'px');
      portal.style.setProperty('--gate-right', Math.max(0, innerWidth-gateBox.right) + 'px');
      portal.style.setProperty('--gate-bottom', Math.max(0, innerHeight-gateBox.bottom) + 'px');
    }
    if (motion) document.body.append(portal);
    escaping = true;
    playSound('escape');
    document.body.classList.add('leaving');
    window.setTimeout(() => {
      escaping = false;
      document.body.classList.remove('leaving');
      portal.remove();
      if (window.ASFCHill) {
        hillOpen = true;
        try { window.ASFCHill.open({onExit:()=>finishEscape(false),onContact:()=>finishEscape(true)}); }
        catch { finishEscape(false); openDialog('Bliss Hill', '<h2>The trail couldn’t open.</h2><p>Try entering the wallpaper again, or use the inbox to get in touch.</p><button class="chrome" data-command="dismiss">Return to deck</button>', 'help'); }
      } else {
        finishEscape(false);
        openDialog('Bliss Hill','<h2>The trail couldn’t load.</h2><p>Reload the page to try again. You can also get in touch through the inbox.</p><button class="chrome" data-command="dismiss">Return to deck</button>', 'help');
      }
    }, motion ? 1100 : 0);
  }

  function command(action) {
    if (escaping || hillOpen) return;
    closeMenu();
    if (action === 'tour') { if (touring) stopTour(); else beginTour(); return; }
    stopTour();
    switch(action) {
      case 'prev': step(-1,{focus:true}); break;
      case 'next': step(1,{focus:true}); break;
      case 'welcome': go('welcome',{focus:true}); break;
      case 'open': directory('index'); break;
      case 'restore': restore(); break;
      case 'task': pitch.hidden ? restore() : minimize(); break;
      case 'minimize': minimize(); break;
      case 'maximize': toggleMaximize(); break;
      case 'fullscreen':
        if (document.fullscreenElement) document.exitFullscreen?.().catch(()=>{});
        else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(toggleMaximize);
        else toggleMaximize();
        break;
      case 'close': if (current === entries.length-1) enterHill(); else minimize(); break;
      case 'dismiss': dialog.close(); break;
      case 'contact': contact(); break;
      case 'share': case 'share-start': sharePresentation(false); break;
      case 'share-slide': sharePresentation(true); break;
      case 'copy-link': {
        const field = menuContents.querySelector('#share-address');
        if (field) copyValue(field.value,()=>field,'Link');
        break;
      }
      case 'copy-mail': copyValue(mail,()=>menuContents.querySelector('.mail-id'),'Address'); break;
      case 'help':
        openDialog('Help — Presentation controls','<h2>Presentation controls</h2><dl><dt>← / →</dt><dd>Previous or next slide</dd><dt>Home / End</dt><dd>First or last slide</dd><dt>I</dt><dd>Open the chapter index</dd><dt>Esc</dt><dd>Close a menu or dialog</dd></dl><p>Use the desktop folders to jump to case studies or research. On the final slide, try closing the presentation window.</p><button class="chrome" data-command="dismiss">Got it</button>', 'help');
        break;
      case 'wallpaper':
        openDialog('bliss.bmp — Picture Viewer','<img src="'+artDir+'bliss.webp" alt="A trail rises to a radio hut and lone tree on the green hill."><footer>Bliss Hill · ASFC desktop wallpaper</footer>', 'art');
        break;
      case 'hill-note': go('hill',{focus:true}); break;
      case 'peel': case 'escape': enterHill(); break;
      case 'tracks': chooseTrack(); break;
      case 'index': case 'work': case 'research': directory(action); break;
      case 'motion': setMotion(!motion); break;
      case 'sound': changeSound(); break;
      case 'home-site': location.assign('/'); break;
    }
  }

  document.addEventListener('click', e => {
    const button = e.target.closest('[data-menu],[data-command],[data-slide],[data-track]');
    if (!button) {
      if (!e.target.closest('#system-menu')) closeMenu();
      if (touring && e.isTrusted) stopTour();
      return;
    }
    if (button.dataset.menu) { if (touring) stopTour(); showMenu(button.dataset.menu,button); }
    else if (button.dataset.track) { stopTour();setTrack(button.dataset.track);go('welcome',{focus:true}); }
    else if (button.dataset.slide) { stopTour(); go(button.dataset.slide,{focus:true}); }
    else command(button.dataset.command);
  });

  dialog.addEventListener('close', () => {
    activeDialog = null;
    if (lastFocus?.isConnected && !pitch.hidden && !escaping && !hillOpen && !dialog.open) lastFocus.focus({preventScroll:true});
  });
  dialog.addEventListener('click',e=>{
    if(e.target !== dialog) return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) dialog.close();
  });

  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || escaping || hillOpen) return;
    if (e.target.closest('input,textarea,select,[contenteditable="true"]')) return;
    if (!menu.hidden) {
      const items = [...menu.querySelectorAll('button')], n = items.indexOf(document.activeElement);
      if(e.key==='Escape') { e.preventDefault();closeMenu(true); }
      else if(e.key==='ArrowDown'||e.key==='ArrowUp') {e.preventDefault();items[(n+(e.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus();}
      else if(e.key==='Tab') closeMenu();
      return;
    }
    if (activeDialog || document.querySelector('dialog[open]')) return;
    if (e.target.closest('[role="tablist"],video')) return;
    if (touring) stopTour();
    if (/^[a-z]$/i.test(e.key)) {
      const t = Date.now();
      typed = (t-typedAt > 1400 ? '' : typed).concat(e.key.toLowerCase()).slice(-5);
      typedAt = t;
      if (typed === 'bliss') { typed=''; e.preventDefault(); enterHill(); return; }
    }
    if (e.key.toLowerCase() === 'i' && !typed.endsWith('bli')) { e.preventDefault();command('index');return; }
    if (pitch.hidden) return;
    switch(e.key) {
      case 'ArrowRight':case 'PageDown': e.preventDefault();command('next');break;
      case 'ArrowLeft':case 'PageUp': e.preventDefault();command('prev');break;
      case 'Home':e.preventDefault();command('welcome');break;
      case 'End':e.preventDefault();command('hill-note');break;
      case ' ':if(!e.target.closest('button,a,summary')){e.preventDefault();command('next');}break;
    }
  });

  slide.addEventListener('pointerdown', e => {
    const photo = e.target.closest('.peel-photo');
    if (!photo || e.button !== 0) return;
    photoGesture = {id:e.pointerId, x:e.clientX, y:e.clientY, photo};
    photo.setPointerCapture(e.pointerId);
  });
  slide.addEventListener('pointermove', e => {
    if (!photoGesture || e.pointerId !== photoGesture.id) return;
    const dx = e.clientX - photoGesture.x, dy = e.clientY - photoGesture.y;
    if (Math.hypot(dx,dy) < 7) return;
    const el = photoGesture.photo;
    el.classList.add('dragging');
    el.style.setProperty('--drag-x', Math.max(-115, Math.min(115, dx)) + 'px');
    el.style.setProperty('--drag-y', Math.max(-100, Math.min(100, dy)) + 'px');
    el.style.setProperty('--tilt', Math.max(-15, Math.min(15, dx / 7)) + 'deg');
  });
  function releasePhoto(e) {
    if (!photoGesture || e.pointerId !== photoGesture.id) return;
    const {photo,x,y} = photoGesture;
    photoGesture = null;
    if(e.type === 'pointerup' && Math.hypot(e.clientX-x, e.clientY-y) > 60) enterHill();
    photo.classList.remove('dragging');
    photo.style.removeProperty('--drag-x');
    photo.style.removeProperty('--drag-y');
    photo.style.removeProperty('--tilt');
  }
  slide.addEventListener('pointerup',releasePhoto);
  slide.addEventListener('pointercancel',releasePhoto);
  // Shortcuts live beside the pitch; jumping to the skip target must retain the current chapter.
  $('.skip-link').addEventListener('click', e => {e.preventDefault();restore(false);slide.focus({preventScroll:true});});
  let touchStart;
  slide.addEventListener('touchstart',e=>{
    if(e.touches.length!==1||e.target.closest('button,a,video,input,dialog,[role="tablist"]')){touchStart=null;return;}
    touchStart=[e.touches[0].clientX,e.touches[0].clientY];
  },{passive:true});
  slide.addEventListener('touchend',e=>{
    if(!touchStart||!e.changedTouches.length)return;
    const dx=e.changedTouches[0].clientX-touchStart[0],dy=e.changedTouches[0].clientY-touchStart[1];
    touchStart=null;
    if(Math.abs(dx)>85&&Math.abs(dx)>Math.abs(dy)*2)command(dx<0?'next':'prev');
  },{passive:true});
  slide.addEventListener('touchcancel',()=>{touchStart=null;},{passive:true});
  window.addEventListener('resize',()=>{if(!menu.hidden)closeMenu();});
  window.addEventListener('hashchange',()=>{stopTour();fromHash();});
  reducedMotion.addEventListener('change',e=>setMotion(!e.matches));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopTour();});
  function tickClock(){const t=new Date();$('#clock').dateTime=t.toISOString();$('#clock').textContent=t.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});}
  segments.innerHTML = lineup().map(()=>'<i></i>').join('');
  window.ASFCDeck = Object.freeze({go:key=>{stopTour();go(key,{focus:true});}});
  setMotion(motion); fromHash(); tickClock(); setInterval(tickClock,15000);
})();
