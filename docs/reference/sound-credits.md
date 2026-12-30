# Sound credits

Recorded sounds Luwte ships, with where each one comes from. Only CC0 or public-domain recordings are used (never CC
BY, non-commercial or sampling licences, never a file with an unclear licence); `tests/unit/geluiden.test.mjs` fails
when a file under `web/snd/` has no row here, a row has no source page, or a row names another licence.

## Geluiden: the animals' calls

The eight files are **Bazibo's** (MWest2020/bazibo, the same maker; `web/games/geluiden/sounds/` at commit 73d61297,
28 Dec 2026), copied byte for byte (the SHA-256 of each is below and equals Bazibo's). Their provenance was checked
there: every one is a Freesound sound under Creative Commons 0, its source page checked for the licence on 27 and 28
Dec 2026 (Bazibo's `docs/reference/sound-credits.md`, where also the checks by measurement are written down). The
page shows "Creative Commons 0" with the words "You can copy, modify, distribute and perform the sound, even for
commercial purposes, all without the need of asking permission to the author." and links the licence
http://creativecommons.org/publicdomain/zero/1.0/ (CC0 1.0 Universal). CC0 asks for no credit; it is given anyway.

| Animal | File | Source | Author | Licence | Changes (made in Bazibo, `tools/geluiden-sounds.py`) |
|---|---|---|---|---|---|
| koe (cow) | `web/snd/koe.mp3` | "Cow mooing in south of France (Limousin)", https://freesound.org/people/felix.blume/sounds/163727/ | felix.blume (Felix Blume) | CC0 1.0 (Freesound: "Creative Commons 0", http://creativecommons.org/publicdomain/zero/1.0/) | the first moo, 0.12-2.36 s (2.24 s); high-pass 70 Hz, low-pass 3.8 kHz (insects above it), denoise 10 dB, fade in 40 ms, out 300 ms; -16.0 LUFS |
| schaap (sheep) | `web/snd/schaap.mp3` | "sheep bleat outdoors", https://freesound.org/people/Yuval/sounds/210511/ | Yuval | CC0 1.0 (Freesound: "Creative Commons 0", http://creativecommons.org/publicdomain/zero/1.0/) | the bleat at 26.92-28.06 s (1.14 s); high-pass 150 Hz, low-pass 7 kHz, denoise 10 dB, fade in 40 ms, out 150 ms; -16.1 LUFS |
| varken (pig) | `web/snd/varken.mp3` | "A pig grunting, grumbling and falling asleep (France, Limousin)", https://freesound.org/people/felix.blume/sounds/158746/ | felix.blume (Felix Blume) | CC0 1.0 (Freesound: "Creative Commons 0", http://creativecommons.org/publicdomain/zero/1.0/) | two grunts at 8.10-9.90 s (1.80 s); high-pass 70 Hz, low-pass 6 kHz, denoise 10 dB, fade in 30 ms, out 200 ms, a soft limiter on the peaks; -16.2 LUFS |
| kip (hen) | `web/snd/kip.mp3` | "Chicken", https://freesound.org/people/D4XX/sounds/607245/ ("Recording of a hen", 6 Nov 2021; its comments only thank; its cut correlates at most 0.19 with the other hen recordings Freesound lists as similar, so not a copy of one) | D4XX | CC0 1.0 (Freesound: "Creative Commons 0", http://creativecommons.org/publicdomain/zero/1.0/) | five clucks ("tok tok"), 0.00-0.99 s, stopping before the drawn-out cackle that follows (0.99 s); high-pass 250 Hz, low-pass 7.5 kHz, denoise 10 dB, fade in 10 ms, out 35 ms; -16.2 LUFS. Since 28 Dec 2026; Mark the same day about the first hen ("Chicken clucking" by Breviceps, https://freesound.org/people/Breviceps/sounds/456803/, CC0, four clucks and a cackle): "the hen is off – sounds weird" |
| eend (duck) | `web/snd/eend.mp3` | "Duck - Chatter 1 - 96kHz.wav", https://freesound.org/people/JarredGibb/sounds/233103/ | JarredGibb (Jarred Gibb) | CC0 1.0 (Freesound: "Creative Commons 0", http://creativecommons.org/publicdomain/zero/1.0/) | five quacks at 1.45-2.74 s (1.29 s); high-pass 250 Hz, low-pass 7 kHz, denoise 20 dB, fade in 20 ms, out 150 ms, a soft limiter on the peaks; -16.1 LUFS |
| paard (horse) | `web/snd/paard.mp3` | "horse.mp3", https://freesound.org/people/3bagbrew/sounds/59569/ (recorded near Auchtermuchty, Fife, Scotland; "Horse_Whinny.wav" by foxen10, https://freesound.org/people/foxen10/sounds/149024/, is a re-upload of it, which a comment on that page says and a cross-correlation of 0.98 on this cut confirms) | 3bagbrew | CC0 1.0 (Freesound: "Creative Commons 0", http://creativecommons.org/publicdomain/zero/1.0/) | the whinny at 0.015-1.805 s (1.79 s); high-pass 150 Hz, low-pass 7.5 kHz, denoise 12 dB, fade in 40 ms, out 250 ms; -16.1 LUFS |
| hond (dog) | `web/snd/hond.mp3` | "Dog bark", https://freesound.org/people/rodrigocswm/sounds/449490/ ("My midsize dog barking. Recorded with Zoom H1.", 27 Nov 2018; its comments only thank) | rodrigocswm | CC0 1.0 (Freesound: "Creative Commons 0", http://creativecommons.org/publicdomain/zero/1.0/) | two barks ("waf waf") at 7.04-8.02 s (0.98 s); high-pass 120 Hz, low-pass 7 kHz, denoise 12 dB, fade in 10 ms, out 120 ms; -16.2 LUFS |
| kat (cat) | `web/snd/kat.mp3` | "cat meow short", https://freesound.org/people/skymary/sounds/412017/ ("a cat meowing (short)", 28 Nov 2017; its 25 comments only thank or say where it was used) | skymary | CC0 1.0 (Freesound: "Creative Commons 0", http://creativecommons.org/publicdomain/zero/1.0/) | the meow at 0.22-1.12 s (0.90 s); high-pass 200 Hz, low-pass 7.5 kHz, denoise 10 dB, fade in 30 ms, out 120 ms; -16.0 LUFS |

Every file: mono, two 2-pole high-passes at the frequency named, a 2-pole low-pass, FFmpeg's `afftdn` denoise, fades
with a quarter-sine curve, the gain to -16 LUFS integrated (EBU R128) with the true peak at most -1.5 dBTP, MP3 at
64 kbps CBR and 44.1 kHz without tags.

**In Luwte** nothing in the files is changed. At play (`web/js/audio.js` `call`) each call gets: a gain measured
offline so that its loudest 400 ms is no louder than a Water note's (`trim` in `web/js/core/geluiden.js`, checked in
`tests/e2e/geluiden.spec.mjs`), an even rise of 30 ms (90 ms at Prikkelarm, which also rounds it with a low-pass at
2.6 kHz), and the carer's volume over it. One voice per animal, at most three at once.

SHA-256 of the files as shipped:

- `eend.mp3`: `6b2b276dadba69487749a0dee7789f4bdee7ed54cc2f1b599da1aeb0ea67300d`
- `hond.mp3`: `b67615deff11be62231661bef9a2889ef2d7af5f2fa84d61449d86d7129e1e1a`
- `kat.mp3`: `a9ff04216e6f2a6174f0beba5c84d21acccadc7d24ebc3277e9d58d44f43f8ad`
- `kip.mp3`: `ef9fea9150da1a9ff79dbc0d3de052520016a9fccdec0bf5ba867bf81dca8c12`
- `koe.mp3`: `a2abd2b730d3abc57392b9eaedcb068bbd1cf7eca2e22d0f0a95b4f2f6b1f926`
- `paard.mp3`: `89d00ef7ff40f4b11070cb38a2ef9888ba6e7d8b681f3918a7ae403eaaaaf93d`
- `schaap.mp3`: `a779b37431947d76107e17ae0c445d025d2963161f481d7a68a91ecc58b14c1a`
- `varken.mp3`: `baf12cc52f71f15735e410947c264d62d75fef5e350ca72503369296c5406feb`
