import io
import unittest

from catalog import connect, resolve_subject, upsert_article
from seed_manifest import PAGE_ID, QID, TITLE, seed_manifest


class ManifestTests(unittest.TestCase):
    def setUp(self):
        self.db = connect(":memory:")
        self.addCleanup(self.db.close)

    def seed(self, rows):
        return seed_manifest(self.db, io.StringIO(f"{QID},{TITLE},{PAGE_ID}\n" + rows))

    def test_legacy_ids_and_unverified_candidates(self):
        rows = "Q1,One,123\nQ2,Two,\n"
        with self.db:
            upsert_article(self.db, {"language":"en","page_id":123,"title":"New title"})
        self.seed(rows)
        self.seed(rows)
        self.assertEqual(resolve_subject(self.db, "Q1"), "wiki:en:123")
        self.assertEqual(self.db.execute("SELECT title FROM articles").fetchone()[0], "New title")
        self.assertEqual(self.db.execute("SELECT count(*) FROM manifest_sources").fetchone()[0], 2)
        self.assertEqual(self.db.execute("SELECT source_title FROM unresolved_manifest_sources").fetchone()[0], "Two")
        with self.db:
            upsert_article(self.db, {"language":"en","page_id":345,"title":"Two","qid":"Q2"})
        self.assertEqual(list(self.db.execute("SELECT * FROM unresolved_manifest_sources")), [])

    def test_bad_row_rolls_back_batch(self):
        with self.assertRaisesRegex(ValueError, "line 3"):
            self.seed("Q1,Good,\nQ2,Bad,12.3\n")
        self.assertIsNone(resolve_subject(self.db, "Q1"))


if __name__ == "__main__":
    unittest.main()
