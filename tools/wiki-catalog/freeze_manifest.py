"""Publish all subject-level decks from a WikiGacha CSV under the atlas-csv namespace."""
import argparse
import collections
import contextlib
import csv
import hashlib
import json
import re
import sqlite3
import sys
from urllib.parse import quote

import releases
from seed_manifest import QID


def deck_id(title):
    return "atlas-csv:" + quote(title, safe="")


def freeze(db, stream, version):
    if type(version) is not int or not 1 <= version < 2**63:
        raise ValueError("Expected a positive integer release version")
    reader = csv.DictReader(stream)
    if not {QID, "Collecting decks"}.issubset(reader.fieldnames or []):
        raise ValueError("Missing Wikidata ID or Collecting decks column")
    decks = collections.defaultdict(list)
    subjects = set()
    for row in reader:
        qid = row[QID]
        if not qid or not re.fullmatch(r"Q[1-9][0-9]*", qid) or qid in subjects:
            raise ValueError(f"Invalid or duplicate Wikidata ID on line {reader.line_num}")
        names = (row["Collecting decks"] or "").split(" | ")
        if any(not name or name != name.strip() for name in names) or len(set(names)) != len(names):
            raise ValueError(f"Invalid deck membership on line {reader.line_num}")
        subjects.add(qid)
        for name in names:
            decks[name].append(qid)
    if not decks:
        raise ValueError("No collecting decks in manifest")
    releases.initialize(db)
    with db:
        db.execute("BEGIN IMMEDIATE")
        db.execute("""CREATE TABLE IF NOT EXISTS atlas_csv_releases (
            version INTEGER PRIMARY KEY, digest TEXT NOT NULL
        )""")
        digest = hashlib.sha256()
        for title, cards in sorted(decks.items()):
            key = deck_id(title)
            manifest = {"deck_id": key, "version": version, "title": title,
                        "cards": sorted(cards, key=lambda q: int(q[1:]))}
            content = json.dumps(manifest, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
            digest.update(content.encode("utf-8") + b"\n")
            db.execute("""INSERT INTO published_decks VALUES(?, ?, ?)
                          ON CONFLICT(deck_id, version) DO NOTHING""", (key, version, content))
        signature = digest.hexdigest()
        db.execute("INSERT OR IGNORE INTO atlas_csv_releases VALUES(?, ?)", (version, signature))
        existing, = db.execute("SELECT digest FROM atlas_csv_releases WHERE version=?", (version,)).fetchone()
        if existing != signature:
            raise ValueError("Publish the changed deck collection as a new version")
    return {"version": version, "decks": len(decks), "subjects": len(subjects)}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("database")
    cli.add_argument("manifest")
    cli.add_argument("--version", type=int, required=True)
    args = cli.parse_args()
    with contextlib.closing(sqlite3.connect(args.database, timeout=30)) as db, open(
        args.manifest, encoding="utf-8-sig", newline=""
    ) as stream:
        print(json.dumps(freeze(db, stream, args.version)))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, sqlite3.Error) as exc:
        sys.exit(str(exc))
