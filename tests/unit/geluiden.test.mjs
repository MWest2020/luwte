// Geluiden, Luwte's third Bazibo activity: the model (core/geluiden.js), its recordings' provenance and the pictures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import * as G from '../../web/js/core/geluiden.js';

const web = new URL('../../web/', import.meta.url);
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('geluiden: the presets: Prikkelarm four soft animals, Gewoon six, Prikkelrijk all eight (the dog only there)', () => {
  assert.equal(G.toneOf({ motion: 'stil', busy: 'meer' }), 'zacht');
  assert.equal(G.toneOf({ busy: 'meer' }), 'rijk');
  assert.equal(G.toneOf({}), 'gewoon');
  assert.deepEqual([...G.SETS.zacht], ['koe', 'schaap', 'paard', 'eend']);
  // the set of animals: Prikkelarm (grey and still) four, Drukte Meer eight; Alles stil (still, colours kept) keeps six
  assert.equal(G.setOf({ motion: 'stil', palette: 'grijs', busy: 'weinig' }), 'zacht');
  assert.equal(G.setOf({ motion: 'stil', palette: 'kleur' }), 'gewoon');
  assert.equal(G.setOf({ motion: 'stil', palette: 'grijs', busy: 'meer' }), 'rijk');
  assert.equal(G.SETS.gewoon.length, 6);
  assert.equal(G.SETS.rijk.length, 8);
  assert.ok(!G.SETS.zacht.includes('hond') && !G.SETS.gewoon.includes('hond') && G.SETS.rijk.includes('hond'));
  for (const set of Object.values(G.SETS)) for (const n of set) assert.ok(G.CALLS[n], n);
  assert.ok(G.LOOKS.zacht.sway === 0 && G.LOOKS.zacht.gain < 1 && G.LOOKS.zacht.glow < G.LOOKS.gewoon.glow);
});

test('geluiden: the screen is cut into one area per animal: a touch anywhere calls one; areas of 120 px or more', () => {
  for (const [w, h] of [[1280, 800], [390, 844], [820, 1180], [844, 390], [1180, 820]]) {
    for (const tone of ['zacht', 'gewoon', 'rijk']) {
      const names = G.animalsFor(tone, w, h);
      const list = G.layoutAnimals(names, w, h);
      for (const a of list) assert.ok(a.area.w >= G.AREA_MIN && a.area.h >= G.AREA_MIN, `${w}x${h} ${tone}: ${a.name} ${a.area.w}x${a.area.h}`);
      // the areas tile the screen
      const sum = list.reduce((s, a) => s + a.area.w * a.area.h, 0);
      assert.ok(Math.abs(sum - w * h) < 1, `${w}x${h}: the areas cover the screen`);
      for (let k = 0; k < 200; k++) {
        const x = ((k * 97) % 1000) / 1000 * w;
        const y = ((k * 61) % 1000) / 1000 * h;
        assert.ok(G.animalAt(list, x, y) >= 0);
      }
      assert.ok(G.animalAt(list, -50, h + 50) >= 0, 'off the screen: the nearest');
      // each animal stands inside its area, smaller in the back row
      for (const a of list) {
        assert.ok(a.foot.y <= a.area.y + a.area.h && a.foot.y - a.size >= a.area.y - 1, `${a.name} stands in its area`);
      }
    }
  }
  assert.equal(G.animalsFor('rijk', 1280, 800).length, 8);
  assert.equal(G.animalsFor('rijk', 390, 844).length, 8);
  assert.equal(G.animalsFor('rijk', 300, 400).length, 6, 'a very small screen: fewer, never smaller than 120 px');
});

test('geluiden: one voice per animal is audio.js\'s; at most three at once, the oldest fades; two together never twice as loud', () => {
  const now = 10;
  const voices = [{ name: 'koe', until: 12 }, { name: 'eend', until: 11 }, { name: 'kat', until: 9 }];
  assert.deepEqual(G.planCall(voices, 'paard', now), { fade: [], ringing: 2 });
  const more = [...voices, { name: 'kip', until: 13 }];
  assert.deepEqual(G.planCall(more, 'paard', now), { fade: [0], ringing: 2 });
  assert.ok(G.callPeak('koe', 1) < G.callPeak('koe', 0) * 0.75);
  assert.ok(G.callPeak('koe', 0, 1, 'zacht') < G.callPeak('koe', 0, 1, 'gewoon'));
  assert.equal(G.callPeak('niets'), 0);
  // the trims: all within a few dB of each other (they were measured to one loudness), the dog the softest of the
  // barking kind
  const t = Object.values(G.CALLS).map((c) => c.trim);
  assert.ok(Math.max(...t) / Math.min(...t) < 1.6);
});

test('geluiden: an animal lifts in, holds while it calls and settles; its light comes and goes; never a bounce', () => {
  assert.equal(G.poseAt(-1, 1), 0);
  assert.equal(G.poseAt(0, 1), 0);
  assert.ok(G.poseAt(0.16, 1) > 0.4 && G.poseAt(0.16, 1) < 0.6);
  assert.equal(G.poseAt(0.5, 1), 1);
  assert.ok(G.poseAt(1.3, 1) < 1 && G.poseAt(1.3, 1) > 0);
  assert.equal(G.poseAt(1.7, 1), 0);
  // monotone up, then monotone down: no overshoot, no shake
  let last = 0;
  for (let a = 0; a <= 0.32; a += 0.01) {
    assert.ok(G.poseAt(a, 1) >= last - 1e-9);
    last = G.poseAt(a, 1);
  }
  last = 1;
  for (let a = 1; a <= 1.6; a += 0.01) {
    assert.ok(G.poseAt(a, 1) <= last + 1e-9);
    last = G.poseAt(a, 1);
  }
  assert.ok(G.glowAt(0.05, 1) < 0.5 && G.glowAt(0.5, 1) === 1 && G.glowAt(3, 1) < 0.01);
});

test('geluiden: every recording has a CC0 row in the credits with its source page; no file without one', () => {
  const credits = read('../../docs/reference/sound-credits.md');
  const files = readdirSync(new URL('snd/', web)).filter((f) => !f.startsWith('.'));
  assert.deepEqual(files.sort(), Object.values(G.CALLS).map((c) => c.file).sort());
  for (const f of files) {
    const row = credits.split('\n').find((l) => l.startsWith('| ') && l.includes(`\`web/snd/${f}\``));
    assert.ok(row, `${f} has a row`);
    assert.match(row, /https:\/\/freesound\.org\/people\/[^/]+\/sounds\/\d+\//, `${f}: a source page`);
    assert.match(row, /CC0 1\.0/, `${f}: CC0`);
    assert.doesNotMatch(row, /CC BY|NonCommercial|Sampling/i, `${f}: no other licence`);
    assert.ok(statSync(new URL(`snd/${f}`, web)).size < 40000, `${f} is small`);
  }
});

test('geluiden: every animal has its picture, and the pictures\' provenance is written down', () => {
  const art = read('../../docs/reference/art-credits.md');
  for (const n of G.ANIMALS) {
    const p = new URL(`img/dieren/${n}.png`, web);
    const b = readFileSync(p);
    assert.equal(b.subarray(1, 4).toString(), 'PNG', `${n}.png is a PNG`);
    assert.ok(b.length < 120000, `${n}.png is small (${b.length})`);
    assert.match(art, new RegExp(`\`web/img/dieren/${n}\\.png\``), `${n}: a row in art-credits.md`);
  }
});
