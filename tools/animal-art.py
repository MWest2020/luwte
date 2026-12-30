#!/usr/bin/env python3
"""Geluiden's pictures (web/img/dieren/<animal>.png) from the generated originals: each original is one animal on a flat
key colour (asked for as pure blue). The key is read from the picture's corners; every pixel's alpha follows its
distance to the key (an anti-aliased edge), the key's colour is taken out of the edge pixels (no blue fringe), the
picture is cut to the animal, scaled to HEIGHT px high (the app draws it at most about 260 CSS px high, at 2x at most:
sharp on a tablet) and its edge pixels coloured from the animal (no blue fringe), stored as an 8-bit palette PNG with alpha (small; the art is flat). Same input, same output.

    uv run --with pillow --with numpy python tools/animal-art.py <folder with <animal>-raw.png> [animal ...]

Provenance (the prompts, the model, the date) in docs/reference/art-credits.md.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "web" / "img" / "dieren"
HEIGHT = 420
ANIMALS = ["koe", "schaap", "paard", "eend", "kip", "kat", "varken", "hond"]
# originals that came facing left: mirrored, so every picture faces right (the app turns half of them round itself)
LEFT = {"varken", "paard", "eend", "hond", "kat"}


def key_out(im):
    a = np.asarray(im.convert("RGB")).astype(np.float32)
    h, w, _ = a.shape
    c = max(4, min(h, w) // 40)
    corners = np.concatenate([a[:c, :c].reshape(-1, 3), a[:c, -c:].reshape(-1, 3), a[-c:, :c].reshape(-1, 3), a[-c:, -c:].reshape(-1, 3)])
    key = np.median(corners, axis=0)
    d = np.sqrt(((a - key) ** 2).sum(axis=2))
    # alpha: 0 near the key, 1 well away from it, a soft step between (about two pixels of edge at this size)
    lo, hi = 60.0, 150.0
    alpha = np.clip((d - lo) / (hi - lo), 0, 1)
    # take the key's colour out of the edge pixels: un-mix the key from the observed colour by the alpha
    k = key[None, None, :]
    al = np.maximum(alpha[..., None], 1e-3)
    rgb = np.clip((a - (1 - al) * k) / al, 0, 255)
    rgb = np.where(alpha[..., None] > 0.999, a, rgb)
    rgb = decontaminate(rgb, alpha)
    out = np.dstack([rgb, alpha * 255]).astype(np.uint8)
    return Image.fromarray(out, "RGBA"), key


def decontaminate(rgb, alpha, steps=16):
    """The edge pixels (not quite opaque) take the colour of the opaque pixels next to them, spread outwards a few
    pixels, also into the clear pixels round it (scaling blends them in): no blue left in a soft edge."""
    # (from 4 px inside the animal: the JPEG original bleeds the blue a few pixels into the animal's own edge)
    inner = alpha > 0.97
    for _ in range(4):
        inner = inner & np.roll(inner, 1, 0) & np.roll(inner, -1, 0) & np.roll(inner, 1, 1) & np.roll(inner, -1, 1)
    core = inner.astype(np.float32)
    col = rgb * core[..., None]
    w = core.copy()
    have = core > 0
    out = rgb.copy()
    for _ in range(steps):
        # a 3 x 3 sum of the known colours and of how many are known
        cs = sum(np.roll(np.roll(col, dy, 0), dx, 1) for dy in (-1, 0, 1) for dx in (-1, 0, 1))
        ws = sum(np.roll(np.roll(w, dy, 0), dx, 1) for dy in (-1, 0, 1) for dx in (-1, 0, 1))
        new = (~have) & (ws > 0)
        col = np.where(new[..., None], cs / np.maximum(ws, 1e-6)[..., None], col)
        w = np.where(new, 1.0, w)
        have = have | new
    edge = (~inner) & have  # (the band inside the edge, the edge, and the clear pixels: a resize blends them in)
    out[edge] = col[edge]
    return out


def main():
    src = Path(sys.argv[1])
    names = sys.argv[2:] or ANIMALS
    OUT.mkdir(parents=True, exist_ok=True)
    for n in names:
        im = Image.open(src / f"{n}-raw.png")
        rgba, key = key_out(im)
        bbox = rgba.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox()
        rgba = rgba.crop(bbox)
        if n in LEFT:
            rgba = rgba.transpose(Image.FLIP_LEFT_RIGHT)
        w = round(rgba.width * HEIGHT / rgba.height)
        rgba = rgba.resize((w, HEIGHT), Image.LANCZOS)
        q = rgba.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
        p = OUT / f"{n}.png"
        q.save(p, optimize=True)
        print(f"{n}: key {key.round().astype(int).tolist()}, {rgba.width}x{rgba.height}, {p.stat().st_size} bytes")


if __name__ == "__main__":
    main()
