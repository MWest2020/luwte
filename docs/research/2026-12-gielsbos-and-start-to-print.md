# Research: Het Gielsbos's mail, "start-to-print", and Bazibo games in Luwte (29 Dec 2026)

Compared with Luwte v3 (0.5.0: [design-v0](../plans/design-v0.md), [prototype-v3](../prototype-v3.md),
`web/js/settings.js`, `web/js/touch.js`) and with Bazibo's games (`web/games/`, `docs/games/` in MWest2020/bazibo).
The Dutch version for Mark, with the questions, is kept outside the repo.

**Mark's decision (29 Dec 2026):** Luwte is the app for people with a (severe) intellectual disability *and* for
adults with acquired brain injury (NAH). Suitable Bazibo games come into Luwte as activities, in Luwte's adult, calm
style.

## 1. Facts

### The mail (Dagbesteding 3, Het Gielsbos, Belgium, 29 Dec 2026)

A day centre for people with severe to profound intellectual disability, which already has Bazibo on a tablet, offers
to be a pilot group. Its points:

1. Work from developmental level, not age: experiential (action-reaction) games, stories from the residents' own
   world, games that invite two-handed work, pictograms so residents choose for themselves.
2. Busy colours and sounds can be switched off (black-white or neutral, no sudden sounds), while residents who seek
   stimuli still get them.
3. An "(outdated) app called start-to-print" as inspiration.
4. A sequence: add about five tasks and see how many are left (like their autism "pictolijn"), and a time indication
   per game, so residents need not be interrupted during a work session.
5. Touch sensitivity inside the app, preferably a slider (double triggering, pressing too hard or not hard enough),
   because several residents share one tablet.
6. Both experiential and active parts, so not only the more able residents get something from the tablet.

### "Start-to-print" is very probably **Ready to Print**

- No app called "Start to Print" or "Start2Print" exists for this group (searched both stores, the web, Flemish and
  Dutch care sources; Start2Print is a sign-design app, StartPrint a print shop service in Georgia).
- **Ready to Print** (Essare LLC, USA) is listed in the Flemish Modem guide (Thomas More, the Kempen, the region of Het
  Gielsbos) under learning to use the touch screen: "therapeutic-level software ... 9 activities, each with several
  levels, difficulty adjustable (e.g. smaller figures). Results are kept! If learning to use a touch screen is the main
  goal, this is the best choice!" (Modem, May 2020). Name, purpose and the mail's points fit. Confidence high, not
  confirmed by the sender.
- **"Print" means printing letters by hand, not printing on paper.** It is a pre-writing app for children aged 2 to 7,
  made by an occupational therapist (since 2012/2013).
- **What it does** (13 activities, 194 levels): Touch (touch 3 to 20 pictures in any order), Ordered Touch, Touch and
  Drag, Matching (drag a shape onto its outline), Path Following, Shape Tracing, Connect the Dots, Pinching (bring two
  pictures together with two fingers), tracing letters and numbers, Free Draw.
- **What the adult sets:** size per child, high contrast, the starting activity and level, which activities and levels
  each child sees, sound effects or recorded voice prompts, local profiles on the device (no account), progress per
  profile and reports (PDF, mail). It adapts its sensitivity to the screen size.
- **Why "outdated":** the Android and Kindle edition (4.x; on Play since May 2013, last updated 15 Jan 2026, 1,000+
  downloads, EUR 20.99) gets no new features according to its maker; the iPad edition goes on (5.0: VoiceOver, PDF
  reports). A child's look. Whether Het Gielsbos uses Android is not known.
- **What users value** (App Store, 4.7 from 33 ratings): easier data collection, children like the activities. At
  educators' request the **sounds for a wrong action were removed** (v3.6.0, 2022).

### Related tools carers in BE and NL use (concepts only)

