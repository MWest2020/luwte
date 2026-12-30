"""Luwte on Google Play through the Play Developer API (docs/how-to/android.md, "Google Play").

The service account is Bazibo's (~/.config/bubbels/play-service-account.json; never printed). The API reaches an app
only after it exists in Play Console AND its first AAB was uploaded there by hand: Play learns the package name from
that first upload, and until then answers "Package not found". So Mark creates the app and uploads the first AAB;
every later build and the listing go through this script.

  uv run --with google-auth --with requests python -I tools/play.py check
      can the service account open an edit for the app? (deletes the edit again; changes nothing)
  uv run --with google-auth --with requests python -I tools/play.py internal <file.aab> [--notes "..."] [--commit]
      the AAB to Internal testing. Status "completed" (testers get it at once); while the app has never been
      published Play allows only "draft", and the script then makes it a draft (Mark presses "Roll out" once)
  uv run --with google-auth --with requests python -I tools/play.py listing [--commit]
      nl-NL and en-GB: title, short and full description (store/listing-nl.md, store/listing-en.md), the phone,
      7" and 10" screenshots (store/screenshots/<lang>/), the feature graphic and the 512 px icon

Without --commit the edit is validated and then deleted: a dry run. With --commit it is committed with
changesInReviewBehavior=ERROR_IF_IN_REVIEW (never cancels a review). Nothing here touches production or another track.
"""
import json
import re
import sys
from pathlib import Path

from google.auth.transport.requests import AuthorizedSession
from google.oauth2 import service_account

ROOT = Path(__file__).resolve().parent.parent
PACKAGE = json.loads((ROOT / "brand.json").read_text())["package"]
KEY = Path.home() / ".config" / "bubbels" / "play-service-account.json"
API = f"https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{PACKAGE}"
UPLOAD = f"https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/{PACKAGE}"
COMMIT = {"changesInReviewBehavior": "ERROR_IF_IN_REVIEW"}
LANGS = {"nl": "nl-NL", "en": "en-GB"}
SETS = {"phone-": "phoneScreenshots", "tablet-7-": "sevenInchScreenshots", "tablet-10-": "tenInchScreenshots"}
LIMITS = {"title": 30, "shortDescription": 80, "fullDescription": 4000}


def session():
    if not KEY.exists():
        sys.exit(f"no service account key at {KEY}")
    creds = service_account.Credentials.from_service_account_file(str(KEY), scopes=["https://www.googleapis.com/auth/androidpublisher"])
    return AuthorizedSession(creds)


def ok(r, what):
    if r.status_code >= 300:
        try:
            msg = r.json().get("error", {}).get("message", r.text)
        except ValueError:
            msg = r.text
        raise SystemExit(f"{what}: HTTP {r.status_code}: {msg}")
    return r.json() if r.text else {}


def listing(lang):
    """The store fields of store/listing-<lang>.md: the text under '## Name (30)', '## Short description (80)', '## Description (4000)'."""
    s = (ROOT / "store" / f"listing-{lang}.md").read_text()
    part = lambda h: re.search(rf"^## {re.escape(h)}\n+(.*?)(?=\n## |\Z)", s, re.S | re.M).group(1).strip()
    f = {"title": part("Name (30)"), "shortDescription": part("Short description (80)"), "fullDescription": part("Description (4000)")}
    over = [f"{k} {len(v)} > {LIMITS[k]}" for k, v in f.items() if len(v) > LIMITS[k]]
    if over:
        sys.exit(f"store/listing-{lang}.md over Play's limits: {', '.join(over)}")
    return f


def finish(s, edit, commit):
    ok(s.post(f"{API}/edits/{edit}:validate"), "validate")
    if commit:
        ok(s.post(f"{API}/edits/{edit}:commit", params=COMMIT), "commit")
        print("committed")
    else:
        s.delete(f"{API}/edits/{edit}")
        print("valid; dry run, the edit is deleted (add --commit to do it)")


