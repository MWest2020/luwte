# Prototype v0 (24 Dec 2026)

Mark, mail of 24 Dec 2026: "Zeer goede werknaam. Go", on the questions: name Luwte (yes), MIT with free home use and a
paid licence per location (default yes), and "Mag ik een eerste speelbaar prototype bouwen? Privé, web, met Water en
Zand, de schakelbediening en het scherm van de begeleider" (default yes). This is that prototype.

## What it does

- **Two scenes.** *Water*: a dusk pond from above; every touch sends out a ring whose crest tapers to nothing at both
  ends, bright towards the evening light; lily pads lie above the rings and rock as one passes; two (or four) fish,
  only slow shadows, drift to a resting hand and turn away again. *Zand*: raked sand round stones; a hand rakes four
  furrows, a touch that stays presses a soft hollow.
- **Whole-hand touch, always on.** Touch points close together are one hand (one ring, one note), never ten; a palm
  never opens the carer corner.
- **Single-switch scanning.** A soft ring moves from zone to zone at the carer's pace (1.5-5 s a step, default 3 s);
  Space or Enter, or any key a USB/Bluetooth switch interface sends ("Andere toets"), answers in that zone (a ring on
  the water, a slow half circle raked round the stone). A held switch is one press; a bounce within 250 ms is one press;
  an optional acceptance time (0.3 or 0.6 s) ignores a brief brush. After two rounds without a press the ring rests
  until the next press. Two switches (one moves, one acts) and keyboard (arrows, Space/Enter) too.
- **The carer corner.** A faint bracket top right; held 3 s it grows along both edges in three steps and opens the
  carer screen; an optional 4-digit pincode is a device setting (one for all profiles), three wrong codes wait 10 s.
  With a keyboard: hold Escape 3 s. The release of the hold does not press what is under the finger.
- **The carer screen.** Sound on/off and highest volume, brightness, contrast normal/high, motion still/slow/normal,
  busyness, extra control (none, one switch, two switches, keyboard) with scan pace, switch keys and acceptance time,
  scene, session length (10/20/30 min/open) and the fade (30 s, 1 or 2 min: it cannot be switched off), "Nog 10
  minuten", "Nu afronden", "Alles stil", four anonymous profiles (moon, leaf, wave, stone), one profile switcher.
  Settings are kept on the device only (localStorage). A carer visit that changes nothing of the scene keeps the
  player's sand.
- **The gentle end.** The scene slows and fades to a dusk-dark still picture over the chosen fade; sound fades with it;
  the scan ring fades out. After the end a touch still answers, very faintly and without a sound.
