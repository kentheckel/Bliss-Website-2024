import sqlite3
import unittest

from releases import initialize, link, publish, resolve


class PublishedDeckTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        initialize(self.db)
        self.manifest = dict(deck_id="rail", version=1, title="Rail", cards=["legacy-1", "legacy-2"])

    def test_published_membership_and_order_stay_fixed(self):
        publish(self.db, self.manifest)
        publish(self.db, dict(reversed(list(self.manifest.items()))))
        for cards in [["legacy-2", "legacy-1"], ["legacy-1"], ["legacy-1", "legacy-2", "legacy-3"]]:
            with self.assertRaises(ValueError):
                publish(self.db, dict(self.manifest, cards=cards))
        publish(self.db, dict(self.manifest, cards=["legacy-3"], version=2))
        self.assertEqual(self.db.execute("SELECT count(*) FROM published_decks").fetchone(), (2,))
        for command in ["DELETE FROM published_decks", "UPDATE published_decks SET manifest='{}'",
                        "INSERT OR REPLACE INTO published_decks VALUES ('rail', 1, '{}')"]:
            with self.assertRaises(sqlite3.IntegrityError):
                self.db.execute(command)

    def test_legacy_cards_can_be_published_before_subject_resolution(self):
        publish(self.db, self.manifest)
        frozen = self.db.execute("SELECT manifest FROM published_decks").fetchone()
        self.assertIsNone(resolve(self.db, "legacy-1"))
        link(self.db, "legacy-1", "wiki:ja:17")
        link(self.db, "legacy-1", "wiki:ja:17")
        self.assertEqual(resolve(self.db, "legacy-1"), "wiki:ja:17")
        self.db.execute("CREATE TABLE subject_aliases(alias TEXT PRIMARY KEY, subject_id TEXT)")
        self.db.execute("INSERT INTO subject_aliases VALUES ('wiki:ja:17', 'Q42')")
        self.assertEqual(resolve(self.db, "legacy-1"), "Q42")
        with self.assertRaises(ValueError):
            link(self.db, "legacy-1", "Q900")
        self.assertEqual(self.db.execute("SELECT manifest FROM published_decks").fetchone(), frozen)

    def test_invalid_manifest_has_no_side_effects(self):
        for update in [dict(cards=[]), dict(cards=["a", "a"]), dict(version=True), dict(title=" ")]:
            with self.assertRaises(ValueError):
                publish(self.db, dict(self.manifest, **update))
        self.assertEqual(self.db.execute("SELECT count(*) FROM published_decks").fetchone(), (0,))


if __name__ == "__main__":
    unittest.main()
