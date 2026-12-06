"""Convert a local Wikimedia pages-articles XML dump to the catalog JSONL format."""

import argparse
import bz2
import gzip
import json
import re
import sys
from contextlib import nullcontext
from pathlib import Path
from xml.parsers import expat


def convert(source, output, language):
    """Read a binary stream without retaining revision text or completed pages."""
    if not re.fullmatch(r"[a-z][a-z0-9]*(?:-[a-z0-9]+)*", language):
        raise ValueError("expected a lowercase Wikipedia language edition code")
    parser = expat.ParserCreate(namespace_separator="|")
    path = []
    page = None
    field = None
    fragments = []

    def start(name, attrs):
        nonlocal page, field
        name = name.rsplit("|", 1)[-1]
        path.append(name)
        if len(path) == 1 and name != "mediawiki":
            raise ValueError("expected a Wikimedia XML dump with a mediawiki root")
        if path == ["mediawiki", "page"]:
            page = {}
        elif page is not None and len(path) == 3:
            if name in ("title", "ns", "id"):
                field = name
                fragments.clear()
            elif name == "redirect":
                page["redirect"] = True

    def end(name):
        nonlocal page, field
        if field and len(path) == 3:
            page[field] = "".join(fragments)
            fragments.clear()
            field = None
        if path == ["mediawiki", "page"]:
            if page.get("ns") == "0" and not page.get("redirect"):
                title = page.get("title")
                page_id = int(page.get("id", "0"))
                if not title or page_id <= 0:
                    raise ValueError("main-namespace article lacks a title or page ID")
                row = {"language": language, "page_id": page_id, "title": title}
                output.write(json.dumps(row, ensure_ascii=False) + "\n")
            page = None
        path.pop()

    def characters(data):
        if field:
            fragments.append(data)

    parser.StartElementHandler = start
    parser.EndElementHandler = end
    parser.CharacterDataHandler = characters
    parser.ParseFile(source)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("dump", help="local .xml, .xml.gz or .xml.bz2 file, or - for plain XML on stdin")
    cli.add_argument("--language", required=True, help="Wikipedia edition code, e.g. en, ja, or simple")
    args = cli.parse_args()
    if args.dump == "-":
        stream = nullcontext(sys.stdin.buffer)
    else:
        path = Path(args.dump)
        opener = {".bz2": bz2.open, ".gz": gzip.open}.get(path.suffix, open)
        stream = opener(path, "rb")
    with stream as source:
        convert(source, sys.stdout, args.language)


if __name__ == "__main__":
    main()
