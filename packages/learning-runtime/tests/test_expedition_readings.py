"""The shared lesson keeps its original text and record ID; only B can opt in."""
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from ipad_mission import chapter_readings


class ChapterReadingTests(unittest.TestCase):
    def test_missing_opt_in_needs_no_pack(self):
        self.assertEqual(chapter_readings(Path('/unused'), {'id': 'original'}), {})

    def test_ref_order_contents_and_path_are_validated(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            name = 'mars-reading-v1/build.json'
            asset = root / name
            asset.parent.mkdir()
            refs = ['original:M01', 'original:M02']
            chapter = dict(id='build', refs=refs, readingPack=name)
            rows = {ref: {'lesson': '先判断原因', 'assignment': '请队友依据证据复查'} for ref in refs}
            asset.write_text(json.dumps(dict(chapterId='build', lessons=rows)))
            self.assertEqual(chapter_readings(root, chapter), rows)
            for altered in (dict(refs=list(reversed(refs))), dict(refs=refs[:1]), dict(readingPack='../build.json')):
                with self.assertRaises(ValueError):
                    chapter_readings(root, {**chapter, **altered})
            rows[refs[0]]['assignment'] = ''
            asset.write_text(json.dumps(dict(chapterId='build', lessons=rows)))
            with self.assertRaises(ValueError):
                chapter_readings(root, chapter)
