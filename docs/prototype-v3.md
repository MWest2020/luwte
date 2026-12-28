# Prototype v3: more to see for every touch, scenes that change by themselves, a one-second way out (28 Dec 2026)

Mark, 28 Dec 2026 (mail 20:15): "1 seconde indrukken is voldoende om weg te gaan. Verder verwacht ik meer visuele
feedback. Leliebladen doen niets. Visjes mogen iets meer interacteren, misschien zelf langzaam naar boven komen. Riet
mag bewegen. Wind-scène mag er iets langzaam veranderen in de wind: blaadjes, libelle. Dit voelt on-af. Daarna richting
APK."

## What is new

- **A light under every touch, in every scene** (`web/js/main.js` "the light under a touch", `#glow` in
  `web/index.html`). Where a finger answers, a soft pool of light fades in under it (0.35 s, never a flash), follows
  the hand and fades out over 1.5 s when it lifts. It is 190 px across (300 for a palm), so it shows round a
  fingertip. A switch press gets one at its zone. Only its opacity changes, so it is there with Beweging *Stil* too.
  After the session's end it is at a third of its strength. Warm on Zand, Licht and Wind, cool on Water.
- **Water** (`web/js/core/pond.js`, `web/js/scenes/water.js`):
  - *Lily pads.* A touched pad dips under the finger (it shrinks about 4 % and comes back in two seconds), turns
    slowly towards the side it was touched on (at most 0.6 rad a second, a quarter turn or so over five seconds),
    floats a few pixels away from the finger and back (never more than 26 px), and catches a soft sheen of light that
    fades over two seconds. The ring starts under it and comes out round its edge. Every pad also turns a trace by
    itself all the time.
  - *Fish.* They drift to a hand as before. Beside a hand that rests (0.8 s still; a tremor of a few millimetres is
    still resting) they swim a slow circle round it and come up to the surface in about three seconds: larger, darker
    and crisper, and one small ring where they touch it. A hand faster than 420 px a second within 230 px makes them
    slip away and down for 1.6 s: quicker than they came (at most 104 px a second, reached over a few tenths of a
    second) and slowing again. Left alone, each fish comes up by itself every 14 to 28 s, touches the surface and
    sinks.
  - *Reeds.* Every stem is its own small sprite and sways a few degrees in its own slow rhythm. A touch within about
    150 px makes the stems lean away from it and sway back; a ring passing rocks them; a hand moving past brushes
    them.
- **Wind** (`web/js/core/grass.js` `swell`, `web/js/core/air.js`, `web/js/scenes/wind.js`):
  - *A breeze that comes and goes.* The grass leans and waves a little all the time; the lean swells and fades over
    about 50 s (at most 0.11 rad from the breeze alone). What a hand or a gust does comes on top, as before.
  - *Light.* Three long clouds drift slowly to the right, the last light low in the sky swells and dims over about
    40 s, and one cloud's shadow crosses the meadow.
  - *Leaves.* A few leaves drift across with the breeze (at most 3, Drukte *Meer* 6), turning over slowly. A touch
    stirs one up out of the grass (at most one in two seconds); a gust and a passing hand carry them along. Never
    faster than 170 px a second.
  - *A dragonfly.* It visits by itself now and then (the first time after about nine seconds, then at least 14 s
    apart). When a hand rests for 2.2 s it comes to it, hovers beside and above it (never under it), lands on the tip
    of a tall blade about a hand's breadth away and sits there with still wings, swaying with the blade, for as long
    as the hand keeps it company (at most about half a minute). A hand faster than 380 px a second within 170 px, a
    strong gust beside it or a blade bent far over sends it off; it sets off from rest and never flies faster than
    150 px a second. In flight its wings are one soft pale blur: nothing flickers. A switch press calls it to the
    ringed place.
- **Licht** (`web/js/scenes/licht.js`): where a hand comes down a small mote of light rises slowly and fades (3.4 s);
  a hand that moves leaves one every 150 px along its way (never more than one in 0.3 s, ten at once); a touch on the
  water sends one slow flat ring over it; and the lights breathe a little all the time, each in its own rhythm of six
  to nine seconds.
- **Zand**: the light under the finger goes along with the groove. The sand itself is unchanged (it already keeps
  what a hand did).
- **Reduced motion** (the device's setting or Beweging *Stil*) and the session's end: none of the above travels. A
  touched pad only catches the light; the fish, the reeds, the clouds and the grass stand still; no leaves (those in
  the air fade out where they are); the dragonfly does not fly but slowly appears, sitting, beside a hand that rests,
  and slowly fades again; a mote fades in and out where it is. After the end nothing new comes by itself.
- **No pictures from outside.** Lily pads, fish, reeds, leaves and the dragonfly are drawn by the app, as everything
  else is (flat shapes in the scenes' own tones). Generated illustrations (agy's image tool) were considered and not
  used: a painted asset next to flat drawn shapes would be a second style, and the play pictures stay free of
  third-party provenance. `NOTICE` is unchanged.

## The corner hold: one second

The carer's way out (to the carer screen, and from there to another scene) is the corner at the top right, held for
**one second** (v0 to v2: three). Escape held for a second does the same from a keyboard. The words on the chooser, the
first-run line and the hint now say "1 seconde".

What it costs: a player who rests one fingertip in that corner for a second now opens the carer screen (or the
pincode). With three seconds that was rarer. What keeps it safe:

| Rule | Where |
|---|---|
| Only the corner: 112 x 112 px at the top right, nothing else in play leads out | `#corner`, `main.js` `holdStart` |
| A palm or a fist (a contact of 60 px or more) never starts a hold | `holdStart` |
| A hand within 250 px of the corner, already down or coming down during the hold, stops it | `handNearCorner` |
| A finger that wanders more than 40 px stops it (a drag is play); a tremor inside 40 px does not, a carer's hand may tremble too | `pointermove` |
| Lifting before the second is over stops it; the bracket shows the hold growing along both edges, full at one second | `holdEnd`, `app.css` `#corner[data-step="1"]` |
| The release of the hold never presses what is under the finger on the carer screen | `guardPointer` |
| The carer screen left alone goes back to play after five minutes, the pincode after 30 s | `CARER_IDLE`, `PIN_IDLE` |
| **A pincode** (carer screen › Dit apparaat › "Pincode voor dit scherm") for a player who does find the corner: then the hold only opens the pincode | `openLock` |

Advice for the playtest: where a player's hand often rests top right, set the pincode. If the playtest shows players
opening the carer screen, the next step is a hold time the carer can set (1 or 3 s); not built now.

A corner press let go between 0.4 s and one second shows "Houd 1 seconde vast" for 4 s, at most once in ten minutes.
