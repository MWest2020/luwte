# The web app (production) and the previews

Since 30 Dec 2026 the production address is a **public web app** that search engines may index (Mark, mail of 29–30
Dec 2026: "Top. Live" on 0.6.0, then "En beide voor Luwte": a public web app and Play internal testing). Every other
address of the Pages project, a branch's and a deployment's, keeps asking search engines to stay away.

| | |
|---|---|
| Production | https://luwte-dwc.pages.dev (`brand.json` "origin"): indexable; `robots.txt` allows all and names `sitemap.xml` |
| Pages for people | `/over` (Dutch), `/about` (English), `/privacy` (both): linked from the carer screen's foot |
| Previews | `<branch>.luwte-dwc.pages.dev` and `<hash>.luwte-dwc.pages.dev`: `X-Robots-Tag: noindex, nofollow` (the host rule `https://:sub.luwte-dwc.pages.dev/*` in `web/_headers`; checked with curl on a branch and a deployment address, 30 Dec 2026) |
| Pages project | `luwte` (direct upload, production branch `main`), created 24 Dec 2026 |
| Access app | "luwte preview (private)", id `1d6079e5-ae0b-4f66-898b-7750c0afaacf`; not in front of any address since 28 Dec 2026 |
| Headers | `web/_headers`: a strict CSP (`connect-src 'self'`, nothing from another origin), no referrer, no framing |
| Analytics | none: Cloudflare Web Analytics is not on for the project, the pages set no cookie (the privacy page says so) |
| Name and address | `brand.json`; `node tools/brand.mjs` checks every file, `--name`/`--origin` rewrites them (below) |

No custom domain is attached and none is bought. `luwte.app` is registered at mijn.host (probably by Mark; not
checked from here). When the name is chosen: [Domain and name](#domain-and-name).

## Deploy

```sh
set -a; . ~/.config/cloudflare/global.env; set +a      # CLOUDFLARE_EMAIL + CLOUDFLARE_API_KEY
export CLOUDFLARE_ACCOUNT_ID=…                         # Mark's account (in ~/.config/cloudflare/nines-ci-pages.env)
npm test
npx --yes wrangler@4 pages deploy web --project-name luwte --branch main --commit-hash "$(git rev-parse HEAD)"
curl -sI https://luwte-dwc.pages.dev/ | grep -iE '^(HTTP|x-robots-tag)'    # 200, and NO x-robots-tag
curl -sI https://main.luwte-dwc.pages.dev/ | grep -i x-robots-tag           # a preview address: noindex, nofollow
curl -s https://luwte-dwc.pages.dev/robots.txt                              # Allow: /, and the sitemap
curl -s https://luwte-dwc.pages.dev/sw.js | grep VERSION                     # the version just deployed
```

## A preview (a branch, never production)

Mark sees a change first on a branch address; only his word puts it on production (the deploy above). `--branch`
anything but `main` makes a preview deployment: production (`luwte-dwc.pages.dev`) does not change.

```sh
npx --yes wrangler@4 pages deploy web --project-name luwte --branch leelight-0-7 --commit-hash "$(git rev-parse HEAD)"
curl -sI https://leelight-0-7.luwte-dwc.pages.dev/ | grep -i x-robots-tag   # noindex, nofollow
curl -s https://luwte-dwc.pages.dev/sw.js | grep VERSION                     # production: still the version it had
```

The branch alias (`<branch>.luwte-dwc.pages.dev`, the branch name with dots and slashes as dashes) follows the newest
deployment of that branch; the hash address (`<hash>.luwte-dwc.pages.dev`) stays on that one deployment.

## Rollback

Instant, no data involved (the app keeps its settings on the tablet only):

- **Back to the previous version:** Cloudflare dashboard › Pages › luwte › Deployments › the previous one › *Rollback*,
  or `POST /accounts/$A/pages/projects/luwte/deployments/<id>/rollback`.
- **Take it offline:** delete the project's deployments, or the project (`DELETE /accounts/$A/pages/projects/luwte`); the
  Access app can stay.

- **Back to noindex on production** (without a deploy): Cloudflare dashboard › Pages › luwte › Deployments › roll back
  to a deployment from before 30 Dec 2026 (0.6.1 or older carries `X-Robots-Tag: noindex` everywhere). With a deploy:
  put `X-Robots-Tag: noindex, nofollow` back under `/*` in `web/_headers`.

## Domain and name

The name is **Leelight** (Mark, mail of 30 Dec 2026: "Leelight it is"), from 0.7.0 on; until 0.6.3 everything showed
"Luwte". Done with `node tools/brand.mjs --name Leelight` (wordmark `leelight`), `node tools/store-art.mjs <port> og`
and `feature`; `tests/unit/v7.test.mjs` checks that no page, text or store file a person sees still says Luwte. The
address stays `luwte-dwc.pages.dev`, and the package id `work.westerweel.luwte` stays whatever the name: Play fixes it
at the first upload and no user sees it. The Pages project and the repository keep the name `luwte` (not shown).

For a later rename, or once a domain is chosen (none is bought or attached):

1. `node tools/brand.mjs --name <Name> [--origin https://<domain>]`: title, Open Graph, manifest, the pages, the
   carer texts, the store texts, the Android app name. Then `node tools/store-art.mjs <port> og` and `feature` (the
   pictures carry the wordmark), `npm test`, a PR.
2. The domain (Mark): at the registrar, a CNAME for the domain to `luwte-dwc.pages.dev`; in Cloudflare Pages › luwte ›
   Custom domains › add the domain (Cloudflare checks the CNAME and issues the certificate). Only then the
   `--origin` above, so canonical links never point at an address that does not answer yet.
3. After the move `luwte-dwc.pages.dev` answers on as well. Send it to the new domain with a 301 (a Cloudflare Bulk
   Redirect; Pages' own `_redirects` cannot match a host), so search engines keep one address.
