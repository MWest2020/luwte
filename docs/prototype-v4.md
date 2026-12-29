# Prototype v4: the carer's tools (29 Dec 2026)

Mark, 29 Dec 2026 (mail 20:14): "yes, go. Luwte wordt voor 2 belanghebbenden: de gebruikers met een beperking, en de
caretakers die de app kunnen configureren." Built from items 1 to 3 of the proposal in
[research/2026-12-gielsbos-and-start-to-print.md](research/2026-12-gielsbos-and-start-to-print.md) (Het Gielsbos's mail
points 2, 4 and 5). Luwte is for people with a (severe) intellectual disability and for adults with acquired brain
injury (NAH). Preview only; nothing to a store.

## What is new

### 1. A sequence ("Reeks", the pictolijn of the mail)

- **The carer** (carer screen › Reeks) switches "Een reeks spelen" on and gets three steps to start from (the scene
  that plays first, then the next two). Up to **five steps**, each a scene and a length (2, 5, 10, 15 or 20 min): a
  scene from a list, the length with − and +, × to remove a step, "+ Stap erbij". A sequence belongs to the profile.
- **The player** sees a strip at the bottom edge, in the middle (`#strip`): every step's picture, the one that plays
  at full strength, the next ones softer, done steps faint (no ring round any of them: a ring is what switch scanning
  shows). Under the step that plays an area that **slowly shrinks** with the time the step has left (set once a
  second, gliding over that second; with reduced motion set without a glide). **No digits.** The strip never takes a
  touch: the scene answers under it. It fades with the session's end, dims with the carer's brightness, and steps back
  (to a third) where the scan ring lies over it. "De speler ziet de strook" can be switched off (the sequence still
  runs).
- **Between two steps** (`main.js` `turnTo`): dusk falls over the scene (1.2 s), the next step's picture shows in the
  middle (2.2 s), the new scene comes up (2.4 s; towards light sand the dusk is a sand-dark tone, not near black).
  Only opacity changes (also with reduced motion); the sound is at a quarter meanwhile and comes back over about 1.5 s.
  No signal, nothing that ends with a sound. **Answers stay at the hand**: the light under a touch lies above the dusk
  all through; a hand held across the change keeps its light and plays on in the new scene once it is up; a touch
  that comes down during the change gets its light and plays from then; nothing is drawn unseen in the hidden scene.
  Switch scanning waits out the change (its ring hidden, presses ignored) and starts on the new scene's first place.
  After the last step, the session's gentle end.
- **The time is play time**: it stands still while the carer screen or the pincode is open and while the tablet is
  off or in another app (`seq.js` `held`). A carer configuring for two minutes takes nothing from the step.
- **The carer's hands on a running sequence**, in a card at the top of the carer screen while it runs ("Reeks loopt"):
  *Pauze* (the step's time stands still; play goes on; *Doorgaan*; a pause belongs to its step, *Volgende stap* runs
  the next), *Volgende stap* (past the last step: the gentle end, straight back to play), *+5 min* (the area grows
  back), *Opnieuw vanaf stap 1*; and *Nu afronden* (Sessie). It says "Stap 2 van 4: Zand, nog ongeveer 3 min" (digits
  are for the carer only).
- **The same start every time** (for NAH and memory): with a sequence every start is its first step, also when the
  profile says "Eerst kiezen", and on a device's very first start. Changing later steps, or the playing step's length,
  while it runs keeps the playing step (its time played so far kept, `seq.js` `reshapeRun`); changing the playing
  step's scene, removing it, or switching the sequence off and on starts it again from step 1 when play resumes (the
  screen says so first). **Each profile keeps its own run** while the app is open: a carer who looks at another
  resident's settings and comes back takes nothing from the one who plays. While a sequence is on, the sequence
  chooses the scene: "Andere scène kiezen" goes from the bar and the scene pictures are off.

### 2. Touch sensitivity per profile ("Aanraken")

One slider of five steps, from "elke aanraking telt" (what every version did) to "alleen een rustige aanraking",
with what the step means in plain words under it, and **a test pad** to try it. "Uitgebreid" opens the four values:

