# Luwte: design v0

*Working name. "In de luwte": in a sheltered spot, out of the wind.*

## Samenvatting (NL)

Luwte is een rustige tablet-app voor volwassenen en tieners met NAH (niet-aangeboren hersenletsel) of een
verstandelijke, lichamelijke of meervoudige beperking, en hun begeleiders: in een zorginstelling (zoals Ipse de
Bruggen) en thuis. Elke aanraking geeft een zacht, zichtbaar antwoord: water, zand, lichtjes, wind. Er is niets te
winnen, niets fout te doen en geen tijdsdruk. Spelen kan zonder tekst, met de hele hand, met één schakelaar of met een
toetsenbord. De begeleider stelt achter een slot de prikkels in (geluid, licht, beweging, contrast) en de duur; een
sessie eindigt zacht. Volwassen beeld, geen kinderverpakking. Offline, geen account, geen tracking.

Het speelhart komt uit de Rusttafel van Bazibo (MIT, eigen code); de verpakking, de bediening en het beeld zijn nieuw.
Eerst web, daarna een Android-tablet. Nog niets gebouwd behalve statische mockups. Volgende stap: een eerste speelbaar
prototype met twee scènes en een proef met één begeleider.

---

## 1. Why a separate app

Mark, mail of 24 Dec 2026, about Bazibo's Rusttafel: "Heeft potentie, maar mogelijk moet dit los worden voor NAH en
gehandicapten." and then "Die voor nah/ gehandicapten moet dus een losse app worden. Repo mag je aanmaken. Werknaam mag
je verzinnen."

Bazibo's Rusttafel ([docs/games/rusttafel.md](https://github.com/MWest2020/bazibo/blob/main/docs/games/rusttafel.md),
PR #545) is calm play for children from 3, inside a children's app: rounded ink drawings, fish with eyes, a parent gate
with a sum, a "full version" with a child's price. An adult with acquired brain injury who is handed a children's app
feels talked down to, and a care institution cannot buy it on a personal store account. The play core travels well; the
wrapping, the controls and the sale do not. A concept note by another agent
(`~/.local/state/experiments/rusttafel-nah-nl.md`, 24 Dec 2026) reached the same list; it advised a trial in Bazibo
first. Mark's second line decides the other way: a separate app. A trial with a carer is still the first real test
(section 9).

## 2. Who it is for

- **Players:** adults and teens with NAH (after a stroke, an accident, an infection, a tumour), with an intellectual
  disability (licht to ernstig), or with multiple disabilities (EMB). Common to many: they tire fast and get
  overstimulated, find small targets and precise gestures hard, may not read, may use one hand, a fist, an eye-gaze
  mouse or a single switch, and may need the same familiar picture every time.
- **Carers:** begeleiders in day care, residential groups and rehabilitation; family and personal assistants at home.
  They set things up, hand over the tablet, sit beside it, and need to stop or change it without fuss.
- **Where:** a table in a group room (one cheap 10-inch Android tablet, often in a rugged case, sometimes many hands
  at once), a bedside or wheelchair tray, a digibord or a large screen; at home a tablet or a phone.

Not for: therapy, assessment or measurement. Luwte makes no medical claim (section 8).

## 3. Principles (what must be true in every screen)

1. **Adult, calm, real.** Muted natural colours (stone, sand, water, dusk), real materials drawn flat and quiet. No
   faces on things, no mascots, no stars, no rounded cartoon type, no "Goed zo!". It should look at home in a living
   room or a care home's quiet room.
2. **No text needed to play.** Everything the player sees is a picture. Words are only for the carer (and for screen
   readers), and they are small and out of the play area.
3. **Very large targets.** Anything the player can press is at least 120 CSS px on a tablet (88 on a phone), with at
   least 24 px between targets. Inside a scene the whole screen is the target.
