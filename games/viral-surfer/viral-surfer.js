// Viral Surfer — endless runner.
// Surf the feed. Jump over haters (👎), duck under copyright strikes,
// collect 👍 to combo your way up the leaderboard. Don't get cancelled.

const { mountLeaderboard } = window.ASFCLeaderboard;

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;

const scoreLcd = document.getElementById("scoreLcd");
const likesLcd = document.getElementById("likesLcd");
const bestLcd  = document.getElementById("bestLcd");
const statusEl = document.getElementById("vsStatus");
const startTip = document.getElementById("startTip");
const endOverlay = document.getElementById("endOverlay");
const endEmoji = document.getElementById("endEmoji");
const endMessage = document.getElementById("endMessage");
const endScore = document.getElementById("endScore");
const endLeaderboardEl = document.getElementById("endLeaderboard");
const vsLeaderboardEl = document.getElementById("vsLeaderboard");

const BEST_KEY = "asfc_viral_surfer_best";

const GROUND_Y = H - 48;
const GRAVITY = 0.7;
const JUMP_V = -13;
const TICK_MS = 1000 / 60;
const BASE_SPEED = 4.2;
const SPEED_RAMP = 0.0008; // per unit of distance

// Surfer (the player)
const surfer = {
  x: 80,
  y: GROUND_Y,
  w: 32,
  h: 40,
  vy: 0,
  onGround: true,
  ducking: false,
  alive: true
};

const state = {
  running: false,
  speed: BASE_SPEED,
  paused: false,
  distance: 0,
  score: 0,
  likes: 0,
  combo: 0,
  comboTimer: 0,
  best: readBest(),
  obstacles: [],
  pickups: [],
  bgOffset: 0,
  spawnCooldown: 90,
  wave: 0
};

// The same 60 Hz simulation drives every display. A run has at most one frame scheduled.
let frameId = null;
let previousTime = null;
let elapsed = 0;
let keyboardDuck = false;
let duckPointer = null;
let tapDuckTicks = 0;
const jumpButton = document.getElementById("jumpButton");
const duckButton = document.getElementById("duckButton");
const pauseButton = document.getElementById("pauseButton");
const surfButton = document.getElementById("surfButton");
const replayButton = document.getElementById("endPlayAgain");
const gameWindow = document.querySelector(".vs-window");

function readBest() {
  try {
    return Number.parseInt(localStorage.getItem(BEST_KEY), 10) || 0;
  } catch {
    return 0;
  }
}

function syncDuck() {
  surfer.ducking = state.running && !state.paused &&
    (keyboardDuck || duckPointer !== null || tapDuckTicks > 0);
  duckButton.classList.toggle("is-held", surfer.ducking);
}

function releaseInputs() {
  keyboardDuck = false;
  duckPointer = null;
  tapDuckTicks = 0;
  syncDuck();
}

function setPaused(paused) {
  if (!state.running || state.paused === paused) return;
  state.paused = paused;
  releaseInputs();
  pauseButton.textContent = paused ? "Resume" : "Pause";
  surfButton.textContent = "Resume surfing";
  startTip.classList.toggle("hidden", !paused);
  statusEl.textContent = paused ? "Paused" : "Surfing…";
  if (paused) {
    stopClock();
  } else {
    startClock();
    canvas.focus({ preventScroll: true });
  }
}

