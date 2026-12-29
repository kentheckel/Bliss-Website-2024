// A single, movable print. The gallery owns pointer capture and decides whether
// a gesture turns the print or advances to another copy.
(() => {
  'use strict';
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  function layer(name) {
    const node = document.createElement('div');
    node.className = 'wi-' + name;
    return node;
  }

  // Draw the cut edges of a 100 x 140 print, including the four rounded corners.
  // These faces still show thickness when the paper itself is edge-on.
  function edges(body, clip) {
    // Folded and notched corners already have a polygon in applyWear().
    // Follow that outline so turning a print won't reveal a rectangular frame.
    const outline = clip ? Array.from(clip.matchAll(/([\d.]+)%\s+([\d.]+)%/g),
      ([,x,y]) => [Number(x), Number(y)]) : [[0,0],[100,0],[100,100],[0,100]];
    const points = outline.flatMap(([x,y]) => {
      if ((x !== 0 && x !== 100) || (y !== 0 && y !== 100)) return [[x, y * 1.4]];
      const start = y ? (x ? 0 : 90) : (x ? 270 : 180);
      return [0,30,60,90].map(a => {
        const r = (a + start) * Math.PI / 180;
        return [(x ? 95 : 5) + 5 * Math.cos(r), (y ? 135 : 5) + 5 * Math.sin(r)];
      });
    });
    points.forEach(([x,y], i) => {
      const [u,v] = points[(i+1) % points.length];
      const angle = Math.atan2(v - y, u - x);
      const width = Math.hypot(u - x, v - y);
      const wall = layer('edge');
      wall.style.cssText = 'left:' + (x+u)/2 + 'cqw;top:' + (y+v)/2 + 'cqw;width:calc(' + width + 'cqw + .6px);' +
        'transform:translate(-50%,-50%) rotateZ(' + angle + 'rad) rotateX(90deg)';
      body.append(wall);
    });
  }

  function create(face, {serial, grade, finish = face.dataset.finish} = {}) {
    const element = layer('model'), body = layer('body');
    const {press, treatment} = face.dataset;
    const ice = press === 'ice' || /^(ice|frozen)$/i.test(treatment);
    element.dataset.stock = ice ? 'ice' : press || 'paper';
    element.dataset.lustre = treatment === 'Gilded' || finish === 'Archive' ? 'gold'
      : finish === 'Holographic' || ['glass','nacre','lens','diamond','prismfoil'].includes(press) ? 'foil'
      : finish === 'Standard' ? 'matte' : 'silk';
    element.append(body);
    const reverse = layer('reverse'), mirror = layer('mirror');
    const back = window.OddStack?.back?.(finish) || layer('fallback');
    if (back.classList.contains('wi-fallback')) back.textContent = 'WikiTCG';
    reverse.setAttribute('aria-hidden','true');
    if (serial) {
      const stamp = layer('stamp');
      stamp.textContent = '№ ' + serial.slice(0,20).toUpperCase();
      back.append(stamp);
    }
    if (Number.isInteger(grade)) {
      const condition = layer('condition');
      condition.textContent = 'FLOAT ' + (grade / 1e6).toFixed(6);
      back.append(condition);
    }
    // The reverse of a torn print must have the same missing corners and seam.
    // Mirror the outline, then counter-mirror the engraving to keep it legible.
    for (const prop of ['clipPath','maskImage','maskSize','webkitMaskImage','webkitMaskSize']) {
      if (face.style[prop]) mirror.style[prop] = face.style[prop];
    }
    // These silhouettes are cut by the stock stylesheet instead of wear.
    const cut=press==='guitarcut'||press==='applecut';
    if(cut)mirror.dataset.cut=press;
    face.append(layer('light'));
    back.append(layer('light'));
    mirror.append(back);
    reverse.append(mirror);
    body.append(face, reverse);
    // Split prints keep their open seam. The ice shell encases even torn paper.
    if (ice || !face.style.maskImage) edges(body, ice ? '' : face.style.clipPath);
    if (ice) body.append(layer('frost'), layer('frost wi-far'));

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const rest = ice ? -12 : 0;
    let yaw = rest, pitch = 0, side = 0, grip = null, frame = 0;
    function pose(angle, tilt, x, y) {
      yaw = angle;
      pitch = tilt;
      const turn = Math.sin(angle * Math.PI / 180), lift = Math.sin(tilt * Math.PI / 180);
      // Retreat slightly when the near corners project outside the stage.
      const scale = 1 - Math.abs(turn) * (.067 + .31 * Math.abs(lift));
      body.style.transform = 'perspective(740cqw) scale3d(' + scale + ',' + scale + ',' + scale +
        ') rotateX(' + tilt + 'deg) rotateY(' + angle + 'deg)';
      const gx = clamp(x ?? 31 + 88 * turn, 0, 100);
      const gy = clamp(y ?? 25 - 94 * lift, 0, 100);
      body.style.setProperty('--ob-gx', gx.toFixed(1) + '%');
      body.style.setProperty('--ob-gy', gy.toFixed(1) + '%');
      const sideName = Math.cos(angle * Math.PI / 180) < 0 ? 'back' : 'front';
      if (element.dataset.side !== sideName) element.dataset.side = sideName;
    }
    function settle(to, duration = 300) {
      cancelAnimationFrame(frame);
      grip = null;
      side = to;
      const start = performance.now(), from = yaw, initial = pitch;
      function step(now) {
        const t = reduced.matches ? 1 : clamp((now - start) / duration, 0, 1);
        const progress = t * t * (3 - 2 * t);
        pose(from + (to + rest - from) * progress, initial * (1 - progress));
        frame = t < 1 && element.isConnected ? requestAnimationFrame(step) : 0;
      }
      step(start);
    }
    function drag(dx, dy) {
      if (!grip) {
        cancelAnimationFrame(frame);
        frame = 0;
        grip = {start:yaw, pitch, width:Math.max(1, element.clientWidth)};
      }
      const angle = grip.start + 180 * dx / grip.width;
      // Direct manipulation still works without inertia in reduced motion.
      pose(angle, clamp(grip.pitch - dy * 116 / grip.width, -55, 55));
    }
    function release() {
      if (grip) settle(180 * Math.round(yaw / 180));
    }
    element.addEventListener('pointermove', event => {
      if (grip || frame || event.buttons || event.pointerType !== 'mouse' || reduced.matches) return;
      const box = element.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const x = (event.clientX - box.left) / box.width, y = (event.clientY - box.top) / box.height;
      pose(side + rest + (x - .5) * 32, (.5 - y) * 24, 100 * x, 100 * y);
    });
    element.addEventListener('pointerleave', () => {
      if (!grip && !frame && (yaw !== side + rest || pitch)) settle(side, 210);
    });
    pose(rest, 0);
    return {
      element, drag, release,
      flip: () => settle(side + 180, 500),
      spin: () => settle(side + 360, 950),
      reset: () => settle(360 * Math.round(yaw / 360))
    };
  }
  window.WikiInspectCard = {create};
})();
