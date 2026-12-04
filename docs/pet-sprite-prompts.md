# Pet sprite prompts

Prompts the Pet widget's sprite sheets in `assets/pets/` were drawn from, with an image-generating agent (Codex). Use them to redraw or restyle an animal: save the result under the same name. Each prompt stands on its own. Every animal uses the same sheet layout, so the app can play any of them; only what happens in each row differs.

## Sheet layout (all animals)

- PNG, transparent background, **512 × 640 px**: 8 columns × 10 rows of **64 × 64** frames, read left to right.
- The app shows frames at 2× (128 px) with crisp pixels.
- The animal faces **right**, feet on the same line near the bottom of the frame, centered, the same size in every frame.
- Rows:

| Row | Name | Plays |
| --- | --- | --- |
| 1 | idle | loop |
| 2 | idle-alt | loop |
| 3 | doze (falling asleep) | once, ends in the row 4 pose |
| 4 | sleep | loop |
| 5 | sleep-alt | loop |
| 6 | wake | once, ends in the row 1 pose |
| 7 | scared | once |
| 8 | wave | once |
| 9 | look (8 still poses), or chase (run loop) for the cat | depends |
| 10 | happy (cat: pounce) | once |

- Look poses (row 9), by column: 1 ahead, 2 up and ahead, 3 straight up, 4 at the viewer, 5 down and ahead, 6 down at its feet, 7 back over its shoulder, 8 up and back.
- File names: `panda.png`, `otter.png`, `cat.png` (plus `cat-yarn.png`), `yorkie.png`, `chihuahua.png`, `pug.png` in `assets/pets/`.
- Each animal also has a **moves sheet** (`<animal>-moves.png`, see [Moves sheets](#moves-sheets) below) so it can walk about, follow the pointer, greet you and so on. Without it the pet stays in its spot and only turns its head.

## Panda

```text
Draw an original, cute pixel-art sprite sheet of a PANDA for a desktop pet app, and save it as panda.png.

SHEET RULES
- PNG with a transparent background, exactly 512x640 px: 8 columns x 10 rows of 64x64 frames, read left to right.
- Real pixel art: hard pixel edges, no blur, no anti-aliasing into the background, a soft dark outline, about 24 colors, kawaii style with big shiny eyes and blush.
- The panda faces RIGHT, is centered in every frame, stays the same size (about 52x52), and its feet/bottom sit on the same line (y = 60) in every frame.
- No text except a small "z" or "!" where noted. No background, no ground shadow.
- Frames flow smoothly; looping rows loop back to their first frame without a jump.

ROWS (top to bottom)
1. idle (loop): standing on all fours or sitting, blinking, slow breathing bob.
2. idle-alt (loop): sitting and eating a green bamboo stalk: lifts it, bites, chews with puffed cheeks, lowers it.
3. doze (plays once): sitting, eyelids droop, a drool bubble grows, head nods twice, then tips over flat on its belly. The last frame matches the first frame of row 4.
4. sleep (loop): lying flat on its belly, back rising and falling, a small "z" drifts up.
5. sleep-alt (loop): asleep sitting up, head nodding, a drool bubble growing and popping.
6. wake (plays once): from lying flat, lifts its head, big yawn, rubs one eye with a paw, sits up. Ends in the row 1 pose.
7. scared (plays once): jolts up with fur puffed and eyes wide, a small "!" above, lands and blinks.
8. wave (plays once): sitting, raises one paw and waves it side to side, then lowers it.
9. look (8 STILL poses, not an animation; the app picks one to face the mouse): the panda is lazy, so it stays sitting and only its head and eyes turn. By column: 1 looking ahead (right), 2 up and ahead, 3 straight up, 4 at the viewer, 5 down and ahead, 6 down at its feet, 7 back over its shoulder (left), 8 up and back.
10. happy (plays once): a happy wiggle with closed smiling eyes, a small pink heart pops up above.

HOW
Generate each row as its own large image on a flat solid background, then use Python (Pillow) to remove the background, scale down with nearest-neighbor to 64x64 frames, line up the feet, and assemble the sheet. Check that the file is exactly 512x640, every frame is transparent around the panda, and the panda doesn't jump in size or position between frames.
```

## Otter

```text
Draw an original, cute pixel-art sprite sheet of a river OTTER for a desktop pet app, and save it as otter.png.

SHEET RULES
- PNG with a transparent background, exactly 512x640 px: 8 columns x 10 rows of 64x64 frames, read left to right.
- Real pixel art: hard pixel edges, no blur, no anti-aliasing into the background, a soft dark outline, about 24 colors, kawaii style with big shiny eyes, a light face and whiskers.
- The otter faces RIGHT, is centered in every frame, stays the same size (about 52x52), and its feet/bottom sit on the same line (y = 60) in every frame.
- No text except a small "z" or "!" where noted. No background, no ground shadow.
- Frames flow smoothly; looping rows loop back to their first frame without a jump.

ROWS (top to bottom)
1. idle (loop): standing up on its hind legs, little paws together on its chest, whiskers twitching, blinking.
2. idle-alt (loop): playful little hops in place, a bounce with a tail swish, landing back where it started.
3. doze (plays once): yawns, then flops over onto its back with paws on its chest. The last frame matches the first frame of row 4.
4. sleep (loop): lying flat on its back, belly rising and falling, paws folded, a small "z" drifts up.
5. sleep-alt (loop): lying on its back asleep, holding a small smooth gray pebble on its chest, a small "z".
6. wake (plays once): rolls over from its back, shakes its head, stands up on its hind legs. Ends in the row 1 pose.
7. scared (plays once): jumps up with fur puffed and eyes wide, a small "!" above, lands and blinks.
8. wave (plays once): standing up, waves one little paw, then lowers it.
9. look (8 STILL poses, not an animation; the app picks one to face the mouse): standing up, head and eyes turn (the upper body may lean a little). By column: 1 looking ahead (right), 2 up and ahead, 3 straight up, 4 at the viewer, 5 down and ahead, 6 down at its feet, 7 back over its shoulder (left), 8 up and back.
10. happy (plays once): claps its paws and does a little spin, a small pink heart pops up above.

HOW
Generate each row as its own large image on a flat solid background, then use Python (Pillow) to remove the background, scale down with nearest-neighbor to 64x64 frames, line up the feet, and assemble the sheet. Check that the file is exactly 512x640, every frame is transparent around the otter, and the otter doesn't jump in size or position between frames.
```

## Cat

```text
Draw an original, cute pixel-art sprite sheet of a CAT (gray tabby) for a desktop pet app, and save it as cat.png. Also draw cat-yarn.png (described at the end).

SHEET RULES
- PNG with a transparent background, exactly 512x640 px: 8 columns x 10 rows of 64x64 frames, read left to right.
- Real pixel art: hard pixel edges, no blur, no anti-aliasing into the background, a soft dark outline, about 24 colors, kawaii style with big shiny eyes, pink nose and inner ears.
- The cat faces RIGHT, is centered in every frame, stays the same size (about 52x52), and its feet/bottom sit on the same line (y = 60) in every frame.
- No text except a small "z" or "!" where noted. No background, no ground shadow.
- Frames flow smoothly; looping rows loop back to their first frame without a jump.

ROWS (top to bottom)
1. idle (loop): sitting upright, tail curling slowly, blinking.
2. idle-alt (loop): sitting, licking a raised front paw, then washing its face with it.
3. doze (plays once): tucks its paws under and settles into a loaf, eyes close. The last frame matches the first frame of row 4.
4. sleep (loop): a loaf (paws tucked, tail around its body), breathing, a small "z" drifts up.
5. sleep-alt (loop): curled on its side asleep, hugging a small pink ball of yarn, a small "z".
6. wake (plays once): stands, a big stretch (front low, back end up, tail high), then sits. Ends in the row 1 pose.
7. scared (plays once): arched back, puffed-up tail, hops sideways, a small "!" above, then lands.
8. wave (plays once): sitting, raises one paw and waves it, then lowers it.
9. chase (loop): a full running cycle to the right, ears forward, eyes locked on something ahead, tail out behind.
10. pounce (plays once): crouches with its back end wiggling, pounces forward and bats at something in front of it with both paws, then sits up pleased.

YARN BALL (separate file cat-yarn.png)
- PNG with a transparent background, exactly 256x32 px: 8 frames of 32x32 in one row.
- A small pink ball of yarn (about 14x14) with a short loose thread, rolling to the right (loop), resting on y = 28. Same pixel-art style and outline as the cat.

HOW
Generate each row as its own large image on a flat solid background, then use Python (Pillow) to remove the background, scale down with nearest-neighbor to 64x64 frames, line up the feet, and assemble the sheet. Check that cat.png is exactly 512x640 and cat-yarn.png exactly 256x32, every frame is transparent around the drawing, and the cat doesn't jump in size or position between frames.
```

## Yorkie

```text
Draw an original, cute pixel-art sprite sheet of a YORKSHIRE TERRIER (Yorkie) puppy for a desktop pet app, and save it as yorkie.png.

SHEET RULES
- PNG with a transparent background, exactly 512x640 px: 8 columns x 10 rows of 64x64 frames, read left to right.
- Real pixel art: hard pixel edges, no blur, no anti-aliasing into the background, a soft dark outline, about 24 colors, kawaii style with big shiny eyes. Silky steel-blue back and golden-tan head, chest and legs, small upright ears, a little top-knot.
- The Yorkie faces RIGHT, is centered in every frame, stays the same size (about 52x52), and its feet/bottom sit on the same line (y = 60) in every frame.
- No text except a small "z" or "!" where noted. No background, no ground shadow.
- Frames flow smoothly; looping rows loop back to their first frame without a jump.

ROWS (top to bottom)
1. idle (loop): sitting, tail wagging gently, tongue out panting, blinking.
2. idle-alt (loop): lying down, licking its front paws.
3. doze (plays once): turns around once and curls up into a ball, nose tucked to tail, eyes close. The last frame matches the first frame of row 4.
4. sleep (loop): curled up in a ball, breathing, a small "z" drifts up.
5. sleep-alt (loop): asleep stretched out on its side with legs out, paws twitching as if dreaming, a small "z".
6. wake (plays once): lifts its head, stands, gives a big full-body shake, sits. Ends in the row 1 pose.
7. scared (plays once): a startled little jump with ears back and eyes wide, a small "!" above, lands.
8. wave (plays once): sitting, lifts one front paw like "shake a paw", waves it, lowers it.
9. look (8 STILL poses, not an animation; the app picks one to face the mouse): sitting, head and eyes turn, with a curious head tilt. By column: 1 looking ahead (right), 2 up and ahead, 3 straight up, 4 at the viewer, 5 down and ahead, 6 down at its feet, 7 back over its shoulder (left), 8 up and back.
10. happy (plays once): tail wagging fast, a little hop, a small pink heart pops up above.

HOW
Generate each row as its own large image on a flat solid background, then use Python (Pillow) to remove the background, scale down with nearest-neighbor to 64x64 frames, line up the feet, and assemble the sheet. Check that the file is exactly 512x640, every frame is transparent around the dog, and the dog doesn't jump in size or position between frames.
```

## Chihuahua

```text
Draw an original, cute pixel-art sprite sheet of a CHIHUAHUA puppy for a desktop pet app, and save it as chihuahua.png.

SHEET RULES
- PNG with a transparent background, exactly 512x640 px: 8 columns x 10 rows of 64x64 frames, read left to right.
- Real pixel art: hard pixel edges, no blur, no anti-aliasing into the background, a soft dark outline, about 24 colors, kawaii style with big shiny eyes. Fawn coat, very big upright ears, tiny body.
- The Chihuahua faces RIGHT, is centered in every frame, stays the same size (about 52x52 including ears), and its feet/bottom sit on the same line (y = 60) in every frame.
- No text except a small "z" or "!" where noted. No background, no ground shadow.
- Frames flow smoothly; looping rows loop back to their first frame without a jump.

ROWS (top to bottom)
1. idle (loop): sitting, a tiny shiver, ears twitching, blinking.
2. idle-alt (loop): playing with a small brown stuffed monkey toy: grabs it, shakes it side to side, drops it and paws at it.
3. doze (plays once): steps onto a small red heated pad, turns once and curls up on it, eyes close. The last frame matches the first frame of row 4.
4. sleep (loop): curled up in a ball on the red heated pad, tiny wavy warm lines rising, breathing, a small "z".
5. sleep-alt (loop): asleep under a small soft blue blanket, only its head and big ears poking out, the blanket rising and falling, a small "z".
6. wake (plays once): pops its head up, stands, a quick shake, sits. Ends in the row 1 pose.
7. scared (plays once): a trembling startled jump with huge eyes and ears flat back, a small "!" above, lands.
8. wave (plays once): sitting, lifts one tiny front paw, waves it, lowers it.
9. look (8 STILL poses, not an animation; the app picks one to face the mouse): sitting, head and big ears turn, with a curious head tilt. By column: 1 looking ahead (right), 2 up and ahead, 3 straight up, 4 at the viewer, 5 down and ahead, 6 down at its feet, 7 back over its shoulder (left), 8 up and back.
10. happy (plays once): spins around in place excitedly, a small pink heart pops up above.

HOW
Generate each row as its own large image on a flat solid background, then use Python (Pillow) to remove the background, scale down with nearest-neighbor to 64x64 frames, line up the feet, and assemble the sheet. Check that the file is exactly 512x640, every frame is transparent around the dog, and the dog doesn't jump in size or position between frames.
```

## Pug

```text
Draw an original, cute pixel-art sprite sheet of a PUG puppy for a desktop pet app, and save it as pug.png.

SHEET RULES
- PNG with a transparent background, exactly 512x640 px: 8 columns x 10 rows of 64x64 frames, read left to right.
- Real pixel art: hard pixel edges, no blur, no anti-aliasing into the background, a soft dark outline, about 24 colors, kawaii style with big round shiny eyes. Fawn coat, a black flat muzzle and black velvety folded ears, a few soft forehead wrinkles, a chubby round body and a tail curled tight over its back.
- The pug faces RIGHT, is centered in every frame, stays the same size (about 52x52), and its feet/bottom sit on the same line (y = 60) in every frame.
- No text except a small "z" or "!" where noted. No background, no ground shadow.
- Frames flow smoothly; looping rows loop back to their first frame without a jump.

ROWS (top to bottom)
1. idle (loop): sitting upright, proud and proper, chest out, curly tail wiggling a little, snuffly breathing, blinking.
2. idle-alt (loop): lying down like a posh little gentleman: front paws neatly crossed in front of him, head held high, perfect form; only blinks, a slow breath and the odd smug little snort.
3. doze (plays once): sitting, eyes droop, head nods, then he turns once and curls up into a tight round ball, nose tucked to his curly tail. The last frame matches the first frame of row 4.
4. sleep (loop): curled up in a tight round ball, nose to tail, breathing, tiny snore puffs, a small "z" drifts up.
5. sleep-alt (loop): asleep on his side stretched out as far as he can go, all four legs straight out and stiff like a plank, tongue poking out, a small "z"; only his belly rises and falls.
6. wake (plays once): lifts his head, a big snorty yawn, a full-body shake, sits. Ends in the row 1 pose.
7. bark (plays once, in place of being scared: he never gets scared, he barks): plants his feet, puffs up, barks twice with his mouth wide open and small sound-burst lines in front of his mouth (no letters), then settles back to sitting.
8. wave (plays once): sitting, lifts one front paw, waves it, lowers it.
9. look (8 STILL poses, not an animation; the app picks one to face the mouse pointer as it moves): sitting, eyes on the pointer, and in every pose his head is twisted into a big quizzical pug head tilt, alternating the side of the tilt from column to column so his head twists back and forth as the pointer moves. By column: 1 looking ahead (right), 2 up and ahead, 3 straight up, 4 at the viewer, 5 down and ahead, 6 down at its feet, 7 back over its shoulder (left), 8 up and back.
10. happy (plays once): a happy wiggle of its whole back end with its curly tail, a small pink heart pops up above.

HOW
Generate each row as its own large image on a flat solid background, then use Python (Pillow) to remove the background, scale down with nearest-neighbor to 64x64 frames, line up the feet, and assemble the sheet. Check that the file is exactly 512x640, every frame is transparent around the dog, and the dog doesn't jump in size or position between frames.
```

## Moves sheets

A second sheet per animal: walking and running (to wander about and follow the pointer) and more reactions. Paste each prompt into the same chat that drew that animal: it already knows the style and the character, so the prompts only say what to add.

- PNG, transparent background, **512 × 512 px**: 8 columns × 8 rows of **64 × 64** frames: the same character, size and feet line as the main sheet.
- Walking and running are drawn in place; the app moves the pet.

| Row | Name | Plays |
| --- | --- | --- |
| 1 | walk | loop |
| 2 | run | loop |
| 3 | greet (it notices you) | once |
| 4 | play | once |
| 5 | sniff | loop |
| 6 | stretch | once |
| 7 | yawn | once |
| 8 | trick, or look (8 still poses) for the cat | once |

- File names: `panda-moves.png`, `otter-moves.png`, `cat-moves.png`, `yorkie-moves.png`, `chihuahua-moves.png`, `pug-moves.png` in `assets/pets/`.

### Panda moves

```text
Make more frames for this panda: a second sheet, panda-moves.png, in the same style and size as panda.png. 512x512, 8 columns x 8 rows of 64x64 frames, facing right, feet on the same line as panda.png. Draw walking and running in place (the app moves it across the screen).

1. walk (loop): a slow, lazy waddle
2. run (loop): a clumsy, bouncy gallop
3. greet (once): sits up, ears perk, waves a paw
4. play (once): rolls on its back kicking its paws, then rolls back up
5. sniff (loop): nose to the ground
6. stretch (once): front paws forward, back end up
7. yawn (once): a huge sitting yawn
8. trick (once): a forward somersault, lands sitting a little dizzy
```

### Otter moves

```text
Make more frames for this otter: a second sheet, otter-moves.png, in the same style and size as otter.png. 512x512, 8 columns x 8 rows of 64x64 frames, facing right, feet on the same line as otter.png. Draw walking and running in place (the app moves it across the screen).

1. walk (loop): a quick low scurry
2. run (loop): fast bounding lopes
3. greet (once): pops up on its hind legs, hops and claps
4. play (once): pounces forward, rolls over, pops back up
5. sniff (loop): nose down, whiskers twitching
6. stretch (once): a long stretch nose to tail, then stands up
7. yawn (once): standing, a big yawn with its little arms up
8. trick (once): on its back spinning its pebble, then stands up
```

### Cat moves

```text
Make more frames for this cat: a second sheet, cat-moves.png, in the same style and size as cat.png. 512x512, 8 columns x 8 rows of 64x64 frames, facing right, feet on the same line as cat.png. Draw walking and running in place (the app moves it across the screen).

1. walk (loop): an elegant walk, tail up
2. run (loop): zoomies, low and fast, ears back
3. greet (once): tail straight up and quivering, a slow happy blink
4. play (once): rears up and bats the air with both paws
5. sniff (loop): head low, sniffing, tail swaying
6. stretch (once): front paws forward, back end up, tail high
7. yawn (once): a wide sitting yawn
8. look (8 still poses, not an animation): sitting, head turned: 1 ahead, 2 up and ahead, 3 straight up, 4 at the viewer, 5 down and ahead, 6 down at its feet, 7 back over its shoulder, 8 up and back
```

### Yorkie moves

```text
Make more frames for this Yorkie: a second sheet, yorkie-moves.png, in the same style and size as yorkie.png. 512x512, 8 columns x 8 rows of 64x64 frames, facing right, feet on the same line as yorkie.png. Draw walking and running in place (the app moves it across the screen).

1. walk (loop): a bouncy little trot
2. run (loop): a fast happy run, ears flapping, tongue out
3. greet (once): perks up, tail wagging hard, a little hop
4. play (once): a play bow, then a bounce
5. sniff (loop): nose to the ground, tail wagging slowly
6. stretch (once): a downward-dog stretch, then sits
7. yawn (once): a big squeaky yawn, then a head shake
8. trick (once): scratches behind its ear with a back paw
```

### Chihuahua moves

```text
Make more frames for this Chihuahua: a second sheet, chihuahua-moves.png, in the same style and size as chihuahua.png. 512x512, 8 columns x 8 rows of 64x64 frames, facing right, feet on the same line as chihuahua.png. Draw walking and running in place (the app moves it across the screen).

1. walk (loop): a quick, prancing little walk
2. run (loop): zoomies, ears back, tiny legs a blur
3. greet (once): ears shoot up, a little jump, tail wagging
4. play (once): a play bow, a quick spin and a bounce
5. sniff (loop): nose to the ground, ears swivelling
6. stretch (once): front paws forward, back end up
7. yawn (once): a big yawn with its tongue curling
8. trick (once): a full-body shake from ears to tail
```

### Pug moves

```text
Make more frames for this pug: a second sheet, pug-moves.png, in the same style and size as pug.png. 512x512, 8 columns x 8 rows of 64x64 frames, facing right, feet on the same line as pug.png. Draw walking and running in place (the app moves it across the screen).

1. walk (loop): a dignified waddly little trot, head up, curly tail bobbing
2. run (loop): zoomies, low and fast, ears flapping, tongue out
3. greet (once): perks up, a big head tilt one way then the other, wiggles his back end
4. play (once): a play bow, then a bounce
5. sniff (loop): nose to the ground, snuffling
6. stretch (once): front paws forward, back end up, then sits
7. yawn (once): a big yawn with its tongue curling, then a head shake
8. trick (once): a slow quizzical head tilt to one side, then all the way to the other, then back to straight
```
