import bz2
import gzip
import io
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from dump_articles import convert


FIXTURE = ("""<mediawiki xmlns="http://www.mediawiki.org/xml/export-0.11/">
<siteinfo><sitename>Wikipedia</sitename></siteinfo>
<page><title>大阪 &amp; 京都</title><ns>0</ns><id>63</id>
<revision><id>900</id><contributor><id>1234</id></contributor>
<text>""" + ("x" * 300000) + """</text></revision></page>
<page><title>Osaka</title><ns>0</ns><id>64</id><redirect title="大阪"/></page>
<page><title>Talk:大阪</title><ns>1</ns><id>65</id></page>
<page><title>東京</title><ns>0</ns><id>66</id><revision><id>67</id></revision></page>
</mediawiki>""").encode("utf-8")
EXPECTED = [{"language": "ja", "page_id": 63, "title": "大阪 & 京都"},
            {"language": "ja", "page_id": 66, "title": "東京"}]


class TestDump(unittest.TestCase):
    def test_all_encodings(self):
        script = Path(__file__).with_name("dump_articles.py")
        with tempfile.TemporaryDirectory() as tmp:
            for suffix, compress in [("", lambda x: x), (".gz", gzip.compress), (".bz2", bz2.compress)]:
                with self.subTest(suffix=suffix):
                    dump = Path(tmp) / ("example.xml" + suffix)
                    dump.write_bytes(compress(FIXTURE))
                    encoded = subprocess.check_output([sys.executable, str(script), str(dump), "--language", "ja"])
                    self.assertEqual([json.loads(s) for s in encoded.splitlines()], EXPECTED)

    def test_does_not_fall_back_to_revision_id(self):
        source = io.BytesIO(b"<mediawiki><page><ns>0</ns><title>A</title><revision><id>99</id></revision></page></mediawiki>")
        with self.assertRaises(ValueError):
            convert(source, io.StringIO(), "en")


if __name__ == "__main__":
    unittest.main()
