(function () {
  'use strict';
  const merch = window.OddMerch;
  const wrappers = new Map([
    ['midnight', 'pilot-midnight'],
    ['merch-flight-hardware', 'pilot-flight'],
    ['merch-deep-sea-encounters', 'pilot-sea']
  ]);
  merch.featuredWrappers = [...wrappers.keys()];
  const original = new Set(['midnight','transit','workshop','nightglass','detour']);
  for (const pack of merch.editions) {
    if (wrappers.has(pack.id)) {
      pack.art = 'assets/packs/' + wrappers.get(pack.id) + '.svg';
      continue;
    }
    if (pack.fixedPool && pack.art) continue;
    if (pack.pocketSeries) pack.art = "assets/pack-wikitcg.svg";
    else if (!original.has(pack.id)) pack.art = 'assets/packs/press/' + (pack.reviewCoverId||pack.id) + '.webp';
  }
  for (const historic of window.ODD_PACKS) {
    const edition = merch.canonical(historic);
    if (edition) historic.art = edition.art;
  }
})();