| Value | Slider steps 0 to 4 | What it does (`gate.js`) |
|---|---|---|
| A touch counts once it stays (`tapMin`) | 0, 0.1, 0.2, 0.35, 0.6 s | Lifted sooner: nothing (a brush, an arm's sweep, a jerk). While it waits a faint light shows under it (no sound, no ring); when it counts, that light swells and the scene answers **where the finger is then**, however far it went: a deliberate swipe in Wind or a line in Zand still answers, a moment later. |
| Tapping again counts not within (`repeatGap`) | 0.25, 0.5, 0.5, 1, 1.5 s | A touch back within that time near where one lifted is that touch again: no new answer (a double tap, a bounce, a tremor), its light swells again. The window runs from the first lift, so a tremor's third tap is a repeat too. Never less than v3's 0.25 s and 40 px; further or later than v3's bounce, nothing is drawn across. |
| ... near: the same place within (`slide`) | 1, 1.5, 2, 2.5, 3 cm (about 40 to 120 CSS px) | How near a repeat is. (A tablet's CSS pixel is 0.2 to 0.26 mm, so "about".) The test pad calls a too-short touch that also slid far "geschoven". |

**Ignore large contacts** (`ignoreBig`) is a switch of its own under "Uitgebreid", never set by the slider (a player
who plays with a flat hand must not be silenced by "less sensitive"): a contact of 60 px or more (a palm, an arm), or
one that grows to it, never answers. Default (off): a palm is one gentle touch, as before. The summary under the
slider says it does not work on an iPad.

- It holds for the profile in every scene, never as one scene's own (a person's hand is the same everywhere), and on
  the player's picture chooser too: a quick tap picks nothing, a brush picks nothing, the ring shows once a touch has
  stayed long enough.
- **Pressure is not measured, and the screen says so**: a finger on a tablet gives no real pressure. "Too hard"
  becomes a large or long contact; "not hard enough" a contact too short.
- **Large contacts only where the tablet reports them**: an iPad reports 1 for every contact; many Android tablets
  report the size. The test pad shows "Deze tablet geeft de grootte van een aanraking door" once it has seen a contact
  of 20 px or more or two different sizes (a device that reports one fixed size does not count), so a carer knows
  whether the switch works on this tablet.
- **The test pad** (`#trypad`) runs the very model play uses (`createPad`): each touch leaves a soft light ("telt") or
  a ring with a word ("te kort", "geschoven", "herhaling", "groot") and one line under it says the same.
- Switches keep their own acceptance time and debounce (Bediening), as before.

### 3. Presets and the scene's colours

- **"Prikkels in één keer"** at the top of the carer screen: three buttons, the one in use marked.
  - *Prikkelarm*: grey, very soft (volume 0.2), dimmed (0.7), still (nothing moves by itself; every touch still gets
    its light and its answer in place), little at once.
  - *Gewoon*: as Luwte starts (the defaults).
  - *Prikkelrijk*: richer colour, louder (0.65), full brightness, normal motion, more at once. Never a flash: the
    scenes have none at any setting (WCAG 2.3.1).
  - A preset holds for every scene of the profile and ends the scenes' own values for its settings. **Contrast is
    kept** (a matter of sight, not of stimuli); so are touch, controls and the sequence.
- **Kleuren** (Prikkels): *Grijs* (black and white), *Gedempt* (muted), *Kleur* (the scene's own), *Rijk*. One CSS
  filter over the whole scene, its lights and its ring (`app.css`), and over the strip and the chooser's pictures. A
  scene may have its own ("Alleen <scène>"), so one scene can be grey and the others not.
- **Reduced motion** (the tablet's setting) is respected as before: nothing travels, whatever the preset; the carer
  screen says so under Beweging. The strip's area is set without a glide then, the change between steps is opacity.

### For both stakeholders

- **The player**: nothing new on the play screen but the strip (small, at the edge, optional, no words, no buttons, no
  digits) and the gentle change between steps. Answers stay at the hand (the light under every touch). The same
  start every time with a sequence. Adult look throughout.
- **The carer**: the corner held one second, then the carer screen in plain **Dutch or English** (Dit apparaat › Taal /
  Language, and on the setup's first step; it follows the tablet's language until chosen, `i18n.js`; the play screen
  has no words in either). **The first
  time** the carer screen opens on a device, a **setup in three steps** shows the same cards one at a time: (1) the
  profile's symbol and a preset, (2) touch with the test pad, (3) the sequence. *Overslaan* or *Klaar* ends it for
  good; "Instellen in 3 stappen" opens it again. Its buttons stay at the bottom of the screen. (A device that ran v3
  and had its carer screen opened before does not get it by itself; the button is there.)
- **Privacy**: profiles stay four anonymous symbols (no names, no free text); the sequence, the touch values and the
  language are kept on the tablet only. Nothing leaves the device; nothing is measured or counted about the player.

## Checks

- Unit tests (`npm test`): 103, all green. New in `tests/unit/v4.test.mjs` (23): the settings (defaults unchanged,
  damaged values, the slider's steps and the palm switch apart, presets and `presetOf`, a palette for one scene,
  language, a sequence skipping "Eerst kiezen"), the touch gate (large, waiting, a swipe that lasts, repeats, the test
  pad's verdicts and its size detection), the run (steps, the shrinking area, pause and hold, a pause ending with its
  step, +5 min, skip, a long gap, steps changed while it plays), and the words (every key in both languages,
  index.html's Dutch is the dictionary's, every key used exists, no translated word in the play area).
- Playwright e2e: 180 (163 before, 17 new in `tests/e2e/v4.spec.mjs`), green on the agent host and on GitHub Actions
  (PR #10): the strip and the change between steps, a hand held through a change, the carer's pause, skip, +5 min and
  restart, setting a sequence up, edits and profile switches that keep the run, the same start every time, touch time
  (a quick tap, a brush, a palm left out, a swipe that answers, the faint light while waiting), repeats, the chooser
  with a touch time, the slider and the test pad, presets and palettes, reduced motion, the setup (also on a phone),
  English, and axe on the carer screen with a sequence, the touch card and every step of the setup. Older tests
  changed only where v4 changed what they test: the device's new fields (`lang`, `setup`), and the first carer visit
  on a new device now opening the setup (skipped in those tests).
- Films and GIFs: `tools/shoot-v4.mjs` (the sequence's change in landscape and portrait, the test pad, the presets,
  the setup), made into GIFs with `tools/gifs-v3.sh`; on the agent host in `~/.local/state/experiments/luwte-v4/r1`,
  `r2`, `r3` (the last is the final code), with the contact sheets the reviewers saw.

## Scores

Three rounds on 29 Dec 2026, from both stakeholders' views. Opus: two independent reviewers, one for the player
(calm, safety, responsiveness, accessibility, NAH fit) and one for the carer (words, speed, layout, correctness,
accessibility); both drove the app in a memory-capped browser and verified their findings by running them. agy
(Gemini, read-only, from the code, the screenshots and the films' frames) scored both views. Target 8, a goal, not a
gate.

| Round | Opus player (calm / safety / response / access / NAH) | Opus carer (words / speed / layout / correct / access) | agy player (calm / safety / response / access) | agy carer (words / speed / layout / correct) | Main changes after it |
|---|---|---|---|---|---|
| 1 | 7 / 7 / 5 / 7 / 7 | 7 / 6 / 7 / 7 / 8 | 7 / 7 / 7 / 8 | 8 / 7 / 6 / 6 | A touch time silenced swipes (Wind, Zand): a waiting touch now counts where it is, with a faint light meanwhile; a hand held through a change went dead; touches and switches during a change; the strip over the scan ring and undimmed; the run's controls below the fold; a pause carried into the next step; a profile switch reset the run; Prikkelarm said more than it did; layout overflow in portrait |
| 2 | 8 / 7 / 8 / 8 / 8 | 8 / 8 / 8 / 9 / 8 | 9 / 8 / 9 / 8 | 8 / 9 / 7 / 8 | A palm left out came back after a change; the strip dropped abruptly under the ring; the palm switch hidden in the fold; restart without a second tap; the bar's buttons apart in portrait; five-choice rows; a finished run on a profile's return |
| 3 (agy) | | | 9 / 9 / 9 / 9 | 8 / 9 / 8 / 9 | The palm switch under the test pad; the pad lets a palm wait as play does |

No HIGH finding was left open after round 2. The round-2 findings of the two Opus reviewers were fixed after their
round and checked by agy in round 3 (from the code and screenshots), not by them again.

## Frame rate

`tools/luwte-fps.py` (now with `--palette` and `--strip`) on GitHub Actions' clean runner (`.github/workflows/fps.yml`,
4x CPU slowing, headless Chromium with a software compositor), tablet 1180x820:

| | Water | Zand | Licht | Wind |
|---|---|---|---|---|
| Colour (the default: no filter), no sequence | 46 to 59 fps | 60 | 60 | 59 to 60 |
| Grey palette and the strip | 33 to 40 | 60 | 54 to 60 | 40 to 55 |

On the phone size every case stays at 59 to 60. The script's own work per frame is 1 to 2 ms in every case. **The
grey (and muted, rich) palette costs frames** where the scene has many moving layers (Water's reeds, pads and fish;
Wind's grass): the colour filter over the stage makes the compositor draw the whole stage once more each frame. A
quick comparison on the (busy) agent host put that on the filter, not the strip. A software compositor exaggerates
it; a tablet's GPU does a colour matrix cheaply, but that is not shown. To measure on the tablet. If it costs there
too: draw the grey palette into the scenes' own colours instead of a filter (the still layers are drawn once).

## Not done here
## Not done here

- Eight profiles (roadmap `carer-tools-v4` named it; now its own item `profiles-8`): the bar has room for four symbols
  at tablet width; to come with a profile row of its own.
- Bazibo activities (roadmap `bazibo-activities`), choosing within a sequence ("kies je volgende"), the active layer
  that cannot fail, stories: next.
- Nothing tried with a carer, a resident or a real tablet yet.
