// Shared helpers for the e2e tests: open the app with chosen settings, touch through CDP (several points at once).
// The device counts as started (a scene was chosen before), so the app opens on the scene, not on the first-run chooser,
// and has shown its one line on how to come back.
export async function open(page, profile = {}, device = {}) {
  page.on('pageerror', (e) => console.log('pageerror:', String(e)));
  await page.addInitScript(
    ([p, d]) => {
      if (!sessionStorage.getItem('seeded')) {
        localStorage.setItem('luwte.v1', JSON.stringify({ device: { profile: 'maan', started: true, hinted: true, ...d }, profiles: { maan: p } }));
        sessionStorage.setItem('seeded', '1');
      }
    },
    [profile, device],
  );
  await page.goto('index.html?test');
  await page.waitForSelector('html[data-ready="1"]');
}

export const state = (page) => page.evaluate(() => window.__luwte.state());

export async function touch(page, kind, pts) {
  const cdp = page.__cdp || (page.__cdp = await page.context().newCDPSession(page));
  await cdp.send('Input.dispatchTouchEvent', { type: kind, touchPoints: pts.map(([x, y, r], i) => ({ x, y, id: i + 1, radiusX: r || 1, radiusY: r || 1 })) });
}

export async function drag(page, from, to, steps = 20) {
  await touch(page, 'touchStart', [from]);
  for (let i = 1; i <= steps; i++) {
    await touch(page, 'touchMove', [[from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps]]);
    await page.waitForTimeout(16);
  }
  await touch(page, 'touchEnd', []);
}

/** Hold the carer corner for `ms`. */
export async function holdCorner(page, ms) {
  await touch(page, 'touchStart', [[1240, 40]]);
  await page.waitForTimeout(ms);
  await touch(page, 'touchEnd', []);
  // the release's own click near the corner is swallowed for 400 ms (main.js): a carer's next tap comes later
  await page.waitForTimeout(500);
}
