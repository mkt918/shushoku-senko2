"""配るファイルの一覧（site/files.json）と配布 zip の検査。python3 tools/test/files_json_test.py"""
import hashlib, io, os, shutil, sys, tempfile, unittest, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import make_files_json as M  # noqa: E402
import build_zip as Z         # noqa: E402


def tree(base):
    """小さな作業用のプロジェクトを作る"""
    def w(p, b):
        full = os.path.join(base, p)
        os.makedirs(os.path.dirname(full), exist_ok=True)
        open(full, 'wb').write(b if isinstance(b, bytes) else b.encode('utf-8'))
    w('site/index.html', '<html>\n<script src="js/core.js"></script>\n</html>\n')
    w('site/js/core.js', "const APP = {\n  version: '9.8.7',\n};\n")
    w('site/lib/x.js', 'a\r\nb\r\n')
    w('site/icon.ico', bytes([0, 0, 1, 0, 1, 0, 13, 10]))
    w('起動.bat', '@echo off\nrem x\n')
    w('tools/readme_template.txt', '版 {VERSION}\nおわり\n')
    return base


class T(unittest.TestCase):
    def setUp(self):
        self.d = tree(tempfile.mkdtemp())

    def tearDown(self):
        shutil.rmtree(self.d, ignore_errors=True)

    def ent(self):
        return {e['path']: e for e in M.entries(self.d)['files']}

    def test_bat_crlf_hash(self):
        e = self.ent()['起動.bat']
        self.assertEqual(e['eol'], 'crlf')
        self.assertEqual(e['sha256'], hashlib.sha256(b'@echo off\r\nrem x\r\n').hexdigest())
        self.assertEqual(e['size'], len(b'@echo off\r\nrem x\r\n'))

    def test_text_hash_is_lf(self):
        open(os.path.join(self.d, 'site/index.html'), 'wb').write(b'<html>\r\n</html>\r\n')   # Windows で CRLF になっていても
        self.assertEqual(self.ent()['site/index.html']['sha256'], hashlib.sha256(b'<html>\n</html>\n').hexdigest())

    def test_lib_and_binary_as_is(self):
        e = self.ent()
        self.assertEqual(e['site/lib/x.js']['sha256'], hashlib.sha256(b'a\r\nb\r\n').hexdigest())
        self.assertEqual(e['site/icon.ico']['size'], 8)

    def test_readme_fill(self):
        e = self.ent()['はじめにお読みください.txt']
        self.assertEqual((e['src'], e['eol'], e['bom'], e['fill']), ('tools/readme_template.txt', 'crlf', True, 'version'))
        want = '﻿版 v9.8.7\r\nおわり\r\n'.encode('utf-8')
        self.assertEqual(e['sha256'], hashlib.sha256(want).hexdigest())

    def test_excludes(self):
        for p in ['site/shared-data.js', 'site/download/a.zip', 'site/前の版/site/a.js', 'site/data.json', 'site/更新中.txt']:
            full = os.path.join(self.d, p); os.makedirs(os.path.dirname(full), exist_ok=True); open(full, 'w').write('x')
        paths = set(self.ent())
        self.assertFalse(paths & {'site/shared-data.js', 'site/download/a.zip', 'site/前の版/site/a.js', 'site/data.json', 'site/更新中.txt'})
        self.assertEqual(M.entries(self.d)['version'], '9.8.7')

    def test_check_detects_change(self):
        M.write(self.d)
        self.assertTrue(M.check(self.d))
        open(os.path.join(self.d, 'site/index.html'), 'a').write('<!-- -->\n')
        self.assertFalse(M.check(self.d))

    def test_zip_allows_files_json(self):
        M.write(self.d)
        names = [a for _, a in Z.files(self.d)]
        self.assertIn('site/files.json', names)
        open(os.path.join(self.d, 'site/data.json'), 'w').write('{}')
        with self.assertRaises(SystemExit):
            Z.files(self.d)

    def test_zip_name_and_readme_matches_list(self):
        M.write(self.d)
        out = Z.build(self.d, os.path.join(self.d, 'dist'))
        self.assertTrue(os.path.basename(out).startswith('Polare 就職選考_v9.8.7'))
        z = zipfile.ZipFile(out)
        readme = z.read('Polare 就職選考/はじめにお読みください.txt')
        self.assertEqual(hashlib.sha256(readme).hexdigest(), self.ent()['はじめにお読みください.txt']['sha256'])


if __name__ == '__main__':
    unittest.main()
