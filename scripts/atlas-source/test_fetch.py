"""Offline source checks. Run with python3 -B scripts/atlas-source/test_fetch.py."""
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import fetch
import legacy


class SourceChecks(unittest.TestCase):
    def test_section_and_level_five_only(self):
        text = """=Animals=
==<span id="A"></span>Arthropods==
=== [[Insects|Insecta]] ===
# {{Icon|GA}} [[Monarch_butterfly|Monarch]]
# [[Ant]] ([[Wikipedia:Vital articles/Level 4|Level 4]])
# [[List of insects]]
# [[File:Beetle.jpg]]
==Fish==
# [[Bowfin]]
"""
        page = {"title": fetch.ROOT + "Biology and health sciences/Animals",
                "revisions": [{"revid": 123, "slots": {"main": {"content": text}}}]}
        rows = dict(fetch.articles(page))
        self.assertEqual(list(rows), ["Monarch butterfly", "Bowfin"])
        self.assertEqual(rows["Monarch butterfly"]["section"], "Arthropods / Insecta")
        self.assertEqual(rows["Bowfin"]["section"], "Fish")
        self.assertEqual(rows["Bowfin"]["listRevision"], 123)

    def test_complete_views_only_and_exact_articles(self):
        dates = [str(day) for day in range(30)]
        base = dict(ns=0, pageid=10, pageprops={"wikibase_item": "Q123"},
                    description="Example", descriptionsource="local", lastrevid=987,
                    pageviews={d: int(d) for d in dates})
        rows = {"Valid": base, "Alias": dict(base, redirect=True),
                "Incomplete": dict(base, pageviews={**base["pageviews"], "12": None}),
                "Absent": dict(base, missing=True), "Untitled": dict(base, description=""),
                "Changed": dict(base, ns=2),
                "Ambiguous": dict(base, pageprops={**base["pageprops"], "disambiguation": ""})}
        with patch.object(fetch, "details", return_value=rows):
            output = list(fetch.verified({k: {} for k in rows}, None, dates))
            self.assertEqual([(r["title"], r["views"], r["filename"]) for r in output], [("Valid", 435, "")])
            with self.assertRaises(ValueError):
                list(fetch.verified({}, None, ["expired", "missing"]))

    def test_continue_then_offline_replay(self):
        first = {"query": {"pages": [{"title": "A", "pageid": 21}]}, "continue": {"pvipcontinue": "A"}}
        last = {"query": {"pages": [{"title": "A", "pageviews": {"day": 8}}]}}
        with tempfile.TemporaryDirectory() as folder, patch.object(fetch, "request", side_effect=[first, last]) as api:
            rows = fetch.details(["A"], Path(folder))
            self.assertEqual(rows["A"], {"pageid": 21, "title": "A", "pageviews": {"day": 8}})
            self.assertEqual(fetch.details(["A"], Path(folder)), rows)
            self.assertEqual(api.call_count, 2)
            self.assertEqual(api.call_args.kwargs["pvipcontinue"], "A")

    def test_legacy_alias(self):
        result = {"query": {"redirects": [{"from": "Old", "to": "Current"}],
                           "pages": [{"ns": 0, "pageid": 38, "title": "Current",
                                      "pageprops": {"wikibase_item": "Q42"}}]}}
        with patch.object(legacy, "request", return_value=result):
            self.assertEqual(list(legacy.lookup(["Old"])),
                             [dict(title="Old", canonical="Current", qid="Q42", pageId=38)])


if __name__ == "__main__":
    unittest.main()
