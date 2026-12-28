// The npm hook `capacitor:copy:after` (package.json): Capacitor has just copied web/ into the Android app
// (android/app/src/main/assets/public). Two files of the website have no place in the app and leave that copy:
//   sw.js     the service worker. In the app every file comes out of the APK at every start, online or not, so there
//             is nothing to cache; a worker would only keep an older copy of a file after an app update. Without the
//             file, the page's `navigator.serviceWorker.register('sw.js')` fails quietly (web/js/main.js catches it).
//   _headers  Cloudflare Pages' response headers for the preview site.
// web/ itself is never touched.   node tools/cap-strip.mjs [dir]   strips `dir` (a copy of web/) by hand.
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SITE_ONLY = ['sw.js', '_headers'];

export function strip(dir) {
  const gone = [];
  for (const p of SITE_ONLY) {
    const f = join(dir, p);
    if (!existsSync(f)) continue;
    rmSync(f, { force: true });
    gone.push(p);
  }
  return gone;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = process.env.CAPACITOR_ROOT_DIR || fileURLToPath(new URL('..', import.meta.url));
  const platform = process.env.CAPACITOR_PLATFORM_NAME;
  const dir = process.argv[2] || (platform === 'android' ? join(root, 'android/app/src/main/assets/public') : '');
  if (!dir) {
    if (platform === 'web') process.exit(0);
    console.error(`cap-strip: no app copy of web/ for platform "${platform ?? ''}"`);
    process.exit(1);
  }
  if (!existsSync(join(dir, 'index.html')) || existsSync(join(dir, '..', 'package.json'))) {
    console.error(`cap-strip: ${dir} is not an app's copy of web/`);
    process.exit(1);
  }
  console.log(`cap-strip: removed from the app's copy: ${strip(dir).join(', ') || 'nothing'}`);
}
