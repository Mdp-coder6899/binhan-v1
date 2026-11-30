// =====================================================================
// NHẠC NỀN DỰ PHÒNG — tự sinh bằng Web Audio khi chưa có file nhạc (public/config/music.json).
// Không tải file, không vướng bản quyền. Thang ngũ cung (Hò – Xự – Xang – Xê – Cống ≈ C D F G A),
// nhịp chậm ~60/phút: đàn tranh dạo có luyến láy, nền ngân trầm, thỉnh thoảng tiếng khánh.
// Trong Chính Điện tự chuyển sang "chuông ngân tĩnh lặng" (chỉ nền ngân + chuông, rất thưa).
// Cùng giao diện với js/music.js: start / stop / setVolume / setDuck / setHall / setHidden / playing.
// =====================================================================
const SCALE = [0, 2, 5, 7, 9];
const ROOTS = [48, 53, 50, 55];                       // C3 – F3 – D3 – G3
const BEAT = .95;
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const noteOf = i => { const o = Math.floor(i / 5), d = ((i % 5) + 5) % 5; return 60 + o * 12 + SCALE[d]; };

export function createGenMusic(ctx, dest) {
  const out = ctx.createGain(); out.gain.value = 0; out.connect(dest);
  const verb = ctx.createConvolver(); {
    const len = Math.floor(ctx.sampleRate * 3.2), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    verb.buffer = ir;
  }
  const wet = ctx.createGain(); wet.gain.value = .55; verb.connect(wet); wet.connect(out);
  const bus = ctx.createGain(); bus.gain.value = .8; bus.connect(out); bus.connect(verb);
  const padBus = ctx.createGain(); padBus.gain.value = .5; const padLow = ctx.createBiquadFilter(); padLow.type = 'lowpass'; padLow.frequency.value = 900;
  padBus.connect(padLow); padLow.connect(out); padLow.connect(verb);

  let playing = false, timer = 0, next = 0, vol = .32, duck = 1, hall = false, hidden = false;
  let melIdx = 4, phraseLeft = 0, padVoices = [], padAt = 0, rootI = 0;
  const level = () => (playing && !hidden ? Math.min(1, vol * 1.6) * duck * .8 : 0);
  const applyLevel = (k = .6) => out.gain.setTargetAtTime(level(), ctx.currentTime, k);

  function tranh(t, m, dur, v = .16, bend = false) {
    const f = hz(m), g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = .7;
    lp.frequency.setValueAtTime(3600, t); lp.frequency.exponentialRampToValueAtTime(700, t + 1.6);
    const len = Math.max(1.6, dur * 1.8);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(v * .35, t + .25); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    for (const [type, mul, amp] of [['triangle', 1, 1], ['sine', 2, .35], ['sine', 3, .12]]) {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f * mul, t); og.gain.value = amp;
      if (bend) { o.detune.setValueAtTime(0, t + .18); o.detune.linearRampToValueAtTime(110, t + .38); o.detune.linearRampToValueAtTime(0, t + .62); o.detune.linearRampToValueAtTime(70, t + .8); o.detune.linearRampToValueAtTime(0, t + 1); }
      o.connect(og); og.connect(lp); o.start(t); o.stop(t + len + .05);
    }
    lp.connect(g); g.connect(bus);
  }
  function khanh(t, m = 84, v = .05) {
    for (const [mul, a, d] of [[1, 1, 4.5], [2.76, .45, 2.2], [5.4, .18, 1.1]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = hz(m) * mul;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v * a, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + d + .05);
    }
  }
  function padChord(t, root) {
    for (const v of padVoices) { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(.0001, t, 2.2); for (const o of v.os) o.stop(t + 9); }
    padVoices = [0, 7, 12].map((iv, k) => {
      const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.setTargetAtTime([.16, .1, .06][k], t, 2.4); g.connect(padBus);
      const os = [-5, 5].map(dt => { const o = ctx.createOscillator(); o.type = k ? 'sine' : 'triangle'; o.frequency.value = hz(root + iv); o.detune.value = dt; o.connect(g); o.start(t); return o; });
      return { g, os };
    });
  }
  function schedule(until) {
    while (next < until) {
      const t = next;
      if (t >= padAt) { padChord(t, ROOTS[rootI++ % ROOTS.length]); padAt = t + 16 * BEAT; }
      if (hall) { if (Math.random() < .5) khanh(t, pick([79, 84, 86, 91]), .035); next += rnd(5, 9) * BEAT; continue; }
      if (phraseLeft <= 0) {
        if (Math.random() < .35) khanh(t, pick([84, 86, 91]), .03);
        phraseLeft = Math.floor(rnd(4, 8)); melIdx = Math.max(0, Math.min(9, melIdx + pick([-2, -1, 0, 1, 2])));
        if (Math.random() < .3) { for (let k = 0; k < 5; k++) tranh(t + k * .11, noteOf(melIdx - 4 + k), .4, .07); next += rnd(2.5, 4) * BEAT; continue; }
        next += rnd(2, 4) * BEAT; continue;
      }
      melIdx = Math.max(0, Math.min(10, melIdx + pick([-2, -1, -1, 1, 1, 2, 0])));
      const d = pick([1, 1, .5, .5, 1.5, 2]) * BEAT; tranh(t, noteOf(melIdx), d, .15, d > 1.2 && Math.random() < .55); next += d;
      phraseLeft--;
    }
  }
  function tick() { if (!playing || hidden || ctx.state !== 'running') return; const now = ctx.currentTime; if (next < now) next = now + .1; schedule(now + 1.4); }
  function stopPad() { const t = ctx.currentTime; for (const v of padVoices) { v.g.gain.setTargetAtTime(.0001, t, .5); for (const o of v.os) try { o.stop(t + 3); } catch {} } padVoices = []; padAt = 0; }

  return {
    get playing() { return playing; },
    start() {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (!playing) { playing = true; next = ctx.currentTime + .3; padAt = 0; phraseLeft = 0; clearInterval(timer); timer = setInterval(tick, 250); tick(); }
      applyLevel(1.2); return Promise.resolve(true);
    },
    stop() { playing = false; applyLevel(.5); clearInterval(timer); timer = 0; stopPad(); },
    setVolume(v) { vol = Math.max(0, Math.min(1, Number(v) || 0)); applyLevel(.2); },
    setDuck(on) { duck = on ? .25 : 1; applyLevel(.8); },
    setHall(on) { hall = !!on; },
    setHidden(h) { hidden = !!h; applyLevel(.3); if (!h) next = Math.max(next, ctx.currentTime + .2); },
    setOnError() {}
  };
}