document.addEventListener("keydown", (e) => {
  if (e.target.closest("input, textarea, select, [contenteditable=true]") || !endOverlay.classList.contains("hidden") || e.altKey || e.ctrlKey || e.metaKey) return;
  // A focused control keeps its own Space/Enter activation.
  if (e.code === "Space" && e.target.closest("button, a")) return;
  if (!["Space", "ArrowUp", "ArrowDown", "KeyP"].includes(e.code)) return;
  e.preventDefault();
  if (e.repeat) return;
  if (e.code === "KeyP") setPaused(!state.paused);
  if (e.code === "Space" || e.code === "ArrowUp") jump();
  if (e.code === "ArrowDown" && state.running && !state.paused) {
    keyboardDuck = true;
    syncDuck();
  }
});
document.addEventListener("keyup", (e) => {
  if (e.code === "ArrowDown") {
    keyboardDuck = false;
    syncDuck();
  }
});
canvas.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  e.preventDefault();
  jump();
});
jumpButton.addEventListener("click", jump);
duckButton.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || !state.running || state.paused || duckPointer !== null) return;
  duckPointer = e.pointerId;
  duckButton.setPointerCapture(e.pointerId);
  syncDuck();
});
function releaseDuck(e) {
  if (e.pointerId !== duckPointer) return;
  duckPointer = null;
  syncDuck();
}
duckButton.addEventListener("pointerup", releaseDuck);
duckButton.addEventListener("pointercancel", releaseDuck);
duckButton.addEventListener("lostpointercapture", releaseDuck);
duckButton.addEventListener("click", (e) => {
  // Keyboard and assistive technology can activate the duck control without a pointer.
  if (e.detail === 0 && state.running && !state.paused) {
    tapDuckTicks = 42;
    syncDuck();
  }
});
pauseButton.addEventListener("click", () => setPaused(!state.paused));
surfButton.addEventListener("click", () => state.paused ? setPaused(false) : startGame());
window.addEventListener("blur", () => setPaused(true));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) setPaused(true);
});

function closeResults() {
  endOverlay.classList.add("hidden");
  gameWindow.inert = false;
  surfButton.focus({ preventScroll: true });
}
replayButton.addEventListener("click", startGame);
document.getElementById("endClose").addEventListener("click", closeResults);
endOverlay.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeResults();
});
document.getElementById("newGameMenu").addEventListener("click", startGame);
document.getElementById("helpMenu").addEventListener("click", (e) => {
  const panel = document.getElementById("helpPanel");
  const show = panel.classList.contains("hidden");
  panel.classList.toggle("hidden", !show);
  e.currentTarget.setAttribute("aria-expanded", String(show));
  if (show) setPaused(true);
});

function jump() {
  if (!state.running) { startGame(); return; }
  if (state.paused) { setPaused(false); return; }
  if (surfer.onGround) {
    surfer.vy = JUMP_V;
    surfer.onGround = false;
  }
}

function startGame() {
  stopClock();
  state.running = true;
  state.paused = false;
  gameWindow.inert = false;
  releaseInputs();
  pauseButton.disabled = false;
  pauseButton.textContent = "Pause";
  state.speed = BASE_SPEED;
  state.distance = 0;
  state.score = 0;
  state.likes = 0;
  state.combo = 0;
  state.comboTimer = 0;
  state.obstacles = [];
  state.pickups = [];
  state.spawnCooldown = 60;
  state.wave = 0;
  state.bgOffset = 0;
  surfer.x = 80;
  surfer.y = GROUND_Y;
  surfer.vy = 0;
  surfer.onGround = true;
  surfer.alive = true;
  surfer.ducking = false;
  startTip.classList.add("hidden");
  endOverlay.classList.add("hidden");
  statusEl.textContent = "Surfing…";
  canvas.focus({ preventScroll: true });
  updateHud();
  startClock();
}

function endGame(cause) {
  state.running = false;
  surfer.alive = false;
  if (state.score > state.best) {
    state.best = state.score;
    try { localStorage.setItem(BEST_KEY, String(state.best)); } catch { /* Session best remains usable. */ }
  }
  statusEl.textContent = `Cancelled — ${state.score} pts`;
  releaseInputs();
  pauseButton.disabled = true;
  surfButton.textContent = "Surf again";
  startTip.classList.remove("hidden");
  endEmoji.textContent = cause === "flyer" ? "⚠️" : "👎";
  endMessage.textContent = cause === "flyer"
    ? "Clipped by a flying strike. Hold Duck until it passes your board."
    : "Hit a downvote. Jump just before its post reaches your board.";
  endScore.textContent = state.score.toLocaleString();
  mountLeaderboard(endLeaderboardEl, {
    game: "viral_surfer",
    order: "desc",
    scoreLabel: "Score",
    formatScore: (s) => s.toLocaleString(),
    limit: 10,
    pendingScore: { score: state.score, meta: { likes: state.likes } },
    onSubmitted: refreshSideLeaderboard
  });
  endOverlay.classList.remove("hidden");
  gameWindow.inert = true;
  replayButton.focus({ preventScroll: true });
  updateHud();
}

