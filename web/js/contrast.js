// WCAG contrast arithmetic, used to check the scan ring against the scenes (tests/unit/contrast.test.mjs and the
// measured pixels in tests/e2e/scan-contrast.spec.mjs). Pure.

export function rgbOf(hex) {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

const lin = (c) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

/** Relative luminance of [r, g, b] (0-255) or '#rrggbb'. */
export function luminance(c) {
  const [r, g, b] = typeof c === 'string' ? rgbOf(c) : c;
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function ratio(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** `fg` laid over `bg` at `alpha` (0-1), both [r, g, b] or hex; returns [r, g, b]. */
export function over(fg, bg, alpha) {
  const f = typeof fg === 'string' ? rgbOf(fg) : fg;
  const b = typeof bg === 'string' ? rgbOf(bg) : bg;
  return f.map((v, i) => v * alpha + b[i] * (1 - alpha));
}
