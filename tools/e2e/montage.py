import sys, glob, os
from PIL import Image, ImageDraw
pattern, out, scale, W = sys.argv[1], sys.argv[2], float(sys.argv[3]), int(sys.argv[4])
H = int(sys.argv[5]) if len(sys.argv) > 5 else 1500
os.makedirs(os.path.dirname(out) or '.', exist_ok=True)
files = sorted(glob.glob(pattern))
x = y = 6; rowh = 0; n = 1; sheet = Image.new('RGB', (W, H), (200, 0, 140))
def flush():
    global sheet, x, y, rowh, n
    sheet.crop((0, 0, W, min(H, y + rowh + 6))).save(f'{out}{n:02d}.png'); n += 1
    sheet = Image.new('RGB', (W, H), (200, 0, 140)); x = y = 6; rowh = 0
for f in files:
    im = Image.open(f).convert('RGB'); im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    if im.height > H - 24: im = im.crop((0, 0, im.width, H - 24))
    if x + im.width + 6 > W: x = 6; y += rowh + 8; rowh = 0
    if y + im.height + 14 > H and (x > 6 or y > 6): flush()
    ImageDraw.Draw(sheet).text((x, y), os.path.basename(f)[:-4], fill=(255, 255, 0))
    sheet.paste(im, (x, y + 12)); x += im.width + 8; rowh = max(rowh, im.height + 12)
flush()
print(len(files), '→', n - 1)
