# WikiTCG article catalog and compact saves

The expansion started at `e95b83e` and was integrated with subsequent main changes on `feature/open-stacks-release`. Verification uses synthetic collectors.

## What collectors see

| Measure | Base | Natural History pilot | All 34 volumes |
| --- | ---: | ---: | ---: |
| Unique subjects in Pack room and Field guide | 11,379 | 11,529 | 22,758 |
| Articles in the binder index | 11,333 | 11,483 | 22,712 |
| Added boosters | 0 | 6 | 160 |
| Added binders | 0 | 12 | 199 |

Pack room uses `OACampaignCollection.subjectCount(ODD_CARDS)`. The legacy campaign accounts for the difference of 46 from the article index. The catalog has 22,772 rows including alternate prints. A second finish or a duplicate leaves the unique total unchanged.

Pack room shows one unique article count. The Booster Shop, **Binders → Discover** and the article index use the existing subject shelves. For example, choose **Science** and search for “Big Crunch” to find **Beyond the Milky Way**. Search for **The Deep Sky** to find its five packs or six checklists. One physical print can fill one pocket. Completing a subject list can still leave gaps in overlapping binders.

Each booster costs 149 game cents and has a ten-minute base refill on the free Printing Press. These are initial balance choices. The existing seven-distinct-subject draw and finish rules apply. New packs have their own pools, outside the reservation calendar and limited dealer rotations. They support sealed listings and purchases. Old pools, article numbers, IDs, checklists, pins, rewards and annual rarity ranks stay in place.

The 34 full collections still use their issued set IDs. The other 165 checklists retain their original `atlas:Open Stacks/…` keys for bookmarks, saves, pins, filing and rewards. Their display shelf comes from the same category mapping as the articles. Workshop rotations stay fixed when shop topics change.

## Save contract

The device key stays unchanged. `games/odd-atlas/save-codec.js` is shared with the exchange. Gameplay works with the expanded v9 object. Storage, account transfers and new backups use v10. The game reads v1 through v9 and all corresponding backup prefixes. A successful save upgrades the record. An older client must recognize v10 as newer and leave it alone.

- Each row stores the subject ID and finish groups in a fixed order. Each group retains the purchased count and the ordered pairs of exact integer grade and serial. Grades use four base-36 digits. The purchased tail stays intact.
- First-owner history and binder slots use offsets into the same snapshot. A literal retains a sold serial or an unusual pocket. No index depends on catalog order. Unexpanded legacy counters stay literal. Repairs for partial legacy records prepend new serials alongside new grades, preserving existing pairs.
- The engine validates the encoded result before committing. Bad input, insufficient quota, an oversized request or a conflicting tab must leave a readable prior save intact. Ordinary writes compare the previous bytes again at commit. A cloud restore also checks the local bytes it was reviewed against. An unresolved conflict pauses play and lets the collector compare or export both copies.
- The read limit remains 3,000,000 characters. Writes reserve 100 characters for the storage envelope and check UTF-8 bytes for the 4,100,000-character backup and 4,400,000-byte JSON request. The limits still apply to unusually large inventories, receipts and stories. Browser storage can fill earlier.
- The gateway keeps the existing shared-store v7 envelope with `collectorFormat` set to 10. The exchange decodes before handling exact copies, social projections and signed holds. It checks the hold size before starting a ledger operation. It rejects a downgrade of a v10 collection. Large Friends profile replies use gzip when the client opts in.

## Rebuilding the catalog

[Source records and attribution](../scripts/atlas-source/README.md) describe the English Wikipedia Level 5 lists, pinned revisions, Wikidata IDs and public image metadata. The importer checks normalized titles, page IDs, Wikidata identities and the legacy aliases. The stable new ID is `en` followed by the Wikipedia page ID. Keep issued IDs and order when extending a volume.

The first 150 records reproduce six curated animal packs and eleven thematic notebooks plus the volume binder. The next 11,229 use the section rules in `scripts/atlas-volumes.mjs`. Within each section, candidates are ordered by readership with page ID breaking ties. Selection takes one article from each eligible pack in rounds. Each of these 33 volumes has a full collection and a fieldbook per chapter with reading lists from adjacent chapters. Each new article belongs to exactly one retail pack with positive draw probability.

The importer uses 30 days of English Wikipedia readership for November 2026 and the existing Discovery thresholds. Older annual ranks remain separate. All 11,379 new records matched the cached article, source section, description and 341,370 daily values. The 11,078 original Commons candidates were screened for license, host and attribution. The final display choice is pinned separately from selection. It includes reviewed alternative files, plus article text for subjects with unresolved credits or sensitive imagery. A file must still pass the current license, host and author checks in the game. A missing file or offline connection gets the article text. The review checks metadata, links and decoding. It does not represent a visual inspection of every photograph.

The final audit decoded 10,769 distinct Commons thumbnails for 11,065 cards. Of these, 4,216 are marked public domain, 443 CC0 and 6,110 CC BY or BY-SA. The audit found no missing attribution links. Another 314 entries intentionally use the local article design, including 38 whose sampled thumbnails exceeded 1 MB. All 11,379 article layouts were tested at a 210-pixel card width. The review includes 112 replacement image choices. Rerun the audit against the compiled catalog to detect future changes.

