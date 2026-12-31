#!/usr/bin/env python3
"""Compare a frozen selection to the raw Wikimedia cache. Offline and read-only."""
import argparse
import datetime
import gzip
import json
from pathlib import Path

import fetch


def verify(folder, selected):
    fetch.offline = True
    month = json.loads((folder / "snapshot.json").read_text())
    if month != {"start": "2026-11-01", "end": "2026-11-30"}:
        raise ValueError("Unexpected readership period")
    days = [str(datetime.date(2026, 11, day)) for day in range(1, 31)]
    records = [json.loads(line) for line in selected.read_text(encoding="utf-8").splitlines()]
    for key in ("title", "pageId", "qid"):
        if not records or len({r[key] for r in records}) != len(records):
            raise ValueError("Missing or duplicate " + key)
    membership = {(name, meta["source"]): meta for page in fetch.lists(folder)
                  for name, meta in fetch.articles(page)}
    pending = {r["title"]: r for r in records}
    for path in sorted(folder.glob("pages-*.json.gz")):
        for title, page in json.loads(gzip.decompress(path.read_bytes())).items():
            if title not in pending:
                continue
            row = pending.pop(title)
            props = page["pageprops"]
            if page["ns"] or "redirect" in page or "missing" in page or "disambiguation" in props:
                raise ValueError("Invalid page: " + title)
            counts = [page["pageviews"][date] for date in days]
            if any(type(v) is not int or v < 0 for v in counts):
                raise ValueError("Incomplete pageviews: " + title)
            expected = dict(membership[(title, row["source"])], title=page["title"],
                            qid=props["wikibase_item"], pageId=page["pageid"], revision=page["lastrevid"],
                            views=sum(counts), filename=page.get("pageimage", ""),
                            summary=page["description"].strip(), descriptionSource=page["descriptionsource"])
            for key, value in expected.items():
                if row.get(key) != value:
                    raise ValueError(f"{title} does not match cached {key}")
    if pending:
        raise ValueError("Missing evidence for " + str(len(pending)) + " articles")
    print("Verified", len(records), "article identities, descriptions, source sections and image hints,",
          len(days) * len(records), "daily readership counts")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder", type=Path, help="original scratch folder with raw responses")
    verify(cli.parse_args().folder, Path(__file__).with_name("selected.jsonl"))