function updateHud() {
  scoreLcd.textContent = state.score.toLocaleString();
  likesLcd.textContent = state.likes.toLocaleString();
  bestLcd.textContent  = state.best.toLocaleString();
}

// --- World ---
function spawnWave() {
  // Teach both silhouettes, then mix them. Each like marks the safe route.
  const isFlying = state.wave === 1 || (state.wave > 1 && Math.random() < 0.4);
  const x = W + 24;
  if (isFlying) {
    state.obstacles.push({ type: "flyer", x, y: GROUND_Y - 62, w: 42, h: 34, icon: "⚠️" });
  } else {
    state.obstacles.push({ type: "hater", x, y: GROUND_Y - 29, w: 30, h: 29, icon: "👎" });
  }
  state.pickups.push({
    kind: "good", x: x + 8, y: GROUND_Y - (isFlying ? 21 : 110),
    w: 18, h: 18, icon: "👍", points: isFlying ? 10 : 20
  });
  state.wave++;
}

function step() {
  state.distance += state.speed;
  state.score = Math.floor(state.distance / 5) + state.likes;
  if (tapDuckTicks > 0 && --tapDuckTicks === 0) syncDuck();
  state.speed = Math.min(11, BASE_SPEED + state.distance * SPEED_RAMP);
  state.bgOffset = (state.bgOffset + state.speed) % W;

  // Combo decay
  if (state.combo > 0) {
    state.comboTimer--;
    if (state.comboTimer <= 0) state.combo = 0;
  }

  // Spawn
  state.spawnCooldown--;
  if (state.spawnCooldown <= 0) {
    spawnWave();
    // Keep enough time for a full jump, landing, and the next input at top speed.
    state.spawnCooldown = Math.max(54, Math.round(83 - state.speed * 2)) + Math.floor(Math.random() * 15);
  }

  // Physics
  surfer.vy += GRAVITY;
  surfer.y += surfer.vy;
  if (surfer.y >= GROUND_Y) {
    surfer.y = GROUND_Y;
    surfer.vy = 0;
    surfer.onGround = true;
  }

  // Move + cull obstacles
  state.obstacles.forEach((o) => o.x -= state.speed);
  state.pickups.forEach((p) => p.x -= state.speed);
  state.obstacles = state.obstacles.filter((o) => o.x + o.w > -10);
  state.pickups = state.pickups.filter((p) => p.x + p.w > -10);

  // Collisions
  const surferBox = surferHitbox();
  for (const o of state.obstacles) {
    if (boxOverlap(surferBox, o)) {
      endGame(o.type);
      return;
    }
  }
  for (let i = state.pickups.length - 1; i >= 0; i--) {
    const p = state.pickups[i];
    if (boxOverlap(surferBox, p)) {
      state.combo += 1;
      state.comboTimer = 120;
      const gain = p.points * (1 + Math.floor(state.combo / 3));
      state.likes += gain;
      state.score += gain;
      state.pickups.splice(i, 1);
    }
  }

  updateHud();
}

function surferHitbox() {
  const h = surfer.ducking && surfer.onGround ? surfer.h * 0.55 : surfer.h;
  return {
    x: surfer.x + 4,
    y: surfer.y - h,
    w: surfer.w - 8,
    h: h
  };
}

function boxOverlap(a, b) {
  return a.x < b.x + b.w &&
         a.x + a.w > b.x &&
         a.y < b.y + b.h &&
         a.y + a.h > b.y;
}

