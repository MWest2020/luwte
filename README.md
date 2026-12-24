# Luwte (working name)

Calm, wordless touch play for adults and teens with acquired brain injury (NAH) or an intellectual, physical or
multiple disability, and for the people who care for them. Every touch, switch press or key gets a soft answer: water,
sand. Nothing to win, nothing to get wrong, no time pressure. The carer sets the sensory levels and the session length
behind a carer lock. Offline, no accounts, no tracking.

**Status:** first playable prototype (web, private), 24 Dec 2026. Design: [docs/plans/design-v0.md](docs/plans/design-v0.md);
mockups: [docs/design/mockups-v0/](docs/design/mockups-v0/); what the prototype does and how it was checked:
[docs/prototype-v0.md](docs/prototype-v0.md).

## Run it

```sh
npm ci
npm run serve            # http://127.0.0.1:8090/  (web/ as it is, no build step)
npm test                 # unit tests (node --test)
npx playwright test      # e2e: touch, switch scanning, the carer lock, the fade, axe, the scan ring's contrast
uv run --with playwright python tools/luwte-fps.py     # frames per second at 4x CPU slowing (not in CI)
```

The private preview (behind Cloudflare Access, Mark only): [docs/how-to/preview.md](docs/how-to/preview.md).

## What is where

- `web/` the whole app: static files, ES modules, a service worker (`sw.js`) for offline use. No build, no
  dependencies at run time, no request to any other origin.
- `web/js/core/` the play models from Bazibo's Rusttafel (`tray.js` copied, `pond.js` adapted); see `NOTICE`.
- `web/js/scenes/` Water and Zand: drawing and input on top of the models.
- `web/js/settings.js`, `session.js`, `scan.js`, `touch.js`, `contrast.js`: pure logic, unit-tested.
- `web/js/main.js` the play screen, `web/js/carer.js` the carer screen.

## Licence

MIT, see `LICENSE`. Parts come from Bazibo (MIT, same maker), see `NOTICE`.
