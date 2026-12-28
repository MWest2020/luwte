#!/usr/bin/env bash
# The films of tools/shoot-v3.mjs as GIFs: tools/gifs-v3.sh <dir> [width] [fps]. Needs python3 and ffmpeg ($FFMPEG, or
# the one on the PATH, or else the one the Python package imageio-ffmpeg brings, through uv).
# <name>.webm (+ <name>.json: the seconds of page loading before the film) -> <name>.gif, 640 px wide, 8 frames a second
# (after a light denoise: the film's own compression noise in sand and grass would make every frame differ).
set -euo pipefail
DIR=${1:?the directory of the films}
WIDTH=${2:-640}
FPS=${3:-8}
FF=${FFMPEG:-$(command -v ffmpeg || uv run --quiet --with imageio-ffmpeg python -c 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())')}
for f in "$DIR"/*.webm; do
  n=${f%.webm}
  lead=$(python3 -I -c 'import json,sys; print(json.load(open(sys.argv[1]))["lead"])' "$n.json")
  secs=$(python3 -I -c 'import json,sys; print(json.load(open(sys.argv[1]))["seconds"])' "$n.json")
  "$FF" -loglevel error -y -ss "$lead" -t "$secs" -i "$f" \
    -vf "hqdn3d=3:2:8:6,fps=$FPS,scale=$WIDTH:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" "$n.gif"
  echo "$n.gif $(du -h "$n.gif" | cut -f1)"
done
