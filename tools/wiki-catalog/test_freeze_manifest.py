import io
import json
import sqlite3
import unittest

from freeze_manifest import deck_id, freeze


class FreezeTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)

    def freeze(self, rows, version=1):
        return freeze(self.db, io.StringIO("Wikidata ID,Collecting decks\n" + rows), version)

    def test_stable_ids_order_and_releases(self):
        self.freeze("Q11,Rail / Sea | Paper\nQ2,Rail / Sea\n")
        self.freeze("Q2,Rail / Sea\nQ11,Paper | Rail / Sea\n")
        self.freeze("Q2,Rail / Sea\n", 2)
        decks = self.db.execute("SELECT deck_id,manifest FROM published_decks WHERE deck_id=? ORDER BY version",
                                (deck_id("Rail / Sea"),)).fetchall()
        self.assertEqual([k for k, _ in decks], ["atlas-csv:Rail%20%2F%20Sea"]*2)
        self.assertEqual([json.loads(m)["cards"] for _,m in decks], [["Q2","Q11"],["Q2"]])

    def test_adding_or_removing_decks_and_membership_conflicts_roll_back(self):
        self.freeze("Q2,Zoom | Middle\n")
        for changed in ("Q2,Added | Zoom | Middle\n", "Q2,Zoom\n", "Q2,Added | Zoom | Middle\nQ3,Zoom\n"):
            with self.assertRaises((sqlite3.IntegrityError, ValueError)):
                self.freeze(changed)
            self.assertEqual(self.db.execute("SELECT count(*) FROM published_decks").fetchone()[0], 2)


if __name__ == "__main__":
    unittest.main()
