# Prototype v5: Klank, the first Bazibo activity (29 to 30 Dec 2026)

Mark, 29 Dec 2026: Luwte is for people with a (severe) intellectual disability and for adults with acquired brain
injury (NAH); suitable Bazibo games come into Luwte as activities, in Luwte's adult, calm style. The research
([research/2026-12-gielsbos-and-start-to-print.md](research/2026-12-gielsbos-and-start-to-print.md), section 4) put
**Klank** first: Bazibo's Piano and Drums free play, as one calm music activity. Preview only; nothing to a store.

## What Klank is

**Tone bars (klankstaven) on dark felt in the evening, seen from above**, as on a metallophone: each bar rests on two
cords over a wooden frame, longer bars lower. No mascot, no song, no stars, no words.

- **The whole screen plays.** The screen is cut into as many areas as there are bars (columns on a tablet held wide,
  rows from the bottom up on one held upright); a touch anywhere plays the bar of its area, the felt between two bars
  too. Nothing misses, nothing fails, nothing is counted.
- **Five bars** (C D E G A, the calm pentatonic scale: any notes together sound good), **seven at Drukte Meer**. An
  area is never narrower than 120 CSS px: a small screen gets fewer bars (`core/klank.js` `barCount`).
- **Every finger plays its own bar**, at the same moment: two hands, two notes (Klank's notes do not go through the
  calm limiter's gap between two sounds that the scenes use). A palm plays its bar a little softer.
- **Sliding plays on**: a finger that slides plays each bar it comes to (however fast, while it keeps going the same
  way). **A tremor on a border is one note, not a trill** (`slideStep`): the next bar plays once the hand is well into
  its area (0.6 x the profile's touch slide, at least 14 px, at most a third of a bar), a hand that turns plays at most
  one bar in 0.12 s, and back to the bar it just left only after 0.35 s and once it has moved 1.5 x the slide (at most
  three quarters of a bar). So the carer's Aanraken setting for a tremor holds here too.
- **What a touch shows**: the light under every touch (as in every scene); the bar's own light comes up with the tone
  and fades with it; a bar under a resting hand stays softly lit; one soft ring goes out from the touch. Nothing moves
  by itself.

### The sound (synthesised, no recordings)

`audio.js` `klankNote`: a struck bar is a sine with a soft octave and, at Gewoon, a short marimba overtone (3.98x) for
the strike; an even (linear) rise of at least 10 ms, never a click; a tail of about two and a half seconds.

- **Loudness capped**: a strike peaks at 0.07 before the carer's volume, all its partials sharing that peak: **no
  louder than a Water note** (measured: an OfflineAudioContext renders both in `tests/e2e/klank.spec.mjs`); **one
  voice per bar** (a new strike of a bar fades its own tail in about 0.1 s, as a hand on the bar); **at most eight
  voices** (a ninth fades the oldest); each new strike softer the more ring (1/sqrt(1 + ringing)), so **five fingers
  at once are at most 6 dB louder than one** (measured: +3.5 dB RMS) and eight at once stay under 0.32 together
  (`klankPeak`, `KLANK_SUM`); then the app's soft clipper. **No compressor**: Web Audio's compressor adds its own
  make-up gain (a reviewer measured +9 dB on quiet notes in the first version), so what is set is what is heard. The
  carer's volume, the session's fade and the change between two steps lie over all of it, as for every scene.
- After the session's end a touch still answers, faintly and without a sound, as in every scene.

### The presets

`core/klank.js` `toneOf` reads the profile's settings the presets set, so a preset changes Klank at once, and a scene's
own values ("Alleen Klank") work as for every scene:

| | Prikkelarm (Beweging Stil) | Gewoon | Prikkelrijk (Drukte Meer) |
|---|---|---|---|
| Tone | round: sine and a trace of octave, a 50 ms rise | the bar: a short overtone for the strike | fuller: a slow beat of two close sines, the overtone, one soft echo (0.31 s, darker, fading) |
| Bars | five | five | seven |
| Light of a struck bar | half | most | full |
| Rings | none | one | two |

Grey (Kleuren) is the same filter as over every scene. **The bars get lighter with the pitch in what the eye sees**
(each bar's lightness solved for its luminance after the grey filter, `barColours`), with a clear step from one bar to
the next and the lowest clear of the felt: measured on the rendered screen in grey (`tests/e2e/klank.spec.mjs`), each
step at least 1.2:1 (1.12 for seven bars) and the lowest bar at least 2:1 against the felt, also at Prikkelarm's
brightness 0.7. The dusk at the screen's edge lies only over the bars' ends, never their middles. The switch ring on
Klank keeps its dark inner edge (as on Zand): at least 3:1 at every bar, measured. **Reduced motion** (the tablet's setting): a ring does not travel, it fades in and out where it is; the bars'
light is opacity only and stays. The tone does not follow the tablet's setting, only the profile's.

### The rest of Luwte, unchanged for Klank

- **Touch sensitivity per profile** (`gate.js`): a touch that must stay plays once it has (where the finger is then);
  a repeat is the same touch (no second note); a palm left out plays nothing.
- **The corner**: held one second, the carer screen; a touch there still plays the highest bar (the corner is never a
  dead patch).
- **Switch scanning**: the ring goes over the bars, a press plays the ringed bar.
- **The sequence**: Klank is a step like any scene (its picture in the strip and in the change between two steps).
- **The chooser**: five pictures (two rows of two and Klank in the middle below them when the screen is upright, every
  picture kept 3:4; one row of five when it is wide). Klank's picture shows the bars upright, as played on a tablet
  held wide. **The carer screen**: Klank on its own row under the scenes, marked "activiteit"; while it is chosen one
  line says what it does and what Prikkelarm and Prikkelrijk do to it (Dutch and English). Prikkelrijk's subtitle now
  says "geluid" (not "klank").

## Checks

- Unit tests (`npm test`): 117, all green; 14 new in `tests/unit/klank.test.mjs` (the bars and their notes, never six,
  areas of 120 px or more, a touch anywhere plays, sliding and tremor, the colours' steps in grey and colour, the
  presets' tones, the loudness caps, one voice per bar, the light's rise and fade, Klank in settings and sequence, the
  carer's "activiteit" mark against `ACTIVITIES`).
- Playwright e2e: 213 (180 before; 27 new in `tests/e2e/klank.spec.mjs`, and Klank added to the scan ring's measured
  contrast and to the light under every touch): a touch, two hands, five fingers, a palm, a slide, a tremor (default and
  calmest touch setting), the loudness cap live and rendered offline against a Water note, Prikkelarm and Prikkelrijk,
  presets from the carer screen, reduced motion, touch time, repeats, palms left out, the corner, switch scanning, a
  sequence step, the session's end, the chooser and the carer screen with axe, a phone, a tablet upright, a phone wide,
  the rendered grey steps, the upright chooser's 3:4. Older tests changed only where Klank changed what they test (five
  tiles, the arrow round to the last tile), and one race fixed in an old Wind test (it waited for a touch's light to be
  gone before it had come; it failed now and then on main too).
- Films: `tools/shoot-klank.mjs` (two hands and a slide, Prikkelarm and Prikkelrijk, a phone, Klank in a sequence,
  the chooser), as GIFs with `tools/gifs-v3.sh`; on the agent host in `~/.local/state/experiments/luwte-klank/`.

## Scores

Three rounds on 29 and 30 Dec 2026, from both stakeholders' views. Opus: two independent reviewers, one for the player
(calm, safety, response, access, NAH and adult fit) and one for the carer (words, speed, layout, correctness, access);
both drove the preview in a memory-capped browser and measured their findings (the player's reviewer rendered the
sound offline and sampled the screen's pixels). agy (Gemini, read-only, from the code, the screenshots and the films'
frames) scored both views. Target 8, a goal, not a gate.

| Round | Opus player (calm / safety / response / access / NAH) | Opus carer (words / speed / layout / correct / access) | agy player (calm / safety / response / access) | agy carer (words / speed / layout / correct) | Main changes after it |
|---|---|---|---|---|---|
| 1 | 7 / 7 / 8 / 7 / 9 | 7 / 9 / 7 / 9 / 8 | 9 / 9 / 8 / 8 | 9 / 9 / 7 / 6 | A tremor on a border played a 10 Hz trill; the compressor's make-up gain made the bars ~9 dB louder than set; grey bars not lighter with the pitch; six bars on a 7-inch tablet at Meer had no note; the upright chooser cut its pictures; the carer not told what Klank does; the switch ring's contrast on light bars |
| 2 | 8 / 9 / 8 / 7 / 9 | 8 / 9 / 8.5 / 9 / 8.5 | 10 / 10 / 9 / 9 | 9 / 9 / 9 / 9 | The edge dusk still evened out the two highest bars on screen; a fast sweep lost a bar; a slide back at the calmest touch setting on narrow bars stayed silent; the carer's line shown for every scene; slivers in Klank's picture |
| 3 (Opus player) | 8 / 9 / 9 / 8 / 9 | | | | |

No HIGH finding is open. Open LOW: at Prikkelrijk a phone held upright has seven rows of 121 px (the carer's choice;
five on a phone may suit better); at Prikkelarm (volume 0.2, the soft tone) one bar peaks at about -40 dBFS: to hear on
a real tablet in a day-centre room; a sweep faster than about 14,000 px/s may skip one bar (no arm moves so fast).

## Frame rate

`tools/luwte-fps.py` (now with Klank: two hands sliding over the bars, five fingers, switch presses, idle) on GitHub
Actions' clean runner (`.github/workflows/fps.yml`, PR #12, 4x CPU slowing, headless Chromium with a software
compositor):

| Klank | slide | fingers | scan | idle |
|---|---|---|---|---|
| Tablet 1180x820, colour | 60 fps | 60 | 60 | 60 |
| Tablet, grey palette and the strip | 49 | 51 | 58 | 60 |
| Phone 390x844, both | 60 | 60 | 60 | 60 |

The script's own work per frame is 0.1 to 1.7 ms. Klank is the lightest scene: nothing moves by itself, the bars are
drawn once, a bar's light is one sprite's opacity and only the rings are drawn each frame. The grey filter costs
frames here as in the other scenes (prototype-v4: a filter over the stage on a software compositor).

## Not done here

- The other four activities of the research (Strooien, Geluiden, Kleur vloeit, Samen).
- Per profile which scenes and activities the chooser shows (roadmap `profiles-8`): the chooser now has five pictures.
- Nothing tried with a carer, a resident or a real tablet yet; the sound only judged from its synthesis and counted in
  the tests (a headless browser has no speaker).
