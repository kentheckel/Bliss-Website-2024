"""Publish fixed collecting decks in the catalog SQLite database.

Each JSON manifest is {deck_id, version, title, cards}. Cards is an ordered
array of stable game card IDs, including IDs from editions published before
Wikidata identities were available. Publish a new integer version for changes.
"""

import argparse
import json
import sqlite3
import sys


def identifier(value):
    if not isinstance(value, str) or not value.strip() or value != value.strip():
        raise ValueError("Expected a non-empty identifier with no outer whitespace")
    return value


def initialize(db):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS published_decks (
            deck_id TEXT NOT NULL,
            version INTEGER NOT NULL CHECK (version > 0),
            manifest TEXT NOT NULL,
            PRIMARY KEY (deck_id, version)
        ) WITHOUT ROWID;
        CREATE TABLE IF NOT EXISTS game_card_subjects (
            game_card_id TEXT PRIMARY KEY,
            subject_reference TEXT NOT NULL
        ) WITHOUT ROWID;
        CREATE TRIGGER IF NOT EXISTS published_decks_no_replacement
        BEFORE INSERT ON published_decks
        WHEN EXISTS (SELECT 1 FROM published_decks
                     WHERE deck_id=NEW.deck_id AND version=NEW.version AND manifest<>NEW.manifest)
        BEGIN
            SELECT RAISE(ABORT, 'Publish changes as a new deck version');
        END;
        CREATE TRIGGER IF NOT EXISTS published_decks_no_update
        BEFORE UPDATE ON published_decks BEGIN
            SELECT RAISE(ABORT, 'Published deck versions are immutable');
        END;
        CREATE TRIGGER IF NOT EXISTS published_decks_no_delete
        BEFORE DELETE ON published_decks BEGIN
            SELECT RAISE(ABORT, 'Published deck versions are immutable');
        END;
    """)


def publish(db, manifest):
    if not isinstance(manifest, dict) or set(manifest) != {"deck_id", "version", "title", "cards"}:
        raise ValueError("Expected deck_id, version, title and cards")
    deck_id = identifier(manifest["deck_id"])
    identifier(manifest["title"])
    version = manifest["version"]
    if type(version) is not int or not 1 <= version <= 2**63 - 1:
        raise ValueError("Expected a positive integer version")
    cards = manifest["cards"]
    if not isinstance(cards, list) or not cards:
        raise ValueError("Expected at least one card ID")
    if len({identifier(card) for card in cards}) != len(cards):
        raise ValueError("A deck contains duplicate card IDs")

    content = json.dumps(manifest, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    try:
        db.execute("""INSERT INTO published_decks VALUES (?, ?, ?)
                      ON CONFLICT(deck_id, version) DO NOTHING""", (deck_id, version, content))
    except sqlite3.IntegrityError as error:
        raise ValueError(str(error)) from error


def link(db, card_id, subject_reference):
    params = identifier(card_id), identifier(subject_reference)
    db.execute("""INSERT INTO game_card_subjects VALUES (?, ?)
                  ON CONFLICT(game_card_id) DO NOTHING""", params)
    existing, = db.execute("SELECT subject_reference FROM game_card_subjects WHERE game_card_id=?",
                           (card_id,)).fetchone()
    if existing != subject_reference:
        raise ValueError("This game card already points to a different subject reference")


def resolve(db, card_id):
    row = db.execute("SELECT subject_reference FROM game_card_subjects WHERE game_card_id=?",
                     (card_id,)).fetchone()
    if row is None:
        return None
    reference, = row
    if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='subject_aliases'").fetchone():
        canonical = db.execute("SELECT subject_id FROM subject_aliases WHERE alias=?",
                               (reference,)).fetchone()
        if canonical:
            return canonical[0]
    return reference


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("database")
    commands = parser.add_subparsers(dest="operation", required=True)
    commands.add_parser("publish").add_argument("manifest")
    show = commands.add_parser("show")
    show.add_argument("deck_id")
    show.add_argument("version", type=int)
    associate = commands.add_parser("link")
    associate.add_argument("card_id")
    associate.add_argument("subject_reference")
    commands.add_parser("resolve").add_argument("card_id")
    args = parser.parse_args()
    db = sqlite3.connect(args.database)
    try:
        initialize(db)
        if args.operation == "publish":
            with open(args.manifest, encoding="utf-8") as source:
                publish(db, json.load(source))
        elif args.operation == "link":
            link(db, args.card_id, args.subject_reference)
        elif args.operation == "resolve":
            subject = resolve(db, args.card_id)
            if subject is None:
                raise ValueError("No subject link for this game card")
            print(subject)
        else:
            row = db.execute("SELECT manifest FROM published_decks WHERE deck_id=? AND version=?",
                             (args.deck_id, args.version)).fetchone()
            if row is None:
                raise ValueError("Unknown deck version")
            print(row[0])
        db.commit()
    finally:
        db.close()


if __name__ == "__main__":
    try:
        main()
    except (ValueError, sqlite3.Error, OSError) as exc:
        sys.exit(str(exc))
