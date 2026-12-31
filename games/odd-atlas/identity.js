(() => {
  'use strict';
  const clean = value => typeof value === 'string' ? value.normalize('NFC').trim().replace(/\s+/g, ' ') : '';
  function validate(value) {
    const text = clean(value);
    if (!/[\p{L}\p{N}]/u.test(text)) return 'Include a letter or number in your display name.';
    if (text.length > 40) return 'Keep your display name to 40 characters.';
    if (/^(?:unnamed collector|collector(?:[ _#-]*[a-f\d]{6,32})?|[a-f\d]{32})$/i.test(text))
      return 'Choose a name your friends will recognize instead of a collector code.';
    if (/\S@\S|https?:\/\/|www\./i.test(text)) return 'Use a nickname instead of an email address or link.';
    if (/[\p{Cc}\p{Cs}\p{Bidi_Control}\u200b\ufeff<>]/u.test(text)) return 'Remove special formatting from your name.';
    return '';
  }
  const named = p => !validate(p?.name);
  // Label old accounts without displaying a login or mistaking the label for a chosen name.
  function label(p) {
    if (named(p)) return clean(p.name);
    const code = (p?.code || p?.id || '').slice(0,8);
    if (!/^[a-f0-9]{8}$/i.test(code)) return 'Unnamed collector';
    const colors = ['Amber','Silver','Indigo','Copper','Golden','Crimson','Coral','Ivory','Jade','Ruby','Violet','Blue','Scarlet','Teal','Ochre','Emerald'];
    const animals = ['Finch','Moth','Marten','Owl','Otter','Manta','Raven','Fox','Falcon','Lynx','Hare','Magpie','Heron','Puffin','Whale','Gecko'];
    const number = parseInt(code,16);
    return colors[(number>>>16)%16]+' '+animals[number%16];
  }
  const photo = s => typeof s === 'string' && /^data:image\/jpeg;base64,[a-z0-9+/=]{1,24000}$/i.test(s);
  function el(tag, text, cls) {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  }
  function button(text, action, cls) {
    const b = el('button', text, cls);
    b.type = 'button';
    b.onclick = action;
    return b;
  }

  // All portraits use the same small, metadata-free JPEG as the marketplace.
  function portrait(draw) {
    const canvas = el('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#243b34';
    ctx.fillRect(0, 0, 128, 128);
    draw(ctx);
    for (const quality of [.86, .7, .52]) {
      const jpeg = canvas.toDataURL('image/jpeg', quality);
      if (photo(jpeg)) return jpeg;
    }
    throw Error('This picture could not be resized. Try another photo.');
  }
  async function crop(file) {
    if (file.size > 20 * 1024 * 1024) throw Error('Choose a photo smaller than 20 MB.');
    if (!/^image\/(?:jpeg|png|webp|heic|heif|avif|gif)$/i.test(file.type))
      throw Error('Choose a photo such as a JPEG or PNG.');
    const img = el('img');
    const url = URL.createObjectURL(file);
    try {
      img.src = url;
      await img.decode();
      const w = img.naturalWidth, h = img.naturalHeight, side = Math.min(w, h);
      if (!side) throw Error();
      return portrait(c => c.drawImage(img, (w-side)/2, (h-side)/2, side, side, 0, 0, 128, 128));
    } catch {
      throw Error('Could not read this photo. Try a JPEG or PNG.');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  // Tiny illustrated plates, drawn locally so they work on the first visit.
  function plate(c, kind) {
    const ivory = '#fff4cc', gold = '#ffc876', ink = '#192635';
    const path = (data, fill, line, width=2) => {
      const p = new Path2D(data);
      if (fill) { c.fillStyle = fill; c.fill(p); }
      if (line) { c.lineWidth = width; c.strokeStyle = line; c.stroke(p); }
    };
    const dot = (x, y, r, fill) => {
      c.beginPath(); c.arc(x, y, r, 0, 2*Math.PI); c.fillStyle = fill; c.fill();
    };
    const star = (x, y, r) => {
      c.save(); c.translate(x, y); c.scale(r/10, r/10);
      path('M0 -12L2 -2L10 0L2 2L0 12L-2 2L-10 0L-2 -2Z', ivory); c.restore();
    };
    c.lineJoin = 'round';
    if (kind === 'Compass') {
      dot(64,64,51,gold); dot(64,64,48,'#194f4a');
      c.translate(64,64);
      for (let i=0; i<32; i++) {
        path(i%4 ? 'M0 -46V-42' : 'M0 -46V-38', null, gold);
        c.rotate(Math.PI/16);
      }
      for (let i=0; i<4; i++) {
        path('M-7 -7L-25 -25L7 -7Z','#87bd9a');
        c.rotate(Math.PI/2);
      }
      for (let i=0; i<4; i++) {
        path('M-10 -10L0 -47L0 0Z', ivory);
        path('M10 -10L0 -47L0 0Z',i===0?'#f37454':gold);
        c.rotate(Math.PI/2);
      }
      dot(0,0,9,ink); dot(0,0,5,gold);
    } else if (kind === 'Saturn') {
      dot(64,64,94,'#292e55');
      star(31,34,8); star(94,92,9); star(48,104,4); star(78,18,4);
      c.translate(64,64); c.rotate(-.39);
      c.strokeStyle = ivory; c.lineWidth = 6;
      c.beginPath(); c.ellipse(0,0,55,12,0,Math.PI,2*Math.PI); c.stroke();
      dot(0,0,34,'#e68d68');
      path('M-29 -17Q0 -7 29 -17M-33 -5Q0 4 33 -5M-22 24Q0 29 22 24',null,gold,6);
      path('M-55 0C-55 18 55 18 55 0',null,ink,12);
      path('M-55 0C-55 16 55 16 55 0',null,ivory,6);
    } else if (kind === 'Luna moth') {
      dot(64,64,94,'#67384a');
      star(64,18,6); star(23,79,5); star(105,79,5);
      for (const side of [1,-1]) {
        c.save(); c.translate(64,0); c.scale(side,1);
        path('M0 52Q6 31 18 33',null,gold,3);
        path('M0 50Q66 65 21 109Q30 92 6 87Z','#8cc5a2',ivory);
        path('M0 52Q24 32 50 41Q48 79 4 73Z','#d0ebad',ivory);
        path('M4 65Q30 58 50 41M5 73L21 86',null,'#72997b');
        dot(29,56,8,gold); dot(29,56,5,'#67384a'); dot(21,79,4,'#67384a');
        c.restore();
      }
      path('M64 44Q76 48 64 88Q52 48 64 44',gold,ivory);
    } else {
      dot(64,64,94,'#38617b');
      dot(87,60,28,'#f4ae61');
      path('M54 44L4 26V62Z','#ffe3a7');
      path('M-2 80H130V130H-2Z','#214657');
      path('M13 104L33 88L70 83L102 105Z',ink);
      path('M43 87L50 49H66L74 87Z',ivory);
      path('M46 70L48 60L68 56L70 66Z','#d45240');
      path('M45 51H71M49 39H67V51H49Z',gold,ink,4);
      path('M41 39L58 24L75 39Z',ink);
      path('M20 96H33M82 91H113M46 108H88',null,'#83c6c2',3);
      star(87,25,6);
    }
  }

  function edit(p, onSaved) {
    const dialog = el('dialog', null, 'wid-editor');
    const form = el('form'), head = el('header'), body = el('div', null, 'wid-body'), foot = el('footer');
    const title = el('h2', 'Edit profile'), close = button('×', () => dialog.close(), 'wid-close');
    close.setAttribute('aria-label','Cancel');
    dialog.setAttribute('aria-label',title.textContent);
    title.tabIndex = -1; title.autofocus = true;
    head.append(title, close);
    const preview = el('div', null, 'wid-preview'), badge = el('span', null, 'wid-badge');
    const detail = el('div'), showName = el('strong');
    showName.dir = 'auto';
    detail.append(el('small','Friend request preview'), showName, el('code','#'+(p.code || p.id.slice(0,8)).toUpperCase()));
    const caption = el('span',null,'wid-caption');
    detail.append(caption);
    preview.append(badge,detail);
    const themes = ['Pine','Ocean','Claret','Ochre'];
    const customize = themes.includes(p.theme);
    let theme = customize ? p.theme : 'Pine';
    const about = el('input'), aboutLabel = el('label','What I collect (optional)');
    about.type = 'text'; about.maxLength = 96; about.autocomplete = 'off';
    about.placeholder = 'e.g. Wooden cards and anything from space';
    about.value = p.about || '';
    aboutLabel.htmlFor = about.id = 'wid-about';
    const palette = el('div',null,'wid-palette');
    palette.setAttribute('role','group'); palette.setAttribute('aria-label','Profile color');
    function tint(value) {
      theme = preview.dataset.theme = value;
      for (const b of palette.children) b.setAttribute('aria-pressed',String(b.dataset.theme===theme));
    }
    for (const color of themes) {
      const b = button(color,()=>tint(color));
      b.dataset.theme = color;
      palette.append(b);
    }
    tint(theme);
    about.oninput = () => {
      about.removeAttribute('aria-invalid');
      if (!save.disabled) status.textContent = '';
      caption.textContent = clean(about.value);
    };
    caption.textContent = clean(about.value);
    const field = el('label','Display name'), input = el('input');
    field.htmlFor = input.id = 'wid-name';
    input.type = 'text'; input.autocomplete = 'off'; input.spellcheck = false;
    input.placeholder = 'Name or nickname'; input.maxLength = 40;
    input.value = named(p) ? clean(p.name) : '';
    input.setAttribute('aria-describedby','wid-hint');
    const hint = el('p','Your name and picture are public, even to market guests. Use a nickname and keep contact details private.');
    hint.id = 'wid-hint';
    const icons = el('div', null, 'wid-icons'), legend = el('h3','Profile picture');
    icons.setAttribute('role','group'); icons.setAttribute('aria-label','Profile picture');
    const file = el('input');
    file.type = 'file'; file.accept = 'image/*'; file.hidden = true;
    file.setAttribute('aria-label','Profile photo');
    const upload = button('Upload photo', () => file.click(), 'wid-upload');
    const remove = button('Use initial', () => choose(''), 'wid-remove');
    remove.title = 'Remove your picture and show your initial';
    const actions = el('div',null,'wid-actions');
    actions.append(upload,remove,file);
    const status = el('p', null, 'wid-message');
    status.setAttribute('role','alert');
    const save = el('button','Save profile','wid-save'); save.type = 'submit';
    foot.append(status,save);
    body.append(preview,field,input,hint);
    if (customize) {
      hint.textContent = 'Use a nickname friends know. Your name, photo and introduction are public. Leave out contact details.';
      body.append(aboutLabel,about,el('h3','Profile color'),palette);
    }
    body.append(legend,icons,actions);
    form.append(head,body,foot); dialog.append(form);
    const original = photo(p.avatar) ? p.avatar : '';
    let avatar = original, busy = false, generation = 0;
    const choices = new Map();
    function previewName() {
      showName.textContent = clean(input.value) || 'Your name';
      if (!avatar) badge.textContent = Array.from(clean(input.value))[0]?.toUpperCase() || '?';
    }
    function choose(value) {
      generation++;
      save.disabled = false;
      status.textContent = '';
      avatar = value;
      badge.replaceChildren();
      if (avatar) {
        const img = el('img'); img.src = avatar; img.alt = '';
        badge.append(img);
      }
      for (const [b, src] of choices) b.setAttribute('aria-pressed', String(src===avatar));
      remove.disabled = !avatar;
      previewName();
    }
    for (const kind of ['Compass', 'Saturn', 'Luna moth', 'Lighthouse']) {
      const src = portrait(c => plate(c,kind));
      const b = button('', () => choose(src)), img = el('img');
      img.src = src; img.alt = kind;
      b.title = kind;
      choices.set(b,src);
      b.append(img); icons.append(b);
    }
    file.onchange = async () => {
      const selected = file.files[0];
      if (!selected) return;
      file.value = '';
      const turn = ++generation;
      save.disabled = true;
      status.textContent = 'Preparing photo…';
      try {
        const src = await crop(selected);
        if (turn === generation) choose(src);
      } catch (e) {
        if (turn === generation) {
          status.textContent = e.message;
          save.disabled = false;
        }
      }
    };
    input.oninput = () => {
      input.removeAttribute('aria-invalid');
      if (!save.disabled) status.textContent = '';
      previewName();
    };
    function lock(working) {
      busy = working;
      close.disabled = body.inert = save.disabled = working;
      save.textContent = working ? 'Saving…' : 'Save profile';
    }
    form.onsubmit = async event => {
      event.preventDefault();
      if (busy || save.disabled) return;
      const name = clean(input.value), problem = validate(name);
      if (problem) {
        status.textContent = problem;
        input.setAttribute('aria-invalid','true');
        input.focus();
        return;
      }
      if (customize && /[\p{Cc}\p{Cs}\p{Bidi_Control}\u200b\ufeff<>]|\S@\S|https?:\/\/|www\./iu.test(clean(about.value))) {
        status.textContent = 'Leave links, special formatting and contact details out of your introduction.';
        about.setAttribute('aria-invalid','true'); about.focus(); return;
      }
      lock(true);
      status.textContent = '';
      let sentAvatar;
      try {
        if (customize) {
          const expected = {name:p.name,avatar:p.avatar||'',about:p.about||'',theme:p.theme};
          const saved = await window.WikiSocial.call('identity',{id:p.id,name,avatar,about:clean(about.value),theme,expected});
          if (saved.id!==p.id || saved.name!==name) throw Error('Could not verify this update. Reopen My profile.');
          sentAvatar = saved.avatar;
        } else {
          // The existing API replaces the entire public profile. Retain the
          // latest featured binders and any picture the player didn't edit.
          const data = await window.WikiMarket.book(false);
          if (!window.OddAccount.signedIn || !p.id || data.profile !== p.id || !data.profiles)
            throw Error('Your account changed. Reopen My profile before editing.');
          const current = data.profiles[p.id] || {};
          if (current.deckPins != null && !Array.isArray(current.deckPins))
            throw Error('Could not check your featured binders. Reopen My profile.');
          sentAvatar = avatar === original ? current.avatar ?? original : avatar;
          if (sentAvatar && !photo(sentAvatar)) throw Error('Choose a new profile picture or use your initial.');
          await window.OddAccount.trade('profile', {name, avatar:sentAvatar, deckPins:current.deckPins || []});
          // The first profile write creates the row that holds public exhibits.
          // A failed follow-up read must never retry a confirmed profile save.
          if (!data.profiles[p.id]) {
            try { await window.WikiMarket.book(false); } catch { /* The next market visit refreshes it. */ }
          }
        }
      } catch (e) {
        lock(false);
        status.textContent = e.message || 'Could not save your profile. Try again.';
        return;
      }
      dialog.close();
      window.dispatchEvent(new Event('wiki:identity'));
      onSaved?.({name,avatar:sentAvatar,...(customize?{about:clean(about.value),theme}:{})});
    };
    dialog.addEventListener('cancel', e => {if (busy) e.preventDefault();});
    dialog.addEventListener('close', () => dialog.remove(), {once:true});
    choose(original);
    document.body.append(dialog);
    dialog.showModal();
    return dialog;
  }
  window.WikiIdentity = {edit,named,label,validate,clean};
})();
