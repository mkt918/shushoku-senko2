"""閲覧用の1ファイルの HTML（site/viewer-bundle.js が持つ）の検査。python3 tools/test/viewer_test.py"""
import json, os, re, sys, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import make_viewer as V  # noqa: E402


class T(unittest.TestCase):
    def setUp(self):
        self.html = V.render_html(ROOT)

    def test_no_external_files(self):
        self.assertNotRegex(self.html, r'<script[^>]+\bsrc=')
        self.assertNotRegex(self.html, r'<link[^>]+stylesheet')

    def test_viewer_flag_first(self):
        i = self.html.index('window.POLARE_VIEWER=true')
        self.assertLess(i, self.html.index('const APP'))

    def test_all_scripts_inlined(self):
        idx = open(os.path.join(ROOT, 'site/index.html'), encoding='utf-8').read()
        srcs = re.findall(r'<script src="([^"]+)"', idx)
        self.assertGreater(len(srcs), 30)
        for s in srcs:   # どのファイルも、中身の頭の数行が入っている
            head = open(os.path.join(ROOT, 'site', s), encoding='utf-8').read()[:200]
            self.assertIn(head.replace('</script', '<\\/script'), self.html, s)
        self.assertEqual(self.html.count('</script>'), len(srcs) + 1)          # 中身に </script が残っていない

    def test_version_mark(self):
        ver = re.search(r"version:\s*'([\d.]+)'", open(os.path.join(ROOT, 'site/js/core.js'), encoding='utf-8').read()).group(1)
        self.assertIn(f'data-polare-version="{ver}"', self.html[:400])

    def test_bundle_is_current(self):
        self.assertTrue(V.check(ROOT), 'site/viewer-bundle.js が古い。python3 tools/make_viewer.py を実行する')

    def test_bundle_shape(self):
        js = open(os.path.join(ROOT, V.OUT), encoding='utf-8').read()
        self.assertTrue(js.startswith('window.POLARE_VIEWER_HTML='))
        self.assertEqual(json.loads(js[len('window.POLARE_VIEWER_HTML='):].rstrip().rstrip(';')), self.html)


if __name__ == '__main__':
    unittest.main()
