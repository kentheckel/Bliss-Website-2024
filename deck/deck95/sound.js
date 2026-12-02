/* Hill ambience begins inside the gesture that opens the meadow. */
(() => {
  'use strict';
  let active = null;
  const between = (min, max) => min + Math.random() * (max - min);

  function noiseBuffer(context) {
    const rate = 22050;
    const length = rate * 5;
    const overlap = Math.round(rate * 0.18);
    const samples = new Float32Array(length + overlap);
    let soft = 0;
    for (let i = 0; i < samples.length; i++) {
      const white = Math.random() * 2 - 1;
      soft = soft * 0.88 + white * 0.12;
      samples[i] = white * 0.64 + soft * 0.36;
    }
    const result = context.createBuffer(1, length, rate);
    const data = result.getChannelData(0);
    data.set(samples.subarray(0, length));
    for (let i = 0; i < overlap; i++) {
      const fade = i / overlap;
      data[i] = samples[length + i] * (1 - fade) + samples[i] * fade;
    }
    return result;
  }

  function filter(ctx, type, frequency, q) {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    return node;
  }

  function breeze(s) {
    const {ctx} = s;
    const air = ctx.createBufferSource();
    air.buffer = s.noise;
    air.loop = true;
    const color = filter(ctx, 'bandpass', 580, 0.65);
    const level = ctx.createGain();
    level.gain.value = 0.11;
    const sway = ctx.createOscillator();
    sway.frequency.value = 0.085;
    const depth = ctx.createGain();
    depth.gain.value = 0.038;
    sway.connect(depth).connect(level.gain);
    const gust = ctx.createOscillator();
    gust.frequency.value = 0.127;
    const contour = ctx.createGain();
    contour.gain.value = 180;
    gust.connect(contour).connect(color.frequency);
    air.connect(color).connect(level).connect(s.master);
    s.nodes.push(air, color, level, sway, depth, gust, contour);
    s.loops.push(air, sway, gust);
    for (const loop of s.loops) loop.start();
  }

  function voice(s, source, shaping, when, attack, length, peak, pan, offset) {
    const gain = s.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(peak, when + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + length);
    const nodes = shaping ? [source, shaping, gain] : [source, gain];
    if (s.ctx.createStereoPanner) {
      const stereo = s.ctx.createStereoPanner();
      stereo.pan.value = pan;
      nodes.push(stereo);
    }
    for (let i = 1; i < nodes.length; i++) nodes[i - 1].connect(nodes[i]);
    nodes[nodes.length - 1].connect(s.master);
    s.voices.set(source, nodes);
    source.onended = () => {
      for (const node of nodes) node.disconnect();
      s.voices.delete(source);
    };
    if (offset === undefined) source.start(when);
    else source.start(when, offset);
    source.stop(when + length + 0.01);
  }

  function tone(s, from, to, when, length, peak, pan, type = 'sine', attack = 0.014) {
    const osc = s.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, when);
    osc.frequency.exponentialRampToValueAtTime(to, when + length * 0.8);
    voice(s, osc, null, when, attack, length, peak, pan);
  }

  function birds(s) {
    if (active !== s) return;
    if (!document.hidden && s.ctx.state === 'running') {
      const now = s.ctx.currentTime;
      const pitch = between(1750, 2350);
      const pan = between(-0.75, 0.75);
      tone(s, pitch * 0.72, pitch * 1.12, now, 0.105, 0.030, pan);
      tone(s, pitch * 1.13, pitch * 0.78, now + 0.13, 0.16, 0.024, pan);
      if (Math.random() > 0.57) tone(s, pitch, pitch * 1.19, now + 0.48, 0.095, 0.019, pan);
    }
    s.birdTimer = setTimeout(() => birds(s), between(6000, 16000));
  }

  function step(s) {
    if (active !== s || !s.moving) return;
    if (!document.hidden && s.ctx.state === 'running') {
      const now = s.ctx.currentTime;
      s.foot *= -1;
      const rustle = s.ctx.createBufferSource();
      rustle.buffer = s.noise;
      rustle.playbackRate.value = between(0.8, 1.16);
      const grass = filter(s.ctx, 'bandpass', between(1000, 1700), 0.85);
      voice(s, rustle, grass, now, 0.023, between(0.13, 0.21), 0.15, s.foot * 0.19, between(0, 4));
      tone(s, between(82, 96), 48, now, 0.102, 0.052, s.foot * 0.1, 'sine', 0.019);
    }
    s.stepTimer = setTimeout(() => step(s), between(395, 490));
  }

  // Some browsers leave resume() pending instead of rejecting a blocked start.
  // Release the pending context so the visible sound control can retry.
  function resumeDuringGesture(ctx) {
    let timer;
    return Promise.race([
      ctx.resume(),
      new Promise(resolve => { timer = setTimeout(resolve, 2500); })
    ]).finally(() => clearTimeout(timer));
  }
  async function start() {
    if (active) return active.opening;
    const AudioDevice = window.AudioContext || window.webkitAudioContext;
    if (!AudioDevice) return false;
    let ctx;
    try { ctx = new AudioDevice({latencyHint: 'interactive'}); }
    catch { return false; }
    const s = {ctx, moving: false, foot: 1, loops: [], nodes: [], voices: new Map()};
    active = s;
    s.opening = (async () => {
      try {
        await resumeDuringGesture(ctx);
        if (active !== s || ctx.state !== 'running') {
          if (active === s) stop();
          return false;
        }
        s.master = ctx.createGain();
        s.master.gain.setValueAtTime(0.0001, ctx.currentTime);
        s.master.gain.linearRampToValueAtTime(0.42, ctx.currentTime + 0.6);
        s.master.connect(ctx.destination);
        s.noise = noiseBuffer(ctx);
        breeze(s);
        s.birdTimer = setTimeout(() => birds(s), between(2200, 5000));
        return true;
      } catch {
        if (active === s) stop();
        return false;
      }
    })();
    return s.opening;
  }

  function setMoving(value) {
    const s = active;
    if (!s || !s.noise || s.moving === Boolean(value)) return;
    s.moving = Boolean(value);
    clearTimeout(s.stepTimer);
    if (s.moving) s.stepTimer = setTimeout(() => step(s), 85);
  }

  function discovery() {
    const s = active;
    if (!s || !s.noise || document.hidden || s.ctx.state !== 'running') return;
    const now = s.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((pitch, i) => {
      const t = now + i * 0.115;
      tone(s, pitch, pitch, t, 0.53, 0.072, (i - 1) * 0.22, 'triangle');
      tone(s, pitch, pitch, t + 0.18, 0.45, 0.014, (1 - i) * 0.38);
    });
  }

  function tune() {
    const s = active;
    if (!s || !s.noise || document.hidden || s.ctx.state !== 'running') return;
    const now = s.ctx.currentTime;
    const staticSource = s.ctx.createBufferSource();
    staticSource.buffer = s.noise;
    const dial = filter(s.ctx, 'bandpass', 1040, 1.25);
    dial.frequency.linearRampToValueAtTime(1800, now + 0.08);
    voice(s, staticSource, dial, now, 0.008, 0.12, 0.09, -0.12, between(0, 4));
    tone(s, 780, 1130, now + 0.024, 0.077, 0.033, 0.10);
  }

  function fieldCue(kind) {
    const s = active;
    if (!s?.noise || document.hidden || s.ctx.state !== 'running') return;
    const now = s.ctx.currentTime;
    function friction(delay, band, endBand, duration, gain, pan) {
      const noise = s.ctx.createBufferSource();
      noise.buffer = s.noise;
      const color = filter(s.ctx, 'bandpass', band, 0.8);
      const t = now + delay;
      color.frequency.setValueAtTime(band, t);
      color.frequency.exponentialRampToValueAtTime(endBand, t + duration);
      voice(s, noise, color, t, Math.min(0.025, duration / 4), duration, gain, pan, between(0, 4));
    }
    switch (kind) {
      case 'restored':
        friction(0, 480, 1450, 0.16, 0.09, 0);
        [261.63,392,523.25,659.25].forEach((pitch,i)=>tone(s,pitch,pitch,now+0.16+i*0.095,0.42,i===3?0.055:0.04,(i-1)*0.1,'triangle'));
        break;
      case 'mail':
        tone(s,784,784,now,0.15,0.047,-0.06,'sine');
        tone(s,1046.5,1046.5,now+0.13,0.26,0.052,0.08,'sine');
        break;
      case 'boot':
        tone(s, 880, 880, now + 0.06, 0.105, 0.032, 0, 'square', 0.006);
        break;
      case 'paper':
        friction(0, 1250, 3200, 0.14, 0.19, -0.18);
        friction(0.1, 2450, 1000, 0.22, 0.14, 0.14);
        break;
      case 'pencil':
        friction(0, 2450, 3800, 0.078, 0.12, 0.06);
        friction(0.086, 3600, 2100, 0.095, 0.115, -0.05);
        break;
      case 'switch':
        friction(0, 1750, 530, 0.039, 0.17, 0);
        tone(s, 238, 126, now, 0.042, 0.036, 0, 'triangle', 0.003);
        break;
      default:
        tune();
    }
  }

  function stop() {
    const s = active;
    if (!s) return;
    active = null;
    clearTimeout(s.stepTimer);
    clearTimeout(s.birdTimer);
    const {ctx} = s;
    const release = () => {
      for (const nodes of s.voices.values()) {
        for (const node of nodes) node.disconnect();
      }
      s.voices.clear();
      for (const node of s.nodes) node.disconnect();
      s.master?.disconnect();
      if (ctx.state !== 'closed') ctx.close().catch(() => {});
    };
    if (!s.master || ctx.state !== 'running') { release(); return; }
    const now = ctx.currentTime;
    s.master.gain.cancelScheduledValues(now);
    s.master.gain.setTargetAtTime(0.0001, now, 0.011);
    for (const node of [...s.voices.keys(), ...s.loops]) {
      try { node.stop(now + 0.055); } catch { /* An already-ended voice is silent. */ }
    }
    setTimeout(release, 75);
  }

  window.addEventListener('pagehide', stop);
  window.ASFCSoundscape = Object.freeze({start, setMoving, discovery, tune, fieldCue, stop});
})();
