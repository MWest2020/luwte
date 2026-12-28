#!/usr/bin/env bash
# Build Luwte's Android app (docs/how-to/android.md): sync, build, verify, copy. For internal testing only;
# nothing here talks to Google Play.
#
#   tools/build-apk.sh [--out <dir>] [--version-name <x.y.z>] [--version-code <n>] [--expect-cert <sha256>] [--no-aab]
#                      [--with-internet-fallback]
#
# What it does:
#   1. `npx cap sync android`: web/ as it is goes into the Android project; the hook tools/cap-strip.mjs takes
#      sw.js and _headers out of that copy;
#   2. Gradle (no daemon, a small heap): assembleDebug, assembleRelease and bundleRelease. The release APK and the
#      AAB are signed with the upload key named in $LUWTE_KEYSTORE_PROPERTIES, else
#      ~/.config/luwte/keystore.properties; without it the script stops (it never hands out an unsigned build);
#   3. checks, all must pass: the signature is the upload certificate's; package, version, SDK levels; no permission
#      asked for; the release is not debuggable; the web files in the APK are web/'s, byte for byte, without sw.js;
#   4. copies luwte-<version>.apk, luwte-<version>-debug.apk, luwte-<version>.aab, SHA256SUMS and VERIFY.txt (what
#      apksigner and aapt said) to <out>/<version>-<code>-<commit>/ (default <out>: ~/luwte-builds).
# --with-internet-fallback also builds luwte-<version>-internet.apk (Gradle build type releaseInternet): the same
# release build, same package, same key, with android.permission.INTERNET added and nothing else. For a tablet on
# which the build without any permission shows an empty screen; it installs over the other one. Same checks, except
# that exactly that one permission must be there.
# The version name is "version" in package.json and the code is in android/version.properties, unless given here.
# Never prints a password. Needs Node 22, JDK 21 and the Android SDK (platform 36, build-tools 36).
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
# the upload certificate (docs/how-to/android.md); a build signed by anything else is refused
CERT=72:E6:19:F2:4E:DD:0D:4F:78:0E:A6:0C:35:12:49:6B:87:98:1C:9F:D3:06:98:A2:38:DC:5B:3B:C1:AB:99:AD
PACKAGE=work.westerweel.luwte
OUT="$HOME/luwte-builds" NAME="" CODE="" AAB=true NET=false
while [ $# -gt 0 ]; do
  case "$1" in
    --out) OUT=$2; shift 2;;
    --version-name) NAME=$2; shift 2;;
    --version-code) CODE=$2; shift 2;;
    --expect-cert) CERT=$2; shift 2;;
    --no-aab) AAB=false; shift;;
    --with-internet-fallback) NET=true; shift;;
    *) echo "unknown argument: $1" >&2; exit 2;;
  esac
done
[ -n "$NAME" ] || NAME=$(node -p 'require(process.argv[1]).version' "$ROOT/package.json")
[ -n "$CODE" ] || CODE=$(sed -n 's/^versionCode=//p' "$ROOT/android/version.properties")
[[ "$CODE" =~ ^[1-9][0-9]{0,9}$ ]] && [ "$CODE" -le 2100000000 ] || { echo "version code must be 1..2100000000: $CODE" >&2; exit 2; }
[[ "$NAME" =~ ^[0-9A-Za-z.+-]{1,40}$ ]] || { echo "version name: letters, digits, . + - only: $NAME" >&2; exit 2; }

# the agent host keeps Node, the JDK and the SDK under ~/.local/opt (as Bazibo's builds do)
if [ -z "${ANDROID_HOME:-}" ] && [ -f "$HOME/.local/opt/android-env.sh" ]; then . "$HOME/.local/opt/android-env.sh"; fi
[ -n "${ANDROID_HOME:-}" ] && [ -d "$ANDROID_HOME" ] || { echo "no Android SDK: set ANDROID_HOME" >&2; exit 1; }
BT=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
[ -x "$BT/apksigner" ] && [ -x "$BT/aapt" ] || { echo "no apksigner or aapt in $BT" >&2; exit 1; }
[ -d "$ROOT/node_modules/@capacitor/cli" ] || { echo "no Capacitor in node_modules: run npm ci first" >&2; exit 1; }
KEY="${LUWTE_KEYSTORE_PROPERTIES:-$HOME/.config/luwte/keystore.properties}"
[ -f "$KEY" ] || { echo "no upload key: $KEY does not exist (docs/how-to/android.md, Signing)" >&2; exit 1; }

