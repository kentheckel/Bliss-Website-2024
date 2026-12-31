# WikiTCG card artwork audit

> Historical results for the December 30 build. The current catalog uses licensed article images and a text layout when an image is unavailable. See [article prints and the 100-word brainstorm](article-prints.md) for the new behavior, sources and verification.

The December 30, 2026 local build covers all **10,000 original cards** and **1,333 expansion cards** in the article catalog. The original catalog had 1,256 gaps and the expansions had 190. Every card decoded an image with the offline path selected.

[Full audit by card](card-art-audit.csv) · [Tier 10 previews](card-art-preview.png) · [Category illustrations](category-art-preview.png)

## Results by displayed tier

The counts use the game’s annual readership tiers after loading all catalog sets. Tier 10 includes 87 original cards and 21 expansion cards. No IDs, pack pools, finishes, odds, tiers or saves were changed.

| Tier | Cards | Existing art | New local art | New Commons files | Category illustrations | Pending remote checks |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 108 | 101 | 7 | 0 | 0 | 0 |
| 9 | 325 | 309 | 5 | 11 | 0 | 0 |
| 8 | 646 | 596 | 0 | 37 | 13 | 0 |
| 7 | 867 | 789 | 0 | 46 | 32 | 0 |
| 6 | 1,096 | 992 | 0 | 70 | 34 | 0 |
| 5 | 1,313 | 1,188 | 0 | 66 | 59 | 0 |
| 4 | 1,820 | 1,601 | 0 | 122 | 97 | 0 |
| 3 | 1,713 | 1,493 | 0 | 103 | 117 | 5 |
| 2 | 1,673 | 1,418 | 0 | 109 | 146 | 4 |
| 1 | 1,772 | 1,400 | 0 | 109 | 263 | 13 |
| **All** | **11,333** | **9,887** | **12** | **673** | **761** | **22** |

The final column is a subset of the new Commons files. After retries, 651 of 673 additions decoded in Chromium. Wikimedia returned HTTP 429 for 21 lower-tier files and one request did not finish. These 22 retain their checked filenames and fall back to local illustrations on failure. Filter the CSV by **Retry pending** to find them.

## What the checks cover

The audit tested bundled artwork and looked up both existing filename hints and English Wikipedia’s free page image for each non-founder entry. It followed redirects and checked Commons metadata against the same license and host rules used by the game. A blank filename alone does not count as a gap. Of 1,446 gaps, 1,156 had no file and 290 had no eligible file. Alternative candidates came from the subject’s Wikidata statements and selected files in the article. No license rule was relaxed.

The browser decoded all 101 existing Tier 10 thumbnails and the seven new local images. Across all tiers, 9,724 existing remote files were checked by metadata only. The checks measure availability and decoding. They do not establish that every image is correctly captioned, well cropped or the best possible illustration. The previews show the game’s standard card renderer arranged for comparison.

The offline run set the browser’s online status to false and decoded the selected image for every catalog card. A separate guest test installed the service worker, verified the local art cache, exercised failed and delayed thumbnails, and exported PNGs. This covers the article catalog. The story rewards and field companions have their own local artwork.

## Artwork and credits

- Facebook uses [Facebook icon.svg](https://commons.wikimedia.org/wiki/File:Facebook_icon.svg) by ALFAA, listed as public domain on Commons. The local file is the 500 px thumbnail in WebP format.
- David Attenborough uses [David Attenborough 2019.jpg](https://commons.wikimedia.org/wiki/File:David_Attenborough_2019.jpg) by Nick.Thirteen, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The local JPEG is the Commons thumbnail, resized to 500 px wide. The Tier 10 preview includes this photograph.
- WikiTCG’s ten new SVG illustrations cover Artificial intelligence, Premier League, UEFA Champions League, Sex (plant pollination), Avatar (an imagined landscape), Academy Awards, National Football League, Greek alphabet, Spider-Man (a spiderweb over a skyline) and Anal sex (a medical symbol).
- The category illustrations use 24 designs with deterministic colors and details for each card. They are labeled as illustrations. The game still looks for a live image and can replace the design if a suitable photo becomes available. It also shows this design during slow loads, when offline or when a thumbnail fails. Visible art and credits update together. Shared PNGs use the same source rules.

## Repeat the audit

Run from the project root with Node 24, Bun and gstack browse installed. The default location for browse is `~/.agents/skills/gstack/browse/src`. Set `GSTACK_HOME_BROWSE` to the source directory for a different installation.

Start the local guest preview with `node scripts/art-preview.mjs`. It serves only on the loopback interface. In another terminal, run the following commands. Checkpoints make interrupted runs resumable. Use a fresh directory for a new audit, or add `--fresh` to repeat a decode pass.

```sh
folder=$(mktemp -d)
url=http://127.0.0.1:48981/games/odd-atlas/
node scripts/audit-art.mjs "$folder"
node scripts/proof-art.mjs "$folder" "$url" --offline
node scripts/proof-art.mjs "$folder" "$url"
node scripts/art-report.mjs "$folder" "$folder/report"
node --test tests/odd-atlas-art.cjs tests/odd-atlas-art.test.js tests/odd-atlas-illustrations.test.js tests/odd-atlas-campaign.test.js tests/odd-atlas-binder-sales.test.js
```

For a later retry, use `--slow` on the remote proof command and regenerate the report. Use `--new-only` to check newly added subjects without retrying previous failures. The report generator writes only to the requested directory. The audit leaves the game’s artwork choices intact. Review additional files before adding them to `games/odd-atlas/data/art-supplements.js`.
