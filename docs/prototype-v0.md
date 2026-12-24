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

Not in v0 (design-v0 asks for them later): the Licht and Wind scenes, the picture chooser, a hovering mouse or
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

(filled in below)
