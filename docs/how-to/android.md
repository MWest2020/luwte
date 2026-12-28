# The Android app

**Not in any store. Nothing here has been sent to Google Play.** The app exists as files built on the agent host, for
a test on a tablet by hand. A Play Console app, also one on the internal testing track only, is a new thing outside
this private repository: it needs Mark's explicit OK first ([Google Play](#google-play-not-done-needs-marks-ok), below).

**Not yet run on Android.** The agent host has no Android emulator (no KVM) and no tablet. The APK is built, signed
and checked as a file ([Checks](#build)); that it starts, plays and stays in front on a real tablet is the first thing
the tablet test must show ([What the first tablet test must show](#what-the-first-tablet-test-must-show)).

| | |
|---|---|
| App id (package) | `work.westerweel.luwte` (the debug build: `work.westerweel.luwte.debug`) |
| App name | Luwte (a working name) |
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
- **No system bars** (`MainActivity.java`): immersive, hidden again whenever the window gets the focus. A swipe from an
  edge shows the bars for a moment, over the scene; that is the carer's way out (then Home). The Home button and the
  recent-apps gesture are Android's and cannot be taken away by an app. For a player who finds them: Android's own
  **app pinning** (Settings › Security › App pinning, then pin Luwte from the recent-apps view) keeps one app in front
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

A new build for a tablet that already has Luwte: raise `versionCode` in `android/version.properties` by one first.
Android installs an APK only over a lower or equal code signed with the same key.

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
- **backup: not yet.** Bazibo's key is also in OpenBao (`kv/bubbels/play-upload`: `keystore_b64`, `store_password`,
  `key_alias`, `key_password`). Luwte's should go to `kv/luwte/play-upload` with the same fields. Until then the key
  exists in one place only.

Never print, commit or mail the keystore or its password (`*.jks`, `*.keystore`, `keystore.properties`, `*.apk` and
`*.aab` are in `.gitignore`).

What the key is, in each path:

- **Sideloaded APK** (now): the key *is* the app's signature. Lose it and a tablet that has Luwte cannot update in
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

- **Take it away:** uninstall Luwte (hold the icon › Uninstall). Its settings go with it.
- **Back to an earlier build:** every build stays in `~/luwte-builds/`. Android does not install an older version code
  over a newer one: uninstall first, then install the older APK. The settings start again at the defaults.
- **A build that is not right and not yet on a tablet:** do not hand it out; nothing was published.

## Google Play: NOT DONE, needs Mark's OK

Nothing below has been done. No app exists in Play Console, no API was called, no file was uploaded. The repository
is private; a Play Console app registers the name `work.westerweel.luwte` with Google **for good** (a package name can
never be reused or changed after the first upload), and Luwte is still a working name. So: only after Mark's explicit
OK. The internal testing track itself is not public: only people on the testers list, with the opt-in link, can
install, and Google does not review the app for it.

The texts: [store/listing-nl.md](../../store/listing-nl.md), [store/listing-en.md](../../store/listing-en.md), the
privacy draft [store/privacy.md](../../store/privacy.md), the 512 px icon `store/icon-512.png`. Screenshots and the
feature graphic (1024 x 500) are not made yet; internal testing does not need them.

### The steps for Mark (internal testing only)

Needed: the Play Console account that has Bazibo, and the file
`~/luwte-builds/<version>-<code>-<commit>/luwte-<version>.aab` from the agent host (ask the agent to send it or put it
where you can reach it).

1. Open https://play.google.com/console and choose **Create app** (top right of **All apps**).
2. Fill in:
   - App name:
     ```
     Luwte
     ```
   - Default language: `Dutch (Netherlands) – nl-NL`
   - App or game: `App`
   - Free or paid: `Free`
   - Tick both declarations (Developer Programme Policies, US export laws).
3. Choose **Create app**.
4. In the left menu: **Test and release** › **Testing** › **Internal testing**.
5. Tab **Testers** › **Create email list**. List name:
   ```
   Luwte intern
   ```
   Add the Google accounts of the testers (your own first), one per line, **Save changes**, and tick the list.
   Feedback address: your own e-mail address. **Save**.
6. Tab **Releases** › **Create new release**.
7. Under **App integrity** / Play App Signing choose **Use a Google-generated key** (the default; **Choose signing
   key** only if it is not preselected). Google then keeps the app signing key; the key on the agent host is the
   upload key.
8. **Upload** the file `luwte-<version>.aab`. Play Console must show package `work.westerweel.luwte`, the version
   code and the version name. This is the moment the package name becomes permanent.
9. Release name: leave what Play fills in. Release notes:
   ```
   <nl-NL>
   Eerste testversie: Water, Zand, Licht en Wind.
   </nl-NL>
   ```
10. **Next**, then **Save and publish** (or **Start rollout to Internal testing**). Warnings about a missing store
    listing do not block internal testing.
11. Back on the tab **Testers**: **Copy link** under "How testers join your test". Open that link on the tablet,
    signed in with a tester's Google account, **Accept invitation**, then **Download it on Google Play**.
12. Check in **Test and release** › **Setup** › **App signing** that the *upload key certificate* SHA-256 is:
    ```
    72:E6:19:F2:4E:DD:0D:4F:78:0E:A6:0C:35:12:49:6B:87:98:1C:9F:D3:06:98:A2:38:DC:5B:3B:C1:AB:99:AD
    ```

Play Console's wording moves now and then; the order (create app, testers list, release, upload, roll out, opt-in
link) does not. Every later build needs a higher version code (`android/version.properties`).

### Before anything wider than internal testing

Closed, open or production tracks need the whole **App content** section, a store listing with screenshots, and
Google's review. The answers, so they are ready; none has been entered anywhere.

**Privacy policy.** Play wants a public URL for every app, also one that collects nothing. Luwte has no public page.
The text is drafted in [store/privacy.md](../../store/privacy.md) (nl and en) and published nowhere: where it goes
(a page on westerweel.work, or a site of Luwte's own) is Mark's decision, and a new public page needs his explicit
"mag openbaar". Internal testing can start without it.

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

*Health.* Luwte is play. It makes no claim about treatment, therapy, diagnosis or wellbeing, and the listing says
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

- Luwte is made for adults and teens with an acquired brain injury or a disability, and their carers. That is the
  honest answer, and the design says so (docs/plans/design-v0.md: not a children's app; no characters, no rewards, no
  childish look).
- Ticking any group under 13 makes the app a Families app: the Families policy then applies in full (the content
  rules, the Teacher Approved programme's questions, a stricter review of the listing). Luwte would pass its data
  rules, since it collects nothing and shows no ads, but it would be listed and judged as a children's app, which it
  is not, and which adults with a brain injury should not be handed.
- With only 13 and over ticked, the Families policy does not apply. Play then asks whether the listing could appeal
  to children by accident. `No`: the listing names its audience in the first sentence and shows no cartoon figures.
  If a reviewer disagrees (a touch-and-ripples app can look child-friendly), Play gives two ways out: answer `Yes`,
  and the listing gets the label "Not designed for children" (fine, and true), or change the listing. Neither makes
  Luwte a Families app.
- `18 and over` only would be the most distant from the Families policy, but it is not true (teens are in the
  audience) and Play may then hide the app from accounts of minors, also from a 16-year-old's own tablet.
- A low content rating (PEGI 3) next to a 13+ target audience is normal and allowed: many utility apps have it.

**New personal developer accounts.** If the Play account is a personal one made after 13 November 2023, Google wants
a closed test with at least 12 testers for 14 days before production. The account that holds Bazibo already
publishes, so this should not apply; Play Console says so on the dashboard if it does.