// --- Render ---
function draw() {
  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, "#69c9f5");
  sky.addColorStop(0.68, "#b1e8fa");
  sky.addColorStop(1, "#ffd4af");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, GROUND_Y);

  // A low striped sun, breakwater, and far-off city frame the surf.
  ctx.fillStyle = "#ffb670";
  const sunBands = [[-22, 46], [-33, 68], [-39, 79], [-40, 80], [-37, 74], [-30, 60], [-20, 40]];
  sunBands.forEach(([offset, width], i) => {
    ctx.fillRect(W - 136 + offset, 88 + i * 9, width, i < 3 ? 10 : 7);
  });
  drawClouds();
  const skyline = [16, 23, 35, 21, 40, 27, 19, 31, 18, 25, 41];
  ctx.fillStyle = "#88b5bb";
  const drift = (state.distance * 0.055) % (30 * skyline.length);
  for (let i = 0; i < Math.ceil(W / 30) + skyline.length; i++) {
    const height = skyline[i % skyline.length];
    ctx.fillRect(30 * i - drift, GROUND_Y - 49 - height, 22, height);
  }
  ctx.fillStyle = "#75b8ca";
  ctx.fillRect(0, GROUND_Y - 49, W, 44);

  // Ocean / feed
  const grad = ctx.createLinearGradient(0, GROUND_Y - 6, 0, H);
  grad.addColorStop(0, "#0066cc");
  grad.addColorStop(1, "#003a78");
  ctx.fillStyle = grad;
  ctx.fillRect(0, GROUND_Y - 6, W, H - (GROUND_Y - 6));

  // Wave crest
  ctx.fillStyle = "#0080e0";
  ctx.fillRect(0, GROUND_Y - 6, W, 6);
  ctx.fillStyle = "rgba(255,255,255,0.4)";
  for (let i = 0; i < W; i += 24) {
    const xx = (i - state.bgOffset * 2) % W;
    ctx.fillRect((xx + W) % W, GROUND_Y - 6, 12, 2);
  }

  // Obstacles
  for (const o of state.obstacles) drawHazard(o);
  for (const p of state.pickups) drawEmojiBox(p);

  // Surfer
  drawSurfer();

  // Combo display
  if (state.combo > 1) {
    ctx.fillStyle = "#0e3448";
    ctx.font = "bold 18px 'MS Sans Serif', Tahoma";
    ctx.textAlign = "left";
    ctx.fillText(`x${state.combo} combo!`, 12, 28);
  }

  // Speed indicator
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.font = "11px 'Courier New', monospace";
  ctx.textAlign = "right";
  ctx.fillText(`speed ${state.speed.toFixed(1)}`, W - 8, 16);
}

function drawClouds() {
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 4; i++) {
    const baseX = (i * 220 - state.distance * 0.13) % (W + 220);
    const x = baseX < 0 ? baseX + W + 220 : baseX;
    const y = 30 + (i % 2) * 18;
    drawCloud(x, y);
  }
}

function drawCloud(x, y) {
  ctx.beginPath();
  ctx.arc(x, y, 12, 0, Math.PI * 2);
  ctx.arc(x + 14, y - 4, 14, 0, Math.PI * 2);
  ctx.arc(x + 30, y, 12, 0, Math.PI * 2);
  ctx.fill();
}

