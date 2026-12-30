# The Android app

**The name is Leelight** since 0.7.0 (Mark, mail of 30 Dec 2026: "Leelight it is"). The package id stays
`work.westerweel.luwte`, and so do the file names (`luwte-<version>.apk`), the build folder, the keystore and its
certificate's `CN=Luwte upload key`: no user sees them. A tablet with a Luwte build updates in place to Leelight (same
package, same key).

**Google Play, internal testing: Mark's OK of 30 Dec 2026** ("En beide voor Luwte": a public web app and Play
internal testing). Not in Play yet: the app has to be created in Play Console by Mark, who also uploads the first AAB
([The steps for Mark](#the-steps-for-mark-internal-testing)). Everything for it is ready: the signed AAB, the texts,
the pictures, the answers to Play's forms, the privacy page, and `tools/play.py` for every build after the first.

**Not yet run on Android.** The agent host has no Android emulator (no KVM) and no tablet. The APK is built, signed
and checked as a file ([Checks](#build)); that it starts, plays and stays in front on a real tablet is the first thing
the tablet test must show ([What the first tablet test must show](#what-the-first-tablet-test-must-show)).

| | |
|---|---|
| App id (package) | `work.westerweel.luwte` (the debug build: `work.westerweel.luwte.debug`) |
| App name | Leelight (Mark, 30 Dec 2026: "Leelight it is"; until 0.6.3 Luwte). `brand.json`, `node tools/brand.mjs` |
| Version name | `version` in `package.json` |
| Version code | `versionCode` in `android/version.properties`: one higher for every build given to anyone |
| Android | 7.0 and later (minSdk 24), built for Android 16 (targetSdk 36) |
| Wrapper | Capacitor 8.6.0 (`@capacitor/core`, `@capacitor/android`, `@capacitor/cli`, pinned), no plugins from npm |
| Permissions | none, not even internet |
| Builds | `~/luwte-builds/<version>-<code>-<commit>/` on the agent host, never in git |

## What the wrapper is

`web/` as it is, inside the APK. Capacitor's WebView shows it from `https://localhost`, an address that exists only
inside the app: the files come out of the APK, at every start, with or without a network. No file of `web/` is changed
for Android.

- **Offline.** Every start reads the packaged files. The service worker is not in the app: `tools/cap-strip.mjs` (the
  npm hook `capacitor:copy:after`) takes `sw.js` and `_headers` out of the app's copy, and the page's registration of
  `sw.js` then fails quietly (`web/js/main.js` catches it). A worker would have nothing to add, and could keep an older
  file after an app update.
- **No permissions.** The manifest asks for nothing. Capacitor's template asks for `INTERNET`; it is taken out, because
  the WebView gets the app's pages from the app itself (through `shouldInterceptRequest`, no socket), and a WebView in
  an app without `INTERNET` cannot load anything from a network. This rests on reading Chromium's WebView source
  (blocked network loads become cache-only loads; answers given by the app are not network loads), not yet on a
  tablet. For a tablet on which that turns out wrong there is a fallback file, `luwte-<version>-internet.apk`
  (`tools/build-apk.sh --with-internet-fallback`, Gradle build type `releaseInternet`): the same build with only
  `android.permission.INTERNET` added ([Install on a tablet](#install-on-a-tablet-internal-test-by-hand)). If the
  fallback is the one that works, it becomes the build, and the listing and the privacy text ("asks for no
  permission") are corrected to "only the internet permission, which the app does not use".
  `aapt` shows one line, `work.westerweel.luwte.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`: a marker the AndroidX
  library declares for the app itself. It grants nothing and no settings or store screen shows it.
- **The back button never leaves the app** (`MainActivity.java`). Back goes to the WebView's history, where the web
  app keeps its guard entry and decides: it closes the carer screen or the pincode; on the play screen it does nothing,
  or asks the pincode when there is one. Before the first touch there is no entry, and back does nothing.
- **No links out of the app.** On the web the carer screen's foot links to the about and privacy pages; in the app
  that foot is hidden (`main.js`, when `Capacitor.isNativePlatform()`): a page opened there, and its link back to the
  app, would leave a history in which Back leads out of the app before the first touch. The privacy page is the Play
  listing's privacy URL.
- **No system bars** (`MainActivity.java`): immersive, hidden again whenever the window gets the focus. A swipe from an
  edge shows the bars for a moment, over the scene; that is the carer's way out (then Home). The Home button and the
  recent-apps gesture are Android's and cannot be taken away by an app. For a player who finds them: Android's own
  **app pinning** (Settings › Security › App pinning, then pin Leelight from the recent-apps view) keeps one app in front
  until the carer unpins it.
- **The screen stays on during a session** (`KeepAwakePlugin.java`, `res/raw/keep_awake.js`). The web app asks with
  the Screen Wake Lock API and lets go after the session's gentle end. A WebView may lack that API, so the app puts its
  own `navigator.wakeLock` in the page, which sets and clears the window's keep-screen-on flag. No permission needed.
- **Both orientations**, following the tablet's rotation setting. A turn does not restart the app.
- **Backup off** (`android:allowBackup="false"`). The settings, the pincode among them, stay on the tablet: not in a
  Google account's backup, not in a device transfer. The price: a new tablet or a reinstall starts with the calm
  defaults. Decided for the promise "nothing leaves the tablet"; to change it, see Bazibo's `backup_rules.xml`.
- **Icon and splash** from `web/icon.svg`: the adaptive icon's two vector layers
  (`res/drawable/ic_launcher_background.xml`, `ic_launcher_foreground.xml`), PNG icons for Android 7
  (`node tools/android-icons.mjs`), and a splash of the two arcs on dusk (`#1B262C`).
- **No Google library** of any kind, no analytics, no crash reporting. The WebView's own usage statistics and Safe
  Browsing checks are switched off in the manifest.
- **What else is in the built manifest:** only what the AndroidX libraries add by themselves: a startup provider (not
  exported) and a receiver for installing a start-up profile, which only the system's shell may call. Neither sends or
  receives anything of the user.

## Build

On the agent host (Node 22, JDK 21, the Android SDK with platform 36 and build-tools 36, all under `~/.local/opt`; the
script reads `~/.local/opt/android-env.sh`):

```sh
npm ci
tools/build-apk.sh                           # version name from package.json, code from android/version.properties
tools/build-apk.sh --version-name 0.5.0      # or name them: --version-name, --version-code, --out <dir>
tools/build-apk.sh --with-internet-fallback  # also luwte-<version>-internet.apk (below); a few minutes longer
```

The script runs `npx cap sync android`, then Gradle (`assembleDebug assembleRelease bundleRelease`, no daemon, 1.5 GB
heap), then the checks, and copies the result to `~/luwte-builds/<version>-<code>-<commit>/`:

| File | What |
|---|---|
| `luwte-<version>.apk` | the release APK, signed with the upload key: the one for a tablet |
| `luwte-<version>-internet.apk` | only with `--with-internet-fallback`: the release APK with `android.permission.INTERNET` added, same package, same key, same version code. The second one to try on a tablet |
| `luwte-<version>-debug.apk` | the debug build: own package (`.debug`), the debug key, its WebView open to `chrome://inspect`. For looking into a problem, never for a tester |
| `luwte-<version>.aab` | the bundle Google Play wants, signed with the upload key. Not uploaded anywhere |
| `SHA256SUMS`, `VERIFY.txt` | the checksums; what `apksigner` and `aapt` said |

The checks, all must pass or the script stops: the APK's signature (APK Signature Scheme v2, all that Android 7 and
later need) is the upload certificate's; package,
version name and code; no permission asked for; the release is not debuggable; every file of `web/` is in the APK byte
for byte, without `sw.js` and `_headers`; the AAB carries the same certificate. The fallback APK gets the same checks,
and must ask for exactly `android.permission.INTERNET` and nothing else. `<commit>` ends in `-dirty` when `web/`
or `android/` held uncommitted changes.

`npm test` runs `tests/unit/android.test.mjs`: the manifest (no permission, backup off), the app id in every place, the
strip hook, the store texts' lengths and `keep_awake.js` in a stand-in page.

A new build for a tablet that already has the app (Luwte or Leelight: the same package): raise `versionCode` in
`android/version.properties` by one first. Android installs an APK only over a lower or equal code signed with the same key.

## Signing

Made on 28 Dec 2026, in the same way and the same kind of place as Bazibo's upload key:

- keystore: `~/.config/luwte/upload-keystore.jks` on the agent host (directory mode 700, file mode 600; alias
  `upload`, PKCS12, RSA 4096, SHA384withRSA, `CN=Luwte upload key, O=westerweel.work, C=NL`, valid until 15 May 2054);
- Gradle properties: `~/.config/luwte/keystore.properties` (mode 600: `storeFile`, `storePassword`, `keyAlias`,
  `keyPassword`; the password is 40 random letters and digits, the same for store and key as PKCS12 wants);
  `android/app/build.gradle` reads `$LUWTE_KEYSTORE_PROPERTIES`, else that file. A path that points nowhere, a missing
  field or a missing keystore stops the build; with no file at all Gradle builds unsigned and the script refuses;
- **certificate SHA-256**:
  `72:E6:19:F2:4E:DD:0D:4F:78:0E:A6:0C:35:12:49:6B:87:98:1C:9F:D3:06:98:A2:38:DC:5B:3B:C1:AB:99:AD`
  (SHA-1 `2E:A9:3A:1D:14:95:C5:ED:97:DE:3F:2D:8B:86:2B:C5:7C:ED:E1:84`); also `CERT` in `tools/build-apk.sh`;
- **backup:** OpenBao KV v2 `kv/luwte/play-upload` (fields `keystore_b64`, `store_password`, `key_alias`,
  `key_password`; written 28 Dec 2026, 23:33 UTC). Checked on 30 Dec 2026: the stored keystore's SHA-256 is the
  local file's. To restore: write `keystore_b64` (base64-decoded) to `~/.config/luwte/upload-keystore.jks` and the
  other three into `keystore.properties` (mode 600).

Never print, commit or mail the keystore or its password (`*.jks`, `*.keystore`, `keystore.properties`, `*.apk` and
`*.aab` are in `.gitignore`).

What the key is, in each path:

- **Sideloaded APK** (now): the key *is* the app's signature. Lose it and a tablet that has the app cannot update in
  place: uninstall, install the new one, set the settings again.
- **Google Play** (later, if Mark says so): with Play App Signing Google keeps the app's signing key and this key is
  only the *upload key*. Lose it and Play Console can reset it (Setup › App signing › Request upload key reset). An
  app from Play and a sideloaded APK then carry different signatures: a tablet with the sideloaded APK must uninstall
  it before installing from Play.

## Install on a tablet (internal test, by hand)

1. Get `luwte-<version>.apk` onto the tablet: a USB cable (copy it to `Download`), or a private link that only the
   tester has. Not a public address.
2. Check the file where you can: `sha256sum luwte-<version>.apk` must give the line in `SHA256SUMS`.
3. On the tablet open **Files** (or **Downloads**) and tap the APK.
4. Android asks to allow that app (Files, Chrome) to install unknown apps: **Settings**, switch **Allow from this
   source** on, go back.
5. Tap **Install**. Google Play Protect may say it does not know the developer: **Install anyway** (or **More
   details** › **Install anyway**). If it offers to scan the app, that is fine.
6. Tap **Open**. Within 5 seconds the chooser with four pictures must be there.
   **If the screen stays an empty dusk colour after 5 seconds:** install `luwte-<version>-internet.apk` in the same
   way. It goes over the first one (same key, same app; no need to uninstall) and Android then lists one permission,
   "have full network access". Say which of the two files worked.
7. Afterwards switch **Allow from this source** off again (Settings › Apps › Special app access ›
   Install unknown apps).

Try `luwte-<version>.apk` first: it asks for no permission at all. `luwte-<version>-internet.apk` is the same app with
the internet permission, in case a tablet's WebView shows nothing without it. With it the app still makes no request
to anything: the page's CSP allows only its own origin (`connect-src 'self'`, `web/index.html`), no file of the app
names another origin (`tests/unit/files.test.mjs`), and the pages still come out of the APK.

With a cable and developer options on: `adb install luwte-<version>.apk` (a newer build over an older one:
`adb install -r`).

### What the first tablet test must show

Nothing in this list has been seen on Android yet.

1. It starts with the tablet in aeroplane mode: the chooser with four pictures, no empty screen. Which file did it:
   `luwte-<version>.apk` (no permission) or the `-internet` fallback.
2. Each scene answers a touch, with sound when the carer screen has sound on.
3. No status bar or navigation bar over the scene; after a swipe from the edge they go away again.
4. Back (button or edge swipe) on the play screen does nothing; on the carer screen it closes it.
5. The corner hold (top right, 1 second; and what a palm, a flat thumb and a resting finger do there:
   docs/prototype-v3.md, "The corner hold") opens the carer screen; the settings are still there after closing and
   reopening the app.
6. The screen stays on for a whole session without a touch, and goes dark by the tablet's own timer after the end.
7. Turning the tablet does not restart the scene.
8. A Bluetooth or USB switch or keyboard works for scanning (keys reach the WebView).
9. Which Android version and Android System WebView version the tablet has (Settings › Apps › Android System WebView).
   The oldest WebView the web app runs on has not been measured.

## Rollback

There is no server and no data outside the tablet.

- **Take it away:** uninstall Leelight (hold the icon › Uninstall). Its settings go with it.
- **Back to an earlier build:** every build stays in `~/luwte-builds/`. Android does not install an older version code
  over a newer one: uninstall first, then install the older APK. The settings start again at the defaults.
- **A build that is not right and not yet on a tablet:** do not hand it out; nothing was published.

## Google Play

Mark's OK for **internal testing** came on 30 Dec 2026. Internal testing is not public: only the Google accounts on the
testers list can install, through an opt-in link, and Google does not review the app for it. Closed, open and
production tracks are a new decision (a store release: ask Mark first).

| | |
|---|---|
| Package | `work.westerweel.luwte`: **permanent from the first upload** (Play never lets a package name be reused or changed). No user sees it, so a different app name later is no problem: the name in Play, on the launcher and in the app can change with every update (`node tools/brand.mjs --name …`, docs/how-to/preview.md) |
| App name in Play | `Leelight` (`brand.json`; Mark, 30 Dec 2026) |
| AAB | `luwte-<version>.aab`, signed with the upload key (`tools/build-apk.sh`); for Mark on the GitHub pre-release `v<version>-test1` (now v0.7.0-test1, the first with the name Leelight) |
| Play App Signing | Google keeps the app signing key; ours is the upload key (SHA-256 below, step 12) |
| Privacy policy URL | https://luwte-dwc.pages.dev/privacy |
| Website | https://luwte-dwc.pages.dev/over |
| Contact e-mail | `mark@westerweel.work` (as on the privacy page) |
| Category | `App`, `Entertainment` ([why](#before-anything-wider-than-internal-testing)) |
| Texts | [store/listing-nl.md](../../store/listing-nl.md) (nl-NL, the default) and [store/listing-en.md](../../store/listing-en.md) (en-GB) |
| Pictures | `store/icon-512.png`; `store/feature-graphic-1024x500.jpg` (nl), `store/feature-graphic-en-1024x500.jpg` (en); `store/screenshots/<nl\|en>/phone-1920x1080/`, `tablet-7-1920x1080/`, `tablet-10-2560x1440/` (16:9, JPEG, up to 8 each). All from the real app: `node tools/store-art.mjs <port>` |
| Forms | Data safety, content rating, target audience, ads and the rest: [below](#before-anything-wider-than-internal-testing) |

**What the Play API can and cannot do.** Our service account (Bazibo's, `~/.config/bubbels/play-service-account.json`)
reaches an app only once Play knows its package name, and Play learns that from the first AAB uploaded **in Play
Console**: before, every call answers `404 Package not found: work.westerweel.luwte` (checked 30 Dec 2026). So the
first upload cannot be scripted; Mark's steps below are the minimum. After them:

```sh
uv run --with google-auth --with requests python -I tools/play.py check        # can we reach the app? (changes nothing)
uv run --with google-auth --with requests python -I tools/play.py listing      # dry run: texts nl-NL + en-GB, screenshots, graphic, icon
uv run --with google-auth --with requests python -I tools/play.py listing --commit
uv run --with google-auth --with requests python -I tools/play.py internal ~/luwte-builds/<dir>/luwte-<version>.aab --notes "…" --commit
```

`internal` uploads to Internal testing only. While the app has never been published, Play accepts only a *draft*
release there; the script then makes it a draft and Mark presses **Roll out** once. If `check` answers 403 instead of
404, the service account lacks rights on the new app: Play Console › **Users and permissions** › the service account ›
**Edit** › **App permissions** › **Add app** › Leelight, with *Release apps to testing tracks* and *Manage store
presence* (Bazibo's account has them for Bazibo only if it was given app rights rather than account rights).

### The steps for Mark (internal testing)

Needed: the Play Console account that has Bazibo, and the AAB from the pre-release (step 6).

1. Open https://play.google.com/console › **All apps** › **Create app** (top right).
2. Fill in:
   - App name:
     ```
     Leelight
     ```
   - Default language: `Nederlands – nl-NL`
   - App or game: `App`
   - Free or paid: `Free`
   - Tick both declarations (Developer Programme Policies, US export laws).
3. **Create app**.
4. Left menu: **Test and release** › **Testing** › **Internal testing** › tab **Testers** › **Create email list**.
   List name:
   ```
   Leelight intern
   ```
   Add the testers' Google accounts (your own first), **Save changes**, tick the list, **Save**.
5. Tab **Releases** › **Create new release**. Under *App integrity* keep **Use a Google-generated key** (the default).
6. **Upload** the AAB, downloaded from the pre-release (for 0.7.0, version code 6, the name Leelight:
   https://github.com/MWest2020/luwte/releases/download/v0.7.0-test1/luwte-0.7.0.aab). Play shows package
   `work.westerweel.luwte`; this is the moment the package name becomes permanent.
7. Release notes:
   ```
   <nl-NL>
   Eerste testversie via Google Play.
   </nl-NL>
   ```
8. **Next** › **Save and publish** (or **Start rollout to Internal testing**). Warnings about the store listing or App
   content do not block internal testing.
9. Tab **Testers** › **Copy link** under "How testers join your test". Open it on the tablet with a tester's Google
   account › **Accept invitation** › **Download it on Google Play**.
10. Tell the agent it is done. From then on the agent uploads every next build with `tools/play.py`; the listing
    (texts, screenshots) follows Mark's answer on issue #13 (Geluiden's AI-generated pictures in a store listing).

Optional, for checking: **Test and release** › **Setup** › **App signing**: the *upload key certificate* SHA-256 must be
```
72:E6:19:F2:4E:DD:0D:4F:78:0E:A6:0C:35:12:49:6B:87:98:1C:9F:D3:06:98:A2:38:DC:5B:3B:C1:AB:99:AD
```

Play Console's wording moves now and then; the order (create app, testers list, release, upload, roll out, opt-in
link) does not. Every later build needs a higher version code (`android/version.properties`).

**A tablet that has the sideloaded APK** (a GitHub pre-release) must uninstall it before installing from Play: Play's
copy is signed with Google's app signing key, the APK with the upload key.

### Before anything wider than internal testing

Closed, open or production tracks need the whole **App content** section, a store listing with screenshots, and
Google's review. The answers, so they are ready; none has been entered anywhere.

**Privacy policy.** https://luwte-dwc.pages.dev/privacy (since 30 Dec 2026; `web/privacy.html`, Dutch and English,
for the app and the web version). Play wants it for every app, also one that collects nothing.

**Data safety.**

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | `No` |
| (follows from it) Data collected | none |
| (follows from it) Data shared | none |

With `No`, Play asks nothing about encryption in transit or deletion requests. The listing then shows "No data
collected" and "No data shared with third parties". It is true as long as the app has no permission and no network
(the build's checks); the settings in the app's own storage on the tablet are not "collected" in Play's sense (data
that leaves the device).

**The other App content forms.**

| Form | Answer | Why |
|---|---|---|
| Ads | `No, my app does not contain ads` | none |
| App access | `All functionality is available without special access` | no account; the pincode is off until the carer sets one |
| Advertising ID | `No` | no ads, no analytics; the manifest has no `AD_ID` permission |
| Government apps | `No` | |
| Financial features | `My app doesn't provide any financial features` | |
| Health | `My app does not have any health features` | see below |
| News | `No` | |

*Health.* Leelight is play. It makes no claim about treatment, therapy, diagnosis or wellbeing, and the listing says
"not a treatment and not a medical device". Play's health form lists "stress management, relaxation, mental acuity"
among health features; a calm app for people with a brain injury can be read that way by a reviewer. The proposed
answer is "no health features", with a listing that keeps to play. If Mark or Google sees it differently, tick that
one feature: it brings no extra duty beyond the privacy policy, which Play wants anyway. Never the category
"Medical".

**Category.** `App`, category `Entertainment`. Not "Game" (nothing to win, and game categories pull the listing
towards children), not "Health & Fitness" or "Medical" (no such claim), not "Education".

**Content rating (IARC questionnaire).**

| Question | Answer |
|---|---|
| E-mail address | Mark's |
| Category | `All Other App Types` |
| Violence, blood, frightening content | `No` |
| Sexuality, nudity | `No` |
| Crude language | `No` |
| Controlled substances (drugs, alcohol, tobacco) | `No` |
| Gambling, simulated gambling | `No` |
| Can users interact or exchange content? | `No` |
| Does the app share the user's location? | `No` |
| Can users buy digital goods? | `No` |
| Is the app a web browser or search engine? | `No` |

The outcome will be the lowest rating everywhere (PEGI 3, "Everyone"). That is a statement about the *content* (nothing
unsuitable in it), not about who the app is for.

**Target audience and content.** This form, not the content rating, decides whether Google's Families policy applies.

| Question | Answer |
|---|---|
| Target age groups | `13–15`, `16–17`, `18 and over`. None of `5 and under`, `6–8`, `9–12` |
| Could your store listing unintentionally appeal to children? | `No` |

The reasoning:

- Leelight is made for adults and teens with an acquired brain injury or a disability, and their carers. That is the
  honest answer, and the design says so (docs/plans/design-v0.md: not a children's app; no characters, no rewards, no
  childish look).
- Ticking any group under 13 makes the app a Families app: the Families policy then applies in full (the content
  rules, the Teacher Approved programme's questions, a stricter review of the listing). Leelight would pass its data
  rules, since it collects nothing and shows no ads, but it would be listed and judged as a children's app, which it
  is not, and which adults with a brain injury should not be handed.
- With only 13 and over ticked, the Families policy does not apply. Play then asks whether the listing could appeal
  to children by accident. `No`: the listing names its audience in the first sentence and shows no cartoon figures.
  If a reviewer disagrees (a touch-and-ripples app can look child-friendly), Play gives two ways out: answer `Yes`,
  and the listing gets the label "Not designed for children" (fine, and true), or change the listing. Neither makes
  Leelight a Families app.
- `18 and over` only would be the most distant from the Families policy, but it is not true (teens are in the
  audience) and Play may then hide the app from accounts of minors, also from a 16-year-old's own tablet.
- A low content rating (PEGI 3) next to a 13+ target audience is normal and allowed: many utility apps have it.

**New personal developer accounts.** If the Play account is a personal one made after 13 November 2023, Google wants
a closed test with at least 12 testers for 14 days before production. The account that holds Bazibo already
publishes, so this should not apply; Play Console says so on the dashboard if it does.
