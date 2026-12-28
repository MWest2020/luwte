# The preview

The prototype is on Cloudflare Pages at an address that is not linked from anywhere and asks search engines to stay
away (`noindex, nofollow`, as a header and in the page). **It opens without a login** (checked 28 Dec 2026: the address
answers 200; the Cloudflare Access gate of the first weeks, "Mark only", no longer stands before it). It is still not
a public site: nothing points to it, and a public site needs Mark's "mag openbaar". Who has the address can open it.

| | |
|---|---|
| Address | https://luwte-dwc.pages.dev (and `<branch>.luwte-dwc.pages.dev` for a branch deploy) |
| Pages project | `luwte` (direct upload, production branch `main`), created 24 Dec 2026 |
| Access app | "luwte preview (private)", id `1d6079e5-ae0b-4f66-898b-7750c0afaacf`, made before the first deploy for `luwte-dwc.pages.dev` and `*.luwte-dwc.pages.dev`; not in front of the address any more (28 Dec 2026) |
| Headers | `web/_headers`: a strict CSP (`connect-src 'self'`, nothing from another origin), `noindex`, no referrer, no framing |

## Deploy

```sh
set -a; . ~/.config/cloudflare/global.env; set +a      # CLOUDFLARE_EMAIL + CLOUDFLARE_API_KEY
export CLOUDFLARE_ACCOUNT_ID=…                         # Mark's account (in ~/.config/cloudflare/nines-ci-pages.env)
npm test
npx --yes wrangler@4 pages deploy web --project-name luwte --branch main --commit-hash "$(git rev-parse HEAD)"
curl -sI https://luwte-dwc.pages.dev/ | grep -iE '^(HTTP|x-robots-tag)'    # 200, and noindex, nofollow
curl -s https://luwte-dwc.pages.dev/sw.js | grep VERSION                     # the version just deployed
```

## Rollback

Instant, no data involved (the app keeps its settings on the tablet only):

- **Back to the previous version:** Cloudflare dashboard › Pages › luwte › Deployments › the previous one › *Rollback*,
  or `POST /accounts/$A/pages/projects/luwte/deployments/<id>/rollback`.
- **Take it offline:** delete the project's deployments, or the project (`DELETE /accounts/$A/pages/projects/luwte`); the
  Access app can stay.
