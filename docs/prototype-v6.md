# Prototype v6: Strooien and Geluiden, the second and third Bazibo activities (30 Dec 2026)

After Klank ([prototype-v5.md](prototype-v5.md)) the research's order
([research/2026-12-gielsbos-and-start-to-print.md](research/2026-12-gielsbos-and-start-to-print.md), section 4) went on
with **Strooien** (from Bazibo's Rusttafel "Strooien") and **Geluiden** (Bazibo's Boerderijgeluiden without the quiz),
both in Luwte's adult, calm style. Preview only; nothing to a store.

## Strooien: soft sand poured from the hands

**Sand seen from the side on a dark wooden ledge in the evening**, a warm dark wall behind it. No tray to fill, no
picture to copy, nothing counted.

- **Every hand pours its own stream** where it is (a palm a broader one); the grains fall, heap up and slide gently off
  a steep side. A grain on a ridge sometimes runs two cells across and one down, so a heap lies at about 35 degrees,
  as dry sand does, not in 45-degree stairs; a grain that slides waits now and then (`flow`), so a heap settles over a
  moment, never at once. A falling grain gathers speed (two cells a step after the first), so a stream thins as it
  falls (`core/strooi.js` `step`).
- **Each new touch pours the next colour**, and a hand held still turns to the next after four seconds, so the sand
  lies in soft layers. The colours one after another alternate light and dark, so two layers that lie on each other
  always differ clearly, also in grey (`sandColours`: each colour solved for its luminance after the grey filter).
- **It never runs full, and nothing is ever deleted on the heap.** The peak is the highest surface (each column's first
  grain from the top that is not falling; a stream in the air is not the heap). While it stands at the cap (58 % of the
  screen), a stream onto the high heap runs thinner (together never more than the glide carries away, however many
  hands) and the whole sand sinks as one body in one even glide of 0.6 to 1.2 rows a second (3 to 6 px/s): the layer
  moves a part of a cell (a CSS transform), then the model a whole row, the bottom row out under the ledge. On and off
  with hysteresis, so streams never flick thick and thin. A touch on the heap pours on top of it there: a touch is never
  refused. (Three earlier designs of this, draining single bottom cells, a flow along a plateau and a deleting
  backstop, failed review: jitter, pillars, sand vanishing; see Scores.)
- **Heaps, never pillars or spires**: a side steeper than 45 degrees slides at once; a grain falling past does not hold
  a grain beside it; a palm pours 1.2 times the grains and 1.3 times the width (never a solid falling block).
- **What a touch shows**: the light under every touch (as in every scene) and the stream; nothing else moves by
  itself, and once every grain lies still the scene sleeps (with no hands the heap settles quickly).
- **Drawn smooth**: the model is a grid of cells of about 5 CSS px; the canvas has three pixels a cell side, each pixel
  reading a soft field of the four cells round it (a cell five parts, its neighbours one each), sand where that is half
  or more with an anti-aliased edge, in the colour that weighs most there; every pixel its own small shade. That body
  is every grain lying still, on the floor or on a still grain; a grain in the air is a small 2 x 2 px grain (a stream
  stays grains). Only the pixels round the cells that changed are drawn again; a sinking row moves the picture's pixels
  (no redraw).

### The sound: one steady hiss

