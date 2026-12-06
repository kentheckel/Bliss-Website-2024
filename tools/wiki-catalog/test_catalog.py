import io
import json
import unittest

from catalog import connect, import_rows, list_articles, resolve_subject


def feed(db, *records):
    return import_rows(db, io.StringIO("\n".join(json.dumps(r) for r in records)))


class CatalogTest(unittest.TestCase):
    def setUp(self):
        self.db = connect(":memory:")
        self.addCleanup(self.db.close)

    def test_late_link_preserves_ids_and_rename(self):
        a = dict(language="en", page_id=9, title="Old title")
        b = dict(language="ja", page_id=9, title="題", qid="Q123")
        feed(self.db, a, b)
        a.update(title="New title", qid="Q123")
        feed(self.db, a, a)
        self.assertEqual(resolve_subject(self.db, "wiki:en:9"), "Q123")
        self.assertEqual(resolve_subject(self.db, "wiki:ja:9"), "Q123")
        self.assertEqual(self.db.execute("SELECT count(*) FROM subjects").fetchone()[0], 1)
        self.assertEqual(list_articles(self.db, "en")["articles"][0]["title"], "New title")

    def test_missing_then_known_then_missing(self):
        a = dict(language="ja", page_id=23, title="題")
        feed(self.db, a, dict(a, qid="Q999"), a)
        self.assertEqual(resolve_subject(self.db, "Q999"), "wiki:ja:23")
        self.assertEqual(self.db.execute("SELECT qid FROM subjects").fetchone()[0], "Q999")

    def test_conflict_rolls_back_whole_input_and_paginates(self):
        a = dict(language="fr", page_id=2, title="Premier", qid="Q1")
        b = dict(language="fr", page_id=7, title="Deuxième", qid="Q2")
        feed(self.db, a, b)
        with self.assertRaisesRegex(ValueError, "line 2"):
            feed(self.db, dict(b, title="Rolled back"), dict(a, qid="Q2"))
        first = list_articles(self.db, "fr", limit=1)
        self.assertEqual(first["next_after"], 2)
        last = list_articles(self.db, "fr", after=first["next_after"], limit=1)
        self.assertEqual(last["articles"][0]["title"], "Deuxième")
        self.assertIsNone(last["next_after"])


if __name__ == "__main__":
    unittest.main()
