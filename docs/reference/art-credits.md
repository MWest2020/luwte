# Art credits

Pictures Luwte ships that were not drawn by its own code, with where each one comes from. The scenes and Klank's and
Strooien's looks are drawn by the app itself (canvas code, `web/js/scenes/`); the chooser's tiles (`web/img/*.jpg`)
are screenshots of the app (`tools/tiles.mjs`).

## Geluiden: the animals (`web/img/dieren/`)

Made for Luwte on 30 Dec 2026 with Google's image model through the Antigravity CLI (`agy`, its built-in
`generate_image` tool, Imagen), on Mark's own Google subscription; one picture per animal, one prompt each, no
reference picture, no named artist or style of a living person. Google's terms for its generative AI services say
Google does not claim ownership of what is generated; nothing else was put in. Whether they may go into a store release is open with Mark (issue #13; default: preview and internal test builds only, asked again before any store submission). Each original (1024 x 1024, one animal
on flat blue) was then made into the app's picture by `tools/animal-art.py`: the blue keyed out (an anti-aliased edge,
the blue taken out of the edge pixels), cut to the animal, mirrored where it faced left (so all face right; the app
turns half of them round), scaled to 420 px high, stored as an 8-bit PNG with alpha. The originals are kept on the
agent host (`~/.local/state/experiments/luwte-strooien-geluiden/art/`), not in the repository.

The prompt, the same for every animal, followed by the animal:

> Flat vector illustration in a calm, adult, Scandinavian nature-print style: simple flat shapes, two or three muted natural tones per animal with soft flat shading, no outlines, no gradients, no text. The animal stands in full side view (profile), whole body visible including legs, nothing cut off, centered, filling about 80 percent of the frame. Realistic proportions, NOT a cartoon, no big eyes, no smile, no expression, a small simple dark eye only. Background: one plain flat solid pure blue colour (#0000FF) everywhere, no ground, no shadow, no grass, no other objects. Square image.

| Animal | File | Made | Subject (end of the prompt) | Changed | SHA-256 (first 16) |
|---|---|---|---|---|---|
| koe | `web/img/dieren/koe.png` | 2026-12-30 00:51 | a dairy cow, warm reddish-brown and cream patches (not black and white) | - | `228dfee2a1737721` |
| schaap | `web/img/dieren/schaap.png` | 2026-12-30 00:51 | a woolly sheep, off-white warm wool, dark grey-brown face and legs | - | `6ad2242daaff96bc` |
| paard | `web/img/dieren/paard.png` | 2026-12-30 00:54 | a horse, warm bay brown with a dark mane and tail | mirrored (it faced left) | `1ddc18504f409129` |
| eend | `web/img/dieren/eend.png` | 2026-12-30 00:53 | a mallard duck standing, muted green head, warm grey-brown body | mirrored (it faced left) | `8477253e0bb8c546` |
| kip | `web/img/dieren/kip.png` | 2026-12-30 00:53 | a hen, warm chestnut-brown feathers, small muted red comb | - | `c0ae1d4a13eb712d` |
| kat | `web/img/dieren/kat.png` | 2026-12-30 00:56 | a cat sitting upright in side view, grey tabby with soft muted stripes, tail curled round its feet | mirrored (it faced left) | `12b92fd14f061ada` |
| varken | `web/img/dieren/varken.png` | 2026-12-30 02:56 | a pig, muted dusty pink with a soft warm grey tone, its mouth closed and straight, neutral, absolutely no smile or upturned mouth corners, the snout seen from the side | mirrored (it faced left); made again on 30 Dec (the first pig smiled: Opus player review, round 4) | `6f18d27a9db31e22` |
| hond | `web/img/dieren/hond.png` | 2026-12-30 00:55 | a medium-sized farm dog, sitting upright in side view, warm tan and cream coat | mirrored (it faced left) | `f585c884443a3bcf` |
