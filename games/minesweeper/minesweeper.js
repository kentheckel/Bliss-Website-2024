// Minesweeper — classic Win95 rules.

const { mountLeaderboard } = window.ASFCLeaderboard;

const DIFFS = {
  easy:   { rows: 9,  cols: 9,  mines: 10, label: "Easy" },
  medium: { rows: 12, cols: 12, mines: 24, label: "Medium" },
  hard:   { rows: 16, cols: 16, mines: 50, label: "Hard" }
};

let diffKey = "medium";
let cfg = DIFFS[diffKey];
let mode = "dig";
let activeButton;
let holdTimer;
let pressOrigin;
let touchPress = false;
let heldToFlag = false;

const state = {
  grid: [],          // 2D array of cells
  revealed: 0,
  flagsLeft: cfg.mines,
  startedAt: 0,
  timerId: null,
  elapsed: 0,
  status: "ready"    // ready | playing | won | lost
};

// --- DOM ---
const $ = (id) => document.getElementById(id);
const boardEl = $("board");
const mineCounterEl = $("mineCounter");
const timeCounterEl = $("timeCounter");
const smileyBtn = $("smileyBtn");
const statusEl = $("msStatus");
const endOverlay = $("endOverlay");
const endTitle = $("endTitle");
const endEmoji = $("endEmoji");
const endMessage = $("endMessage");
const endTime = $("endTime");
const endLeaderboardEl = $("endLeaderboard");
const msLeaderboardEl = $("msLeaderboard");
const gameWindow = document.querySelector(".ms-window");
const bestEl = $("personalBest");

document.querySelectorAll('input[name="diff"]').forEach((r) => {
  r.addEventListener("change", () => {
    diffKey = r.value;
    cfg = DIFFS[diffKey];
    newGame();
    refreshSideLeaderboard();
  });
});

smileyBtn.addEventListener("click", newGame);
$("newGameMenu").addEventListener("click", newGame);
$("endPlayAgain").addEventListener("click", () => {
  newGame();
  activeButton.focus();
});
function reviewBoard() {
  endOverlay.classList.add("hidden");
  gameWindow.inert = false;
  activeButton.focus();
}
$("endClose").addEventListener("click", reviewBoard);
endOverlay.addEventListener("keydown", (event) => {
  if (event.key === "Escape") reviewBoard();
});
$("helpMenu").addEventListener("click", () => {
  const details = document.querySelector("#boardInstructions details");
  details.open = true;
  details.querySelector("summary").focus();
});
$("revealMode").addEventListener("click", () => setMode("dig"));
$("flagMode").addEventListener("click", () => setMode("flag"));

function setMode(next) {
  mode = next;
  $("revealMode").setAttribute("aria-pressed", String(mode === "dig"));
  $("flagMode").setAttribute("aria-pressed", String(mode === "flag"));
}

// --- Game logic ---
function newGame() {
  if (state.timerId) clearInterval(state.timerId);
  cancelHold();
  heldToFlag = false;
  gameWindow.inert = false;
  state.timerId = null;
  state.grid = [];
  state.revealed = 0;
  state.flagsLeft = cfg.mines;
  state.startedAt = 0;
  state.elapsed = 0;
  state.status = "ready";
  for (let r = 0; r < cfg.rows; r++) {
    const row = [];
    for (let c = 0; c < cfg.cols; c++) {
      row.push({ r, c, mine: false, n: 0, revealed: false, flagged: false, exploded: false });
    }
    state.grid.push(row);
  }
  smileyBtn.textContent = "🙂";
  statusEl.textContent = "Choose your first square. It opens a safe patch.";
  endOverlay.classList.add("hidden");
  setMode("dig");
  buildBoard();
  renderBoard();
  updateHud();
  showPersonalBest();
}

function plantMines(safeR, safeC) {
  let placed = 0;
  while (placed < cfg.mines) {
    const r = Math.floor(Math.random() * cfg.rows);
    const c = Math.floor(Math.random() * cfg.cols);
    if (state.grid[r][c].mine) continue;
    // Keep first-click safe: no mine in clicked cell or its neighbors.
    if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
    state.grid[r][c].mine = true;
    placed++;
  }
  for (let r = 0; r < cfg.rows; r++) {
    for (let c = 0; c < cfg.cols; c++) {
      if (state.grid[r][c].mine) continue;
      state.grid[r][c].n = neighbors(r, c).filter((n) => n.mine).length;
    }
  }
}

function neighbors(r, c) {
  const out = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= cfg.rows || nc >= cfg.cols) continue;
      out.push(state.grid[nr][nc]);
    }
  }
  return out;
}

function startTimer() {
  state.startedAt = Date.now();
  state.timerId = setInterval(() => {
    state.elapsed = elapsedSeconds();
    timeCounterEl.textContent = pad3(Math.min(999, state.elapsed));
  }, 250);
}