`audio.js` `pour`: band-passed noise, while anything pours, coming in over about 0.2 s and going over about 0.3 s
(never a burst), a little fuller for more hands (at most 1.5 times one stream's gain). Measured offline
(`tools/call-loudness.mjs`, K-weighted as EBU R128 measures loudness, its loudest 400 ms): **one stream 7.8 dB under a
Water note, five streams 4.3 dB under**; Prikkelarm (darker, softer) 13.8 dB under. It is a quiet bed under the
hands, not an answer. None after the session's end.

### The presets

| | Prikkelarm (Beweging Stil) | Gewoon | Prikkelrijk (Drukte Meer) |
|---|---|---|---|
| Colours | three quiet sand tones | five | seven |
| Stream | thin (one grain a step) | two grains | three, wider |
| Falling | none: each grain laid at once where it rests | falls, heaps, slides | the same, a little readier to slide |
| At the cap | the heap grows wider; a full width sinks a row in 1 s, at most every second | thinner streams, a slow glide | the same |
| Hiss | darker and softer | | |

Prikkelarm here means grey and still (Beweging Stil with Kleuren Grijs); Alles stil keeps Gewoon's colours. **Reduced
motion** (the tablet's setting, and Beweging Stil): no grain falls or flows across the screen; each is laid at once
where it would come to rest (down its column, then down the heap's side as a grain would roll), a faint still line
runs from the pouring hand down to the heap, and what was still falling when reduced motion began comes down at once.

## Geluiden: animals that call when touched

**Animals at the edge of a meadow at dusk**: a cow, a sheep, a horse and a duck (Prikkelarm); with a hen and a cat
(Gewoon); with a pig and a dog (Prikkelrijk). No question, no right or wrong, nothing to find.

- **The whole screen answers.** It is cut into one area per animal (two rows on a tablet held wide, two columns on one
  held upright, each area at least 120 px either way); a touch anywhere calls the animal of its area. A finger that
  slides well into the next area calls that animal too; a tremor on a border is not a new touch.
- **What a touch shows**: the animal's call (its real recording), a soft warm light that comes up behind it and fades
  when the call is over, and a lift: it turns up from its feet by about 1.6 degrees (2.2 at Prikkelrijk) while it
  calls and settles over 0.6 s, never a bounce or a shake. A hand that rests on it keeps its light softly on.
- **A slide or a tremor**: the next animal calls only once the hand is at least 40 px (or the carer's slide) into its
  area for 0.2 s, never back to the one it just called within a second; the screen's own edges are not borders.
- **One voice per animal**: a touch on an animal that still calls adds no second call (its light comes back up, the
  lift goes on). **At most three animals call at once**; a fourth fades the oldest over a moment, and each new call is
  softer the more call already (1/sqrt(1 + n)).
- **The pictures** are flat, adult, in profile, realistic in proportion, made for Luwte (generated, provenance in
  [reference/art-credits.md](reference/art-credits.md)); each gets a soft rim against the meadow, light round a dark
  animal and dark round a light one, so it stands clear in grey. The animals stand a little off a grid, half of them
  facing the other way, the back row smaller (a meadow, not a board), sized by a squeezed real scale (a cow larger than
  a hen, the small ones still easy to see).

### The sound: Bazibo's recordings, each as loud as a Water note

The eight recordings are Bazibo's, copied byte for byte: Freesound sounds under CC0 1.0, already trimmed, cleaned and
normalised to -16 LUFS there ([reference/sound-credits.md](reference/sound-credits.md), with every source page,
author and change, and the SHA-256 of each file). In Luwte each call gets (`audio.js` `call`, `core/geluiden.js`):

- **a gain measured offline** (`trim`) so that its loudest 400 ms is **1 dB under a Water note's** (the dog **3 dB**
  under: its bark has the sharpest start of the eight). Measured: all eight at -1.0 dB (the pig -1.0, the dog -3.0),
  within 0.1 dB of each other; peaks 0.09 to 0.13 (a Water note 0.073); the first 10 ms silent;
- **an even rise of 30 ms** (90 ms at Prikkelarm, which also rounds it with a low-pass at 2.6 kHz and plays it a fifth
  softer): no click, a bark's start softened;
- the carer's volume, the session's fade and the change between two steps over it, as for every sound.

The files are fetched from the app's own origin when Geluiden is laid out (no sound, no audio context needed) and
decoded on the first touch; a call that is decoded later than 0.8 s after its touch is dropped (it would not belong to
anything on the screen any more). The service worker caches them (offline).

### The presets

| | Prikkelarm (Beweging Stil) | Gewoon | Prikkelrijk (Drukte Meer) |
|---|---|---|---|
| Animals | cow, sheep, horse, duck (grey and still) | and hen, cat | and pig, dog |
| Calls | a fifth softer, rounder (low-pass), a slower rise | as measured | as measured |
| Light | 0.9 | 0.92 | full |
| Lift | none | about 1.6 degrees | about 2.2 |

A preset that changes the set of animals lays the meadow out anew (the scan ring follows: `sigOf` in the scene, the
ring's count checked in `main.js`). **Reduced motion**: no lift, the light only (opacity).

## The rest of Luwte, for both

- **Touch sensitivity per profile** (`gate.js`): a touch that must stay pours or calls once it has; a repeat is the
  same touch; a palm left out does nothing.
- **The corner**: held one second, the carer screen; a touch there still pours (Strooien) or calls the animal of that
  corner (Geluiden).
- **Switch scanning**: Strooien's ring goes over spouts along the top (five wide, three upright, above where the heap
  may stand), a press pours a short stream there for 1.4 s; Geluiden's ring goes over the animals, a press calls the
  ringed one.
- **The sequence**: both are steps like any scene (their pictures in the strip and in the change between steps).
- **After the session's end**: a touch still answers, faintly and silently (a quarter of the stream; a faint light).
- **The chooser**: seven pictures, the four scenes in a row and the three activities centred below them (tablet held
  wide); two by two with Geluiden in the middle below (upright). Every picture keeps 3:4 where the height allows, and
  is never under 120 px wide (on a phone a little cut at top and bottom); on a short wide screen (a phone held wide)
  the title is smaller and the names under the pictures go (each keeps its name for a screen reader).
- **The carer screen**: the three activities on a row under the four scenes, each marked "activiteit"; while one is
  chosen a line says what it does and what Prikkelarm and Prikkelrijk change (Dutch and English). The "Andere scène
  kiezen" button's icon now shows the chooser's seven tiles (four over three), not four.

## Checks

- **Unit tests** (`npm test`): 141, all green; 24 new in `tests/unit/strooi.test.mjs` and `tests/unit/geluiden.test.mjs`
  (falling and heaping, nothing lost, the stream thinning, a touch on the heap, never full with heavy pouring and
  palms, nothing deleted at the cap, settled stays settled (no wrapping counter), still once nothing moves, reduced
  motion's laying and its cap, settleAir, resize, the dirty rectangle, the presets, the colours' steps in grey and
  against the wall, the hiss caps; the animals' sets, areas over the whole screen, voices and gains, the pose, every
  recording's CC0 row, every picture's provenance row).
- **Playwright e2e**: 277 (213 before; 27 in `tests/e2e/strooien.spec.mjs`, 25 in `tests/e2e/geluiden.spec.mjs`, both
  activities added to the scan ring's measured contrast and the light under every touch; the chooser tests for seven
  tiles). Among them: the sand kept through a preset and Alles stil (opaque pixels at 95 % or more), the hiss stopped on
  the carer screen, the chooser and a hidden page, five hands at Prikkelrijk at the cap for 30 s (height at most 0.62,
  the glide at most 1.25 rows a second, the change between frames after taking out the glide at most 5 % in the
  median), ten fingers on a phone never filling it, nothing left in the air when Prikkelarm is chosen mid-pour; every
  call and the hiss rendered offline and K-weighted (`tests/e2e/loudness.mjs`), the animals at least 1.8:1 against the
  meadow in grey, every sand colour at least 2:1 against the wall in grey, a 2 x 25 px tremor on a border, a slide along
  the screen's edge, Alles stil keeping the animals, axe on the chooser and the carer screen.
- **Loudness** (`tools/call-loudness.mjs`, the loudest 400 ms K-weighted): see the two sound sections; checked in the
  e2e tests, never by ear.
- **Films**: `tools/shoot-v6.mjs` (both activities, the presets, a phone, the chooser), GIFs with `tools/gifs-v3.sh`, on
  the agent host in `~/.local/state/experiments/luwte-strooien-geluiden/films/`.

## Scores

Four rounds on 30 Dec 2026, from both stakeholders' views. Opus: two independent reviewers, one for the player (calm,
safety, response, access, NAH and adult fit), one for the carer (words, speed, layout, correctness, access), both
driving the branch preview in a memory-capped browser and measuring (pixels, loudness offline, frame cost, the model in
node). agy (Gemini, read-only, from the code and screenshots; it also ran the model in node) scored both views. Target
8, a goal, not a gate.

**Strooien**

| Round | Opus player (calm / safety / response / access / fit) | Opus carer (words / speed / layout / correct / access) | agy player (calm / safety / response / access) | agy carer (words / speed / layout / correct) | Main changes after it |
|---|---|---|---|---|---|
| 1 | 6 / 7 / 7 / 6 / 8 | 7 / 8 / 8 / 4 / 8 | 8 / 6 / 7 / 7 | 7 / 8 / 7 / 5 | Sand turned invisible after a preset (palette shrank); the hiss went on over the carer screen and the chooser; the heap could fill the screen; reduced motion sank row by row |
| 2 | 6 / 7 / 8 / 8 / 7 | 8 / 8 / 8 / 6 / 9 | 8 / 8 / 8 / 8 | 8 / 9 / 9 / 6 | An 8-bit step stamp wrapped (heaps flickered); draining made the heap shimmer; sand ran out in mid-air at Prikkelrijk (a pillar) |
| 3 | 7 / 8 / 7 / 8 / 8 | 8 / 8 / 8 / 7 / 9 | 8 / 8 / 7 / 8 | 8 / 9 / 9 / 5 | The plateau flow and backstop deleted most sand at the cap and cost 20x; pours cut off while full; the glide paused |
| 4 | 8 / 8 / 8 / 8 / 8 | 9 / 8 / 9 / 8 / 9 | 8 / 8 / 8 / 8 | 9 / 9 / 9 / 7 | (agy's four: falling grains froze when reduced motion began; ten fingers on a phone outpoured the glide; a steep-slide off-by-one; a resize marked falling grains still: all fixed after round 4, with tests) |

**Geluiden**

| Round | Opus player | Opus carer | agy player | agy carer | Main changes after it |
|---|---|---|---|---|---|
| 1 | 7 / 8 / 6 / 6 / 7 | 7 / 8 / 8 / 8 / 8 | 7 / 8 / 8 / 7 | 7 / 8 / 6 / 7 | A tremor on a border made back-and-forth calls; the glow clipped; horse and hen too dark in grey; the phone chooser clipped a tile; blue fringe on the pictures; Alles stil took animals away |
| 2 | 8 / 9 / 8 / 7 / 7 | 8 / 8 / 8 / 8 / 9 | 9 / 8 / 8 / 8 | 9 / 9 / 9 / 7 | The slide rule counted the screen's own edges; calls queued through the end; the first scan ring before the picture loaded |
| 3 | 8 / 9 / 8 / 8 / 7 | 8 / 8 / 8 / 8 / 9 | 9 / 9 / 9 / 9 | 9 / 9 / 9 / 9 | The hen a quarter lighter in grey |
| 4 | 8 / 9 / 8 / 8 / 7 | 9 / 8 / 9 / 8 / 9 | 9 / 9 / 9 / 9 | 9 / 9 / 9 / 9 | The pig drawn again (it smiled) |

No HIGH or MEDIUM finding is open. Under 8: Geluiden's adult fit (7, Opus player): farm animals are a classic toddler
toy; a dusk or nature set (birdsong, an owl, frogs, rain) would suit NAH adults better, and needs new CC0 recordings
checked as Bazibo's were (not done here). Open LOW: at Prikkelarm a long pour with several hands lays thin wavy stripes
in the heap's top band; at the cap a thinned stream looks dotted; Prikkelarm's full-width sink is a 1 s glide, not a
crossfade; the lower flanks of a full heap look speckled; a little speckle under the horse's mane.

## Frame rate

`tools/luwte-fps.py` (now with Strooien: two hands pouring and moving, five fingers, switch pours; Geluiden: two hands
touching animal after animal, five fingers, switch presses, idle) on GitHub Actions' clean runner
(`.github/workflows/fps.yml`, PR #14 at 0f8253c, 4x CPU slowing, headless Chromium with a software compositor). The
workflow may now take 30 minutes (seven scenes, three passes).

| | Strooien pour / fingers / scan | Geluiden tap / fingers / scan / idle |
|---|---|---|
| Tablet 1180x820, colour | 60 / 60 / 60 fps (work 6.4 / 4.5 / 5.2 ms a frame) | 60 / 60 / 60 / 60 (0.3 to 0.4 ms) |
| Tablet, grey palette and the strip | 60 / 60 / 60 (8.4 / 5.4 / 6.4 ms; p95 up to 17.6) | 60 / 60 / 60 / 60 (0.6 to 0.9 ms) |
| Phone 390x844 | 60 / 60 / 60 (3.0 to 3.2 ms) | 60 / 60 / 60 / 60 |
| Phone, grey and the strip | 58 / 60 / 60 | 60 / 60 / 60 / 60 |

Strooien is the heaviest scene (the sand model and its smooth drawing round what changed); its p95 of up to 17.6 ms in
grey on the tablet is the first scene near a frame's 16.7 ms on this stand-in. On a real cheap tablet this is to be
measured (not done).

## Not done here

- Kleur vloeit and Samen, the research's last two activities.
- Nature and home sounds for NAH adults (rain, birds, a church bell, coffee): Geluiden has only Bazibo's eight farm
  recordings; more would need new CC0 recordings, checked as Bazibo's were.
- Per profile which scenes and activities the chooser shows (roadmap `profiles-8`): the chooser now has seven pictures.
- Nothing tried with a carer, a resident or a real tablet; the sound only measured, never heard.
