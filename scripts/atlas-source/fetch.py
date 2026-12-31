#!/usr/bin/env python3
"""Read public enwiki metadata and editor-curated Level 5 lists. No game writes."""
import argparse
import collections
import datetime
import gzip
import hashlib
import json
import pathlib
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

API = "https://en.wikipedia.org/w/api.php"
ROOT = "Wikipedia:Vital articles/Level 5/"
USER_AGENT = "WikiTCG-catalog-audit/1.0 (https://wikitcg.com/; offline data import)"
last_request = 0
offline = False


def request(**params):
    global last_request
    if offline:
        raise RuntimeError("Offline cache is missing a Wikipedia response")
    url = API + "?" + urllib.parse.urlencode(dict(
        action="query", format="json", formatversion=2, maxlag=5, **params))
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept-Encoding": "gzip"})
    for attempt in range(6):
        time.sleep(max(0, last_request + 1.12 - time.monotonic()))
        last_request = time.monotonic()
        delay = 5 * 2**attempt
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                raw = resp.read()
                data = json.loads(gzip.decompress(raw) if resp.headers.get("Content-Encoding") == "gzip" else raw)
            if "warnings" in data:
                raise ValueError(data["warnings"])
            if "error" not in data:
                return data
            if data["error"]["code"] not in ("maxlag", "ratelimited", "readonly"):
                raise ValueError(data["error"])
            print(data["error"]["code"], file=sys.stderr)
        except urllib.error.HTTPError as err:
            if err.code not in (429, 500, 502, 503, 504):
                raise
            print("API HTTP", err.code, file=sys.stderr)
            if err.headers.get("Retry-After", "").isdigit():
                delay = max(delay, int(err.headers["Retry-After"]))
        except (TimeoutError, urllib.error.URLError) as err:
            print("Connection failed", err, file=sys.stderr)
        time.sleep(delay)
    raise RuntimeError("Wikipedia unavailable after retries. Preserve cache and retry later.")


def write_json(path, data):
    tmp = path.with_suffix(".pending")
    tmp.write_text(json.dumps(data, ensure_ascii=False) + "\n", encoding="utf-8")
    tmp.replace(path)


def lists(folder):
    index = folder / "lists.json"
    if not index.exists():
        pages = request(list="allpages", apnamespace=4, apprefix=ROOT.split(":", 1)[1],
                        apfilterredir="nonredirects", aplimit=500)
        if "continue" in pages:
            raise ValueError("Unexpectedly many Level 5 pages. Check list structure.")
        write_json(index, pages["query"]["allpages"])
    for page in json.loads(index.read_text()):
        if page["title"].startswith(ROOT + "Article alerts"):
            continue
        cache = folder / f"list-{page['pageid']}.json"
        if not cache.exists():
            result = request(pageids=page["pageid"], prop="revisions", rvprop="content|ids", rvslots="main")
            write_json(cache, result["query"]["pages"][0])
        yield json.loads(cache.read_text())


def articles(page):
    revision = page["revisions"][0]
    text = revision["slots"]["main"]["content"]
    path = {}
    for line in text.splitlines():
        header = re.match(r"^(=+)\s*(.+?)\s*\1\s*$", line)
        if header:
            depth = len(header[1])
            path = {d: t for d, t in path.items() if d < depth}
            label = re.sub(r"\[\[(?:[^\]|]*\|)?([^\]]*)\]\]", r"\1", header[2])
            label = re.sub(r"</?span\b[^>]*>", "", label)
            path[depth] = label.replace("''", "").strip()
        elif line.startswith("#") and "Level " not in line:
            link = re.search(r"\[\[([^|\]#]+)", line)
            if not link or ":" in link[1] or link[1].startswith(("List of ", "Lists of ", "Outline of ")):
                continue
            section = " / ".join(title for depth, title in path.items() if depth > 1)
            yield link[1].replace("_", " ").strip(), dict(
                topic=page["title"].split("/")[-1], section=section, source=page["title"], listRevision=revision["revid"])


def candidates(folder, limit):
    """Round-robin sampling within each topic to cover small and large sections alike."""
    grouped = collections.defaultdict(lambda: collections.defaultdict(list))
    for page in lists(folder):
        for name, meta in articles(page):
            key = " / ".join(meta["section"].split(" / ")[:2])
            grouped[meta["topic"]][key].append((name, meta))
    priority = ["Animals", "Plants"]
    for topic in sorted(grouped, key=lambda t: (t not in priority, t)):
        groups = list(grouped[topic].values())
        # Stable sampling, independent of interpreter hash seed.
        for group in groups:
            group.sort(key=lambda item: hashlib.sha256(item[0].encode()).digest())
        size = 0
        while groups and size < limit:
            for group in groups:
                if size == limit:
                    break
                yield group.pop()
                size += 1
            groups = [group for group in groups if group]


