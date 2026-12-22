"""Seed the article index from Odd-Atlas-10000-Subjects.csv.

Usage: python3 seed_manifest.py DATABASE Odd-Atlas-10000-Subjects.csv
"""
import argparse
import contextlib
import csv
import json
import re
import sqlite3
import sys

from catalog import connect, resolve_subject, upsert_article


QID = "Wikidata ID"
TITLE = "English Wikipedia subject"
PAGE_ID = "English Wikipedia page ID if refreshed"


def seed_manifest(db, stream):
    rows = csv.DictReader(stream)
    if not {QID, TITLE, PAGE_ID}.issubset(rows.fieldnames or ()):
        raise ValueError("Missing subject, Wikidata ID or refreshed page ID column")
    counts = {"subjects_read": 0, "with_page_id": 0, "without_page_id": 0}
    with db:
        db.execute("BEGIN IMMEDIATE")
        db.execute("""CREATE TABLE IF NOT EXISTS manifest_sources (
            qid TEXT NOT NULL REFERENCES subject_aliases(alias),
            language TEXT NOT NULL,
            source_title TEXT NOT NULL,
            PRIMARY KEY(qid, language, source_title)
        ) WITHOUT ROWID""")
        db.execute("""CREATE VIEW IF NOT EXISTS unresolved_manifest_sources AS
            SELECT m.* FROM manifest_sources m
            JOIN subject_aliases a ON a.alias=m.qid
            WHERE NOT EXISTS (SELECT 1 FROM articles p
                WHERE p.subject_id=a.subject_id AND p.language=m.language)""")
        for row in rows:
            try:
                qid, title, page = (row[k] for k in (QID, TITLE, PAGE_ID))
                if not qid or not re.fullmatch(r"Q[1-9][0-9]*", qid):
                    raise ValueError("Invalid Wikidata ID")
                if not title or not title.strip() or page is None:
                    raise ValueError("Incomplete subject row")
                if page:
                    if not re.fullmatch(r"[1-9][0-9]*", page) or int(page) >= 2**63:
                        raise ValueError("Invalid refreshed page ID")
                    current = db.execute("SELECT title FROM articles WHERE language='en' AND page_id=?",
                                         (int(page),)).fetchone()
                    # A later page move may have updated this title since the manifest.
                    upsert_article(db, {"language": "en", "page_id": int(page),
                                        "title": current[0] if current else title, "qid": qid})
                    counts["with_page_id"] += 1
                else:
                    if not resolve_subject(db, qid):
                        db.execute("INSERT INTO subjects(id, qid) VALUES(?, ?)", (qid, qid))
                        db.execute("INSERT INTO subject_aliases(alias, subject_id) VALUES(?, ?)",
                                   (qid, qid))
                    counts["without_page_id"] += 1
                db.execute("INSERT OR IGNORE INTO manifest_sources VALUES(?, 'en', ?)", (qid, title))
                counts["subjects_read"] += 1
            except (ValueError, sqlite3.IntegrityError) as exc:
                raise ValueError(f"manifest line {rows.line_num}: {exc}") from exc
    return counts


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("database")
    cli.add_argument("manifest")
    args = cli.parse_args()
    with contextlib.closing(connect(args.database)) as db, open(
        args.manifest, encoding="utf-8-sig", newline=""
    ) as stream:
        print(json.dumps(seed_manifest(db, stream)))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, sqlite3.Error, OSError) as exc:
        sys.exit(str(exc))
