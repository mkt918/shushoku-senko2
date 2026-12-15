import sys, glob, os, fitz
from PIL import Image, ImageDraw, ImageFont
src, out = sys.argv[1], sys.argv[2]
sys.stdout.reconfigure(encoding='utf-8')
os.makedirs(out, exist_ok=True)
tiles = []
for f in sorted(glob.glob(os.path.join(src, '*.pdf'))):
    d = fitz.open(f)
    sizes = {(round(p.rect.width / 72 * 25.4), round(p.rect.height / 72 * 25.4)) for p in d}
    info = []
    for i, p in enumerate(d):
        pix = p.get_pixmap(dpi=40, colorspace=fitz.csGRAY)
        dark = sum(1 for v in pix.samples if v < 200)
        if dark < 20: info.append(f'p{i+1} ほぼ白紙')
        r = p.rect
        for b in p.get_text('blocks'):
            if b[0] < -1 or b[1] < -1 or b[2] > r.width + 1 or b[3] > r.height + 1: info.append(f'p{i+1} 紙の外に文字: {b[4].strip()[:20]}'); break
    print(os.path.basename(f), len(d), 'ページ', sizes, info[:4])
    for i, p in enumerate(d):
        if i >= int(sys.argv[3] if len(sys.argv) > 3 else 3) and i != len(d) - 1: continue
        pix = p.get_pixmap(dpi=62)
        img = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
        tiles.append((f'{os.path.basename(f)[:-4]} p{i+1}/{len(d)}', img))
W, H = 1600, 1250
sheet, x, y, rowh, n = Image.new('RGB', (W, H), (110, 110, 110)), 6, 6, 0, 1
def flush():
    global sheet, x, y, rowh, n
    sheet.crop((0, 0, W, min(H, y + rowh + 6))).save(os.path.join(out, f's{n:02d}.png')); n += 1
    sheet, x, y, rowh = Image.new('RGB', (W, H), (110, 110, 110)), 6, 6, 0
for name, img in tiles:
    if img.width > W - 12: img = img.resize((W - 12, round(img.height * (W - 12) / img.width)))
    if x + img.width + 6 > W: x, y, rowh = 6, y + rowh + 22, 0
    if y + img.height + 20 > H and (x > 6 or y > 6): flush()
    ImageDraw.Draw(sheet).text((x, y), name, fill=(255, 255, 0))
    sheet.paste(img, (x, y + 12)); x += img.width + 8; rowh = max(rowh, img.height + 12)
flush()
print('画像', n - 1)
