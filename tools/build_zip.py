"""配布用 zip を作る。

使い方（プロジェクト直下で）:
    python tools/build_zip.py

- 入れるもの：site/（プログラム）、起動.bat、はじめにお読みください.txt、docs/（設計書など）
- 入れないもの：旧 Excel/Word、.claude、tools、dist、データ（JSON）など
- 作る前に JS の構文と、index.html が読み込むファイルの存在を確かめる
- 出力：dist/Polare 就職選考_v{バージョン}.zip（フォルダ「Polare 就職選考」が1つ入る）
- site/files.json（配るファイルの一覧）が最新でなければ止める（tools/make_files_json.py）
"""
import os, re, subprocess, sys, zipfile, shutil

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_files_json as M

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAME = 'Polare 就職選考'

DOCS = ['パッチノート.md', '設計書.md', '00_設計プラン.md', 'CLAUDE.md']
BAD_EXT = {'.json', '.xlsx', '.xlsm', '.xls', '.docx', '.csv', '.log', '.pdf'}


def fail(msg):
    print('NG:', msg)
    sys.exit(1)


def check_site(root=ROOT):
    site = os.path.join(root, 'site')
    html = open(os.path.join(site, 'index.html'), encoding='utf-8').read()
    for ref in re.findall(r'(?:src|href)="([^"]+)"', html):
        if ref.startswith(('http', '#')):
            fail(f'外部参照があります：{ref}')
        if not os.path.exists(os.path.join(site, ref)):
            fail(f'index.html が読み込むファイルがありません：{ref}')
    node = shutil.which('node')
    if node:
        for dp, _, fs in os.walk(os.path.join(site, 'js')):
            for f in fs:
                if f.endswith('.js'):
                    r = subprocess.run([node, '--check', os.path.join(dp, f)], capture_output=True, text=True)
                    if r.returncode:
                        fail(f'構文エラー {f}\n{r.stderr}')
    else:
        print('（node がないので構文チェックは省略）')
    # 部品以外のソースに外部通信がないこと
    for dp, _, fs in os.walk(os.path.join(site, 'js')):
        for f in fs:
            t = open(os.path.join(dp, f), encoding='utf-8').read()
            if re.search(r'''(fetch|XMLHttpRequest|WebSocket)\s*\(|https?://(?!www\.w3\.org|schemas\.openxmlformats\.org)''', t):
                print('注意：外部通信らしき記述があります →', f)


def files(root=ROOT):
    out = []
    site = os.path.join(root, 'site')
    for dp, dn, fs in os.walk(site):
        dn[:] = [d for d in dn if not d.startswith('.') and d not in M.SKIP_DIRS]
        for f in fs:
            full = os.path.join(dp, f)
            rel = os.path.relpath(full, root).replace(os.sep, '/')
            if rel == M.LIST:
                out.append((full, rel))
                continue
            if os.path.splitext(f)[1].lower() in BAD_EXT or f == 'shared-data.js':
                fail(f'配布に入れてはいけない種類のファイルがあります：{full}')
            out.append((full, rel))
    out.append((os.path.join(root, '起動.bat'), '起動.bat'))
    for d in DOCS:
        if os.path.exists(os.path.join(root, d)):
            out.append((os.path.join(root, d), 'docs/' + d))
    return out


def build(root=ROOT, outdir=None):
    """zip を作り、その場所を返す"""
    ver = M.version(root)
    if not M.check(root):
        fail('site/files.json が古いです。python3 tools/make_files_json.py を実行してコミットしてください')
    out = os.path.join(outdir or os.path.join(root, 'dist'), f'{NAME}_v{ver}.zip')
    readme = M.transform(open(os.path.join(root, M.README['src']), 'rb').read(), M.README, ver)   # 一覧と同じ中身（自動更新と食い違わないように）
    os.makedirs(os.path.dirname(out), exist_ok=True)
    if os.path.exists(out):
        os.remove(out)
    n = 0
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        for src, arc in files(root):
            if not os.path.exists(src):
                fail(f'ファイルがありません：{src}')
            z.write(src, f'{NAME}/{arc}')
            n += 1
        z.writestr(f'{NAME}/{M.README["path"]}', readme)
        n += 1
    print(f'作成しました：{out}（{n} ファイル、{os.path.getsize(out) / 1024:.0f} KB）')
    return out


def main():
    check_site()
    build()


if __name__ == '__main__':
    main()
