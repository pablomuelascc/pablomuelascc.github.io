/* Mundo: MapLibre (suelo, calles, agua, nombres) + una capa 3D propia con three.js (edificios, ciclistas, lluvia, letreros). */
(function () {
  'use strict';
  const G = window.Geo;
  const TILEJSON = 'https://tiles.openfreemap.org/planet';
  const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
  const CY = '#19e6ff', MG = '#ff2bd6', LI = '#b6ff3d';
  let T;

  const QUALITY = {
    alta:  { pr: 1.5,  mirror: true,  bloom: true,  rain: 1700, radius: 1000, cars: 34, bots: 5 },
    media: { pr: 1,    mirror: false, bloom: true,  rain: 900,  radius: 700,  cars: 20, bots: 4 },
    baja:  { pr: 0.75, mirror: false, bloom: false, rain: 320,  radius: 430,  cars: 8,  bots: 2 }
  };

  // ---------- Estilo del mapa ----------
  function mapStyle(tiles, lat) {
    const mpp = z => G.EARTH * Math.cos(lat * Math.PI / 180) / (512 * 2 ** z); // metros por píxel
    const cls = ['get', 'class'];
    const px = m => ['interpolate', ['exponential', 2], ['zoom'], 10, m / mpp(10), 24, m / mpp(24)];
    // Una capa por ancho: si el ancho depende a la vez de la clase y del zoom, MapLibre lo calcula mal con la cámara tan inclinada
    const WIDTHS = [[15, ['motorway', 'trunk'], MG], [11, ['primary', 'secondary'], MG], [9, ['tertiary'], '#8f6bff'], [7, ['minor', 'busway'], CY], [5, ['service'], CY]]; // los mismos metros que ROAD_W en geo.js
    const cars = (id, paint) => WIDTHS.map(([w, c, col]) => road(id + w, paint(w, col), ['match', cls, c, true, false])).reverse();
    const road = (id, paint, filter) => ({ id, type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], filter], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint });
    const isPath = ['match', cls, ['path', 'track'], true, false];
    return {
      version: 8,
      sources: {
        omt: { type: 'vector', tiles, minzoom: 0, maxzoom: 14, attribution: '© <a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://openmaptiles.org">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' },
        ruta: { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, maxzoom: 16, tolerance: 0.1 }
      },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': '#080713' } },
        { id: 'verde', type: 'fill', source: 'omt', 'source-layer': 'landcover', paint: { 'fill-color': ['match', cls, ['grass', 'wood'], '#06170f', 'sand', '#1a1420', '#0a0a16'] } },
        { id: 'parque', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': '#06170f', 'fill-opacity': 0.7 } },
        { id: 'uso', type: 'fill', source: 'omt', 'source-layer': 'landuse', paint: { 'fill-color': ['match', cls, ['residential', 'suburb'], '#0a0817', ['industrial', 'military'], '#110a14', ['pitch', 'playground', 'stadium'], '#052019', '#0a0917'] } },
        { id: 'agua', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': '#01020a' } },
        { id: 'rio', type: 'line', source: 'omt', 'source-layer': 'waterway', paint: { 'line-color': '#03233a', 'line-width': px(3) } },
        { id: 'orilla', type: 'line', source: 'omt', 'source-layer': 'water', paint: { 'line-color': CY, 'line-width': px(1.2), 'line-blur': px(0.8), 'line-opacity': 0.5 } },
        ...cars('brillo', (w, col) => ({ 'line-color': col, 'line-width': px(w + 7), 'line-blur': px(3.4), 'line-opacity': 0.12 })),
        ...cars('borde', (w, col) => ({ 'line-color': col, 'line-width': px(w + .7), 'line-blur': px(0.2) })),
        road('senda', { 'line-color': '#131127', 'line-width': px(3.4) }, isPath),
        road('senda2', { 'line-color': LI, 'line-width': px(0.22), 'line-dasharray': [4, 8], 'line-opacity': 0.55 }, isPath),
        ...cars('asfalto', w => ({ 'line-color': '#0d0c1c', 'line-width': px(w) })),
        road('eje', { 'line-color': '#cfd6ff', 'line-width': px(0.16), 'line-dasharray': [14, 20], 'line-opacity': 0.5 }, ['match', cls, ['trunk', 'primary', 'secondary', 'tertiary', 'minor'], true, false]),
        { id: 'tren', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['match', cls, ['rail', 'transit'], true, false], paint: { 'line-color': '#3a2a66', 'line-width': px(1.6), 'line-dasharray': [0.6, 0.6] } },
        { id: 'ruta2', type: 'line', source: 'ruta', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': LI, 'line-width': px(2.2), 'line-blur': px(1.8), 'line-opacity': 0.3 } },
        { id: 'ruta1', type: 'line', source: 'ruta', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': LI, 'line-width': px(0.4), 'line-opacity': 0.85 } }
      ]
    };
  }

  // ---------- Sombreadores ----------
  const HASH = `float h1(float n){return fract(sin(n)*43758.5453);} float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`;
  const FOG = `uniform float uFog; const vec3 FOGC=vec3(.085,.03,.15);
    float fogA(float d){return exp(-pow(d/uFog,1.8)*1.6);}
    vec3 fog(vec3 c,float d){return mix(FOGC,c,fogA(d));}`;
  const U = { uFog: { value: 700 }, uTime: { value: 0 }, uGlow: { value: 1 }, uOff: { value: null }, uVel: { value: null } };

  function buildingMaterial(mirror) {
    return new T.ShaderMaterial({
      uniforms: { uFog: U.uFog, uTime: U.uTime, uGlow: U.uGlow },
      transparent: mirror, depthWrite: true, blending: mirror ? T.AdditiveBlending : T.NormalBlending,
      side: mirror ? T.BackSide : T.FrontSide,
      vertexShader: `attribute vec4 aA; attribute vec4 aB; varying vec4 vA; varying vec4 vB; varying float vD;
        void main(){vA=aA;vB=aB;vec4 w=modelMatrix*vec4(position,1.);vD=length(w.xy);${mirror ? 'w.z=-w.z;' : ''}gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `${HASH}${FOG} uniform float uTime,uGlow; varying vec4 vA; varying vec4 vB; varying float vD;
        void main(){
          float seed=floor(vB.x*997.+.5)/997., H=vA.w, z=vA.y; vec2 nn=floor(vB.yz*50.+.5); // redondeo: interpolados traen ruido y el azar saldría a puntos
           vec3 neon = seed<.4?vec3(.1,.9,1.):seed<.75?vec3(1.,.17,.84):seed<.9?vec3(.55,.35,1.):vec3(.71,1.,.24);
          vec3 c;
          if(vB.w>.5){ c=vec3(.022,.02,.045); }
          else {
            float sh=.6+.4*dot(normalize(vB.yz+1e-4),vec2(.6,.8));
            c=vec3(.03,.028,.065)*(.7+.6*sh)+neon*.02;
            vec2 cell=vec2(vA.x/2.7,(z-.4)/3.1), id=floor(cell), f=fract(cell);
            vec2 fw=fwidth(cell); float lod=clamp(max(fw.x,fw.y)*1.6,0.,1.);
            float r=h2(id+floor(seed*997.+.5)+nn);
            float on=step(.56,r)*step(1.,id.y)*step(z,H-.9);
            vec2 e=max(fw,vec2(.03)); float win=smoothstep(.2-e.x,.2+e.x,f.x)*smoothstep(.8+e.x,.8-e.x,f.x)*smoothstep(.28-e.y,.28+e.y,f.y)*smoothstep(.82+e.y,.82-e.y,f.y);
            vec3 wc=mix(vec3(1.,.72,.36),r>.86?neon:vec3(.45,.75,1.),step(.74,r));
            float fl=r>.985?step(.35,h1(floor(uTime*9.)+r*99.)):1.;
            c+=wc*mix(on*win,.17*step(3.,z)*step(z,H-.9),lod)*fl*(.45+.4*h1(r*77.));
            float shop=step(.5,h1(seed*31.+floor(vA.x/6.)+nn.x)); // escaparates en la planta baja
            c+=shop*neon*.16*smoothstep(3.,.2,z)*step(z,3.);
            float b=smoothstep(.16+fwidth(z),0.,abs(z-3.2)); c+=neon*b*.75*shop*step(4.5,H);
            float top=smoothstep(.22+fwidth(z),0.,abs(H-z-.25)); c+=neon*top*(.55+.45*step(.5,h1(seed*7.)));
            float ed=min(vA.x,vA.z-vA.x); c+=neon*smoothstep(.1+fwidth(vA.x),0.,ed)*.22*step(.45,h1(seed*13.));
          }
          c*=uGlow;
          ${mirror ? 'float k=.34*exp(-z*.07)*fogA(vD); gl_FragColor=vec4(c*k,1.);' : 'gl_FragColor=vec4(fog(c,vD),1.);'}
        }`
    });
  }
  const glowMaterial = frag => new T.ShaderMaterial({
    uniforms: { uFog: U.uFog, uTime: U.uTime, uGlow: U.uGlow }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    vertexShader: `attribute vec3 color; varying vec3 vC; varying vec2 vU; varying float vD; void main(){vC=color;vU=uv;vec4 w=modelMatrix*vec4(position,1.);vD=length(w.xy);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `${FOG} uniform float uTime,uGlow; varying vec3 vC; varying vec2 vU; varying float vD; void main(){${frag}}`
  });

  // ---------- Letreros ----------
  const SIGNS = ['FARMACIA 24H', 'GELES', 'AVITUALLAMIENTO', 'MARINERAS', 'CAFÉ ASIÁTICO', 'HOTEL ARSENAL', 'GOMINOLAS', 'TALLER BICI', 'BAR LA CURVA', 'EN RANGO 70·180', 'KARAOKE', 'CHURROS NEÓN', 'RUEDAS Y LUZ', 'MAR MENOR 2084', 'SENSORES', 'PLÁTANOS'];
  const SIGNC = [LI, MG, CY, '#ffb13d'];
  const FONT = '"Saira Extra Condensed","Arial Narrow",sans-serif';
  function drawSign(g, txt, x, y, w, h, col) {
    g.save(); g.fillStyle = 'rgba(6,4,18,.92)'; g.fillRect(x, y, w, h);
    g.strokeStyle = col; g.lineWidth = h * 0.05; g.shadowColor = col; g.shadowBlur = h * 0.16; g.strokeRect(x + h * .08, y + h * .08, w - h * .16, h - h * .16);
    let s = h * 0.66; g.font = `700 ${s}px ${FONT}`; const m = g.measureText(txt).width; if (m > w * 0.88) { s *= w * 0.88 / m; g.font = `700 ${s}px ${FONT}`; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(txt, x + w / 2, y + h * .54); g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText(txt, x + w / 2, y + h * .54);
    g.restore();
  }
  function tex(c) { const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.anisotropy = 4; return t; }
  function signAtlas() {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
    SIGNS.forEach((s, i) => drawSign(g, s, (i % 2) * 512, (i >> 1) * 128, 512, 128, SIGNC[i % 4])); return tex(c);
  }
  const rgb = c => new T.Color(c).toArray();
  const paint = (geo, c) => { const k = rgb(c), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(k, i * 3); geo.setAttribute('color', new T.BufferAttribute(a, 3)); return geo; };
  /* Letrero que siempre mira a la cámara */
  function label(txt, col, height = 2) {
    const c = document.createElement('canvas'); c.height = 128; const g = c.getContext('2d'); g.font = `700 84px ${FONT}`;
    c.width = Math.min(1024, Math.max(160, Math.ceil(g.measureText(txt).width + 80))); drawSign(g, txt, 0, 0, c.width, 128, col);
    const w = height * c.width / 128, geo = new T.PlaneGeometry(w, height); geo.rotateX(Math.PI / 2);
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map: tex(c), transparent: true, side: T.DoubleSide, depthWrite: false })); m.userData.billboard = true; return m;
  }

  // ---------- Piezas 3D ----------
  const V = (x, y, z) => new T.Vector3(x, y, z); let UP;
  function place(mesh, a, b) { const d = b.clone().sub(a), l = d.length(); mesh.position.copy(a).addScaledVector(d, 0.5); mesh.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / l)); mesh.scale.set(1, l, 1); return mesh; }
  /* Junta muchas piezas de colores en una sola malla */
  class Parts {
    constructor() { this.l = []; }
    put(geo, pos, rot, col, s) { this.l.push([geo, new T.Matrix4().compose(pos, new T.Quaternion().setFromEuler(new T.Euler(...rot)), s || V(1, 1, 1)), rgb(col)]); return this; }
    tube(a, b, r, col, r2 = r, seg = 7) { const m = place(new T.Object3D(), a, b); m.updateMatrix(); this.l.push([new T.CylinderGeometry(r2, r, 1, seg), m.matrix.clone(), rgb(col)]); return this; }
    ball(p, s, col) { return this.put(new T.SphereGeometry(1, 12, 9), p, [0, 0, 0], col, V(...s)); }
    box(p, s, col, rx = 0) { return this.put(new T.BoxGeometry(...s), p, [rx, 0, 0], col); }
    ring(p, R, r, col) { return this.put(new T.TorusGeometry(R, r, 6, 30), p, [0, Math.PI / 2, 0], col); }
    geo() {
      const P = [], N = [], C = [];
      for (const [g0, m, c] of this.l) { const g = g0.toNonIndexed(); g.applyMatrix4(m); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) C.push(...c); }
      const o = new T.BufferGeometry(); for (const [k, a] of [['position', P], ['normal', N], ['color', C]]) o.setAttribute(k, new T.Float32BufferAttribute(a, 3)); return o;
    }
  }
  const LOOK = { frame: CY, wheels: MG, helmet: LI, jersey: '#ff2bd6', disc: false, aero: false };
  const WR = 0.34, BB = [0, -0.08, 0.29];
  class Rider {
    constructor(look, ghost) {
      const L = Object.assign({}, LOOK, look);
      const gm = ghost && new T.MeshBasicMaterial({ color: ghost, transparent: true, opacity: 0.33, blending: T.AdditiveBlending, depthWrite: false });
      const lit = gm || new T.MeshLambertMaterial({ vertexColors: true }), neon = gm || new T.MeshBasicMaterial({ vertexColors: true });
      this.obj = new T.Group(); const inner = this.inner = new T.Group(); this.obj.add(inner);
      const bb = V(...BB), seat = V(0, -0.22, 0.95), head = V(0, 0.34, 0.86), fr = V(0, 0.5, WR), re = V(0, -0.5, WR), sh = V(0, 0.19, 1.43), hip = V(0, -0.2, 1.03);
      const body = new Parts(), glow = new Parts(), skin = '#c98d63', dark = '#14121f';
      glow.tube(bb, seat, 0.02, L.frame).tube(bb, head, 0.026, L.frame).tube(V(0, -0.19, 0.84), head, 0.02, L.frame).tube(bb, re, 0.013, L.frame).tube(V(0, -0.19, 0.84), re, 0.011, L.frame).tube(head, fr, 0.016, L.frame);
      body.tube(head, V(0, 0.38, 0.97), 0.018, dark).tube(V(-0.21, 0.42, 0.97), V(0.21, 0.42, 0.97), 0.014, dark).box(V(0, -0.22, 0.98), [0.13, 0.26, 0.04], dark);
      for (const s of [-1, 1]) body.tube(V(s * .21, .42, .97), V(s * .21, .52, .95), .014, dark).tube(V(s * .17, .19, 1.42), V(s * .23, .33, 1.2), .05, L.jersey, .04).tube(V(s * .23, .33, 1.2), V(s * .2, .48, 1.0), .036, skin, .03);
      body.tube(hip, sh, 0.135, L.jersey, 0.17, 9).ball(V(0, -.19, 1.0), [.16, .15, .13], dark).ball(sh, [.2, .11, .1], L.jersey).tube(sh, V(0, .28, 1.52), .05, skin).ball(V(0, .33, 1.57), [.085, .1, .115], skin);
      body.ball(V(0, L.aero ? .27 : .31, 1.63), [.115, L.aero ? .22 : .155, .09], '#1b1830').box(V(0, -.18, 1.2), [.2, .05, .13], '#221a3a', 0.75);
      glow.tube(V(0, L.aero ? .06 : .17, 1.69), V(0, .44, 1.68), .018, L.helmet).tube(V(0, -.33, 1.08), V(0, .04, 1.49), .014, L.frame).box(V(0, -.25, .88), [.05, .03, .05], '#ff2020').box(V(0, .5, 1.0), [.07, .1, .015], '#3dff8b', .4);
      inner.add(new T.Mesh(body.geo(), lit), new T.Mesh(glow.geo(), neon));
      const w = new Parts().ring(V(0, 0, 0), WR - .02, .022, '#0b0a14').ring(V(0, 0, 0), WR - .055, .012, L.wheels);
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; w.tube(V(0, 0, 0), V(0, Math.cos(a) * .28, Math.sin(a) * .28), .004, L.wheels, .004, 4); }
      const wg = w.geo(); this.wheels = [fr, re].map(p => { const m = new T.Mesh(wg, neon); m.position.copy(p); inner.add(m); return m; });
      if (L.disc) { const d = new T.Mesh(new T.CylinderGeometry(.29, .29, .02, 24), new T.MeshBasicMaterial({ color: L.wheels, transparent: true, opacity: .45 })); d.rotation.z = Math.PI / 2; d.position.copy(re); inner.add(d); }
      const limb = (r, r2, c) => new Parts().put(new T.CylinderGeometry(r2, r, 1, 7), V(0, 0, 0), [0, 0, 0], c).geo();
      const g1 = limb(.075, .055, dark), g2 = limb(.05, .032, skin), g3 = limb(.014, .014, '#8d8aa8');
      this.legs = [-1, 1].map(s => { const o = { s, th: new T.Mesh(g1, lit), sh: new T.Mesh(g2, lit), cr: new T.Mesh(g3, lit) }; inner.add(o.th, o.sh, o.cr); return o; });
      if (!ghost) {
        // sensor en el brazo: se enciende con el color de la glucosa
        this.sensor = new T.Mesh(new T.CylinderGeometry(.034, .034, .016, 14), new T.MeshBasicMaterial({ color: '#3dff8b' }));
        this.sensor.rotation.z = Math.PI / 2 - .2; this.sensor.position.set(-.258, .24, 1.34); inner.add(this.sensor);
        const sm = new T.Mesh(paint(new T.PlaneGeometry(1.5, 2.6), L.frame), glowMaterial('float d=length(vU-.5)*2.; gl_FragColor=vec4(vC*pow(max(0.,1.-d),2.)*.55,1.);')); sm.position.z = .02; this.obj.add(sm);
      }
      this.pose(0);
    }
    pose(a) {
      for (const l of this.legs) {
        const x = l.s * .09, an = a + (l.s > 0 ? Math.PI : 0), bb = V(x, BB[1], BB[2]), foot = V(x, BB[1] + Math.sin(an) * .17, BB[2] + Math.cos(an) * .17 + .03), hip = V(x, -.18, 1.0);
        const d = foot.clone().sub(hip), L = Math.min(d.length(), .935), h = Math.sqrt(Math.max(0, .47 * .47 - L * L / 4));
        const knee = hip.clone().addScaledVector(d, .5).addScaledVector(V(0, -d.z, d.y).normalize(), h); // la rodilla siempre va hacia delante
        place(l.th, hip, knee); place(l.sh, knee, foot); place(l.cr, bb, foot);
      }
    }
    set(x, y, heading, dist, crank, lean = 0, slope = 0) {
      this.obj.position.set(x, y, 0); this.obj.rotation.z = -heading; this.inner.rotation.set(slope, lean, 0);
      for (const w of this.wheels) w.rotation.x = -dist / WR; this.pose(crank);
    }
  }

  // ---------- Ciudad: carga de teselas ----------
  class City {
    constructor(proj, tilesUrl) {
      this.proj = proj; this.url = tilesUrl; this.tiles = new Map(); this.roads = new G.Roads(); this.names = new G.Roads(); this.grid = new Map(); this.pois = []; this.onTile = null;
      this.dem = new G.Dem(proj, async url => {
        const r = await fetch(url); if (!r.ok) throw new Error(r.status);
        const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
        const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0); return g.getImageData(0, 0, 256, 256).data;
      });
    }
    async loadTile(tx, ty) {
      const k = tx + '/' + ty; if (this.tiles.has(k)) return; this.tiles.set(k, null);
      let err;
      for (let i = 0; i < 3; i++) try {
        const r = await fetch(this.url.replace('{z}', G.Z).replace('{x}', tx).replace('{y}', ty));
        if (!r.ok && r.status !== 404) throw new Error('HTTP ' + r.status);
        const buf = r.ok ? new Uint8Array(await r.arrayBuffer()) : [];
        if (buf.length) {
          const t = G.tileToWorld(buf, tx, ty, this.proj);
          this.tiles.set(k, t); this.roads.add(t.roads); this.names.add(t.names); this.pois.push(...t.pois); for (const b of t.buildings) this.index(b); if (this.onTile) this.onTile(t);
        }
        return;
      } catch (e) { err = e; await new Promise(f => setTimeout(f, 800 * (i + 1))); }
      this.tiles.delete(k); throw err; // se volverá a pedir al pasar otra vez
    }
    /* r en teselas alrededor (1 = cuadro de 3×3, unos 5,8 km en Cartagena). Devuelve cuántas han fallado. */
    ensure(x, y, r = 1) {
      const [tx, ty] = G.tileOf(this.proj, x, y), jobs = [this.dem.ensure(x, y, 2500)];
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) jobs.push(this.loadTile(tx + i, ty + j));
      return Promise.allSettled(jobs).then(a => a.slice(1).filter(q => q.status === 'rejected').length);
    }
    index(b) { for (let i = Math.floor(b.bx0 / 50); i <= Math.floor(b.bx1 / 50); i++) for (let j = Math.floor(b.by0 / 50); j <= Math.floor(b.by1 / 50); j++) { const k = i * 100003 + j; let l = this.grid.get(k); if (!l) this.grid.set(k, l = []); l.push(b); } }
    inBuilding(x, y) {
      return (this.grid.get(Math.floor(x / 50) * 100003 + Math.floor(y / 50)) || []).some(b =>
        b.base < 3 && x > b.bx0 && x < b.bx1 && y > b.by0 && y < b.by1 && G.inRing(x, y, b.rings[0]) && !b.rings.slice(1).some(r => G.inRing(x, y, r)));
    }
    inWater(x, y) {
      const [tx, ty] = G.tileOf(this.proj, x, y), t = this.tiles.get(tx + '/' + ty);
      return !!t && t.water.some(p => G.inRing(x, y, p[0]) && !p.slice(1).some(r => G.inRing(x, y, r)));
    }
  }

  // ---------- Mundo ----------
  class World {
    static async create(el, proj, start, quality) {
      if (!T) { T = await import(THREE_URL); T.ColorManagement.enabled = false; UP = V(0, 1, 0); U.uOff.value = new T.Vector2(); U.uVel.value = new T.Vector3(); }
      const tj = await (await fetch(TILEJSON)).json();
      const w = new World(); w.proj = proj; w.city = new City(proj, tj.tiles[0]); w.billboards = new Set(); w.queue = []; w.px = start[0]; w.py = start[1];
      const ll = proj.toLngLat(...start);
      const map = w.map = new maplibregl.Map({
        container: el, style: mapStyle(tj.tiles, ll[1]), center: ll, zoom: 21, pitch: 80, maxPitch: 85, maxZoom: 24, interactive: false, attributionControl: false, fadeDuration: 0,
        canvasContextAttributes: { antialias: quality !== 'baja', powerPreference: 'high-performance' }
      });
      map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
      map.on('error', e => console.warn('mapa:', e.error && e.error.message));
      await new Promise((ok, no) => { map.once('style.load', ok); setTimeout(() => no(new Error('El mapa no responde')), 20000); });
      w.setup(); w.setQuality(quality); w.city.onTile = t => w.queue.push(w.buildTile(t));
      return w;
    }
    setup() {
      const self = this;
      this.cam = new T.Camera(); this.cam.matrixAutoUpdate = false;
      this.scene = new T.Scene(); this.mirror = new T.Scene(); this.root = new T.Group(); this.mroot = new T.Group(); this.scene.add(this.root); this.mirror.add(this.mroot);
      this.scene.add(new T.HemisphereLight('#b9c8ff', '#5a2a7a', 2.1)); this.sun = new T.DirectionalLight('#ffffff', 1.5); this.scene.add(this.sun, this.sun.target);
      this.matB = buildingMaterial(false); this.matM = buildingMaterial(true);
      this.matLamp = new T.ShaderMaterial({ uniforms: { uFog: U.uFog }, side: T.DoubleSide, vertexShader: `attribute vec3 color; varying vec3 vC; varying float vD; void main(){vC=color;vec4 w=modelMatrix*vec4(position,1.);vD=length(w.xy);gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `${FOG} varying vec3 vC; varying float vD; void main(){gl_FragColor=vec4(fog(vC,vD),1.);}` });
      this.matPool = glowMaterial('float d=length(vU-.5)*2.; gl_FragColor=vec4(vC*pow(max(0.,1.-d),2.2)*.34*fogA(vD)*uGlow,1.);');
      this.matSign = new T.ShaderMaterial({ uniforms: { uFog: U.uFog, uGlow: U.uGlow, uTime: U.uTime, m: { value: signAtlas() } }, side: T.DoubleSide, vertexShader: `attribute float aS; varying vec2 vU; varying float vD,vS; void main(){vU=uv;vS=aS;vec4 w=modelMatrix*vec4(position,1.);vD=length(w.xy);gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `${HASH}${FOG} uniform sampler2D m; uniform float uGlow,uTime; varying vec2 vU; varying float vD,vS; void main(){float k=vS>.9?step(.25,h1(floor(uTime*7.)+vS*50.)):1.;gl_FragColor=vec4(fog(texture2D(m,vU).rgb*(.25+.95*k)*uGlow,vD),1.);}` });
      this.matWater = new T.ShaderMaterial({
        uniforms: { uFog: U.uFog, uTime: U.uTime }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
        vertexShader: `varying vec2 vP; varying float vD; void main(){vP=position.xy;vec4 w=modelMatrix*vec4(position,1.);vD=length(w.xy);gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: `${HASH}${FOG} uniform float uTime; varying vec2 vP; varying float vD;
          float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
          void main(){float a=n(vP*.22+uTime*.35),b=n(vP*.5-uTime*.5+a*2.),w=pow(a*b,2.)*2.4; vec3 c=mix(vec3(.05,.6,.9),vec3(.9,.1,.7),n(vP*.012)); float s=smoothstep(.55,.9,b)*smoothstep(.5,.85,a);
            gl_FragColor=vec4((c*w*.35+c*s*.8)*exp(-vD/420.),1.);}`
      });
      // cielo con ciudad lejana, y bruma sobre el suelo
      const sky = new T.Mesh(new T.SphereGeometry(1000, 48, 24), new T.ShaderMaterial({
        uniforms: { uTime: U.uTime, uGlow: U.uGlow }, side: T.BackSide, transparent: true, depthTest: false, depthWrite: false,
        vertexShader: `varying vec3 vP; void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.9999;}`,
        fragmentShader: `${HASH} uniform float uTime,uGlow; varying vec3 vP;
          void main(){vec3 d=normalize(vP); if(d.z<-.004)discard; float e=max(d.z,0.), az=atan(d.x,d.y);
            vec3 c=mix(vec3(.085,.03,.15),vec3(.012,.012,.05),smoothstep(0.,.32,e)); c+=vec3(.5,.06,.4)*exp(-e*16.)*.28+vec3(.0,.3,.42)*exp(-pow((e-.07)*14.,2.))*.12*(.5+.5*sin(az*3.+1.));
            vec2 q=floor(vec2(az*420.,e*420.)); float st=h2(q); c+=step(.9965,st)*smoothstep(.12,.4,e)*(.5+.5*sin(uTime*2.+st*900.));
            for(int i=0;i<2;i++){ float s=i==0?70.:38.; float b=floor(az*s); float H=(i==0?.045:.075)*pow(h1(b+float(i)*77.),1.6)+.006; if(e<H){ vec2 w=vec2(az*s*6.,e*420.); float l=step(.72,h2(floor(w)+b))*step(.25,fract(w.x))*step(.3,fract(w.y)); vec3 nc=h1(b*3.1)<.5?vec3(.1,.8,1.):vec3(1.,.2,.8); c=mix(vec3(.075,.03,.14),vec3(.03,.018,.07),float(i)*.8)+nc*l*.25*uGlow+nc*smoothstep(.0035,0.,abs(H-e))*.35; } }
            float m=length(vec2(az-.6,e-.26)); c+=vec3(.75,.85,1.)*smoothstep(.034,.031,m)*.8+vec3(.3,.4,.9)*exp(-m*9.)*.3;
            gl_FragColor=vec4(c,1.);}`
      })); sky.frustumCulled = false; sky.renderOrder = -10;
      const haze = new T.Mesh(new T.RingGeometry(30, 12000, 64, 24), new T.ShaderMaterial({
        uniforms: { uFog: U.uFog }, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide,
        vertexShader: `varying float vD; void main(){vD=length(position.xy);gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.9999;}`,
        fragmentShader: `${FOG} varying float vD; void main(){gl_FragColor=vec4(FOGC,1.-fogA(vD));}`
      })); haze.frustumCulled = false; haze.renderOrder = -5;
      // trama del suelo: sin ella no se nota la velocidad en plazas y descampados
      this.grid = new T.Mesh(new T.CircleGeometry(90, 40), new T.ShaderMaterial({
        uniforms: { o: { value: new T.Vector2() } }, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending,
        vertexShader: 'varying vec2 vP; void main(){vP=position.xy;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}',
        fragmentShader: `uniform vec2 o; varying vec2 vP; void main(){vec2 p=(vP+o)/5., w=fwidth(p)*1.2+.006, g=smoothstep(w,vec2(0.),abs(fract(p-.5)-.5)); float l=max(g.x*min(1.,.04/w.x),g.y*min(1.,.04/w.y)); gl_FragColor=vec4(vec3(.32,.22,.75)*l*.36*pow(max(0.,1.-length(vP)/90.),1.5),1.);}`
      })); this.grid.renderOrder = -7; this.grid.frustumCulled = false;
      this.mirror.add(haze, sky, this.grid);
      // estela del jugador
      const N = this.trailN = 70, tg = new T.BufferGeometry(); tg.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 6), 3)); tg.setAttribute('aF', new T.BufferAttribute(Float32Array.from({ length: N * 2 }, (_, i) => 1 - (i >> 1) / N), 1));
      const ix = []; for (let i = 0; i < N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); tg.setIndex(ix);
      this.trail = new T.Mesh(tg, new T.ShaderMaterial({ uniforms: { c: { value: new T.Color(CY) }, k: { value: 1 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, vertexShader: 'attribute float aF; varying float vF; void main(){vF=aF;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c; uniform float k; varying float vF; void main(){gl_FragColor=vec4(c*vF*vF*k,1.);}' }));
      this.trail.frustumCulled = false; this.root.add(this.trail); this.trailPts = [];
      this.bloom = document.getElementById('bloom'); this.bctx = this.bloom.getContext('2d', { alpha: false });
      this.map.addLayer({
        id: 'neon3d', type: 'custom', renderingMode: '3d',
        onAdd(map, gl) { self.gl = gl; const r = self.renderer = new T.WebGLRenderer({ canvas: map.getCanvas(), context: gl }); r.autoClear = false; r.outputColorSpace = T.LinearSRGBColorSpace; },
        render(gl, a) { self.draw(a.defaultProjectionData.mainMatrix); }
      });
    }
    setQuality(q) {
      const Q = this.q = QUALITY[q]; U.uFog.value = Q.radius * 0.72;
      this.map.setPixelRatio(Math.min(Q.pr, Math.max(1, devicePixelRatio)));
      this.bloom.style.display = Q.bloom ? '' : 'none';
      for (const o of [this.rain, this.cars]) if (o) { this.scene.remove(o); o.geometry.dispose(); o.material.dispose(); }
      const n = Q.rain, p = new Float32Array(n * 6), e = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) { const a = [Math.random(), Math.random(), Math.random()]; p.set([...a, ...a], i * 6); e[i * 2 + 1] = 1; }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('aE', new T.BufferAttribute(e, 1));
      this.rain = new T.LineSegments(g, new T.ShaderMaterial({
        uniforms: { uTime: U.uTime, uOff: U.uOff, uVel: U.uVel }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        vertexShader: `attribute float aE; uniform float uTime; uniform vec2 uOff; uniform vec3 uVel; varying float vA; const vec3 B=vec3(44.,44.,18.);
          void main(){vec3 v=vec3(1.5,.6,-15.-4.*position.x); vec3 p=position*B*vec3(7.,5.,3.); p+=v*uTime; p.xy-=uOff; p=mod(p,B)-vec3(22.,22.,0.); p+=(v-uVel)*aE*.035; float d=length(p.xy); vA=(.5-.35*aE)*smoothstep(22.,8.,d)*smoothstep(1.,3.,d); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
        fragmentShader: 'varying float vA; void main(){gl_FragColor=vec4(vec3(.5,.8,1.)*vA,1.);}'
      })); this.rain.frustumCulled = false; this.rain.renderOrder = 20; this.scene.add(this.rain);
      const car = new Parts().box(V(0, 0, 0), [2, 4.6, .7], '#1a1730').box(V(0, -.3, .5), [1.6, 2.2, .5], '#0e2a3a').box(V(-.7, 2.32, 0), [.4, .1, .25], '#eafcff').box(V(.7, 2.32, 0), [.4, .1, .25], '#eafcff').box(V(0, -2.32, 0), [1.9, .1, .18], '#ff2b55').box(V(0, 0, -.42), [1.5, 3.6, .08], CY).geo();
      this.cars = new T.InstancedMesh(car, new T.MeshBasicMaterial({ vertexColors: true }), Q.cars); this.cars.frustumCulled = false; this.scene.add(this.cars);
    }
    /* Convierte una tesela en mallas, por trozos de ~480 m y en ratos cortos para no dar tirones */
    *buildTile(t) {
      const S = 4, cx = (t.x0 + t.x1) / 2, cy = (t.y0 + t.y1) / 2, sx = (t.x1 - t.x0) / S, sy = (t.y1 - t.y0) / S;
      const ch = Array.from({ length: S * S }, () => ({ P: [], A: [], B: [], I: [], sp: [], su: [], ss: [], lp: [], lc: [], gp: [], gu: [], gc: [] }));
      const cl = v => Math.max(0, Math.min(S - 1, Math.floor(v))), at = (x, y) => ch[cl((x - t.x0) / sx) + S * cl((y - t.y0) / sy)];
      const V2 = (r, ox = 0, oy = 0) => { const o = []; for (let i = 0; i < r.length; i += 2) o.push(new T.Vector2(r[i] - ox, r[i + 1] - oy)); return o; };
      let n = 0;
      for (const b of t.buildings) {
        const c = at(b.cx, b.cy), seed = b.seed, all = [];
        b.rings.forEach((r0, k) => {
          let r = r0; if ((G.ringArea(r) > 0) === (k > 0)) { r = []; for (let i = r0.length - 2; i >= 0; i -= 2) r.push(r0[i], r0[i + 1]); }
          all.push(r);
          for (let i = 0; i < r.length; i += 2) {
            const j = (i + 2) % r.length, dx = r[j] - r[i], dy = r[j + 1] - r[i + 1], L = Math.hypot(dx, dy); if (L < 0.05) continue;
            const v = c.P.length / 3, nx = dy / L, ny = -dx / L;
            c.P.push(r[i] - cx, r[i + 1] - cy, b.base, r[j] - cx, r[j + 1] - cy, b.base, r[j] - cx, r[j + 1] - cy, b.h, r[i] - cx, r[i + 1] - cy, b.h);
            c.A.push(0, b.base, L, b.h, L, b.base, L, b.h, L, b.h, L, b.h, 0, b.h, L, b.h);
            for (let q = 0; q < 4; q++) c.B.push(seed, nx, ny, 0); c.I.push(v, v + 1, v + 2, v, v + 2, v + 3);
            const hs = G.hash(Math.round(r[i] * 3), Math.round(r[i + 1] * 3), 7);
            if (k === 0 && L > 5 && b.h > 5.5 && hs < 0.12) { // letrero de neón en la fachada
              const idx = Math.floor(hs * 1e5) % 16, u0 = (idx % 2) / 2, v1 = 1 - (idx >> 1) / 8, vert = b.h > 11 && hs < 0.06, W = vert ? 1.3 : Math.min(5.2, L * .8), H = vert ? 5.2 : W / 4, m = L * (.3 + hs * 3), z0 = vert ? 4 : 3.6;
              const X = r[i] + dx * m / L, Y = r[i + 1] + dy * m / L;
              // los verticales salen de la fachada; los horizontales van pegados
              const ax = vert ? nx : dx / L, ay = vert ? ny : dy / L, ox = nx * .25 - cx + X - (vert ? 0 : ax * W / 2), oy = ny * .25 - cy + Y - (vert ? 0 : ay * W / 2);
              const p = [[0, 0], [W, 0], [W, H], [0, H]].map(([a, z]) => [ox + ax * a, oy + ay * a, z0 + z]), uv = vert ? [[u0, v1], [u0, v1 - .125], [u0 + .5, v1 - .125], [u0 + .5, v1]] : [[u0, v1 - .125], [u0 + .5, v1 - .125], [u0 + .5, v1], [u0, v1]];
              for (const q of [0, 1, 2, 0, 2, 3]) { c.sp.push(...p[q]); c.su.push(...uv[q]); c.ss.push(hs * 8.33); }
              this.pool(c, X + nx * 2.5 - cx, Y + ny * 2.5 - cy, 5, SIGNC[idx % 4]);
            }
          }
        });
        const v0 = c.P.length / 3, rs = all.map(r => V2(r, cx, cy)), pts = rs.flat();
        for (const p of pts) { c.P.push(p.x, p.y, b.h); c.A.push(0, b.h, 0, b.h); c.B.push(seed, 0, 0, 1); }
        for (const f of T.ShapeUtils.triangulateShape(rs[0], rs.slice(1))) {
          const [p, q, r] = f.map(i => pts[i]); if (!p || !q || !r) continue;
          (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x) > 0 ? c.I.push(v0 + f[0], v0 + f[1], v0 + f[2]) : c.I.push(v0 + f[0], v0 + f[2], v0 + f[1]);
        }
        if (++n % 25 === 0) yield;
      }
      const K = { [MG]: rgb(MG), [CY]: rgb(CY) }, dk = [.1, .1, .18];
      for (const r of t.roads) { // farolas
        if (r.w < 7 || r.cls === 'motorway' || r.lvl === 'tunnel') continue; let acc = 14, side = 1;
        for (let i = 0; i + 3 < r.pts.length; i += 2) {
          const dx = r.pts[i + 2] - r.pts[i], dy = r.pts[i + 3] - r.pts[i + 1], L = Math.hypot(dx, dy); if (!L) continue;
          while (acc < L) {
            const nx = dy / L * side, ny = -dx / L * side, e = r.w / 2 + .7, x = r.pts[i] + dx * acc / L + nx * e, y = r.pts[i + 1] + dy * acc / L + ny * e; acc += 30; side = -side;
            if (x < t.x0 || x > t.x1 || y < t.y0 || y > t.y1 || this.city.inBuilding(x, y)) continue;
            const c = at(x, y), X = x - cx, Y = y - cy, col = r.w >= 10 ? MG : CY, ux = dx / L * .06, uy = dy / L * .06;
            const quad = (a, b, z0, z1, k) => { for (const [p, z] of [[a, z0], [b, z0], [b, z1], [a, z0], [b, z1], [a, z1]]) { c.lp.push(p[0], p[1], z); c.lc.push(...k); } };
            quad([X - ux, Y - uy], [X + ux, Y + uy], 0, 6, dk); quad([X - nx * .06, Y - ny * .06], [X + nx * .06, Y + ny * .06], 0, 6, dk);
            quad([X, Y], [X - nx * 1.7, Y - ny * 1.7], 5.9, 6.05, K[col]); quad([X - ux * 2 - nx * 1.6, Y - uy * 2 - ny * 1.6], [X + ux * 2 - nx * 1.6, Y + uy * 2 - ny * 1.6], 5.9, 6.05, K[col]);
            this.pool(c, X - nx * 2.2, Y - ny * 2.2, 8, col);
          }
          acc -= L;
        }
        if (++n % 30 === 0) yield;
      }
      const g = t.group = new T.Group(), mg = t.mgroup = new T.Group(); g.position.set(cx, cy, 0); mg.position.copy(g.position); t.chunks = []; this.root.add(g); this.mroot.add(mg);
      const geo = (attrs, index) => { const o = new T.BufferGeometry(); for (const [k, a, s] of attrs) o.setAttribute(k, new T.Float32BufferAttribute(a, s)); if (index) o.setIndex(index); o.computeBoundingSphere(); return o; };
      for (let i = 0; i < ch.length; i++) {
        const c = ch[i], o = { x: t.x0 + (i % S + .5) * sx, y: t.y0 + (Math.floor(i / S) + .5) * sy, m: [], mm: [] }; t.chunks.push(o);
        const add = (gm, mat) => { const m = new T.Mesh(gm, mat); m.visible = false; g.add(m); o.m.push(m); };
        if (c.I.length) { const bg = geo([['position', c.P, 3], ['aA', c.A, 4], ['aB', c.B, 4]], c.I); bg.boundingSphere.radius += bg.boundingSphere.center.z * 2; add(bg, this.matB); const m = new T.Mesh(bg, this.matM); m.visible = false; mg.add(m); o.mm.push(m); }
        if (c.sp.length) add(geo([['position', c.sp, 3], ['uv', c.su, 2], ['aS', c.ss, 1]]), this.matSign);
        if (c.lp.length) add(geo([['position', c.lp, 3], ['color', c.lc, 3]]), this.matLamp);
        if (c.gp.length) add(geo([['position', c.gp, 3], ['uv', c.gu, 2], ['color', c.gc, 3]]), this.matPool);
        yield;
      }
      if (t.water.length) {
        const P = [], I = [];
        for (const w of t.water) { const rs = w.map(r => V2(r, cx, cy)), v0 = P.length / 3; for (const p of rs.flat()) P.push(p.x, p.y, 0); for (const f of T.ShapeUtils.triangulateShape(rs[0], rs.slice(1))) I.push(v0 + f[0], v0 + f[1], v0 + f[2]); }
        const m = new T.Mesh(geo([['position', P, 3]], I), this.matWater); m.renderOrder = -4; g.add(m);
      }
    }
    pool(c, x, y, r, col) { const k = rgb(col); for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { c.gp.push(x + (a * 2 - 1) * r, y + (b * 2 - 1) * r, .02); c.gu.push(a, b); c.gc.push(...k); } }
    pump(ms) { const t0 = performance.now(); while (this.queue.length && performance.now() - t0 < ms) if (this.queue[0].next().done) this.queue.shift(); }
    add(o) { this.root.add(o); o.traverse(m => { if (m.userData.billboard) this.billboards.add(m); }); return o; }
    remove(o) { this.root.remove(o); o.traverse(m => { this.billboards.delete(m); if (m.geometry) m.geometry.dispose(); if (m.material && m.material !== this.matPool) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } }); }

    // ---- objetos del juego ----
    column(col, h = 60, r = 1.6) {
      const g = new T.CylinderGeometry(r, r, h, 20, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, h / 2);
      return new T.Mesh(paint(g, col), glowMaterial('gl_FragColor=vec4(vC*pow(max(0.,1.-vU.y),2.)*(.5+.18*sin(vU.y*90.-uTime*6.))*fogA(vD*.6)*mix(.12,1.,smoothstep(8.,45.,vD)),1.);'));
    }
    beacon(col, txt, small) { const g = new T.Group(); g.add(this.column(col, small ? 24 : 70, small ? 1 : 2.4)); const l = label(txt, col, small ? 1.3 : 1.7); l.position.z = small ? 4 : 6.4; g.add(l); return this.add(g); }
    shop(kind) {
      const K = { farmacia: ['#3dff8b', 'FARMACIA 24H'], geles: [MG, 'GELES'], maquina: [CY, 'MÁQUINA'], avituallamiento: [LI, 'AVITUALLAMIENTO'], bar: ['#ffb13d', 'BOCADILLOS'] }[kind];
      const g = new T.Group(), p = new Parts();
      if (kind === 'maquina') p.box(V(0, 0, 1), [1.1, .8, 2], '#161328').box(V(0, -.41, 1.25), [.8, .03, 1.1], K[0]).box(V(0, -.43, .4), [.6, .03, .2], '#ffffff');
      else p.box(V(0, .4, .5), [3, .8, 1], '#17132c').box(V(0, 0, 1.02), [3.2, 1.2, .07], K[0]).box(V(0, .3, 2.7), [3.4, 1.8, .08], '#231a44').box(V(0, -.6, 2.7), [3.4, .06, .2], K[0]).box(V(-1.55, .9, 1.35), [.08, .08, 2.7], K[0]).box(V(1.55, .9, 1.35), [.08, .08, 2.7], K[0]);
      const body = new T.Mesh(p.geo(), new T.MeshBasicMaterial({ vertexColors: true })); body.userData.billboard = true; const l = label(K[1], K[0], 1.05); l.position.z = 3.6; g.add(body, l);
      if (kind === 'farmacia') { const m = new T.Mesh(new Parts().box(V(0, 0, 0), [1.3, .12, .42], K[0]).box(V(0, 0, 0), [.42, .12, 1.3], K[0]).geo(), new T.MeshBasicMaterial({ vertexColors: true })); m.position.z = 5.2; g.add(m); g.userData.spin = m; }
      const pm = new T.Mesh(paint(new T.PlaneGeometry(12, 12), K[0]), this.matPool); pm.position.z = .02; g.add(pm); return this.add(g);
    }
    drop() { // coleccionable: gota de glucosa de neón
      const g = new T.Group(), pts = []; for (let i = 0; i <= 10; i++) { const a = i / 10; pts.push(new T.Vector2(Math.sin(a * Math.PI) * .42 * (1 - a * .45), -0.5 + a * 1.25)); }
      const geo = new T.LatheGeometry(pts, 14); geo.rotateX(Math.PI / 2); const sp = new T.Group(); sp.add(new T.Mesh(geo, new T.MeshBasicMaterial({ color: LI, wireframe: true })), new T.Mesh(geo, new T.MeshBasicMaterial({ color: '#2f6b12', transparent: true, opacity: .55 }))); sp.position.z = 1.5; g.add(sp, this.column(LI, 10, .5)); g.userData.spin = sp; return this.add(g);
    }
    lighthouse() {
      const p = new Parts(); for (let i = 0; i < 6; i++) p.tube(V(0, 0, i * 4), V(0, 0, i * 4 + 4), 2.6 - i * .22, i % 2 ? '#e8e6ff' : MG, 2.4 - i * .22, 16); p.tube(V(0, 0, 24), V(0, 0, 24.4), 2.1, CY, 2.1, 16).tube(V(0, 0, 24.4), V(0, 0, 27), 1, '#fffbd0', 1, 12).tube(V(0, 0, 27), V(0, 0, 28.6), 1.4, MG, .1, 12);
      const g = new T.Group(); g.add(new T.Mesh(p.geo(), new T.MeshLambertMaterial({ vertexColors: true })));
      const b = new T.CylinderGeometry(9, .5, 150, 14, 1, true); b.translate(0, 75, 0); const bm = new T.Mesh(paint(b, '#fff2b3'), glowMaterial('gl_FragColor=vec4(vC*(1.-vU.y)*.22,1.);')); bm.position.z = 25.7; g.add(bm); g.userData.spin = bm; return this.add(g);
    }
    tag(txt, col) { const l = label(txt, col, .55); l.position.z = 2.35; return l; }
    setRoute(pts) { this.map.getSource('ruta').setData({ type: 'FeatureCollection', features: pts && pts.length > 1 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: pts.map(p => this.proj.toLngLat(...p)) } }] : [] }); }

    /* p: jugador {x,y,heading,v} · cam: {x,y,heading,height,down,fov}. Coloca la cámara y dibuja un fotograma. */
    frame(dt, p, cam, glow) {
      this.px = p.x; this.py = p.y; U.uTime.value = (U.uTime.value + dt) % 3600; U.uGlow.value += (glow - U.uGlow.value) * Math.min(1, dt * 2);
      U.uOff.value.set(p.x, p.y); U.uVel.value.set(Math.sin(p.heading) * p.v, Math.cos(p.heading) * p.v, 0);
      this.pump(4);
      const R = this.q.radius + 340;
      for (const t of this.city.tiles.values()) {
        if (!t) continue; const d = Math.hypot((t.x0 + t.x1) / 2 - p.x, (t.y0 + t.y1) / 2 - p.y), w = t.x1 - t.x0;
        if (t.group) {
          if (d > w * 3.2 && t.chunks.length === 16) { t.group.traverse(m => m.geometry && m.geometry.dispose()); this.root.remove(t.group); this.mroot.remove(t.mgroup); t.group = t.mgroup = null; t.gone = true; continue; }
          for (const c of t.chunks) { const cd = Math.hypot(c.x - p.x, c.y - p.y); for (const m of c.m) m.visible = cd < R; for (const m of c.mm) m.visible = this.q.mirror && cd < 620; }
        } else if (t.gone && d < w * 1.8) { t.gone = false; this.queue.push(this.buildTile(t)); }
      }
      for (const b of this.billboards) b.rotation.z = -cam.heading - b.parent.rotation.z;
      for (const o of this.root.children) if (o.userData.spin) o.userData.spin.rotation.z += dt * 1.4;
      const tm = U.uTime.value, m4 = new T.Matrix4(), q4 = new T.Quaternion(), sc = V(1, 1, 1), wrap = v => ((v % 1500) + 2250) % 1500 - 750;
      for (let i = 0; i < this.q.cars; i++) { // coches voladores en carriles; los pequeños y bajos hacen de drones
        const h = k => G.hash(i, k, 5), ew = i % 2, dir = h(1) < .5 ? 1 : -1, a = h(4) * 1500 + dir * (14 + h(2) * 26) * tm, lane = Math.floor(h(3) * 14) * 107, small = h(6) < .3;
        sc.setScalar(small ? .35 : 1); m4.compose(V(wrap((ew ? a : lane) - p.x), wrap((ew ? lane : a) - p.y), (small ? 16 : 34) + h(5) * (small ? 8 : 60)), q4.setFromAxisAngle(V(0, 0, 1), ew ? -dir * Math.PI / 2 : dir > 0 ? 0 : Math.PI), sc); this.cars.setMatrixAt(i, m4);
      }
      this.cars.instanceMatrix.needsUpdate = true;
      this.sun.position.set(-Math.sin(cam.heading) * 5 + 3, -Math.cos(cam.heading) * 5, 7);
      this.grid.material.uniforms.o.value.set(p.x % 5, p.y % 5);
      // la estela se guarda en metros relativos al jugador para no perder precisión lejos del origen
      const tr = this.trailPts; if (!tr.length || Math.hypot(tr[0][0] - p.x, tr[0][1] - p.y) > .7) { tr.unshift([p.x, p.y, p.heading]); if (tr.length > this.trailN) tr.pop(); }
      const pa = this.trail.geometry.attributes.position; for (let i = 0; i < this.trailN; i++) { const q = i ? tr[Math.min(i, tr.length - 1)] : [p.x, p.y, p.heading], s = Math.sin(q[2]), c = Math.cos(q[2]), x = q[0] - p.x - s * .5, y = q[1] - p.y - c * .5; pa.setXYZ(i * 2, x - c * .06, y + s * .06, .04); pa.setXYZ(i * 2 + 1, x + c * .06, y - s * .06, .04); }
      this.trail.position.set(p.x, p.y, 0); pa.needsUpdate = true; this.trail.material.uniforms.k.value = Math.min(1, p.v / 7) * glow;
      this.root.position.set(-p.x, -p.y, 0); this.mroot.position.copy(this.root.position);

      const look = cam.height / Math.tan(cam.down), map = this.map;
      const from = this.proj.toLngLat(cam.x, cam.y), to = this.proj.toLngLat(cam.x + Math.sin(cam.heading) * look, cam.y + Math.cos(cam.heading) * look);
      map.setVerticalFieldOfView(cam.fov);
      map.jumpTo(map.calculateCameraOptionsFromTo(new maplibregl.LngLat(...from), cam.height, new maplibregl.LngLat(...to), 0));
      map.redraw();
      if (this.q.bloom) { const b = this.bloom, cv = map.getCanvas(), w = Math.max(2, cv.width >> 3), h = Math.max(2, cv.height >> 3); if (b.width !== w || b.height !== h) { b.width = w; b.height = h; } this.bctx.drawImage(cv, 0, 0, w, h); }
    }
    draw(mat) {
      const [mx, my] = this.proj.toMerc(this.px, this.py), k = 1 / this.proj.k, P = this.cam.projectionMatrix;
      P.fromArray(mat).multiply(new T.Matrix4().makeTranslation(mx, my, 0)).scale(V(k, -k, k)); this.cam.projectionMatrixInverse.copy(P).invert();
      const r = this.renderer; r.resetState(); this.gl.depthRange(0, 1);
      // 1) cielo, bruma y reflejos en el suelo mojado; 2) el mundo de verdad encima
      r.clearDepth(); r.render(this.mirror, this.cam); r.clearDepth(); r.render(this.scene, this.cam); r.resetState();
    }
    destroy() { this.renderer.dispose(); this.map.remove(); }
  }
  window.World = World; window.Rider = Rider;
})();
