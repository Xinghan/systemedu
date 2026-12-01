import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('prepare_content', Path(__file__).parents[1] / 'prepare-content.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class ContentDeliveryTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name) / 'app'
        self.source = Path(self.temp.name) / 'idea'
        self.root.mkdir()
        self.content = self.source / 'app_content'
        self.content.mkdir(parents=True)
        (self.content / 'lesson.md').write_text('Lesson v1')
        self.manifest()

    def manifest(self, paths=None):
        data = {'schemaVersion': 1, 'files': paths or [{'path': 'lesson.md', 'sha256': module.sha(self.content / 'lesson.md')}]}
        (self.content / 'manifest.json').write_text(json.dumps(data))
        (self.root / 'content-sources.json').write_text(json.dumps({'manifestSha256': module.sha(self.content / 'manifest.json')}))

    def test_source_updates_sync_but_local_edits_are_never_overwritten(self):
        module.prepare(self.root, self.source)
        (self.content / 'lesson.md').write_text('Lesson v2')
        module.prepare(self.root, self.source)
        self.assertEqual((self.root / 'lesson.md').read_text(), 'Lesson v2')
        (self.root / 'lesson.md').write_text('Unrelated local work')
        (self.content / 'lesson.md').write_text('Lesson v3')
        with self.assertRaisesRegex(ValueError, 'Local mirror edit preserved'):
            module.prepare(self.root, self.source)
        self.assertEqual((self.root / 'lesson.md').read_text(), 'Unrelated local work')

    def test_packaged_build_requires_and_checks_receipt(self):
        with self.assertRaisesRegex(ValueError, 'receipt'):
            module.prepare(self.root, packaged=True)
        module.prepare(self.root, self.source)
        module.prepare(self.root, packaged=True)
        (self.root / 'lesson.md').write_text('tampered')
        with self.assertRaisesRegex(ValueError, 'changed or missing'):
            module.prepare(self.root, packaged=True)

    def test_invalid_paths_and_symlinks_are_rejected(self):
        for name in ['../escape', '/tmp/escape', '.git/config', 'folder/../../escape']:
            with self.subTest(name=name):
                self.manifest([{'path': name, 'sha256': ''}])
                with self.assertRaises(ValueError):
                    module.prepare(self.root, self.source)
        (self.content / 'outside').symlink_to(self.root, target_is_directory=True)
        self.manifest([{'path': 'outside/lesson.md', 'sha256': ''}])
        with self.assertRaisesRegex(ValueError, 'escapes root'):
            module.prepare(self.root, self.source)

    def test_conflict_preflight_does_not_partially_copy(self):
        (self.content / 'second.md').write_text('second')
        self.manifest([{'path': p, 'sha256': module.sha(self.content / p)} for p in ['lesson.md', 'second.md']])
        (self.root / 'second.md').write_text('local')
        with self.assertRaises(ValueError):
            module.prepare(self.root, self.source)
        self.assertFalse((self.root / 'lesson.md').exists())

    def test_clean_release_rejects_unregistered_edits(self):
        (self.content / 'lesson.md').write_text('unregistered')
        with self.assertRaisesRegex(ValueError, 'Unregistered'):
            module.prepare(self.root, self.source, require_clean=True)


if __name__ == '__main__':
    unittest.main()