cd "$ROOT"
SHA=$(git rev-parse --short HEAD)
# what goes into the app is web/ (and the wrapper): say so when it is not what the commit holds
[ -z "$(git status --porcelain -- web android capacitor.config.json package.json)" ] || SHA="$SHA-dirty"

# 1. web/ into the Android project
npx cap sync android
PUBLIC="$ROOT/android/app/src/main/assets/public"
[ -f "$PUBLIC/index.html" ] && [ ! -e "$PUBLIC/sw.js" ] && [ ! -e "$PUBLIC/_headers" ] || { echo "the app's copy of web/ is not right (index.html there, sw.js and _headers gone?)" >&2; exit 1; }

# 2. Gradle. The outputs of an earlier run go first: Gradle does not notice when only the key changed.
rm -rf "$ROOT/android/app/build/outputs"
tasks=(assembleDebug assembleRelease)
[ "$AAB" = true ] && tasks+=(bundleRelease)
[ "$NET" = true ] && tasks+=(assembleReleaseInternet)
(cd "$ROOT/android" && ./gradlew --no-daemon -q "${tasks[@]}" -PluwteVersionCode="$CODE" -PluwteVersionName="$NAME")
apk="$ROOT/android/app/build/outputs/apk/release/app-release.apk"
dbg="$ROOT/android/app/build/outputs/apk/debug/app-debug.apk"
aab="$ROOT/android/app/build/outputs/bundle/release/app-release.aab"
net="$ROOT/android/app/build/outputs/apk/releaseInternet/app-releaseInternet.apk"
[ "$NET" = false ] || [ -f "$net" ] || { echo "no signed fallback APK (unsigned? $(ls "$(dirname "$net")"))" >&2; exit 1; }
[ -f "$apk" ] || { echo "no signed release APK (unsigned? $(ls "$(dirname "$apk")"))" >&2; exit 1; }
[ -f "$dbg" ] || { echo "no debug APK" >&2; exit 1; }

# 3. the checks
DEST="$OUT/$NAME-$CODE-$SHA"
mkdir -p "$DEST"
DEST=$(cd "$DEST" && pwd)
V="$DEST/VERIFY.txt"
fail() { echo "FAILED: $*" | tee -a "$V" >&2; exit 1; }
{
  echo "Luwte $NAME (version code $CODE), commit $SHA, built $(date -u +%Y-%m-%dT%H:%MZ) by tools/build-apk.sh"
  echo
  echo "== apksigner verify --print-certs (release APK) =="
  "$BT/apksigner" verify --verbose --print-certs "$apk"
  echo
  echo "== aapt dump badging (release APK) =="
  "$BT/aapt" dump badging "$apk" | grep -Ev "^(application-label-|locales:|densities:|application-icon-)"
  echo
  if [ "$NET" = true ]; then
    echo "== the fallback APK with INTERNET: apksigner verify --print-certs, aapt dump badging, first lines =="
    "$BT/apksigner" verify --print-certs "$net" | grep -E "^Signer #1 certificate (DN|SHA-256)"
    "$BT/aapt" dump badging "$net" | grep -E "^(package:|sdkVersion|targetSdkVersion|uses-permission|application-debuggable)"
    echo
  fi
  echo "== aapt dump badging (debug APK), first lines =="
  "$BT/aapt" dump badging "$dbg" | grep -E "^(package:|sdkVersion|targetSdkVersion|uses-permission|application-debuggable)"
} > "$V" 2>&1 || { cat "$V" >&2; fail "apksigner or aapt"; }
cat "$V"

