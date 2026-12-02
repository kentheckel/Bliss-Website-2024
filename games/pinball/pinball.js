// Two collision substeps per 60 Hz tick keep shots consistent across refresh rates.

const { mountLeaderboard } = window.ASFCLeaderboard;

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const W = canvas.width;   // 360
const H = canvas.height;  // 540

const scoreLcd = document.getElementById("scoreLcd");
const ballsLcd = document.getElementById("ballsLcd");
const bestLcd  = document.getElementById("bestLcd");
const statusEl = document.getElementById("pbStatus");
const endOverlay = document.getElementById("endOverlay");
const endMessage = document.getElementById("endMessage");
const endScore = document.getElementById("endScore");
const endLeaderboardEl = document.getElementById("endLeaderboard");
const pbLeaderboardEl = document.getElementById("pbLeaderboard");

const BEST_KEY = "asfc_pinball_best";
const launchBtn = document.getElementById("launchBtn");
const pads = { left: document.getElementById("leftPad"), right: document.getElementById("rightPad") };
const TICK_MS = 1000 / 60;
const SAVE_TICKS = 5 * 60;

// --- World ---
const WALL = 14;
const GRAVITY = 0.18;
const FRICTION = 0.996;
const BALL_MAX_V = 14;
const BUMPER_KICK = 3.0;
const SLING_KICK = 4.0;

// Drain geometry — flipper pivots and the gap they leave open
const LEFT_PIVOT_X  = 116;
const RIGHT_PIVOT_X = W - LEFT_PIVOT_X;
const PIVOT_Y = H - 70;

const FLIPPER_LEN = 48;
const FLIPPER_REST_ANG = 0.45;
const FLIPPER_ACTIVE_ANG = -0.55;

// --- Game state ---
const game = {
  score: 0,
  balls: 3,
  best: readBest(),
  running: false,
  paused: false,
  saveAvailable: true,
  saveTicks: 0,
  jackpotTicks: 0
};

const ball = {
  x: W - 40,
  y: 60,
  vx: 0,
  vy: 0,
  r: 8,
  alive: false
};

// Bumpers (round, springy)
const bumpers = [
  { x: W * 0.30, y: 170, r: 22, points: 100, color: "#ff3b8a", glow: 0 },
  { x: W * 0.70, y: 170, r: 22, points: 100, color: "#22c1ff", glow: 0 },
  { x: W * 0.50, y: 240, r: 22, points: 150, color: "#ffd34d", glow: 0 }
];

// Drop targets — V I R A L
const targets = Array.from("VIRAL", (label, i) => ({
  x: 70 + 46 * i, y: 100, w: 36, h: 16, hit: false, label
}));

// Slingshots — angled bumper segments above the flippers
const slings = [
  { x1: WALL,        y1: 380, x2: WALL + 70,     y2: 430, points: 50, glow: 0 },
  { x1: W - WALL,    y1: 380, x2: W - WALL - 70, y2: 430, points: 50, glow: 0 }
];

// Side rails — slope from slingshot ends down to flipper pivots
const sideRails = [
  { x1: WALL + 70,     y1: 430, x2: LEFT_PIVOT_X,  y2: PIVOT_Y },
  { x1: W - WALL - 70, y1: 430, x2: RIGHT_PIVOT_X, y2: PIVOT_Y }
];

// Flippers
const flippers = {
  left:  { pivotX: LEFT_PIVOT_X,  pivotY: PIVOT_Y, angle: FLIPPER_REST_ANG,             side: -1 },
  right: { pivotX: RIGHT_PIVOT_X, pivotY: PIVOT_Y, angle: Math.PI - FLIPPER_REST_ANG,   side: 1  }
};

