/* Cuerpo y bici: glucosa, sensor, comida, vatios, piernas. Sin DOM: se prueba con Node.
   Es un modelo de juego. No usa dosis ni unidades de insulina y no sirve para decidir nada en la vida real. */
(function (root) {
  'use strict';
  const BODY_X = 20;           // el reloj del cuerpo va 20 veces más rápido: 3 s reales = 1 min
  const LOW = 70, VLOW = 54, HIGH = 180, VHIGH = 250, STOP = 46;
  const SENSOR_DELAY = 5;      // min de retraso del sensor (15 s reales)

  // rise: mg/dL totales · tau: minuto del pico · g: hidratos (dato del alimento)
  const FOODS = {
    gel:       { name: 'Gel',       g: 30, rise: 62, tau: 6,  hint: 'rápido y fuerte', col: '#ff3df0' },
    gominolas: { name: 'Gominolas', g: 20, rise: 42, tau: 8,  hint: 'rápido',          col: '#ff5a7a' },
    platano:   { name: 'Plátano',   g: 23, rise: 46, tau: 15, hint: 'medio',           col: '#ffe14d' },
    barrita:   { name: 'Barrita',   g: 28, rise: 52, tau: 26, hint: 'lenta',           col: '#ffa04d' },
    bocadillo: { name: 'Bocadillo', g: 50, rise: 92, tau: 42, hint: 'lento y largo',   col: '#c8ff3d' },
    zumo:      { name: 'Zumo de un vecino', g: 20, rise: 48, tau: 4, hint: 'rescate',  col: '#ffb13d' }
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);

  class Body {
    constructor(rng = Math.random, start = 128) {
      this.rng = rng; this.g = start; this.t = 0; // t en minutos del cuerpo
      this.ins = 0.9;                             // «insulina activa» abstracta, 0-1
      this.adr = 1; this.drift = 0; this.foods = []; this.eaten = [];
      this.hist = [[-SENSOR_DELAY - 1, start], [0, start]];
      this.readings = []; this.nextRead = 0; this.failUntil = -1; this.noise = 0; this.stopped = false;
    }
    eat(id) { const f = FOODS[id]; this.foods.push({ f, t0: this.t }); const e = { id, name: f.name, g: f.g, t: this.t }; this.eaten.push(e); return e; }
    /* mg/dL por minuto que está metiendo la comida ahora: curva gamma con pico en tau */
    foodRate() { let r = 0; for (const { f, t0 } of this.foods) { const a = this.t - t0; r += f.rise * a / (f.tau * f.tau) * Math.exp(-a / f.tau); } return r; }
    pending() { let r = 0; for (const { f, t0 } of this.foods) { const a = (this.t - t0) / f.tau; r += f.rise * (1 + a) * Math.exp(-a); } return r; }
    step(dt, watts, cp = 250) {
      const m = dt * BODY_X / 60; this.t += m;
      const i = watts / cp;
      this.drift = clamp(this.drift + (this.rng() - 0.5) * 0.3 * Math.sqrt(m), -0.3, 0.3);
      let d = this.foodRate() + this.drift;
      d += 0.35 * (1 - this.ins) - 0.35 * this.ins;              // parado: con insulina activa baja algo, sin ella sube algo
      d -= 1.15 * Math.pow(Math.min(i, 1.5), 1.15) * (1 + 1.1 * this.ins); // el esfuerzo la baja, más al principio de la salida
      if (i > 1.6) { d += 7 * this.adr; this.adr = Math.max(0, this.adr - m * 0.35); } // adrenalina del sprint, se agota
      else this.adr = Math.min(1, this.adr + m * 0.06);
      if (this.g < 60) d += (60 - this.g) * 0.045;               // el hígado ayuda un poco
      this.ins *= Math.exp(-m / 55);
      this.g = clamp(this.g + d * m, 36, 420);
      this.foods = this.foods.filter(x => this.t - x.t0 < x.f.tau * 9);
      const h = this.hist; if (this.t - h[h.length - 1][0] > 0.25) { h.push([this.t, this.g]); if (h.length > 80) h.shift(); }
      if (this.g < STOP) this.stopped = true; else if (this.g >= 66) this.stopped = false;
      let read = null;
      while (this.t >= this.nextRead) { read = this.sense(); this.nextRead += 1; }
      return read;
    }
    past(t) { const h = this.hist; for (let i = h.length - 1; i > 0; i--) if (h[i - 1][0] <= t) { const [a, u] = h[i - 1], [b, v] = h[i]; return lerp(u, v, (t - a) / (b - a || 1)); } return h[0][1]; }
    sense() {
      if (this.failing) return null;
      this.noise = this.noise * 0.7 + (this.rng() - 0.5) * 3;
      const r = { t: this.t, v: Math.round(this.past(this.t - SENSOR_DELAY) + this.noise) };
      this.readings.push(r); return r;
    }
    get failing() { return this.t < this.failUntil; }
    fail(minutes) { this.failUntil = this.t + minutes; }
    get last() { return this.readings[this.readings.length - 1]; }
    /* mg/dL por minuto, con las lecturas de los últimos 8 min */
    slope() {
      const r = this.readings, b = r[r.length - 1]; if (!b) return 0;
      let a = b; for (let i = r.length - 1; i >= 0 && b.t - r[i].t <= 8.5; i--) a = r[i];
      return b.t - a.t > 2 ? (b.v - a.v) / (b.t - a.t) : 0;
    }
    arrow() { const s = this.slope(); return s > 2.5 ? '↑' : s > 1 ? '↗' : s < -2.5 ? '↓' : s < -1 ? '↘' : '→'; }
  }

  const range = v => v < VLOW ? 'vlow' : v < LOW ? 'low' : v > HIGH ? 'high' : 'ok';
  /* Colores fijos: en rango verde, alta morado con degradado, baja amarillo → naranja → rojo. */
  function color(v) {
    if (v > HIGH) { const k = clamp((v - HIGH) / 120, 0, 1); return `rgb(${Math.round(lerp(196, 138, k))},${Math.round(lerp(140, 40, k))},255)`; }
    if (v >= LOW) return '#3dff8b';
    return v >= 62 ? '#ffe14d' : v >= VLOW ? '#ff9a2e' : '#ff3b3b';
  }

  /* Cómo afecta la glucosa real del cuerpo a tu forma de rodar */
  function effects(body) {
    const g = body.g, e = { power: 1, sprint: 1, blur: 0, purple: 0, flow: false, stop: body.stopped };
    if (g < LOW) { e.power = g >= VLOW ? lerp(0.6, 0.95, (g - VLOW) / 16) : lerp(0.3, 0.6, (g - STOP) / 8); e.sprint = e.power * 0.7; e.blur = clamp((LOW - g) / 24, 0.12, 1); }
    else if (g > HIGH) { const k = clamp((g - HIGH) / 100, 0, 1); e.power = lerp(0.96, 0.82, k); e.sprint = lerp(0.8, 0.5, k); e.purple = lerp(0.25, 1, k); }
    else e.flow = true;
    return e;
  }

  const RIDER = { mass: 82, cp: 250, wp: 20000, cruise: 215, sprint: 820, cda: 0.19, rho: 1.2 };
  const CRR = { calle: 0.0035, acera: 0.016, campo: 0.045 };
  class Bike {
    constructor() { this.v = 0; this.watts = 0; this.w = 1; this.hr = 78; this.cad = 0; }
    /* in: {pedal, brake, sprint} · draft 0-1 */
    step(dt, inp, grade, surface, draft, eff) {
      const R = RIDER; let want = 0;
      if (!eff.stop && inp.pedal) want = R.cruise + clamp(grade * 900, 0, 70);
      if (!eff.stop && inp.sprint && this.w > 0.02) want = lerp(420, R.sprint, this.w * 3) * eff.sprint; else want *= eff.power;
      if (this.w < 0.08) want = Math.min(want, R.cp * 0.8);
      this.watts += (want - this.watts) * Math.min(1, dt * (want > this.watts ? 2.6 : 7));
      if (this.watts < 1) this.watts = 0;
      const over = this.watts - R.cp;
      this.w = clamp(this.w - (over > 0 ? over * 1.0 : over * 1.6) * dt / R.wp, 0, 1);
      const cda = R.cda * (1 - 0.38 * draft);
      const drive = this.watts * 0.97 / Math.max(this.v, 0.8); // con el desarrollo más corto siempre se arranca, también al 14 % sin piernas
      const drag = R.mass * 9.81 * (grade + (this.v > 0.1 ? CRR[surface] : 0)) + 0.5 * R.rho * cda * this.v * this.v;
      this.v += (drive - drag) / R.mass * dt;
      if (inp.brake) this.v -= 6.5 * dt;
      if (eff.stop) this.v -= 2.5 * dt;
      this.v = clamp(this.v, 0, 24);
      const hr = 72 + Math.pow(clamp(this.watts / R.cp, 0, 2), 0.7) * 92 + (1 - this.w) * 14;
      this.hr += (clamp(hr, 60, 188) - this.hr) * Math.min(1, dt / 9);
      this.cad = this.watts > 10 ? clamp(62 + this.v * 2.2 + (inp.sprint ? 12 : 0), 55, 115) : 0;
      return this.v;
    }
  }

  /* Recorre una ruta a vatios constantes. Da el tiempo y la posición cada 0,5 s: sirve para los rivales de ejemplo y para fijar los tiempos. */
  function simulateRoute(pts, watts, gradeAt, lane = 0) {
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = cum[cum.length - 1], track = []; let s = 0, v = 0, t = 0, i = 0;
    // velocidad máxima en cada vértice según lo cerrado del giro
    const lim = pts.map((p, k) => {
      if (!k || k === pts.length - 1) return 30;
      const a = Math.atan2(p[0] - pts[k - 1][0], p[1] - pts[k - 1][1]), b = Math.atan2(pts[k + 1][0] - p[0], pts[k + 1][1] - p[1]);
      const d = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))); return d < 0.35 ? 30 : lerp(12, 5, (d - 0.35) / 1.2);
    });
    const dt = 0.1; let n = 0;
    while (s < L && t < 3600) {
      while (i < pts.length - 2 && s > cum[i + 1]) i++;
      const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dx, dy) || 1, f = (s - cum[i]) / l;
      if (n++ % 5 === 0) track.push(+(pts[i][0] + dx * f + dy / l * lane).toFixed(1), +(pts[i][1] + dy * f - dx / l * lane).toFixed(1));
      const g = gradeAt ? gradeAt(pts[i][0] + dx * f, pts[i][1] + dy * f, Math.atan2(dx, dy)) : 0;
      const F = watts * 0.97 / Math.max(v, 2.2) - RIDER.mass * 9.81 * (g + CRR.calle) - 0.6 * RIDER.cda * v * v;
      v = Math.max(1.5, v + F / RIDER.mass * dt);
      for (let k = i + 1; k < pts.length && cum[k] - s < 30; k++) { const vm = Math.sqrt(lim[k] ** 2 + 2 * 4 * Math.max(0, cum[k] - s)); if (v > vm) v = vm; }
      s += v * dt; t += dt;
    }
    track.push(+pts[pts.length - 1][0].toFixed(1), +pts[pts.length - 1][1].toFixed(1));
    return { time: t, track };
  }

  const tir = r => r.length ? Math.round(100 * r.filter(x => x.v >= LOW && x.v <= HIGH).length / r.length) : 100;
  const level = xp => Math.floor(Math.sqrt(xp / 110)) + 1;
  const levelXp = l => 110 * (l - 1) * (l - 1);
  const show = (v, unit) => unit === 'mmol' ? (v / 18.018).toFixed(1).replace('.', ',') : String(Math.round(v));

  root.Sim = { BODY_X, LOW, VLOW, HIGH, VHIGH, SENSOR_DELAY, FOODS, Body, Bike, RIDER, effects, color, range, simulateRoute, tir, level, levelXp, show, clamp, lerp };
  if (typeof module !== 'undefined') module.exports = root.Sim;
})(typeof window !== 'undefined' ? window : globalThis);