# One release APK: the upload certificate, package and version, not debuggable, the web bundle, and its permissions:
# none of Android's, of Google's or of anyone else's, except the ones named ($2, for the fallback: INTERNET). The one
# line always allowed is AndroidX's own marker (<package>.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION, declared by the
# app for itself, signature level): it grants nothing and no store or settings screen shows it.
check_release() {
  local file=$1 allowed=$2 what=$3 got badging perms
  got=$("$BT/apksigner" verify --print-certs "$file" | sed -n 's/^Signer #1 certificate SHA-256 digest: //p' | tr 'a-f' 'A-F' | sed 's/../&:/g; s/:$//')
  [ "$got" = "$CERT" ] || fail "$what is signed by $got, not by the upload certificate $CERT"
  badging=$("$BT/aapt" dump badging "$file")
  grep -q "^package: name='$PACKAGE' versionCode='$CODE' versionName='$NAME' " <<< "$badging" || fail "$what: package or version is not $PACKAGE $NAME ($CODE)"
  ! grep -q "^application-debuggable" <<< "$badging" || fail "$what is debuggable"
  # (an app without any permission gives no line at all: grep then says 1, which must not stop the script)
  perms=$({ grep "^uses-permission" <<< "$badging" || true; } | { grep -v "name='$PACKAGE.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION'" || true; } | sed "s/^uses-permission: name='\([^']*\)'.*/\1/" | sort | tr '\n' ' ' | sed 's/ $//')
  [ "$perms" = "$allowed" ] || fail "$what asks for the permissions [$perms], expected [$allowed]"
  python3 -I - "$file" "$ROOT/web" <<'PY' || fail "$what: the web files in the APK are not web/'s"
import hashlib, pathlib, sys, zipfile
apk, web = zipfile.ZipFile(sys.argv[1]), pathlib.Path(sys.argv[2])
gone = {"sw.js", "_headers"}                                  # tools/cap-strip.mjs
added = {"cordova.js", "cordova_plugins.js"}                  # Capacitor's own, empty of plugins
inside = {n[len("assets/public/"):]: n for n in apk.namelist() if n.startswith("assets/public/")}
want = {str(p.relative_to(web)) for p in web.rglob("*") if p.is_file()} - gone
bad = sorted(want - inside.keys()) + sorted(f"+{n}" for n in inside.keys() - want - added)
bad += [n for n in sorted(want & inside.keys()) if hashlib.sha256(apk.read(inside[n])).digest() != hashlib.sha256((web / n).read_bytes()).digest()]
if bad:
    sys.exit("missing, extra (+) or different: " + ", ".join(bad))
print(f"web bundle: {len(want)} files, the same as web/ byte for byte (without {', '.join(sorted(gone))})")
PY
}
check_release "$apk" "" "the release APK"
if [ "$NET" = true ]; then
  check_release "$net" "android.permission.INTERNET" "the fallback APK"
  echo "fallback APK: the same checks, with android.permission.INTERNET and no other permission" | tee -a "$V"
fi
if [ "$AAB" = true ]; then
  [ -f "$aab" ] || fail "no AAB"
  # an AAB carries a JAR signature (Play checks it at upload); its certificate must be the same one
  gotaab=$(keytool -printcert -jarfile "$aab" | sed -n 's/^[[:space:]]*SHA256: //p' | head -1)
  [ "$gotaab" = "$CERT" ] || fail "the AAB is signed by ${gotaab:-nothing}, not by the upload certificate"
  echo "AAB: signed by the upload certificate" | tee -a "$V"
fi
echo "checks: signature, package, version, no permissions, not debuggable, web bundle: all passed" | tee -a "$V"

# 4. the files
cp "$apk" "$DEST/luwte-$NAME.apk"
cp "$dbg" "$DEST/luwte-$NAME-debug.apk"
[ "$AAB" = true ] && cp "$aab" "$DEST/luwte-$NAME.aab"
[ "$NET" = true ] && cp "$net" "$DEST/luwte-$NAME-internet.apk"
(cd "$DEST" && sha256sum luwte-* > SHA256SUMS && cat SHA256SUMS)
echo "in $DEST"