// --- Input ---
const keys = { left: false, right: false };
const pointerHolds = { left: new Set(), right: new Set() };
function flipHeld(side) { return keys[side] || pointerHolds[side].size > 0; }
function reflectPad(side) { pads[side].classList.toggle("held", flipHeld(side)); }
function clearControls() {
  for (const side of ["left", "right"]) {
    keys[side] = false;
    pointerHolds[side].clear();
    reflectPad(side);
  }
}
for (const [side, pad] of Object.entries(pads)) {
  pad.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    pad.setPointerCapture(e.pointerId);
    pointerHolds[side].add(e.pointerId);
    reflectPad(side);
  });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
    pad.addEventListener(event, (e) => {
      pointerHolds[side].delete(e.pointerId);
      reflectPad(side);
    });
  }
  // Provide normal keyboard activation for the two flipper buttons as well.
  for (const event of ["keydown", "keyup"]) {
    pad.addEventListener(event, (e) => {
      if (e.code !== "Space" && e.code !== "Enter") return;
      e.preventDefault();
      e.stopPropagation();
      keys[side] = event === "keydown";
      reflectPad(side);
    });
  }
  pad.addEventListener("blur", () => { keys[side] = false; reflectPad(side); });
}
document.addEventListener("keydown", (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey || !endOverlay.classList.contains("hidden") ||
      e.target.closest?.("input, textarea, select, [contenteditable=true]")) return;
  if (e.code === "ArrowLeft")  { keys.left = true; reflectPad("left"); e.preventDefault(); }
  if (e.code === "ArrowRight") { keys.right = true; reflectPad("right"); e.preventDefault(); }
  if (e.code === "Space" && !e.target.closest?.("button, a")) {
    e.preventDefault();
    if (!e.repeat) tryLaunch();
  }
  if (e.code === "KeyP" && !e.repeat) togglePause();
});
document.addEventListener("keyup", (e) => {
  if (e.code === "ArrowLeft")  { keys.left = false; reflectPad("left"); }
  if (e.code === "ArrowRight") { keys.right = false; reflectPad("right"); }
});
window.addEventListener("blur", leaveTable);
document.addEventListener("visibilitychange", () => { if (document.hidden) leaveTable(); });

launchBtn.addEventListener("click", () => ball.alive ? togglePause() : tryLaunch());
document.getElementById("newGameBtn").addEventListener("click", newGame);
document.getElementById("endPlayAgain").addEventListener("click", () => {
  endOverlay.classList.add("hidden");
  newGame();
});
document.getElementById("endClose").addEventListener("click", () => endOverlay.classList.add("hidden"));
document.getElementById("newGameMenu").addEventListener("click", newGame);
document.getElementById("helpMenu").addEventListener("click", () => {
  leaveTable();
  alert("Launch with Space or Launch. Use the arrows or hold the flipper buttons. Time your flip as the ball rolls toward the tip. Light all five VIRAL targets to bank 2,000 points. The first drain in the opening five seconds of each ball earns one free relaunch.");
});

// --- Lifecycle ---
function leaveTable() {
  clearControls();
  if (ball.alive && !game.paused) togglePause();
}

function togglePause() {
  if (!game.running || !ball.alive) return;
  game.paused = !game.paused;
  clearControls();
  statusEl.textContent = game.paused ? "Game paused" : "Ball in play";
  updateHud();
}

function readBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
}

function newGame() {
  game.score = 0;
  game.balls = 3;
  game.running = true;
  game.paused = false;
  game.saveAvailable = true;
  game.jackpotTicks = 0;
  clearControls();
  flippers.left.angle = FLIPPER_REST_ANG;
  flippers.right.angle = Math.PI - FLIPPER_REST_ANG;
  [...bumpers, ...slings].forEach((item) => { item.glow = 0; });
  targets.forEach((t) => (t.hit = false));
  resetBall();
  statusEl.textContent = "Ready to launch";
  endOverlay.classList.add("hidden");
  updateHud();
}

function resetBall() {
  ball.x = W - 40;
  ball.y = 60;
  ball.vx = 0;
  ball.vy = 0;
  ball.alive = false;
  game.saveTicks = 0;
}

function tryLaunch() {
  if (!game.running) newGame();
  if (game.balls <= 0 || ball.alive) return;
  resetBall();
  ball.alive = true;
  // Gentle leftward drop — drifts naturally into bumpers without overshooting.
  ball.vx = -1.1 - Math.random() * 0.8;
  ball.vy = 1.5 + Math.random();
  statusEl.textContent = "Ball in play";
  game.saveTicks = game.saveAvailable ? SAVE_TICKS : 0;
  updateHud();
}

