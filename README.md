# Leelight

The name since 0.7.0 (Mark, 30 Dec 2026: "Leelight it is"; until 0.6.3 Luwte). Lee is the sheltered side (in
Dutch: luwte), plus light. The repository, the Pages project, the package id `work.westerweel.luwte` and the storage key
keep the old name: nobody sees them. `brand.json` and `node tools/brand.mjs` hold the name in one place.

Calm, wordless touch play for adults and teens with acquired brain injury (NAH) or an intellectual, physical or
multiple disability, and for the people who care for them. Every touch, switch press or key gets a soft answer: water,
sand, lights, wind in the grass. Nothing to win, nothing to get wrong, no time pressure. The carer sets the sensory levels and the session length
behind a carer lock. Offline, no accounts, no tracking.

**Status:** playable prototype (web, private): four scenes (Water, Zand, Licht, Wind) and a picture chooser, 25 Dec
2026; v2 (26 Dec): every finger answers on its own, settings for every scene or per scene, an easier way back; v3
(28 Dec): a light under every touch, lily pads, fish and reeds that answer, a Wind scene that changes by itself (breeze,
leaves, a dragonfly), the corner held for one second; v4 (29 Dec): the carer's tools (a sequence, touch sensitivity per
profile, Prikkelarm/Prikkelrijk, a three-step setup, Dutch and English); v5 (30 Dec): **Klank**, the first activity from
Bazibo (tone bars: every finger its own soft note); v6 (30 Dec): **Strooien** (soft sand poured from the hands) and
**Geluiden** (animals that call when touched, real CC0 recordings), the second and third activities; 0.7 (30 Dec): the
name **Leelight**, **Opnieuw beginnen** (the carer's one-tap way back to the profile's start) and sand that blends where
two colours land on each other ([docs/prototype-v7.md](docs/prototype-v7.md)). Design: [docs/plans/design-v0.md](docs/plans/design-v0.md); mockups: [docs/design/mockups-v0/](docs/design/mockups-v0/);
what the prototype does and how it was checked: [docs/prototype-v0.md](docs/prototype-v0.md) and
[docs/prototype-v1.md](docs/prototype-v1.md) (Licht, Wind, the chooser) and [docs/prototype-v2.md](docs/prototype-v2.md)
(fingers, settings for every scene, the way back) and [docs/prototype-v3.md](docs/prototype-v3.md) (what a touch
shows, what moves by itself, the one-second corner hold and what keeps it safe) and [docs/prototype-v4.md](docs/prototype-v4.md)
(the carer's tools) and [docs/prototype-v5.md](docs/prototype-v5.md) (Klank) and [docs/prototype-v6.md](docs/prototype-v6.md)
(Strooien and Geluiden).

## Run it

```sh
npm ci
npm run serve            # http://127.0.0.1:8090/  (web/ as it is, no build step)
npm test                 # unit tests (node --test)
npx playwright test      # e2e: touch, switch scanning, the carer lock, the fade, axe, the scan ring's contrast
LUWTE_PORT=8094 npx playwright test   # the same on another port (when 8091 is taken on a shared host)
uv run --with playwright python tools/luwte-fps.py     # frames per second at 4x CPU slowing (not in CI)
node tools/tiles.mjs 8090     # the chooser's pictures (web/img/), rendered by the scenes themselves
node tools/call-loudness.mjs 8090   # the loudness of every sound, rendered offline (Water, Klank, the hiss, each call)
```

The preview (an unlisted address, `noindex`, no login): [docs/how-to/preview.md](docs/how-to/preview.md).

## What is where

- `web/` the whole app: static files, ES modules, a service worker (`sw.js`) for offline use. No build, no
  dependencies at run time, no request to any other origin.
- `web/js/core/` the play models: from Bazibo's Rusttafel (`tray.js` copied, `pond.js` adapted; see `NOTICE`) and
  Luwte's own (`lights.js` for Licht, `grass.js` and `air.js` for Wind: the grass and its breeze, the leaves and the
  dragonfly; `klank.js` for Klank: the bars, their notes and colours, sliding and tremor, the loudness caps; `strooi.js`
  for Strooien: falling, heaping and draining sand, its colours; `geluiden.js` for Geluiden: the animals, their areas,
  the calls' gains and caps; `scale.js` the calm scale).
- `web/js/scenes/` Water, Zand, Licht, Wind, Klank, Strooien and Geluiden: drawing and input on top of the models.
- `web/snd/` Geluiden's eight recordings (CC0, from Bazibo: [docs/reference/sound-credits.md](docs/reference/sound-credits.md));
  `web/img/dieren/` its pictures ([docs/reference/art-credits.md](docs/reference/art-credits.md)).
- `web/js/chooser.js` the picture chooser (a new device opens on it; "Eerst kiezen" per profile).
- `web/js/settings.js`, `session.js`, `scan.js`, `touch.js`, `contrast.js`: pure logic, unit-tested.
- `web/js/main.js` the play screen, `web/js/carer.js` the carer screen.
- `android/` the Android app: `web/` in a Capacitor WebView (`capacitor.config.json`), no permissions, never in a store
  so far. `tools/build-apk.sh` builds, signs, checks and copies the APK and AAB to `~/luwte-builds/`; how, the key,
  installing on a tablet and the Play plan: [docs/how-to/android.md](docs/how-to/android.md). `store/` holds the listing
  texts and the privacy draft (nothing published).

## Licence

MIT, see `LICENSE`. Parts come from Bazibo (MIT, same maker), see `NOTICE`.
