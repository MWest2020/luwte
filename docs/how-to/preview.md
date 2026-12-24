# The private preview

The prototype is on Cloudflare Pages, **behind Cloudflare Access**: only Mark can open it (the same rule as Cortibo's
acceptance site: Access app "luwte preview (private)", policy "Mark only", his two addresses, one-time PIN or his
identity provider, 24 h session). It is not a public site; a public site needs Mark's "mag openbaar".

| | |
|---|---|
| Address | https://luwte-dwc.pages.dev (and `<branch>.luwte-dwc.pages.dev` for a branch deploy) |
| Pages project | `luwte` (direct upload, production branch `main`), created 24 Dec 2026 |
| Access app | "luwte preview (private)", id `1d6079e5-ae0b-4f66-898b-7750c0afaacf`, on `luwte-dwc.pages.dev` and `*.luwte-dwc.pages.dev`, created before the first deploy |
| Headers | `web/_headers`: a strict CSP (`connect-src 'self'`, nothing from another origin), `noindex`, no referrer, no framing |

## Deploy

```sh
set -a; . ~/.config/cloudflare/global.env; set +a      # CLOUDFLARE_EMAIL + CLOUDFLARE_API_KEY
export CLOUDFLARE_ACCOUNT_ID=…                         # Mark's account (in ~/.config/cloudflare/nines-ci-pages.env)
npm test
npx --yes wrangler@4 pages deploy web --project-name luwte --branch main --commit-hash "$(git rev-parse HEAD)"
curl -sI https://luwte-dwc.pages.dev/ | grep -i '^location'    # must point to cloudflareaccess.com
```

## Rollback

Instant, no data involved (the app keeps its settings on the tablet only):

- **Back to the previous version:** Cloudflare dashboard › Pages › luwte › Deployments › the previous one › *Rollback*,
  or `POST /accounts/$A/pages/projects/luwte/deployments/<id>/rollback`.
- **Take it offline:** delete the project's deployments, or the project (`DELETE /accounts/$A/pages/projects/luwte`); the
  Access app can stay.
