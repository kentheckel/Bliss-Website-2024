import unittest

from catalog import connect
from legacy_seed import seed
from serve import lookup


class ReadApiTests(unittest.TestCase):
    def test_legacy_and_frozen_deck_routes(self):
        with connect(":memory:") as db:
            seed(db)
            status, card = lookup(db, "/card", {"id": "cube"})
            self.assertEqual((status, card["id"]), (200, "Q47043"))
            self.assertEqual(lookup(db, "/subject", {"id": "Q47043"})[1], card)
            self.assertEqual(len(lookup(db, "/deck", {"id":"after-dark","version":"1"})[1]["cards"]), 6)
            page = lookup(db, "/articles", {"language":"en","limit":"1"})[1]
            following = lookup(db, "/articles", {"language":"en","after":str(page["next_after"])})[1]
            self.assertLess(page["articles"][0]["page_id"], following["articles"][0]["page_id"])
            with self.assertRaises(ValueError):
                lookup(db, "/articles", {"language":"en", "limit":"3000"})