def details(batch, folder):
    """Cache the API evidence. Only accept exact titles; redirects/missing pages stay out."""
    titles = "|".join(batch)
    cache = folder / ("pages-" + hashlib.sha256(titles.encode()).hexdigest()[:24] + ".json.gz")
    if cache.exists():
        return json.loads(gzip.decompress(cache.read_bytes()))
    pages = {}
    params = {}
    while True:
        data = request(titles=titles, prop="pageviews|pageimages|description|pageprops|info",
                       pvipdays=60, piprop="name", pilicense="free",
                       ppprop="wikibase_item|disambiguation", **params)
        for p in data["query"]["pages"]:
            pages.setdefault(p["title"], {}).update(p)
        if "continue" not in data:
            break
        params = data["continue"]
    tmp = cache.with_suffix(".tmp")
    tmp.write_bytes(gzip.compress(json.dumps(pages).encode()))
    tmp.replace(cache)
    return pages


def verified(batch, folder, dates):
    pages = details(batch, folder)
    if not any(dates[0] in p.get("pageviews", {}) and dates[-1] in p["pageviews"]
               for p in pages.values()):
        raise ValueError("Incomplete date range. Use a fresh directory and --start in the API's rolling window.")
    for name, page in pages.items():
        props = page.get("pageprops", {})
        qid = props.get("wikibase_item", "")
        summary = page.get("description", "").strip()
        counts = page.get("pageviews", {})
        if (name not in batch or page["ns"] != 0 or "redirect" in page or "missing" in page
                or "disambiguation" in props or not re.fullmatch(r"Q[1-9][0-9]*", qid)
                or not summary or "disambiguation" in summary.lower()
                or not all(type(counts.get(day)) is int and counts[day] >= 0 for day in dates)):
            continue
        yield dict(qid=qid, pageId=page["pageid"], title=name, summary=summary,
                   filename=page.get("pageimage", ""), views=sum(counts[day] for day in dates),
                   revision=page["lastrevid"], descriptionSource=page["descriptionsource"], **batch[name])


def main():
    global offline
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder", type=pathlib.Path, help="scratch folder for caches and articles.jsonl")
    cli.add_argument("--start", default="2026-11-01", help="first of 30 UTC dates in the API's rolling 60-day window")
    cli.add_argument("--per-topic", type=int, default=500)
    cli.add_argument("--offline", action="store_true", help="fail if any cached API response is missing")
    cli.add_argument("--extra-animals", action="store_true",
                     help="another 500 animal candidates for the pilot in animals.jsonl")
    args = cli.parse_args()
    offline = args.offline
    if args.per_topic < 1:
        cli.error("--per-topic must be positive")
    folder = args.folder
    folder.mkdir(exist_ok=True, parents=True)
    start = datetime.date.fromisoformat(args.start)
    days = [str(start + datetime.timedelta(days=d)) for d in range(30)]
    manifest = folder / "snapshot.json"
    interval = dict(start=days[0], end=days[-1])
    if manifest.exists() and json.loads(manifest.read_text()) != interval:
        cli.error("A different date interval needs a new cache directory")
    write_json(manifest, interval)
    records = dict(candidates(folder, args.per_topic))
    if args.extra_animals:
        extra = candidates(folder, args.per_topic + 500)
        records = {name: meta for name, meta in extra if meta["topic"] == "Animals" and name not in records}
    titles = list(records)
    print(len(titles), "candidate titles in snapshot", days[0], "to", days[-1], flush=True)
    seen = set()
    target = "animals.jsonl" if args.extra_animals else "articles.jsonl"
    staging = folder / (target + ".pending")
    with staging.open("w", encoding="utf-8") as out:
        for offset in range(0, len(titles), 50):
            batch = {t: records[t] for t in titles[offset:offset+50]}
            for row in verified(batch, folder, days):
                if row["qid"] not in seen:
                    out.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")
                    seen.add(row["qid"])
            out.flush()
            if offset % 500 == 0:
                print(offset, len(seen), records[titles[offset]]["topic"], flush=True)
    if not seen:
        raise ValueError("No eligible pages. Verify date range and list structure.")
    staging.replace(folder / target)
    print(len(seen), "eligible article records", flush=True)


if __name__ == "__main__":
    main()
