window.WikiRacePass = (() => {
  'use strict';
  const wrap = (n, size) => ((n % size) + size) % size;
  const same = (stops, field) => new Set(stops.map(s => s[field])).size < stops.length;
  const rules = [
    ['Double take', 'Visit a title with a doubled letter (like Otter)',
      stops => stops.some(s => /(\p{L})\1/u.test(s.title))],
    ['Vowel smuggler', 'Collect A, E, I, O and U across your stop titles',
      stops => [...'aeiou'].every(v => stops.some(s => s.title.includes(v)))],
    ['Initial suspects', 'Visit two different titles with the same first letter',
      (_, unique) => same(unique, 'first')],
    ['Pocket edition', 'Visit a title with exactly four letters',
      stops => stops.some(s => s.size === 4)],
    ['Up the stairs', 'Visit three stops in a row, each with more letters than the last',
      stops => stops.some((s, i) => i >= 2 && stops[i-2].size < stops[i-1].size && stops[i-1].size < s.size)],
    ['Runaway headline', 'Visit a title with at least four words',
      stops => stops.some(s => s.words.length >= 4)],
    ['Bookends', 'Visit a title with matching first and last letters (like Alaska)',
      stops => stops.some(s => s.size > 1 && s.first === s.last)],
    ['Three signatures', 'Visit titles with three different first letters',
      stops => new Set(stops.map(s => s.first).filter(Boolean)).size >= 3],
    ['Perfect fit', 'Visit two different titles with the same number of letters',
      (_, unique) => same(unique, 'size')],
    ['Word sandwich', 'Visit a one-word title, a multiword title, then a one-word title in a row',
      stops => stops.some((s, i) => i >= 2 && stops[i-2].words.length === 1 && stops[i-1].words.length > 1 && s.words.length === 1)],
    ['Open wide', 'Visit two different titles starting with A, E, I, O or U',
      (_, unique) => unique.filter(s => /[aeiou]/.test(s.first)).length >= 2],
    ['Tongue twister', 'Find a word at least 11 letters long in a stop title',
      stops => stops.some(s => s.words.some(word => [...word].length >= 11))],
    ['Stuck key', 'Visit a title where one letter appears at least three times',
      stops => stops.some(s => /(\p{L}).*\1.*\1/u.test(s.title))],
  ].map(([title, task, check]) => ({
    title, detail: task + ' before the finish.',
    met(stops) {
      // The caller supplies only intermediate articles. Keep revisits in order
      // for sequences, but count each page once for distinct-title puzzles.
      const titles = stops.map(name => {
        const key = name.trim().toLowerCase();
        const title = key.normalize('NFD').replace(/\p{M}/gu, '');
        const words = title.match(/\p{L}+/gu) || [];
        const letters = [...words.join('')];
        return {key, title, words, size: letters.length, first: letters[0], last: letters.at(-1)};
      });
      const unique = new Map(titles.filter(s => s.size).map(s => [s.key, s]));
      return check(titles, [...unique.values()]);
    },
  }));
  const rule = index => rules[wrap(index, rules.length)];

  const weekly = [
    ['Pineapple', 'Mount Everest'], ['Roller coaster', 'Japan'], ['Toilet paper', 'Roman Empire'],
    ['Octopus', 'Hollywood'], ['Chocolate', 'Moon landing'], ['Pencil', 'Antarctica'],
    ['Pizza', 'United Nations'], ['Sandwich', 'Nile'], ['Trombone', 'Olympic Games'],
    ['Giraffe', 'London'], ['Bubble gum', 'Titanic'], ['Mushroom', 'Amazon River'],
    ['Sushi', 'Ancient Greece'], ['Kangaroo', 'World War II'], ['Soap', 'Egypt'],
  ];
  const monthly = [
    ['Ketchup', 'Mars'], ['Platypus', 'New York City'], ['Popcorn', 'Renaissance'],
    ['Umbrella', 'Sahara'], ['Dinosaur', 'Internet'], ['Ukulele', 'Albert Einstein'],
    ['Cheese', 'Black hole'], ['Flamingo', 'Canada'], ['Velcro', 'Ancient Rome'],
    ['Croissant', 'Great Wall of China'], ['Sloth', 'Industrial Revolution'], ['Lighthouse', 'Mexico'],
    ['Pancake', 'Telescope'], ['Hippopotamus', 'Italy'], ['Toothbrush', 'Viking Age'],
    ['Cactus', 'Arctic Ocean'], ['Carousel', 'Brazil'], ['Pigeon', 'William Shakespeare'],
    ['Ice cream', 'Volcano'], ['Wombat', 'United Kingdom'], ['Bagpipes', 'California'],
    ['Watermelon', 'Airplane'], ['Jellyfish', 'Africa'], ['Zipper', 'French Revolution'],
  ];
  function courses(cadence, index, extended = true) {
    const long = cadence === 'monthly';
    const pool = long ? monthly : weekly, count = long ? (extended ? 12 : 6) : 3;
    // After every pass through the starts, deal each one a new destination.
    return Array.from({length: count}, (_, i) => {
      const n = index * count + i, pass = Math.floor(n / pool.length);
      const pair = [pool[wrap(n, pool.length)][0], pool[wrap(n + pass, pool.length)][1]];
      return {pair, rule: long ? rule(n) : null};
    });
  }
  // Only routes stamped in order can carry a fast stamp. Never count the
  // same route twice towards the quota, even when restoring a saved board.
  function status(period,goal) {
    const fast = new Set();
    let completed = 0;
    for (const {path} of goal.steps) {
      if (period.tour?.[completed] !== path) break;
      completed++;
      if (fast.size < goal.fastRequired && period.tourFast?.includes(path)) fast.add(path);
    }
    const replay = completed === goal.steps.length && fast.size < goal.fastRequired;
    const label = completed+'/'+goal.steps.length+' routes · '+fast.size+'/'+goal.fastRequired+' fast';
    return {completed, fast, replay, label};
  }
  function progress(period,goal) {
    if (!goal.fastRequired) return period.tour?.length || 0;
    const {completed,fast} = status(period,goal);
    return completed + fast.size;
  }
  function next(period,goal,requested) {
    const {completed,fast,replay} = status(period,goal);
    if (!replay) return goal.steps[completed];
    return goal.steps.find(s => !fast.has(s.path) && (!requested || s.path === requested));
  }
  function record(period,goal,{path,trail}) {
    const step = next(period,goal,path);
    if (!step || step.path !== path || !Array.isArray(trail) || trail.length < 2 ||
        !trail.every(name => typeof name === 'string' && name.trim()) ||
        !step.rule.met(trail.slice(1,-1))) return false;
    const {completed,fast,replay} = status(period,goal);
    // The reader adds one title per article change, including the destination.
    const earnedFast = trail.length-1 <= goal.clickLimit && fast.size < goal.fastRequired;
    if (replay && !earnedFast) return false;
    if (!replay) period.tour = [...(period.tour || []).slice(0,completed),path];
    if (earnedFast) period.tourFast = [...fast,path];
    return true;
  }
  return {rule, courses, status, progress, next, record};
})();
