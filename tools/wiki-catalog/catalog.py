"""Import and query an article catalog without loading it into client memory."""
import argparse
import contextlib
import json
import re
import sqlite3
import sys


SCHEMA = """
CREATE TABLE IF NOT EXISTS subjects (
    id TEXT PRIMARY KEY NOT NULL,
    qid TEXT UNIQUE
);
CREATE TABLE IF NOT EXISTS subject_aliases (
    alias TEXT PRIMARY KEY NOT NULL,
    subject_id TEXT NOT NULL REFERENCES subjects(id)
);
CREATE INDEX IF NOT EXISTS aliases_by_subject ON subject_aliases(subject_id);
CREATE TABLE IF NOT EXISTS articles (
    language TEXT NOT NULL,
    page_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    subject_id TEXT NOT NULL REFERENCES subjects(id),
    PRIMARY KEY(language, page_id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS articles_by_subject ON articles(subject_id);
CREATE INDEX IF NOT EXISTS articles_by_title ON articles(language, title, page_id);
"""


def connect(filename):
    db = sqlite3.connect(filename, timeout=30)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    db.executescript(SCHEMA)
    return db


def resolve_subject(db, identifier):
    row = db.execute("SELECT subject_id FROM subject_aliases WHERE alias = ?",
                     (identifier,)).fetchone()
    return row[0] if row else None


def upsert_article(db, record):
    if not isinstance(record, dict):
        raise ValueError("expected an object")
    language, page_id, title = (record.get(k) for k in ("language", "page_id", "title"))
    qid = record.get("qid")
    if not isinstance(language, str) or not re.fullmatch(r"[a-z][a-z0-9-]*", language):
        raise ValueError("invalid language key")
    if type(page_id) is not int or not 0 < page_id < 2**63:
        raise ValueError("invalid page_id")
    if not isinstance(title, str) or not title.strip():
        raise ValueError("missing article title")
    if qid is not None and (not isinstance(qid, str) or not re.fullmatch(r"Q[1-9][0-9]*", qid)):
        raise ValueError("invalid qid")

    page_key = f"wiki:{language}:{page_id}"
    page_subject = resolve_subject(db, page_key)
    linked_subject = resolve_subject(db, qid) if qid else None
    subject = linked_subject or page_subject or qid or page_key
    if page_subject and qid:
        old_qid = db.execute("SELECT qid FROM subjects WHERE id = ?", (page_subject,)).fetchone()[0]
        if old_qid and old_qid != qid:
            raise ValueError(f"{page_key} already has {old_qid}; review identity change to {qid}")
    if linked_subject and page_subject and linked_subject != page_subject:
        # Both the old binder ID and its page key continue resolving after reconciliation.
        for table in ("articles", "subject_aliases"):
            db.execute(f"UPDATE {table} SET subject_id = ? WHERE subject_id = ?", (subject, page_subject))
        db.execute("DELETE FROM subjects WHERE id = ?", (page_subject,))
    db.execute("""INSERT INTO subjects(id, qid) VALUES(?, ?)
                  ON CONFLICT(id) DO UPDATE SET qid = COALESCE(excluded.qid, subjects.qid)""",
               (subject, qid))
    for alias in {page_key, qid} - {None}:
        db.execute("INSERT OR IGNORE INTO subject_aliases(alias, subject_id) VALUES(?, ?)", (alias, subject))
    db.execute("""INSERT INTO articles(language, page_id, title, subject_id) VALUES(?, ?, ?, ?)
                  ON CONFLICT(language, page_id) DO UPDATE SET
                    title = excluded.title, subject_id = excluded.subject_id""",
               (language, page_id, title, subject))


def import_rows(db, stream):
    count = 0
    with db:
        db.execute("BEGIN IMMEDIATE")
        for line_no, line in enumerate(stream, 1):
            if not line.strip():
                continue
            try:
                upsert_article(db, json.loads(line))
            except (ValueError, sqlite3.IntegrityError) as err:
                raise ValueError(f"line {line_no}: {err}") from err
            count += 1
    return count


def list_articles(db, language, after=0, limit=50):
    if not 1 <= limit <= 200 or after < 0:
        raise ValueError("limit must be 1–200 and after must be nonnegative")
    rows = db.execute("""SELECT * FROM articles WHERE language = ? AND page_id > ?
                         ORDER BY page_id LIMIT ?""", (language, after, limit + 1)).fetchall()
    return {"articles": [dict(row) for row in rows[:limit]],
            "next_after": rows[limit - 1]["page_id"] if len(rows) > limit else None}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("database")
    commands = cli.add_subparsers(dest="command", required=True)
    ingest = commands.add_parser("import")
    ingest.add_argument("file", nargs="?", default="-")
    browse = commands.add_parser("list")
    browse.add_argument("language")
    browse.add_argument("--after", type=int, default=0)
    browse.add_argument("--limit", type=int, default=50)
    lookup = commands.add_parser("subject")
    lookup.add_argument("id")
    args = cli.parse_args()
    with contextlib.closing(connect(args.database)) as db:
        if args.command == "import":
            stream = contextlib.nullcontext(sys.stdin) if args.file == "-" else open(args.file, encoding="utf-8")
            with stream as records:
                result = {"rows_processed": import_rows(db, records)}
        elif args.command == "list":
            result = list_articles(db, args.language, args.after, args.limit)
        else:
            subject = resolve_subject(db, args.id)
            if not subject:
                raise ValueError(f"unknown subject {args.id}")
            rows = db.execute("SELECT * FROM articles WHERE subject_id = ? ORDER BY language, page_id", (subject,))
            result = {"id": subject, "articles": [dict(row) for row in rows]}
        print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, sqlite3.Error) as error:
        sys.exit(str(error))
