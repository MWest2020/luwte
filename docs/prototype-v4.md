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
  lit and ringed, done steps faint. Under each picture an area; under the step that plays it **slowly shrinks** with
  the time the step has left (set once a second, gliding over that second; with reduced motion set without a glide).
  **No digits.** The strip never takes a touch: the scene answers under it. "De speler ziet de strook" can be
  switched off (the sequence still runs).
- **Between two steps** (`main.js` `turnTo`): dusk falls over the scene (1.2 s), the next step's picture shows in the
  middle (2.2 s), the new scene comes up (1.6 s). Only opacity changes (also with reduced motion); the sound is at a
  quarter meanwhile. No signal, nothing that ends with a sound. After the last step, the session's gentle end.
- **The time is play time**: it stands still while the carer screen or the pincode is open and while the tablet is
  off or in another app (`seq.js` `held`). A carer configuring for two minutes takes nothing from the step.
- **The carer's hands on a running sequence**: *Pauze* (the step's time stands still; play goes on; *Doorgaan*),
  *Volgende stap*, *+5 min* (the area grows back), *Opnieuw vanaf stap 1*, and *Nu afronden* (the gentle end now).
  The carer screen says "Stap 2 van 4: Zand, nog ongeveer 3 min" (digits are for the carer only).
- **The same start every time** (for NAH and memory): with a sequence every start is its first step, also when the
  profile says "Eerst kiezen". A change of the steps on the carer screen starts it again from step 1 when play
  resumes (the screen says so). While a sequence is on, the sequence chooses the scene: "Andere scène kiezen" goes
  from the bar and the scene pictures are off.

### 2. Touch sensitivity per profile ("Aanraken")

One slider of five steps, from "elke aanraking telt" (what every version did) to "alleen een rustige aanraking",
with what the step means in plain words under it, and **a test pad** to try it. "Uitgebreid" opens the four values:

| Value | Slider steps 0 to 4 | What it does (`gate.js`) |
|---|---|---|
| A touch counts once it stays (`tapMin`) | 0, 0.1, 0.2, 0.35, 0.6 s | Lifted sooner: nothing (too short). Until then nothing answers, then the scene answers where the finger is. |
| It may slide while it waits (`slide`) | 1, 1.5, 2, 2.5, 3 cm (40 to 120 CSS px) | Slid further before it counted: a brush (an arm's sweep, a chorea movement), nothing. As iOS Touch Accommodations' movement tolerance. |
| Tapping again at the same place counts not within (`repeatGap`) | 0.25, 0.5, 0.5, 1, 1.5 s | A touch back within that time, within `slide` of where one lifted, is the same touch: no new answer (a double tap, a bounce, a tremor). Never less than v3's 0.25 s and 40 px. Further or later than v3's bounce, nothing is drawn across. |
| Ignore large contacts (`ignoreBig`) | off, off, off, on, on | A contact of 60 px or more (a palm, an arm), or one that grows to it, never answers. Default (off): a palm is one gentle touch, as before. |

- It holds for the profile in every scene, never as one scene's own (a person's hand is the same everywhere), and on
  the player's picture chooser too: a quick tap picks nothing, a brush picks nothing, the ring shows once a touch has
  stayed long enough.
- **Pressure is not measured, and the screen says so**: a finger on a tablet gives no real pressure. "Too hard"
  becomes a large or long contact; "not hard enough" a contact too short.
- **Large contacts only where the tablet reports them**: an iPad reports 1 for every contact; many Android tablets
  report the size. The test pad shows "Deze tablet geeft de grootte van een aanraking door" once it has seen a real
  size, so a carer knows whether the switch works on this tablet.
- **The test pad** (`#trypad`) runs the very model play uses (`createPad`): each touch leaves a soft light ("telt") or
  a ring with a word ("te kort", "geschoven", "herhaling", "groot") and one line under it says the same.
- Switches keep their own acceptance time and debounce (Bediening), as before.

### 3. Presets and the scene's colours

- **"Prikkels in één keer"** at the top of the carer screen: three buttons, the one in use marked.
  - *Prikkelarm*: grey, very soft (volume 0.2), dimmed (0.7), slow, little at once.
  - *Gewoon*: Luwte's calm start (the defaults).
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
- **The carer**: the corner held one second, then the carer screen in plain **Dutch or English** (NL | EN beside the
  title; it follows the tablet's language until chosen, `i18n.js`; the play screen has no words in either). **The first
  time** the carer screen opens on a device, a **setup in three steps** shows the same cards one at a time: (1) the
  profile's symbol and a preset, (2) touch with the test pad, (3) the sequence. *Overslaan* or *Klaar* ends it for
  good; "Instellen in 3 stappen" opens it again.
- **Privacy**: profiles stay four anonymous symbols (no names, no free text); the sequence, the touch values and the
  language are kept on the tablet only. Nothing leaves the device; nothing is measured or counted about the player.

## Checks

- Unit tests (`npm test`): TBD. New in `tests/unit/v4.test.mjs`: the settings (defaults unchanged, damaged values,
  the slider's steps, presets and `presetOf`, a palette for one scene, language, a sequence skipping "Eerst kiezen"),
  the touch gate (large, waiting, slid, repeats, the test pad's verdicts), the run (steps, the shrinking area, pause
  and hold, +5 min, skip, a long gap), and the words (every key in both languages, index.html's Dutch is the
  dictionary's, every key used exists, no translated word in the play area).
- Playwright e2e: TBD. New in `tests/e2e/v4.spec.mjs`.

## Scores

TBD

## Not done here

- Eight profiles (roadmap `carer-tools-v4` named it): the bar has room for four symbols at tablet width; to come with
  a profile row of its own.
- Bazibo activities (roadmap `bazibo-activities`), choosing within a sequence ("kies je volgende"), the active layer
  that cannot fail, stories: next.
- Nothing tried with a carer, a resident or a real tablet yet.
