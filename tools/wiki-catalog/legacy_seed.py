"""Install verified article identities and immutable sets from the 59-card release."""

import argparse
import contextlib
import json
from pathlib import Path

import catalog
import releases


def seed(db):
    data = json.loads(Path(__file__).with_name("legacy-v1.json").read_text(encoding="utf-8"))
    releases.initialize(db)
    with db:
        db.execute("BEGIN IMMEDIATE")
        for card in data["cards"]:
            # The release snapshot may have an older title than an imported dump.
            existing = db.execute("SELECT title FROM articles WHERE language=? AND page_id=?",
                                  (card["language"], card["page_id"])).fetchone()
            article = dict(card, title=existing["title"]) if existing else card
            catalog.upsert_article(db, article)
            releases.link(db, card["game_card_id"], card["qid"])
        for deck in data["decks"]:
            releases.publish(db, deck)
    return {"cards": len(data["cards"]), "sets": len(data["decks"])}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("database")
    args = parser.parse_args()
    with contextlib.closing(catalog.connect(args.database)) as connection:
        print(json.dumps(seed(connection)))
