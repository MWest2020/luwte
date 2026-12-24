#!/usr/bin/env python3
"""Turn a folder of PNG frames (tools/capture.mjs) into a small looping GIF.

    uv run --with pillow python tools/gif.py <frames-dir> <out.gif> [fps] [width]
"""
import sys
from pathlib import Path
from PIL import Image

src, dst = Path(sys.argv[1]), sys.argv[2]
fps = float(sys.argv[3]) if len(sys.argv) > 3 else 8
width = int(sys.argv[4]) if len(sys.argv) > 4 else 640
frames = []
for p in sorted(src.glob("*.png")):
    im = Image.open(p).convert("RGB")
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    frames.append(im.quantize(colors=128, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE))
frames[0].save(dst, save_all=True, append_images=frames[1:], duration=round(1000 / fps), loop=0, optimize=True)
print(dst, len(frames), "frames")