function ballLost() {
  if (game.saveAvailable && game.saveTicks > 0) {
    game.saveAvailable = false;
    resetBall();
    statusEl.textContent = "Ball saved! Relaunch for free.";
    updateHud();
    return;
  }
  ball.alive = false;
  game.balls--;
  game.saveAvailable = true;
  if (game.balls <= 0) {
    gameOver();
  } else {
    resetBall();
    statusEl.textContent = `Drained. ${game.balls} ${game.balls === 1 ? "ball" : "balls"} left.`;
  }
  updateHud();
}

function gameOver() {
  game.running = false;
  if (game.score > game.best) {
    game.best = game.score;
    try { localStorage.setItem(BEST_KEY, String(game.best)); } catch { /* Best still applies this visit. */ }
  }
  statusEl.textContent = `Game over — ${game.score} pts`;
  endMessage.textContent = randomFrom([
    "The algorithm has spoken.",
    "Try harder. The feed never sleeps.",
    "Almost trending.",
    "Cancelled.",
    "Engagement bait detected."
  ]);
  endScore.textContent = String(game.score);
  mountLeaderboard(endLeaderboardEl, {
    game: "pinball",
    order: "desc",
    scoreLabel: "Score",
    formatScore: (s) => s.toLocaleString(),
    limit: 10,
    pendingScore: { score: game.score, meta: {} },
    onSubmitted: refreshSideLeaderboard
  });
  endOverlay.classList.remove("hidden");
  updateHud();
}

function updateHud() {
  scoreLcd.textContent = game.score.toLocaleString();
  ballsLcd.textContent = String(game.balls);
  bestLcd.textContent = game.best.toLocaleString();
  launchBtn.textContent = game.paused ? "Resume" : ball.alive ? "Pause" : "Launch";
}

function addScore(n) { game.score += n; updateHud(); }

// --- Physics ---
function step() {
  if (game.saveTicks > 0) game.saveTicks--;
  if (game.jackpotTicks > 0) game.jackpotTicks--;
  for (const item of [...bumpers, ...slings]) if (item.glow > 0) item.glow--;
  for (let s = 0; s < 2; s++) {
    for (const [side, f] of Object.entries(flippers)) {
      const target = flipHeld(side) ? FLIPPER_ACTIVE_ANG : FLIPPER_REST_ANG;
      const angle = side === "left" ? target : Math.PI - target;
      const delta = (angle - f.angle) * 0.26;
      f.angle += delta;
      f.angularSpeed = 2 * delta;
    }
    if (!ball.alive) continue;
    ball.vx = clamp(ball.vx * Math.sqrt(FRICTION), -BALL_MAX_V, BALL_MAX_V);
    ball.vy = clamp((ball.vy + GRAVITY / 2) * Math.sqrt(FRICTION), -BALL_MAX_V, BALL_MAX_V);
    ball.x += ball.vx / 2;
    ball.y += ball.vy / 2;
    handleCollisions();
  }

  if (ball.alive && ball.y > H + 30) ballLost();
}

function handleCollisions() {
  // Outer walls
  if (ball.x < WALL + ball.r)      { ball.x = WALL + ball.r;     ball.vx = Math.abs(ball.vx) * 0.85; }
  if (ball.x > W - WALL - ball.r)  { ball.x = W - WALL - ball.r; ball.vx = -Math.abs(ball.vx) * 0.85; }
  if (ball.y < WALL + ball.r)      { ball.y = WALL + ball.r;     ball.vy = Math.abs(ball.vy) * 0.85; }

  // Bumpers — circular, reflect + kick
  bumpers.forEach((b) => {
    const dx = ball.x - b.x;
    const dy = ball.y - b.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < b.r + ball.r) {
      const nx = dx / d, ny = dy / d;
      ball.x = b.x + nx * (b.r + ball.r);
      ball.y = b.y + ny * (b.r + ball.r);
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx = (ball.vx - 2 * dot * nx) * 0.85 + nx * BUMPER_KICK;
        ball.vy = (ball.vy - 2 * dot * ny) * 0.85 + ny * BUMPER_KICK;
        b.glow = 12;
        addScore(b.points);
      }
    }
  });

  // Slingshots — reflect + kick + score
  slings.forEach((s) => reflectOffSegment(s, SLING_KICK, s.points));
  // Side rails — reflect only
  sideRails.forEach((r) => reflectOffSegment(r, 0, 0));

  // Drop targets
  targets.forEach((t) => {
    if (t.hit) return;
    if (ball.x + ball.r > t.x && ball.x - ball.r < t.x + t.w &&
        ball.y + ball.r > t.y && ball.y - ball.r < t.y + t.h) {
      t.hit = true;
      addScore(200);
      ball.vy = Math.abs(ball.vy) + 1.5; // bounce away downward
    }
  });
  if (targets.every((t) => t.hit)) {
    addScore(2000);
    targets.forEach((t) => (t.hit = false));
    statusEl.textContent = "V-I-R-A-L! +2000";
    game.jackpotTicks = 120;
  }

  // Flippers
  handleFlipper(flippers.left);
  handleFlipper(flippers.right);
}

