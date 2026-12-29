(function () {
  'use strict';

  const ratio = 642 / 1120;
  const unit = value => Math.max(0, Math.min(1, value));
  const lerp = (a, b, amount) => a + (b - a) * amount;

  function bindOpeningKeys(root, forward, backward) {
    const dialog = root.closest('dialog');
    if (!dialog) return () => {};
    function keydown(event) {
      if (!dialog.open || !root.isConnected || event.defaultPrevented || event.isComposing ||
          event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target;
      if (target.closest?.('dialog') !== dialog || target.isContentEditable ||
          target.closest('input, textarea, select, [role="textbox"], [role="slider"], [role="combobox"]')) return;
      const action = event.key === 'ArrowRight' ? forward : event.key === 'ArrowLeft' ? backward : null;
      if (!action) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) action();
    }
    dialog.addEventListener('keydown', keydown);
    return () => dialog.removeEventListener('keydown', keydown);
  }

  // Same tear geometry is used for the peel and the exposed packet underneath.
  function seam(seed, edge) {
    let random = 2166136261;
    for (const char of String(seed ?? '') + edge) {
      random = Math.imul(random ^ char.charCodeAt(0), 16777619) >>> 0;
    }
    const next = () => ((random = (Math.imul(1664525, random) + 1013904223) >>> 0) / 4294967296);
    const phase = next() * Math.PI * 2;
    return Array.from({ length: 49 }, (_, i) => {
      const x = i / 48;
      const depth = .09 + Math.sin(11 * x + phase) * .0029 + (next() - .5) * .0095;
      return [x, edge === 'bottom' ? 1 - depth : depth];
    });
  }

  function bindFanMotion(stage,{width,pose,commit,blocked=()=>false,busy=()=>{}}){
    const events=new AbortController();
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    let pointer=null, offset=0, animation=0, suppressClick=false;
    function paint(value){offset=value;pose(value);}
    function settle(step){
      if(animation || pointer || blocked())return;
      const from=offset,start=performance.now();
      busy(true);
      function frame(now){
        if(!stage.isConnected)return;
        const t=reduced.matches?1:Math.min(1,(now-start)/225);
        paint(from+(-step-from)*(1-(1-t)**3));
        if(t<1){animation=requestAnimationFrame(frame);return;}
        if(step)commit(step);
        paint(0);animation=0;busy(false);
      }
      animation=requestAnimationFrame(frame);
    }
    const on=(name,fn,capture=false)=>stage.addEventListener(name,fn,{signal:events.signal,capture});
    on('pointerdown',e=>{
      if(!e.isPrimary || e.button!==0)return;
      suppressClick=false;
      if(animation || blocked() || e.target.closest('.ot-hit,.fan-nav'))return;
      pointer={id:e.pointerId,x:e.clientX,y:e.clientY,drag:false};
    });
    on('pointermove',e=>{
      if(pointer?.id!==e.pointerId)return;
      const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
      if(!pointer.drag){
        if(Math.abs(dx)<4 || Math.abs(dx)<=Math.abs(dy))return;
        pointer.drag=true;suppressClick=true;busy(true);
        stage.setPointerCapture(e.pointerId);
      }
      paint(Math.max(-1,Math.min(1,dx/(width()*.85))));
    });
    function finish(e){
      if(e.type==="lostpointercapture" && stage.hasPointerCapture(e.pointerId))return;
      if(pointer?.id!==e.pointerId)return;
      const {drag,x,y}=pointer;
      pointer=null;
      if(!drag)return;
      const dx=e.clientX-x,dy=e.clientY-y;
      settle(e.type==='pointerup' && Math.abs(dx)>=40 && Math.abs(dx)>Math.abs(dy)?-Math.sign(dx):0);
    }
    for(const name of ['pointerup','pointercancel','lostpointercapture'])on(name,finish);
    on('click',e=>{
      if(e.detail && (suppressClick || animation) && !e.target.closest('.fan-nav')){
        e.preventDefault();e.stopImmediatePropagation();
      }
    },true);
    return {step:settle,dispose(){events.abort();cancelAnimationFrame(animation);}};
  }

  function mount(container, { onTear, onBrowse, wrappers=[], selectedId, sound, seed, art = 'assets/pack-wikitcg.svg', title = 'Midnight Edition' } = {}) {
    const root = document.createElement('div');
    root.className = 'ot-tear';
    root.innerHTML = `<div class="ot-stage">
      <img class="ot-print" alt="" draggable="false">
      <canvas class="ot-canvas" aria-hidden="true"></canvas>
      <div class="ot-hit" data-edge="top" aria-hidden="true"></div>
      <div class="ot-hit" data-edge="bottom" aria-hidden="true"></div>
    </div>
    <p class="ot-instruction">Drag across the top or bottom seam.<span class="os-key-hint"> Press → to tear.</span></p>
    <div class="ot-choices" role="group" aria-label="Open without swiping">
      <button type="button" data-open="top">Tear top</button>
      <button type="button" data-open="bottom">Tear bottom</button>
    </div><span class="ot-live" role="status" aria-live="polite"></span>`;
    container.append(root);
    const stage = root.querySelector('.ot-stage');
    const original = root.querySelector('img');
    original.src = './' + art;
    original.alt = 'Sealed ' + title + ' foil pack';
    const canvas = root.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const guide = root.querySelector('.ot-instruction');
    const live = root.querySelector('.ot-live');
    const hits = Array.from(root.querySelectorAll('[data-edge]'));
    const choices = Array.from(root.querySelectorAll('[data-open]'));
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const paths = { top: seam(seed, 'top'), bottom: seam(seed, 'bottom') };
    const disposers = [];
    let geometry, gesture, edge = null, direction = null, progress = 0;
    let finishing = false, retired = false, callbackSent = false, finishTime = 0;
    let renderId = 0, finishTimer = 0, assisted = null;
    let lastMark = 0;
    let browsing=false;
    let texture = original;

    function listen(target, name, action) {
      target.addEventListener(name, action);
      disposers.push(() => target.removeEventListener(name, action));
    }
    function cue(type) {
      try { sound?.(type); } catch { /* Opening is independent of audio access. */ }
    }
    function frame() {
      if (!retired && !renderId) renderId = requestAnimationFrame(drawFrame);
    }
    function measure() {
      if (retired) return;
      const w = stage.clientWidth, h = stage.clientHeight;
      if (w < 1 || h < 1) return;
      const packH = Math.min(h * .88, w * .76 / ratio), packW = packH * ratio;
      const px = (w - packW) / 2, py = (h - packH) / 2;
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      if (geometry?.w === w && geometry.h === h && geometry.dpr === dpr) return;
      geometry = { w, h, packW, packH, px, py, dpr };
      texture = original;
      canvas.width = Math.ceil(w * dpr);
      canvas.height = Math.ceil(h * dpr);
      stage.style.setProperty('--wrapper-width',packW+'px');
      stage.style.setProperty('--wrapper-height',packH+'px');
      original.style.width = packW + 'px';
      original.style.height = packH + 'px';
      for (const hit of hits) {
        const isTop = hit.dataset.edge === 'top';
        const center = py + packH * (isTop ? .075 : .925);
        hit.style.left = Math.max(0, px - 24) + 'px';
        hit.style.width = (Math.min(w, px + packW + 24) - Math.max(0, px - 24)) + 'px';
        hit.style.top = (center - 28) + 'px';
      }
      frame();
    }
    function lineY(x) {
      const list = paths[edge];
      const at = unit(x) * (list.length - 1), i = Math.floor(at);
      return lerp(list[i][1], list[Math.min(i + 1, list.length - 1)][1], at - i);
    }
    function openedLine() {
      const rightward = direction === 'right';
      const front = rightward ? progress : 1 - progress;
      const inner = paths[edge].filter(([x]) => rightward ? x < front : x > front).slice();
      if (!rightward) inner.reverse();
      inner.push([front, lineY(front)]);
      return inner;
    }

    // SVG wrappers otherwise replay their vector drawing commands for every
    // strip segment. Rasterize only the active wrapper, at the canvas density.
    function preparePrint() {
      if (texture !== original || !/\.svg(?:$|[?#])/i.test(original.src)) return;
      const { packW, packH, dpr } = geometry;
      const surface = document.createElement('canvas');
      surface.width = Math.ceil(packW * dpr);
      surface.height = Math.ceil(packH * dpr);
      const ink = surface.getContext('2d');
      if (!ink) return;
      ink.drawImage(original, 0, 0, surface.width, surface.height);
      texture = surface;
    }
    function showPrint() {
      const { packW: w, packH: h } = geometry;
      // Already rasterized at native density. Don't blur the lettering twice.
      ctx.imageSmoothingEnabled = texture === original;
      ctx.drawImage(texture, 0, 0, w, h);
      ctx.imageSmoothingEnabled = true;
    }
    function drawBody(points) {
      const { packW: w, packH: h } = geometry;
      const top = edge === 'top', end = direction === 'right' ? w : 0;
      const start = w - end, edgeY = top ? 0 : h, farY = h - edgeY;
      const [front] = points[points.length - 1];
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(start, farY);
      for (const [x, y] of points) ctx.lineTo(x * w, y * h);
      ctx.lineTo(front * w, edgeY);
      ctx.lineTo(end, edgeY);
      ctx.lineTo(end, farY);
      ctx.closePath();
      ctx.clip();
      showPrint();
      ctx.restore();
    }
    function drawInterior(points) {
      const { packW: w, packH: h } = geometry;
      const sign = edge === 'top' ? -1 : 1;
      const tip = points[points.length - 1][0];
      const lip = points.map(([x, y]) => {
        const gap = Math.min(1, Math.abs(x - tip) / .18);
        return [x * w, y * h + sign * gap * Math.min(h * .0105, h * progress * .09)];
      });
      ctx.beginPath();
      points.forEach(([x, y], i) => i ? ctx.lineTo(x * w, y * h) : ctx.moveTo(x * w, y * h));
      for (let i = lip.length - 1; i >= 0; i--) ctx.lineTo(...lip[i]);
      ctx.closePath();
      const silver = ctx.createLinearGradient(0, 0, w, 0);
      [[0, '#52615f'], [.07, '#d0d5ca'], [.16, '#7b9490'], [.27, '#475856'],
        [.36, '#e6e1c9'], [.50, '#8d9490'], [.62, '#d8ddcf'], [.76, '#64716f'],
        [.89, '#b8c2b9'], [1, '#465854']].forEach(([p,c]) => silver.addColorStop(p,c));
      ctx.fillStyle = silver;
      ctx.fill();
      ctx.beginPath();
      points.forEach(([x, y], i) => i ? ctx.lineTo(x*w, y*h) : ctx.moveTo(x*w, y*h));
      ctx.strokeStyle = '#e0e6d2bf';
      ctx.lineWidth = Math.max(.5, w * .0038);
      ctx.stroke();
    }

    // Vertical slivers share both endpoints; the intact end stays anchored to
    // the advancing notch while the loose crimp lifts, bends and reflects light.
    function drawStrip(points, away) {
      const { packW: w, packH: h } = geometry;
      const signX = direction === 'right' ? 1 : -1, signY = edge === 'top' ? -1 : 1;
      const tip = points[points.length - 1][0];
      const lift = Math.min(1, progress * 3);
      const scale = Math.pow(away, 1.18);
      function bend(x) {
        const t = unit(Math.abs(x - tip) / Math.max(progress, .001));
        const arc = Math.pow(t, 1.32);
        return {
          x: x * w + signX * w * (.083 * arc * lift + scale * .22),
          y: signY * h * (.069 * arc * lift + scale * (.15 + t * .07)),
          flatten: 1 - .30 * arc * lift,
          t
        };
      }
      ctx.save();
      ctx.globalAlpha = 1 - away * away;
      // Keep each bend under ten CSS pixels. Trace the intermediate
      // perforations so the loose foil still matches the newly exposed edge.
      const slices = Math.max(1, Math.ceil(Math.min(48, w / 10) * progress));
      const sourceW = texture.naturalWidth || texture.width, sourceH = texture.naturalHeight || texture.height;
      const last = paths[edge].length - 1;
      for (let i = 0; i < slices; i++) {
        const lo = (direction === 'right' ? 0 : tip) + progress * i / slices;
        const hi = (direction === 'right' ? 0 : tip) + progress * (i + 1) / slices;
        const a = bend(lo), b = bend(hi), u = (hi + lo) / 2;
        const boundary = lineY(u) * h;
        const origin = edge === 'top' ? 0 : h;
        const sy = Math.min(origin, boundary), sh = Math.abs(boundary - origin);
        const dw = (hi - lo) * w;
        if (dw < .001) continue;
        ctx.save();
        ctx.transform((b.x - a.x) / dw, (b.y - a.y) / dw, 0, a.flatten,
          a.x, a.y + boundary * (1 - a.flatten));
        ctx.beginPath();
        ctx.moveTo(0, origin);
        ctx.lineTo(dw + .28, origin);
        ctx.lineTo(dw + .28, lineY(hi) * h);
        for (let j = Math.ceil(hi * last) - 1; j > lo * last; j--) {
          const [x,y] = paths[edge][j];
          ctx.lineTo((x - lo) * w, y * h);
        }
        ctx.lineTo(0, lineY(lo) * h);
        ctx.closePath();
        ctx.clip();
        const padding = Math.ceil(.014 * h);
        const cropY = Math.max(0, sy - padding), cropH = Math.min(h - cropY, sh + 2 * padding);
        ctx.drawImage(texture, lo * sourceW, cropY / h * sourceH,
          Math.max(.01, (hi - lo) * sourceW), cropH / h * sourceH,
          0, cropY, dw + .28, cropH);
        const reflection = Math.max(0, Math.cos((a.t - .64) * 9)) * lift;
        ctx.fillStyle = 'rgba(233,243,222,' + (.12 * reflection) + ')';
        ctx.fillRect(0, cropY, dw + .28, cropH);
        ctx.restore();
      }
      ctx.restore();
    }
    // A narrow gleam follows the split. At release, tiny pieces of foil
    // tumble from the last few perforations as the strip springs free.
    function foilLight(away) {
      const { packW: w, packH: h } = geometry;
      const dx = direction === 'right' ? 1 : -1, dy = edge === 'top' ? -1 : 1;
      const tip = dx > 0 ? progress : 1 - progress;
      const x = tip * w, y = lineY(tip) * h;
      ctx.save();
      ctx.globalAlpha = Math.min(1, progress * 6) * (1 - away);
      const glint = ctx.createRadialGradient(x, y, 0, x, y, 15);
      glint.addColorStop(0, '#fffce2');
      glint.addColorStop(.25, '#ffe39d88');
      glint.addColorStop(1, '#ffdda100');
      ctx.fillStyle = glint;
      ctx.fillRect(x - 15, y - 15, 30, 30);
      if (finishing) {
        for (let i = 0; i < 9; i++) {
          const origin = tip - dx * i * .033;
          const spin = i * 2.4 + away * (4 + i * .4);
          const vx = dx * (19 + Math.cos(i * 2.4) * 25);
          const vy = dy * (24 + Math.sin(i * 2.4) * 19);
          ctx.save();
          ctx.translate(origin * w + vx * away, lineY(origin) * h + vy * away + 16 * away * away);
          ctx.rotate(spin);
          ctx.fillStyle = i % 2 ? '#ffdfa2' : '#d1ffef';
          ctx.fillRect(-2.5, -1, 5, 2 * Math.cos(spin));
          ctx.restore();
        }
      }
      ctx.restore();
    }
    function marks() {
      const { packW: w, packH: h } = geometry;
      ctx.strokeStyle = '#c1c4bb88';
      ctx.lineWidth = .9;
      for (const side of ['top','bottom']) {
        if (edge && side !== edge) continue;
        const y = (side === 'top' ? .09 : .91) * h;
        for (const sign of [-1, 1]) {
          const x = sign === -1 ? 0 : w;
          ctx.beginPath();
          ctx.moveTo(x + sign * 5, y);
          ctx.lineTo(x + sign * 12, y);
          ctx.moveTo(x + sign * 16, y);
          ctx.lineTo(x + sign * 19, y);
          ctx.stroke();
        }
      }
    }
    function drawFrame(now) {
      renderId = 0;
      if (retired || stage.classList.contains('ot-browsable')) return;
      if (assisted) {
        const t = unit((now - assisted.start) / assisted.duration);
        progress = lerp(assisted.from, 1, 1 - Math.pow(1 - t, 1.35));
        if (t === 1) { assisted = null; complete(); }
      }
      if (!geometry || !ctx || !original.complete || original.naturalWidth < 1) {
        if (assisted) frame();
        return;
      }
      const { w, h, px, py } = geometry;
      preparePrint();
      original.classList.add('ot-drawn');
      ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.translate(px, py);
      if (!progress) showPrint();
      else {
        const points = openedLine();
        drawBody(points);
        drawInterior(points);
        const away = finishing ? unit((now - finishTime) / (motion.matches ? 1 : 190)) : 0;
        if (away < 1) {
          drawStrip(points, away);
          if (!motion.matches) foilLight(away);
        }
      }
      if (!finishing && !assisted && !progress) marks();
      ctx.restore();
      if (assisted || (finishing && now - finishTime < 210 && !motion.matches)) frame();
    }

    function select(selectedEdge, selectedDirection) {
      stage.classList.remove('ot-browsable');
      for(const button of root.querySelectorAll('.ot-browse-nav button'))button.disabled=true;
      edge = selectedEdge;
      direction = selectedDirection;
      for (const hit of hits) hit.classList.toggle('ot-inactive', hit.dataset.edge !== edge);
      for (const button of choices) button.disabled = button.dataset.open !== edge;
    }
    function complete() {
      if (retired || finishing) return;
      finishing = true;
      progress = 1;
      finishTime = performance.now();
      for (const button of choices) button.disabled = true;
      cue('foilSnap');
      cue('rip');
      frame();
      finishTimer = setTimeout(() => {
        if (retired || callbackSent) return;
        callbackSent = true;
        onTear?.(edge, direction);
      }, motion.matches ? 12 : 225);
    }
    function down(e) {
      if (retired || browsing || assisted || finishing || gesture || !geometry ||
          e.isPrimary === false || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const hit = e.currentTarget, selectedEdge = hit.dataset.edge;
      if (edge && edge !== selectedEdge) return;
      gesture = { id: e.pointerId, edge: selectedEdge, x: e.clientX, y: e.clientY, from: progress };
      try { hit.setPointerCapture(e.pointerId); } catch { /* May have already ended. */ }
    }
    function move(e) {
      if (!gesture || gesture.id !== e.pointerId || finishing) return;
      const dx = e.clientX - gesture.x, dy = e.clientY - gesture.y;
      if (!edge) {
        if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy) * .68) return;
        select(gesture.edge, dx > 0 ? 'right' : 'left');
        cue('crinkle');
      }
      const travel = (direction === 'right' ? dx : -dx) / (geometry.packW * .88);
      const next = Math.max(progress, unit(gesture.from + travel));
      if (next <= progress) return;
      progress = next;
      const mark = Math.floor(progress * 3);
      if (mark > lastMark && mark < 3) { lastMark = mark; cue('crinkle'); }
      if (progress >= .995) complete();
      frame();
    }
    function lift(e) {
      if (gesture?.id !== e.pointerId) return;
      if (e.type === 'pointerup') move(e);
      gesture = null;
      if (!progress || finishing) return;
      const way = direction === 'right' ? 'right' : 'left';
      guide.textContent = 'Keep pulling ' + way + ' along the ' + edge + ' seam.';
      live.textContent = edge + ' seam ' + Math.round(progress * 100) + '% open.';
    }
    if (wrappers.length>1 && wrappers.some(w=>w.id===selectedId)) {
      let index=wrappers.findIndex(w=>w.id===selectedId);

      const wrapperAt=distance=>wrappers[((index+distance)%wrappers.length+wrappers.length)%wrappers.length];
      const layers=[-2,-1,0,1,2].map(distance=>{
        const image=document.createElement('img');
        image.className='ot-hand-pack';
        image.alt='';
        image.draggable=false;
        stage.insertBefore(image,canvas);
        return {distance,image};
      });
      function populate(){
        for(const {distance,image} of layers){
          const src='./'+wrapperAt(distance).art;
          if(image.getAttribute('src')!==src)image.src=src;
        }
      }
      function pose(value){
        for(const {distance,image} of layers){
          const position=distance+value, depth=Math.abs(position);
          const x=position*46;
          image.style.transform='translate(-50%, -50%) translate('+x+'%,'+(depth*11)+'px) rotate('+(position*11)+'deg) scale('+(1-Math.min(depth,2)*.09)+')';
          image.style.opacity=String(Math.min(1,Math.max(0,2-depth)));
          image.style.zIndex=String(10-Math.round(depth*4));
        }
      }
      const motionControl=bindFanMotion(stage,{
        width:()=>geometry.packW,blocked:()=>edge || gesture || assisted || finishing,
        busy:value=>{browsing=value;},pose,
        commit(step){
            index=(index+step+wrappers.length)%wrappers.length;
            const selected=wrapperAt(0);
            texture = original;
            original.src='./'+selected.art;
            original.alt='Sealed '+selected.title+' foil pack';
            // Keep the incoming image in place. Only the far, invisible slot needs new art.
            for(const layer of layers){
              layer.distance-=step;
              if(layer.distance < -2)layer.distance+=5;
              if(layer.distance > 2)layer.distance-=5;
            }
            populate();
            onBrowse(selected);
            live.textContent=selected.title;
            frame();
        }
      });
      const settle=motionControl.step;
      stage.classList.add('ot-browsable');
      populate();pose(0);
      disposers.push(motionControl.dispose);
      guide.prepend('Swipe the middle to change packs. ');
      const nav=document.createElement('div');
      nav.className='ot-choices ot-browse-nav';
      for (const [step,label] of [[-1,'Previous pack'],[1,'Next pack']]) {
        const button=document.createElement('button');
        button.type='button';button.textContent=label;
        listen(button,'click',()=>{settle(step);});
        nav.append(button);
      }
      guide.before(nav);
    }
    for (const hit of hits) {
      listen(hit, 'pointerdown', down);
      listen(hit, 'pointermove', move);
      for (const event of ['pointerup','pointercancel','lostpointercapture']) listen(hit, event, lift);
    }
    for (const button of choices) {
      listen(button, 'click', () => {
        if (retired || browsing || assisted || finishing || gesture || (edge && button.dataset.open !== edge)) return;
        if (!edge) select(button.dataset.open, 'right');
        cue('crinkle');
        if (motion.matches) { complete(); return; }
        assisted = { start: performance.now(), from: progress, duration: Math.max(90, 330 * (1 - progress)) };
        frame();
      });
    }
    disposers.push(bindOpeningKeys(root, () => {
      const choice = choices.find(button => button === document.activeElement && !button.disabled) ||
        choices.find(button => !button.disabled);
      choice?.click();
    }));
    listen(original, 'load', frame);
    listen(window, 'resize', measure);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(stage);
    measure();
    return () => {
      if (retired) return;
      retired = true;
      observer?.disconnect();
      for (const remove of disposers) remove();
      clearTimeout(finishTimer);
      cancelAnimationFrame(renderId);
      root.remove();
    };
  }
  window.OddTear = { mount, seam, bindOpeningKeys, bindFanMotion };
})();
