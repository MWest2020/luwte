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
- **It never runs full.** Once the heap (only the grains lying still; a stream reaching down to it is not the heap)
  stands above 55 % of the screen, the bottom row runs out a little every step and the whole heap sinks evenly under
  the ledge. A touch on the heap pours on top of it there: a touch is never refused.
- **What a touch shows**: the light under every touch (as in every scene) and the stream; nothing else moves by
  itself, and once the sand lies still the scene sleeps.
- **Drawn smooth**: the model is a grid of cells of about 5 CSS px; the canvas has three pixels a cell side, each pixel
  reading a soft field of the four cells round it (a cell five parts, its neighbours one each), sand where that is half
  or more with an anti-aliased edge, in the colour that weighs most there; every pixel its own small shade. Only the
  pixels round the cells that changed are drawn again.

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
| Hiss | darker and softer | | |

**Reduced motion** (the tablet's setting, and Beweging Stil): no grain falls or flows across the screen; each is laid
at once where it would come to rest (down its column, then down the heap's side as a grain would roll), and a high
heap sinks by one row at once.

## Geluiden: animals that call when touched

**Animals at the edge of a meadow at dusk**: a cow, a sheep, a horse and a duck (Prikkelarm); with a hen and a cat
(Gewoon); with a pig and a dog (Prikkelrijk). No question, no right or wrong, nothing to find.

- **The whole screen answers.** It is cut into one area per animal (two rows on a tablet held wide, two columns on one
  held upright, each area at least 120 px either way); a touch anywhere calls the animal of its area. A finger that
  slides well into the next area calls that animal too; a tremor on a border is not a new touch.
- **What a touch shows**: the animal's call (its real recording), a soft warm light that comes up behind it and fades
  when the call is over, and a lift: it turns up from its feet by about two degrees (three at Prikkelrijk) while it
  calls and settles over 0.6 s, never a bounce or a shake. A hand that rests on it keeps its light softly on.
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
| Animals | cow, sheep, horse, duck | and hen, cat | and pig, dog |
| Calls | a fifth softer, rounder (low-pass), a slower rise | as measured | as measured |
| Light | half | most | full |
| Lift | none | about two degrees | about three |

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

SCORES AND COUNTS FOLLOW

## Not done here

- Kleur vloeit and Samen, the research's last two activities.
- Nature and home sounds for NAH adults (rain, birds, a church bell, coffee): Geluiden has only Bazibo's eight farm
  recordings; more would need new CC0 recordings, checked as Bazibo's were.
- Per profile which scenes and activities the chooser shows (roadmap `profiles-8`): the chooser now has seven pictures.
- Nothing tried with a carer, a resident or a real tablet; the sound only measured, never heard.
