// Loudness, measured offline in the page (an OfflineAudioContext renders exactly what audio.js would send to the master
// level): each sound's peak, its loudest 400 ms K-weighted as EBU R128 / ITU-R BS.1770 does (a high shelf of +4 dB from
// about 1.7 kHz, a high-pass at 38 Hz; momentary loudness in LUFS = -0.691 + 10 log10 of the mean square), and how
// loud its first 10 ms are (a click). Used by tests/e2e/strooien.spec.mjs and geluiden.spec.mjs, and by
// tools/call-loudness.mjs to print the table (and the gains, `trim` in web/js/core/geluiden.js).
//
// `which`: [{ id, kind: 'water' | 'klank' | 'pour' | 'call', ...args }]. Returns { id: { peak, lufs, start } }.
export async function loudness(page, which) {
  return page.evaluate(async (list) => {
    const A = await import('./js/audio.js');
    const K = await import('./js/core/klank.js');
    const G = await import('./js/core/geluiden.js');
    const SR = 44100;
    const out = {};
    for (const w of list) {
      const secs = w.secs || 3;
      const ctx = new OfflineAudioContext(2, SR * secs, SR);
      const dest = ctx.createGain();
      // channel 0: the sound itself; channel 1: K-weighted
      const merge = ctx.createChannelMerger(2);
      merge.connect(ctx.destination);
      dest.connect(merge, 0, 0);
      const hs = ctx.createBiquadFilter();
      hs.type = 'highshelf';
      hs.frequency.value = 1681.97;
      hs.gain.value = 4;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 38.13;
      hp.Q.value = 0.5003;
      dest.connect(hs).connect(hp).connect(merge, 0, 1);
      if (w.kind === 'water') A.calmVoice(ctx, dest, w.f || 261.63, w.vol ?? 0.6, w.dur || 2, 0);
      else if (w.kind === 'klank') A.klankVoice(ctx, A.klankPath(ctx, dest), w.f || 392, K.TONES[w.tone || 'gewoon'], K.klankPeak(0, 1, w.tone || 'gewoon'), 0);
      else if (w.kind === 'pour') {
        const noise = ctx.createBuffer(1, SR * 2, SR);
        const d = noise.getChannelData(0);
        let s = 12345;
        for (let i = 0; i < d.length; i++) {
          s = (s * 1103515245 + 12345) >>> 0;
          d[i] = (s / 4294967296) * 2 - 1;
        }
        const p = A.pourPath(ctx, dest, noise);
        p.lp.frequency.value = (await import('./js/core/strooi.js')).POURS[w.tone || 'gewoon'].dark;
        p.g.gain.setValueAtTime(0, 0);
        p.g.gain.setTargetAtTime(A.pourGain(w.n ?? 1, w.tone || 'gewoon'), 0, 0.07);
      } else if (w.kind === 'call') {
        const bytes = await (await fetch(`snd/${G.CALLS[w.name].file}`)).arrayBuffer();
        const buf = await ctx.decodeAudioData(bytes);
        const tone = w.tone || 'gewoon';
        const peak = w.peak ?? G.callPeak(w.name, 0, 1, tone);
        A.callVoice(ctx, dest, buf, { peak, attack: tone === 'zacht' ? 0.09 : 0.03, dark: tone === 'zacht' ? 2600 : 0, t: 0.05 });
      }
      const r = await ctx.startRendering();
      const raw = r.getChannelData(0);
      const kw = r.getChannelData(1);
      let peak = 0;
      for (let i = 0; i < raw.length; i++) peak = Math.max(peak, Math.abs(raw[i]));
      // the loudest 400 ms window (100 ms steps)
      const win = SR * 0.4;
      const hop = SR * 0.1;
      let best = 0;
      for (let a = 0; a + win <= kw.length; a += hop) {
        let sq = 0;
        for (let i = a; i < a + win; i++) sq += kw[i] * kw[i];
        best = Math.max(best, sq / win);
      }
      // the first 10 ms after the sound starts (a call starts at 0.05 s)
      const s0 = w.kind === 'call' ? Math.round(SR * 0.05) : 0;
      let start = 0;
      for (let i = s0; i < s0 + SR * 0.01; i++) start = Math.max(start, Math.abs(raw[i]));
      out[w.id] = { peak, lufs: best > 0 ? -0.691 + 10 * Math.log10(best) : -Infinity, start };
    }
    return out;
  }, which);
}
