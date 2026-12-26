# Prototype v2: every finger, settings for every scene, the way back (26 Dec 2026)

Mark, 25 Dec 2026 (mails 23:25–23:32): "Ik kan niet terug na ik iets gekozen heb?", then "Ok, snap nu hoe." and "Zand
denk ik een vinger of vingers nabootsen (getest via hockey dat het kan). Zelfde voor de anderen. Settings ook globaal
kunnen instellen aub."

## What is new

- **Every finger answers on its own, in every scene** (`web/js/touch.js` `placeTouch`, `web/js/main.js` `handDown`).
  v1 took every touch within 90–170 px of another as the same hand (one ring, one rake), so two or three fingers drawn
  together made one answer. Now:
  - **Zand**: every finger draws its own soft groove, about a fingertip wide; three fingers at once draw three lines
    side by side. A palm draws one broad, shallow groove. A touch that stays still presses a soft hollow, as before.
    The v1 rake is a choice for the carer: carer screen › Scène › "In het zand tekent": *Elke vinger een lijn* (the
    default) or *Een hark* (then, as in v1, the fingers of one hand hold one rake of four furrows). A switch press
    draws its arc round the stone the same way (a groove, or the rake's furrows). After the session's end a finger
    still draws the same groove, much lighter.
  - **Water**: a ring per finger, kept calm: fingers landing within 120 ms of each other give one note; moving
    fingers together make at most 4 rings a second (6 with Drukte *Meer*); more than six rings and the oldest fades
    out over half a second instead of vanishing. **Licht**: every finger draws its own few lights (every finger at least one, two
    when there are lights enough: `core/lights.js` `floorFor`). **Wind**: every finger bends the grass where it is
    and sends its own gusts.
  - **A palm is still one gentle touch** (the v1 rule). A contact of 60 px or more (PointerEvent width/height) is a
    palm or a fist, also when it grows to that size while it rests (a contact is smallest when it lands); while it
    rests, every touch within the hand's reach (125–170 px) is part of it, and a palm landing over fingers already down
    takes them in (they stop drawing, the palm answers once). Two contacts closer than 44 px (about 7 mm, less than
    two fingertips side by side) are one finger split in two; a hand of three such contacts counts as a fist.
  - **Drukte limits the fingers**: at most 5 touches answer at once with Drukte *Weinig*, 10 with *Meer*; one more is
    silent (it moves nothing) until the others lift; then it answers. The sound stays a soft hum: the calm limiter (at most a few voices, 70 ms apart) is
    unchanged.
  - **Tremor**: a finger that bounces off the glass and comes back within 40 px and 250 ms goes on as the same touch
    (no second answer, and it answers again as it moves); steady tapping on one spot answers every tap. A trembling finger is one touch that moves a little; a
    slow press counts. Switches, keys and the scan ring are unchanged, also with fingers on the glass.
  - **Known limits, to measure on the target tablets**: a device that reports no contact size (width/height 1) never
    shows a palm, so a palm's separate contacts (often 70–130 px apart) answer as fingers; a fist's knuckles dragged
    over the glass are about 20 mm apart and answer as fingers (in Zand a few lines, as a rake would). A burst rule
    ("three contacts landing together are a palm") was left out on purpose: it cannot tell a palm from three fingers
    put down together, which is what Mark asked for.
- **Settings for every scene, and a scene's own** (`web/js/settings.js`, `web/js/carer.js`). Prikkels (sound, volume,
  brightness, contrast, motion, busyness), Bediening (input method, scan pace, acceptance time, debounce) and Sessie
  (length, fade) hold for **every scene** by default. A bar at the top of the carer screen, "Prikkels, bediening en
  sessie gelden voor: *Alle scènes* | *Alleen Zand*" (the scene that plays), switches what the controls show and
  change:
  - under *Alle scènes* a change holds everywhere, except where a scene has its own value; the bar then says so
    ("Zand heeft een eigen contrast: daar geldt die van Zand");
  - under *Alleen Zand* a change becomes Zand's own value; each card's heading carries "alleen Zand" in the clay colour,
    and every setting Zand has its own value for is marked "eigen", with a × that puts that one setting back to every
    scene's; under *Alle scènes* the same mark names what Zand uses instead ("Zand: hoog"), when it differs from what
    the control shows. A value set back to every scene's value is no longer Zand's own;
  - "Zand weer als alle scènes" drops Zand's own values (the session keeps running unless its length changes);
  - choosing another scene in the Scène card puts the bar back on *Alle scènes*;
  - **Alles stil** always silences and stills what plays now, whatever the bar says (every scene, and every scene's
    own sound and motion); a second press in the same visit puts back sound and motion as they were, and nothing else.
  - A change for every scene never ends a scene's own value (a slider dragged past it leaves it alone).
  - The switch keys, the scene, the start setting, the Zand tool and the pincode hold for every scene. The carer screen
    opens on *Alle scènes* every visit. Over the picture chooser the every-scene settings apply (the chooser's ring
    and brightness); a picked scene brings its own.
  - A store from v1 keeps every setting (it simply has no scene values yet).
