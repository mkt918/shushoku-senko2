"""閲覧用の1ファイルの HTML を作り、site/viewer-bundle.js に入れる。

管理者の Polare は、公開するときにこの HTML を「Polare 閲覧.html」として公開先（SharePoint の同期フォルダ）に書き出す。
閲覧の先生は、それをダブルクリックするだけで見る（自分の PC にプログラムを置かない。更新も要らない）。

使い方（プロジェクト直下で）:
    python3 tools/make_viewer.py           … 書く
    python3 tools/make_viewer.py --check   … 今のファイルと合っているか（違えば終了コード 1）

中身：site/index.html の CSS と、<script src> で読むファイルを全部その場に入れ、最初に window.POLARE_VIEWER=true を置く
（閲覧としてしか入れない）。公開データ shared-data.js は、同じフォルダから <script> で読む（share.js）。
js を直したら、make_files_json.py の前にこれを実行してコミットする。
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = 'site/viewer-bundle.js'
PREFIX = 'window.POLARE_VIEWER_HTML='


def _read(root, rel):
    with open(os.path.join(root, 'site', rel), encoding='utf-8') as f:
        return f.read()


def _safe(js):
    """インラインの <script> の中で終わりと読まれないように"""
    return re.sub(r'</(script)', r'<\\/\1', js, flags=re.I)


def render_html(root=ROOT):
    html = _read(root, 'index.html')
    ver = re.search(r"version:\s*'([\d.]+)'", _read(root, 'js/core.js')).group(1)
    html = html.replace('<html lang="ja">', f'<html lang="ja" data-polare-version="{ver}">', 1)
    html = html.replace('<title>Polare 就職選考</title>', '<title>Polare 就職選考（閲覧）</title>', 1)
    css = _read(root, 'css/app.css')
    html = re.sub(r'<link rel="stylesheet" href="css/app.css">', lambda m: '<style>\n' + css.replace('</style', '<\\/style') + '\n</style>', html, count=1)
    first = True

    def inline(m):
        nonlocal first
        code = '<script>\n' + _safe(_read(root, m.group(1))) + '\n</script>'
        if first:
            first = False
            code = '<script>window.POLARE_VIEWER=true;</script>\n' + code
        return code
    html = re.sub(r'<script src="([^"]+)"></script>', inline, html)
    return html


def render(root=ROOT):
    return PREFIX + json.dumps(render_html(root), ensure_ascii=False) + ';\n'


def write(root=ROOT):
    open(os.path.join(root, OUT), 'w', encoding='utf-8', newline='\n').write(render(root))


def check(root=ROOT):
    p = os.path.join(root, OUT)
    return os.path.exists(p) and open(p, encoding='utf-8').read() == render(root)


if __name__ == '__main__':
    if '--check' in sys.argv:
        ok = check()
        print('site/viewer-bundle.js は最新です' if ok else 'NG：site/viewer-bundle.js が古いです。python3 tools/make_viewer.py を実行してコミットしてください')
        sys.exit(0 if ok else 1)
    write()
    print('wrote', OUT, f'({os.path.getsize(os.path.join(ROOT, OUT)) // 1024} KB)')