4. **Every input answers, nothing is wrong.** A tap, a hold, a drag, a whole hand, a fist, a switch press, a key: each
   makes something soft happen at once. There is no failure state, no score, no "try again", no end screen that
   judges.
5. **No time pressure.** Nothing times out, nothing must be done in time, nothing moves away to be caught.
6. **Low-stimulus by default.** The defaults are the calm end: soft volume, dim light, slow motion, few elements on
   screen, no flashes (nothing changes faster than 3 times a second; WCAG 2.3.1), no sudden loud sound, no fine
   high-contrast stripes (pattern glare). Contrast is the exception: it starts at "normaal", because low contrast hurts
   the many players with low vision or cerebral visual impairment; calm comes from sound, motion and the number of
   elements. The carer can turn things up.
7. **One thing at a time.** One scene fills the screen; no menus, badges or notifications over it.
8. **Gentle endings.** A session ends by slowly fading to a still picture and silence, never by a clock, a buzzer or a
   cut. This is not a setting: the carer chooses the length of the session and of the fade, never a hard stop.
9. **Private by construction.** Offline, no account, no network after install, no analytics, no crash reporting, no ads.
   Nothing about the player is stored except the carer's settings on the device.

## 4. What it does differently from Bazibo's Rusttafel

| | Bazibo Rusttafel | Luwte |
|---|---|---|
| Audience framing | Children from 3, inside a children's app | Adults and teens, care setting; no child framing |
| Look | Cut-paper ink style, fish with eyes, cartoon castle | Muted natural palette, flat materials, no faces, no mascots |
| Entry | Bazibo home > Creatief > tile > menu of five | Opens straight into the carer's chosen scene; an optional picture-only chooser of at most four |
| Controls in the scene | Back (held 0.9 s), Weer rustig, tool row, colour row | None visible to the player by default; one quiet carer corner |
| Access | Touch (multi-touch), keyboard leaves | Touch always on (whole-hand tolerant), plus one of: **single switch / scanning**, two switches, keyboard, eye-gaze or mouse dwell |
| Carer lock | Bazibo's parent gate (a sum) | Carer lock: hold a corner 3 s, then a 4-digit code set by the institution (optional); no reading needed to fail it safely |
| Sensory settings | Sound on/off, "Zachter licht" | Volume ceiling and low-tones-only, brightness, warm/cool, contrast (low / normal / high, default normal), motion (still / slow / normal), number of elements |
| Session | Endless; Bazibo's play timer | Carer sets a length (10, 20, 30 min or open); the end fades out over a minute |
| Familiarity | Fresh scene every time | A fixed start state per profile ("always the pond, dusk, three stones") |
| Profiles | One child per device | Several anonymous profiles, each a colour and a symbol, no names |
| Purchase | Bazibo full version, €1-style | Institution licence or free + donation (section 7) |
| Store | Bazibo's listing | Own listing, or managed Google Play only (question for Mark) |

## 5. Scenes: what to reuse from Rusttafel

The Rusttafel's models are pure, tested and fast (60 fps at 4x CPU slowing, tablet and phone,
`docs/plans/designs-2026-12.md#rusttafel-speed` in Bazibo). Reuse them; redraw everything the player sees.