function elapsedSeconds() {
  return Math.floor((Date.now() - state.startedAt) / 1000);
}

function reveal(r, c) {
  const cell = state.grid[r][c];
  if (cell.flagged || state.status === "won" || state.status === "lost") return;
  if (state.status === "ready") {
    plantMines(r, c);
    state.status = "playing";
    startTimer();
    statusEl.textContent = "Sweep all safe squares.";
  }
  let stack = [cell];
  if (cell.revealed) {
    if (!cell.n) return;
    const nearby = neighbors(r, c);
    const flags = nearby.filter(n => n.flagged).length;
    if (flags !== cell.n) {
      statusEl.textContent = `This ${cell.n} touches ${flags} flag${flags === 1 ? "" : "s"}. Match the number to sweep around it.`;
      return;
    }
    stack = nearby.filter(n => !n.flagged && !n.revealed);
    if (!stack.length) return;
    statusEl.textContent = "Swept around the number.";
  }
  // Flood-fill for 0s
  while (stack.length) {
    const cur = stack.pop();
    if (cur.revealed || cur.flagged) continue;
    cur.revealed = true;
    if (cur.mine) {
      cur.exploded = true;
      lose();
      return;
    }
    state.revealed++;
    if (cur.n === 0) {
      neighbors(cur.r, cur.c).forEach((n) => {
        if (!n.revealed && !n.flagged && !n.mine) stack.push(n);
      });
    }
  }
  if (state.revealed === cfg.rows * cfg.cols - cfg.mines) win();
  else renderBoard();
}

function toggleFlag(r, c) {
  const cell = state.grid[r][c];
  if (cell.revealed || state.status === "won" || state.status === "lost") return;
  if (state.status === "ready") {
    statusEl.textContent = "Open your first square with Dig before placing flags.";
    return;
  }
  if (!cell.flagged && !state.flagsLeft) {
    statusEl.textContent = "All flags are placed. Lift one to use it elsewhere.";
    return;
  }
  cell.flagged = !cell.flagged;
  state.flagsLeft += cell.flagged ? -1 : 1;
  renderBoard();
  updateHud();
}

function win() {
  state.status = "won";
  state.elapsed = elapsedSeconds();
  if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
  // Auto-flag remaining mines
  state.grid.flat().forEach((c) => {
    if (c.mine && !c.flagged) {
      c.flagged = true;
      state.flagsLeft--;
    }
  });
  smileyBtn.textContent = "😎";
  statusEl.textContent = `Swept in ${state.elapsed}s — ${cfg.label}`;
  renderBoard();
  updateHud();
  savePersonalBest();
  showEnd(true);
}

function lose() {
  state.status = "lost";
  state.elapsed = elapsedSeconds();
  if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
  // Reveal all mines, mark misflags.
  state.grid.flat().forEach((c) => {
    if (c.mine && !c.flagged) c.revealed = true;
    if (c.flagged && !c.mine) c.misflag = true;
  });
  smileyBtn.textContent = "💀";
  statusEl.textContent = `Boom — ${cfg.label} (${state.elapsed}s)`;
  renderBoard();
  updateHud();
  showEnd(false);
}

// --- Rendering ---
function buildBoard() {
  const fragment = document.createDocumentFragment();
  boardEl.style.setProperty("--cols", cfg.cols);
  for (const cell of state.grid.flat()) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.r = cell.r;
    button.dataset.c = cell.c;
    button.tabIndex = -1;
    cell.button = button;
    fragment.appendChild(button);
  }
  boardEl.replaceChildren(fragment);
  activeButton = state.grid[0][0].button;
  activeButton.tabIndex = 0;
}

function renderBoard() {
  for (const cell of state.grid.flat()) {
    const button = cell.button;
    button.className = "ms-cell";
    delete button.dataset.n;
    button.textContent = "";
    let label = "covered";
    if (cell.misflag) {
      button.classList.add("misflag");
      label = "incorrect flag";
    } else if (cell.flagged) {
      button.classList.add("flagged");
      label = "flagged";
    } else if (cell.revealed) {
      button.classList.add("revealed");
      if (cell.mine) {
        button.classList.add("mine");
        if (cell.exploded) button.classList.add("exploded");
        button.textContent = "💣";
        label = "mine";
      } else if (cell.n) {
        button.dataset.n = cell.n;
        button.textContent = cell.n;
        label = `${cell.n} adjacent mine${cell.n === 1 ? "" : "s"}`;
      } else {
        label = "clear";
      }
    }
    button.setAttribute("aria-label", `Row ${cell.r + 1}, column ${cell.c + 1}, ${label}`);
  }
}

function cellFromEvent(event) {
  const button = event.target.closest(".ms-cell");
  if (!button) return null;
  return state.grid[Number(button.dataset.r)][Number(button.dataset.c)];
}

