// The mockups' open point: the scan ring on sand. Measured on the rendered pixels, at every zone, both contrasts and
// the lowest and the default brightness: along four rays, the ring's dark inner edge against the scene just inside it,
// or its light band against the scene next to it, whichever stands out more (WCAG 1.4.11 / 2.4.13: at least 3:1).
import { test, expect } from '@playwright/test';
import { PNG } from 'pngjs';
import { open, state } from './helpers.mjs';
import { ratio } from '../../web/js/contrast.js';

const at = (png, x, y) => {
  const cx = Math.max(0, Math.min(png.width - 1, Math.round(x)));
  const cy = Math.max(0, Math.min(png.height - 1, Math.round(y)));
  const i = (cy * png.width + cx) * 4;
  return [png.data[i], png.data[i + 1], png.data[i + 2]];
};
const lum = (c) => ratio(c, [0, 0, 0]);

for (const scene of ['zand', 'water', 'licht', 'wind', 'klank', 'strooien', 'geluiden']) {
  for (const contrast of ['normaal', 'hoog']) {
    for (const brightness of [0.5, 0.85]) {
      test(`scan ring contrast ≥ 3:1 on ${scene}, contrast ${contrast}, brightness ${brightness}`, async ({ page }) => {
        await open(page, { scene, contrast, brightness, access: 'twee' });
        const s = await state(page);
        const results = [];
        for (let k = 0; k < s.scan.n; k++) {
          if (k) await page.keyboard.press('Space');
          await page.waitForTimeout(k ? 1400 : 700);
          const z = (await state(page)).zones[k];
          const png = PNG.sync.read(await page.screenshot());
          // along four rays from the centre outwards: the darkest and the lightest pixel of the ring's width, and the
          // scene just inside and just outside it
          for (const a of [0.3, 1.9, 3.4, 5.0]) {
            const ray = (d) => at(png, z.x + Math.cos(a) * d, z.y + Math.sin(a) * d);
            const ring = [];
            for (let d = z.r - 14; d <= z.r + 2; d += 1) ring.push(ray(d));
            const dark = ring.reduce((m, c) => (lum(c) < lum(m) ? c : m));
            const light = ring.reduce((m, c) => (lum(c) > lum(m) ? c : m));
            const inside = ray(z.r - 22);
            const outside = ray(z.r + 40);
            // the ring is seen when its dark edge or its light band stands out from the scene next to it
            const best = Math.max(ratio(dark, inside), ratio(light, outside), ratio(light, inside));
            results.push(best);
          }
        }
        const min = Math.min(...results);
        test.info().annotations.push({ type: 'min contrast', description: min.toFixed(2) });
        console.log(`${scene} ${contrast} ${brightness}: min ${min.toFixed(2)}`);
        expect(min).toBeGreaterThanOrEqual(3);
      });
    }
  }
}