| Rusttafel activity | In Luwte | Changes |
|---|---|---|
| **Vijver** (pond, `scenes.js` `pondStep`) | **Water** (first) | Dusk or daylight pond seen from above, stones and reeds, rings on touch; fish become optional slow shadows (no eyes, no colours), off by default. One switch press = a ring at the scanning point. |
| **Zandtafel: graven en bouwen** (`tray.js`) | **Zand** (first) | Top-down raked sand like a stone garden: a touch draws a furrow, the rake draws parallel lines, a slow wave smooths it. No castle by default (childish), stones you can rake around instead. Switch: each press draws one slow arc round the scanned stone. |
| **Lichtjes** (`scenes.js` `lightsStep`) | **Licht** | Soft warm lights over a dark far shore and still water at dusk (the chooser's picture); a held hand gathers them; fewer, slower, larger lights. Switch: lights gather while the switch is held. |
| **Kleurenwind** (`scenes.js` `windStep`) | **Wind** (later) | Leaves or long grass that bend and drift with a swipe; no bright ribbons. Switch: a gust on each press. |
| **Zandtafel: strooien** (`sand.js`) | Later, maybe | Falling sand is busy; only if a carer asks for it. |

The rules that carry over unchanged: every touch answers at once, any number of hands, the calm scale (low C major
pentatonic, at most 6 voices, slow attack: `CALM_SCALE`, `calmNote`, `calmChord`, `shh` in Bazibo's `web/js/audio.js`),
nothing faster than 3 changes a second, reduced motion means nothing travels, colour is never the only cue, and a
scene sleeps when it is still.

**How to share the code.** Two options:

- **A. Copy with attribution (recommended for v0).** Copy `sand.js`, `tray.js`, `scenes.js` (models only), Verf
  mengen's `mix.js` and the calm audio functions into `src/core/`, with a header naming the Bazibo commit they came
  from and a line in `CREDITS.md`. Both repos are Mark's and MIT, so this is clean. Cheap now; the cost is drift.
- **B. A shared package later.** Once both apps use the same models for a few months, move them into a small
  `calm-core` package (its own repo, MIT, no DOM) that both import. Worth it only when a fix has had to be made twice.

Bazibo's Rusttafel does not change because of Luwte.

## 6. Access and control

- **Touch:** the whole screen answers; a resting palm is treated as one soft touch, not ignored and not as ten
  touches. Accidental leaving is impossible from the play area.
- **Single switch (scanning).** The app scans by itself: a soft, slow highlight (a ring of light, not a blinking box)
  moves between four to six large zones of the scene at a pace the carer sets (1.5 to 5 s per step, default 3 s).
  A switch press makes the scene answer in that zone. Works with a Bluetooth or USB switch interface that sends a key
  (Space or Enter, configurable) and with Android Switch Access. No scanning through menus is ever needed to play.
- **Two switches:** one moves the highlight, one acts.
- **Keyboard:** Space/Enter acts, arrow keys move between zones, nothing else needed.
- **Mouse, trackball, eye-gaze:** pointer movement answers by itself (a slow trail of rings, light or sand); an
  optional dwell action (hold still 1 to 3 s) for eye-gaze users.
- **Touch is always on.** The access choice adds a switch, keyboard or dwell mode on top of touch; it never turns
  touch off, so a carer can always help by hand.
- **The carer corner.** A small, quiet mark in the top-right corner, 20 px in from the edges (rugged cases), with an
  invisible hit area of about 96 px. It looks inviting to nobody and not like an icon or a loading spinner: idle it is
  a faint corner bracket. Holding it 3 s extends the bracket along the two edges in three steps and opens the carer
  screen; then an optional 4-digit code ("Pincode voor dit scherm"). A
  short tap does nothing visible. Extending or ending a session is done on the carer screen, never with buttons in the
  play area. The Android back button also goes to the lock, not
  out of the app. In kiosk use the institution can pin the app (Android screen pinning or MDM kiosk mode).

## 7. Business model options (no tracking in any of them)

1. **Free + donation.** Free in the store, a link to a donation page on the website (not in the app, to keep the app
   free of payment flows). Simple; no income to speak of.
2. **Licence per location (recommended to explore).** An institution buys a yearly licence per location (order of
   tens of euros per location per year), on invoice. The app checks an offline-signed code (the same idea as Bazibo's
   "one code for all apps": a signature checked on the device, no server call, no account). Distribution through
   managed Google Play (MDM) or a direct APK. A processor agreement that states nothing is processed.
3. **Free for individuals, licence for institutions.** The store app is free and complete for home use; institutions
   pay for the licence, invoice, MDM distribution and support. Probably the fairest; enforcement is trust-based, which
   is fine for this market.

Whatever the model, there is no in-app purchase aimed at the player and no store price that a care resident might hit.

**Licence of the code: MIT.** Bazibo, whose Rusttafel code Luwte reuses, is MIT; keeping the same licence makes the
copy and a later shared package trivial and needs no relicensing. (Cortibo has no licence file; Nines is PolyForm
Noncommercial; Mark's public-sector tools such as Gitsweeper and handbook use EUPL-1.2.) EUPL would suit a product sold
to Dutch care institutions, but it would make sharing code with Bazibo one-directional. The repo is private for now, so
the licence only matters once Mark says "mag openbaar". An open licence does not block option 2 or 3: institutions pay
for the signed licence, the invoice, distribution and support, not for secret code.

## 8. Risks

- **Medical claims: none.** Luwte does not claim to treat, reduce agitation, train or measure anything. Store text and
  website say "rustig spelen", not "therapie". Any claim would pull it under the Medical Device Regulation.
- **Real users.** Nothing here has been tried by a person with NAH or an intellectual disability, or by a carer.
  Accessibility must be tested with real players and carers, not only with automated checks; switch scanning in
  particular must be tried with a real switch user.
- **Overstimulation.** Even calm scenes can be too much for some; the defaults are the calm end and the carer must be
  able to stop everything in one action (the carer corner, then "Alles stil").
- **Seizures.** No flashing, no high-contrast patterns that flicker; check every scene against WCAG 2.3.1.
- **Infantilising by accident.** The adult look must survive every new scene; a reviewer checks each one for child
  framing.
- **Profiles without names.** Profile symbols (moon, leaf, wave, ...) must never look like interface glyphs (no
  minus, no plus).
- **Name.** "Luwte" was checked only by a quick web search; a trademark search (BOIP, EUIPO) is needed before anything
  public.
- **Concepts, not copies.** Calm interactive table products exist; Luwte takes the general idea (touch-responsive calm
  play) and nothing of any product's name, look or scenes.
- **Store and institution routes.** Institutions may not install from the public store; MDM and invoice handling are
  work outside the app.

## 9. Platforms and step plan

**Platforms.** Web first (one static site, offline with a service worker, works on any tablet browser and on a big
screen), then an Android tablet build with Capacitor, as Bazibo does (cheap 10-inch Android tablets are what
institutions use; target Android 10 and up, 2-3 GB RAM). iPad later if asked.

1. **Design (this document, mockups v0).** Mark picks the name and says yes to a prototype.
2. **Prototype (about one week).** Web only, private: Water and Zand, touch and single-switch scanning, the carer
   corner and carer screen, the gentle end. Models copied from Bazibo with attribution. Measured on a cheap tablet.
3. **First playtest with a carer.** One carer (via Mark's contact at Ipse de Bruggen, only with Mark's yes), first
   alone with the tablet, then with one or two players they choose. What we ask: does it look adult, can they set it
   up in two minutes, what do players do with it, what was too much. Written up in plain notes; no recording of
   players, no names.
4. **Second round.** Fix what the carer found; add Licht; try a real switch with a switch user.
5. **Android tablet build** (private test track or direct APK for the trial location).
6. **Decide the model** (section 7) and the store route; only then a public listing, after Mark's "mag openbaar".

## 10. Mockups v0

Static HTML in `docs/design/mockups-v0/`, rendered at tablet 1280x800 and phone 390x844 by
`tools/render-mockups.sh` (headless Chromium in a memory-capped scope); PNGs in `docs/design/mockups-v0/png/`. Drawn by
the Fable model, reviewed by agy (Gemini) and a Claude reviewer; scores and changes in
`docs/design/mockups-v0/README.md`.

## Open questions for Mark

1. Name: Luwte? Default: yes, working name Luwte.
2. Licence and model: MIT, and "free for individuals, licence for institutions"? Default: yes.
3. Next step: build a first playable prototype (Water and Zand, web, private)? Default: yes.
