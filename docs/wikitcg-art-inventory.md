# WikiTCG artwork inventory

Baseline [0dca171](https://github.com/kentheckel/Bliss-Website-2024/tree/0dca171e7238cc6befc89411cf1aa76ce138df92/games/odd-atlas), January 2, 2027. The audit runs locally against a trusted checkout with Node 24. It does not open the game, write saves, contact image providers or change the release.

```sh
node scripts/wikitcg-art-inventory.mjs > /tmp/wikitcg-art.json
node --test tests/wikitcg-art-inventory.test.js tests/odd-atlas-night-{books,fourth,packs,room}.cjs
```

## Current direction · Photographs and a numbered counter

Every booster uses a real photograph. The 343 retail covers, six forbidden covers, three story covers and shared Collector’s Edition cover use 353 distinct photographs from the credited local collection. The 762 catalog records include historical variants. They resolve to the corresponding retail cover. A photo can represent the subject or its setting. It does not promise a particular pull.

The shop’s **View cover & photo credit** control expands the cover and links to the photographer’s source and terms. Every print also carries credit, a source URL, the license and crop information in its SVG description. The image is a cropped JPEG. The wrapper file adds type and a seal. The release excludes the previous illustrated wrappers. The Red Link uses a dated catalog, numbered rows and Desk Notes. The owl and the illustrated trays are retired.

### Adding a booster

1. Choose an actual photograph. Inspect the image and source. A file extension or credit alone does not establish how an image was made. Use a reviewed entry in `data/article-photos.js`.
2. Append the pack ID, photograph path relative to `assets` and exact title to `data/pack-photos.js`. The order controls the printed number. Keep issued IDs and earlier positions stable.
3. Run `node scripts/photo-wrappers.mjs` with Sharp 0.35.6 available. The optional arguments are IDs to regenerate. Commit the register, generated covers and updated install list. Bump the edition in `sw.js`.
4. Inspect crops, measure titles at shelf size and check both tear edges. Run `node --test tests/wikitcg-art-inventory.test.js tests/odd-atlas-wrappers.cjs tests/odd-atlas-shop.cjs`. The build checks credited sources, matching hashes, correct titles, unique images and offline availability.

## Superseded pilot · Shop and Night Clerk

The tables and findings below are the original baseline. The pilot changes the following surfaces.

| Surface | Change | What to verify |
| --- | --- | --- |
| Shop entrance | The Booster Shop shows the actual three new wrappers. The Card Market uses a gavel ticket. | Both buttons fit. Opening a preview leaves cash alone. Back returns focus to the selected wrapper. Search and Boxes hide the display. |
| Booster shelf | Midnight Edition, Flight Hardware and Deep Sea Encounters have distinct titles and artwork. The other 28 editions on the old Midnight cover now say Pocket Series. | Verify the same wrapper in the shop, shelf, tear and reveal. Preserve the edition ID, pulls and receipt. |
| The Red Link | Six menu objects share one SVG. The separate XII seal is unchanged. The new counter has a still portrait above the moving owl parts. | Tap the cards to shuffle. Test the tip, reduced motion, receipt, fourth card and exit. |

All six replacement files are SVG code with no detected embedded or linked images. This describes the format, not human authorship. The 343 retail editions use 306 cover paths, of which 166 are vector only and 140 have unverified origins. All 2,152 local card image hashes match the baseline. The offline install list still includes 487 images, down from 23,957,272 to 21,700,855 bytes before transport compression.

Run the following with Playwright Chromium installed or set `CHROMIUM_PATH` to the executable. The offline test uses the local guest server and a throwaway save.

```sh
node --test tests/odd-atlas-shop.cjs tests/odd-atlas-wrappers.cjs
```

Next, give the ten editions sharing another title’s wrapper their own labels. Four share Architecture & Landmarks, five share Business Empires and one shares Money & Power. Keep card faces separate from menu decorations.

## What the baseline counts measure

Each local image under `games/odd-atlas` has one entry in `items`. The report includes SHA-256, size, cache policy, recorded credits, inline images inside SVG files, pack mappings and selected UI uses. Compare paths and hashes on future runs. `inline` lists 32 code files with SVG, image-data or canvas markers. `subjects` covers 22,712 article subjects and their image lookup hints. `missing` checks the catalog and selected reference sets. It does not trace every possible interaction.

| Area | Files | Source recorded | Vector only | AI credit | Unknown |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pack files including special wrappers and originals | 319 | 0 | 172 | 0 | 147 |
| Interface and installation icons | 5 | 0 | 1 | 0 | 4 |
| Night counter and tray sheet | 2 | 0 | 0 | 0 | 2 |
| Cards | 2,152 | 2,066 | 10 | 16 | 60 |
| Story prints and field companions | 60 | 11 | 49 | 0 | 0 |
| Total | 2,538 | 2,077 | 232 | 16 | 213 |

A source record points to an attribution in `data/article-photos.js`, `campaign-collection.js` or the historical [card audit](card-art.md). An SVG marked vector only has no detected embedded raster or external image. Neither category proves human authorship. The 16 exact file hashes reflect explicit AI credits in `binder.js` lines 1709–1711 and image selection at lines 494–501. The isometric Cube is credited separately. Unknown means the available evidence does not establish origin. Recheck all credits if bytes change. Live Wikipedia or Commons results, player content, previously installed copies and unpublished artwork are outside this baseline.

## Interface first

1. Separate decoration from collectible prints. The Estate Sale completion uses Illustrator Aurora in `night-books.js` lines 298–310. Six other AI-credited illustrations are selected by the Discover jacket rule across ten atlas deck definitions in `decks.js` lines 147–158 and 417–421. Titles and other rendering conditions can affect the visible result. Change the covers independently of card faces. Inspect the shop fan, Archives cases, counter goals and desk stamp for other reuse. The launch motif in `index.html` and seven figures in `machine-art.js` use inline drawing code. Audit the three PNG app icons separately.
2. Replace the six cells of `assets/night/relics.webp` as one 3 × 2 icon set. Each cell is 384 px square. The key also appears on the drawer. Preserve the separate XII mark. Check label recognition on a small phone and tablet.
3. Split shared covers by edition ID. The 343 retail editions use 303 wrapper paths. Four images serve 44 editions. Midnight serves 31, Business Empires 6, Architecture & Landmarks 5 and Money & Power 2. Screen Actors currently receives Architecture & Landmarks. Keep the underlying IDs and packs intact. Check `merch-art.js`, `storefront.js`, `pack-room.js`, `tear.js`, `pack-stack.js`, `decks.js` and Dead Stock receipts. The broader 762 catalog records include historical aliases and overlap retail.
4. Review the 141 retail covers of unknown origin (130 WebPs, five SVGs containing byte-identical WebPs and six Weird Desk SVGs containing JPEGs). The other 162 retail covers are vectors. Inspect the 16 pack files outside retail separately, including six forbidden wrappers, three campaign wrappers, Collector’s Edition, five raster originals and one unassigned press cover. The shop still uses Detour and Nightglass raster originals directly.
5. Rebuild the clerk and his scenery as separate layers. `assets/night/counter.webp` is a 1774 × 887 painting. The 896 × 688 canvas starts at x=552. Re-anchor masks, gaze, hand target and crops together in `night-clerk.js`, `night.js`, `night.css` and `night-fourth.*`. Exercise blink, shuffle, greet, study, glance, shiver, delight, wink and nod. Check reduced motion, leaving the room, the receipt and the fourth-card slip.

## Release checks for future swaps

No baseline assets should be deleted solely because an attribution is missing. Keep previews private until reviewed. Recheck mobile labels, pack opening and offline startup. Rebuild the install list in `sw.js` with the replacements and increment its edition atomically. One missing required file aborts installation. The baseline caches 487 images on install and 2,037 on demand. Fourteen others sit outside those lists. Keep old receipt paths resolvable with safe replacements. Preserve card IDs, prints, animations, odds and balances. After release, compare the new hashes and decoded embedded images with this baseline.
