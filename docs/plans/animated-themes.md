# Plan: animated themes

For the first update after the public release. Status: built and measured (engine, setting, tags, the 6 themes, frame-rate pacing). Not done yet: the animated README picture.

## Goal

Themes that move a little: petals drifting down, stars twinkling, clouds sliding by, soda bubbles rising. They should feel alive without costing more than a sleeping pet, and they must keep StephsCal's promise of being light on your PC.

## What people get

- **6 animated ready-made themes** in Appearance → More themes, marked with a small "Animated" tag on their tiles
- **Animation in your own themes:** `@keyframes` and `animation` work in the theme maker's CSS box
- **They rest when StephsCal rests:** still while an app is full screen, when you're away, when the PC is locked, or on battery saver, the same as pets
- **They follow the Performance setting:** still on Low, gentle on Medium, smooth on High
- **They follow Windows:** still when Windows' Animation effects are off (Settings → Accessibility → Visual effects)

## Animated themes to ship

| Theme | Built on | What moves | How |
| --- | --- | --- | --- |
| Sakura drift | Sakura | A few petals fall and sway, one at a time | `::before` petals, `transform` only |
| Twinkle night | Starry night | Stars fade in and out at different speeds; now and then a shooting star | `::before` stars, `opacity`; shooting star on `::after` every ~20 s |
| Drifting clouds | Cloud nine | The clouds along the bottom slide slowly sideways | `::before` cloud strip twice as wide, `translateX` loop |
| Soda pop | Peach soda | Bubbles rise from the bottom and pop at the top | `::before` bubbles, `translateY` + `opacity` |
| Snow day | New (winter, for December) | Snowflakes fall softly | `::before` flakes, `transform` |
| Aurora | New (dark) | Green and violet light shifts slowly behind everything | `::before` gradient, `transform` + `opacity`, 20 s+ cycles |

