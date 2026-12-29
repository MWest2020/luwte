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
- **Sliding plays on**: a finger that slides plays each bar it comes to, once it is 14 px into the next area, so a
  finger resting (or trembling) on a border does not play two bars over and over (`slideTo`).
- **What a touch shows**: the light under every touch (as in every scene); the bar's own light comes up with the tone
  and fades with it; a bar under a resting hand stays softly lit; one soft ring goes out from the touch. Nothing moves
  by itself.

### The sound (synthesised, no recordings)

`audio.js` `klankNote`: a struck bar is a sine with a soft octave and, at Gewoon, a short marimba overtone (3.98x) for
the strike; an even (linear) rise of at least 10 ms, never a click; a tail of about two and a half seconds.

- **Loudness capped**: a strike peaks at 0.1 before the carer's volume (Water's and Licht's notes at about 0.06), all
  its partials sharing that peak; **one voice per bar** (a new strike of a bar fades its own tail in about 0.1 s, as a
  hand on the bar); **at most eight voices** (a ninth fades the oldest); each new strike softer the more ring
  (1/sqrt(1 + ringing)), so eight struck at once stay under 0.45 together (`klankPeak`, `KLANK_SUM`); then a limiter
  (a compressor from -20 dB, ratio 8) before the app's soft clipper. The carer's volume, the session's fade and the
  change between two steps lie over all of it, as for every scene.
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

Grey (Kleuren) is the same filter as over every scene; the bars' lightness rises with the pitch, so they stay apart in
grey. **Reduced motion** (the tablet's setting): a ring does not travel, it fades in and out where it is; the bars'
light is opacity only and stays. The tone does not follow the tablet's setting, only the profile's.

### The rest of Luwte, unchanged for Klank

- **Touch sensitivity per profile** (`gate.js`): a touch that must stay plays once it has (where the finger is then);
  a repeat is the same touch (no second note); a palm left out plays nothing.
- **The corner**: held one second, the carer screen; a touch there still plays the highest bar (the corner is never a
  dead patch).
- **Switch scanning**: the ring goes over the bars, a press plays the ringed bar.
- **The sequence**: Klank is a step like any scene (its picture in the strip and in the change between two steps).
- **The chooser**: five pictures (two rows of two and Klank in the middle below them when the screen is upright; one
  row of five when it is wide). **The carer screen**: Klank among the scenes, marked "activiteit".

## Checks

- Unit tests (`npm test`): TODO
- Playwright e2e: TODO
- Films: `tools/shoot-klank.mjs` (two hands and a slide, Prikkelarm and Prikkelrijk, a phone, Klank in a sequence,
  the chooser), as GIFs with `tools/gifs-v3.sh`; on the agent host in `~/.local/state/experiments/luwte-klank/`.

## Scores

TODO

## Frame rate

TODO

## Not done here

- The other four activities of the research (Strooien, Geluiden, Kleur vloeit, Samen).
- Per profile which scenes and activities the chooser shows (roadmap `profiles-8`): the chooser now has five pictures.
- Nothing tried with a carer, a resident or a real tablet yet; the sound only judged from its synthesis and counted in
  the tests (a headless browser has no speaker).
