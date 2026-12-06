"""Serve a local, read-only article index over HTTP."""
import argparse
import json
import re
import sqlite3
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from catalog import list_articles, resolve_subject
from releases import resolve


def lookup(db, path, args):
    if path == "/articles":
        language = args.get("language", "")
        if not re.fullmatch(r"[a-z][a-z0-9-]{0,32}", language):
            raise ValueError("Supply a Wikipedia language code.")
        limit = int(args.get("limit", "40"))
        after = int(args.get("after", "0"))
        if after >= 2**63 or after < 0 or not 1 <= limit <= 200:
            raise ValueError("Invalid cursor or page size.")
        if "title" in args:
            rows = db.execute("""SELECT * FROM articles WHERE language=? AND title=?
                              AND page_id>? ORDER BY page_id LIMIT ?""",
                              (language, args["title"], after, limit + 1)).fetchall()
            return 200, {"articles": [dict(r) for r in rows[:limit]],
                         "next_after": rows[limit-1]["page_id"] if len(rows)>limit else None}
        return 200, list_articles(db, language, after, limit)
    if path == "/deck":
        version = int(args.get("version", "0"))
        if not 1 <= version < 2**63:
            raise ValueError("Supply a positive deck version.")
        row = db.execute("SELECT manifest FROM published_decks WHERE deck_id=? AND version=?",
                         (args.get("id", ""), version)).fetchone()
        if row:
            return 200, json.loads(row[0])
    if path in ("/subject", "/card"):
        identifier = args.get("id", "")
        subject = resolve_subject(db, identifier)
        if not subject and path == "/card":
            subject = resolve(db, identifier)
        if subject:
            return 200, {"id": subject, "editions": [dict(r) for r in db.execute(
                "SELECT language,page_id,title FROM articles WHERE subject_id=? ORDER BY language,page_id",
                (subject,))]}
    return 404, {"error": "Unknown route or subject."}


def handler(database_uri):
    class CatalogRequest(BaseHTTPRequestHandler):
        def do_GET(self):
            request = urlsplit(self.path)
            try:
                params = parse_qs(request.query, keep_blank_values=True, max_num_fields=5)
                with closing(sqlite3.connect(database_uri, uri=True)) as db:
                    db.row_factory = sqlite3.Row
                    status, result = lookup(db, request.path, {k:v[-1] for k,v in params.items()})
            except ValueError as exc:
                status, result = 400, {"error": str(exc)}
            except sqlite3.Error:
                status, result = 503, {"error": "Catalog unavailable."}
            body = json.dumps(result, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
    return CatalogRequest


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("database", type=Path)
    parser.add_argument("--port", type=int, default=8765)
    options = parser.parse_args()
    db_uri = options.database.resolve(strict=True).as_uri() + "?mode=ro"
    with ThreadingHTTPServer(("127.0.0.1", options.port), handler(db_uri)) as server:
        server.serve_forever()
