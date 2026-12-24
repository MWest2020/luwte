#!/usr/bin/env bash
# Render the static mockups in docs/design/mockups-v0/*.html to PNG at tablet 1280x800 and phone 390x844.
# Runs headless Chromium inside a memory-capped scope (agent-lxc rule). Usage: tools/render-mockups.sh [out-dir] [name ...]
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
src="$here/docs/design/mockups-v0"
out="${1:-$src/png}"; shift || true
mkdir -p "$out"
chrome="${CHROME:-$(ls -d "$HOME"/.cache/ms-playwright/chromium_headless_shell-*/chrome-*/chrome-headless-shell | sort -V | tail -1)}"
names=("$@"); [ ${#names[@]} -eq 0 ] && names=($(cd "$src" && ls *.html | sed 's/\.html$//'))
for n in "${names[@]}"; do
  for size in "1280,800,tablet" "390,844,phone"; do
    IFS=, read -r w h tag <<<"$size"
    systemd-run --user --scope -q -p MemoryMax=1500M -p MemorySwapMax=0 \
      "$chrome" --no-sandbox --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
      --window-size="$w,$h" --virtual-time-budget=1500 \
      --screenshot="$out/$n-$tag.png" "file://$src/$n.html" >/dev/null 2>&1
    echo "$out/$n-$tag.png"
  done
done
