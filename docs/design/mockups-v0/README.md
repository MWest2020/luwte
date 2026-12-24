# Mockups v0 (24 Dec 2026)

Five static screens, each one self-contained HTML file (inline CSS and SVG, no JavaScript, no network, system fonts),
rendered at tablet 1280x800 and phone 390x844 by `tools/render-mockups.sh` into `png/`.

| Screen | What it shows |
|---|---|
| `01-water` | The Water scene in play: a dusk pond from above, two touches answering with ripples. Nothing to read or press; the carer corner is a faint bracket top right. |
| `02-zand-scan` | The Zand scene in single-switch scanning: raked sand round stones, each stone's raked circle is a zone; the scanned zone has a soft ring of light, the rest is dimmed slightly. |
| `03-kiezen` | The optional picture-only chooser (Water, Zand, Licht), no words, the same focus ring as the scan. |
| `04-begeleider` | The carer screen behind the corner: Prikkels (sound, screen, contrast, motion, busyness), Bediening (touch always on plus one extra access mode), Profiel (anonymous symbols), Scènes, Sessie (length and fade). |
| `05-einde` | The gentle end: the pond at rest in a deeper dusk; the carer corner shown in its held state (two of three steps). |

Drawn by the Fable model; reviewed in four rounds by agy (Gemini, read-only) and a Claude reviewer (Opus), each
scoring the visual direction out of 10:

| Round | agy | Claude (Opus) | Main changes after it |
|---|---|---|---|
| 1 | 7 | 7 | Words and buttons out of the play area; scan ring contrast; rake lines less dense; chooser picture-only; contrast default "normaal"; touch always on. |
| 2 | 8 | 7 | Ripples less like a target; softer Licht; scan ring part of the sand; end screen dusk instead of murk; carer-screen polish. |
| 3 | 8 | 7 | Carer corner as a bracket, not a spinner; no resting rings; matte stones; "Zacht afronden" no longer off-able; "Scherm" instead of "Licht". |
| 4 | **8** | **8** | Final for v0. |

## Open for the prototype (from round 4)

- **Scan ring on sand** is the weakest accessibility point: the light ring on light sand relies on a hairline edge.
  In the prototype give it a darker inner edge and measure it (at least 3:1) at every contrast setting.
- **Ripples** still read a little as a drawn "C": thinner crests that taper to nothing at both ends, the bright side
  towards the light, lily pads drawn above them.
- **Stones:** drop the speckles and soften the drop shadows so they sit in the sand and water.
- **Carer screen:** the pincode is a device setting, not a profile one; one profile switcher, not two; a dwell-time
  control for "Kijken"; the switch key as a real control; a profile symbol for the reed that cannot read as a glyph;
  the wordmark's arc looks like a spinner (use the plain wordmark).
- **05:** show the held carer corner as its own state, not on the rest picture.
- Contrast figures are by colour choice, not measured; the carer screen's lower cards were not checked at phone
  size; type was rendered with the Linux fallback font, not Roboto.
