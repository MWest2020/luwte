# Privacy text

**Published** since 30 Dec 2026 at https://luwte-dwc.pages.dev/privacy (Dutch and English, for the Android app and the
web version). The source is [web/privacy.html](../web/privacy.html); this file only points there, so the text lives in
one place. It is the privacy policy URL for Google Play ([docs/how-to/android.md](../docs/how-to/android.md)).

Every sentence must be true of the app as built: `tools/build-apk.sh` checks that the app asks for no permission,
`tests/unit/files.test.mjs` that the web app names no other origin, and the page's own claims about the web version
(no statistics, no cookies) were checked against the live address with `curl` on 30 Dec 2026. A change in what the app
stores or sends changes this page first, with a new "Laatst gewijzigd / Last changed" date.