- **Calm by default.** Volume soft, brightness dimmed, motion slow, few things; contrast starts at normal. Reduced
  motion (the device's or "Stil"): nothing travels.
- **Private by construction.** A static site with a service worker (offline after the first visit), a CSP that allows
  nothing from another origin, no accounts, no analytics, no tracking. `tests/unit/files.test.mjs` fails on any URL
  to another origin.

Not in v0 (design-v0 asks for them later; Licht, Wind and the chooser came in v1, [prototype-v1.md](prototype-v1.md)): the Licht and Wind scenes, the picture chooser, a hovering mouse or
eye-gaze pointer answering by itself and a dwell setting ("Kijken"), Android Switch Access (the play screen has no
focusable targets for it to scan; switch interfaces that send keys work), a low-tones-only sound option, warm/cool.
The device back button closes the carer screen and goes to the pincode when there is one; without a pincode it stays
in play (design-v0 says "to the lock"; a player's stray edge swipe must not open the carer screen).

## Reuse from Bazibo

`web/js/core/tray.js` is Bazibo's Rusttafel sand model, copied unchanged; `pond.js`, the sand drawing and the calm
audio are adapted from it (MIT, same maker; `NOTICE`, each file's header).

## Checks

- Unit tests (`npm test`): models, settings, session, scan, hands, contrast arithmetic, the service worker's file list,
  no foreign URLs, no words or buttons in the play area.
- Playwright e2e (`npx playwright test`, tablet 1280x800 with touch): touch and whole hand, fish, reduced motion,
  raking; one switch, debounce and key repeat, two switches, keyboard, learning a switch key, no shared keys, the
  resting ring, the acceptance time; the corner hold and its release, the pincode, Escape, saved settings, "Alles
  stil", the back button, sand kept across a carer visit; the fade, the faint answer after the end, "Nog 10 minuten",
  "Nu afronden", a still scene that still fades; axe 0 violations on the play screen, the carer screen (tablet and
  phone) and the pincode; carer targets ≥ 44 px; the header fits 360 px.
- **The scan ring's contrast, measured** (`tests/e2e/scan-contrast.spec.mjs`, the mockups' open point): on the
  rendered pixels, at every zone, contrast normal and high, brightness 0.5 and 0.85, the ring's dark inner edge or
  light band against the scene next to it. Results under "Scores and numbers".
- **Speed** (`tools/luwte-fps.py`, Bazibo's method: headless Chromium, CPU slowed 4x, tablet 1180x820 dpr 2 and phone
  390x844 dpr 3, hands or switch presses moving all the time). The agent host is shared; with `--calibrate` the
  slowing is set so the fixed JS loop takes Bazibo's reference 330 ms.
- **CI.** `.github/workflows/ci.yml` runs all of the above, but GitHub does not start it: Luwte is private and the
  account's Actions budget is 0 (issue #2, waiting on Mark). Until then the same steps run on the agent host before a
  merge.

## Scores and numbers

**Reviews** (each scores calmness, accessibility and visual quality out of 10; the gate is at least 8 from both):

| Round | agy (Gemini) | Claude (Opus) | Main changes after it |
|---|---|---|---|
| 1 | 8 / 7 / 8 | 7 / 6.5 / 7.5 | Sand kept across a carer visit; the end fades even when nobody touches and answers faintly; ring rests after two quiet rounds and dims with brightness; per-switch debounce, acceptance time, no shared switch keys; pincode switch only on when a code is saved; back button after a gesture; axe on the play screen; zoom allowed on the sheets; softer ring on water, dusk veil, reeds, 360 px header (Fable) |
| 2 | 8.5 / 8 / 8.5 | 8.5 / 7.5 / 8 | Wake lock for switch players, released at the end; switch presses answer faintly after the end; moves announced; acceptance acts on the pressed zone; adjustable debounce; Escape closes the carer screen; carer screen idles back to play after 5 min; corner dims with brightness and the end |
| 3 | **9 / 8.5 / 8.5** | **8.5 / 8 / 8** | Gate met. Fixed after it: sand sound with a note; "Nog 10 minuten" leaves an open session open; pincode wait with keyboard and focus; a drag from the corner is play; a hand far away does not stop the hold, a touch on the corner answers the scene; scan rings sized round the raked circle and kept on their stone; phone focus order; scan steps up to 8 s |

**Scan ring contrast, measured** (lowest ratio over every zone and four rays; ≥ 3:1 needed):

| Scene | Contrast | Brightness 0.5 | Brightness 0.85 |
|---|---|---|---|
| Zand | normaal | 3.51 | 5.74 |
| Zand | hoog | 3.33 | 5.96 |
| Water | normaal | 5.37 | 5.33 |
| Water | hoog | 7.89 | 7.63 |

**Speed** (`tools/luwte-fps.py --calibrate`, 24 Dec 2026, the fixed JS loop 75-78 ms unthrottled, so the full 4x):

| Screen | Scene | Moment | fps | frame gap p95 / max | work per frame avg / p95 / max |
| --- | --- | --- | --- | --- | --- |
| tablet 1180x820 | water | rings | 57 | 33 / 50 ms | 0.6 / 2.0 / 7.5 ms |
| tablet 1180x820 | water | scan | 60 | 17 / 17 ms | 0.3 / 0.8 / 1.6 ms |
| tablet 1180x820 | zand | rake | 60 | 17 / 17 ms | 1.1 / 3.7 / 6.6 ms |
| tablet 1180x820 | zand | scan | 60 | 17 / 17 ms | 0.4 / 1.1 / 3.8 ms |
| phone 390x844 | water | rings | 60 | 17 / 17 ms | 0.3 / 0.9 / 3.6 ms |
| phone 390x844 | water | scan | 60 | 17 / 17 ms | 0.5 / 0.9 / 2.6 ms |
| phone 390x844 | zand | rake | 60 | 17 / 17 ms | 1.0 / 3.0 / 6.9 ms |
| phone 390x844 | zand | scan | 60 | 17 / 17 ms | 0.4 / 1.2 / 2.4 ms |

What it took (measured on the way): the fish and lily pads became composited sprites (CSS transforms, no redraw), the
rings became filled sickles instead of many strokes, the still layers and the ring layer stay at one canvas pixel per
CSS pixel at most, a 200vmax dimming shadow round the scan ring went, and at most six rings live at once. On the same
host under load Bazibo's own Vijver measured 28 fps (tablet), so these numbers need a quiet host; `fps.yml` can run
them on a clean runner once Actions run for this repo.

## Open points

- Not yet tried by a carer, a player or a real switch user (design-v0 section 9, step 3).
- Portrait tablets (800x1280) use the phone layout scaled up: large pads, stones cut at the edges.
- The ring on sand is still more a drawn line than a ring of light (its dark edge carries the contrast).
- After the end the sand's faint answer is barely visible under the dusk.
- The carer screen needs a little scrolling at 1280x800.
- CI waits on the Actions budget (issue #2).
