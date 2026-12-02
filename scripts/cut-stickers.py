"""Cuts the stickers (assets/stickers/<kind>.png) out of a green-screen sticker sheet.

Usage: python scripts/cut-stickers.py <sheet.png|webp>

The sheet is 8 columns x 4 rows of stickers on a flat green background, in the
order of `kinds` below (the same order as src/widgets/decor/stickers.ts). Each
sticker is cut with a hard edge (no half-transparent pixels), the green-tinted
edge pixels become the sticker's own outline color, and it is shrunk to 128 px
with premultiplied alpha so no fringe comes back.
"""
import sys
from collections import Counter
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "assets" / "stickers"
SIZE = 128

im = Image.open(sys.argv[1]).convert('RGB')


def runs(counts):
    """Spans of columns (or rows) that hold something other than green."""
    out, start = [], None
    for i, v in enumerate(counts):
        if v and start is None:
            start = i
        if not v and start is not None:
            out.append((start, i - 1))
            start = None
    if start is not None:
        out.append((start, len(counts) - 1))
    return out


W, H = im.size
PX = im.load()
is_bg = lambda p: p[1] > 150 and p[0] < 120 and p[2] < 120
cols = runs([sum(1 for y in range(H) if not is_bg(PX[x, y])) for x in range(W)])
rows = runs([sum(1 for x in range(W) if not is_bg(PX[x, y])) for y in range(H)])
assert len(cols) == 8 and len(rows) == 4, f"expected 8 x 4 stickers, found {len(cols)} x {len(rows)}"

kinds = [["heart", "sparkle", "star", "bow", "cherries", "butterfly", "flower", "cloud"],
         ["strawberry", "rainbow", "moon", "sun", "cupcake", "teddy", "bunny", "kitty"],
         ["tulip", "daisy", "clover", "mushroom", "music", "letter", "gift", "ice-cream"],
         ["heart-pair", "twinkles", "ribbon", "pearl", "boba", "peach", "shell", "crown"]]


def greenness(p):
    r, g, b = p
    return g - max(r, b)


def luma(p):
    return 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2]


def clean(cell: Image.Image) -> Image.Image:
    w, h = cell.size
    px = cell.load()
    # 1. Hard cut: background is anything clearly green.
    solid = [[greenness(px[x, y]) < 60 for x in range(w)] for y in range(h)]

    def near_bg(x, y, d):
        for dy in range(-d, d + 1):
            for dx in range(-d, d + 1):
                xx, yy = x + dx, y + dy
                if not (0 <= xx < w and 0 <= yy < h) or not solid[yy][xx]:
                    return True
        return False

    # 2. The real outline color: dark, not green, a little way in from the edge.
    darks = Counter()
    for y in range(h):
        for x in range(w):
            if solid[y][x] and near_bg(x, y, 7) and not near_bg(x, y, 3):
                p = px[x, y]
                if luma(p) < 95 and greenness(p) < 0:
                    darks[(p[0] // 4 * 4, p[1] // 4 * 4, p[2] // 4 * 4)] += 1
    outline = darks.most_common(1)[0][0] if darks else (90, 58, 66)

    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    op = out.load()
    for y in range(h):
        for x in range(w):
            if not solid[y][x]:
                continue
            p = px[x, y]
            # 3. Edge pixels tinted by the green: they are outline.
            if near_bg(x, y, 4) and (greenness(p) > -8 or luma(p) < 110):
                p = outline
            op[x, y] = (*p, 255)
    return out


def shrink(img: Image.Image) -> Image.Image:
    bb = img.getbbox()
    img = img.crop(bb)
    side = max(img.size)
    sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    sq.paste(img, ((side - img.size[0]) // 2, (side - img.size[1]) // 2))
    # Resize with premultiplied alpha (no dark or green fringe), then a crisp edge.
    small = sq.convert('RGBa').resize((SIZE, SIZE), Image.LANCZOS).convert('RGBA')
    px = small.load()
    for y in range(SIZE):
        for x in range(SIZE):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255) if a >= 128 else (0, 0, 0, 0)
    return small


for j, (y0, y1) in enumerate(rows):
    for i, (x0, x1) in enumerate(cols):
        pad = 6
        cell = im.crop((x0 - pad, y0 - pad, x1 + pad + 1, y1 + pad + 1))
        shrink(clean(cell)).save(OUT / f'{kinds[j][i]}.png', optimize=True)
print('ok')
