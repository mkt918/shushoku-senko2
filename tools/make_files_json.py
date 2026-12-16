"""配るファイルの一覧 site/files.json を作る（自動更新が、どのファイルを取ってきて、どう確かめるかに使う）。

使い方（プロジェクト直下で）:
    python3 tools/make_files_json.py           … 書く
    python3 tools/make_files_json.py --check   … 今のファイルと合っているか（違えば終了コード 1）

一覧の形：{ "version": "0.7.0", "files": [ { "path", "src"?, "eol"?, "bom"?, "fill"?, "sha256", "size" } ] }
- path … プログラムのフォルダ（起動.bat と site が入っているフォルダ）からの場所
- src  … リポジトリでの場所（path と違うときだけ）。自動更新は raw.githubusercontent.com/{リポジトリ}/{タグ}/{src か path} から取る
- eol（crlf）・bom・fill（version＝{VERSION} を v版 に置き換える）… 取ってきた中身に当てる変換
- sha256・size … 変換したあとの中身。テキストは LF で数える（リポジトリと raw は LF。Windows で CRLF になっていても同じ値になる）。
  site/lib の部品と、テキストでないもの（アイコン）は、そのままのバイトで数える
"""
import hashlib, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIST = 'site/files.json'
SKIP_DIRS = {'download', '前の版'}
SKIP_FILES = {'shared-data.js', 'files.json', '更新中.txt'}
TEXT_EXT = {'.html', '.js', '.css', '.txt', '.md'}
README = {'path': 'はじめにお読みください.txt', 'src': 'tools/readme_template.txt', 'eol': 'crlf', 'bom': True, 'fill': 'version'}


def version(root=ROOT):
    t = open(os.path.join(root, 'site/js/core.js'), encoding='utf-8').read()
    return re.search(r"version:\s*'([\d.]+)'", t).group(1)


def transform(raw, e, ver):
    """リポジトリ（LF）の中身に、一覧の変換を当てる。自動更新（update.js）と同じ手順"""
    if not (e.get('eol') or e.get('bom') or e.get('fill')):
        return raw
    text = raw.decode('utf-8').replace('\r\n', '\n')
    if e.get('fill') == 'version':
        text = text.replace('{VERSION}', 'v' + ver)
    if e.get('eol') == 'crlf':
        text = text.replace('\n', '\r\n')
    b = text.encode('utf-8')
    return (b'\xef\xbb\xbf' + b) if e.get('bom') else b


def repo_bytes(root, rel):
    """リポジトリに入っている形のバイト（テキストは LF にそろえる）"""
    b = open(os.path.join(root, rel), 'rb').read()
    lib = rel.startswith('site/lib/')
    if (os.path.splitext(rel)[1].lower() in TEXT_EXT and not lib) or rel == '起動.bat':
        b = b.replace(b'\r\n', b'\n')
    return b


def entries(root=ROOT):
    ver = version(root)
    items = []
    site = os.path.join(root, 'site')
    for dp, dn, fs in os.walk(site):
        dn[:] = sorted(d for d in dn if not d.startswith('.') and d not in SKIP_DIRS)
        for f in sorted(fs):
            if f in SKIP_FILES or f.lower().endswith('.json'):
                continue
            rel = os.path.relpath(os.path.join(dp, f), root).replace(os.sep, '/')
            items.append({'path': rel})
    items.append({'path': '起動.bat', 'eol': 'crlf'})
    items.append(dict(README))
    out = []
    for e in sorted(items, key=lambda x: x['path']):
        b = transform(repo_bytes(root, e.get('src', e['path'])), e, ver)
        out.append(dict(e, sha256=hashlib.sha256(b).hexdigest(), size=len(b)))
    return {'version': ver, 'files': out}


def render(root=ROOT):
    return json.dumps(entries(root), ensure_ascii=False, indent=1) + '\n'


def write(root=ROOT):
    open(os.path.join(root, LIST), 'w', encoding='utf-8', newline='\n').write(render(root))


def check(root=ROOT):
    p = os.path.join(root, LIST)
    return os.path.exists(p) and open(p, encoding='utf-8').read() == render(root)


if __name__ == '__main__':
    if '--check' in sys.argv:
        ok = check()
        print('site/files.json は最新です' if ok else 'NG：site/files.json が古いです。python3 tools/make_files_json.py を実行してコミットしてください')
        sys.exit(0 if ok else 1)
    write()
    print('wrote', LIST)
