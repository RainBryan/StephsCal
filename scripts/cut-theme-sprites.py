"""Cuts the sprites for animated themes (assets/theme-sprites/<name>-<n>.png) out of a sheet.

Usage: python scripts/cut-theme-sprites.py <sheet.png|webp> <name>

The sheet is a grid of sprites (docs/theme-sprite-prompts.md: 4 columns x 2
rows) on a truly transparent background. Sprites are found by their alpha,
numbered left to right, top to bottom from 1, trimmed, freed of the faint
near-invisible specks image generators leave, and shrunk with premultiplied
alpha (no dark fringe) so the longest side is SIZE px. Soft edges stay soft:
petals and snowflakes have no outline to keep hard.
"""
import sys
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "assets" / "theme-sprites"
SIZE = 96
SPECK = 8  # alpha at or below this is noise, not sprite


def runs(flags):
    """Spans of indexes where `flags` is true."""
    out, start = [], None
    for i, f in enumerate(flags):
        if f and start is None:
            start = i
        if not f and start is not None:
            out.append((start, i - 1))
            start = None
    if start is not None:
        out.append((start, len(flags) - 1))
    return out


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    sheet, name = sys.argv[1], sys.argv[2]
    im = Image.open(sheet).convert("RGBA")
    alpha = im.getchannel("A").point(lambda v: 0 if v <= SPECK else v)
    im.putalpha(alpha)
    if alpha.getextrema()[0] > SPECK:
        sys.exit("The sheet has no transparent background. Use a transparent PNG.")
    solid = alpha.point(lambda v: 255 if v > 24 else 0)
    w, h = im.size
    px = solid.load()
    cols = runs([any(px[x, y] for y in range(0, h, 2)) for x in range(w)])
    rows = runs([any(px[x, y] for x in range(0, w, 2)) for y in range(h)])
    OUT.mkdir(parents=True, exist_ok=True)
    n = 0
    for top, bottom in rows:
        for left, right in cols:
            cell = im.crop((left, top, right + 1, bottom + 1))
            box = cell.getchannel("A").getbbox()
            if not box:
                continue
            cell = cell.crop(box)
            k = SIZE / max(cell.size)
            size = (max(1, round(cell.width * k)), max(1, round(cell.height * k)))
            small = cell.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA")
            n += 1
            small.save(OUT / f"{name}-{n}.png", optimize=True)
            print(f"{name}-{n}.png {size[0]}x{size[1]}")
    if not n:
        sys.exit("No sprites found.")


main()