def main(argv):
    if not argv or argv[0] not in ("check", "internal", "listing"):
        sys.exit(__doc__)
    cmd, commit = argv[0], "--commit" in argv
    s = session()
    edit = ok(s.post(f"{API}/edits"), f"open an edit for {PACKAGE}")["id"]
    try:
        if cmd == "check":
            tracks = ok(s.get(f"{API}/edits/{edit}/tracks"), "tracks")
            for t in tracks.get("tracks", []):
                print(t["track"], [(r.get("versionCodes"), r.get("status")) for r in t.get("releases", [])])
            s.delete(f"{API}/edits/{edit}")
            print(f"the service account can reach {PACKAGE}")
            return
        if cmd == "internal":
            aab = Path(argv[1])
            notes = argv[argv.index("--notes") + 1] if "--notes" in argv else None
            with aab.open("rb") as fh:
                b = ok(s.post(f"{UPLOAD}/edits/{edit}/bundles", params={"uploadType": "media"}, data=fh, headers={"Content-Type": "application/octet-stream"}, timeout=600), "upload")
            code = str(b["versionCode"])
            print(f"uploaded {aab.name}: version code {code}, sha256 {b.get('sha256', '?')}")
            for status in ("completed", "draft"):
                rel = {"versionCodes": [code], "status": status}
                if notes:
                    rel["releaseNotes"] = [{"language": "nl-NL", "text": notes}]
                ok(s.put(f"{API}/edits/{edit}/tracks/internal", json={"track": "internal", "releases": [rel]}), "track internal")
                r = s.post(f"{API}/edits/{edit}:validate")
                if r.status_code < 300:
                    break
                if status == "completed" and "draft" in r.text.lower():
                    print("the app has not been published yet: Play allows only a draft release; Mark presses Roll out once")
                    continue
                ok(r, "validate")
            print(f"internal testing: version code {code}, status {status}")
            finish(s, edit, commit)
            return
        if cmd == "listing":
            for lang, loc in LANGS.items():
                f = listing(lang)
                ok(s.put(f"{API}/edits/{edit}/listings/{loc}", json={"language": loc, **f}), f"listing {loc}")
                print(f"{loc}: {f['title']} ({len(f['shortDescription'])}/{len(f['fullDescription'])} characters)")
                shots = ROOT / "store" / "screenshots" / lang
                for prefix, kind in SETS.items():
                    files = sorted(p for d in shots.glob(f"{prefix}*") for p in d.glob("*.jpg"))[:8]
                    ok(s.delete(f"{API}/edits/{edit}/listings/{loc}/{kind}"), f"clear {loc} {kind}")
                    for p in files:
                        ok(s.post(f"{UPLOAD}/edits/{edit}/listings/{loc}/{kind}", params={"uploadType": "media"}, data=p.read_bytes(), headers={"Content-Type": "image/jpeg"}), f"{loc} {kind} {p.name}")
                    print(f"  {kind}: {len(files)}")
                for kind, p, mime in (("featureGraphic", ROOT / "store" / ("feature-graphic-1024x500.jpg" if lang == "nl" else f"feature-graphic-{lang}-1024x500.jpg"), "image/jpeg"), ("icon", ROOT / "store" / "icon-512.png", "image/png")):
                    ok(s.delete(f"{API}/edits/{edit}/listings/{loc}/{kind}"), f"clear {loc} {kind}")
                    ok(s.post(f"{UPLOAD}/edits/{edit}/listings/{loc}/{kind}", params={"uploadType": "media"}, data=p.read_bytes(), headers={"Content-Type": mime}), f"{loc} {kind}")
                    print(f"  {kind}: {p.name}")
            finish(s, edit, commit)
    except SystemExit:
        s.delete(f"{API}/edits/{edit}")
        raise


if __name__ == "__main__":
    main(sys.argv[1:])