Possible later, for seasons: Floating hearts (Valentine's), Fireflies (summer), Falling leaves (fall).

## Engine work

1. **Keyframes in theme CSS** (`src/widgets/themeCss.ts`, tested)
   - Today all theme CSS is nested under the theme's selector, and CSS doesn't allow `@keyframes` there.
   - `scopedThemeCss` lifts `@keyframes` blocks out to the top level.
   - Each keyframe name gets the theme's id in front (`spin` → `t-abc-spin`), and `animation` / `animation-name` in that theme are rewritten to match. That keeps two themes' `spin` from clashing.
   - The cleaning rules still apply inside keyframes: no `url()` except `data:` pictures, no `@import`.
2. **Pause** (`themeCss.ts`): the scoped CSS adds
   `[data-paused="1"] <scope>, [data-paused="1"] <scope> *, [data-paused="1"] <scope>::before, [data-paused="1"] <scope>::after { animation-play-state: paused !important; }`
   `Canvas.tsx` already sets `data-paused` on every canvas when widgets rest, and stickers already use it.
3. **Performance level**
   - Reuse `general.petAnimation` (light / normal / smooth). It already belongs to the Low/Medium/High presets, so no new background setting is needed. That follows the CLAUDE.md rule that anything that moves must be one of the Performance settings.
   - Rename its label from "Pet animation" to "Animation" (pets and themes). All 9 catalogs need the new text.
   - Light: `animation: none !important` on theme widgets.
   - Normal: as written.
   - Smooth: as written; the ready-made themes may add a second, finer layer here.
   - Set it on `<html>` as `data-animation` alongside `data-paused`.
4. **Reduced motion:** `@media (prefers-reduced-motion: reduce)` stops theme animations. WebView2 follows Windows' Animation effects setting.
5. **Edit mode:** keep animating, but never animate the editor's controls. The existing guard rules already reset them; add `animation: none !important` to that rule.
6. **Tag animated themes:** `isAnimated(css)` (has `@keyframes` or `animation`) shows an "Animated" tag on theme tiles and in the theme maker.

## Rules for the ready-made animations

These keep them cheap. Check them in review:
- Animate only `transform` and `opacity` (the compositor handles those without repainting). Never animate `background-position`, `width`, `box-shadow` or `filter` on large areas.
- At most 2 animated layers per widget (`::before`, `::after`).
- Slow: cycles of 6 s or more, except the occasional shooting star.
- Nothing flashes or blinks faster than once a second.
- Text stays readable: moving things sit behind the text or around the edges, and they're soft.

## Measured (2026-12-08)

Release build, embedded, 6 medium widgets (3 per monitor), two 1920x1080 monitors (164 Hz and 60 Hz), RTX 5080, 28 threads, efficiency mode off. Task Manager-style figures for StephsCal and its WebView2 processes, 40 s each after 25 s to settle. A still theme measured 0.02-0.06% CPU, 0% GPU, about 125 MB.

| | CPU | GPU | Memory |
| --- | --- | --- | --- |
| Animated, browser-driven (first try, any level but Light) | 0.6-0.8% | 1.9-2.6% | +1-9 MB |
| Animated, Medium, paced at 30 fps (shipped) | 0.25-0.42% | 0.34-0.67% | +7-14 MB |
| Animated, High (Smooth: full refresh rate) | 0.82% | 2.13% | +5 MB |
| Animated, Light | same as still | 0% | same |
| Animated, Medium, desktop covered (resting) | 0.02% | 0% | same |

The first try ran every animation at the monitor's refresh rate (164 frames a second here) and missed the GPU target, so at Normal the app now moves theme animations itself, 30 times a second (`src/lib/themePace.ts`): about 3x less CPU and 5x less GPU. A `steps()` test in CSS gave similar savings but loses easing and wouldn't cover your own themes. Aurora (big soft layers) costs the most; Sakura drift and Snow day the least. Animations stop while covered and start again after.

### How it was measured



- Two monitors, 6 widgets on an animated theme, embedded behind the icons, with and without Wallpaper Engine.
- Task Manager, StephsCal processes, before vs after, at Low, Medium and High:
  - CPU: target well under 1% added at Medium
  - GPU: target under 2% added
  - Memory: target under 15 MB added
- Check it really stops when paused (full screen game, locked PC) and at Low.
- If a theme misses the targets, simplify it or leave it out.

## Settings and docs

- No settings version bump expected. Themes are CSS, and `petAnimation` already exists; only its label changes.
- New strings in all 9 catalogs: theme names, "Animated", the renamed "Animation" setting and its hint.
- Theme maker hint: mention `@keyframes` works, and that animations rest with StephsCal.
- README:
  - a features line
  - a short animated picture (WebP or GIF) of the 6 themes, recorded from `shots.html?shot=animated-themes` with a frame-capture step added to `scripts/capture-screenshots.ps1`; PNG still frames as a fallback
- CHANGELOG, and the CLAUDE.md theme notes.
- PRIVACY: no change (nothing new goes online).

## Tests

- `themeCss.test.ts`:
  - keyframes are lifted and renamed
  - references are rewritten
  - two themes don't clash
  - the cleaning still applies inside keyframes
  - the pause and Light rules are present
- Ready-made themes are still valid and need no cleaning (the existing test covers new ones).
- Schema: the renamed setting still migrates (if the key changes).

## Order of work

1. Keyframes lifting and renaming, pause, Light and reduced-motion rules, with tests
2. Rename the Animation setting; the Animated tag
3. The 6 themes, checked in the preview (`preview.html?page=appearance`, `shots.html?shot=more-themes`)
4. Measure on the real desktop; trim anything too costly
5. Screenshots and animated README picture, docs, translations
6. Build, install, test for a few days, then release as an update

## Questions to settle before starting

- Which of the 6 themes to ship (or others you'd like)?
- Should the setting stay "Animation" under Performance, or should themes get their own on/off switch too?
- On at Medium by default (recommended), or off until someone turns it on?