| Kind | Examples | The concept that matters for Luwte |
|---|---|---|
| Action-reaction, meaning not needed | Sensory Light Box, Heat Pad (each finger colours), I Love Fireworks (a longer touch gives more), Sensory Just Touch (Modem guide) | Every contact answers at once; holding longer gives more; several fingers visible |
| Action-reaction with meaning, switches | SenSwitcher (free), HelpKidzLearn, SwitchIt (Modem guide) | A progression from "press = something here" to "press = something there" |
| Choosing and printing pictos | Picto-Selector (free, Windows; the old Mac build no longer runs on recent Macs; 34,000+ pictos, print and PDF) | Printing day schedules is already done with it; Luwte need not |
| Step plans, day schedules | CanPlan, MijnEigenPlan, First Then Visual Schedule, What's Next (Modem guide) | A row of steps, ticked off, what comes next; the carer prepares it |
| Visible time | Time Timer (a disc that shrinks), Time Tracker (three lights) (Modem guide) | Time as an area that gets smaller, no digits |
| Experiential stories | Multi-Sensory Storytelling (University of Groningen: Ten Brug, Van der Putten) | A personal story with stimuli the listener can feel or move, told the same way each time; one of the few evidence-based approaches for this group |
| System touch aids | iPad Touch Accommodations: Hold Duration, Ignore Repeat; on Samsung tablets, per agy, Tap duration and Ignore repeated touches (not checked here) | These exist, but for the whole device: they cannot change per resident, which is why the mail asks for them in the app |

### What Luwte has now (v3)

- Four experiential scenes (Water, Zand, Licht, Wind); every finger answers; a palm is one touch; no win, loss or time
  pressure; a gentle end; an adult look.
- A picture chooser (four tiles, the scenes themselves; "Eerst kiezen" per profile).
- Four anonymous profiles (moon, leaf, wave, stone), no names, on the device only.
- Sensory settings: sound, volume, brightness, contrast (normal, high), motion (still, slow, normal), busyness,
  Alles stil.
- Session length (10, 20, 30 min or open) and the fade; a scene may have its own values.
- Switch scanning, two switches, keyboard. **Acceptance time (0, 0.3, 0.6 s) and debounce (0.25, 0.5, 1 s) apply to
  switches only** (`main.js`). Touch has fixed rules (a bounce within 40 px and 250 ms is the same touch, `touch.js`).
- Nothing tried with a real carer, resident or tablet.

### Bazibo's games (all 68 read; MIT, same maker)

Only cause-effect, free creative and music games qualify; every quiz, puzzle and board game has right/wrong or stars.
The child framing sits in the mascots (Blokje, Bol, Punt), cartoon animals, stars, "well done" sounds and the full
version's padlocks. Bazibo has no general calm mode, no touch debounce and no switch scanning.

| Game | What it already has | What Luwte needs | Effort |
|---|---|---|---|
| Piano / Drums (free play) | Multi-touch, sliding over keys, pads of 80 px or more, no failure in free play; `kit.js`, `songs.js` apart from the page | One "Klank" activity: 4 to 8 large areas in Luwte's calm scale, no crash or kick, a volume cap, no songs or stars | S-M |
| Strooien (Rusttafel) | `sand.js` pure, multi-touch, soft | Mascot and locks out, Luwte's palette; sits beside Zand | S |
| Geluiden (without the quiz) | Real recordings (CC0, -16 LUFS, credits listed) | A tap plays the sound, no question; pictures in Luwte's style (no cartoon animals); for NAH adults also outdoor and home sounds | M (art) |
| Verf (`mix.js`) | Paint-like colour mixing, already used by Rusttafel | "Kleur vloeit": where hands come, colours flow together; no tasks; a grey version | M |
| Glijhockey (without goals) | Real two-hand and two-person play | "Samen": a soft disc pushed to and fro, no goals or count; a resident with a carer, or two hands | M |
| Later perhaps | Disco (music engine), Kleuren (fill an area), Tekenen | Dancers and colouring pages are too childish or too small; only the engine or the idea | M-L |

## 2. Gaps

1. **No sequence or pictolijn.** One session length; no row of steps, nothing showing how many are left or how long a
   step still lasts (mail point 4; `session.js`).
2. **No touch sensitivity per resident.** Acceptance time and debounce are switch-only; touch rules are fixed. Too
   little for chorea (Huntington), tremor and "pressing too hard".
