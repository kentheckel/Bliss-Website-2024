# Open Stacks source records

The release input is `selected.jsonl`. It preserves article and list revisions, canonical English Wikipedia titles, page IDs, Wikidata IDs, short descriptions, image hints, section paths and readership. The first six packs use the order in `pilot.json`. Run these commands from the repository root to check the pinned data without contacting Wikimedia or accessing a player save.

```sh
python3 -B scripts/atlas-source/test_fetch.py
node scripts/atlas-import.mjs --check
```

## Evidence and attribution

[English Wikipedia contributors](https://en.wikipedia.org/wiki/Wikipedia:Vital_articles/Level_5) maintain the Level 5 lists. For a row, open `https://en.wikipedia.org/?oldid=LIST_REVISION` using its `listRevision` to see the source grouping. Substitute its `revision` to inspect the article at acquisition. The stable link `https://en.wikipedia.org/?curid=PAGE_ID` follows title changes and provides the article history. The [Wikidata item](https://www.wikidata.org/) uses the row’s `qid`.

The short descriptions from English Wikipedia and the adapted list groupings are credited to Wikipedia contributors under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The game selects, regroups and reorders entries. Wikidata structured data is available under [CC0](https://www.wikidata.org/wiki/Wikidata:Licensing).

The Wikimedia [Action API](https://en.wikipedia.org/w/api.php) supplied the daily `pageviews` and `pageprops`, `description`, `info` and free `pageimages` metadata. The pinned release sums 30 complete UTC dates, November 1–30, 2026. Rows with missing days, redirects, disambiguations or missing identifiers and descriptions are ineligible.

A filename is a lookup hint. The game checks the current Commons file license and host before display, links the file’s credit and license, and has a local illustration fallback. The five replacements in `pilot-art.json` are selected from the corresponding articles’ image lists, except for the stag beetle, which uses the [second Wikidata P18 image](https://www.wikidata.org/wiki/Q208786#P18). The release contains no downloaded Commons binaries from this acquisition.

## Gathering candidates

Use Python 3.9 or later. The public data fetcher uses the standard library. Choose a fresh scratch directory per snapshot. The API exposes a rolling 60-day window. For a future edition, supply a first day with 30 complete dates still available and update the importer, evidence check and release labels before issuing a new selection. The original scratch cache includes compressed page metadata and source-list revisions. These commands reproduce the November pool and check the pinned selection.

```sh
python3 -B scripts/atlas-source/fetch.py ../atlas-sources --offline
python3 -B scripts/atlas-source/fetch.py ../atlas-sources --offline --extra-animals
python3 -B scripts/atlas-source/verify.py ../atlas-sources
```

The last command compares every selected identity, revision, description, source section, original image hint and daily readership sum against the cached responses. This evidence check uses the original acquisition directory. The pinned build and the offline unit tests work without it. The original pool held 17,743 distinct Wikidata items across 38 topics, with 532,290 daily values before excluding legacy cards.

For fresh acquisition omit `--offline` and supply the same `--start YYYY-MM-DD` to both `fetch.py` commands. The program spaces API requests, honors throttling and caches completed batches. Repeat an interrupted command with the same folder. It stages the new JSON Lines files and replaces each output only after verification. The primary pass samples at most 500 titles per topic across sections. The supplementary animal pass adds up to 500 candidates for the natural history pilot.

## Artwork eligibility

Run `node scripts/atlas-source/licenses.mjs ../atlas-sources --fetch` to look up missing public Commons metadata using the project's isolated gstack browser. It needs Bun and gstack's browse installation. Omit `--fetch` to evaluate an existing cache offline. The command writes `commons-pass.json` in the scratch directory, an array of QIDs whose hints pass the game's license and source-host checks. It stores its checkpoints under `credits/`. If interrupted, rerun to resume. Membership means a metadata check passed at acquisition time. Image downloads, successful rendering and future availability are separate concerns.

## Identity checks and selection

`legacy.json` records 164 portrait identities that lack Wikidata IDs in the legacy game and three additional known redirects whose current targets changed Wikidata IDs. Run `python3 -B scripts/atlas-source/legacy.py` to refresh from public titles when reviewing a future selection. Review renamed or newly ambiguous pages before accepting changes. This lookup excludes duplicates and never remaps an owned card.

`node scripts/atlas-import.mjs --source ../atlas-sources` selects candidates and rebuilds the release locally. Inspect the diff and run the offline checks after an intentional change.

## Display review

`art-choices.json` maps a reviewed Wikidata ID to a replacement filename or an empty string for local illustration only. This override affects presentation after the release has been selected. Keep the pinned selection and the initial pilot hints unchanged.

Use `node scripts/atlas-source/verify-art.mjs ../atlas-sources --fetch --fallbacks` to check current file metadata and image decodes in gstack. Use `--fetch --retry` to retry temporary failures. Without either flag the verifier reads cached metadata and results. Check `art-qa/summary.json` for missing or pending files and credit links. Inspect any ambiguous credits before publishing.
