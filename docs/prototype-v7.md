# 0.7: the name Leelight, Opnieuw beginnen, and sand that blends (30 Dec 2026)

Mark's mail of 30 Dec 2026: "Leelight it is", an easy reset for the carers, and "zandstrooien ook kunnen mixen".
**Preview only**: production (`luwte-dwc.pages.dev`) keeps 0.6.3 until Mark's word ([preview.md](how-to/preview.md)).

## The name: Leelight

`node tools/brand.mjs --name Leelight` (wordmark `leelight`) rewrote every file that shows the name: the app's title,
wordmarks and carer texts, the manifest, the Open Graph tags, `/over`, `/about`, `/privacy`, the store texts, the
Android app name (`strings.xml`, `capacitor.config.json`). `node tools/store-art.mjs <port>` made the link preview,
the feature graphics and the store screenshots again from the real app (the wordmark is on them). The docs and the
README say Leelight; the earlier `prototype-v*.md` stay as they were written.

- `/over` and `/about` have a short section on the name: lee is the sheltered side (in Dutch: luwte), plus light. It
  claims nothing medical (a unit test reads it).
- **Unchanged**, because nobody sees them: the package id `work.westerweel.luwte` (Play fixes it at the first upload),
  the address `luwte-dwc.pages.dev`, the repository, the Pages project `luwte`, the storage key `luwte.v1`, the cache
  names, the file names (`luwte-<version>.apk`) and the keystore. No domain bought or attached.
- A tablet with a Luwte build updates in place (same package, same key); its settings stay.
- Checked by `tests/unit/v7.test.mjs`: `brand.json` and every file agree; no page, store text or app string a person
  sees says "Luwte" (only the two lines that explain the name, and the listings' notes for Mark); Mark's Play steps
  (`docs/how-to/android.md`) say App name `Leelight`.

## Opnieuw beginnen: the carer's easy reset

One big button in the carer screen's bar (beside Andere scène kiezen; on a phone a row of its own), reached only
through the corner hold (and the pincode, when there is one). **One tap, nothing to confirm**, because it changes no
setting: it only ends what plays now.

What it does (`main.js` `startOver`): the profile starts **as when the app opens**, and its line under the button
says which start that is:

| The profile has | Opnieuw beginnen goes to | The line under it |
|---|---|---|
| a sequence (Reeks) | its step 1, from the start of its time | "de reeks weer vanaf stap 1" |
| Bij het openen: Eerst kiezen | the picture chooser | "terug naar de plaatjes" |
| Bij het openen: Meteen spelen | its scene, empty and calm (Strooien's sand gone, Zand smooth, no ripples) | "<scène> weer leeg en rustig" |

Always: a new session from now (also after the gentle end, when the scene had faded to a still picture), the carer
screen and the pincode closed, the halos and switch presses let go, the one-time hint hidden. A screen reader hears
"Opnieuw begonnen". Nothing else changes: Alles stil stays on if it was on, the profile, its settings and the other
profiles' runs stay.

**Instellingen terug naar <preset>** (in the card *Prikkels in één keer*, under the three presets): this profile's
stimuli (sound, volume, brightness, colours, motion, busyness) back to the preset the carer chose last for it
(Prikkelarm, Gewoon or Prikkelrijk; a profile that never chose one: Gewoon, where every profile begins), and every
scene the same again (each scene's own values go). What is about the person stays: contrast, touch sensitivity,
switches and keys, the sequence, the start, the session's length, the language and the pincode. It changes settings,
so a **second tap within four seconds** confirms it ("Zeker? Tik nog eens", as Opnieuw vanaf stap 1). Not shown in the
three-step setup. The preset chosen last is a new field per profile (`preset`; an older profile without it: the preset
it is at now, else Gewoon).

## Strooien: the colours blend

Where a grain comes to rest on a grain of another colour it may take the blend of the two, and the grain under it now
and then too: the line between two layers becomes a soft seam of in-between grains, as poured sand mixes a little where
it lands (`core/strooi.js` `blend`). Nothing is scored and nothing can go wrong: it is only how the grains look.

- **Layers stay layers.** A blend never blends again (no muddy colours), and a grain on a blend of its own colour copies
  it only rarely, so a seam never creeps up through a layer. In the tests fewer than a quarter of the grains are blends
  after three layers.
- **Muted at Prikkelarm**: a blend there less often (`mix` 0.45, Gewoon 0.7, Prikkelrijk 0.8) and fainter between the
  three quiet tones (30 % of the other colour instead of half), so in grey a blend lies nearer its own grain's grey.
  With reduced motion (Prikkelarm, or the tablet's setting) the grains laid at once blend in the same way.
- **The cost**: a value per cell as before (a byte): 1-15 the pure colours, 16-225 each colour tinted by each other one
  (`mixOf`, `partsOf`); the palette has every blend's 16 shades, made once per size and contrast. The check runs once
  per grain as it comes to rest: a few operations. A unit test pours with five hands on a tablet's grid and measures
  the model's step.

## Tests

- `tests/unit/v7.test.mjs`: the brand (above), the version, `presetTarget` and `resetToPreset` (what goes back, what
  stays, other profiles and the device untouched, a damaged `preset` dropped), the start Opnieuw beginnen goes to, the
  blend encoding (every pair both ways, inside a byte), when a grain blends and when not, no grain added or lost, a
  blend's colour between its two, thin seams, Prikkelarm muted, the cost per step.
- `tests/e2e/v7.spec.mjs`: the name in the title, wordmarks, manifest and pages; Opnieuw beginnen only on the carer
  screen and behind the pincode, the scene empty again, a new session after the end, settings and Alles stil kept; to
  the pictures with Eerst kiezen, to step 1 with a sequence; Instellingen terug with its second tap; English; axe on
  the carer screen; the button's size and place on a phone; sand that blends, also at Prikkelarm.
- The existing unit and e2e tests, unchanged.
