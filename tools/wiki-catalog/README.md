# Wikipedia article catalog

This offline tool builds a searchable SQLite catalog from normalized article records. It uses only Python 3.9+ and its standard library. Keep the database outside the static website. The game can use its existing card IDs while a future catalog service resolves linked subjects through this index.

Prepare UTF-8 JSON Lines from a verified source snapshot, in snapshot order. Each object represents a current article and carries its Wikipedia language key, permanent local page ID, title, and optional Wikidata item. Exclude redirects and non-article pages during normalization.

```
{"language":"en","page_id":123,"title":"Example","qid":"Q123"}
```

The example uses synthetic IDs. Run from this directory.

```sh
python3 catalog.py /tmp/articles.sqlite import snapshot.jsonl
python3 catalog.py /tmp/articles.sqlite list en --limit 50
python3 catalog.py /tmp/articles.sqlite subject Q123
```

The list command returns a continuation in `next_after`. Pass it as `--after` for the next page. A null cursor means the language is exhausted. Exact title lookups use the `articles(language, title, page_id)` index. Missing rows in an incremental import do not delete existing records.

Imports stream input line by line and commit each file atomically. For a large snapshot, import bounded source batches to keep transaction journals manageable. Rerunning a batch updates the same rows. Renames keep their page identity. A page without a Wikidata item starts with a stable `wiki:LANG:PAGE_ID` identity. A later Wikidata link joins its language editions and keeps previously returned identities resolvable through `subject_aliases`. A change between two known Wikidata items stops the batch for editorial review. This index concerns subject identity and language editions; pack odds, player inventory, and released deck membership are independent game records.

## Existing game and local API

Seed the existing game identities and frozen deck checklists before starting the read-only service. The first command works offline from the included verified snapshot. The second accepts the existing 10,000-subject export. Entries awaiting page-ID verification stay in the subject index and the review queue.

```sh
python3 legacy_seed.py /tmp/articles.sqlite
python3 seed_manifest.py /tmp/articles.sqlite /path/to/Odd-Atlas-10000-Subjects.csv
python3 freeze_manifest.py /tmp/articles.sqlite /path/to/Odd-Atlas-10000-Subjects.csv --version 1
python3 serve.py /tmp/articles.sqlite
```

Reusing a release version requires identical deck membership. CSV decks and original game sets have separate IDs. Run the regression suite with `python3 -m unittest discover -v` from this directory.

The HTTP reader binds to the loopback interface. Example requests:

- `/articles?language=en&limit=40` returns a page and its continuation cursor.
- `/articles?language=en&title=Luna%20moth` uses the indexed exact title.
- `/card?id=cube` resolves the legacy binder ID for Rubik’s Cube.
- `/subject?id=Q47043` lists known article editions for that subject.
- `/deck?id=after-dark&version=1` returns a fixed checklist keyed by original game IDs.

For a local Wikimedia pages-articles dump, use this sequence so parsing must finish before import begins. Provide Wikidata links through a subsequent normalized import when available.

```sh
python3 dump_articles.py enwiki-pages-articles.xml.bz2 --language en > en-articles.jsonl &&
python3 catalog.py /tmp/articles.sqlite import en-articles.jsonl
```

## Production handoff

Keep the indexed catalog outside the static asset bundle. Before switching the release candidate, deploy a persistent read service, compare old and new pack eligibility by ID, and test a copied player save for ownership, floats and completed decks. Switch the article index to paged reads first. Persist published pack pools and odds by edition before moving pack openings. The index can contain articles ahead of gameplay release. To make one collectible, assign an acquisition route, a popularity-based tier using that language's readership, and an approved image or standard text face. Replay renames, redirects, merges and removals against a staged snapshot before replacing a production index.