// Reflect ball off a line segment using the segment's geometric normal.
// `kick` is an outward impulse magnitude (0 for passive walls).
function reflectOffSegment(seg, kick, points) {
  const hit = pointToSegment(ball.x, ball.y, seg.x1, seg.y1, seg.x2, seg.y2);
  if (hit.dist >= ball.r + 3) return;
  const tx = seg.x2 - seg.x1;
  const ty = seg.y2 - seg.y1;
  const tl = Math.hypot(tx, ty) || 1;
  // Perpendicular to the segment
  let nx = -ty / tl;
  let ny = tx / tl;
  // Flip to the side the ball center is on
  if ((ball.x - hit.px) * nx + (ball.y - hit.py) * ny < 0) {
    nx = -nx; ny = -ny;
  }
  ball.x = hit.px + nx * (ball.r + 3);
  ball.y = hit.py + ny * (ball.r + 3);
  const dot = ball.vx * nx + ball.vy * ny;
  if (dot < 0) {
    ball.vx = (ball.vx - 2 * dot * nx) * 0.88 + nx * kick;
    ball.vy = (ball.vy - 2 * dot * ny) * 0.88 + ny * kick;
  }
  if (kick > 0 && dot < 0) {
    seg.glow = 10;
    if (points) addScore(points);
  }
}

function handleFlipper(f) {
  const tipX = f.pivotX + Math.cos(f.angle) * FLIPPER_LEN;
  const tipY = f.pivotY + Math.sin(f.angle) * FLIPPER_LEN;
  const hit = pointToSegment(ball.x, ball.y, f.pivotX, f.pivotY, tipX, tipY);
  if (hit.dist >= ball.r + 6) return;

  const nx = hit.dist ? (ball.x - hit.px) / hit.dist : 0;
  const ny = hit.dist ? (ball.y - hit.py) / hit.dist : -1;
  ball.x = hit.px + nx * (ball.r + 6);
  ball.y = hit.py + ny * (ball.r + 6);
  // A rising tip shoots harder than the hinge. A held flipper can cradle the ball.
  const surfaceVx = -f.angularSpeed * (hit.py - f.pivotY);
  const surfaceVy = f.angularSpeed * (hit.px - f.pivotX);
  const dot = (ball.vx - surfaceVx) * nx + (ball.vy - surfaceVy) * ny;
  if (dot < 0) {
    ball.vx -= 1.55 * dot * nx;
    ball.vy -= 1.55 * dot * ny;
  }
}

function pointToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + t * dx, cy = y1 + t * dy;
  return { px: cx, py: cy, dist: Math.hypot(px - cx, py - cy) };
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// --- Render ---
function draw() {
  // Playfield background
  ctx.fillStyle = "#001020";
  ctx.fillRect(0, 0, W, H);
  // A fixed star map keeps the ball and lit targets easy to track.
  ctx.fillStyle = "#466681";
  for (let i = 0; i < 75; i++) {
    ctx.fillRect(18 + (i * 271) % 324, 16 + (i * i * 17 + 57 * i) % 500, 1, 1);
  }

  // Outer walls
  ctx.fillStyle = "#2a3550";
  ctx.fillRect(0, 0, W, WALL);
  ctx.fillRect(0, 0, WALL, H);
  ctx.fillRect(W - WALL, 0, WALL, H);
  ctx.strokeStyle = "#345771";
  ctx.lineWidth = 1;
  ctx.strokeRect(WALL + 4.5, WALL + 4.5, W - 2 * WALL - 9, H - WALL);
  ctx.textAlign = "center";
  ctx.font = "bold 11px 'Courier New', monospace";
  ctx.fillStyle = "#8ba8bf";
  ctx.fillText("S P A C E   A N T I S O C I A L", W / 2, 42);
  const lit = targets.filter(t => t.hit).length;
  ctx.fillStyle = game.jackpotTicks ? "#aaffaa" : "#81cbe9";
  ctx.font = "bold 13px 'Courier New', monospace";
  ctx.fillText(game.jackpotTicks ? "VIRAL! +2,000" : `VIRAL TARGETS  ${lit}/5`, W / 2, 325);
  if (ball.alive && game.saveTicks > 0) {
    ctx.fillStyle = "#a5ebc0";
    ctx.font = "bold 11px 'Courier New', monospace";
    ctx.fillText(`BALL SAVE  ${Math.ceil(game.saveTicks / 60)}s`, W / 2, 523);
  }

  // Drop targets
  targets.forEach((t) => {
    ctx.fillStyle = t.hit ? "#133a32" : "#ffe066";
    ctx.fillRect(t.x, t.y, t.w, t.h);
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 1;
    ctx.strokeRect(t.x + 0.5, t.y + 0.5, t.w, t.h);
    ctx.fillStyle = t.hit ? "#8ef4b3" : "#172232";
    ctx.font = "bold 13px 'Courier New', monospace";
    ctx.textAlign = "center";
    ctx.fillText(t.label, t.x + t.w / 2, t.y + 12);
  });

  // Bumpers
  bumpers.forEach((b) => {
    const glow = b.glow / 12;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,255,255,${0.4 + glow * 0.6})`;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#0a1a2d";
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r - 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f3f7fa";
    ctx.font = "bold 12px 'Courier New', monospace";
    ctx.textAlign = "center";
    ctx.fillText(String(b.points), b.x, b.y + 4);
  });

  // Slingshots
  slings.forEach((s) => {
    ctx.strokeStyle = s.glow > 0 ? "#fff" : "#888";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  });

  // Side rails
  ctx.strokeStyle = "#75b5cf";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  sideRails.forEach((r) => {
    ctx.beginPath();
    ctx.moveTo(r.x1, r.y1);
    ctx.lineTo(r.x2, r.y2);
    ctx.stroke();
  });

  // Flippers
  drawFlipper(flippers.left);
  drawFlipper(flippers.right);

  // Ball or prompt
  if (ball.alive) {
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#888";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.beginPath();
    ctx.arc(ball.x - 2, ball.y - 2, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (game.paused || (!ball.alive && game.running)) {
    ctx.fillStyle = "#102d46";
    ctx.fillRect(W / 2 - 92, 274, 184, 28);
    ctx.strokeStyle = "#62839c";
    ctx.lineWidth = 1;
    ctx.strokeRect(W / 2 - 92.5, 274.5, 185, 27);
    ctx.fillStyle = "#f9df7a";
    ctx.font = "bold 15px 'Courier New', monospace";
    ctx.textAlign = "center";
    const prompt = game.paused ? "PAUSED" : game.saveAvailable ? "READY TO LAUNCH" : "BALL SAVED";
    ctx.fillText(prompt, W / 2, 293);
  }
}

function drawFlipper(f) {
  const tipX = f.pivotX + Math.cos(f.angle) * FLIPPER_LEN;
  const tipY = f.pivotY + Math.sin(f.angle) * FLIPPER_LEN;
  ctx.strokeStyle = "#ff3b8a";
  ctx.lineWidth = 12;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(f.pivotX, f.pivotY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(f.pivotX, f.pivotY, 3, 0, Math.PI * 2);
  ctx.fill();
}

let lastFrame = null;
let tickDebt = 0;
function loop(now) {
  if (lastFrame !== null && game.running && !game.paused) {
    tickDebt += Math.min(100, now - lastFrame);
    while (tickDebt >= TICK_MS) {
      step();
      tickDebt -= TICK_MS;
    }
  } else {
    tickDebt = 0;
  }
  lastFrame = now;
  draw();
  requestAnimationFrame(loop);
}

function randomFrom(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function refreshSideLeaderboard() {
  mountLeaderboard(pbLeaderboardEl, {
    game: "pinball",
    order: "desc",
    scoreLabel: "Score",
    formatScore: (s) => s.toLocaleString(),
    limit: 10
  });
}

// --- Init ---
updateHud();
refreshSideLeaderboard();
newGame();
requestAnimationFrame(loop);