- **The way back is easier to find** (Mark found the corner after a minute; a carer should not need that minute):
  - **"Andere scène kiezen"** is a large button in the carer screen's bar, next to "Alles stil" and "Verder spelen"
    (it opens the picture chooser; v1's "Nu laten kiezen" lay at the bottom of the Scène card). On a phone it is the
    bar's third row.
  - **Until the carer screen has been opened once on the device**, every scene start (after the first pick on a new
    device, and on a device set up before v2) shows one line at the top right for 9 s, next to the carer corner:
    "Terug: houd de hoek rechtsboven 3 seconden vast", with an arrow to the corner. It takes no touch (the scene
    answers under it), fades out (at once with reduced motion), goes at once when the carer screen opens, and from
    then on does not come back on that device. The play area itself still
    has no words (the line lies over it, outside `#play`).
  - **A corner hold let go after 0.7 to 3 seconds** shows "Houd 3 seconden vast" for 4 s, at most once in ten minutes
    (the play screen has no words otherwise): someone is looking for the way in. A short tap shows nothing.
  - The way back stays out of a player's reach: nothing in play leads to the chooser but the 3 s corner hold (or
    Escape held 3 s), as in v1.

## Checks

- Unit tests (`npm test`): `placeTouch` (a finger beside a finger, a split contact, a resting palm, a palm landing on
  fingers, the Drukte cap), the settings layers (every scene, a scene's own values, keys never per scene, clamping,
  clearing, saving, damaged stores, the Zand tool).
- Playwright e2e (`npx playwright test`): `multitouch.spec.mjs` (one finger one groove, three fingers three separate
  grooves with the sand conserved, palm with fingers one touch, palm landing on fingers, the rake option, a ring per
  finger, the Drukte cap, Licht's lights per finger, Wind bending at each finger, tremor and slow press, switches with
  fingers down) and `settings-scope.spec.mjs` (every scene, Alleen Zand and its marks, clearing, keys for every scene,
  "Andere scène kiezen" in view on tablet and phones, the first-run line and its fade, the corner hiding it, axe on
  both scopes), plus every v1 test. Several touch points at once go through CDP `Input.dispatchTouchEvent`, each with
  its own id and radius.
- Screenshots and GIFs: `tools/shoot-v2.mjs`, `tools/gif.py` (in `~/.local/state/experiments/luwte-v2/` on the agent
  host).
- Frames per second at 4x CPU slowing: `tools/luwte-fps.py` now also measures five fingers moving in every scene.

## Scores and numbers

**Reviews** (calmness / accessibility / visual quality out of 10; the aim is at least 8 from both, a goal rather than a
gate). agy is Gemini, read-only, from the diff and the screenshots; Opus is a Claude reviewer who also ran the pure
modules in node to probe the rules (it gave one score per area). A separate Opus read-only code review of the whole
diff found 0 HIGH, 4 MEDIUM and 5 LOW issues in round 1, 3 MEDIUM and 3 LOW in round 2, 2 LOW in round 3; all fixed. Unit 48, Playwright e2e 125 (all green on the agent host).

| Round | Zand agy | Zand Opus | Water, Licht, Wind agy | WLW Opus | Carer scope agy | Scope Opus | Way back agy | Way back Opus | Main changes after it |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 7 / 6 / 8 | 7 | 8 / 6 / 8 | 6 | 8 / 5 / 7 | 7 | 8 / 6 / 7 | 8 | Alles stil on every layer; a finger past Drukte silent (it moved the nearest finger's line); Water's notes and rings calmed; palm grows on pointermove; broad palm groove; tremor bounce; scope back to every scene on a scene change; hint for pre-v2 devices |
| 2 | 8 / 7 / 8 | 8 | 8 / 6 / 8 | 7 | 8 / 7 / 8 | 7 | 8 / 7 / 8 | 8 | The tremor rule silenced steady tapping and stopped Water rings after a bounce: a fixed 250 ms that keeps the touch's state; Alles stil's undo only sound and motion; palms move without a line; a silent finger wakes; hint until the carer screen is opened |
| 3 | **8 / 8 / 8** | **8** | **8 / 8 / 8** | **8** | 8 / 7 / 8 | 7 | **8 / 8 / 8** | **8** | A change for every scene ended a scene's own value when a slider passed it: removed; no "Zand: uit" beside Geluid uit; × beside a mark puts one setting back; the hint's words go to the screen reader through the play screen's own line |
| 4 (carer screen only) | | | | | **8 / 8 / 8** | **8** | | | Every score at 8 or more from both. Polish after it: a mark shows "Zand: eigen" when the values differ but read the same; each × is named for its row; focus stays at the row after a × |

**Frames per second** at 4x CPU slowing (`tools/luwte-fps.py`, headless Chromium on the shared agent host, measured at
load 2.8–3.9, 26 Dec 01:51): the JavaScript per frame stays at 0.4–1.3 ms on average in every moment, also with five
fingers.

| Scene | Tablet 1180x820 (dpr 2): v1 moment / five fingers / scan | Phone 390x844 (dpr 3): v1 moment / five fingers / scan |
|---|---|---|
| Water | 49 / 48 / 50 | 60 / 60 / 60 |
| Zand | 60 / 60 / 60 | 60 / 60 / 60 |
| Licht | 58 / 59 / 60 | 60 / 60 / 60 |
| Wind | 55 / 56 / 54 | 60 / 58 / 60 |

Water and Wind on the tablet stay under 57 in the moments v1 measured too (Water's scan 50, with no finger at all):
the host was busier than for v1 (two other long-running processes held about two of its four cores), and v1's own
main branch, measured the same minute at load 4.4, gave the same (Water rings 55 / scan 49, v2 54 / 54). The five-finger
moments cost no more than v1's. A measurement on a quiet host is still to do.