function drawHazard(item) {
  const airborne = item.type === "flyer";
  const cx = item.x + item.w / 2;
  // Square anchored posts and suspended striped bars stay distinct without color.
  ctx.fillStyle = "#16293f";
  ctx.fillRect(item.x, item.y, item.w, item.h);
  ctx.fillStyle = airborne ? "#ffd85a" : "#fa7864";
  ctx.fillRect(item.x + 2, item.y + 2, item.w - 4, item.h - 4);
  if (airborne) {
    ctx.fillStyle = "#293248";
    for (let dx = 4; dx < item.w - 5; dx += 10) ctx.fillRect(item.x + dx, item.y + item.h - 6, 6, 3);
  }
  ctx.font = "20px 'Segoe UI Emoji', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(item.icon, cx, item.y + item.h / 2 - (airborne ? 2 : 0));

  // Keep the action above the collectible arc so the two never hide each other.
  const label = airborne ? "↓ DUCK" : "↑ JUMP";
  const y = GROUND_Y - (airborne ? 97 : 148);
  ctx.fillStyle = "#16293f";
  ctx.fillRect(cx - 34, y, 68, 20);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 15px monospace";
  ctx.fillText(label, cx, y + 10);
}

function drawEmojiBox(item) {
  const cx = item.x + item.w / 2;
  const cy = item.y + item.h / 2;
  ctx.fillStyle = "#dcffd5";
  ctx.strokeStyle = "#23613c";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.font = "15px 'Segoe UI Emoji', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(item.icon, cx, cy);
}

function drawSurfer() {
  const cx = surfer.x + surfer.w / 2;
  const baseY = surfer.y;
  const ducking = surfer.ducking && surfer.onGround;
  // Surfboard
  ctx.fillStyle = "#ffce63";
  ctx.fillRect(surfer.x - 8, baseY - 6, surfer.w + 16, 8);
  ctx.fillStyle = "#a86b2a";
  ctx.fillRect(surfer.x - 8, baseY - 2, surfer.w + 16, 2);
  // Body
  if (ducking) {
    ctx.fillStyle = "#0080ff";
    ctx.fillRect(cx - 12, baseY - 22, 24, 16);
    // Head
    ctx.fillStyle = "#ffd6a0";
    ctx.beginPath();
    ctx.arc(cx + 8, baseY - 19, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Legs
    ctx.fillStyle = "#22356a";
    ctx.fillRect(cx - 8, baseY - 22, 6, 18);
    ctx.fillRect(cx + 2, baseY - 22, 6, 18);
    // Body
    ctx.fillStyle = "#0080ff";
    ctx.fillRect(cx - 10, baseY - 36, 20, 18);
    // Head
    ctx.fillStyle = "#ffd6a0";
    ctx.beginPath();
    ctx.arc(cx, baseY - 42, 7, 0, Math.PI * 2);
    ctx.fill();
    // Hair / cap
    ctx.fillStyle = "#222";
    ctx.fillRect(cx - 7, baseY - 47, 14, 4);
    // Arms — one out for balance, animate
    ctx.strokeStyle = "#ffd6a0";
    ctx.lineWidth = 3;
    ctx.beginPath();
    const armSwing = Math.sin(state.distance * 0.3) * 4;
    ctx.moveTo(cx - 10, baseY - 30);
    ctx.lineTo(cx - 18, baseY - 28 + armSwing);
    ctx.moveTo(cx + 10, baseY - 30);
    ctx.lineTo(cx + 18, baseY - 28 - armSwing);
    ctx.stroke();
  }
}

function stopClock() {
  if (frameId !== null) cancelAnimationFrame(frameId);
  frameId = null;
  previousTime = null;
  elapsed = 0;
}

function startClock() {
  if (frameId === null) frameId = requestAnimationFrame(loop);
}

function loop(now) {
  frameId = null;
  if (!state.running || state.paused) return;
  if (previousTime !== null) elapsed += Math.min(80, now - previousTime);
  previousTime = now;
  while (elapsed >= TICK_MS && state.running) {
    elapsed -= TICK_MS;
    step();
  }
  draw();
  if (state.running && !state.paused) startClock();
}

// --- Leaderboard side panel ---
function refreshSideLeaderboard() {
  mountLeaderboard(vsLeaderboardEl, {
    game: "viral_surfer",
    order: "desc",
    scoreLabel: "Score",
    formatScore: (s) => s.toLocaleString(),
    limit: 10
  });
}

// --- Init ---
updateHud();
refreshSideLeaderboard();
draw();
