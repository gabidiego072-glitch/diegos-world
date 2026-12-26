// Escena 3D: sala, materiales, objetos del nivel, bola, estela y partículas.
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MUNDOS, BOLAS, dibujo, sello } from './mundos.js';
import { pose } from './fisica.js';
import { RECIPIENTES } from './recipientes.js';

const Z = -2.4, FRENTE = 2;
export class Escena {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.02; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.dpr = Math.min(devicePixelRatio || 1, 2); this.lento = 0;
    this.s = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(28, 2, 1, 120);
    this.sol = new THREE.DirectionalLight('#fff3dd', 2.3); this.sol.position.set(-6, 15, 12); this.sol.target.position.set(1, 2, 0); this.sol.castShadow = true;
    const sh = this.sol.shadow; sh.mapSize.set(1536, 1536); sh.radius = 5; sh.bias = -.0006; sh.normalBias = .03; Object.assign(sh.camera, { left: -13, right: 13, top: 10, bottom: -9, near: 1, far: 45 });
    this.s.add(this.sol, this.sol.target);
    this.nivel = new THREE.Group(); this.s.add(this.nivel); this.parts = []; this.temblor = 0; this.tex = {}; this.anim = 0;
    this.pared0 = new THREE.Color(); this.suelo0 = new THREE.Color();
  }
  async textura(n, { rep = 0, srgb = true } = {}) {
    const b = await (await fetch(`assets/tex/${n}`)).blob(), im = new Image(), u = URL.createObjectURL(b);
    await new Promise((ok, mal) => { im.onload = ok; im.onerror = mal; im.src = u; });
    const t = new THREE.Texture(im); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } t.anisotropy = 4; t.needsUpdate = true; return t;
  }
  async cargar(avance) {
    let n = 0; const tot = 12 + BOLAS.length, paso = p => p.then(v => (avance(++n / tot), v)), X = this.tex;
    const cargas = [['lino.jpg', 'lino', { rep: 1 }], ['lino_n.jpg', 'linoN', { rep: 1, srgb: false }], ['madera.jpg', 'madera', { rep: 1 }], ['madera_n.jpg', 'maderaN', { rep: 1, srgb: false }], ['pintura_n.jpg', 'pinturaN', { rep: 1, srgb: false }],
      ['luz_pared.jpg', 'luzP', { srgb: false }], ['luz_suelo.jpg', 'luzS', { srgb: false }], ['n_basket.jpg', 'n_basket', { srgb: false }], ['n_golf.jpg', 'n_golf', { srgb: false }], ['n_lava.jpg', 'n_lava', { srgb: false }], ...BOLAS.map(b => [`b_${b.id}.jpg`, 'b_' + b.id, {}])]
      .map(([f, k, o]) => paso(this.textura(f, o)).then(t => { X[k] = t; }));
    const env = paso(this.textura('entorno.png', { srgb: false })).then(t => this.entorno(t.image));
    const glb = paso(fetch('assets/modelos.json').then(r => r.json())).then(j => new GLTFLoader().parseAsync(Uint8Array.from(atob(j.glb), c => c.charCodeAt(0)).buffer, '')).then(g => {
      this.mod = {}; for (const o of [...g.scene.children]) { const ms = []; o.traverse(m => m.isMesh && ms.push({ g: m.geometry, zona: m.material.name })); this.mod[o.name] = ms; } });
    await Promise.all([...cargas, env, glb]); this.sala(); this.crearBola(); this.crearFx();
  }
  entorno(im) { // deshace la compresión de rango del HDR horneado en Blender
    const c = document.createElement('canvas'), w = c.width = im.width, h = c.height = im.height, g = c.getContext('2d'); g.drawImage(im, 0, 0);
    const p = g.getImageData(0, 0, w, h).data, f = new Uint16Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (y * w + x) * 4, b = ((h - 1 - y) * w + x) * 4; for (let k = 0; k < 3; k++) f[b + k] = THREE.DataUtils.toHalfFloat((p[a + k] / 255) ** 3 * 16); f[b + 3] = 15360; }
    const t = new THREE.DataTexture(f, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    const pm = new THREE.PMREMGenerator(this.r); this.s.environment = pm.fromEquirectangular(t).texture; this.s.environmentIntensity = 1.05; pm.dispose(); t.dispose();
  }
  sala() {
    const X = this.tex, plano = (w, h, u) => { const g = new THREE.PlaneGeometry(w, h), p = g.attributes.position, uv = g.attributes.uv, uv1 = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const r = u(p.getX(i), p.getY(i)); uv.setXY(i, r[0], r[1]); uv1[i * 2] = r[2]; uv1[i * 2 + 1] = r[3]; } g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2)); return g; };
    // La luz horneada mide 28 de ancho; más allá se repite el borde
    for (const t of [X.luzP, X.luzS]) t.channel = 1;
    this.mPared = new THREE.MeshStandardMaterial({ map: X.lino, normalMap: X.linoN, normalScale: new THREE.Vector2(.9, .9), roughness: .95, lightMap: X.luzP, lightMapIntensity: 2.5, envMapIntensity: .25 });
    const pared = new THREE.Mesh(plano(90, 70, (x, y) => [x / 5, y / 5, (x + 14) / 28, (y + 25) / 14]), this.mPared); pared.position.set(0, 25, Z); pared.receiveShadow = true;
    this.mSuelo = new THREE.MeshPhysicalMaterial({ map: X.madera, normalMap: X.maderaN, normalScale: new THREE.Vector2(.7, .7), roughness: .5, clearcoat: .35, clearcoatRoughness: .35, lightMap: X.luzS, lightMapIntensity: 1.9, envMapIntensity: .5 });
    const suelo = new THREE.Mesh(plano(90, FRENTE - Z, (x, y) => [x / 7, y / 7 * 2.2, (x + 14) / 28, (y + 2.2) / 4.4]), this.mSuelo); suelo.rotation.x = -Math.PI / 2; suelo.position.set(0, 0, (FRENTE + Z) / 2); suelo.receiveShadow = true;
    this.mCanto = new THREE.MeshStandardMaterial({ map: X.madera, normalMap: X.maderaN, roughness: .6, envMapIntensity: .6 });
    const canto = new THREE.Mesh(plano(90, 50, (x, y) => [x / 7, y / 7, 0, 0]), this.mCanto); canto.position.set(0, -25, FRENTE);
    const filo = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 90, 8), this.mCanto); filo.rotation.z = Math.PI / 2; filo.position.set(0, -.05, FRENTE - .03);
    this.s.add(pared, suelo, canto, filo);
    this.mCristal = new THREE.MeshPhysicalMaterial({ color: '#bff5dc', transparent: true, opacity: .2, roughness: .04, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide });
    this.mBisel = new THREE.MeshBasicMaterial({ color: '#eafff6', transparent: true, opacity: .55 });
    for (const s of [-1, 1]) {
      const v = new THREE.Mesh(new THREE.BoxGeometry(.32, 60, FRENTE - Z - .1), this.mCristal); v.position.set(s * 8.16, 30, (FRENTE + Z) / 2); v.renderOrder = 5;
      for (const dx of [-.15, .15]) { const e = new THREE.Mesh(new THREE.BoxGeometry(.025, 60, .025), this.mBisel); e.position.set(s * 8.16 + dx, 30, FRENTE - .05); e.renderOrder = 6; this.s.add(e); } this.s.add(v);
    }
    this.mTinta = new THREE.MeshBasicMaterial({ transparent: true, opacity: .8, depthWrite: false }); this.tinta = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mTinta); this.tinta.position.z = Z + .02; this.s.add(this.tinta);
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,.75)'); q.addColorStop(.5, 'rgba(0,0,0,.3)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
    this.tMancha = new THREE.CanvasTexture(c); this.gMancha = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  }
  mancha(op = .6) { const m = new THREE.Mesh(this.gMancha, new THREE.MeshBasicMaterial({ map: this.tMancha, transparent: true, depthWrite: false, opacity: op, polygonOffset: true, polygonOffsetFactor: -2 })); m.renderOrder = 1; return m; }
  crearBola() {
    this.bola = new THREE.Group(); this.giro = new THREE.Group(); this.mBola = new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: .06 });
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 36), this.mBola); m.castShadow = true; m.rotation.set(.35, .3, .5); this.esfera = m; this.giro.add(m); this.bola.add(this.giro); this.s.add(this.bola);
    this.sombra = this.mancha(.7); this.s.add(this.sombra); this.aplasta = 0; this.eje = 0;
    // Estela amarilla afilada
    this.NE = 30; this.pos = []; const g = this.gEst = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.NE * 6), 3)); const id = []; for (let i = 0; i < this.NE - 1; i++) { const a = i * 2; id.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(id);
    this.mEst = new THREE.MeshBasicMaterial({ color: '#ffe11a', side: THREE.DoubleSide, toneMapped: false, transparent: true, opacity: .95 }); this.est = new THREE.Mesh(g, this.mEst); this.est.frustumCulled = false; this.s.add(this.est);
  }
  ponerBola(b) {
    const X = this.tex, m = this.mBola; m.map = X['b_' + b.id]; m.normalMap = b.n ? X['n_' + b.id] : null; m.normalScale.set(1.3, 1.3); m.roughness = b.rug; m.metalness = b.metal || 0; m.clearcoat = b.rug > .5 || b.metal ? 0 : 1;
    m.emissiveMap = b.brillo ? m.map : null; m.emissive.set(b.brillo ? '#ffffff' : '#000000'); m.emissiveIntensity = b.brillo ? 1.1 : 0; m.needsUpdate = true;
    this.radio = b.r; this.esfera.scale.setScalar(b.r); this.mEst.color.set(b.brillo ? '#ff8a1a' : '#ffe11a');
  }
  crearFx() {
    const g = this.mod.estrella[0].g; this.mEstr = new THREE.MeshStandardMaterial({ color: '#ffc814', metalness: .35, roughness: .25, emissive: '#ff9d00', emissiveIntensity: .45 });
    this.iEst = new THREE.InstancedMesh(g, this.mEstr, 40); this.iPol = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .7 }), 90);
    for (const i of [this.iEst, this.iPol]) { i.frustumCulled = false; i.count = 0; this.s.add(i); } this.iPol.setColorAt(0, new THREE.Color()); this.o = new THREE.Object3D();
  }
  caja(w, h, d) { // caja redondeada con UV a escala real
    const r = Math.min(.07, w / 3, h / 3), g = new THREE.BoxGeometry(w, h, d, 6, 6, 6), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, v = new THREE.Vector3(), c = new THREE.Vector3(), H = [w / 2, h / 2, d / 2];
    for (let i = 0; i < p.count; i++) {
      const q = [p.getX(i), p.getY(i), p.getZ(i)].map((a, k) => { const u = Math.round((a / H[k] + 1) * 3), s = u <= 3 ? -1 : 1, e = Math.min(u, 6 - u); return u === 3 ? 0 : s * (H[k] - [0, r * .35, r * 1.01][e]); });
      v.fromArray(q); c.set(...q.map((a, k) => Math.max(-H[k] + r, Math.min(H[k] - r, a)))); const dn = v.clone().sub(c), nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
      if (dn.lengthSq() > 1e-9) { dn.normalize(); v.copy(c).addScaledVector(dn, r); n.setXYZ(i, dn.x, dn.y, dn.z); }
      p.setXYZ(i, v.x, v.y, v.z); w > h * 1.2 || h < 1.2 ? uv.setXY(i, (nx > .5 ? v.z : v.x) / 3 + .3, (ny > .5 ? v.z : v.y) / 3 + .13) : uv.setXY(i, (ny > .5 ? v.z : v.y) / 3 + .3, (nx > .5 ? v.z : v.x) / 3 + .13);
    } return g;
  }
  montar(L, idx, espejo = false, entrada = true) {
    const W = MUNDOS[idx], X = this.tex; this.mundo = W;
    this.nivel.traverse(o => { if (o.userData.propia) o.geometry.dispose(); }); this.mats?.forEach(m => { m.map?.userData.propia && m.map.dispose(); m.dispose(); }); this.nivel.clear(); this.items = [];
    const madera = W.mat === 'madera', prop = { roughness: madera ? .55 : .42, map: madera ? X.madera : null, normalMap: madera ? X.maderaN : X.pinturaN, envMapIntensity: .9 };
    const mC = W.col.map(c => new THREE.MeshStandardMaterial({ ...prop, color: c })), mS = W.col.map(c => new THREE.MeshPhysicalMaterial({ color: c, roughness: .3, clearcoat: 1, clearcoatRoughness: .08 }));
    const mE = W.col.map(c => new THREE.MeshStandardMaterial({ color: new THREE.Color(c).multiplyScalar(.16), roughness: .45 }));
    const pf = RECIPIENTES[L.j[0]], alto = pf.p[pf.p.length - 1][1];
    const tS = new THREE.CanvasTexture(sello(W.sello, 1 - pf.borde / 2 / alto, Math.min(1, pf.borde / alto * 1.15))); tS.colorSpace = THREE.SRGBColorSpace; tS.flipY = false; tS.userData.propia = 1; tS.anisotropy = 4;
    const esm = (c, map) => new THREE.MeshPhysicalMaterial({ color: c, map: map || null, roughness: .3, clearcoat: .9, clearcoatRoughness: .12, vertexColors: true, side: THREE.DoubleSide });
    const mJ = { cuerpo: esm(W.cuerpo, tS), borde: esm(W.borde), dentro: esm(new THREE.Color(W.borde).multiplyScalar(.75)) }, mCuerda = new THREE.MeshStandardMaterial({ color: '#e9dcc0', roughness: .9 });
    this.mats = [...mC, ...mS, ...mE, ...Object.values(mJ), mCuerda];
    const malla = (g, m, pad, propia) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.userData.propia = propia; pad.add(o); return o; };
    const poner = (o, i) => {
      const G = new THREE.Group(), c = o.c || 0;
      if (o.k === 'b') {
        const lado = Math.min(o.w, o.h), cuad = Math.max(o.w, o.h) / lado < 1.35, d = cuad ? Math.min(1.8, Math.max(1, lado)) : 1.7; malla(this.caja(o.w, o.h, d), mC[c], G, 1);
        if (cuad && lado >= .8 && !madera) for (const p of this.mod[W.emblema]) { const e = malla(p.g, mE[c], G); e.castShadow = false; e.scale.set(lado * .5, lado * .5, .5); e.position.z = d / 2 + .005; }
      } else if (o.k === 's') malla(this.gEsf ||= new THREE.SphereGeometry(1, 40, 28), mS[c], G).scale.setScalar(o.r);
      else if (o.k === 'r') for (const p of this.mod.aro) { const m = malla(p.g, this.mAro(mS[c]), G); m.scale.set(o.w / 2, o.h / .72, o.w / 2); }
      if (o.m?.L) { const L = o.m.L, h = malla(this.gCue ||= new THREE.CylinderGeometry(.035, .035, 1, 8), mCuerda, G); h.scale.y = L + 30; h.position.y = (L + 30) / 2; }
      this.nivel.add(G); this.items.push({ o, G, i }); return G;
    };
    L.o.forEach(poner);
    const jo = { k: 'j', tipo: L.j[0], x: L.j[1], y: L.j[2] || 0, m: L.jm }, J = new THREE.Group(); for (const p of this.mod['j_' + jo.tipo]) malla(p.g, mJ[p.zona], J);
    this.nivel.add(J); this.items.push({ o: jo, G: J, i: L.o.length }); this.jarra = J;
    for (const it of this.items) { const o = it.o, base = o.k === 'j' ? o.y : o.k === 'b' && !o.a ? o.y - o.h / 2 : 9; if (Math.abs(base) < .02 && !o.m?.y) { const w = o.k === 'j' ? 3.1 : o.w * 1.35, s = this.mancha(.55); s.scale.set(w, 1, o.k === 'j' ? 3.1 : 2.4); it.som = s; s.position.set(o.x, .012, .05); this.nivel.add(s); } }
    // Dibujo de la pared, en el hueco más despejado
    this.mTinta.map?.dispose(); const tt = new THREE.CanvasTexture(dibujo(W.dib)); tt.colorSpace = THREE.SRGBColorSpace; tt.anisotropy = 4; this.mTinta.map = tt; this.mTinta.needsUpdate = true;
    let mejor = -1; for (let x = -4.5; x <= 4.5; x += 1.5) for (const y of [4.6, 5.4]) { let d = 9 - Math.abs(x) * .12; for (const o of [...L.o, { x: L.j[1], y: (L.j[2] || 0) + 1.3 }]) d = Math.min(d, Math.hypot(o.x - x, (o.y - y)) - Math.min(1.5, Math.max(o.w || 1, o.h || 1) * .3)); if (d > mejor) { mejor = d; this.tinta.position.x = x * 1.08; this.tinta.position.y = y; } }
    this.tinta.scale.set(espejo ? -3.9 : 3.9, 3.9, 1);
    this.pared1 = new THREE.Color(W.pared); this.suelo1 = new THREE.Color(W.suelo); if (!entrada) { this.pared0.copy(this.pared1); this.suelo0.copy(this.suelo1); }
    this.anim = entrada ? 0 : 9; this.pos.length = 0;
  }
  mAro(m) { m.side = THREE.DoubleSide; m.vertexColors = true; return m; }
  medir(w, h) {
    this.w = w; this.h = h; const c = this.cam, asp = w / h, tan = Math.tan(c.fov * Math.PI / 360); this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false);
    const alto = 9.35, ancho = 17.3, d = Math.max(alto / 2 / tan, ancho / 2 / tan / asp); c.aspect = asp; this.dist = d; this.ojo = 4.7;
    const vis = 2 * d * tan, sobra = vis - alto, abajo = -.95 - sobra * .3; this.centro = abajo + vis / 2; this.vis = vis; this.camara(0, 0);
  }
  camara(dx, dy) { // cámara frontal con desplazamiento óptico: sin deformar las verticales
    const c = this.cam; c.position.set(dx, this.ojo + dy, this.dist); c.updateMatrixWorld(); c.updateProjectionMatrix();
    c.projectionMatrix.elements[8] = -dx / (this.vis / 2 * c.aspect); c.projectionMatrix.elements[9] = (this.centro - this.ojo - dy) / (this.vis / 2); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }
  aMundo(px, py) { return [(px / this.w - .5) * this.vis * this.cam.aspect, this.centro + (.5 - py / this.h) * this.vis]; }
  aPantalla(x, y) { return [(x / (this.vis * this.cam.aspect) + .5) * this.w, (.5 - (y - this.centro) / this.vis) * this.h]; }
  golpe(g) {
    if (g.v > 3) { this.aplasta = Math.min(.3, g.v * .014); this.eje = Math.atan2(g.ny, g.nx); }
    if (g.v > 7) { this.temblor = Math.min(.1, g.v * .003); const col = g.mat === 'suelo' ? this.mundo.suelo : g.mat === 'cristal' ? '#eafff6' : g.mat === 'j' ? this.mundo.cuerpo : this.mundo.col[1]; this.polvo(g.x, g.y, col, Math.min(9, g.v * .45 | 0), g); }
  }
  polvo(x, y, col, n, g, f = 1) { for (let i = 0; i < n && this.parts.length < 128; i++) { const a = g ? Math.atan2(g.ny, g.nx) + (Math.random() - .5) * 2.4 : Math.random() * 6.28, v = (1 + Math.random() * 4) * f; this.parts.push({ x, y, z: (Math.random() - .3) * .6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: (Math.random() - .3) * 3 * f, t: 0, d: .35 + Math.random() * .35 * f, s: .035 + Math.random() * .05 * f, c: new THREE.Color(col), g: 9 }); } }
  estrellas(x, y, n, tx, ty) { for (let i = 0; i < n; i++) this.parts.push({ e: 1, x, y, z: 1, x0: x, y0: y, tx, ty, r: Math.random() * 6, cx: x + (Math.random() - .5) * 5, cy: y + 2 + Math.random() * 2.5, t: -i * .05, d: .6, s: .5 + Math.random() * .15, i }); }
  confeti(x, y) { for (const c of ['#ffd21f', '#ff4d6d', '#29c7e8', '#5bd64a', '#ffffff']) this.polvo(x, y, c, 7, { nx: 0, ny: 1 }, 1.9); }
  explosion() { for (const it of this.items) if (it.o.k !== 'j') this.polvo(it.G.position.x, it.G.position.y, this.mundo.col[it.o.c || 0], 9, null, 2.4); this.temblor = .5; }
  cuadro(mundo, alfa, dt, visible, enEstrella) {
    const t = mundo.t, p = this._p ||= {}; this.anim += dt;
    for (const it of this.items) {
      pose(it.o, t, p); it.G.position.set(p.x, p.y, 0); it.G.rotation.z = p.a; const k = Math.min(1, Math.max(0, (this.anim - it.i * .018) / .34)), e = k >= 1 ? 1 : 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2; it.G.scale.setScalar(Math.max(.001, e));
      if (it.som) { it.som.position.x = p.x; it.som.material.opacity = .55 * k; }
    }
    const q = 1 - Math.exp(-dt * 7); this.pared0.lerp(this.pared1, q); this.suelo0.lerp(this.suelo1, q); this.mPared.color.copy(this.pared0); this.mSuelo.color.copy(this.suelo0); this.mCanto.color.copy(this.suelo0).multiplyScalar(.62); this.mCristal.color.copy(this.pared0).lerp(this._bl ||= new THREE.Color('#ffffff'), .35);
    this.mTinta.opacity = Math.min(.8, this.anim * 2);
    const b = mundo.b, x = mundo.px + (b.x - mundo.px) * alfa, y = mundo.py + (b.y - mundo.py) * alfa; this.bola.visible = this.sombra.visible = visible;
    this.bola.position.set(x, y, 0); this.aplasta *= Math.exp(-dt * 13); const a = this.aplasta; this.bola.rotation.z = this.eje; this.bola.scale.set(1 - a, 1 + a * .5, 1 + a * .5); this.giro.rotation.z = b.a - this.eje;
    const alt = Math.max(0, y - this.radio), s = this.radio * (2.9 + alt * .5); this.sombra.position.set(x, .016, .05); this.sombra.scale.set(s, 1, s * .85); this.sombra.material.opacity = .75 * Math.exp(-alt * .9);
    // Estela
    if (mundo.lanzada && visible && !mundo.dentro) { this.pos.unshift([x, y]); if (this.pos.length > this.NE) this.pos.pop(); } else this.pos.pop();
    const P = this.pos, ar = this.gEst.attributes.position, n = P.length; let nx = 0, ny = 0;
    for (let i = 0; i < this.NE; i++) { const c = P[Math.min(i, n - 1)] || [x, y], d = P[Math.min(i + 1, n - 1)] || c, l = Math.hypot(d[0] - c[0], d[1] - c[1]); if (l > 1e-4) { nx = -(d[1] - c[1]) / l; ny = (d[0] - c[0]) / l; } const w = n > 2 && i < n ? this.radio * .3 * (1 - i / n) ** 1.3 : 0; ar.setXYZ(i * 2, c[0] + nx * w, c[1] + ny * w, -.25); ar.setXYZ(i * 2 + 1, c[0] - nx * w, c[1] - ny * w, -.25); } ar.needsUpdate = true;
    // Partículas
    let ne = 0, np = 0; const o = this.o;
    this.parts = this.parts.filter(f => { f.t += dt; if (f.t >= f.d) { if (f.e) enEstrella(f.i); return false; } return true; });
    for (const f of this.parts) if (f.e) { if (f.t < 0 || ne >= 40) continue; const k = f.t / f.d, u = 1 - k; o.position.set(u * u * f.x0 + 2 * u * k * f.cx + k * k * f.tx, u * u * f.y0 + 2 * u * k * f.cy + k * k * f.ty, 1.2); o.rotation.set(0, f.t * 7 + f.r, f.t * 3); o.scale.setScalar(f.s * Math.min(1, f.t * 9) * (1 - k * .35)); o.updateMatrix(); this.iEst.setMatrixAt(ne++, o.matrix); }
    else if (np < 90) { f.vy -= f.g * dt; f.x += f.vx * dt; f.y = Math.max(.03, f.y + f.vy * dt); f.z += f.vz * dt; o.position.set(f.x, f.y, f.z); o.rotation.set(f.t * 9, f.t * 7, 0); o.scale.setScalar(f.s * (1 - (f.t / f.d) ** 2)); o.updateMatrix(); this.iPol.setMatrixAt(np, o.matrix); this.iPol.setColorAt(np++, f.c); }
    this.iEst.count = ne; this.iPol.count = np; this.iEst.instanceMatrix.needsUpdate = this.iPol.instanceMatrix.needsUpdate = true; if (this.iPol.instanceColor) this.iPol.instanceColor.needsUpdate = true;
    this.temblor *= Math.exp(-dt * 9); const T = this.temblor; this.px = (this.px || 0) + ((visible ? x * .045 : 0) - (this.px || 0)) * Math.min(1, dt * 3);
    this.camara(this.px + (Math.random() - .5) * T, (Math.random() - .5) * T); this.r.render(this.s, this.cam);
    // Si el móvil no llega a ~48 fps, baja resolución poco a poco
    if (dt > .0208 && dt < .2) this.lento++; else this.lento = Math.max(0, this.lento - .5); if (this.lento > 50 && this.dpr > 1) { this.dpr = Math.max(1, this.dpr - .25); this.lento = 0; this.medir(this.w, this.h); }
  }
}
