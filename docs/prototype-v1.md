# Prototype v1: Licht, Wind and the picture chooser (25 Dec 2026)

Mark, 25 Dec 2026: "Maar luwte moet wel andere apps hebben he? Ik zie nu enkel de vijver." The other scene (Zand) and
the carer screen were there, but only behind the carer corner, which nothing on screen points to. v1 makes the scenes
findable without weakening the carer lock, and adds the two scenes design-v0 planned next.

## What is new

- **The picture chooser** (design-v0 section 4, mockup `03-kiezen`). Four large picture tiles: Water, Zand, Licht, Wind.
  The pictures are the scenes themselves, rendered by `tools/tiles.mjs` into `web/img/`.
  - **A new device opens on it**, for the carer: a title, a name under each picture and one line: "Later een andere
    scène of andere instellingen: houd de hoek rechtsboven 3 seconden vast." A tap on a picture starts that scene and
    is remembered; from then on the app opens straight into the scene, as before. (A device that ran v0 counts as set
    up: it keeps opening on its own scene.)
  - **"Eerst kiezen"** (carer screen › Scène › Bij het openen van Luwte): every start opens on the chooser for the
    player, pictures only, no words on screen.
  - **"Nu laten kiezen"** (carer screen › Scène): hand the tablet over on the chooser now.
  - A touch picks the tile it went down on when it lifts, however long it stayed, however far it drifted, with one
    finger or a palm; the ring shows on the touched tile at once. With one switch the scenes' ring of light moves
    over the tiles by itself (a press on a ring that has come to rest wakes it, it does not pick); two switches and
    the keyboard work as in the scenes; keyboard focus goes with the ring. The chooser dims with the brightness
    setting and fades out over 0.6 s on a pick (at once with reduced motion or Beweging Stil).
  - **A player cannot leave play for it.** In play nothing leads to the chooser; only the carer corner (3 s hold,
    optional pincode), Escape held 3 s, or the carer's "Nu laten kiezen". The corner also works over the chooser.
- **The carer screen's Scène card** shows the four pictures (two by two), the start setting and "Nu laten kiezen".
- **Licht.** Soft warm lights over a dark far shore and still water at dusk, a reed bed close by in the corners. A
  hand draws the nearest four lights (five with Drukte "Meer"; every hand at least two, the newest input at once)
  slowly to it, where they settle round it and glow a little warmer; they stay 2.5 s after the hand lifts (a short tap
  draws them too) and then drift home and rest: the scene sleeps. Each light over the shore lies on the water as a
  soft streak from the shore line down. A switch press draws them to the ringed place for 5 s. Lights set off gently,
  never faster than 200 px/s; glow changes at most 0.6 a second. Reduced motion: nothing travels, the near lights
  only glow. Sound: one soft note per touch, higher to the right.
- **Wind.** Long grass at dusk seen from the side, a low tree line in the haze, the last warm light low in the sky. A
  hand drawn through the grass bends it along its way and sends gusts ahead; a tap or a switch press sends a small
  gust both ways; a hand moving up or down parts it; a hand in the sky sends its wind into the grass below. The grass
  bows and comes back in one slow sway (damping ratio 0.7, swing at most 1.2 rad/s) and rests: the scene sleeps.
  Reduced motion: nothing bends, the touched blades slowly catch a little light; at the end, bent grass eases
  straight. Sound: a slow low breeze (filtered noise, 0.35 s swell).
- Both scenes follow the v0 rules: whole-hand touch, any number of hands, the gentle end (a faint answer after it),
  the carer's contrast, brightness, motion and busyness, no request to any other origin.

Concepts only from Bazibo's Rusttafel "Lichtjes" and "Kleurenwind"; the code and pictures are Luwte's own (`NOTICE`).

## Checks

- Unit tests (`npm test`): the lights model (nearest few per hand, floor per hand, ease-in, speed cap, fixed places,
  sleep at home, reduced motion), the grass model (gusts, spring, no fold-over, swing cap, reduced-motion light rate,
  easing straight), settings (four scenes, start setting, first run, v0 stores), the service worker list, the chooser
  markup.
- Playwright e2e (`npx playwright test`): `chooser.spec.mjs` (first run, picking and remembering, phone sizes, the
  corner and pincode over it, Eerst kiezen pictures-only, one switch, two switches, keyboard, a resting ring wakes,
  slow press, drift and palm, press ring, Nu laten kiezen, Nu afronden kept, high-contrast ring, dimming, axe) and
  `licht-wind.spec.mjs` (gathering and going home, a short tap, newest input, two hands, every switch zone on four
  screen sizes, reduced motion, sky touches, vertical drags, sleeping, the end, axe), plus all v0 tests.
- The scan ring's contrast measured on Licht and Wind at every zone (`scan-contrast.spec.mjs`).

## Scores and numbers

See the section below (filled in after the last review round).