### Master spreadsheet

`node scripts/atlas-master.mjs --out .context/master.json` exports the card rows and checklists from the integrated game. It does not write to Google Sheets. The master was reconciled by card ID and by shelf plus checklist name. The append filled 164 older portrait gaps, 11,379 new subjects and 232 missing checklists. The original rows retain historical values and editorial notes. Each new Open Stacks subject has a Wikipedia link and the source list, section, article and revision IDs, and November 2026 readership in a note. Recheck the export before each future append.

Run from the checkout root with Node 24 and Python 3. The pinned selection is sufficient for an offline rebuild.

```sh
node scripts/atlas-import.mjs --check
node scripts/atlas-commerce.mjs --check
python3 -B scripts/atlas-source/test_fetch.py
```

Omit `--check` to regenerate the catalog, prices, sealed pack metadata and additive market SQL. Select and register [cover photographs](wikitcg-art-inventory.md) before adding new editions. Run `node scripts/photo-wrappers.mjs` for the covers and offline asset list. With the acquisition cache next to the checkout, verify the selection against the original candidate pool.

```sh
python3 -B scripts/atlas-source/verify.py ../atlas-sources
node scripts/atlas-import.mjs --source ../atlas-sources --check
```

The original pilot was built with `--source ../atlas-sources --pilot` before the rest of the catalog was added. The importer refuses to replace the installed full release with a subset. The Open Stacks tests reconstruct the pilot in memory and compare it to the final first volume.

## Local verification

The save capacity test uses one real catalog entry per subject, purchased and earned duplicates, multiple finishes, story text and pins across the catalog. Reload and backup import compare the expanded state including every print, pocket and reward.

| Synthetic case | Result |
| --- | ---: |
| One copy per unique subject, compact | 1,260,185 characters |
| 45,470 seeded copies and 40,656 filed pockets, expanded | 7,149,976 characters |
| Same inventory, compact | 2,118,969 characters |
| Exported backup | 2,826,783 characters |
| Nested account write | 2,224,111 bytes |

The first mobile pilot purchase restored all seven Night Tracks prints after reload and again after adding the other volumes. A second purchase in The Deep Sky brought the collected total to 14. The 160-pack test mounts, buys and opens every booster and restores all 1,120 purchased prints with their original serial, grade and source. The original pilot verification also exercised offline reload. The integrated release checks the entire service worker manifest and records its content digest on the build host.

The integrated run passed 313 Node tests and four Python tests, including compact Friends, Archives drafts, progression, Owl and numbered and monthly prints. The static build included all 160 valid wrapper SVGs. The generated catalog script is 1,573,485 bytes, about 640 KB gzipped. On a local Chromium run with 45,484 prints, exporting the backup took about 155 ms and a save about 175 ms. These measurements used desktop hardware and emulated viewport widths from 320 to 1,280 pixels. They do not predict physical phone performance.

```sh
node --test tests/odd-atlas-*.test.js \
  tests/wikitcg-{compact-exchange,friend-trades,workshop-exchange,social,atlas-commerce,discovery-gateway,social-wire,owl,twelve,progression,card-renderers,archive-navigation}.test.js \
  tests/odd-atlas-{cross-device,feedback,final-hunt,final-pull,issued-print,night-books,night-bounties,night-club,night-discovery,night-invite,night-packs,night-referrals,night-reply,night-room,night-spacewalk,race-duel,save-recovery}.cjs
npm run build
git diff --check
```

Local evidence is in `.context/open-stacks/`. The test commands use shell brace expansion.

## Staging and release checks

- A disposable account on the hosted preview save service upgraded a v9 fixture and carried 45,470 copies, 40,655 filed placements and 5,678 purchased copies in 2,118,926 characters. A second session restored the exact state. The first opened a pack, the second unfiled a copy and both saw the edits. A stale PUT preserved both copies and an exportable recovery record. The synthetic collection was cleared and both sessions were signed out.
- That test used the current local gateway and exchange packet handler. The older shared preview exchange lacks the new Friends implementation. Separate disposable PostgreSQL 16 tests compared 14 privacy and trade results with the original RPC. Packing the projection reduced the largest request from 5.95 MB to 3.42 MB. A full 45,477-print profile used about 1.73 MB over the app transport. The profile is compressed only after privacy filtering.
- The staging database grew from 10,000 to 21,379 market entries. A second application left prices unchanged, including an intentional override. The historical difference of 498 missing legacy price entries is outside this expansion.
- Run `node scripts/atlas-edge.mjs`, then `deno check --no-lock .context/exchange/index.ts`. Upload exactly the files in `.context/exchange-manifest.json`. The packaged reader must be the same codec as the client. The disconnected Deno fixture covers the old reader, upgrade, large save, stale and oversized writes and interrupted listing replay.
- Apply the additive market and service-only Friends migrations, then publish and verify the compatible exchange before publishing the client. Retain the existing gateway authentication and signing key. After any v10 write, keep the v10 reader and downgrade guard during rollback. Disable the new catalog separately if necessary. Never restore a version that cannot read an existing collection.
