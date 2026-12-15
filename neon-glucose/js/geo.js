/* Mapa: proyección local en metros, lector de teselas vectoriales (MVT), red de calles y alturas. Sin DOM: se prueba con Node. */
(function (root) {
  'use strict';
  const EARTH = 40075016.686, Z = 14;
  const mercX = lng => (lng + 180) / 360;
  const mercY = lat => { const s = Math.sin(lat * Math.PI / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };

  // Metros locales (x este, y norte) respecto al centro de la zona.
  class Proj {
    constructor(lng, lat) {
      this.mx = mercX(lng); this.my = mercY(lat);
      this.k = EARTH * Math.cos(lat * Math.PI / 180); // metros por unidad mercator
    }
    fromMerc(mx, my) { return [(mx - this.mx) * this.k, (this.my - my) * this.k]; }
    toLocal(lng, lat) { return this.fromMerc(mercX(lng), mercY(lat)); }
    toMerc(x, y) { return [this.mx + x / this.k, this.my - y / this.k]; }
    toLngLat(x, y) {
      const [mx, my] = this.toMerc(x, y);
      return [mx * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * my))) * 180 / Math.PI];
    }
  }

  // ---------- Mapbox Vector Tile ----------
  const utf8 = new TextDecoder();
  class Pbf {
    constructor(b, pos = 0, end = b.length) { this.b = b; this.p = pos; this.end = end; }
    varint() {
      let r = 0, m = 1, c;
      do { c = this.b[this.p++]; r += (c & 127) * m; m *= 128; } while (c >= 128);
      return r;
    }
    sub() { const n = this.varint(), s = new Pbf(this.b, this.p, this.p + n); this.p += n; return s; }
    str() { const n = this.varint(), s = utf8.decode(this.b.subarray(this.p, this.p + n)); this.p += n; return s; }
    skip(w) { if (w === 0) this.varint(); else if (w === 1) this.p += 8; else if (w === 2) { const n = this.varint(); this.p += n; } else if (w === 5) this.p += 4; else throw new Error('pbf'); }
    num(w) {
      const d = new DataView(this.b.buffer, this.b.byteOffset + this.p);
      if (w === 5) { this.p += 4; return d.getFloat32(0, true); }
      this.p += 8; return d.getFloat64(0, true);
    }
    each(fn) { while (this.p < this.end) { const t = this.varint(); fn(t >> 3, t & 7); } }
  }
  const zig = n => n % 2 ? -(n + 1) / 2 : n / 2;

  function readGeometry(g, type) {
    const out = []; let x = 0, y = 0, cur = null;
    while (g.p < g.end) {
      const c = g.varint(), cmd = c & 7; let n = c >> 3;
      if (cmd === 7) continue; // cierre: los polígonos se tratan siempre como cerrados
      while (n--) {
        x += zig(g.varint()); y += zig(g.varint());
        if (cmd === 1 && (type !== 1 || !cur)) { cur = []; out.push(cur); }
        cur.push(x, y);
      }
    }
    return out;
  }

  function decodeTile(bytes, wanted) {
    const layers = {};
    const top = new Pbf(bytes);
    top.each((f, w) => {
      if (f !== 3) return top.skip(w);
      const L = top.sub(), keys = [], vals = [], feats = []; let name = '', extent = 4096;
      L.each((f2, w2) => {
        if (f2 === 1) name = L.str();
        else if (f2 === 2) feats.push(L.sub());
        else if (f2 === 3) keys.push(L.str());
        else if (f2 === 4) {
          const v = L.sub(); let val = null;
          v.each((t, vw) => {
            if (t === 1) val = v.str();
            else if (t === 2 || t === 3) val = v.num(vw);
            else if (t === 6) val = zig(v.varint());
            else if (t === 7) val = !!v.varint();
            else val = v.varint();
          });
          vals.push(val);
        } else if (f2 === 5) extent = L.varint();
        else L.skip(w2);
      });
      if (!wanted.includes(name)) return;
      layers[name] = feats.map(F => {
        const props = {}; let type = 0, geom = [];
        F.each((t, fw) => {
          if (t === 2) { const s = F.sub(); while (s.p < s.end) { const k = s.varint(); props[keys[k]] = vals[s.varint()]; } }
          else if (t === 3) type = F.varint();
          else if (t === 4) geom = F.sub();
          else F.skip(fw);
        });
        return { type, props, lines: readGeometry(geom, type) };
      });
      layers[name].extent = extent;
    });
    return layers;
  }

  // ---------- Utilidades de geometría ----------
  function ringArea(r) { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += (r[j] - r[i]) * (r[j + 1] + r[i + 1]); return a / 2; }
  function inRing(x, y, r) {
    let c = false;
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2)
      if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
    return c;
  }
  // Un polígono MVT puede traer varios exteriores, cada uno seguido de sus huecos.
  function groupRings(rings) {
    const polys = []; let sign = 0;
    for (const r of rings) {
      const a = ringArea(r); if (!a) continue;
      if (!sign) sign = Math.sign(a);
      if (Math.sign(a) === sign) polys.push([r]); else if (polys.length) polys[polys.length - 1].push(r);
    }
    return polys;
  }
  function hash(a, b = 0, c = 0) {
    let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  const angDiff = (a, b) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };

  const ROAD_W = { motorway: 15, trunk: 15, primary: 11, secondary: 11, tertiary: 9, minor: 7, busway: 7, service: 5, track: 4, path: 4 };
  const NO_RIDE = new Set(['steps', 'corridor', 'platform']);

  // De tesela a datos en metros locales.
  function tileToWorld(bytes, tx, ty, proj) {
    const L = decodeTile(bytes, ['building', 'transportation', 'transportation_name', 'water', 'poi']);
    const n = 2 ** Z;
    const conv = (line, ext) => {
      const o = new Array(line.length);
      for (let i = 0; i < line.length; i += 2) {
        const p = proj.fromMerc((tx + line[i] / ext) / n, (ty + line[i + 1] / ext) / n); o[i] = p[0]; o[i + 1] = p[1];
      }
      return o;
    };
    const t = { tx, ty, buildings: [], roads: [], names: [], water: [], pois: [] };
    const [x0, y1] = proj.fromMerc(tx / n, ty / n), [x1, y0] = proj.fromMerc((tx + 1) / n, (ty + 1) / n);
    Object.assign(t, { x0, y0, x1, y1 });
    for (const f of L.building || []) {
      if (f.props.hide_3d) continue;
      for (const poly of groupRings(f.lines)) {
        const rings = poly.map(r => conv(r, L.building.extent));
        const a = Math.abs(ringArea(rings[0])); if (a < 6) continue;
        const r = rings[0]; let cx = 0, cy = 0, bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
        for (let i = 0; i < r.length; i += 2) { cx += r[i]; cy += r[i + 1]; bx0 = Math.min(bx0, r[i]); bx1 = Math.max(bx1, r[i]); by0 = Math.min(by0, r[i + 1]); by1 = Math.max(by1, r[i + 1]); }
        cx /= r.length / 2; cy /= r.length / 2;
        // El mismo edificio sale en dos teselas vecinas: se queda con él la que contiene su centro.
        if (cx < x0 || cx >= x1 || cy < y0 || cy >= y1) if (bx0 > x0 && bx1 < x1 && by0 > y0 && by1 < y1) continue;
        const seed = hash(Math.round(cx), Math.round(cy));
        let h = f.props.render_height || 5;
        // 5 m es el valor por defecto de OpenMapTiles cuando OSM no sabe la altura: ahí se inventa una creíble.
        if (h <= 5) h = a < 60 ? 3 + seed * 3 : 6 + seed * seed * 16;
        t.buildings.push({ rings, h, base: f.props.render_min_height || 0, seed, cx, cy, bx0, by0, bx1, by1 });
      }
    }
    for (const f of L.transportation || []) {
      const c = f.props.class, w = ROAD_W[c];
      if (f.type !== 2 || !w || f.props.ramp && c === 'motorway' || NO_RIDE.has(f.props.subclass)) continue;
      for (const l of f.lines) if (l.length >= 4)
        t.roads.push({ pts: conv(l, L.transportation.extent), w: f.props.subclass === 'pedestrian' ? 6 : w, cls: c, lvl: f.props.brunnel || '' });
    }
    for (const f of L.transportation_name || []) { const n = f.props['name:es'] || f.props['name:latin'] || f.props.name; if (n && f.type === 2) for (const l of f.lines) t.names.push({ pts: conv(l, L.transportation_name.extent), w: 0, cls: n }); }
    for (const f of L.water || []) if (f.type === 3)
      for (const poly of groupRings(f.lines)) t.water.push(poly.map(r => conv(r, L.water.extent)));
    for (const f of L.poi || []) if (f.type === 1) {
      const p = conv(f.lines[0], L.poi.extent);
      if (p[0] >= x0 && p[0] < x1 && p[1] >= y0 && p[1] < y1) t.pois.push({ x: p[0], y: p[1], cls: f.props.class, sub: f.props.subclass, name: f.props['name:es'] || f.props['name:latin'] || f.props.name || '' });
    }
    return t;
  }

  // ---------- Red de calles ----------
  const CELL = 40, ck = (i, j) => i * 100003 + j;
  class Roads {
    constructor() { this.segs = []; this.grid = new Map(); this.dirty = true; this.version = 0; }
    add(roads) {
      for (const r of roads) for (let i = 0; i + 3 < r.pts.length; i += 2) {
        const [x1, y1, x2, y2] = [r.pts[i], r.pts[i + 1], r.pts[i + 2], r.pts[i + 3]];
        const len = Math.hypot(x2 - x1, y2 - y1); if (len < 0.01) continue;
        const id = this.segs.length, last = i + 5 >= r.pts.length;
        this.segs.push({ x1, y1, x2, y2, len, w: r.w, cls: r.cls, lvl: r.lvl, ends: (i === 0 ? 1 : 0) | (last ? 2 : 0) });
        const a = Math.floor(Math.min(x1, x2) / CELL), b = Math.floor(Math.max(x1, x2) / CELL), c = Math.floor(Math.min(y1, y2) / CELL), d = Math.floor(Math.max(y1, y2) / CELL);
        for (let p = a; p <= b; p++) for (let q = c; q <= d; q++) { const k = ck(p, q); let l = this.grid.get(k); if (!l) this.grid.set(k, l = []); l.push(id); }
      }
      this.dirty = true; this.version++;
    }
    near(x, y, r, fn) {
      const seen = new Set();
      for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((y - r) / CELL); j <= Math.floor((y + r) / CELL); j++)
        for (const id of this.grid.get(ck(i, j)) || []) if (!seen.has(id)) { seen.add(id); fn(this.segs[id], id); }
    }
    /* Calle más cercana. Con `heading`, prefiere la que va en el mismo sentido que tú. */
    nearest(x, y, r = 30, heading = null) {
      let best = null, bs = Infinity;
      this.near(x, y, r, s => {
        const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
        const t = Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / (s.len * s.len)));
        const px = s.x1 + t * dx, py = s.y1 + t * dy, d = Math.hypot(x - px, y - py);
        if (d > r) return;
        let dir = Math.atan2(dx, dy), score = d;
        if (heading !== null) {
          let a = angDiff(dir, heading); if (Math.abs(a) > Math.PI / 2) { dir += Math.PI; a = angDiff(dir, heading); }
          score = Math.max(0, d - s.w * 0.3) + Math.abs(a) * 9;
        }
        if (score < bs) { bs = score; best = { seg: s, x: px, y: py, d, dir, t }; }
      });
      return best;
    }
    build() {
      if (!this.dirty) return; this.dirty = false;
      const nodes = this.nodes = [], idx = new Map(), adj = this.adj = [];
      const node = (x, y) => { const k = Math.round(x * 4) + ':' + Math.round(y * 4); let i = idx.get(k); if (i === undefined) { i = nodes.length; idx.set(k, i); nodes.push([x, y]); adj.push([]); } return i; };
      const splits = this.segs.map(() => null), cut = (i, t, n) => (splits[i] || (splits[i] = [])).push([t, n]);
      const E = this.segs.map(s => [node(s.x1, s.y1), node(s.x2, s.y2)]);
      this.segs.forEach((s, i) => {
        // Puntas que tocan otra calle por el medio (cruces en T y cortes entre teselas)
        for (const bit of [1, 2]) if (s.ends & bit) {
          const x = bit === 1 ? s.x1 : s.x2, y = bit === 1 ? s.y1 : s.y2, n = E[i][bit - 1];
          this.near(x, y, 3, (o, j) => {
            if (j === i || E[j][0] === n || E[j][1] === n) return;
            const dx = o.x2 - o.x1, dy = o.y2 - o.y1, t = ((x - o.x1) * dx + (y - o.y1) * dy) / (o.len * o.len);
            if (t < -0.01 || t > 1.01) return;
            if (Math.hypot(o.x1 + t * dx - x, o.y1 + t * dy - y) < 2.5) cut(j, Math.max(0, Math.min(1, t)), n);
          });
        }
        // Cruces en X sin vértice común (al mismo nivel)
        this.near((s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2, s.len / 2 + 1, (o, j) => {
          if (j <= i || o.lvl !== s.lvl || E[i].includes(E[j][0]) || E[i].includes(E[j][1])) return;
          const ax = s.x2 - s.x1, ay = s.y2 - s.y1, bx = o.x2 - o.x1, by = o.y2 - o.y1, det = ax * by - ay * bx;
          if (Math.abs(det) < 1e-6) return;
          const cx = o.x1 - s.x1, cy = o.y1 - s.y1, t = (cx * by - cy * bx) / det, u = (cx * ay - cy * ax) / det;
          if (t <= 0 || t >= 1 || u <= 0 || u >= 1) return;
          const n = node(s.x1 + t * ax, s.y1 + t * ay); cut(i, t, n); cut(j, u, n);
        });
      });
      const COST = { motorway: 6, trunk: 2, path: 1.4, track: 1.4, service: 1.2 };
      this.segs.forEach((s, i) => {
        const l = (splits[i] || []).sort((a, b) => a[0] - b[0]); l.push([1, E[i][1]]);
        let prev = E[i][0];
        for (const [, n] of l) if (n !== prev) {
          const d = Math.hypot(nodes[n][0] - nodes[prev][0], nodes[n][1] - nodes[prev][1]), c = d * (COST[s.cls] || 1);
          adj[prev].push([n, d, c]); adj[n].push([prev, d, c]); prev = n;
        }
      });
    }
    nearestNode(x, y, r = 150, filter) {
      this.build(); let b = -1, bd = r;
      for (let i = 0; i < this.nodes.length; i++) { const d = Math.hypot(this.nodes[i][0] - x, this.nodes[i][1] - y); if (d < bd && this.adj[i].length && (!filter || filter(i))) { bd = d; b = i; } }
      return b;
    }
    /* Dijkstra. Devuelve metros recorridos y padre de cada nodo; para si llega a `to`. */
    explore(from, max = Infinity, to = -1) {
      this.build();
      const n = this.nodes.length, cost = new Float64Array(n).fill(Infinity), dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1);
      const h = [[0, from]]; cost[from] = dist[from] = 0;
      while (h.length) {
        const [c, u] = h[0], e = h.pop();
        if (h.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= h.length) break; if (k + 1 < h.length && h[k + 1][0] < h[k][0]) k++; if (h[k][0] >= e[0]) break; h[i] = h[k]; i = k; } h[i] = e; }
        if (c > cost[u]) continue;
        if (u === to) break;
        for (const [v, d, w] of this.adj[u]) {
          const nc = c + w; if (nc >= cost[v] || dist[u] + d > max) continue;
          cost[v] = nc; dist[v] = dist[u] + d; prev[v] = u;
          let i = h.length; h.push(null);
          while (i) { const p = (i - 1) >> 1; if (h[p][0] <= nc) break; h[i] = h[p]; i = p; } h[i] = [nc, v];
        }
      }
      return { dist, prev };
    }
    path(ex, to) { if (ex.dist[to] === Infinity) return null; const o = []; for (let i = to; i >= 0; i = ex.prev[i]) o.push(this.nodes[i]); return o.reverse(); }
    route(a, b) { const ex = this.explore(a, Infinity, b); return this.path(ex, b); }
  }

  const pathLen = p => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };

  // ---------- Alturas (Terrarium) ----------
  const DZ = 13;
  class Dem {
    constructor(proj, loadRGBA) { this.proj = proj; this.load = loadRGBA; this.tiles = new Map(); }
    tileAt(x, y) { const [mx, my] = this.proj.toMerc(x, y), n = 2 ** DZ; return [mx * n, my * n]; }
    ensure(x, y, r) {
      const jobs = [], [a, b] = this.tileAt(x - r, y + r), [c, d] = this.tileAt(x + r, y - r);
      for (let i = Math.floor(a); i <= c; i++) for (let j = Math.floor(b); j <= d; j++) {
        const k = i + '/' + j; if (this.tiles.has(k)) continue;
        this.tiles.set(k, null);
        jobs.push(this.load(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${DZ}/${i}/${j}.png`).then(px => {
          const e = new Float32Array(65536); for (let q = 0; q < 65536; q++) e[q] = Math.max(0, px[q * 4] * 256 + px[q * 4 + 1] + px[q * 4 + 2] / 256 - 32768);
          this.tiles.set(k, e);
        }).catch(() => {})); // sin alturas el juego sigue: todo llano
      }
      return Promise.all(jobs);
    }
    px(i, j) { const t = this.tiles.get((i >> 8) + '/' + (j >> 8)); return t ? t[(j & 255) * 256 + (i & 255)] : NaN; }
    at(x, y) {
      const [tx, ty] = this.tileAt(x, y), u = tx * 256 - 0.5, v = ty * 256 - 0.5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
      const e = (this.px(i, j) * (1 - f) + this.px(i + 1, j) * f) * (1 - g) + (this.px(i, j + 1) * (1 - f) + this.px(i + 1, j + 1) * f) * g;
      return Number.isFinite(e) ? e : 0;
    }
    /* Pendiente suavizada en 60 m: los datos tienen 30 m de resolución y los edificios meten ruido. */
    grade(x, y, heading) {
      const s = Math.sin(heading) * 30, c = Math.cos(heading) * 30;
      return Math.max(-0.14, Math.min(0.14, (this.at(x + s, y + c) - this.at(x - s, y - c)) / 60));
    }
  }

  const tileOf = (proj, x, y) => { const [mx, my] = proj.toMerc(x, y), n = 2 ** Z; return [Math.floor(mx * n), Math.floor(my * n)]; };

  root.Geo = { Proj, decodeTile, tileToWorld, Roads, Dem, tileOf, inRing, ringArea, groupRings, hash, angDiff, pathLen, EARTH, Z };
  if (typeof module !== 'undefined') module.exports = root.Geo;
})(typeof window !== 'undefined' ? window : globalThis);
