"""アプリのアイコン site/icon.ico を作る（今のロゴ：青の角丸の四角に白の「就」）。
使い方：python3 tools/make_icon.py <日本語のフォントのパス>
例：python3 tools/make_icon.py /usr/share/fonts/truetype/ipafont-gothic/ipag.ttf
Pillow が要る。アイコンを変えたいときだけ実行し、できた icon.ico をコミットする。"""
import os, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ACCENT = (0x1f, 0x5f, 0x8b, 255)   # css/app.css の --accent
SIZES = [16, 24, 32, 48, 64, 128, 256]


def draw(size, font_path):
    s = size * 4                     # 大きく描いて縮める（ふちをなめらかに）
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, s - 1, s - 1], radius=int(s * 0.22), fill=ACCENT)
    font = ImageFont.truetype(font_path, int(s * 0.66))
    box = d.textbbox((0, 0), '就', font=font)
    w, h = box[2] - box[0], box[3] - box[1]
    d.text(((s - w) / 2 - box[0], (s - h) / 2 - box[1]), '就', font=font, fill=(255, 255, 255, 255))
    return im.resize((size, size), Image.LANCZOS)


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    big = draw(256, sys.argv[1])
    out = os.path.join(ROOT, 'site', 'icon.ico')
    big.save(out, format='ICO', sizes=[(n, n) for n in SIZES])
    print('wrote', out)


if __name__ == '__main__':
    main()
