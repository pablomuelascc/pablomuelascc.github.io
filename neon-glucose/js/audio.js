/* Todo el sonido se genera aquí con Web Audio: pedaleo, viento, lluvia, pitidos del GPS y música synthwave. */
(function () {
  'use strict';
  const A = window.Audio2 = { ctx: null, vol: { sfx: 0.8, music: 0.5 } };
  let sfx, music, wind, windF, rain, duck, next = 0, step = 0, clickAcc = 0, noiseBuf;
  A.start = () => {
    if (A.ctx) { A.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = A.ctx = new C(), out = c.createDynamicsCompressor(); out.connect(c.destination);
    sfx = c.createGain(); music = c.createGain(); duck = c.createBiquadFilter(); duck.type = 'lowpass'; duck.frequency.value = 9000; sfx.connect(out); music.connect(duck); duck.connect(out);
    noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = noiseBuf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(sfx); s.start(); return [g, b]; };
    [wind, windF] = loop('bandpass', 400, 0.6); [rain] = loop('highpass', 3500, 0.3); A.setVol();
    next = c.currentTime + 0.1; setInterval(sched, 60);
  };
  A.setVol = () => { if (!A.ctx) return; sfx.gain.value = A.vol.sfx; music.gain.value = A.vol.music * 0.5; };
  A.suspend = s => { if (A.ctx) s ? A.ctx.suspend() : A.ctx.resume(); };
  function tone(t, f, dur, type, g, dest, f2) { const c = A.ctx, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + 0.006); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(a); a.connect(dest); o.start(t); o.stop(t + dur + 0.02); }
  function noise(t, dur, f, g, dest, type = 'highpass') { const c = A.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = noiseBuf; b.type = type; b.frequency.value = f; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b); b.connect(a); a.connect(dest); s.start(t, Math.random()); s.stop(t + dur); }
  // Pitidos de GPS. Cada aviso suena distinto para reconocerlo sin mirar.
  const BEEPS = {
    low: [[880, 0], [660, .16], [880, .32], [660, .48]], vlow: [[988, 0], [988, .12], [988, .24], [988, .36], [988, .48], [988, .6]], falling: [[784, 0], [587, .18]], high: [[587, 0], [784, .2]],
    nodata: [[330, 0], [330, .25], [330, .5]], food: [[1175, 0], [1568, .09]], pick: [[988, 0], [1319, .07]], ok: [[1047, 0], [1319, .1], [1568, .2], [2093, .32]], bad: [[392, 0], [294, .2]], count: [[660, 0]], go: [[1320, 0]], click: [[1500, 0]], level: [[784, 0], [988, .1], [1175, .2], [1568, .3], [1976, .42]]
  };
  A.beep = n => { if (!A.ctx) return; const t = A.ctx.currentTime + 0.01, d = n === 'go' ? .4 : n === 'click' ? .03 : .12; for (const [f, w] of BEEPS[n]) tone(t + w, f, d, 'square', .11, sfx); };
  /* cada fotograma: velocidad (m/s), cadencia, ¿pedalea?, glucosa baja 0-1 */
  A.ride = (dt, v, cad, pedalling, blur, rainOn) => {
    if (!A.ctx) return; const t = A.ctx.currentTime;
    wind.gain.setTargetAtTime(Math.min(.5, v * v / 620), t, .2); windF.frequency.setTargetAtTime(250 + v * 55, t, .2); rain.gain.setTargetAtTime(rainOn ? .045 : 0, t, .5);
    duck.frequency.setTargetAtTime(9000 - 8300 * blur, t, .4); // con la glucosa baja la música se oye lejos
    if (v < .6) return;
    clickAcc += dt * (pedalling ? cad / 60 * 2 : Math.min(26, v * 2.6));
    if (clickAcc >= 1) { clickAcc %= 1; pedalling ? noise(t, .07, 1400, .05, sfx, 'bandpass') : noise(t, .012, 5000, .05, sfx); }
  };
  // Synthwave: bajo a corcheas, arpegio, colchón, bombo y caja. La menor, 96 ppm.
  const CH = [[45, 57, 60, 64, 69], [41, 53, 57, 60, 65], [48, 55, 60, 64, 67], [43, 55, 59, 62, 67], [45, 57, 60, 64, 72], [41, 57, 60, 65, 69], [38, 53, 57, 62, 65], [40, 52, 56, 59, 64]];
  const hz = n => 440 * 2 ** ((n - 69) / 12), ARP = [1, 2, 3, 4, 3, 2, 4, 3, 1, 3, 2, 4, 3, 4, 2, 3];
  function sched() {
    const c = A.ctx; if (c.state !== 'running') return; if (next < c.currentTime - .5) next = c.currentTime + .05;
    while (next < c.currentTime + .25) {
      const s = step % 16, bar = Math.floor(step / 16), ch = CH[bar % 8], sec = Math.floor(bar / 8) % 4, q = 60 / 96 / 4;
      if (A.vol.music > 0) {
        if (s % 2 === 0) tone(next, hz(ch[0] - (s % 4 ? 0 : 12)), q * 1.7, 'sawtooth', .13, music);
        if (sec !== 0) { tone(next, hz(ch[ARP[s]] + 12), q * 1.5, 'square', .032, music); if (sec === 3) tone(next + q * 3, hz(ch[ARP[s]] + 12), q * 1.2, 'square', .012, music); }
        if (s === 0) for (const n of ch.slice(1, 4)) { tone(next, hz(n), q * 16, 'sawtooth', .022, music); tone(next, hz(n) * 1.006, q * 16, 'sawtooth', .022, music); }
        if (s % 4 === 0 && sec !== 2) tone(next, 130, .16, 'sine', .42, music, 42);
        if (s % 8 === 4) { noise(next, .2, 1800, .13, music); tone(next, 190, .1, 'triangle', .1, music, 120); }
        if (s % 2 === 0) noise(next, .03, 8000, .035, music);
      }
      next += q; step++;
    }
  }
})();
