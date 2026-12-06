(function () {
  'use strict';

  // These soft stencils use the native 720 × 540 coordinates of the two prints.
  // The wing stencils include a sliver of the surrounding paper so the original
  // wing outline stays covered as the textured wing folds toward the body.
  const layers = {
    luna: [
      ['left-wing', 6, 'M352 101 C312 110 258 64 188 54 C129 40 57 67 44 116 C38 144 71 158 111 161 C122 180 143 200 181 217 C169 241 181 271 209 287 C230 317 278 305 279 341 C276 376 237 393 193 405 C163 415 150 443 161 477 C168 503 154 514 141 515 L142 538 C175 543 204 515 198 485 C186 463 205 453 235 451 C270 448 277 407 301 383 C328 360 352 322 355 285 C347 249 340 221 346 179 C346 153 353 138 357 126 Z'],
      ['right-wing', 6, 'M366 101 C414 106 459 63 534 53 C593 42 664 67 678 114 C686 142 656 154 615 160 C594 178 582 203 537 217 C553 243 540 271 513 285 C493 313 445 306 441 340 C447 381 483 394 528 405 C557 414 571 447 562 478 C551 507 566 516 583 515 L580 538 C548 542 517 519 523 486 C535 462 518 455 483 451 C451 449 438 407 421 386 C397 365 369 326 366 288 C377 247 386 216 375 173 C374 147 366 137 363 126 Z']
    ],
    aurora: [
      // The first band ends above the sawtooth mountain horizon. Its lower
      // contour steps around the two tall pines in the foreground.
      ['curtain', 6, 'M-28 -28 H748 V278 L703 284 L687 279 L673 287 L641 292 L613 291 L585 302 L553 303 L525 313 L499 316 L466 314 L439 312 L415 321 L393 328 L365 325 L339 338 L314 349 L283 345 L252 338 L227 330 L198 326 L181 323 L160 313 L136 310 L122 296 L118 279 L105 274 L102 229 L94 221 L84 247 L74 246 L77 224 L58 220 L66 208 L77 202 L69 191 L59 189 L53 161 L49 144 L43 134 L33 163 L25 181 L22 201 L11 211 L20 227 L10 239 L-28 250 Z'],
      ['fold', 18, 'M145 -38 H748 V173 C681 190 617 192 551 210 C478 232 449 239 401 230 C433 194 470 170 464 133 C458 76 397 55 310 34 C258 20 188 17 145 -38 Z']
    ]
  };

  function stencil(path, feather) {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 540"><defs>' +
      '<filter id="f" x="-15%" y="-15%" width="130%" height="130%"><feGaussianBlur stdDeviation="' +
      feather + '"/></filter></defs><path fill="white" filter="url(#f)" d="' + path + '"/></svg>';
    return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
  }

  function animate(art, id) {
    const parts = layers[id];
    if (!Array.isArray(parts) || art.querySelector('.oa-living') ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const original = art.querySelector('.ob-illustration');
    if (!original) return;

    const viewport = document.createElement('div');
    viewport.className = 'oa-living';
    viewport.setAttribute('aria-hidden', 'true');
    const sheet = document.createElement('div');
    sheet.className = 'oa-living-sheet';
    for (const [name, feather, path] of parts) {
      const patch = document.createElement('div');
      patch.className = 'oa-living-patch';
      patch.style.setProperty('--oa-stencil', stencil(path, feather));
      const texture = document.createElement('img');
      texture.src = original.src;
      texture.alt = '';
      texture.draggable = false;
      texture.className = 'oa-living-texture oa-' + name;
      patch.append(texture);
      sheet.append(patch);
    }
    viewport.append(sheet);
    original.after(viewport);
  }

  window.OddLivingArt = { animate };
})();
