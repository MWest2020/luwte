# Prototype v3: more to see for every touch, scenes that change by themselves, a one-second way out (28 Dec 2026)

Mark, 28 Dec 2026 (mail 20:15): "1 seconde indrukken is voldoende om weg te gaan. Verder verwacht ik meer visuele
feedback. Leliebladen doen niets. Visjes mogen iets meer interacteren, misschien zelf langzaam naar boven komen. Riet
mag bewegen. Wind-scène mag er iets langzaam veranderen in de wind: blaadjes, libelle. Dit voelt on-af. Daarna richting
APK."

## What is new

- **A light under every touch, in every scene** (`web/js/main.js` "the light under a touch", `#glow` in
  `web/index.html`). Where a finger answers, a soft pool of light fades in under it (0.35 s, never a flash), follows
  the hand and fades out over 1.5 s when it lifts. It is 190 px across (300 for a palm), so it shows round a
  fingertip. The shortest tap still gets it at full strength (it stays on for at least 0.38 s); a tap where a light
  is still fading takes that light up again, so steady tapping makes one light that swells and ebbs, not a row of
  lights blinking on. With many fingers tapping fast (more than 24 lights alive) a new touch takes over the light
  that has been fading longest, put out first and faded in anew: no touch is left without, and no light jumps. A switch press gets one at its zone. Only its opacity changes, so it is there with Beweging
  *Stil* too. After the session's end it is at about half its strength (under the dusk of the end). Warm on Licht and Wind, cool on Water; on
  light sand a lighter middle inside a soft shade (a pool of light alone does not show on sand); stronger with high
  contrast.
