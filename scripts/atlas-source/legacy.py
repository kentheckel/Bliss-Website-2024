#!/usr/bin/env python3
"""Resolve missing portrait QIDs and known redirects whose destination QID changed."""
import json
from pathlib import Path
import subprocess

from fetch import request

HERE = Path(__file__).resolve().parent


def lookup(titles):
    result = request(titles="|".join(titles), redirects=1, prop="pageprops",
                     ppprop="wikibase_item|disambiguation")["query"]
    aliases = {x["from"]: x["to"] for group in ("normalized", "redirects") for x in result.get(group, [])}
    pages = {page["title"]: page for page in result["pages"]}
    for title in titles:
        canonical = title
        for _ in range(10):
            if canonical not in aliases:
                break
            canonical = aliases[canonical]
        page = pages[canonical]
        if page["ns"] != 0 or "missing" in page or "disambiguation" in page.get("pageprops", {}):
            raise ValueError("Review the current enwiki target for " + title)
        yield dict(title=title, canonical=canonical, qid=page["pageprops"]["wikibase_item"],
                   pageId=page["pageid"])


if __name__ == "__main__":
    script = """
    import {loadAtlas} from './scripts/atlas-fixture.mjs';
    const game = loadAtlas();
    const old = game.ODD_CARDS.filter(c=>!c.qid && !c.atlas?.qid && !c.folio);
    console.log(JSON.stringify(old.map(c=>c.article)));
    """
    titles = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", script],
                                                cwd=HERE.parent.parent))
    # The historical card still belongs to its original ID. Exclude both identities
    # when a page moved to a different Wikidata item since the old import.
    titles.extend(["Mean", "Religious experience", "Goby"])
    entries = [row for i in range(0, len(titles), 50) for row in lookup(titles[i:i+50])]
    (HERE / "legacy.json").write_text("[\n" + ",\n".join(
        "  " + json.dumps(row, ensure_ascii=False, separators=(",", ":")) for row in entries) + "\n]\n")
    print(len(entries), "resolved", sum(row["title"] != row["canonical"] for row in entries), "renamed")