// One stop in the tab order; arrow keys move between squares without leaving the board.
boardEl.addEventListener("focusin", event => {
  const cell = cellFromEvent(event);
  if (!cell) return;
  activeButton.tabIndex = -1;
  activeButton = cell.button;
  activeButton.tabIndex = 0;
});
boardEl.addEventListener("keydown", event => {
  const cell = cellFromEvent(event);
  if (!cell) return;
  const offsets = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  const delta = offsets[event.key];
  heldToFlag = false;
  if (delta) {
    event.preventDefault();
    state.grid[cell.r + delta[0]]?.[cell.c + delta[1]]?.button.focus();
  } else if (event.key.toLowerCase() === "f" && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    if (!event.repeat) toggleFlag(cell.r, cell.c);
  }
});

boardEl.addEventListener("click", event => {
  const cell = cellFromEvent(event);
  if (!cell || heldToFlag) return;
  if (mode === "flag" && !cell.revealed) toggleFlag(cell.r, cell.c);
  else reveal(cell.r, cell.c);
});
boardEl.addEventListener("contextmenu", event => {
  const cell = cellFromEvent(event);
  if (!cell) return;
  event.preventDefault();
  if (!touchPress) toggleFlag(cell.r, cell.c);
});

function cancelHold() {
  clearTimeout(holdTimer);
  pressOrigin = null;
  if (state.status === "playing" || state.status === "ready") smileyBtn.textContent = "🙂";
}

boardEl.addEventListener("pointerdown", event => {
  cancelHold();
  const cell = cellFromEvent(event);
  touchPress = event.pointerType === "touch" || event.pointerType === "pen";
  heldToFlag = false;
  if (!cell || event.button !== 0 || state.status === "won" || state.status === "lost") return;
  smileyBtn.textContent = "😮";
  // The first tap and taps in Flag mode have a single, immediate action.
  if (!touchPress || mode === "flag" || state.status === "ready" || cell.revealed) return;
  pressOrigin = [event.clientX, event.clientY];
  holdTimer = setTimeout(() => {
    heldToFlag = true;
    toggleFlag(cell.r, cell.c);
  }, 450);
});
boardEl.addEventListener("pointermove", event => {
  if (pressOrigin && Math.hypot(event.clientX - pressOrigin[0], event.clientY - pressOrigin[1]) > 8) cancelHold();
});
window.addEventListener("pointerup", cancelHold);
window.addEventListener("pointercancel", cancelHold);
window.addEventListener("blur", cancelHold);

function readPersonalBest() {
  try {
    const stored = localStorage.getItem("asfc.minesweeper.best." + diffKey);
    if (stored !== null && /^\d+$/.test(stored)) return Number(stored);
  } catch { /* The game still works without storage. */ }
  return null;
}

function showPersonalBest() {
  const best = readPersonalBest();
  bestEl.textContent = best === null ? "Your best: —" : `Your best: ${best}s`;
}
function savePersonalBest() {
  const best = readPersonalBest();
  if (best !== null && best <= state.elapsed) return;
  try {
    localStorage.setItem("asfc.minesweeper.best." + diffKey, String(state.elapsed));
    showPersonalBest();
  } catch { /* Saving a local record is optional. */ }
}

function updateHud() {
  mineCounterEl.textContent = pad3(Math.max(0, state.flagsLeft));
  timeCounterEl.textContent = pad3(Math.min(999, state.elapsed));
}

function pad3(n) {
  return String(n).padStart(3, "0");
}

// --- End screen + leaderboard ---
function showEnd(won) {
  endTitle.textContent = won ? "Field cleared" : "Boom";
  endEmoji.textContent = won ? "😎" : "💀";
  endMessage.textContent = won
    ? `Cleared ${cfg.label} in ${state.elapsed} seconds.`
    : `You hit a mine on ${cfg.label}. Try again.`;
  endTime.textContent = won ? `Difficulty: ${cfg.label}` : `Difficulty: ${cfg.label} · ${state.elapsed}s`;
  const pending = won ? { score: state.elapsed, meta: { difficulty: diffKey } } : null;
  mountLeaderboard(endLeaderboardEl, {
    game: "minesweeper",
    order: "asc",
    scoreLabel: `Time · ${cfg.label}`,
    formatScore: (s) => `${s}s`,
    limit: 10,
    pendingScore: pending,
    extraFilters: { "meta->>difficulty": `eq.${diffKey}` },
    onSubmitted: refreshSideLeaderboard
  });
  endOverlay.classList.remove("hidden");
  gameWindow.inert = true;
  $("endPlayAgain").focus();
}

function refreshSideLeaderboard() {
  mountLeaderboard(msLeaderboardEl, {
    game: "minesweeper",
    order: "asc",
    scoreLabel: `Time · ${cfg.label}`,
    formatScore: (s) => `${s}s`,
    limit: 10,
    extraFilters: { "meta->>difficulty": `eq.${diffKey}` }
  });
}

// --- Init ---
newGame();
refreshSideLeaderboard();
