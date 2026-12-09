(function () {
  'use strict';
  const merch = window.OddMerch;
  const original = new Set(['midnight','transit','workshop','nightglass','detour']);
  for (const pack of merch.editions) {
    if (pack.fixedPool && pack.art) continue;
    if (pack.pocketSeries) pack.art = "assets/pack-wikitcg.svg";
    else if (!original.has(pack.id)) pack.art = 'assets/packs/press/' + (pack.reviewCoverId||pack.id) + '.webp';
  }
  for (const historic of window.ODD_PACKS) {
    const edition = merch.canonical(historic);
    if (edition) historic.art = edition.art;
  }
})();