3. **No real low-stimulus mode.** Separate sliders exist, but no black-white or neutral palette and no one-step
   "low-stimulus" versus "stimulus-seeking" preset (mail point 2).
4. **Experiential only.** No activity with an aim that cannot fail: touch them all, bring something somewhere, two hands
   together (mail point 6; Ready to Print's Touch, Drag, Pinching).
5. **Nothing two-handed.** Every finger answers, but nothing rewards two hands together.
6. **No experiential stories** from the residents' world (the day centre, the bus, the woods, the kitchen).
7. **Choice only between scenes**, not between activities or within a sequence.
8. **Four profiles** is tight for a group sharing one tablet, and a profile cannot limit which activities it shows
   (Ready to Print can).
9. **Nothing tested** with a resident, a carer or a real tablet (roadmap `carer-playtest`, waiting on Mark).
10. **No route to facilities**: no code, no licence, no channel; design-v0 section 7 lists options only.

## 3. Proposal, in order

| # | What | Source | Effort | Fit with Luwte's calm |
|---|---|---|---|---|
| 1 | **Sequence** ("pictolijn"): the carer sets up to five steps (activity + length, e.g. Water 5 min, Klank 5 min, Zand 5 min). A thin strip at the bottom shows the steps' pictures; the current one has an area that slowly shrinks (Time Timer idea, no digits); finished steps go quiet. Between steps: a gentle fade, the next step's picture, then on. Strip on or off per profile. | Mail point 4; CanPlan, Time Timer | M | Yes, if nothing ends with a signal and nothing fails. The strip is the one exception to "nothing over the scene": small, at the edge, optional. |
| 2 | **Touch sensitivity per profile**: one slider of 3 to 5 steps that sets together the shortest touch that counts (0 to 0.6 s), ignoring a repeat (0.25 to 1.5 s), how far a finger may slide and still be one touch (40 to 120 px), and "ignore large contacts (palm, forearm)". "More" opens the separate values. | Mail point 5; NAH and Huntington; iPad Touch Accommodations | S-M | Yes: fewer accidental answers is calmer. |
| 3 | **Low-stimulus / stimulus-seeking** presets at the top of the carer screen, plus a **black-white or neutral palette** per scene. Stimulus-seeking: more colour, more elements, louder, more motion, never flashes (the 3-per-second rule stays). | Mail point 2 | S (presets), M (palette per scene) | Yes; stimulus-seeking stays inside WCAG 2.3.1. |
| 4 | **First Bazibo activities** (section 4): Klank, Strooien, Geluiden, Kleur vloeit, Samen. | Mark's decision; the Bazibo survey | S to M each | Yes, once restyled: no mascots, stars or failure sounds. |
| 5 | **An active layer that cannot fail** (Ready to Print's concepts): *touch them all* (3 to 8 large things, each answers, any order, a soft whole answer after the last), *bring* (drag a stone to the water), *two hands* (bring two points together: a light between the hands). Size per profile. No levels to pass, no count. | Mail points 1 and 6; Ready to Print | M | Yes, as long as there is no error, time limit or score. |
| 6 | **Profiles from 4 to 8**, symbols without names; per profile which activities are visible. | Ready to Print; a shared tablet | S | Yes. |
| 7 | **Choosing with Luwte's own pictures** between activities (and in a sequence: "choose your next"). No outside picto set needed: the tiles are the activities themselves. If pictos are ever needed: Mulberry (CC BY-SA, commercial use allowed); adapted Mulberry symbols again under CC BY-SA; **not** ARASAAC (CC BY-NC-SA, commercial use excluded) or Sclera (CC BY-NC 2.0 BE, commercial use only with a signed agreement), because both rule out a facility licence without a separate agreement (Sclera is what Flemish facilities are used to;
a signed agreement is possible). | Mail point 1 | S per activity | Yes. |
| 8 | **Experiential stories**: short wordless stories of 4 to 6 pictures from their world (to the day centre, a walk in the woods, coffee in the kitchen); the carer turns the page, every touch gives that picture's sound or movement; always the same order. Content made with Het Gielsbos. A screen story is derived from MSST, not MSST itself (which uses real objects, smells, touch), so each story gets a short carer note ("put a twig beside it"). | Mail point 1; Multi-Sensory Storytelling | L (mostly art and sound) | Yes, with an adult look. |
| 9 | **Sharing settings between tablets**: a code or QR with profiles, sequence and sensitivity (no personal data) that a second tablet takes over. | Shared tablets in a group | S-M | Yes. |
| 10 | **Printing a sequence** as a strip of its pictures (web: a print style; Android: a print plugin). | Only if asked; Picto-Selector already does it | S (web), M (Android) | Neutral. |
| — | **Not doing: measuring progress and reports** (Ready to Print's strongest point for therapists). | design-v0 section 8 | — | Clashes with "nothing measured" and pulls Luwte towards a medical device (MDR). |

**What a touch can really measure** (for #2): its timing (duration, the gap between taps), its place (sliding,
trembling), the size of the contact (`PointerEvent.width/height`: a flat finger or a palm is larger) and the number of
contacts. **Note:** iPad Safari reports size 1 for a finger, so "ignore large contacts" works only on tablets that report the contact size (mostly Android); `prototype-v2.md` already lists this limit. **Not pressure:** on most tablets a finger gives no real pressure (iPad: none for fingers; Android: often a
fixed value or one estimated from the contact size). So "pressing too hard" becomes "a large or long contact", "not
hard enough" becomes "too short a contact"; a contact the screen itself does not register, no app can rescue.

**NAH** (e.g. a care home for people with Huntington's disease or NAH): an adult tone and look stay the rule (no
animals with faces, no "well done"); fatigue and attention: short steps with a visible length (#1) and the gentle end;
visual field loss and neglect: answers always at the hand, and a setting to keep an activity in the middle or on one
half (S); motor problems and chorea: #2 matters most here; memory: the same start every time and a sequence that
shows what comes next.

**Privacy of profiles (#6).** (a) No profiles, one setting per tablet: nothing to protect, but the carer sets it again
each time. (b) Anonymous symbol profiles (now): the link symbol to resident is on paper with the group; the app knows
nothing about who; within the facility the settings ("low-stimulus") may say something about care, but they never
leave the device and the maker processes nothing. (c) Names or photos: personal data on a shared device; not done.
Proposal: (b), up to 8 symbols, no free text field.

## 4. Bazibo games in Luwte

**Where they live** (Mark chose (a); pros and cons for the record):

- **(a) Inside Luwte as activities, in Luwte's style.** For: one app for facilities, one carer lock, one sequence, one
  sensitivity; an adult look; Bazibo stays a children's app. Against: copied models drift (already so with Rusttafel,
  see `NOTICE`).
- **(b) A "calm" mode inside Bazibo.** For: fast, already on Het Gielsbos's tablet. Against: still a children's app
  with mascots and a parent gate; clashes with "do not infantilise", above all for NAH adults; facilities do not buy a
  children's app.
- **(c) Shared code** (`calm-core`, design-v0 section 5 B). For: one fix serves both. Against: worth it only after a
  few months and several shared models; too early now.

**Proposal:** (a) now, copied with attribution as with Rusttafel; (c) once a fix has had to be made twice.

**The first five, with what they need** (all five: no failure state, no text in play, targets of 120 px or more,
low-stimulus and stimulus-seeking, the touch sensitivity of #2, no child framing, their own tile in the chooser,
switches through the scanning model):

1. **Klank** (from Piano and Drums free play), S-M: 4 to 8 large areas, the calm scale (`CALM_SCALE`), sliding over
   areas plays on, no cymbals or sudden hits, a volume cap. Two-handed by nature.
2. **Strooien** (Rusttafel, `sand.js`), S: sand that falls softly and heaps up; busyness limited (design-v0 called it
   busy: few grains by default).
3. **Geluiden** (Geluiden without the quiz), M: a tap on a picture plays its sound; pictures in Luwte's style. Farm and
   nature for this group; for NAH adults also rain, birds, a church bell, coffee. The recordings are CC0 with credits.
4. **Kleur vloeit** (`verf/mix.js`), M: where a hand comes, colour flows; two hands mix. Greys when low-stimulus.
5. **Samen** (Glijhockey without goals), M: a soft disc to and fro between two sides; no count. A resident with a
   carer, or two hands.

## 5. Distribution (carers set it up, not parents)

**Channels:** (1) the web with a service worker (any tablet, iPad too, no store; a facility puts it on the home
screen); (2) an APK installed directly (fine for a pilot; a facility's IT may refuse it); (3) **managed Google Play,
a private app** for one organisation (the Play Console can show an app to a given organisation only; needs an MDM at
the facility); for iPads the counterpart is Apple Business Manager Custom Apps (needs an iOS build, which does not
exist; until then the web version covers iPads); (4) a public Play listing (only after Mark's "mag openbaar" and the
store rules). Shared tablets are often locked to one app (Android screen pinning or kiosk; iPad Guided Access): to be
checked in the pilot with both the web version and the APK.

**A facility code**, reusing the `BZB1.` approach (an Ed25519 signature checked offline, no account): its own prefix
(e.g. `LTW1.`), with in the payload the product Luwte, a random facility id, the number of tablets and an end date.
Entered on the carer screen; it may count tablets through the existing activation endpoint, as Bazibo does (10 devices
per code). A EUR 1 Bazibo code should not open a facility licence, so this stays apart from "one code, all apps".

**Model** (not decided):

| Option | For | Against |
|---|---|---|
| A. Wholly free | Widest reach, no admin, fits a pilot | No income; support with nothing in return |
| B. One-time unlock per tablet (Bazibo style) | Known mechanism, already built | Facilities buy on invoice, not by card per device; a payment screen on a residents' tablet |
| C. Facility licence per location per year, on invoice | Fits how care organisations buy; one code for all tablets; covers support | Invoicing, VAT to be checked (many Belgian care non-profits are exempt under art. 44 of the VAT code; reverse charge only with
a valid VAT number), contracts, an expectation of support |
| D. Free at home, licence for facilities (design-v0's suggestion) | Fair; no threshold at home | Enforcement on trust; two stories in the store text |

In every model: no purchase a resident can reach, no tracking, pilot groups free.

## Sources

- Modem (Thomas More), *Levenskwaliteit en zelfstandigheid van mensen met een verstandelijke beperking versterken:
  wat kunnen tablet, pc en smartphone bieden?*, May 2020:
  <https://www.ucll.be/sites/default/files/documents/personen_met_een_verstandelijke_beperking_ondersteunen_met_ict_mei_2020.pdf>
- Ready to Print: [App Store](https://apps.apple.com/us/app/ready-to-print/id513780564),
  [Google Play](https://play.google.com/store/apps/details?id=net.essare.android.readytoprint),
  [maker's site](http://readytoprintapp.com/)
- [Picto-Selector](https://www.pictoselector.eu/)
- Licences: [ARASAAC terms of use](https://aulaabierta.arasaac.org/en/terms-of-use),
  [Sclera copyright](https://www.sclera.be/en/picto/copyright),
  [Mulberry Symbols on OpenSymbols](https://www.opensymbols.org/repositories/mulberry)
- [Multi-Sensory Storytelling, University of Groningen](https://research.rug.nl/en/publications/making-a-difference-a-comparison-between-multi-sensory-and-regula/)
- [Apple, Touch Accommodations](https://support.apple.com/102222)
- Bazibo: `docs/reference/full-version.md` (the `BZB1.` code), `docs/reference/one-code-all-apps.md`.

**Fact check (agy, 29 Dec 2026):** 18 of 20 claims confirmed; 1 wrong (Picto-Selector on Mac, corrected); 1 not
confirmed by agy (the App Store rating of 4.7 from 33, read here from the App Store page). Its additions are worked in:
iPad reports no contact size, Samsung's settings, Mulberry's terms, VAT, Apple Business Manager, MSST with real
objects, locking a tablet to one app.
