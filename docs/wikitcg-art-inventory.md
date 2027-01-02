# WikiTCG artwork inventory

Run the audit from a trusted checkout with Node 24. It reads the local game data and the offline manifest without opening a player account, writing a save or contacting image providers.

```sh
node scripts/wikitcg-art-inventory.mjs > /tmp/wikitcg-art.json
node --test tests/wikitcg-art-inventory.test.js tests/odd-atlas-jackets.test.js tests/odd-atlas-night-books.cjs
```

## Binder covers

The cover follows the binder through Discover, the pack room, the binder detail view and completed notebooks. Filing a different first card leaves the cover unchanged. In The Red Link, each of the five Night binders gets a second photograph when the reward is paid. This includes the Estate Sale. The Aurora print inside keeps its own art and finish.

| Cover register | Entries |
| --- | ---: |
| Catalog sets | 94 |
| Atlas binders | 634 |
| Edition binders | 12 |
| Story notebooks | 6 |
| Shared reading list cover | 1 |
| Night binders before and after completion | 10 |
| **Total** | **757** |

The 757 entries use 519 photographs. Related subjects can share a photograph and 276 photographs also appear on boosters. Each binder keeps its own number and title. The offline installation stores one small jacket file per photograph, even when several binders use it. A booster has a separate printed wrapper.

In the audit, filter `items` by `area` equal to `Binder jackets`. Each file lists every matching `binders` key and number. Its `credit` includes the original `photograph` path, photographer, license and links to the source and terms. The original file remains in the Cards count. The **Cover photograph** disclosure in the game uses the same credit record.

### Adding a binder

1. Review the subject, source, photographer and terms in `data/article-photos.js`. Check the image itself. A credit or a JPEG extension alone cannot establish how it was made.
2. Append the reward key and photo path relative to `assets` to `data/binder-photos.js`. The order sets the printed numbers. Keep issued keys in place. For a new Night binder, include the ordinary and paid keys.
3. Run `node scripts/binder-photos.mjs` with Sharp 0.35.6. Commit the register, generated files under `assets/jackets/` and updated install list in `sw.js`. Increment the worker edition. Check the register for other users of a file before retiring it.
4. Run the tests above. They check the set of keys, offline files, original and thumbnail hashes, embedded JPEGs and credit links. Inspect portrait crops on narrow shelf tiles, the wide detail view and notebook frames. Verify the saved binding, filed cards and paid rewards still match the player’s collection.

## Boosters and The Red Link

The 343 retail covers, six forbidden covers, three story covers and shared Collector’s Edition cover use 353 distinct photographs. The 762 catalog records include historical variants that resolve to their corresponding retail covers. A photograph can represent a subject or its setting without promising a particular pull.

The shop’s **View cover & photo credit** control expands the wrapper and links to the photographer’s source and terms. Each wrapper carries credit, a source URL, the license and crop information in its SVG description. The Red Link uses a dated catalog, numbered rows and Desk Notes. The owl and illustrated trays are retired.

### Adding a booster

1. Choose a reviewed photograph from `data/article-photos.js`.
2. Append the pack ID, photograph path relative to `assets` and exact title to `data/pack-photos.js`. Keep earlier IDs and positions stable to preserve printed numbers.
3. Run `node scripts/photo-wrappers.mjs` with Sharp 0.35.6. Optional arguments select specific IDs to regenerate. Commit the register, generated covers and updated install list. Increment the edition in `sw.js`.
4. Inspect crops, measure titles at shelf size and check both tear edges. Run `node --test tests/wikitcg-art-inventory.test.js tests/odd-atlas-wrappers.cjs tests/odd-atlas-shop.cjs`. The build checks credited sources, matching hashes, correct titles, unique images and offline availability.

## Reading the audit

The January 2, 2027 checkout includes the following files. The [original inventory baseline](https://github.com/kentheckel/Bliss-Website-2024/tree/0dca171e7238cc6befc89411cf1aa76ce138df92/games/odd-atlas) predates the photograph registers. The audit includes 317 retired wrapper files still in the repository. The release filter in `scripts/check-release.js` excludes them from the public site.

| Area | Files | Source recorded | Vector only | AI credit | Unknown |
| --- | ---: | ---: | ---: | ---: | ---: |
| Active boosters | 353 | 353 | 0 | 0 | 0 |
| Retired wrappers and originals | 317 | 0 | 172 | 0 | 145 |
| Binder jackets | 519 | 519 | 0 | 0 | 0 |
| Interface and installation icons | 5 | 0 | 1 | 0 | 4 |
| Cards | 2,152 | 2,066 | 10 | 16 | 60 |
| Story prints and field companions | 60 | 11 | 49 | 0 | 0 |
| **Total** | **3,406** | **2,949** | **232** | **16** | **209** |

Each image under `games/odd-atlas` has one entry in `items`. The audit records SHA-256, size, cache policy, credits, embedded SVG images, pack and binder mappings and selected uses in the interface. The `inline` list identifies code containing SVG, image data or canvas operations. The `subjects` list covers 22,712 article subjects and their lookup hints. The `missing` list checks registered paths and the offline manifest.

A recorded source identifies an attribution. A vector-only SVG has no detected embedded bitmap or external image. Neither observation establishes human authorship. AI credit tracks 16 exact card image hashes with explicit credits in the original `binder.js`. The isometric Cube has a separate credit. The [card audit](card-art.md) preserves older source records.

## Remaining interface work

None of the 16 explicitly AI-credited images appear as decorations in the tracked sites. The tracker covers selected interface uses. Card previews, live article results, user content and older installed copies need separate review. The next places to inspect are the desk stamp, Challenge and Archive graphics, story backgrounds and app icons. Keep card faces, print IDs, odds, receipts and balances intact when changing decorative art.

Run the relevant interaction tests and check offline startup after any swap. A missing required file aborts installation. Compare the new hashes and decoded embedded images against the previous audit.
