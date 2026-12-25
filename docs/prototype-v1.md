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

**Reviews** (calmness / accessibility / visual quality out of 10; the gate is at least 8 from both, per scene). agy is
Gemini, read-only; Opus is a Claude reviewer that also ran the models in node to measure (speeds, owner changes,
contrast). A separate Opus read-only code review of the whole diff found 1 HIGH, 2 MEDIUM and 7 LOW issues in round 1
and 2 LOW in round 2; all fixed.

| Round | Licht agy | Licht Opus | Wind agy | Wind Opus | Chooser agy | Chooser Opus | Main changes after it |
|---|---|---|---|---|---|---|---|
| 1 | 7 / 5 / 6 | 8 / 5 / 6.5 | 6 / 4 / 4 | 6 / 4.5 / 5.5 | 7 / 5 / 7 | 8 / 7.5 / 8 | Lights reach every zone on every screen, linger after a tap, ease in, sleep at home; tapered reflections, a real shore and reeds; Wind's base layer placed right, reduced-motion gusts no longer cancel, a softer spring, sky touches reach the grass; chooser picks on pointer release, focus follows the ring, high-contrast ring, dimming, fade-out |
| 2 | 8 / 7 / 7 | 7 / 6 / 7 | 7 / 7 / 6 | 8 / 7.5 / 6.5 | 8 / 7 / 8 | 8.5 / 8.5 / 8 | Only the nearest few lights come, every hand at least two, the newest input at once, a speed cap; grass leans one way, narrower, lighter meadow; a resting chooser ring wakes on a press; switch keys never pick through a click |
| 3 | 9 / 9 / 8 | 8 / 7.5 / 7.5 | 8 / 9 / 7 | 8 / 7.5 / 7.5 | 9 / 9 / 9 | 8.5 / 8.5 / 8 | A trembling hand keeps its lights; Wind at 60 fps (flat tones), meadow contrast, muted reduced-motion light; a moon; screen-reader clicks pick |
| 4 | 9 / 7 / 7 | 8 / 6.5 / 8 | 9 / 7 / 6 | 8 / 8 / 7.5 | 9 / 9 / 8 | 8.5 / 8.5 / 8 | The tremor rule moved inside the assignment so a second hand always gets two; roots off screen behind uneven short grass; the meadow fades into the haze; reduced motion warms the air behind the blades |
| 5 | 9 / 9 / 7 | 8 / 8 / 8 | 9 / 9 / 8 | 8.5 / 8 / 8 | 9 / 9 / 9 | 8.5 / 8.5 / 8 | The moon's cut-out left a faint grey disc (agy, Licht's look 7): an opaque cut |
| 6 | 9 / 9 / 9 | | 9 / 9 / 7 | | 9 / 9 / 9 | | Wind's grass layer, made smaller for speed after round 5, showed jagged blade edges: it now covers only the band the blades reach |
| 7 | **9 / 9 / 9** | **8 / 8 / 8** | **9 / 9 / 8** | **8.5 / 8 / 8** | **9 / 9 / 9** | **8.5 / 8.5 / 8** | Gate met by both on every score. |

**Scan ring contrast, measured** (lowest ratio over every zone and four rays; at least 3:1 needed):

| Scene | Contrast | Brightness 0.5 | Brightness 0.85 |
|---|---|---|---|
| Licht | normaal | 5.90 | 6.48 |
| Licht | hoog | 8.56 | 9.01 |
| Wind | normaal | 5.11 | 4.48 |
| Wind | hoog | 5.65 | 4.64 |

Wind's front grass against the meadow: 2.7:1 to 3.3:1 (high contrast 3.0 to 3.8:1).

**Speed** (`tools/luwte-fps.py --calibrate --only <scene>`, the same method as v0: headless Chromium, CPU slowed 4x,
hands or switch presses moving all the time, Drukte "Meer"). The agent host was busy most of the afternoon (load 5 to
17 from other work); these runs are the ones that started below load 3.5 and ended below 4 (25 Dec 2026):

| Screen | Scene | Moment | fps | frame gap p95 / max | work per frame avg / p95 / max |
| --- | --- | --- | --- | --- | --- |
| tablet 1180x820 | licht | hold | 60 | 17 / 33 ms | 0.6 / 1.6 / 5.2 ms |
| tablet 1180x820 | licht | scan | 60 | 17 / 17 ms | 0.7 / 1.7 / 13.9 ms |
| tablet 1180x820 | wind | sweep | 58 | 17 / 33 ms | 0.5 / 1.3 / 2.5 ms |
| tablet 1180x820 | wind | scan | 60 | 17 / 17 ms | 0.5 / 1.1 / 3.0 ms |
| tablet 1180x820 | zand | rake | 60 | 17 / 17 ms | 0.7 / 2.9 / 4.5 ms |
| tablet 1180x820 | zand | scan | 60 | 17 / 17 ms | 0.4 / 1.0 / 1.4 ms |
| tablet 1180x820 | water | rings | 50 | 50 / 83 ms | 0.7 / 2.1 / 6.7 ms |
| tablet 1180x820 | water | scan | 57 | 33 / 33 ms | 0.6 / 1.4 / 3.8 ms |
| phone 390x844 | licht | hold | 60 | 17 / 17 ms | 0.6 / 2.1 / 4.5 ms |
| phone 390x844 | licht | scan | 60 | 17 / 17 ms | 0.5 / 1.8 / 6.0 ms |
| phone 390x844 | wind | sweep | 60 | 17 / 17 ms | 0.5 / 1.3 / 4.0 ms |
| phone 390x844 | wind | scan | 60 | 17 / 17 ms | 0.4 / 0.9 / 1.9 ms |
| phone 390x844 | zand | rake | 60 | 17 / 17 ms | 0.7 / 3.2 / 4.9 ms |
| phone 390x844 | zand | scan | 60 | 17 / 17 ms | 0.4 / 0.9 / 1.2 ms |
| phone 390x844 | water | rings | 60 | 17 / 17 ms | 0.4 / 0.8 / 1.2 ms |
| phone 390x844 | water | scan | 60 | 17 / 17 ms | 0.4 / 1.0 / 1.7 ms |

Water's code did not change in v1; its 50 on the tablet (57 in v0) came in the same window and was 60 in a run at
load 4.3 the same day: host noise, to measure again on a quiet host or a real tablet.

What it took: Wind first ran at 32 fps on the slowed tablet with 0.9 ms of script per frame; the cost was rasterising
gradient fills over the large blades. Flat tones a row, a few fewer blades with Drukte "Meer" (36 in front, 52 behind)
and a grass layer of 190 000 canvas pixels that covers only the band the blades can reach (about 0.53 canvas px per
CSS px on 1280x800, so the edges stay smooth) brought it to 58-60 (Wind rows above: load 2.8, after this change). Licht moves only composited sprites (no drawing per frame).

## Open points

- Not yet tried by a carer, a player or a real switch user (design-v0 section 9, step 3); a screen reader's double tap
  on a chooser tile should be checked once with TalkBack.
- Licht's lights have no visible source (lanterns, windows); both reviewers named that as the next step up in look.
- The chooser on a portrait tablet uses two by two tiles; fine, not tried on a device.
- CI still waits on the Actions budget (issue #2); everything ran on the agent host before the merge.