- **A resting hand may tremble, and a drawing hand too** (`web/js/touch.js` `handPace`). A hand rests while it stays
  within 40 px of the middle of where it has been in the last half second (the room the corner gives a held finger
  too) and that middle does not move on. Drawing or trembling is told by the middle, not by the finger: of the hand's
  last second, the middle of the newer half against the middle of the older half. A tremor's middle stays where it
  is, wherever in its swing the finger landed (measured: 8 to 30 px each way at 3 to 6 Hz all rest, after at most a
  second and a half of settling for the largest and slowest, at 30 to 120 frames a second and with uneven frames); a
  hand that draws moves its middle on, also slowly and also when it trembles as it draws (measured: lines at 24 to
  160 px a second with 1 to 12 px of wobble never rest). A very slow line is caught by its creep (the middle of its
  last 1.3 s creeping 10 px ends a rest): from about 18 px a second a line is drawn whole, with a wait of about a second and
  perhaps a small bowl at its start; slower than that the hand rests part of the time (a fifth of it at 14 px a
  second, two fifths at 10) and its line gets bowls along it. What flees a fast hand looks at how far the hand
  really got in a quarter of a second, not at how far it travelled, and counts all of the way it passed. What a
  moving hand leaves along its way (Water's rings, Licht's motes, Wind's gusts) comes when the hand has got that far
  from the last one, not after that much path; a resting hand strokes the grass only lightly. So a hand trembling in
  place gets no shower of rings, no stream of motes and no storm in the grass, and the fish and the dragonfly come to
  it. Not told apart: scribbling in small fast circles (up to about 40 px across) and rubbing to and fro over less
  than about 80 px count as trembling in place.
- **The default pace** (Beweging *Langzaam*, Drukte *Weinig*) is what the films show. Measured in the models at
  that pace by the second reviewer (rounds 3 and 4): the first fish is up beside a hand resting in the middle of the
  pond after 4 s (median; nine in ten within 7 to 9 s), anywhere on the screen including the banks after 9 s (nine in
  ten within 17 to 18 s); the dragonfly sits 9 s after a hand came to rest (median; nine in ten within 11 s when the
  hand came down early in the scene, within 23 s at any moment: after a visit it stays away for at least 10 s).
- **Water** (`web/js/core/pond.js`, `web/js/scenes/water.js`):
  - *Lily pads.* A touched pad dips under the finger (it shrinks about 7 % and comes back in two seconds; under a
    finger that stays it stays down a little and softly lit), turns
    slowly towards the side it was touched on (at most 0.6 rad a second, a quarter turn or so over five seconds),
    floats a few pixels away from the finger and back (never more than 26 px), and catches a soft sheen of light that
    fades over two seconds. The ring starts under it and comes out round its edge. A finger drawn onto a pad makes
    it answer as it arrives. Every pad also turns a trace by itself all the time.
  - *Fish.* They drift to a hand as before. Beside a hand that rests (0.6 s) they swim a slow circle round it, each
    its own circle (one further out than the next, all the same way round), keeping about 64 px apart, and come up
    to the surface in two to three seconds: larger, darker and crisper, and one small ring where they touch it. A
    hand faster than 520 px a second that passes within 230 px makes them slip away and down for 1.6 s: quicker than
    they came (at most 104 px a second, reached over a few tenths of a second) and slowing again. Left alone, each
    fish comes up by itself every 14 to 28 s, touches the surface and sinks.
  - *Reeds.* Every stem is its own small sprite and sways a few degrees in its own slow rhythm. A touch within about
    150 px makes the stems lean away from it (at most 0.24 rad) and sway back; a ring passing rocks them; a hand
    moving past brushes them.
  - *Switches.* A press sends its ring, makes the lily pad nearest the ringed place dip and turn and the reeds near
    it lean, and draws the fish there for nine seconds, long enough to arrive and come up.
- **Wind** (`web/js/core/grass.js` `swell`, `web/js/core/air.js`, `web/js/scenes/wind.js`):
  - *A breeze that comes and goes.* The grass leans and waves a little all the time; the lean swells and fades over
    about 50 s (at most 0.11 rad from the breeze alone). What a hand or a gust does comes on top, as before.
  - *Light.* Three long clouds drift slowly to the right, the last light low in the sky swells and dims over about
    40 s, and one cloud's shadow crosses the meadow.
  - *Leaves.* A few leaves drift across with the breeze (at most 3, Drukte *Meer* 6), turning over slowly. A touch
    stirs one up out of the grass (at most one in two seconds); a gust and a passing hand carry them along. Never
    faster than 130 px a second. A leaf keeps its own picture and tone all its life.
  - *A dragonfly.* It visits by itself now and then (the first time after about nine seconds, then at least 10 s
    apart). When a hand rests for 1.6 s it comes to it from the nearer side, hovers beside and above it (never under
    it), lands on a tall blade about a hand's breadth away, a little below its tip and along it, and sits there with
    still wings, swaying with the blade, for as long as the hand keeps it company (at most about half a minute). A
    hand faster than 480 px a second within 170 px, a
    strong gust beside it or a blade bent far over sends it off; it sets off from rest and never flies faster than
    150 px a second. In flight its wings are one soft pale blur: nothing flickers. A switch press calls it to the
    ringed place (a press just after a visit is kept and it comes a moment later; a press at another place than the
    one it came for sends it over; a press at its own place keeps it there, with only a light gust).
- **Licht** (`web/js/scenes/licht.js`): where a hand comes down a small mote of light rises slowly and fades (3.4 s);
  a hand that moves leaves one every 150 px along its way (never more than one in 0.3 s along moving hands, and touches landing within 0.3 s share one; past ten
  the oldest fades out in half a second); a touch on the water sends one slow flat ring over it; and the lights breathe
  a little all the time, each in its own rhythm of six to nine seconds (the breathing eases in and out, and slows with
  Beweging *Langzaam* and with the session's end).
- **Zand**: the light under the finger goes along with the groove. A finger that stays presses its hollow slowly
  deeper and wider, to a bowl about two fingers wide with its sand in a soft rim round it (ten small presses over
  about four seconds, longer with Beweging *Langzaam*, then it is done; with *Stil* one firmer press), where the hand
  settled. A line starts once the finger has got 16 px from where it landed (a tap draws nothing) and is then drawn
  from where it landed; while the hand rests no groove is drawn, and when it goes on the line goes on from where it
  was last drawn to. So a slow line has no gap, from its first moment, after a pause, and from a hand that trembles as
  it draws (`tests/e2e/v3.spec.mjs`, fingers and Hark); what a slow start or a pause costs is that the line appears a
  moment later (after a pause 0.65 s at 50 px a second, 0.9 s at 30, 1.2 s at 18). A line starts when the finger is
  45 px from where it landed, or when the middle of where it has been has moved 14 px from there (a slow start); a
  short quick stroke lifted before that is drawn whole as it lifts. A hand trembling in place leaves its bowl; a
  tremor of 8 to 10 px each way draws nothing else, a larger one (12 px and more) may still scratch grooves there in
  its first second, before it counts as resting. When fingers join or leave a
  hand, or it becomes a palm (its middle jumps), the line goes on from where the hand then is: no stroke across the
  jump. With Hark a hand that trembles as it draws leaves a scuffed band rather than four clean furrows (the rake
  turns with every small move, as it did in v1). A touch on a stone (where no sand can be pressed) draws one slow arc
  round that stone, as a switch press does: one arc at a time, each touch or press the next; once all of a stone's
  circles are drawn, further arcs are drawn lightly over them (three tenths as deep, with Hark as four light tines),
  so the sand keeps answering visibly and no circle soon becomes a trench.
- **Reduced motion** (the device's setting or Beweging *Stil*) and the session's end: none of the above travels. A
  touched pad only catches the light; the fish, the reeds, the clouds and the grass stand still; no leaves (those in
  the air fade out where they are); the dragonfly does not fly but slowly appears, sitting, beside a hand that rests,
  and slowly fades again (it never comes by itself then); a mote fades in and out where it is. After the end nothing
  new comes by itself; the scene learns of the end every frame, so a carer's "Nog 10 minuten" brings the breeze back
  without a touch.
- **Another scene takes nothing along.** The layer over the banks (`#above`: Water's reeds, Wind's dragonfly) and the
  lights under touches are cleared whenever a scene is laid out.
- **No pictures from outside.** Lily pads, fish, reeds, leaves and the dragonfly are drawn by the app, as everything
  else is (flat shapes in the scenes' own tones). Generated illustrations (agy's image tool) were considered and not
  used: a painted asset next to flat drawn shapes would be a second style, and the play pictures stay free of
  third-party provenance. `NOTICE` is unchanged.

## The corner hold: one second

The carer's way out (to the carer screen, and from there to another scene) is the corner at the top right, held for
**one second** (v0 to v2: three). Escape held as long does the same from a keyboard. The words on the chooser, the
first-run line and the hint say "1 seconde".

What it costs: a single fingertip resting in that corner for a second cannot be told from a carer's, and three of
the scenes now reward a resting finger. With three seconds an accidental opening was rarer. So:

- **A carer can set three seconds for the device**: carer screen › Dit apparaat › "Hoek 3 seconden vasthouden" (off:
  one second). Every word about the hold then says "3 seconden", and the bracket grows three times as slowly.
- **A pincode** (Dit apparaat › "Pincode voor dit scherm"): then the hold only opens the pincode.

And the hold itself takes one small, still, lone touch and nothing else:

| Rule | Where |
|---|---|
| Only the corner: 112 x 112 px at the top right, nothing else in play leads out | `#corner`, `main.js` `holdStart` |
| A palm or a fist (a contact of 60 px or more) never starts a hold, and a contact that grows to that size while it rests ends it (contacts are smallest when they land) | `holdStart`, the capturing `pointermove` |
| A second contact in the corner ends it (and still answers the scene) | `holdStart` |
| Any other contact within 250 px of the corner, already down, coming down or sliding there during the hold, ends it: on the scene, on the chooser, and for touches past Drukte's number (every contact is tracked, not only the scene's hands) | `downs`, `handNearCorner` |
| All of that is checked once more when the time is up | `holdDone` |
| A finger that wanders more than 40 px ends it (a drag is play); a tremor inside 40 px does not, a carer's hand may tremble too | the capturing `pointermove` |
| When the time is up it waits one breath (40 ms) before opening, and a release is judged by its own time stamp: on a stalled page a tap that was let go in time never opens it (the same for Escape) | `holdStart`, `holdEnd`, the `keyup` rule |
| Lifting before the time is over ends it; the bracket shows the hold growing along both edges, full when it opens (also with reduced motion: it is the hold's clock) | `holdEnd`, `app.css` `#corner[data-step="1"]` |
| The release of the hold never presses what is under the finger on the carer screen | `guardPointer`, `guardAt` |
| On the player's chooser the pictures start below the corner, so a hand on a picture is never on the corner | `app.css` `#kiezen[data-mode="speler"]` |
| The carer screen left alone goes back to play after five minutes, the pincode after 30 s | `CARER_IDLE`, `PIN_IDLE` |

A corner press let go between 0.65 s and the hold's time (1.4 s with the three-second hold) shows "Houd 1 seconde
vast" for 4 s, at most once in ten minutes; a shorter one (a player's slow tap) shows nothing. A touch the system
takes away (`pointercancel`, the screen going off) never opens anything.

Still open, for the playtest on a real tablet: whether one second is right as the default where nobody has set
anything; and a palm that lands small and grows without moving at all (the browser reports a contact's size only
with a move; a real palm shifts a little as it settles, which ends the hold, but that is to be seen on the tablet).
Within the rules, and so also possible: a finger that drifts slowly but stays within 40 px; a palm resting further
than 250 px away with one finger in the corner. The other way round: a contact of 60 px or more never opens it and
gets no hint, so a carer's flat thumb may be refused: to be tried on the tablet. In Licht the moon stands on the left
in portrait, clear of the corner.
The first-run chooser (for the carer, with words) still has a picture under the corner on a few screen shapes
(844x390, 600x960); the player's chooser does not. A keyboard
or switch box that sends Escape by itself opens the carer screen after the hold's time (Escape cannot be a switch
key).
