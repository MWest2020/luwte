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
    and every setting Zand has its own value for is marked "eigen voor Zand"; under *Alle scènes* the same mark names
    what Zand uses instead ("Zand: hoog"). A value set back to every scene's value is no longer Zand's own;
  - "Zand weer als alle scènes" drops Zand's own values (the session keeps running unless its length changes);
  - choosing another scene in the Scène card puts the bar back on *Alle scènes*;
  - **Alles stil** always silences and stills what plays now, whatever the bar says (every scene, and every scene's
    own sound and motion); a second press in the same visit puts back sound and motion as they were, and nothing else.
  - A change for every scene that makes a scene's own value the same as every scene's ends that scene's own value.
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
