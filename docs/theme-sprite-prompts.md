# Theme sprite prompts

Prompts for the small pictures the animated ready-made themes drift across a widget: sakura petals for **Sakura drift** (done: `assets/theme-sprites/sakura-*.png`) and snowflakes for **Snow day** (still drawn with CSS shapes). Two more sheets are optional, for **Twinkle night** and **Soda pop**.

Make each sheet with an image generator (ChatGPT works), save it as a PNG under the name given, and hand it over. Each prompt stands on its own: paste it as is.

## How the sheets are used

- Every sheet is **1024 × 512 px**: 4 columns × 2 rows of **256 × 256** cells, one sprite per cell, on a flat **pure green (#00FF00)** background, like the sticker sheet.
- A truly transparent PNG is best (the sakura sheet was one): `python scripts/cut-theme-sprites.py <sheet> <name>` finds each sprite by its alpha, keeps the soft edges and shrinks it with premultiplied alpha, so each becomes `assets/theme-sprites/<name>-<n>.png` (longest side 96 px). The script refuses a sheet without a transparent background; a green sheet would need a green-key step added first.
- Then add `--sprite-<name>-<n>` to the `:root` block at the top of `src/widgets/widgets.css`.
- On screen a sprite is only 10 to 28 px, so shapes must stay clear when tiny: simple silhouettes, soft shading, no thin details.
- They're bundled with the app. Theme CSS still can't load anything (no `url()`), so the ready-made themes will reach them through CSS variables the app sets, like `var(--sprite-sakura-1)`. Nothing is fetched from the network.

## Sakura petals

File name: `sakura-sheet.png`

```text
Make a sprite sheet of cherry blossom (sakura) petals for a cute, clean desktop calendar app, and save it as sakura-sheet.png.

SHEET RULES
- PNG, exactly 1024x512 px: 4 columns x 2 rows of 256x256 cells. One sprite centered in each cell, about 170 px across, with at least 30 px of empty space around it.
- The background of the whole sheet is ONE flat pure green, exactly #00FF00. No gradient, no texture, no shadow, no ground, no frame lines between cells.
- Nothing in the sprites may be green or close to green.
- No text, no watermark, no signature.

STYLE
- Soft, clean illustration, not pixel art. Smooth shapes, gentle shading, a very thin slightly darker pink edge so the petal reads on light and dark backgrounds. No black outlines.
- Palette: pale pink (#FFD6E4) to soft pink (#F7A8C4), a touch of deeper rose (#E57FA6) at the base of each petal, tiny white highlight.
- Shapes must stay clear when shrunk to 16 px: simple silhouettes, no fine veins or hairlines.

CELLS (left to right, top row then bottom row)
1. A single sakura petal, flat, seen from above, with the little notch at its tip.
2. The same kind of petal tilted 45 degrees, slightly curled.
3. A petal seen nearly edge-on, a thin curved sliver, as if turning in the air.
4. A petal curled in on itself, seen from the side.
5. A small petal, rounder, lying flat at a different angle.
6. Two petals overlapping as they fall together.
7. A whole five-petal sakura blossom, seen from the front, with a small pale yellow center.
8. A small sakura blossom seen at an angle, slightly closed.
```

## Snowflakes

File name: `snow-sheet.png`

```text
Make a sprite sheet of snowflakes for a cute, clean desktop calendar app, and save it as snow-sheet.png.

SHEET RULES
- PNG, exactly 1024x512 px: 4 columns x 2 rows of 256x256 cells. One sprite centered in each cell, about 170 px across, with at least 30 px of empty space around it.
- The background of the whole sheet is ONE flat pure green, exactly #00FF00. No gradient, no texture, no shadow, no frame lines between cells.
- Nothing in the sprites may be green or close to green.
- No text, no watermark, no signature.

STYLE
- Soft, clean illustration, not pixel art. White snowflakes with gentle pale blue shading (#DCEBFA to #A9C8EC) and a thin soft blue-gray edge (#7F9FC6) so they read on a light blue sky as well as a dark one. No black outlines.
- Chunky, rounded arms: they must stay recognizable when shrunk to 14 px. No hairline crystal detail.
- Every snowflake has six arms and is symmetrical.

CELLS (left to right, top row then bottom row)
1. A classic six-armed snowflake with small branches on each arm.
2. A simpler snowflake: six rounded arms with a small dot at each tip.
3. A star-like snowflake with wide, short arms and a hexagon in the middle.
4. A round, puffy snowflake with a heart-shaped tip on each arm (cute).
5. A small plain six-pointed snowflake, very simple.
6. A snowflake with a little sparkle highlight on one arm.
7. A soft round snowball dot with a faint snowflake pattern, for distant snow.
8. A tiny cluster of three small soft snow dots.
```

## Optional: stars (Twinkle night)

File name: `stars-sheet.png`

```text
Make a sprite sheet of twinkling stars for a cute, clean desktop calendar app, and save it as stars-sheet.png.

SHEET RULES
- PNG, exactly 1024x512 px: 4 columns x 2 rows of 256x256 cells. One sprite centered in each cell, about 160 px across, with at least 40 px of empty space around it.
- The background of the whole sheet is ONE flat pure green, exactly #00FF00. No gradient, no glow reaching the cell edges, no frame lines.
- Nothing in the sprites may be green or close to green. No text, no watermark.

STYLE
- Soft, clean illustration. Warm white to pale gold (#FFF8E1 to #FFE08A) with a soft halo that fades out well inside the cell. No black outlines. Simple shapes that stay clear at 10 px.

CELLS (left to right, top row then bottom row)
1. A four-pointed sparkle star, long thin points.
2. The same sparkle, smaller and rounder.
3. A five-pointed star with rounded points.
4. A tiny round dot of light with a soft halo.
5. A sparkle with eight points, four long and four short.
6. A small crescent moon, pale gold, facing right.
7. A cluster of three tiny sparkles.
8. A four-pointed sparkle seen slightly tilted.
```

## Optional: bubbles (Soda pop)

File name: `bubbles-sheet.png`

```text
Make a sprite sheet of soda bubbles for a cute, clean desktop calendar app, and save it as bubbles-sheet.png.

SHEET RULES
- PNG, exactly 1024x512 px: 4 columns x 2 rows of 256x256 cells. One sprite centered in each cell, about 160 px across, with at least 40 px of empty space around it.
- The background of the whole sheet is ONE flat pure green, exactly #00FF00. No gradient, no frame lines.
- Nothing in the sprites may be green or close to green. No text, no watermark.

STYLE
- Soft, clean illustration. Each bubble is see-through looking but drawn opaque: a white rim, a very pale pink or aqua inside (#FFE3EF or #DDF6F8), one bright white highlight at the top left. No black outlines.

CELLS (left to right, top row then bottom row)
1. A round bubble, pink inside.
2. A round bubble, aqua inside.
3. A slightly squashed bubble, wobbling.
4. A tiny bubble.
5. Two bubbles stuck together.
6. A bubble with a small heart-shaped highlight.
7. A cluster of three tiny bubbles.
8. A bubble just popping: a broken ring with a few droplets.
```
