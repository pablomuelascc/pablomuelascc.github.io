/* Juego: partida, movimiento, misiones, fantasmas, GPS, menús y guardado. */
(function () {
  'use strict';
  const G = window.Geo, S = window.Sim, A = window.Audio2, $ = id => document.getElementById(id);
  const CY = '#19e6ff', MG = '#ff2bd6', LI = '#b6ff3d', AM = '#ffb13d';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = (n, d = 0) => n.toFixed(d).replace('.', ',');
  const mmss = s => { s = Math.max(0, s); return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); };
  const hist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  // ---------- Datos ----------
  const PLACES = [
    { id: 'cartagena', name: 'Cartagena', sub: 'Plaza del Ayuntamiento', ll: [-0.98565, 37.59905] },
    { id: 'palos', name: 'Cabo de Palos', sub: 'a un paso del faro', ll: [-0.69890, 37.63180] },
    { id: 'alcazares', name: 'Los Alcázares', sub: 'orilla del Mar Menor', ll: [-0.85050, 37.74150] },
    { id: 'manga', name: 'La Manga', sub: 'entre dos mares', ll: [-0.71480, 37.64355] },
    { id: 'madrid', name: 'Madrid', sub: 'Puerta del Sol', ll: [-3.70379, 40.41678] },
    { id: 'baires', name: 'Buenos Aires', sub: 'Obelisco', ll: [-58.38157, -34.60374] },
    { id: 'santiago', name: 'Santiago', sub: 'Plaza de Armas', ll: [-70.65060, -33.43790] },
    { id: 'bogota', name: 'Bogotá', sub: 'Plaza de Bolívar', ll: [-74.07600, 4.59810] },
    { id: 'cdmx', name: 'Ciudad de México', sub: 'Zócalo', ll: [-99.13320, 19.43260] },
    { id: 'tokio', name: 'Tokio', sub: 'Shibuya', ll: [139.70060, 35.65950] }
  ];
  const FAROS = [['Faro de la Curra', -0.9833689, 37.5890407], ['Faro de Navidad', -0.9842368, 37.5844581], ['Faro de Cabo de Palos', -0.6902651, 37.6346889]];
  // Todo el garaje es estético: no hay nada que te haga más rápido.
  const SHOP = {
    frame: ['Cuadro', [['cian', 'Cian Cartago', 1, 0, { frame: CY, jersey: MG }], ['magenta', 'Magenta', 2, 80, { frame: MG, jersey: '#1d6bff' }], ['lima', 'Lima ácida', 3, 120, { frame: LI, jersey: '#0f9d6a' }], ['ambar', 'Ámbar', 5, 200, { frame: AM, jersey: '#c8322b' }], ['blanco', 'Blanco fantasma', 8, 350, { frame: '#f4f6ff', jersey: '#2b2b48' }]]],
    wheels: ['Ruedas', [['magenta', 'Aro magenta', 1, 0, { wheels: MG }], ['cian', 'Aro cian', 2, 60, { wheels: CY }], ['lima', 'Aro lima', 3, 90, { wheels: LI }], ['lent', 'Lenticular ámbar', 6, 260, { wheels: AM, disc: true }]]],
    helmet: ['Casco', [['lima', 'Visor lima', 1, 0, { helmet: LI }], ['cian', 'Visor cian', 2, 50, { helmet: CY }], ['magenta', 'Visor magenta', 3, 70, { helmet: MG }], ['aero', 'Aero ámbar', 5, 180, { helmet: AM, aero: true }]]],
    trail: ['Estela', [['cian', 'Estela cian', 1, 0, { c: CY }], ['magenta', 'Estela magenta', 2, 60, { c: MG }], ['lima', 'Estela lima', 4, 120, { c: LI }], ['ambar', 'Estela ámbar', 7, 240, { c: AM }]]],
    skin: ['Piel del GPS', [['neon', 'Neón', 1, 0, { c: CY }], ['lima', 'Lima', 2, 50, { c: LI }], ['ambar', 'Ámbar retro', 4, 110, { c: AM }], ['rosa', 'Magenta', 5, 140, { c: MG }]]]
  };
  const CHALL = {
    puertos: ['3 puertos con 100 % en rango', 3], dosh: ['Salida de 2 h sin bajas (reloj del cuerpo)', 120], sensor: ['Sobrevive al fallo del sensor', 1], gotas: ['Encuentra 10 gotas escondidas', 10], rueda: ['Haz 2 km a rebufo', 2]
  };
  const TYPE = { reparto: [AM, 'REPARTO', 120], sprint: [MG, 'SPRINT', 90], puerto: [LI, 'PUERTO', 200], reto: ['#3dff8b', 'EN RANGO', 180], ciegas: [CY, 'A CIEGAS', 200] };
  const RIVALS = [['Lucía', 185, CY], ['Toni', 235, AM], ['Kenji', 290, MG]];
  const MEDAL = ['', 'bronce', 'plata', 'oro'];
  const POCKETS = 6;
  const SHOPS = { farmacia: ['gel', 'gominolas'], geles: ['gel', 'gel'], maquina: ['gominolas', 'barrita'], avituallamiento: ['platano', 'barrita', 'gominolas'], bar: ['bocadillo'] };

  // ---------- Guardado ----------
  const KEY = 'neonglucose.v1';
  const DEF = { xp: 0, cr: 0, own: {}, look: { frame: 'cian', wheels: 'magenta', helmet: 'lima', trail: 'cian', skin: 'neon' }, set: { q: 'auto', unit: 'mgdl', music: 0.5, sfx: 0.8, shake: true, name: 'Ciclista', server: 'ws://localhost:8080' }, best: {}, found: [], ch: {}, rides: [], last: null, seenHelp: false };
  let save;
  try { const s = JSON.parse(localStorage.getItem(KEY)) || {}; save = Object.assign({}, DEF, s); save.set = Object.assign({}, DEF.set, s.set); save.look = Object.assign({}, DEF.look, s.look); } catch (e) { save = JSON.parse(JSON.stringify(DEF)); }
  let warned = false;
  function store() {
    try { localStorage.setItem(KEY, JSON.stringify(save)); }
    catch (e) { // sin sitio: se quitan los fantasmas más viejos, nunca el progreso
      const k = Object.keys(save.best).filter(i => save.best[i].track); k.slice(0, Math.ceil(k.length / 2)).forEach(i => delete save.best[i].track);
      try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e2) { if (!warned) { warned = true; toast('El navegador no deja guardar la partida', 'bad'); } }
    }
  }

  // ---------- Estado ----------
  let W = null, city = null, place = null, running = false, loading = false;
  const P = { x: 0, y: 0, heading: 0, v: 0, dist: 0, crank: 0, lean: 0, grade: 0, surface: 'calle', draft: 0, rider: null };
  const cam = { x: 0, y: 0, heading: 0, height: 2.9, down: 0.17, fov: 52, d: 6.6 };
  let body, bike, ride, pockets = [], missions = [], areas = new Set(), shops = [], drops = [], bots = [], cur = null, nav = null, near = null, alertT = {}, page = 0, quality = 'alta';
  const keys = {}, touch = {};
  const lookProps = () => { const o = {}; for (const c of ['frame', 'wheels', 'helmet']) Object.assign(o, item(c, save.look[c])[4]); return o; };
  const item = (cat, id) => SHOP[cat][1].find(i => i[0] === id) || SHOP[cat][1][0];

  // ---------- Avisos en pantalla ----------
  function toast(t, cls = '') { const d = document.createElement('div'); d.className = 'toast ' + cls; d.textContent = t; $('toasts').append(d); while ($('toasts').children.length > 4) $('toasts').firstChild.remove(); setTimeout(() => d.remove(), 4200); }
  function gpsAlert(t, cls, beep, sec = 5) { const e = $('gAlert'); e.textContent = t; e.className = 'on ' + cls; A.beep(beep); clearTimeout(gpsAlert.h); gpsAlert.h = setTimeout(() => { e.className = ''; e.textContent = ''; }, sec * 1000); }
  function xp(n, cr = 0) {
    const l = S.level(save.xp); save.xp += n; save.cr += cr; const l2 = S.level(save.xp);
    if (l2 > l) { A.beep('level'); const un = Object.values(SHOP).flatMap(c => c[1]).filter(i => i[2] > l && i[2] <= l2).map(i => i[1]); toast(`Nivel ${l2}` + (un.length ? ' · nuevo en el garaje: ' + un.join(', ') : ''), 'ok'); }
  }
  function challenge(id, n, set) { const c = save.ch[id] || 0, goal = CHALL[id][1]; if (c >= goal) return; save.ch[id] = Math.min(goal, set ? Math.max(c, n) : c + n); if (save.ch[id] >= goal) { toast('Desafío cumplido: ' + CHALL[id][0], 'ok'); A.beep('ok'); xp(300, 150); store(); } }

  // ---------- Empezar ----------
  async function go(pl, seed) {
    if (loading) return; loading = true; running = false; show(null); $('load').hidden = false; $('loadErr').hidden = true; A.start();
    const say = t => $('loadTxt').textContent = t;
    try {
      const same = W && place && place.id === pl.id;
      if (!same) {
        if (W) { W.destroy(); W = null; $('map').replaceChildren(); }
        place = pl; missions = []; areas = new Set(); shops = []; drops = []; bots = []; P.rider = null; cur = null; nav = null;
        const proj = new G.Proj(...pl.ll); quality = save.set.q === 'auto' ? (matchMedia('(pointer: coarse)').matches ? 'baja' : 'alta') : save.set.q;
        say('Encendiendo la ciudad…'); await document.fonts.load('700 40px "Saira Extra Condensed"').catch(() => {});
        W = await World.create($('map'), proj, [0, 0], quality); city = W.city;
        for (const [n, lng, lat] of FAROS) { const [x, y] = proj.toLocal(lng, lat); if (Math.hypot(x, y) < 40000) { city.pois.push({ x, y, cls: 'faro', name: n }); const l = W.lighthouse(); l.position.set(x, y, 0); } }
        say('Trazando las calles reales de ' + pl.name + '…'); const bad = await city.ensure(0, 0, 1);
        if (!city.roads.segs.length) throw new Error(bad ? 'No he podido descargar el mapa. Revisa la conexión.' : 'Aquí no hay calles en OpenStreetMap. Prueba otro sitio.');
        say('Repartiendo geles y misiones…'); await new Promise(r => setTimeout(r, 30));
        P.rider = new Rider(lookProps()); W.add(P.rider.obj); W.trail.material.uniforms.c.value.set(item('trail', save.look.trail)[4].c);
        genArea(0, 0); W.city.lastTile = G.tileOf(proj, 0, 0).join();
        while (W.queue.length) { W.pump(12); await new Promise(r => setTimeout(r)); }
      }
      newRide(seed); running = true; save.last = pl.mine ? save.last : { id: pl.id, name: pl.name, ll: pl.ll }; store();
      window.Net && Net.zone(pl, W.proj);
      $('load').hidden = true; $('hud').hidden = false; document.body.classList.add('playing');
      if (!save.seenHelp) { save.seenHelp = true; store(); show('help'); }
    } catch (e) { console.error(e); $('loadTxt').textContent = /fetch|import|maplibregl/i.test(e.message) ? 'No puedo descargar el mapa. Revisa la conexión. Si abriste el juego desde otra app, ábrelo con Chrome: algunas apps bloquean las descargas.' : e.message || 'Algo ha fallado'; $('loadErr').hidden = false; if (W) { try { W.destroy(); } catch (_) { } W = null; place = null; $('map').replaceChildren(); } }
    loading = false;
  }
  function newRide() {
    const n = city.roads.nearest(0, 0, 400) || city.roads.nearest(0, 0, 4000); Object.assign(P, { x: n ? n.x : 0, y: n ? n.y : 0, heading: n ? n.dir : 0, v: 0, dist: 0, grade: 0, draft: 0 });
    body = new S.Body(Math.random, 118 + Math.random() * 25); bike = new S.Bike(); pockets = ['gel', 'gominolas', 'platano']; W.trailPts.length = 0;
    ride = { t: 0, km: 0, asc: 0, prof: [[0, city.dem.at(P.x, P.y)]], foods: [], read: [], flow: 0, missions: 0, drops: 0, nextFail: 150 + Math.random() * 150, failOk: true, stopT: 0, virt: 0, low: false };
    cur && endMission(); nav = null; W.setRoute(null); alertT = {}; cam.heading = P.heading; cam.x = P.x; cam.y = P.y; drawPockets(); drawGraph();
  }

  // ---------- Contenido de la zona: misiones, tiendas y gotas ----------
  const seeded = (a, b) => G.hash(Math.round(a), Math.round(b), 11);
  function genArea(i, j) {
    const key = i + ',' + j; if (areas.has(key)) return; const R = city.roads, cx = i * 2400, cy = j * 2400;
    const s0 = R.nearestNode(cx, cy, 700, n => R.adj[n].length > 1); if (s0 < 0) { areas.add(key); return; }
    areas.add(key);
    const N = R.nodes, big = n => R.adj[n].length !== 2, ex = R.explore(s0, 3500);
    const inArea = n => Math.abs(N[n][0] - cx) < 1500 && Math.abs(N[n][1] - cy) < 1500;
    const reach = []; for (let n = 0; n < N.length; n++) if (ex.dist[n] < 3500 && inArea(n)) reach.push(n);
    const rnd = (n, k) => G.hash(Math.round(N[n][0]), Math.round(N[n][1]), k);
    const used = [], free = (n, d) => used.every(u => hist(u, N[n]) > d);
    const pick = (k, lo, hi, gap, extra) => { let b = -1, bs = 2; for (const n of reach) { const d = ex.dist[n]; if (d < lo || d > hi || !big(n) || rnd(n, k) >= bs || (extra && !extra(n)) || !free(n, gap)) continue; bs = rnd(n, k); b = n; } return b; };
    const put = (type, a, b, e, name, extra) => {
      const r = R.path(e || R.explore(a, 6000, b), b); if (!r || r.length < 2) return false;
      if (!name && type === 'puerto') for (let i = r.length - 1; i >= 0 && !name; i--) { const q = city.names.nearest(...r[i], 12); if (q) name = q.seg.cls; } // sin sitio conocido arriba, la última calle con nombre
      const m = makeMission(type, r, name, extra); if (missions.some(q => q.id === m.id)) return false; missions.push(m); used.push(m.start); return true;
    };
    const poiNear = (n, only) => { let b = null, bd = 70; for (const p of city.pois) if (p.name && p.name.length < 30 && (!only || only.test(p.sub || ''))) { const d = hist([p.x, p.y], N[n]); if (d < bd) { bd = d; b = p.name; } } return b; };
    const street = n => { const q = city.names.nearest(...N[n], 25); return q && q.seg.cls.length < 30 ? q.seg.cls : null; };
    const far = (a, k, lo, hi, straight) => { const e = R.explore(a, hi); let b = -1, bs = 9; for (const n of reach) { const d = e.dist[n]; if (d < lo || d > hi || !big(n)) continue; const sc = rnd(n, k) + (straight ? 3 * (1 - hist(N[n], N[a]) / d) : 0) + (!straight && poiNear(n) ? -.5 : 0); if (sc < bs) { bs = sc; b = n; } } return [b, e]; };

    for (const k of [1, 2]) { const a = pick(k, k === 1 ? 60 : 250, k === 1 ? 260 : 900, 60); if (a >= 0) { const [b, e] = far(a, k + 10, 550, 1000); if (b >= 0) put('reparto', a, b, e, poiNear(b) || street(b)); } }
    for (const k of [3, 4]) { const a = pick(k, 120, k === 3 ? 450 : 1300, 90); if (a >= 0) { const [b, e] = far(a, k + 10, 350, 560, true); if (b >= 0) put('sprint', a, b, e); } }
    // puertos: se busca el punto más alto al que se llega y la bajada más larga hacia atrás
    const ele = n => city.dem.at(...N[n]); let tops = 0; const hi = reach.filter(big).map(n => [ele(n), n]).sort((a, b) => b[0] - a[0]); const done = [];
    for (const [h, n] of hi.slice(0, 3000)) {
      if (tops >= 2) break; if (done.some(d => hist(d, N[n]) < 700)) continue; done.push(N[n]); if (done.length > 6) break;
      const e = R.explore(n, 1700); let b = -1, bs = 22; for (const q of reach) { if (e.dist[q] < 450 || e.dist[q] > 1700) continue; const g = h - ele(q) - e.dist[q] * .008; if (g > bs) { bs = g; b = q; } }
      if (b >= 0 && put('puerto', b, n, null, poiNear(n, /castle|viewpoint|peak/))) tops++;
    }
    if (!tops) { const a = pick(5, 100, 900, 90); if (a >= 0) { const [b, e] = far(a, 15, 600, 900, true); if (b >= 0) put('puerto', a, b, e, 'Cuesta holográfica', { virtual: .055 }); } }
    // retos hacia sitios reales: faros, castillos y miradores
    const marks = city.pois.filter(p => p.name && (p.cls === 'faro' || /castle|viewpoint|museum|monument/.test(p.sub || ''))).sort((a, b) => (b.cls === 'faro') - (a.cls === 'faro') || seeded(a.x, a.y) - seeded(b.x, b.y));
    let retos = 0; for (const p of marks) { if (retos >= 2) break; const n = R.nearestNode(p.x, p.y, 160, q => ex.dist[q] < 3500 && ex.dist[q] > 500 && inArea(q)); if (n < 0 || missions.some(m => m.type === 'reto' && hist(m.end, N[n]) < 150)) continue; const a = pick(6 + retos, 60, 700, 70); if (a < 0) break; const e = R.explore(a, 4000); if (e.dist[n] > 600 && e.dist[n] < 4000 && put('reto', a, n, e, p.name)) retos++; }
    if (!retos) { const a = pick(6, 60, 600, 70); if (a >= 0) { const [b, e] = far(a, 16, 900, 1600); if (b >= 0) put('reto', a, b, e, poiNear(b) || street(b)); } }
    { const a = pick(8, 150, 900, 90); if (a >= 0) { const [b, e] = far(a, 18, 700, 1200); if (b >= 0) put('ciegas', a, b, e); } }
    // gotas: en finales de calle y rincones
    const dr = reach.filter(n => R.adj[n].length === 1 && ex.dist[n] > 60 && ex.dist[n] < 1900 && !city.inBuilding(...N[n])).sort((a, b) => rnd(a, 21) - rnd(b, 21)), dp = [];
    for (const n of dr) { if (dp.length >= 12) break; if (dp.some(q => hist(q, N[n]) < 130)) continue; dp.push(N[n]); const id = place.id + ':' + Math.round(N[n][0]) + ',' + Math.round(N[n][1]); if (!save.found.includes(id)) drops.push({ id, x: N[n][0], y: N[n][1] }); }
    // tiendas: primero los negocios reales de OSM y luego máquinas y avituallamientos en los huecos
    const kind = p => p.cls === 'pharmacy' ? 'farmacia' : /supermarket|convenience|bakery|greengrocer|confectionery/.test(p.sub) ? 'geles' : /cafe|bar|pub|fast_food/.test(p.sub) ? 'bar' : null;
    const addShop = (x, y, k, gap) => {
      if (shops.some(s => Math.hypot(s.x - x, s.y - y) < gap)) return; const q = R.nearest(x, y, 45); if (!q) return;
      let a = Math.atan2(x - q.x, y - q.y); if (q.d < 1) a = q.dir + Math.PI / 2; const e = q.seg.w / 2 + 1.2; shops.push({ x: q.x + Math.sin(a) * e, y: q.y + Math.cos(a) * e, kind: k, cd: 0 });
    };
    const ps = city.pois.filter(p => Math.abs(p.x - cx) < 1500 && Math.abs(p.y - cy) < 1500 && kind(p)).sort((a, b) => seeded(a.x, a.y) - seeded(b.x, b.y));
    for (const p of ps) addShop(p.x, p.y, kind(p), 170);
    for (const n of reach.filter(big).sort((a, b) => rnd(a, 31) - rnd(b, 31))) addShop(N[n][0], N[n][1], rnd(n, 32) < .35 ? 'avituallamiento' : 'maquina', 240);
  }
  const ll5 = p => W.proj.toLngLat(...p).map(v => v.toFixed(5)).join(',');
  function makeMission(type, route, name, extra) {
    const m = Object.assign({ type, route, start: route[0], end: route[route.length - 1], len: G.pathLen(route), virtual: 0 }, extra); m.id = `${type}@${ll5(m.start)}>${ll5(m.end)}`;
    m.gain = m.virtual ? m.len * m.virtual : Math.max(0, city.dem.at(...m.end) - city.dem.at(...m.start));
    m.name = { reparto: 'Reparto: ' + (name || 'sensores urgentes'), sprint: 'Sprint de ' + Math.round(m.len / 10) * 10 + ' m', puerto: 'Puerto: ' + (name || 'sin nombre') + ` (+${Math.round(m.gain)} m)`, reto: 'En rango hasta ' + (name || 'el mirador'), ciegas: 'A ciegas: el sensor se apaga' }[type];
    m.desc = { reparto: 'Entrega contrarreloj. Si llegas tarde, no cobras.', sprint: 'A tope de punta a punta. Cuidado con la bajada de después.', puerto: 'Sube lo más rápido que puedas.', reto: 'Llega sin salirte de 70-180 por el camino.', ciegas: 'Sin lecturas durante todo el tramo. Come con cabeza y llega sin bajas.' }[type];
    return m;
  }
  function missionFromId(id) { // para carreras online: el identificador lleva las coordenadas
    const k = /^(\w+)@(-?[\d.]+),(-?[\d.]+)>(-?[\d.]+),(-?[\d.]+)$/.exec(id); if (!k || !TYPE[k[1]]) return null; const old = missions.find(m => m.id === id); if (old) return old;
    const R = city.roads, a = R.nearestNode(...W.proj.toLocal(+k[2], +k[3]), 30), b = R.nearestNode(...W.proj.toLocal(+k[4], +k[5]), 30); if (a < 0 || b < 0) return null;
    const r = R.route(a, b); if (!r || r.length < 2) return null; const m = makeMission(k[1], r); m.id = id; missions.push(m); return m;
  }

  // ---------- Misiones ----------
  const gradeFor = m => m.virtual ? () => m.virtual : (x, y, h) => city.dem.grade(x, y, h);
  function rivals(m) { if (!m.rivals) m.rivals = RIVALS.map(([name, w, col], i) => Object.assign({ name, col, lane: [1.2, 2.2, .3][i] }, S.simulateRoute(m.route, w, gradeFor(m), [1.2, 2.2, .3][i]))); return m.rivals; }
  function startMission(m, online) {
    if (cur) endMission(); closeFood(); nav = null;
    const r = rivals(m), b = save.best[m.id]; P.x = m.start[0]; P.y = m.start[1]; P.v = bike.v = 0; P.heading = Math.atan2(m.route[1][0] - P.x, m.route[1][1] - P.y); cam.heading = P.heading; if (window.Net) Net.warped = true;
    cur = { m, t: -3, beep: 4, rec: [], ri: body.readings.length, prog: 0, online, limit: m.type === 'reparto' ? r[0].time * 1.3 : 0, lowReal: false, ghosts: [] };
    const add = (name, track, col) => { const g = { name, track, rider: new Rider({}, col), x: m.start[0], y: m.start[1], heading: P.heading, d: 0, ghost: true }; g.rider.obj.add(W.tag(name, col)); W.add(g.rider.obj); cur.ghosts.push(g); };
    if (!online) { r.forEach(q => add(q.name, q.track, q.col)); if (b && b.track) add('Tú', b.track, '#ffffff'); }
    if (m.type === 'ciegas') { body.fail(1e6); gpsAlert('SIN DATOS DEL SENSOR', 'nodata', 'nodata', 4); }
    W.setRoute(m.route); $('mName').textContent = m.name; $('mission').hidden = false;
  }
  function endMission() { if (!cur) return; for (const g of cur.ghosts) W.remove(g.rider.obj); if (cur.m.type === 'ciegas') { body.failUntil = body.t; ride.nextFail = ride.t + 240; } cur = null; W.setRoute(null); $('mission').hidden = true; }
  function fail(why) { A.beep('bad'); const m = cur.m; endMission(); result(m, `<h2>No ha salido</h2><p>${esc(why)}</p>`, m); }
  function ghostAt(track, t, o) {
    const n = track.length / 2, f = Math.min(n - 1, Math.max(0, t * 2)), i = Math.min(n - 2, Math.floor(f)), k = f - i, x = track[i * 2] + (track[i * 2 + 2] - track[i * 2]) * k, y = track[i * 2 + 1] + (track[i * 2 + 3] - track[i * 2 + 1]) * k, d = Math.hypot(x - o.x, y - o.y);
    if (d > .02) { o.heading += G.angDiff(Math.atan2(x - o.x, y - o.y), o.heading) * .25; o.d += d; } o.x = x; o.y = y;
  }
  function finish() {
    const c = cur, m = c.m, t = c.t, rs = c.m.type === 'ciegas' ? [] : body.readings.slice(c.ri), tir = S.tir(rs), r = rivals(m);
    if (m.type === 'reto' && rs.some(q => q.v < 70 || q.v > 180)) return fail('Has llegado, pero el sensor se salió de rango por el camino (' + tir + ' % en rango). Come un poco antes la próxima vez.');
    if (m.type === 'ciegas' && c.lowReal) return fail('Has llegado, pero tu glucosa bajó de 70 mientras el sensor no daba datos.');
    const medal = t <= r[2].time ? 3 : t <= r[1].time ? 2 : t <= r[0].time ? 1 : 0, old = save.best[m.id], first = !old, rec = !old || t < old.t;
    c.rec.push(+P.x.toFixed(1), +P.y.toFixed(1));
    if (rec) save.best[m.id] = { t: +t.toFixed(2), track: c.rec, medal: Math.max(medal, old ? old.medal : 0) };
    let n = TYPE[m.type][2] + [0, 30, 60, 110][medal]; if (!first && !rec) n *= .4; const flow = rs.length > 2 && tir >= 80; if (flow) n *= 1.25; n = Math.round(n); const cr = Math.round(n / 2);
    if (m.type === 'puerto' && rs.length && tir === 100) challenge('puertos', 1);
    ride.missions++; endMission(); A.beep('ok'); xp(n, cr); store();
    const rows = [...r.map(q => [q.name, q.time]), ...(old ? [['Tu fantasma', old.t]] : []), ['Tú', t]].sort((a, b) => a[1] - b[1]);
    result(m, `<h2>${medal ? 'Medalla de ' + MEDAL[medal] : 'Completada'}${rec && !first ? ' · récord' : ''}</h2><p class="big">${nf(t, 1)} s</p><ol>${rows.map(q => `<li${q[0] === 'Tú' ? ' class="me"' : ''}><span>${esc(q[0])}</span><b>${nf(q[1], 1)} s</b></li>`).join('')}</ol><p>+${n} XP · +${cr} créditos${flow ? ' · bonus por ir en rango' : ''}${rs.length ? ` · ${tir} % en rango` : ''}</p>`, m);
  }
  function result(m, html) { const e = $('result'); $('resBody').innerHTML = html; e.hidden = false; $('again').onclick = () => { e.hidden = true; startMission(m); }; $('resOk').onclick = () => { e.hidden = true; }; clearTimeout(result.h); result.h = setTimeout(() => { e.hidden = true; }, 14000); }
  function navTo(m) {
    const R = city.roads, a = R.nearestNode(P.x, P.y, 200), b = R.nearestNode(...m.start, 20), r = a >= 0 && b >= 0 && R.route(a, b); if (!r) { toast('No encuentro camino hasta ahí', 'bad'); return; }
    nav = { m, route: [[P.x, P.y], ...r], t: ride.t, prog: 0 }; W.setRoute(nav.route);
  }
  /* Avanza el punto de la ruta más cercano y devuelve lo que falta y hacia dónde girar */
  function along(o, route) {
    let b = o.prog, bd = 1e9; for (let i = o.prog; i < Math.min(route.length - 1, o.prog + 25); i++) { const [x1, y1] = route[i], dx = route[i + 1][0] - x1, dy = route[i + 1][1] - y1, l = dx * dx + dy * dy || 1, t = S.clamp(((P.x - x1) * dx + (P.y - y1) * dy) / l, 0, 1), d = Math.hypot(P.x - x1 - dx * t, P.y - y1 - dy * t); if (d < bd - .5) { bd = d; b = i; o.f = t; } }
    if (bd < 40) o.prog = b; o.off = bd;
    let left = hist(route[o.prog], route[o.prog + 1]) * (1 - (o.f || 0)), aim = null, turn = null, base = Math.atan2(route[o.prog + 1][0] - route[o.prog][0], route[o.prog + 1][1] - route[o.prog][1]);
    for (let i = o.prog + 1; i < route.length - 1; i++) { if (!aim && left > 12) aim = route[i]; const h = Math.atan2(route[i + 1][0] - route[i][0], route[i + 1][1] - route[i][1]), d = G.angDiff(h, base); if (!turn && Math.abs(d) > .6 && left < 260) turn = [left, d]; if (Math.abs(d) < .35) base = h; left += hist(route[i], route[i + 1]); }
    o.left = left; o.aim = aim || route[route.length - 1]; o.turn = turn; return o;
  }

  // ---------- Comida ----------
  function eat(id) {
    const i = pockets.indexOf(id); if (i < 0) return; pockets.splice(i, 1); const f = S.FOODS[id]; body.eat(id); ride.foods.push({ id, km: ride.km, t: body.t });
    A.beep('food'); toast(`Apuntado: ${f.name} · ${f.g} g de hidratos · ${f.hint}`, 'ok'); drawPockets(); closeFood();
  }
  function drawPockets() {
    $('pockets').innerHTML = Array.from({ length: POCKETS }, (_, i) => `<i style="${pockets[i] ? 'background:' + S.FOODS[pockets[i]].col : ''}"></i>`).join('');
    const ids = Object.keys(SHOPS).flatMap(k => SHOPS[k]).filter((v, i, a) => a.indexOf(v) === i), order = ['gel', 'gominolas', 'platano', 'barrita', 'bocadillo'].filter(i => ids.includes(i));
    $('foodList').innerHTML = order.map((id, i) => { const f = S.FOODS[id], n = pockets.filter(p => p === id).length; return `<button data-food="${id}" ${n ? '' : 'disabled'}><kbd>${i + 1}</kbd><i style="background:${f.col}"></i><b>${f.name}</b><small>${f.hint}</small><em>×${n}</em></button>`; }).join('');
  }
  const closeFood = () => { $('food').hidden = true; }, toggleFood = () => { $('result').hidden = true; $('food').hidden = !$('food').hidden; };

  // ---------- Avisos del GPS ----------
  const ready = (k, sec) => { if (ride.t - (alertT[k] ?? -1e9) < sec) return false; alertT[k] = ride.t; return true; };
  function onReading(r) {
    r.km = ride.km; ride.read.push(r); const v = r.v, s = body.slope(), u = S.show(v, save.set.unit);
    if (v < S.VLOW) { if (ready('vlow', 11)) gpsAlert(`MUY BAJA · ${u} · COME YA`, 'low', 'vlow', 7); }
    else if (v < S.LOW) { if (ready('low', 16)) gpsAlert(`BAJA · ${u} · COME`, 'low', 'low', 6); }
    else if (v < 115 && s < -.9 && v + s * 15 < S.LOW) { if (ready('fall', 22)) gpsAlert(`BAJANDO · ${S.show(70, save.set.unit)} en ~${Math.max(1, Math.round((v - 70) / -s))} min`, 'warn', 'falling', 6); }
    else if (v > S.HIGH && ready('high', 40)) gpsAlert(`ALTA · ${u}`, 'high', 'high', 5);
    if (v < S.LOW) ride.low = true; if (!ride.low) challenge('dosh', Math.floor(body.t), true);
    drawGraph();
  }

  // ---------- Compañeros de ruta ----------
  class Bot {
    constructor() { const r = Math.random; this.rider = new Rider({ frame: [CY, MG, LI, AM][r() * 4 | 0], wheels: [CY, MG, LI][r() * 3 | 0], jersey: ['#1d6bff', '#e0b020', '#17a56b', '#c8322b', '#d8d8ee'][r() * 5 | 0], helmet: [CY, AM, LI][r() * 3 | 0] }); this.v = 7.6 + r() * 2.6; this.d = 0; this.crank = 0; this.lane = 1 + r() * .8; W.add(this.rider.obj); this.spawn(); }
    spawn() {
      const R = this.net = { nodes: city.roads.nodes, adj: city.roads.adj }; let best = -1, bs = 1e9;
      for (let k = 0; k < 400; k++) { const i = Math.random() * R.nodes.length | 0, dx = R.nodes[i][0] - P.x, dy = R.nodes[i][1] - P.y, d = Math.hypot(dx, dy), s = Math.abs(d - 120) - (dx * Math.sin(P.heading) + dy * Math.cos(P.heading)) * .3; if (d > 45 && R.adj[i].length > 1 && s < bs) { bs = s; best = i; } }
      if (best < 0) best = 0; this.a = best; this.b = (R.adj[best][0] || [best])[0]; this.s = 0; [this.x, this.y] = R.nodes[best]; this.heading = this.dir();
    }
    dir() { const a = this.net.nodes[this.a], b = this.net.nodes[this.b]; return Math.atan2(b[0] - a[0], b[1] - a[1]); }
    step(dt) {
      if (Math.hypot(this.x - P.x, this.y - P.y) > 380) this.spawn();
      const N = this.net.nodes; this.s += this.v * dt; let L = hist(N[this.a], N[this.b]), g = 0;
      while (this.s >= L && g++ < 20) { // en cada cruce sigue lo más recto posible
        this.s -= L; const h = this.dir(), from = this.a; this.a = this.b; let b = from, bs = 9;
        for (const [n] of this.net.adj[this.a]) { if (n === from) continue; const p = N[n], q = N[this.a], s = Math.abs(G.angDiff(Math.atan2(p[0] - q[0], p[1] - q[1]), h)) + Math.random() * .5; if (s < bs) { bs = s; b = n; } }
        this.b = b; L = hist(N[this.a], N[this.b]); if (!L) break;
      }
      const h = this.dir(), f = L ? Math.min(1, this.s / L) : 0, a = N[this.a], b = N[this.b], tx = a[0] + (b[0] - a[0]) * f + Math.cos(h) * this.lane, ty = a[1] + (b[1] - a[1]) * f - Math.sin(h) * this.lane, k = Math.min(1, dt * 5);
      this.x += (tx - this.x) * k; this.y += (ty - this.y) * k; this.heading += G.angDiff(h, this.heading) * Math.min(1, dt * 5); this.d += this.v * dt; this.crank += dt * 8.6; this.rider.set(this.x, this.y, this.heading, this.d, this.crank);
    }
  }

  // ---------- Un paso de juego ----------
  function update(dt) {
    const R = city.roads, frozen = cur && cur.t < 0, steer = (keys.KeyD || keys.ArrowRight || touch.right ? 1 : 0) - (keys.KeyA || keys.ArrowLeft || touch.left ? 1 : 0);
    const sprint = !!(keys.ShiftLeft || keys.ShiftRight || touch.sprint), inp = { pedal: !frozen && !!(keys.KeyW || keys.ArrowUp || touch.pedal || sprint), brake: frozen || !!(keys.KeyS || keys.ArrowDown || touch.brake), sprint: !frozen && sprint && !(keys.KeyS || keys.ArrowDown || touch.brake) };
    ride.t += dt; const eff = P.eff = S.effects(body); near = R.nearest(P.x, P.y, 30, P.heading);
    P.surface = !near || near.d > near.seg.w / 2 + 3.5 ? 'campo' : near.d > near.seg.w / 2 + .5 ? 'acera' : 'calle';

    // dirección: giras tú; si sueltas, la bici sigue la calle
    const max = Math.min(2.4, 13 / Math.max(P.v, 3)), h0 = P.heading;
    if (!frozen) {
      if (steer) P.heading += steer * max * Math.min(1, .35 + P.v / 4) * dt;
      else if (near && near.d < near.seg.w / 2 + 8 && P.v > .5) {
        const la = 3 + P.v * .55, n = R.nearest(P.x + Math.sin(P.heading) * la, P.y + Math.cos(P.heading) * la, 14, P.heading);
        if (n) { const o = Math.min(n.seg.w / 4, 1.9), d = G.angDiff(Math.atan2(n.x + Math.cos(n.dir) * o - P.x, n.y - Math.sin(n.dir) * o - P.y), P.heading); if (Math.abs(d) < 1.25) P.heading += S.clamp(d * 3.6, -max, max) * dt; }
      }
    }
    const rate = G.angDiff(P.heading, h0) / dt; P.lean += (S.clamp(rate * P.v * .075, -.55, .55) - P.lean) * Math.min(1, dt * 7);

    // rebufo: detrás de otro ciclista, cerca y en la misma dirección
    let dr = 0; const others = [...bots, ...(cur && !frozen ? cur.ghosts : []), ...(window.Net ? Net.others.values() : [])], sn = Math.sin(P.heading), cs = Math.cos(P.heading);
    for (const o of others) { const dx = o.x - P.x, dy = o.y - P.y, f = dx * sn + dy * cs, l = Math.abs(dx * cs - dy * sn); if (f > .8 && f < 12 && l < 1.7 && Math.abs(G.angDiff(o.heading, P.heading)) < .6) dr = Math.max(dr, 1 - Math.max(0, f - 2.5) / 9.5); }
    if (eff.flow) dr = Math.min(1.15, dr * 1.2); P.draft += (dr - P.draft) * Math.min(1, dt * 3);

    const g = cur && cur.m.virtual && cur.off < 25 ? cur.m.virtual : city.dem.grade(P.x, P.y, P.heading); P.grade += (g - P.grade) * Math.min(1, dt * 1.5);
    bike.step(dt, inp, P.grade, P.surface, P.draft, eff); P.v = bike.v;
    const ds = P.v * dt, nx = P.x + Math.sin(P.heading) * ds, ny = P.y + Math.cos(P.heading) * ds;
    const free = (x, y) => { const q = R.nearest(x, y, 12); return q && q.d < q.seg.w / 2 + .4 || !city.inBuilding(x, y) && !city.inWater(x, y); }; // por las calles siempre se pasa (arcos, puentes, túneles)
    if (free(nx, ny) || !free(P.x, P.y)) { P.x = nx; P.y = ny; }
    else { if (free(nx, P.y)) P.x = nx; else if (free(P.x, ny)) P.y = ny;
      if (bike.v > 5 && ready('hit', 1)) A.beep('bad'); if (bike.v > 2.5) bike.v += (2.5 - bike.v) * Math.min(1, dt * 5);
      if (near) { const k = Math.min(1, dt * 2 / Math.max(near.d, .1)), x = P.x + (near.x - P.x) * k, y = P.y + (near.y - P.y) * k; P.x = x; P.y = y; P.heading += S.clamp(G.angDiff(near.dir, P.heading), -2 * dt, 2 * dt); } // la pared te devuelve a la calle
    }
    P.dist += ds; ride.km += ds / 1000; if (P.grade > .004) ride.asc += P.grade * ds; if (cur && cur.m.virtual) ride.virt += P.grade * ds; P.crank += bike.cad / 60 * Math.PI * 2 * dt * (inp.pedal ? 1 : 0);
    if (ride.km - ride.prof[ride.prof.length - 1][0] > .02) ride.prof.push([ride.km, city.dem.at(P.x, P.y) + ride.virt]);
    if (P.draft > .5 && P.v > 4) challenge('rueda', ds / 1000);

    // cuerpo
    const wasFail = body.failing, rd = body.step(dt, bike.watts); if (rd) onReading(rd);
    if (body.failing) { if (body.g < 70 || body.g > 180) ride.failOk = false; if (cur && body.g < 70) cur.lowReal = true; }
    else if (wasFail) { gpsAlert('SENSOR DE VUELTA', 'ok', 'pick', 4); if (ride.failOk && !ride.repaired) challenge('sensor', 1); ride.nextFail = ride.t + 240 + Math.random() * 240; }
    if (!body.failing && !cur && ride.t > ride.nextFail) { body.fail(11 + Math.random() * 5); ride.failOk = true; ride.repaired = false; gpsAlert('SIN DATOS DEL SENSOR', 'nodata', 'nodata', 6); toast('El sensor ha fallado. Guíate por lo que has comido y lo fuerte que vas, o pasa por una farmacia.'); }
    if (eff.stop) { ride.stopT += dt; if (ride.stopT > 7 && !body.foods.some(f => body.t - f.t0 < 8)) { if (!pockets.length) { body.eat('zumo'); ride.foods.push({ id: 'zumo', km: ride.km, t: body.t }); toast('Un vecino te ha visto parado y te trae un zumo. Espera a que haga efecto.', 'ok'); A.beep('food'); } ride.stopT = 0; } } else ride.stopT = 0;
    if (eff.flow && P.v > 3) ride.flow += dt; const grp = window.Net ? Net.group : 0; P.xpAcc = (P.xpAcc || 0) + ds * .035 * (eff.flow ? 1.5 : 1) * (grp > 1 ? 1.25 : 1); if (P.xpAcc >= 5) { xp(Math.floor(P.xpAcc)); P.xpAcc %= 1; }

    for (const b of bots) b.step(dt);
    pickups(); mission(dt);
    if (window.Net) Net.tick(dt, P);

    // carga la ciudad según avanzas
    const tk = G.tileOf(W.proj, P.x, P.y).join(); if (tk !== city.lastTile) { const c = city; c.lastTile = tk; c.busy = true; c.ensure(P.x, P.y, 1).then(b => { c.busy = false; if (b) c.lastTile = ''; }); }
    const ai = Math.round(P.x / 2400), aj = Math.round(P.y / 2400); if (!cur && !areas.has(ai + ',' + aj) && !city.busy) genArea(ai, aj);
  }
  function pickups() {
    for (const s of shops) {
      const d = Math.hypot(s.x - P.x, s.y - P.y);
      if (d < 420 && !s.obj) { s.obj = W.shop(s.kind); s.obj.position.set(s.x, s.y, 0); } else if (d > 470 && s.obj) { W.remove(s.obj); s.obj = null; }
      if (s.obj) s.obj.visible = ride.t > s.cd || d > 60;
      if (d < 9 && ride.t > s.cd) {
        if (s.kind === 'farmacia' && body.failing && !(cur && cur.m.type === 'ciegas')) { ride.repaired = true; body.failUntil = body.t; toast('Farmacia: sensor nuevo puesto', 'ok'); }
        const got = SHOPS[s.kind].slice(0, POCKETS - pockets.length); if (!got.length) { if (ready('full', 8)) toast('Bolsillos llenos'); continue; }
        pockets.push(...got); s.cd = ride.t + 75; A.beep('pick'); toast('Al bolsillo: ' + got.map(i => S.FOODS[i].name).join(' + ')); drawPockets();
      }
    }
    for (const s of drops) {
      const d = Math.hypot(s.x - P.x, s.y - P.y); if (d < 300 && !s.obj) { s.obj = W.drop(); s.obj.position.set(s.x, s.y, 0); } else if (d > 340 && s.obj) { W.remove(s.obj); s.obj = null; }
      if (d < 4.5) { W.remove(s.obj); s.got = true; save.found.push(s.id); ride.drops++; A.beep('ok'); toast('¡Gota escondida! +60 XP · +40 créditos', 'ok'); xp(60, 40); challenge('gotas', save.found.length, true); store(); }
    }
    if (drops.some(s => s.got)) drops = drops.filter(s => !s.got);
  }
  function mission(dt) {
    P.offer = null;
    for (const m of missions) {
      const d = hist(m.start, [P.x, P.y]), on = !cur && d < 1100;
      if (on && !m.obj) { m.obj = W.beacon(TYPE[m.type][0], TYPE[m.type][1]); m.obj.position.set(...m.start, 0); } else if (!on && m.obj) { W.remove(m.obj); m.obj = null; }
      if (!cur && d < 13 && (!P.offer || d < P.offer.d)) P.offer = { m, d };
    }
    if (cur) {
      const c = cur, m = c.m; c.t += dt;
      if (!c.end) { c.end = W.beacon('#ffffff', 'META'); c.end.position.set(...m.end, 0); c.ghosts.push({ rider: { obj: c.end }, meta: true }); }
      if (c.t < 0) { const k = Math.ceil(-c.t); if (k < c.beep) { c.beep = k; A.beep('count'); } return; }
      if (c.beep) { c.beep = 0; A.beep('go'); }
      for (const g of c.ghosts) if (!g.meta) { ghostAt(g.track, c.t, g); g.rider.set(g.x, g.y, g.heading, g.d, g.d * 1.15); }
      if (c.rec.length / 4 < c.t) c.rec.push(+P.x.toFixed(1), +P.y.toFixed(1)); // x,y cada 0,5 s: 4 números por segundo
      along(c, m.route); if (body.g < 70) c.lowReal = true;
      if (hist(m.end, [P.x, P.y]) < 13 && c.t > 5) return finish();
      if (c.limit && c.t > c.limit) return fail('Se acabó el tiempo del reparto.');
      if (c.t > 1200) return fail('Demasiado tiempo. Otro día será.');
    } else if (nav) {
      along(nav, nav.route); if (nav.off > 60 && ride.t - nav.t > 4) navTo(nav.m); if (nav && hist(nav.m.start, [P.x, P.y]) < 13) { nav = null; W.setRoute(null); }
    }
  }

  // ---------- Dibujo ----------
  function render(dt) {
    const e = P.eff || S.effects(body), shake = save.set.shake ? e.blur : 0, t = performance.now() / 1000;
    cam.heading += G.angDiff(P.heading, cam.heading) * Math.min(1, dt * 3.2);
    const sp = bike.watts > 450; cam.fov += ((sp ? 60 : 52) - cam.fov) * Math.min(1, dt * 2.5);
    let want = 6.4 + P.v * .07; const h = cam.heading; for (; want > 2.6; want -= .9) if (!city.inBuilding(P.x - Math.sin(h) * want, P.y - Math.cos(h) * want)) break;
    cam.d += (want - cam.d) * Math.min(1, dt * (want < cam.d ? 8 : 2));
    cam.height += (2.75 - S.clamp(P.grade * 9, -.8, 1.1) - cam.height) * Math.min(1, dt * 2); cam.down += (S.clamp(.17 - P.grade * .5, .1, .24) - cam.down) * Math.min(1, dt * 2); // cuesta arriba la cámara baja y mira hacia arriba
    const j = shake * .035, c = { x: P.x - Math.sin(h) * cam.d, y: P.y - Math.cos(h) * cam.d, heading: h + Math.sin(t * 2.1) * j, height: cam.height + Math.sin(t * 3.3) * j * 3, down: cam.down, fov: cam.fov };
    const r = P.rider; r.set(P.x, P.y, P.heading, P.dist, P.crank, P.lean, S.clamp(P.grade, -.12, .12)); const v = body.failing ? null : body.last; r.sensor.material.color.set(v ? S.color(v.v) : '#555a70');
    const n = W.q.bots; while (bots.length < n) bots.push(new Bot()); while (bots.length > n) W.remove(bots.pop().rider.obj);
    W.frame(dt, P, c, e.flow ? 1.12 : e.blur ? .75 : .9);
    const st = document.documentElement.style; st.setProperty('--low', e.blur.toFixed(2)); st.setProperty('--high', e.purple.toFixed(2)); document.body.classList.toggle('lowg', e.blur > .05); document.body.classList.toggle('flow', e.flow && P.v > 3);
    A.ride(dt, P.v, bike.cad, bike.watts > 20, e.blur, true);
  }
  let hudT = 0;
  function hud(dt) {
    hudT += dt; if (hudT < .12) return; hudT = 0;
    const u = save.set.unit, f = body.failing, r = body.last, v = r ? r.v : null, set = (i, t) => { const e = $(i); if (e.textContent !== t) e.textContent = t; };
    const gv = $('gVal'); set('gVal', f || v === null ? '---' : S.show(v, u)); gv.className = f || v === null ? 'none' : S.range(v); gv.style.setProperty('--c', f || v === null ? '#8a8fb0' : S.color(v)); set('gArr', f || v === null ? '' : body.arrow()); $('gArr').style.color = f || v === null ? '' : S.color(v);
    set('gState', f ? 'SIN DATOS' : v === null ? '' : { vlow: 'MUY BAJA', low: 'BAJA', ok: 'EN RANGO', high: 'ALTA' }[S.range(v)]); set('gAge', (u === 'mmol' ? 'mmol/L' : 'mg/dL') + (f && r ? ` · hace ${Math.round(body.t - r.t)} min` : ''));
    set('cW', String(Math.round(bike.watts))); set('cV', nf(P.v * 3.6, 1)); set('cH', String(Math.round(bike.hr))); set('cK', nf(ride.km, 2)); set('cA', String(Math.round(ride.asc))); set('cT', mmss(ride.t)); set('cG', nf(P.grade * 100, 1) + ' %'); set('cR', P.draft > .25 ? Math.round(P.draft * 100) + ' %' : '—');
    $('legs').style.width = bike.w * 100 + '%'; $('legs').style.background = bike.w > .4 ? LI : bike.w > .15 ? AM : '#ff3b3b';
    if (page === 1) { const a = ride.read.map(q => q.v), m = a.length ? a : [v || 0]; set('tTir', S.tir(ride.read) + ' %'); set('tMin', S.show(Math.min(...m), u)); set('tMax', S.show(Math.max(...m), u)); set('tAvg', S.show(m.reduce((x, y) => x + y, 0) / m.length, u)); $('insBar').style.width = body.ins * 100 + '%'; $('carbBar').style.width = Math.min(100, body.pending()) + '%'; }
    if (page === 2) drawMap();
    const l = S.level(save.xp), x0 = S.levelXp(l), x1 = S.levelXp(l + 1); set('lvl', 'NV ' + l); $('xpBar').style.width = (save.xp - x0) / (x1 - x0) * 100 + '%'; set('cred', save.cr + ' cr'); const st = P.surface === 'calle' && city.names.nearest(P.x, P.y, 14, P.heading); $('surf').className = P.surface === 'calle' ? 'st' : ''; set('surf', P.surface === 'calle' ? st ? st.seg.cls : '' : P.surface === 'acera' ? 'ACERA · más lento' : 'CAMPO · mucho más lento');
    const o = cur || nav, n = $('nav'); n.hidden = !o || (cur && cur.t < 0) || o.left === undefined;
    if (!n.hidden) { const a = o.off > 25 ? G.angDiff(Math.atan2(o.aim[0] - P.x, o.aim[1] - P.y), cam.heading) : o.turn ? o.turn[1] : 0; $('navArr').style.transform = `rotate(${a}rad)`; set('navTxt', o.off > 25 ? 'Vuelve a la ruta' : (o.turn ? `gira en ${Math.round(o.turn[0] / 5) * 5} m` : 'recto') + ` · quedan ${o.left > 950 ? nf(o.left / 1000, 1) + ' km' : Math.round(o.left / 10) * 10 + ' m'}`); }
    if (cur) { const c = cur; set('mTime', c.t < 0 ? '0:00' : mmss(c.t)); const b = save.best[c.m.id]; set('mGoal', c.limit ? 'límite ' + mmss(c.limit) : c.m.type === 'reto' ? 'sin salir de 70-180' : b ? 'tu récord ' + nf(b.t, 1) + ' s' : 'oro ' + nf(rivals(c.m)[2].time, 1) + ' s'); if (!c.online && c.ghosts.length) set('mPos', (1 + c.ghosts.filter(g => !g.meta && Math.hypot(g.x - c.m.end[0], g.y - c.m.end[1]) < hist([P.x, P.y], c.m.end)).length) + 'º'); }
    const cnt = cur && cur.t < .8; $('count').hidden = !cnt; if (cnt) set('count', cur.t < 0 ? String(Math.ceil(-cur.t)) : '¡YA!');
    const of = P.offer, pr = $('prompt'); pr.hidden = !of || !$('result').hidden; if (of && pr.dataset.id !== of.m.id) { const b = save.best[of.m.id]; pr.dataset.id = of.m.id; $('pBody').innerHTML = `<b style="color:${TYPE[of.m.type][0]}">${esc(of.m.name)}</b><span>${esc(of.m.desc)}</span><small>${nf(of.m.len / 1000, 2)} km · +${Math.round(of.m.gain)} m${b ? ` · récord ${nf(b.t, 1)} s${b.medal ? ' (' + MEDAL[b.medal] + ')' : ''}` : ''}</small>`; $('pRace').hidden = !(window.Net && Net.on); if (window.Net && Net.on) Net.askBoard(of.m.id); else $('board').textContent = ''; }
    $('stop').hidden = !(P.eff && P.eff.stop); if (P.eff && P.eff.stop) set('stopTxt', body.foods.some(q => body.t - q.t0 < 12) ? 'Has comido. Espera a que haga efecto…' : pockets.length ? 'Pulsa FOOD y come algo rápido' : 'No llevas nada. Alguien viene a ayudarte…');
  }
  function fit(c) { const d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (c.width !== w * d | 0 || c.height !== h * d | 0) { c.width = w * d; c.height = h * d; } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return [g, w, h]; }
  const MONO = '"JetBrains Mono",ui-monospace,monospace';
  /* Curva de glucosa con los colores de siempre; lo que pasa de 180 lleva relleno morado degradado */
  function curve(g, pts, y, gapX) {
    const y180 = y(180); g.save(); g.beginPath(); g.rect(0, 0, 4000, Math.max(0, y180)); g.clip(); const gr = g.createLinearGradient(0, y(300), 0, y180); gr.addColorStop(0, 'rgba(138,40,255,.75)'); gr.addColorStop(1, 'rgba(196,140,255,.12)'); g.fillStyle = gr;
    let open = false; g.beginPath(); pts.forEach((p, i) => { if (!open) { g.moveTo(p[0], y180); open = true; } g.lineTo(p[0], y(p[1])); if (!pts[i + 1] || pts[i + 1][2] - p[2] > gapX) { g.lineTo(p[0], y180); open = false; } }); g.fill(); g.restore();
    g.lineWidth = 2.6; g.lineCap = 'round'; for (let i = 1; i < pts.length; i++) { if (pts[i][2] - pts[i - 1][2] > gapX) continue; g.strokeStyle = S.color((pts[i][1] + pts[i - 1][1]) / 2); g.beginPath(); g.moveTo(pts[i - 1][0], y(pts[i - 1][1])); g.lineTo(pts[i][0], y(pts[i][1])); g.stroke(); }
  }
  function drawGraph() {
    const [g, w, h] = fit($('gGraph')); if (!w) return; const t1 = body.t, t0 = t1 - 30, rs = body.readings.filter(r => r.t >= t0), top = Math.max(240, ...rs.map(r => r.v + 15)), y = v => h - 4 - (v - 40) / (top - 40) * (h - 8), x = t => (t - t0) / 30 * (w - 8);
    g.fillStyle = 'rgba(61,255,139,.10)'; g.fillRect(0, y(180), w, y(70) - y(180)); g.strokeStyle = 'rgba(255,255,255,.22)'; g.setLineDash([3, 4]); g.lineWidth = 1; for (const v of [70, 180]) { g.beginPath(); g.moveTo(0, y(v)); g.lineTo(w, y(v)); g.stroke(); } g.setLineDash([]);
    g.font = `9px ${MONO}`; g.fillStyle = 'rgba(220,230,255,.6)'; g.fillText(S.show(180, save.set.unit), 3, y(180) - 3); g.fillText(S.show(70, save.set.unit), 3, y(70) + 10); g.textAlign = 'right'; g.fillText('30 min', w - 3, h - 4); g.textAlign = 'left';
    for (const f of ride.foods) if (f.t > t0) { g.fillStyle = S.FOODS[f.id].col; g.fillRect(x(f.t) - 1, 2, 2, h - 4); g.beginPath(); g.arc(x(f.t), 6, 3.5, 0, 7); g.fill(); }
    curve(g, rs.map(r => [x(r.t), r.v, r.t]), y, 2.5); const r = rs[rs.length - 1]; if (r) { g.fillStyle = S.color(r.v); g.beginPath(); g.arc(x(r.t), y(r.v), 4, 0, 7); g.fill(); }
  }
  function drawMap() {
    const [g, w, h] = fit($('gMap')); if (!w) return; const R = 260, k = w / 2 / R; g.save(); g.translate(w / 2, h * .62); g.scale(k, -k); g.rotate(P.heading); g.translate(-P.x, -P.y);
    g.lineCap = 'round'; for (const big of [0, 1]) { g.beginPath(); city.roads.near(P.x, P.y, R * 1.25, s => { if ((s.w >= 9) === !!big) { g.moveTo(s.x1, s.y1); g.lineTo(s.x2, s.y2); } }); g.strokeStyle = big ? 'rgba(255,43,214,.75)' : 'rgba(25,230,255,.45)'; g.lineWidth = (big ? 2.4 : 1.2) / k; g.stroke(); }
    const rt = cur ? cur.m.route : nav && nav.route; if (rt) { g.beginPath(); rt.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.strokeStyle = LI; g.lineWidth = 3 / k; g.stroke(); }
    const dot = (x, y, c, r = 3.4) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r / k, 0, 7); g.fill(); };
    for (const s of shops) if (Math.hypot(s.x - P.x, s.y - P.y) < R * 1.3) dot(s.x, s.y, s.kind === 'farmacia' ? '#3dff8b' : AM, 2.6); for (const o of bots) dot(o.x, o.y, '#8fa0c8', 2.2);
    if (!cur) for (const m of missions) dot(...m.start, TYPE[m.type][0], 5); if (window.Net) for (const o of Net.others.values()) dot(o.x, o.y, '#fff', 4); g.restore();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w / 2, h * .62 - 8); g.lineTo(w / 2 + 5.5, h * .62 + 6); g.lineTo(w / 2 - 5.5, h * .62 + 6); g.fill();
  }

  // ---------- Resumen ----------
  function endRide() {
    if (cur) endMission(); const rs = ride.read, v = rs.map(r => r.v), tir = S.tir(rs), u = save.set.unit, un = u === 'mmol' ? 'mmol/L' : 'mg/dL', k = {}; ride.foods.forEach(f => k[f.id] = (k[f.id] || 0) + 1);
    const bonus = Math.round(ride.km * 20 * tir / 100); xp(bonus, Math.round(bonus / 2)); save.rides.unshift({ d: new Date().toISOString().slice(0, 10), p: place.mine ? 'Mi zona' : place.name, km: +ride.km.toFixed(2), tir }); save.rides.length = Math.min(10, save.rides.length); store();
    $('sumTitle').textContent = `Salida por ${place.mine ? 'tu zona' : place.name}`;
    $('sumCells').innerHTML = [['Distancia', nf(ride.km, 2) + ' km'], ['Desnivel', Math.round(ride.asc) + ' m'], ['En rango', tir + ' %'], ['Tiempo', mmss(ride.t)], ['Mínima', v.length ? S.show(Math.min(...v), u) + ' ' + un : '—'], ['Máxima', v.length ? S.show(Math.max(...v), u) + ' ' + un : '—'], ['Reloj del cuerpo', Math.floor(body.t / 60) + ' h ' + String(Math.floor(body.t % 60)).padStart(2, '0')], ['Bonus', '+' + bonus + ' XP']].map(c => `<div><small>${c[0]}</small><b>${c[1]}</b></div>`).join('');
    $('sumFood').textContent = ride.foods.length ? 'Comiste: ' + Object.entries(k).map(([i, n]) => `${n} × ${S.FOODS[i].name}`).join(', ') + ` (${ride.foods.reduce((a, f) => a + S.FOODS[f.id].g, 0)} g de hidratos)` : 'No comiste nada en esta salida.';
    show('summary'); running = false; $('hud').hidden = true; drawSummary();
  }
  function drawSummary() {
    const [g, w, h] = fit($('sumChart')), L = 34, B = 22, rs = ride.read, km = Math.max(.05, ride.km), x = k => L + k / km * (w - L - 10), top = Math.max(240, ...rs.map(r => r.v + 20)), y = v => h - B - (v - 40) / (top - 40) * (h - B - 10);
    const e = ride.prof.map(p => p[1]), lo = Math.min(...e), hi = Math.max(lo + 25, ...e); g.fillStyle = 'rgba(160,175,230,.22)'; g.beginPath(); g.moveTo(x(0), h - B); ride.prof.forEach(p => g.lineTo(x(p[0]), h - B - 6 - (p[1] - lo) / (hi - lo) * (h - B) * .5)); g.lineTo(x(ride.prof[ride.prof.length - 1][0]), h - B); g.fill();
    g.fillStyle = 'rgba(61,255,139,.07)'; g.fillRect(L, y(180), w - L - 10, y(70) - y(180)); g.font = `11px ${MONO}`; g.lineWidth = 1; for (const v of [70, 180]) { g.setLineDash([4, 4]); g.strokeStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.moveTo(L, y(v)); g.lineTo(w - 10, y(v)); g.stroke(); g.setLineDash([]); g.fillStyle = '#c9d2f5'; g.textAlign = 'right'; g.fillText(S.show(v, save.set.unit), L - 5, y(v) + 4); }
    g.textAlign = 'center'; const st = [.1, .2, .5, 1, 2, 5, 10].find(s => km / s < 8) || 20; for (let k = 0; k <= km; k += st) { g.fillStyle = '#9aa5cf'; g.fillText(nf(k, st < 1 ? 1 : 0) + (k ? '' : ' km'), Math.max(L + 12, x(k)), h - 6); }
    for (const f of ride.foods) { const c = S.FOODS[f.id]; g.fillStyle = c.col; g.fillRect(x(f.km) - 1, 10, 2, h - B - 10); g.beginPath(); g.arc(x(f.km), 10, 5, 0, 7); g.fill(); }
    curve(g, rs.map(r => [x(r.km), r.v, r.t]), y, 3);
  }

  // ---------- Pantallas ----------
  const SCREENS = ['menu', 'pause', 'settings', 'missions', 'garage', 'summary', 'help', 'credits', 'online'];
  let back = 'menu';
  function show(id) {
    const open = SCREENS.find(s => !$(s).hidden); for (const s of SCREENS) $(s).hidden = s !== id; $('shade').hidden = !id; if (id && ['menu', 'pause', 'summary'].includes(id)) back = id; else if (id && !open) back = null;
    if (id) { closeFood(); for (const k in keys) keys[k] = false; for (const k in touch) touch[k] = false; document.querySelectorAll('#touch .on').forEach(e => e.classList.remove('on')); ({ missions: drawMissions, garage: drawGarage, settings: drawSettings, menu: drawMenu, online: drawOnline }[id] || (() => { }))(); const f = $(id).querySelector('button,input,select'); if (f) f.focus({ preventScroll: true }); }
    document.body.classList.toggle('paused', !!id); if (running) A.suspend(!!id && !['garage', 'settings'].includes(id));
  }
  const paused = () => SCREENS.some(s => !$(s).hidden), closeScreen = () => { if (back && !(running && back === 'menu')) show(back); else if (running) show(null); else show('menu'); };
  function drawMenu() {
    const l = S.level(save.xp); $('menuStat').textContent = `Nivel ${l} · ${save.xp} XP · ${save.cr} créditos · ${save.found.length} gotas`; $('cont').hidden = !save.last; if (save.last) $('cont').textContent = 'Seguir en ' + save.last.name;
    $('places').innerHTML = PLACES.map(p => `<button data-place="${p.id}"><b>${p.name}</b><small>${p.sub}</small></button>`).join('');
    $('chall').innerHTML = Object.entries(CHALL).map(([k, [n, g]]) => { const v = save.ch[k] || 0; return `<li class="${v >= g ? 'done' : ''}"><span>${n}</span><b>${v >= g ? 'hecho' : nf(v, k === 'rueda' ? 1 : 0) + ' / ' + g}</b></li>`; }).join('');
  }
  function drawMissions() {
    $('missList').innerHTML = missions.map((m, i) => [m, i, hist(m.start, [P.x, P.y])]).sort((a, b) => a[2] - b[2]).slice(0, 14).map(([m, i, d]) => { const b = save.best[m.id]; return `<button data-miss="${i}"><i style="background:${TYPE[m.type][0]}"></i><span><b>${esc(m.name)}</b><small>${esc(m.desc)} ${nf(m.len / 1000, 2)} km</small></span><em>${b && b.medal ? MEDAL[b.medal] : b ? 'hecha' : ''}<br>a ${Math.round(d / 10) * 10} m</em></button>`; }).join('') || '<p>Aún no hay misiones en esta zona.</p>';
    $('dropInfo').textContent = `Gotas escondidas por encontrar cerca: ${drops.length}`;
  }
  function drawGarage() {
    const l = S.level(save.xp); $('garStat').textContent = `Nivel ${l} · ${save.cr} créditos. Todo se gana jugando y nada te hace más rápido.`;
    $('garList').innerHTML = Object.entries(SHOP).map(([c, [n, its]]) => `<section><h3>${n}</h3>${its.map(i => { const own = !i[3] || (save.own[c] || []).includes(i[0]), on = save.look[c] === i[0], col = i[4].c || i[4][c]; return `<button data-cat="${c}" data-it="${i[0]}" class="${on ? 'sel' : ''}" ${!own && (l < i[2] || save.cr < i[3]) ? 'disabled' : ''}><i style="background:${col}"></i><b>${i[1]}</b><small>${on ? 'puesto' : own ? 'poner' : l < i[2] ? 'nivel ' + i[2] : i[3] + ' créditos'}</small></button>`; }).join('')}</section>`).join('');
  }
  function applySkin() { document.documentElement.style.setProperty('--skin', item('skin', save.look.skin)[4].c); }
  function drawSettings() { $('sQ').value = save.set.q; $('sU').value = save.set.unit; $('sM').value = save.set.music; $('sS').value = save.set.sfx; $('sK').checked = save.set.shake; }
  function drawOnline() { $('oName').value = save.set.name; $('oSrv').value = save.set.server; window.Net && Net.status(); }
  function setQuality(q) { quality = q; if (W) { W.setQuality(q); } document.body.dataset.q = q; }

  // ---------- Bucle ----------
  let last = 0, saveT = 0, fpsT = 0, fpsN = 0; let hzN = 0, hzT = performance.now(); const perf = { fps: 0, hz: 0 };
  function loop(ts) {
    requestAnimationFrame(loop); const dt = Math.min(.05, (ts - last) / 1000 || .016); const real = (ts - last) / 1000; last = ts;
    if (++hzN === 30) { perf.hz = Math.max(perf.hz, 30000 / (ts - hzT)); hzN = 0; hzT = ts; } // lo que da la pantalla, medido desde el menú: en una de 30 Hz, 30 fps es ir bien
    if (!running || !W || paused()) { fpsT = fpsN = 0; return; }
    update(dt); render(dt); hud(dt);
    if ((saveT += dt) > 10) { saveT = 0; store(); }
    if (real < .5) { fpsT += real; fpsN++; } if (fpsT > 5) { perf.fps = fpsN / fpsT; fpsT = fpsN = 0; if (save.set.q === 'auto' && perf.fps < Math.min(38, perf.hz * .75) && quality !== 'baja' && !W.queue.length) { setQuality(quality === 'alta' ? 'media' : 'baja'); toast('Calidad gráfica bajada a «' + quality + '» para que vaya fluido'); } }
  }

  // ---------- Controles ----------
  addEventListener('keydown', e => {
    if (e.target.matches('input,select,textarea')) { if (e.code === 'Escape') e.target.blur(); return; }
    if (paused()) { if (e.code === 'Escape' && !e.repeat && (running || $('menu').hidden) && $('summary').hidden) closeScreen(); return; }
    if (!running) return; if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (e.ctrlKey || e.metaKey || e.altKey) return;
    keys[e.code] = true; if (e.repeat) return;
    const d = /^(?:Digit|Numpad)([1-6])$/.exec(e.code);
    if (d && window.Net && !$('phrases').hidden) return Net.say(+d[1] - 1);
    if (d) { const b = $('foodList').children[+d[1] - 1]; if (b && !b.disabled) eat(b.dataset.food); return; }
    ({ Tab: nextPage, KeyF: toggleFood, Escape: () => $('food').hidden ? show('pause') : closeFood(), KeyP: () => show('pause'), KeyM: () => show('missions'), KeyE: accept, KeyX: () => { if (cur) { endMission(); toast('Misión abandonada'); } else if (nav) { nav = null; W.setRoute(null); } }, KeyR: reset, KeyT: () => window.Net && Net.on && ($('phrases').hidden = !$('phrases').hidden) }[e.code] || (() => { }))();
  });
  addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { store(); if (running && !paused()) show('pause'); } }); addEventListener('pagehide', store);
  const nextPage = () => { page = (page + 1) % 3; document.querySelectorAll('#gps .pg').forEach((e, i) => { e.hidden = i !== page; }); document.querySelectorAll('#dots i').forEach((e, i) => e.classList.toggle('on', i === page)); hudT = 1; };
  const accept = () => { if (!$('result').hidden) { $('result').hidden = true; return; } if (P.offer && !cur) startMission(P.offer.m); };
  function reset() { if (cur && cur.t < 0) return; const n = city.roads.nearest(P.x, P.y, 300); if (!n) return; const turn = n.d < 4; P.x = n.x; P.y = n.y; P.heading = turn ? P.heading + Math.PI : n.dir; if (turn && Math.abs(G.angDiff(n.dir, P.heading)) > Math.PI / 2) P.heading = n.dir + Math.PI; else if (turn) P.heading = n.dir; P.v = bike.v = 0; cam.heading = P.heading; if (window.Net) Net.warped = true; }
  document.querySelectorAll('#touch [data-t]').forEach(b => {
    const k = b.dataset.t; let t0 = 0, latched = false; const on = v => { touch[k] = v; b.classList.toggle('on', v); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) { } latched = touch[k] && k === 'pedal'; t0 = e.timeStamp; on(true); });
    // en el móvil, un toque corto en PEDAL lo deja fijo; otro toque lo suelta
    const up = e => { if (k === 'pedal' && e.type === 'pointerup' && e.timeStamp - t0 < 220 && !latched) return; on(false); }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('contextmenu', e => e.preventDefault());
  });
  if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch'); addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });

  document.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; A.start(); if (!b.closest('#touch')) A.beep('click'); const d = b.dataset;
    if (d.show) show(d.show); else if (d.act === 'close') closeScreen(); else if (d.act === 'resume') show(null);
    else if (d.place) go(PLACES.find(p => p.id === d.place));
    else if (d.food) eat(d.food);
    else if (d.miss) { const m = missions[+d.miss]; show(null); if (cur) endMission(); navTo(m); if (nav) toast('Ruta marcada en verde lima'); }
    else if (d.cat) { const [, , , cost] = item(d.cat, d.it), o = save.own[d.cat] || (save.own[d.cat] = []); if (cost && !o.includes(d.it)) { if (save.cr < cost) return; save.cr -= cost; o.push(d.it); } save.look[d.cat] = d.it; store(); applySkin(); drawGarage(); if (W && P.rider) { W.remove(P.rider.obj); P.rider = new Rider(lookProps()); W.add(P.rider.obj); P.rider.set(P.x, P.y, P.heading, 0, 0); W.trail.material.uniforms.c.value.set(item('trail', save.look.trail)[4].c); } }
    else if (d.act === 'cont') go(PLACES.find(p => p.id === save.last.id) || Object.assign({}, save.last));
    else if (d.act === 'end') endRide();
    else if (d.act === 'home') { running = false; $('hud').hidden = true; show('menu'); }
    else if (d.act === 'food') toggleFood(); else if (d.act === 'page') nextPage(); else if (d.act === 'accept') accept(); else if (d.act === 'reset') reset();
    else if (d.act === 'race') { if (P.offer) Net.race(P.offer.m.id); }
    else if (d.act === 'abandon') { if (cur) { endMission(); toast('Misión abandonada'); } show(null); }
    else if (d.act === 'retry') { $('load').hidden = true; show('menu'); }
    else if (d.act === 'here') { // opcional: la posición solo se usa en esta página y no se guarda ni se envía al servidor del juego
      if (!navigator.geolocation) return toast('Tu navegador no da la posición', 'bad'); $('hereTxt').textContent = 'Esperando tu permiso…';
      navigator.geolocation.getCurrentPosition(p => { $('hereTxt').textContent = ''; go({ id: 'aqui', name: 'tu zona', mine: true, ll: [p.coords.longitude, p.coords.latitude] }); }, () => { $('hereTxt').textContent = 'Sin permiso no pasa nada: elige una ciudad.'; }, { timeout: 15000 });
    }
  });
  $('search').addEventListener('submit', async e => {
    e.preventDefault(); const q = $('q').value.trim(); if (!q) return; const o = $('found'); o.textContent = 'Buscando…';
    try { const r = await (await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&accept-language=es&q=' + encodeURIComponent(q))).json(); const seen = new Set(), l = r.sort((a, b) => (b.category === 'place') - (a.category === 'place')).filter(p => { const k = p.display_name.split(',')[0] + Math.round(p.lat * 4) + Math.round(p.lon * 4); return !seen.has(k) && seen.add(k); }).slice(0, 4); // primero los puntos de ciudad: el centro de un término municipal puede caer en el monte
      o.replaceChildren(...l.map(p => { const b = document.createElement('button'), n = p.display_name.split(',').slice(0, 3).join(','); b.type = 'button'; b.textContent = n; b.onclick = () => go({ id: 'b' + (+p.lon).toFixed(4) + '_' + (+p.lat).toFixed(4), name: n.split(',')[0], ll: [+p.lon, +p.lat] }); return b; })); if (!r.length) o.textContent = 'No encuentro ese sitio.'; } catch (_) { o.textContent = 'La búsqueda no responde. Prueba una ciudad de la lista.'; }
  });
  $('sQ').onchange = e => { save.set.q = e.target.value; if (e.target.value !== 'auto') setQuality(e.target.value); store(); }; $('sU').onchange = e => { save.set.unit = e.target.value; store(); if (running) drawGraph(); };
  for (const [i, k] of [['sM', 'music'], ['sS', 'sfx']]) $(i).oninput = e => { save.set[k] = A.vol[k] = +e.target.value; A.setVol(); store(); }; $('sK').onchange = e => { save.set.shake = e.target.checked; store(); };
  $('wipe').onclick = () => { if (confirm('¿Borrar todo tu progreso en este navegador? No se puede deshacer.')) { save = JSON.parse(JSON.stringify(DEF)); store(); applySkin(); show('menu'); } };
  addEventListener('resize', () => { if (running && W) drawGraph(); if (!$('summary').hidden && ride) drawSummary(); });

  try { if (matchMedia('(prefers-reduced-motion: reduce)').matches && !localStorage.getItem(KEY)) save.set.shake = false; } catch (_) { save.set.shake = false; } // sin permiso para guardar, localStorage da error solo con leerlo
  A.vol.music = save.set.music; A.vol.sfx = save.set.sfx; applySkin(); show('menu'); requestAnimationFrame(loop);

  // Lo que usan el modo online y las pruebas
  window.NG = { P, keys, perf, esc, toast, go, update, startMission, missionFromId, eat, endRide, navTo, show, setQuality, get W() { return W; }, get body() { return body; }, get bike() { return bike; }, get ride() { return ride; }, get cur() { return cur; }, get nav() { return nav; }, get missions() { return missions; }, get shops() { return shops; }, get drops() { return drops; }, get pockets() { return pockets; }, get save() { return save; }, get place() { return place; }, get quality() { return quality; }, get running() { return running; }, store, along };
})();
