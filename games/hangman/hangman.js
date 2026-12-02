// SHADOWBAN.exe
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const LIMIT = 6;
  const DAY = 86400000;
  const FIRST_EDITION = Date.UTC(2026, 11, 2);
  const DAILY_KEY = 'asfc-shadowban-daily-v1';
  const FREE_KEY = 'asfc-shadowban-free-v1';
  const keys = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  const dateStamp = () => new Date().toISOString().slice(0, 10);
  const byWord = word => PUZZLES.find(puzzle => puzzle.word === word);
  const dateLabel = date => new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
  let day = dateStamp();
  let mode = 'daily';
  let recapOpen = false;
  let leaderboardMemento = '';

  function readSave(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }
  function writeSave(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* The round still plays in memory. */ }
  }
  function makeRound(word) { return { word, guesses: [], hint: false }; }
  function restoreRound(raw) {
    if (!raw || !byWord(raw.word) || !Array.isArray(raw.guesses)) return null;
    const round = makeRound(raw.word);
    round.hint = raw.hint === true;
    for (const key of raw.guesses) {
      if (!keys.includes(key) || round.guesses.includes(key) || outcome(round).over) continue;
      round.guesses.push(key);
    }
    return round;
  }
  function dailyWord() {
    const n = Math.floor((Date.parse(day + 'T00:00:00Z') - FIRST_EDITION) / DAY);
    return PUZZLES[((n % PUZZLES.length) + PUZZLES.length) % PUZZLES.length].word;
  }
  function loadDaily() {
    const saved = readSave(DAILY_KEY);
    const restored = saved?.day === day && saved.round?.word === dailyWord() && restoreRound(saved.round);
    return restored || makeRound(dailyWord());
  }
  function outcome(round) {
    const misses = round.guesses.filter(ch => !round.word.includes(ch)).length;
    const won = [...round.word].every(ch => ch === ' ' || round.guesses.includes(ch));
    return { won, over: won || misses >= LIMIT, misses };
  }
  function count(value) { return Number.isSafeInteger(value) && value >= 0 ? value : 0; }
  function loadFree() {
    const saved = readSave(FREE_KEY);
    return {
      round: restoreRound(saved?.round), run: count(saved?.run), best: count(saved?.best),
      endedRun: count(saved?.endedRun), submitted: saved?.submitted === true,
      recent: Array.isArray(saved?.recent) ? saved.recent.filter(byWord).slice(-12) : []
    };
  }
  let daily = loadDaily();
  let free = loadFree();
  const round = () => mode === 'daily' ? daily : free.round;
  function save() {
    if (mode === 'daily') writeSave(DAILY_KEY, { day, round: daily });
    else writeSave(FREE_KEY, free);
  }
  function startFree() {
    const available = PUZZLES.filter(item => item.word !== daily.word && !free.recent.includes(item.word));
    const pick = available[Math.floor(Math.random() * available.length)];
    free.round = makeRound(pick.word);
    free.recent = [...free.recent, pick.word].slice(-12);
    free.endedRun = 0;
    free.submitted = false;
    writeSave(FREE_KEY, free);
  }
  function setMode(next) {
    refreshDate();
    mode = next;
    recapOpen = false;
    leaderboardMemento = '';
    if (mode === 'free' && !free.round) startFree();
    render();
  }
  function refreshDate() {
    const today = dateStamp();
    if (today === day) return false;
    day = today;
    daily = loadDaily();
    if (mode === 'daily') { recapOpen = false; render(); }
    return true;
  }

  function renderWord(puzzle) {
    const row = $('wordRow');
    row.replaceChildren();
    const mask = [];
    for (const part of puzzle.word.split(' ')) {
      const group = document.createElement('span');
      group.className = 'word';
      const spoken = [];
      for (const ch of part) {
        const box = document.createElement('span');
        box.className = 'letter-box';
        const visible = puzzle.guesses.includes(ch);
        if (visible) { box.textContent = ch; box.classList.add('hit'); }
        spoken.push(visible ? ch : 'blank');
        group.append(box);
      }
      row.append(group);
      mask.push(spoken.join(' '));
    }
    row.setAttribute('aria-label', mask.join(', next word, '));
  }
  function renderResult(active, result) {
    const dailyMode = mode === 'daily';
    $('resultTitle').textContent = result.won ? 'Still on air.' : 'Channel shadowbanned.';
    $('resultSummary').textContent = dailyMode
      ? 'Daily puzzle complete. The next edition arrives at midnight UTC.'
      : (result.won ? 'Another word for your streak.' : 'That run is over. A fresh channel is one click away.');
    $('answer').hidden = $('editorNote').hidden = !recapOpen;
    $('answer').textContent = recapOpen ? active.word : '';
    $('editorNote').textContent = recapOpen ? byWord(active.word).note : '';
    $('review').hidden = recapOpen;
    $('share').hidden = !dailyMode;
    $('again').textContent = dailyMode ? 'Play free mode' : 'Next word';

    if (!dailyMode && !result.won && leaderboardMemento !== 'free-loss') {
      leaderboardMemento = 'free-loss';
      const finished = active;
      window.ASFCLeaderboard?.mountLeaderboard($('endLeaderboard'), {
        game: 'hangman', order: 'desc', scoreLabel: 'Streak', limit: 10,
        formatScore: score => score + (score === 1 ? ' word' : ' words'),
        pendingScore: free.endedRun && !free.submitted ? { score: free.endedRun, meta: {} } : null,
        onSubmitted: () => {
          if (free.round !== finished) return;
          free.submitted = true;
          writeSave(FREE_KEY, free);
        }
      });
    }
  }
  function render() {
    const active = round();
    const result = outcome(active);
    const puzzle = byWord(active.word);
    const isDaily = mode === 'daily';
    $('dailyMode').setAttribute('aria-pressed', String(isDaily));
    $('freeMode').setAttribute('aria-pressed', String(!isDaily));
    $('edition').textContent = isDaily ? 'DAILY / ' + dateLabel(day) : 'FREE PLAY / OPEN CHANNEL';
    $('category').textContent = puzzle.desk;
    $('clue').textContent = puzzle.clue;
    $('signalText').textContent = result.misses + ' of ' + LIMIT + ' strikes';
    $('signal').replaceChildren(...Array.from({ length: LIMIT }, (_, i) => {
      const bar = document.createElement('i');
      if (i >= LIMIT - result.misses) bar.className = 'spent';
      return bar;
    }));
    $('puzzle').hidden = result.over;
    $('result').hidden = !result.over;
    $('copyFallback').hidden = true;
    $('copyStatus').textContent = '';
    $('record').textContent = 'Free play streak ' + free.run + '  ·  Best ' + free.best;
    if (isDaily || !result.over || result.won) { $('endLeaderboard').replaceChildren(); leaderboardMemento = ''; }
    if (result.over) { renderResult(active, result); return; }
    $('answer').textContent = $('editorNote').textContent = '';
    renderWord(active);
    $('hint').hidden = !active.hint;
    $('hint').textContent = active.hint ? puzzle.hint : '';
    $('hintButton').hidden = active.hint;
    const last = active.guesses.at(-1);
    $('message').textContent = !last ? 'Tap or type a letter.' : active.word.includes(last) ? last + ' is on the board.' : 'Strike ' + result.misses + '. No ' + last + '.';
    for (const button of $('keyboard').children) {
      const ch = button.textContent;
      button.disabled = active.guesses.includes(ch);
      button.className = 'key' + (button.disabled ? active.word.includes(ch) ? ' hit' : ' miss' : '');
    }
  }

  function guess(ch) {
    if (refreshDate() && mode === 'daily') return;
    const active = round();
    if (outcome(active).over || active.guesses.includes(ch)) return;
    active.guesses.push(ch);
    const result = outcome(active);
    if (mode === 'free' && result.over) {
      if (result.won) {
        free.run++;
        free.best = Math.max(free.best, free.run);
      } else {
        free.endedRun = free.run;
        free.run = 0;
      }
    }
    save();
    recapOpen = result.over;
    render();
    if (result.over) $('result').focus();
  }
  for (const ch of keys) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = ch;
    button.addEventListener('click', () => guess(ch));
    $('keyboard').append(button);
  }
  $('dailyMode').addEventListener('click', () => setMode('daily'));
  $('freeMode').addEventListener('click', () => setMode('free'));
  $('again').addEventListener('click', () => {
    if (mode === 'free') startFree();
    setMode('free');
    $('freeMode').focus();
  });
  $('review').addEventListener('click', () => { recapOpen = true; render(); $('result').focus(); });
  $('hintButton').addEventListener('click', () => { round().hint = true; save(); render(); });
  $('helpButton').addEventListener('click', () => $('helpDialog').showModal());
  $('share').addEventListener('click', async () => {
    const r = outcome(daily);
    const sequence = daily.guesses.map(ch => daily.word.includes(ch) ? '🟩' : '⬛').join('');
    const text = 'SHADOWBAN.exe · ' + dateLabel(day) + '\n' + sequence + '\n' +
      (r.won ? 'Still on air' : 'Shadowbanned') + ' · ' + r.misses + '/6 strikes\nhttps://www.antisocialfriendsclub.com/games/hangman/';
    try { await navigator.clipboard.writeText(text); $('copyStatus').textContent = 'Result copied.'; }
    catch { const field = $('copyFallback'); field.value = text; field.hidden = false; field.focus(); field.select(); }
  });
  document.addEventListener('keydown', event => {
    if ($('helpDialog').open || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
        event.target.closest('input, textarea, [contenteditable="true"]') || !/^[a-z]$/i.test(event.key)) return;
    guess(event.key.toUpperCase());
  });
  window.addEventListener('focus', refreshDate);
  window.addEventListener('storage', event => {
    if (event.key === DAILY_KEY) daily = loadDaily();
    else if (event.key === FREE_KEY) free = loadFree();
    else return;
    if (mode === 'free' && !free.round) startFree();
    recapOpen = false;
    leaderboardMemento = '';
    render();
  });
  render();
})();
