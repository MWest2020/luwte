"""Luwte on Google Play through the Play Developer API (docs/how-to/android.md, "Google Play").

The service account is Bazibo's (~/.config/bubbels/play-service-account.json; never printed). The API reaches an app
only after it exists in Play Console AND its first AAB was uploaded there by hand: Play learns the package name from
that first upload, and until then answers "Package not found". So Mark creates the app and uploads the first AAB;
every later build and the listing go through this script.

  uv run --with google-auth --with requests python -I tools/play.py check
      can the service account open an edit for the app? (deletes the edit again; changes nothing)
  uv run --with google-auth --with requests python -I tools/play.py internal <file.aab> [--notes "..."] [--draft] [--commit]
      the AAB to Internal testing. Status "completed" (testers get it at once); while the app has never been
      published Play allows only "draft": the script falls back to it when Play says so before the commit, and
      --draft asks for it directly (Mark then presses "Roll out" once)
  uv run --with google-auth --with requests python -I tools/play.py listing [--commit]
      nl-NL and en-GB: title, short and full description (store/listing-nl.md, store/listing-en.md), the phone,
      7" and 10" screenshots (store/screenshots/<lang>/), the feature graphic and the 512 px icon. Every file must
      exist before anything is sent (each image type is replaced as a whole)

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


def images(lang):
    """Every picture for one language, checked before any edit is opened: {kind: [paths]}."""
    shots = ROOT / "store" / "screenshots" / lang
    out = {kind: sorted(p for d in shots.glob(f"{prefix}*") for p in d.glob("*.jpg"))[:8] for prefix, kind in SETS.items()}
    out["featureGraphic"] = [ROOT / "store" / ("feature-graphic-1024x500.jpg" if lang == "nl" else f"feature-graphic-{lang}-1024x500.jpg")]
    out["icon"] = [ROOT / "store" / "icon-512.png"]
    for kind, files in out.items():
        if not files or not all(p.exists() for p in files):
            sys.exit(f"{lang} {kind}: missing in store/ (node tools/store-art.mjs <port>); nothing was sent")
    return out


def release(s, edit, code, status, notes):
    rel = {"versionCodes": [code], "status": status}
    if notes:
        rel["releaseNotes"] = [{"language": "nl-NL", "text": notes}]
    r = s.put(f"{API}/edits/{edit}/tracks/internal", json={"track": "internal", "releases": [rel]})
    return r if r.status_code >= 300 else s.post(f"{API}/edits/{edit}:validate")


def main(argv):
    if not argv or argv[0] not in ("check", "internal", "listing"):
        sys.exit(__doc__)
    cmd, commit, draft = argv[0], "--commit" in argv, "--draft" in argv
    notes = argv[argv.index("--notes") + 1] if "--notes" in argv and argv.index("--notes") + 1 < len(argv) else None
    # everything local is checked before an edit is opened
    if cmd == "internal":
        aab = Path(argv[1]) if len(argv) > 1 and not argv[1].startswith("--") else None
        if not aab or not aab.is_file() or aab.suffix != ".aab":
            sys.exit("internal <file.aab> [--notes \"...\"] [--draft] [--commit]")
    if cmd == "listing":
        texts = {lang: listing(lang) for lang in LANGS}
        pics = {lang: images(lang) for lang in LANGS}
    s = session()
    edit = ok(s.post(f"{API}/edits"), f"open an edit for {PACKAGE}")["id"]
    done = False
    try:
        if cmd == "check":
            tracks = ok(s.get(f"{API}/edits/{edit}/tracks"), "tracks")
            for t in tracks.get("tracks", []):
                print(t["track"], [(r.get("versionCodes"), r.get("status")) for r in t.get("releases", [])])
            print(f"the service account can reach {PACKAGE}")
        elif cmd == "internal":
            with aab.open("rb") as fh:
                b = ok(s.post(f"{UPLOAD}/edits/{edit}/bundles", params={"uploadType": "media"}, data=fh, headers={"Content-Type": "application/octet-stream"}, timeout=600), "upload")
            code = str(b["versionCode"])
            print(f"uploaded {aab.name}: version code {code}, sha256 {b.get('sha256', '?')}")
            status = "draft" if draft else "completed"
            r = release(s, edit, code, status, notes)
            if r.status_code >= 300 and status == "completed" and "draft" in r.text.lower():
                print("the app has not been published yet: Play allows only a draft release; Mark presses Roll out once")
                status = "draft"
                r = release(s, edit, code, status, notes)
            ok(r, "track internal")
            print(f"internal testing: version code {code}, status {status}")
            if commit:
                r = s.post(f"{API}/edits/{edit}:commit", params=COMMIT)
                if r.status_code >= 300 and status == "completed" and "draft" in r.text.lower():
                    raise SystemExit("Play refused 'completed' at the commit (the app is not published yet): run again with --draft")
                ok(r, "commit")
                done = True
                print("committed")
        elif cmd == "listing":
            for lang, loc in LANGS.items():
                f = texts[lang]
                ok(s.put(f"{API}/edits/{edit}/listings/{loc}", json={"language": loc, **f}), f"listing {loc}")
                print(f"{loc}: {f['title']} ({len(f['shortDescription'])}/{len(f['fullDescription'])} characters)")
                for kind, files in pics[lang].items():
                    ok(s.delete(f"{API}/edits/{edit}/listings/{loc}/{kind}"), f"clear {loc} {kind}")
                    for p in files:
                        mime = "image/png" if p.suffix == ".png" else "image/jpeg"
                        ok(s.post(f"{UPLOAD}/edits/{edit}/listings/{loc}/{kind}", params={"uploadType": "media"}, data=p.read_bytes(), headers={"Content-Type": mime}), f"{loc} {kind} {p.name}")
                    print(f"  {kind}: {len(files)}")
            ok(s.post(f"{API}/edits/{edit}:validate"), "validate")
            if commit:
                ok(s.post(f"{API}/edits/{edit}:commit", params=COMMIT), "commit")
                done = True
                print("committed")
        if not commit and cmd != "check":
            print("valid; dry run, the edit is deleted (add --commit to do it)")
    finally:
        if not done:
            s.delete(f"{API}/edits/{edit}")


if __name__ == "__main__":
    main(sys.argv[1:])
