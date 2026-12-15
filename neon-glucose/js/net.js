/* Fase 2: conexión opcional con el servidor. Si no te conectas, aquí no pasa nada. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), PHRASES = ['¡Vamos!', 'Necesito comer', 'Rueda', 'Voy en rango', 'Bajando, aflojo', '¡Buena subida!'];
  const Net = window.Net = { on: false, others: new Map(), group: 0 };
  let ws = null, proj = null, place = null, acc = 0, lastCur = null, offer = null, txt = 'Sin conectar.';
  const send = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
  Net.status = t => { if (t) txt = t; $('oStat').textContent = txt; $('oGo').textContent = ws ? 'Desconectar' : 'Conectar'; };
  const drop = o => { if (window.NG.W && o.rider) window.NG.W.remove(o.rider.obj); };
  function close(t) { const w = ws; ws = null; Net.on = false; Net.group = 0; for (const o of Net.others.values()) drop(o); Net.others.clear(); $('phrases').hidden = true; if (w) w.close(); Net.status(t); }
  function connect() {
    const S = window.NG.save.set; S.name = $('oName').value.trim().slice(0, 16) || 'Ciclista'; S.server = $('oSrv').value.trim(); window.NG.store();
    if (place && place.mine) return Net.status('Estás rodando en tu zona real. El modo online no funciona ahí, para no enviar tu posición.');
    try { ws = new WebSocket(S.server); } catch (e) { ws = null; return Net.status('Esa dirección no vale. Ejemplo: ws://localhost:8080'); }
    const w = ws; Net.status('Conectando…');
    w.onopen = () => { if (w !== ws) return; Net.on = true; send({ t: 'hello', name: S.name }); Net.status('Conectado. Pulsa T durante la partida para hablar.'); };
    w.onclose = () => { if (w === ws) close(Net.on ? 'Se ha cortado la conexión.' : 'No hay servidor en esa dirección.'); };
    w.onmessage = e => { if (w === ws) got(JSON.parse(e.data)); };
  }
  function got(m) {
    const N = window.NG;
    if (m.t === 'snap') {
      if (!proj || !N.W) return; const seen = new Set();
      for (const [id, lng, lat, h, v, name] of m.p) {
        seen.add(id); const [x, y] = proj.toLocal(lng, lat); let o = Net.others.get(id);
        if (!o) { o = { x, y, heading: h, v, name, d: 0, crank: 0, rider: new Rider({ frame: '#ffffff', jersey: '#1d6bff' }) }; o.rider.obj.add(N.W.tag(name, '#ffffff')); N.W.add(o.rider.obj); Net.others.set(id, o); }
        o.tx = x; o.ty = y; o.th = h; o.v = v;
      }
      for (const [id, o] of Net.others) if (!seen.has(id)) { drop(o); Net.others.delete(id); }
    } else if (m.t === 'say') { const o = Net.others.get(m.id); if (PHRASES[m.i]) N.toast((o ? o.name : 'Tú') + ': ' + PHRASES[m.i]); }
    else if (m.t === 'group') { if (m.n > 1 && Net.group < 2) N.toast(`Grupeta de ${m.n}: +25 % de experiencia`, 'ok'); Net.group = m.n; }
    else if (m.t === 'fix') { const [x, y] = proj.toLocal(m.lng, m.lat); N.P.x = x; N.P.y = y; }
    else if (m.t === 'board') $('board').textContent = m.rows.length ? 'Esta semana: ' + m.rows.slice(0, 3).map((r, i) => `${i + 1}. ${r[0]} ${r[1].toFixed(1).replace('.', ',')} s`).join('  ') : 'Nadie lo ha corrido esta semana.';
    else if (m.t === 'race') { offer = m.id; N.toast(`${m.by} lanza una carrera en ${m.in} s. Pulsa J para apuntarte`, 'ok'); clearTimeout(Net.h); Net.h = setTimeout(() => { offer = null; }, m.in * 1000); }
    else if (m.t === 'go') { const q = N.missionFromId(m.id); if (q) N.startMission(q, true); }
    else if (m.t === 'place') N.toast(`${m.pos}º ${m.name} · ${m.time.toFixed(1).replace('.', ',')} s`, 'ok');
    else if (m.t === 'rank') N.toast(`Clasificación semanal: ${m.pos}º con ${m.time.toFixed(1).replace('.', ',')} s`, 'ok');
  }
  Net.zone = (pl, p) => { place = pl; proj = p; for (const o of Net.others.values()) drop(o); Net.others.clear(); if (ws && pl.mine) close('Desconectado: en tu zona real no se envía nada.'); else send({ t: 'warp' }); };
  Net.tick = (dt, P) => {
    if (!Net.on) return; const c = window.NG.cur;
    if (Net.warped) { Net.warped = false; send({ t: 'warp' }); }
    for (const o of Net.others.values()) { const k = Math.min(1, dt * 7), dx = o.tx - o.x, dy = o.ty - o.y; if (Math.hypot(dx, dy) > 40) { o.x = o.tx; o.y = o.ty; } else { o.x += dx * k; o.y += dy * k; } o.heading += Geo.angDiff(o.th, o.heading) * k; o.d += o.v * dt; o.crank += o.v > 1 ? dt * 8.5 : 0; o.rider.set(o.x, o.y, o.heading, o.d, o.crank); }
    if (c && c.t >= 0 && lastCur !== c) { lastCur = c; if (!c.online) { pos(P); send({ t: 'start', id: c.m.id }); } } else if (!c && lastCur) { pos(P); lastCur = null; }
    if ((acc += dt) > .125) { acc = 0; pos(P); }
  };
  const pos = P => { const [lng, lat] = proj.toLngLat(P.x, P.y); send({ t: 'pos', lng: +lng.toFixed(6), lat: +lat.toFixed(6), h: +(P.heading % 6.2832).toFixed(2), v: +P.v.toFixed(1) }); };
  Net.say = i => { send({ t: 'say', i }); $('phrases').hidden = true; };
  Net.askBoard = id => { $('board').textContent = ''; send({ t: 'board', id }); };
  Net.race = id => send({ t: 'race', id });
  addEventListener('keydown', e => { if (e.code === 'KeyJ' && offer && !e.target.matches('input')) { send({ t: 'join', id: offer }); offer = null; window.NG.toast('Apuntado. Espera en la salida', 'ok'); } });
  $('phrases').innerHTML = PHRASES.map((p, i) => `<button data-say="${i}"><kbd>${i + 1}</kbd> ${p}</button>`).join(''); $('phrases').onclick = e => { const b = e.target.closest('[data-say]'); if (b) Net.say(+b.dataset.say); };
  $('oGo').onclick = () => ws ? close('Desconectado.') : connect();
})();
