// Escena 3D: biomas renderizados en Blender, piezas del nivel, bola, estela y partículas.
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MUNDOS, BOLAS } from './mundos.js';
import { encendido } from './fisica.js';
import { RECIPIENTES } from './recipientes.js';

const FZ = .46, ATRAS = -1.3, RAD = Math.PI / 180, BL = new THREE.Color('#ffffff'); // las caras delanteras van a ras de la bola: lo que se ve es lo que choca
const BIO = { // capa: lo que cubre los bloques por arriba · luz: color y fuerza del sol
  selva: { capa: '#6cc12e', rug: .9, sol: '#ffe9bd', f: 2.7, noche: '#a9c4ff', aire: ['#a7e04a', '#f2d24a'], polvo: '#b9a67a', suelo: '#ffffff' },
  dulces: { capa: '#ff7ab8', rug: .18, brillo: 1, sol: '#fff1dc', f: 2.4, noche: '#e0c4ff', aire: ['#ffffff', '#ffd0ea'], polvo: '#ffd89a', suelo: '#ffffff' },
  hielo: { capa: '#ffffff', rug: .7, sol: '#ffeedd', f: 2.3, noche: '#b8d0ff', aire: ['#ffffff', '#ffffff'], polvo: '#e8f8ff', suelo: '#ffffff' },
  espacio: { capa: '#30e8ff', neon: 1, rug: .3, sol: '#dfe4ff', f: 2.6, noche: '#ffc8d8', aire: ['#8fe8ff', '#ff9ae0'], polvo: '#b8c4e8', suelo: '#ffffff' },
  volcan: { capa: '#d9cbd6', rug: .95, sol: '#ffd0b0', f: 2.8, noche: '#d8c4ff', aire: ['#ffb03a', '#ff5a1a'], polvo: '#8a6a68', suelo: '#ffffff' },
};
const ancla = (n = 1) => Math.random() * n;
export class Escena {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.dpr = Math.min(devicePixelRatio || 1, 2); this.lento = 0; this.s = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(14, 2, 5, 200);
    this.sol = new THREE.DirectionalLight('#fff3dd', 2.6); this.sol.position.set(-7, 15, 15); this.sol.target.position.set(1, 2, 0); this.sol.castShadow = true;
    const sh = this.sol.shadow; sh.mapSize.set(1536, 1536); sh.radius = 4; sh.bias = -.0006; sh.normalBias = .03; Object.assign(sh.camera, { left: -13, right: 13, top: 11, bottom: -9, near: 1, far: 50 });
    this.contra = new THREE.DirectionalLight('#ffffff', 1.1); this.contra.position.set(9, 9, -8); this.hem = new THREE.HemisphereLight('#ffffff', '#a08a90', .55); this.s.add(this.sol, this.sol.target, this.contra, this.hem);
    this.nivel = new THREE.Group(); this.s.add(this.nivel); this.parts = []; this.temblor = 0; this.tex = {}; this.anim = 0; this.bios = {}; this.items = []; this.guia = []; this.fant = []; this.t = 0;
  }
  async textura(n, { rep = 0, srgb = true } = {}) {
    const b = await (await fetch(`assets/tex/${n}`)).blob(), im = new Image(), u = URL.createObjectURL(b);
    await new Promise((ok, mal) => { im.onload = ok; im.onerror = mal; im.src = u; }); URL.revokeObjectURL(u);
    const t = new THREE.Texture(im); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; return t;
  }
  una(k, f, o) { return this.tex[k] ||= this.textura(f, o); } // promesa compartida
  async cargar(avance, primero = 0) {
    let n = 0; const tot = 8, paso = p => p.then(v => (avance(++n / tot), v));
    const glb = fetch('assets/modelos.json').then(r => r.json()).then(j => new GLTFLoader().parseAsync(Uint8Array.from(atob(j.glb), c => c.charCodeAt(0)).buffer, '')).then(g => {
      this.mod = {}; for (const o of [...g.scene.children]) { const ms = []; o.traverse(m => m.isMesh && ms.push({ g: m.geometry, zona: m.material.name })); this.mod[o.name] = ms; } });
    this.tb = {}; const bolas = BOLAS.map(b => this.textura(`b_${b.id}.jpg`).then(t => { this.tb['b_' + b.id] = t; })), rel = BOLAS.filter(b => b.n).map(b => this.textura(`n_${b.id}.jpg`, { srgb: false }).then(t => { this.tb['n_' + b.id] = t; }));
    await Promise.all([paso(glb), paso(Promise.all(bolas)), paso(Promise.all(rel)), paso(this.textura('q_roto.jpg', { rep: 1 }).then(t => { this.tRoto = t; })), paso(this.textura('q_lava.jpg', { rep: 1 }).then(t => { this.tLava = t; })), paso(this.bioma(primero))]);
    this.sala(); this.crearBola(); this.crearFx(); avance(1);
  }
  async bioma(idx) { // fondo, reflejos y materiales de un mundo (se guardan)
    const W = MUNDOS[idx], k = W.bio + '_' + W.hora; if (this.bios[k]) return this.bios[k];
    const [fondo, env, q, qn, qe] = await Promise.all([this.una('f' + k, `f_${k}.webp`), this.una('e' + k, `e_${k}.png`, { srgb: false }), this.una('q' + W.bio, `q_${W.bio}.jpg`, { rep: 1 }), this.una('n' + W.bio, `q_${W.bio}_n.jpg`, { rep: 1, srgb: false }), W.bio === 'volcan' ? this.una('g', 'q_volcan_e.jpg', { rep: 1 }) : null]);
    return this.bios[k] ||= { fondo, env: this.entorno(env.image), q, qn, qe };
  }
  entorno(im) { // deshace la compresión de rango del HDR horneado en Blender
    const c = document.createElement('canvas'), w = c.width = im.width, h = c.height = im.height, g = c.getContext('2d'); g.drawImage(im, 0, 0);
    const p = g.getImageData(0, 0, w, h).data, f = new Uint16Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (y * w + x) * 4, b = ((h - 1 - y) * w + x) * 4; for (let k = 0; k < 3; k++) f[b + k] = THREE.DataUtils.toHalfFloat((p[a + k] / 255) ** 3 * 16); f[b + 3] = 15360; }
    const t = new THREE.DataTexture(f, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    const pm = new THREE.PMREMGenerator(this.r), e = pm.fromEquirectangular(t).texture; pm.dispose(); t.dispose(); return e;
  }
  lienzo(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
  radial(...p) { return this.lienzo(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [a, c] of p) q.addColorStop(a, c); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }); }
  sala() {
    this.fondo = [0, 1].map(i => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false, opacity: 0 })); m.renderOrder = -10 + i; m.position.z = -9; this.s.add(m); return m; }); this.fa = 0;
    this.tHalo = this.radial([0, 'rgba(255,255,255,1)'], [.25, 'rgba(255,255,255,.45)'], [.6, 'rgba(255,255,255,.1)'], [1, 'rgba(255,255,255,0)']); this.tMancha = this.radial([0, 'rgba(0,0,0,.8)'], [.5, 'rgba(0,0,0,.32)'], [1, 'rgba(0,0,0,0)']);
    this.gMancha = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.gEsf = new THREE.SphereGeometry(1, 40, 28); this.gCil = new THREE.CylinderGeometry(1, 1, 1, 40); this.marco = new THREE.Group(); this.s.add(this.marco);
    this.mSuelo = new THREE.MeshStandardMaterial(); this.mCapaS = new THREE.MeshPhysicalMaterial();
    const suelo = new THREE.Mesh(this.caja(90, 40, 3.4, .1), this.mSuelo); suelo.position.set(0, -20, -.75); suelo.receiveShadow = true;
    this.capaS = new THREE.Mesh(this.geoCapa(50, 6, 3.4, 77), this.mCapaS); this.capaS.position.set(0, -3.03, -.75); this.capaS.receiveShadow = true; this.marco.add(suelo, this.capaS); this.pilares = [];
    for (const s of [-1, 1]) { const p = new THREE.Mesh(this.caja(1.5, 60, 2.2, .1), this.mSuelo); p.position.set(s * 8.75, 30, -.6); p.castShadow = p.receiveShadow = true; this.marco.add(p); }
  }
  // Bloque redondeado con textura a escala real
  caja(w, h, d, rr = .07, u0 = 0, v0 = 0) {
    const r = Math.min(rr, w / 2.2, h / 2.2, d / 2.2), S = rr > .1 ? 10 : 6, M = S / 2, g = new THREE.BoxGeometry(w, h, d, S, S, S), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, v = new THREE.Vector3(), c = new THREE.Vector3(), H = [w / 2, h / 2, d / 2];
    for (let i = 0; i < p.count; i++) {
      const q = [p.getX(i), p.getY(i), p.getZ(i)].map((a, k) => { const u = Math.round((a / H[k] + 1) * M), s = u < M ? -1 : 1, e = Math.min(u, S - u); return u === M ? 0 : s * (H[k] - r * (1 - Math.cos(Math.min(1, e / (M - 1)) * Math.PI / 2 * 1) ) * 1.0 - (e ? 0 : 0)); });
      v.fromArray(q); c.set(...q.map((a, k) => Math.max(-H[k] + r, Math.min(H[k] - r, a)))); const dn = v.clone().sub(c), nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
      if (dn.lengthSq() > 1e-9) { dn.normalize(); v.copy(c).addScaledVector(dn, r); n.setXYZ(i, dn.x, dn.y, dn.z); }
      p.setXYZ(i, v.x, v.y, v.z); uv.setXY(i, (nx > .5 ? v.z : v.x) / 3 + u0, (ny > .5 ? v.z : v.y) / 3 + v0);
    } return g;
  }
  // Capa que chorrea por el borde de arriba: hierba, glaseado, nieve, neón o lava
  geoCapa(w, h, d, sem = 1) {
    const s = new THREE.Shape(), x0 = -w / 2 - .035, x1 = w / 2 + .035, top = h / 2 + .03, az = i => { const q = Math.sin(i * 91.7 + sem * 13.3) * 4375.5; return q - Math.floor(q); }, bio = this.capaBio, n = Math.max(2, Math.round((x1 - x0) / .42)), dx = (x1 - x0) / n, mx = Math.min(.55, h * .5);
    s.moveTo(x0, top); s.lineTo(x1, top);
    if (bio === 'espacio') { s.lineTo(x1, top - .12); s.lineTo(x0, top - .12); }
    else { const pico = bio === 'selva'; let y = top - .12 - az(0) * mx * .5; s.lineTo(x1, y);
      for (let i = 0; i < n; i++) { const X = x1 - dx * (i + 1), y2 = top - .1 - (az(i + 1) ** 1.6) * mx, bajo = Math.min(y, y2) - (pico ? .05 : .11) - az(i + 40) * .06; if (pico) for (let k = 1; k <= 3; k++) { const a = X + dx * (1 - k / 3); s.lineTo(a + dx / 6, y + (y2 - y) * k / 3 - .1 - az(i * 3 + k) * .1); s.lineTo(a, y + (y2 - y) * k / 3); } else { s.bezierCurveTo(X + dx * .95, bajo, X + dx * .6, bajo, X + dx * .5, (y + y2) / 2); s.bezierCurveTo(X + dx * .4, y2 + .06, X + dx * .1, y2 + .04, X, y2); } y = y2; } }
    s.lineTo(x0, top); const neon = bio === 'espacio', g = new THREE.ExtrudeGeometry(s, { depth: neon ? .02 : d + .02, bevelEnabled: true, bevelThickness: .03, bevelSize: .02, bevelSegments: 2, curveSegments: 5 }); g.translate(0, 0, neon ? d / 2 - .01 : -d / 2 - .01); return g;
  }
  mancha(op = .6) { const m = new THREE.Mesh(this.gMancha, new THREE.MeshBasicMaterial({ map: this.tMancha, transparent: true, depthWrite: false, opacity: op, polygonOffset: true, polygonOffsetFactor: -2 })); m.renderOrder = 1; return m; }
  halo(c, t, op = .8) { const m = this.usar(new THREE.MeshBasicMaterial({ map: this.tHalo, color: c, transparent: true, depthWrite: false, opacity: op, blending: THREE.AdditiveBlending, toneMapped: false })), o = new THREE.Mesh(this.gPlano ||= new THREE.PlaneGeometry(1, 1), m); o.scale.set(t, t, 1); o.renderOrder = 4; return o; }
  usar(m) { this.mats.push(m); return m; }
  crearBola() {
    this.bola = new THREE.Group(); this.giro = new THREE.Group(); this.mBola = new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: .06 });
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 36), this.mBola); m.castShadow = true; m.rotation.set(.35, .3, .5); this.esfera = m; this.giro.add(m); this.bola.add(this.giro); this.s.add(this.bola);
    this.sombra = this.mancha(.7); this.s.add(this.sombra); this.aplasta = 0; this.eje = 0;
    this.NE = 34; this.pos = []; const g = this.gEst = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.NE * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.NE * 8), 4)); const id = []; for (let i = 0; i < this.NE - 1; i++) { const a = i * 2; id.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); for (const k of [a, a + 1]) g.attributes.color.setXYZW(k, 1, 1, 1, .85 * (1 - i / this.NE)); } g.setIndex(id);
    this.mEst = new THREE.MeshBasicMaterial({ color: '#ffe11a', side: THREE.DoubleSide, toneMapped: false, transparent: true, vertexColors: true, depthWrite: false }); this.est = new THREE.Mesh(g, this.mEst); this.est.frustumCulled = false; this.est.renderOrder = 3; this.s.add(this.est);
  }
  ponerBola(b) {
    const X = this.tb, m = this.mBola; m.map = X['b_' + b.id]; m.normalMap = b.n ? X['n_' + b.id] : null; m.normalScale.set(1.3, 1.3); m.roughness = b.rug; m.metalness = b.metal || 0; m.clearcoat = b.rug > .5 || b.metal ? 0 : 1;
    m.emissiveMap = m.map; m.emissive.set('#ffffff'); m.emissiveIntensity = b.brillo ? 1.1 : .12; m.needsUpdate = true; this.radio = b.r; this.esfera.scale.setScalar(b.r); this.mEst.color.set(b.brillo ? '#ff8a1a' : '#ffe11a');
  }
  crearFx() {
    const g = this.mod.estrella[0].g; this.mEstr = new THREE.MeshStandardMaterial({ color: '#ffc814', metalness: .35, roughness: .25, emissive: '#ff9d00', emissiveIntensity: .5 });
    this.iEst = new THREE.InstancedMesh(g, this.mEstr, 40); this.iPol = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .6 }), 130); this.iPun = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 16), new THREE.MeshBasicMaterial({ transparent: true, opacity: .85, toneMapped: false, depthTest: false, depthWrite: false }), 90); this.iPun.renderOrder = 8;
    for (const i of [this.iEst, this.iPol, this.iPun]) { i.frustumCulled = false; i.count = 0; this.s.add(i); } this.iPol.setColorAt(0, BL); this.iPun.setColorAt(0, BL); this.o = new THREE.Object3D();
    const hoja = this.lienzo(64, 64, c => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(6, 32); c.quadraticCurveTo(32, 2, 58, 32); c.quadraticCurveTo(32, 62, 6, 32); c.fill(); }); this.tAire = { hoja, punto: this.tHalo };
    const N = 70, p = new THREE.BufferGeometry(); p.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); p.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); this.mAire = new THREE.PointsMaterial({ size: .3, map: hoja, transparent: true, depthWrite: false, vertexColors: true, toneMapped: false }); this.aire = new THREE.Points(p, this.mAire); this.aire.frustumCulled = false; this.s.add(this.aire); this.motas = [...Array(N)].map(() => ({ x: ancla(22) - 11, y: ancla(12), z: -7 + ancla(9), f: ancla(6.28), v: .4 + ancla(.8) }));
  }
  ambientar(idx, B, ya) {
    const W = MUNDOS[idx], b = BIO[W.bio]; this.bAct = W.bio; this.s.environment = B.env; this.s.environmentIntensity = W.hora === 'noche' ? 1.3 : .9; this.sol.color.set(W.hora === 'noche' ? b.noche : b.sol); this.sol.intensity = b.f * (W.hora === 'noche' ? .95 : 1);
    this.contra.color.set({ selva: '#e8ffd0', dulces: '#ffc0e8', hielo: '#c8e8ff', espacio: '#a0b0ff', volcan: '#ff8a4a' }[W.bio]); this.contra.intensity = 1.5;
    const f = this.fondo[this.fa ^= 1]; f.material.map = B.fondo; f.material.needsUpdate = true; f.userData.esp = W.esp; f.renderOrder = -9; const o = this.fondo[this.fa ^ 1]; o.renderOrder = -10; f.material.opacity = ya ? 1 : 0; this.medirFondo();
    Object.assign(this.mSuelo, { map: B.q, normalMap: B.qn, roughness: W.bio === 'hielo' ? .25 : W.bio === 'espacio' ? .4 : .8, metalness: W.bio === 'espacio' ? .45 : 0, emissiveMap: B.qe || null }); this.mSuelo.color.set(W.col[0]).multiplyScalar(.86); this.mSuelo.normalScale.setScalar(W.bio === 'dulces' ? .55 : .9); this.mSuelo.emissive.set(B.qe ? '#ffffff' : '#000000'); this.mSuelo.emissiveIntensity = .9; this.mSuelo.needsUpdate = true;
    this.capaBio = W.bio; this.vestir(this.mCapaS, b); this.mCapaS.needsUpdate = true; this.capaS.geometry.dispose(); this.capaS.geometry = this.geoCapa(50, 6, 3.4, 77);
    const a = this.aire.geometry.attributes.color, c1 = new THREE.Color(b.aire[0]), c2 = new THREE.Color(b.aire[1]), q = new THREE.Color(); for (let i = 0; i < a.count; i++) { q.copy(c1).lerp(c2, Math.random()); a.setXYZ(i, q.r, q.g, q.b); } a.needsUpdate = true; this.mAire.map = W.bio === 'selva' ? this.tAire.hoja : this.tAire.punto; this.mAire.size = { selva: .26, dulces: .3, hielo: .24, espacio: .26, volcan: .26 }[W.bio]; this.mAire.blending = W.bio === 'volcan' || W.bio === 'espacio' ? THREE.AdditiveBlending : THREE.NormalBlending; this.mAire.needsUpdate = true;
  }
  vestir(m, b) { m.color.set(b.neon ? '#ffffff' : b.capa); m.roughness = b.rug; m.clearcoat = b.brillo ? 1 : 0; m.map = null; m.emissiveMap = m.map; m.emissive.set(b.neon ? b.capa : '#000000'); m.emissiveIntensity = b.neon ? 1.6 : 0; return m; }
  montar(L, idx, espejo = false, entrada = true, estr = []) {
    const W = MUNDOS[idx], pide = this.pide = {}; this.mundo = W; this.L = L; const k = this.bios[W.bio + '_' + W.hora], poner = B => { if (this.idx !== idx) this.ambientar(idx, B, !entrada); this.idx = idx; this.construir(L, W, B, entrada, estr); };
    if (k) poner(k); else { this.items = []; this.nivel.clear(); this.bioma(idx).then(B => { if (this.pide === pide) poner(B); }).catch(() => { const q = Object.values(this.bios)[0]; if (this.pide === pide) poner(q); }); }
    this.bioma((idx + 1) % 20).catch(() => {});
  }
  construir(L, W, B, entrada, estr) {
    const b = BIO[W.bio]; this.nivel.traverse(o => { if (o.userData.propia) o.geometry.dispose(); }); this.mats?.forEach(m => m.dispose()); this.mats = []; this.nivel.clear(); this.items = []; this.capaBio = W.bio;
    const metal = W.bio === 'espacio', mB = this.usar(new THREE.MeshStandardMaterial({ map: B.q, normalMap: B.qn, color: W.col[0], roughness: W.bio === 'hielo' ? .2 : metal ? .38 : .75, metalness: metal ? .45 : 0, emissiveMap: B.qe || null, emissive: B.qe ? '#ffffff' : '#000000', emissiveIntensity: .9 })), _ = mB.normalScale.setScalar(W.bio === 'dulces' ? .55 : .9), mCapa = this.vestir(this.usar(new THREE.MeshPhysicalMaterial()), b);
    const lac = (c, o = {}) => this.usar(new THREE.MeshPhysicalMaterial({ color: c, roughness: .28, clearcoat: 1, clearcoatRoughness: .08, ...o })), mP = lac(W.col[1]), mS = lac(W.col[2]), mBl = lac('#fffaf0', { roughness: .4 }), mOs = lac('#2a2734', { roughness: .45 }), mRojo = lac('#ff2f3f', { emissive: '#ff1020', emissiveIntensity: .35 }), mMet = this.usar(new THREE.MeshStandardMaterial({ color: '#d4d9e6', metalness: .85, roughness: .25 })), luz = (c, k = 1) => this.usar(new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false }));
    const malla = (g, m, pad, propia, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.userData.propia = propia; o.position.set(x, y, z); pad.add(o); return o; }, esf = (m, pad, x, y, z, a, b2 = a, c = a) => { const o = malla(this.gEsf, m, pad, 0, x, y, z); o.scale.set(a, b2, c); return o; }, cil = (m, pad, x, y, z, r, h, eje) => { const o = malla(this.gCil, m, pad, 0, x, y, z); o.scale.set(r, h, r); if (eje === 'z') o.rotation.x = Math.PI / 2; if (eje === 'x') o.rotation.z = Math.PI / 2; return o; };
    const D = FZ - ATRAS, ZC = (FZ + ATRAS) / 2;
    const crear = (o, i) => {
      const G = new THREE.Group(), it = { o, G, i, k: o.k }, az = Math.abs(Math.sin(i * 7.31 + o.x)), dz = d => FZ - d / 2;
      switch (o.k) {
        case 'b': if (o.u) { malla(this.caja(o.w, o.h, 1.1, .1), mMet, G, 1, 0, 0, dz(1.1)); const v = o.h > o.w, n = Math.max(1, Math.round(Math.max(o.w, o.h) / .8)); for (let q = 0; q < n; q++) { const s = ((q + .5) / n - .5) * Math.max(o.w, o.h); esf(mRojo, G, v ? 0 : s, v ? s : 0, FZ, .13, .13, .06); } }
          else { malla(this.caja(o.w, o.h, D, .08, az, az * 1.7), mB, G, 1, 0, 0, ZC); if (!o.m?.w && Math.abs(o.a || 0) < 35 && o.w > .55) malla(this.geoCapa(o.w, o.h, D, i + o.x), mCapa, G, 1, 0, 0, ZC); } break;
        case 's': { esf(mS, G, 0, 0, 0, o.r); if (o.r > .55) { const a = malla(new THREE.TorusGeometry(o.r * .99, .055, 10, 48), mP, G, 1); a.rotation.set(1.2, .3, 0); } break; }
        case 'r': { const m = lac(W.col[1], { side: THREE.DoubleSide, vertexColors: true }); for (const p of this.mod.aro) malla(p.g, m, G).scale.set(o.w / 2, o.h / .72, o.w / 2); break; }
        case 't': { const c = it.cab = new THREE.Group(); c.position.y = -o.h / 2; G.add(c); malla(this.caja(o.w * .5, o.h * .6, .9, .14), mBl, c, 1, 0, o.h * .3, -.1); malla(this.caja(o.w, o.h * .62, 1.5, .18), mP, c, 1, 0, o.h * .69, dz(1.5)); if (Math.abs(o.y - .3) > .1 && !o.m) malla(this.caja(.26, Math.max(.1, o.y - .3), .3, .1), mBl, G, 1, 0, -o.h / 2 - Math.max(.1, o.y - .3) / 2, -.6); for (const [x, s] of [[-.36, .13], [-.1, .1], [.16, .15], [.38, .09]]) { esf(mBl, c, x * o.w, o.h * .69 + (s > .11 ? .02 : -.04), FZ, s, s, .035); esf(mBl, c, x * o.w * .9, o.h, -.3, s * 1.3, .03, s * 1.3); } break; }
        case 'c': { const c = { selva: '#f0a868', dulces: '#a86038', hielo: '#7fdcff', espacio: '#ffb870', volcan: '#c8a8a0' }[W.bio], m = this.mRoto ||= {}; const mm = lac(c, { map: this.tRoto, clearcoat: W.bio === 'hielo' ? 1 : .25, roughness: W.bio === 'hielo' ? .15 : .7, bumpMap: this.tRoto, bumpScale: 3 }); malla(this.caja(o.w - .03, o.h - .03, 1.1, .11, az, az * 2.3), mm, G, 1, 0, 0, dz(1.1)); it.col = c; break; }
        case 'v': { const gei = (o.ay || 0) > 44, m = it.m = this.usar(new THREE.MeshBasicMaterial({ color: gei ? '#bff0ff' : '#ffffff', transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide })), an = Math.atan2(o.ay || 0, o.ax || 0); it.gei = gei; const p = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), m); p.userData.propia = 1; p.position.z = -.6; p.renderOrder = 2; G.add(p); it.rayas = [];
          for (let q = 0; q < Math.min(16, 5 + o.w * o.h * .35 | 0); q++) { const r = new THREE.Mesh(this.gPlano ||= new THREE.PlaneGeometry(1, 1), it.mr ||= this.usar(new THREE.MeshBasicMaterial({ map: this.tHalo, color: gei ? '#d8f8ff' : '#ffffff', transparent: true, opacity: .7, depthWrite: false, toneMapped: false }))); r.rotation.z = an; r.renderOrder = 4; r.userData = { a: ancla(o.w) - o.w / 2, b: ancla(o.h) - o.h / 2, v: .7 + ancla(.6), z: ancla(1.2) - .7 }; r.scale.set(gei ? 1.6 : 1.3, gei ? .3 : .12, 1); G.add(r); it.rayas.push(r); }
          if ((o.ay || 0) > 30 && Math.abs(o.y - o.h / 2) < .3) { const b1 = cil(gei ? mB : mMet, G, 0, -o.h / 2 + .09, -.2, o.w * .5, .16); b1.scale.z = .75; const b2 = cil(gei ? luz('#8ff0ff') : mOs, G, 0, -o.h / 2 + .16, -.2, o.w * .38, .06); b2.scale.z = .5; } break; }
        case 'o': { malla(this.caja(o.w + .16, .16, 1.05, .05), mOs, G, 1, 0, -o.h / 2 + .08, -.05); it.cab = malla(this.caja(o.w, o.h - .1, .9, .14), mRojo, G, 1, 0, .05, 0); it.hal = this.halo('#ff3040', 2.2, .5); it.hal.position.z = .5; G.add(it.hal); break; }
        case 'g': { it.cab = new THREE.Group(); G.add(it.cab); esf(mP, it.cab, 0, 0, 0, o.r); const a = malla(new THREE.TorusGeometry(o.r * .62, o.r * .1, 12, 40), mBl, it.cab, 1, 0, 0, o.r * .74); a.castShadow = false; esf(mS, it.cab, 0, 0, o.r * .8, o.r * .34, o.r * .34, o.r * .28); it.hal = this.halo(W.col[1], o.r * 4.4, .35); it.hal.position.z = -.7; G.add(it.hal); break; }
        case 'q': { const m = lac('#52e04a', { transparent: true, opacity: .82, roughness: .06, emissive: '#2aa020', emissiveIntensity: .35 }); it.cab = malla(this.caja(o.w, o.h, 1.5, .24), m, G, 1, 0, 0, dz(1.5)); for (let q = 0; q < 6; q++) esf(mBl, G, (Math.sin(q * 5.1) * .4) * o.w, Math.sin(q * 2.3) * .3 * o.h, FZ - .1, .05 + (q % 3) * .02); break; }
        case 'z': { const t = this.lienzo(128, 64, g => { g.fillStyle = '#2c2a38'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#ffd23c'; g.lineWidth = 12; for (const x of [20, 84]) { g.beginPath(); g.moveTo(x, 8); g.lineTo(x + 24, 32); g.lineTo(x, 56); g.stroke(); } }); t.wrapS = THREE.RepeatWrapping; t.repeat.set(o.w * Math.sign(o.s), 1); it.tz = t; const g = new THREE.PlaneGeometry(o.w - .5, o.h - .1); malla(this.caja(o.w, o.h, 1.5, .26), mOs, G, 1, 0, 0, dz(1.5)); const p = malla(g, this.usar(new THREE.MeshStandardMaterial({ map: t, roughness: .5, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .35 })), G, 1, 0, 0, FZ + .01); p.castShadow = false; it.ruedas = [-1, 1].map(s => { const r = cil(mMet, G, s * (o.w / 2 - .27), 0, FZ, .2, .08, 'z'); return r; }); break; }
        case 'n': { const c = it.cab = new THREE.Group(); G.add(c); cil(mP, c, .28, 0, 0, .74, 1.3, 'x'); cil(mS, c, .92, 0, 0, .84, .26, 'x'); cil(mS, c, -.3, 0, 0, .79, .16, 'x'); cil(mOs, c, 1.06, 0, 0, .6, .02, 'x'); esf(mP, c, -.4, 0, 0, .74); cil(mMet, G, 0, 0, .74, .3, .16, 'z'); it.hal = this.halo('#ffb030', 3.4, 0); it.hal.position.set(1.2, 0, .6); c.add(it.hal); break; }
        case 'w': { const m = this.usar(new THREE.MeshPhysicalMaterial({ color: '#2fa8ec', transparent: true, opacity: .5, roughness: .05, clearcoat: 1, depthWrite: false })), p = malla(this.caja(o.w, o.h, 1.7, .12), m, G, 1, 0, 0, -.3); p.castShadow = false; p.renderOrder = 5; const s = it.ola = malla(new THREE.PlaneGeometry(o.w, .22, 40, 1), this.usar(new THREE.MeshBasicMaterial({ color: '#d8f6ff', transparent: true, opacity: .85, side: THREE.DoubleSide })), G, 1, 0, o.h / 2, .57); s.castShadow = false; s.renderOrder = 6; it.burb = [...Array(9)].map((_, q) => { const e = esf(m, G, 0, 0, 0, .06 + (q % 3) * .03); e.castShadow = false; e.renderOrder = 6; e.userData = { x: ancla(o.w * .9) - o.w * .45, f: ancla(), v: .25 + ancla(.3) }; return e; }); break; }
        case 'p': { G.userData.fijo = 1; it.rem = []; [[o.x, o.y, o.a, '#ff8a1a', '#ffe0a0'], [o.x2, o.y2, o.a2, '#1a9aff', '#a8ecff']].forEach(([x, y, a, c, c2]) => { const g = new THREE.Group(); g.position.set(x, y, 0); g.rotation.z = a * RAD; g.scale.set(.42, 1, 1); G.add(g); const r = malla(new THREE.TorusGeometry(.86, .12, 14, 56), luz(c, 1.1), g, 1); r.castShadow = false; const r2 = malla(new THREE.TorusGeometry(.72, .045, 10, 56), luz(c2), g, 1); r2.castShadow = false; const d = new THREE.Mesh(this.gDis ||= new THREE.CircleGeometry(.8, 40), this.usar(new THREE.MeshBasicMaterial({ map: this.tRem ||= this.lienzo(256, 256, q => { q.fillStyle = '#10081c'; q.fillRect(0, 0, 256, 256); q.translate(128, 128); q.lineWidth = 7; for (let b = 0; b < 5; b++) { q.beginPath(); for (let k = 0; k < 60; k++) { const t = k / 60, A = b * 1.2566 + t * 5; q.globalAlpha = 1; q.strokeStyle = '#fff'; q[k ? 'lineTo' : 'moveTo'](Math.cos(A) * t * 126, Math.sin(A) * t * 126); } q.stroke(); } }), color: c, toneMapped: false }))); d.position.z = -.05; g.add(d); it.rem.push(d); const h = this.halo(c, 3.6, .55); h.position.z = -.3; g.add(h); }); break; }
        case 'i': { it.cab = esf(this.usar(new THREE.MeshPhysicalMaterial({ map: this.tb.b_planeta, color: W.col[1], roughness: .5, clearcoat: .5, emissiveMap: this.tb.b_planeta, emissive: W.col[1], emissiveIntensity: .25 })), G, 0, 0, 0, o.r); const an = malla(new THREE.RingGeometry(o.r * 1.35, o.r * 1.75, 64), this.usar(new THREE.MeshStandardMaterial({ color: W.col[2], side: THREE.DoubleSide, transparent: true, opacity: .8 })), G, 1); an.rotation.set(1.25, .35, 0); an.castShadow = false; it.ond = [0, 1, 2].map(q => { const r = new THREE.Mesh(this.gOnd ||= new THREE.RingGeometry(.975, 1, 72), this.usar(new THREE.MeshBasicMaterial({ color: W.col[2], transparent: true, opacity: .4, depthWrite: false, toneMapped: false }))); r.position.z = -1; r.userData.f = q / 3; G.add(r); return r; }); const h = this.halo(W.col[1], o.R * 1.7, .28); h.position.z = -1.1; G.add(h); break; }
        case 'l': { it.haz = new THREE.Group(); G.add(it.haz); const f = malla(this.caja(.1, o.h, .1, .04), luz('#fff0f0'), it.haz, 1); f.castShadow = false; const h = new THREE.Mesh(this.gPlano ||= new THREE.PlaneGeometry(1, 1), this.usar(new THREE.MeshBasicMaterial({ map: this.lienzo(64, 4, (g, w, hh) => { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, 'rgba(255,20,60,0)'); q.addColorStop(.5, 'rgba(255,40,80,1)'); q.addColorStop(1, 'rgba(255,20,60,0)'); g.fillStyle = q; g.fillRect(0, 0, w, hh); }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))); h.scale.set(.75, o.h, 1); h.position.z = .1; h.renderOrder = 4; it.haz.add(h); it.guia = malla(this.caja(.03, o.h, .03, .01), this.usar(new THREE.MeshBasicMaterial({ color: '#ff4060', transparent: true, opacity: .3 })), G, 1); it.guia.castShadow = false; for (const s of [-1, 1]) { cil(mMet, G, 0, s * (o.h / 2 + .06), 0, .2, .22); esf(mRojo, G, 0, s * (o.h / 2 - .06), 0, .12); } break; }
      }
      if (o.m?.L) { const h = cil(mMet, G, 0, 15 + o.m.L / 2, 0, .05, 30 + o.m.L); h.castShadow = false; }
      if (o.m?.T && (o.k === 'b' || o.k === 'c') && !o.m.L && !o.m.a && (o.m.x || o.m.y) && !o.m.cx) { const v = Math.abs(o.m.y || 0) > 0, r = malla(this.caja(v ? .16 : Math.abs(o.m.x) * 2 + .3, v ? Math.abs(o.m.y) * 2 + .3 : .16, .1, .05), mOs, this.nivel, 1, o.x, o.y, ATRAS - .15); r.castShadow = false; }
      this.nivel.add(G); this.items.push(it); if (!G.userData.fijo) G.position.set(o.x, o.y, 0); return it;
    };
    L.o.forEach(crear);
    // Recipiente con cara
    const pf = RECIPIENTES[L.j[0]], esm = c => this.usar(new THREE.MeshPhysicalMaterial({ color: c, roughness: .25, clearcoat: 1, clearcoatRoughness: .1, vertexColors: true, side: THREE.DoubleSide })), mJ = { cuerpo: esm(W.cuerpo), borde: esm(W.borde), dentro: esm(new THREE.Color(W.borde).multiplyScalar(.7)) }, J = new THREE.Group(), jo = { k: 'j', x: L.j[1], y: L.j[2] || 0, m: L.jm };
    for (const p of this.mod['j_' + L.j[0]]) malla(p.g, mJ[p.zona], J); const yo = pf.borde * .56, rad = y => { const p = pf.p; for (let i = 1; i < p.length; i++) if (y <= p[i][1]) { const k = (y - p[i - 1][1]) / (p[i][1] - p[i - 1][1]); return p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k + pf.t / 2; } return p.at(-1)[0]; }, Rj = rad(yo), te = Math.min(.27, pf.borde * .19); this.ojos = [];
    for (const s of [-1, 1]) { const a = s * Math.asin(Math.min(.6, te * 1.12 / Rj)), O = new THREE.Group(); O.position.set(Math.sin(a) * Rj, yo, Math.cos(a) * Rj - .03); O.rotation.y = a * .6; J.add(O); const bl = esf(mBl, O, 0, 0, 0, te, te * 1.16, te * .45); bl.castShadow = false; const pu = new THREE.Group(); O.add(pu); const n = esf(mOs, pu, 0, 0, te * .4, te * .52, te * .6, te * .16), br = esf(this.usar(new THREE.MeshBasicMaterial({ color: '#ffffff' })), pu, te * .18, te * .24, te * .54, te * .15); n.castShadow = br.castShadow = false; this.ojos.push({ O, pu, te }); }
    { const r = te * .55, b = malla(new THREE.TorusGeometry(r, te * .13, 8, 24, Math.PI), mOs, J, 1, 0, yo - te * 1.25, rad(yo - te * 1.3) + .015); b.rotation.z = Math.PI; b.castShadow = false; this.boca = b; for (const s of [-1, 1]) { const x = s * te * 2.05, m = esf(lac('#ff7a8a', { transparent: true, opacity: .75 }), J, x, yo - te * .95, Math.sqrt(Math.max(.05, rad(yo - te) ** 2 - x * x)) - .02, te * .36, te * .24, .03); m.rotation.y = Math.asin(Math.min(.9, x / Rj)); m.castShadow = false; } }
    this.nivel.add(J); this.items.push({ o: jo, G: J, i: L.o.length, k: 'j' }); this.jarra = J; this.feliz = 0; J.position.set(jo.x, jo.y, 0);
    for (const it of this.items) { const o = it.o, base = o.k === 'j' ? o.y : (o.k === 'b' || o.k === 'c' || o.k === 't') && !o.a ? o.y - o.h / 2 : 9; if (Math.abs(base) < .05 && !o.m?.y && !L.lava) { const w = o.k === 'j' ? 3 : o.w * 1.4, s = this.mancha(.6); this.mats.push(s.material); s.scale.set(w, 1, 2.8); it.som = s; s.position.set(o.x, .035, -.1); this.nivel.add(s); } }
    // Estrellas para recoger
    this.recog = estr.map(([x, y], i) => { const G = new THREE.Group(); G.position.set(x, y, 0); const e = malla(this.mod.estrella[0].g, this.mEstr, G); e.scale.setScalar(.62); const h = this.halo('#ffc030', 1.7, .5); h.position.z = -.4; G.add(h); this.nivel.add(G); return { G, e, i, ida: 0 }; });
    // Lava
    if (L.lava) { const t = this.tLava.clone(); t.needsUpdate = true; this.tL = t; t.repeat.set(1, 1); const m = this.usar(new THREE.MeshBasicMaterial({ map: t, toneMapped: false })), g = new THREE.PlaneGeometry(16, 1.4, 60, 1), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5.3, uv.getY(i) * .5); this.lav = malla(g, m, this.nivel, 1, 0, -.62, 1); this.lav.castShadow = false; const top = malla(new THREE.PlaneGeometry(16, 3), m, this.nivel, 1, 0, .06, -.5); top.rotation.x = -Math.PI / 2; const h = this.halo('#ff5a10', 1, .55); h.scale.set(20, 5, 1); h.position.set(0, .2, 1.1); this.nivel.add(h); } else this.lav = null;
    this.anim = entrada ? 0 : 9; this.pos.length = 0; this.puls = {};
  }
  medir(w, h) {
    this.w = w; this.h = h; const c = this.cam, asp = w / h, tan = Math.tan(c.fov * Math.PI / 360); this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false);
    const alto = 9.5, ancho = 17.3, d = Math.max(alto / 2 / tan, ancho / 2 / tan / asp); c.aspect = asp; c.far = d + 60; this.dist = d; this.ojo = 6.5;
    const vis = 2 * d * tan, sobra = vis - alto, abajo = -.95 - sobra * .3; this.centro = abajo + vis / 2; this.vis = vis; this.medirFondo(); this.camara(0, 0);
  }
  medirFondo() { // el fondo cubre siempre toda la pantalla, con la tierra a la altura del suelo
    if (!this.vis || !this.fondo) return; const k = (this.dist + 9) / this.dist, anc = this.vis * this.cam.aspect * k + 2, techo = this.ojo + (this.centro + this.vis / 2 - this.ojo) * k + .4, base = -1.7, W = Math.max(anc, (techo - base) / .8 * 4 / 3), H = W * .75; for (const f of this.fondo) { f.scale.set(W * (f.userData.esp ? -1 : 1), H, 1); f.material.side = THREE.DoubleSide; f.position.y = base + H * .3; }
  }
  camara(dx, dy) { const c = this.cam; c.position.set(dx, this.ojo + dy, this.dist); c.updateMatrixWorld(); c.updateProjectionMatrix(); c.projectionMatrix.elements[8] = -dx / (this.vis / 2 * c.aspect); c.projectionMatrix.elements[9] = (this.centro - this.ojo - dy) / (this.vis / 2); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); }
  aMundo(px, py) { return [(px / this.w - .5) * this.vis * this.cam.aspect, this.centro + (.5 - py / this.h) * this.vis]; }
  aPantalla(x, y) { return [(x / (this.vis * this.cam.aspect) + .5) * this.w, (.5 - (y - this.centro) / this.vis) * this.h]; }
  golpe(g) {
    const it = this.items[g.i], W = this.mundo, m = g.mat, b = BIO[W.bio]; if (it) it.pulso = 1;
    if (m === 'romper') { const o = it?.o; for (let q = 0; q < 16 && it; q++) this.polvo(g.x + (Math.random() - .5) * o.w, g.y + (Math.random() - .5) * o.h, it.col, 1, null, 1.9); this.temblor = .16; return; }
    if (m === 'portal' || m === 'portal2') { if (m === 'portal') this.pos.length = 0; this.polvo(g.x, g.y, m === 'portal' ? '#ffb050' : '#60c8ff', 10, g, 1.4); return; }
    if (m === 'estrella') return this.polvo(g.x, g.y, '#ffd838', 12, null, 1.3);
    if (m === 'agua') return this.polvo(g.x, g.y, '#c8f2ff', 12, { nx: 0, ny: 1 }, 1.3);
    if (m === 'lava' || m === 'laser') { this.temblor = .2; return this.polvo(g.x, g.y + .2, m === 'lava' ? '#ff7a1a' : '#ff5070', 26, { nx: 0, ny: 1 }, 1.9); }
    if (m === 'pegar') { this.aplasta = .3; this.eje = Math.atan2(g.ny, g.nx); return this.polvo(g.x, g.y, '#7bf05a', 9, g); }
    if (m === 'disparo') { this.temblor = .16; return this.polvo(g.x, g.y, '#fff0c0', 18, g, 2.2); }
    if (m === 'muelle' || m === 'bumper') return this.polvo(g.x, g.y, W.col[1], 7, g, 1.3);
    if (g.v > 3) { this.aplasta = Math.min(.3, g.v * .014); this.eje = Math.atan2(g.ny, g.nx); }
    if (g.v > 6) { this.temblor = Math.min(.1, g.v * .003); this.polvo(g.x, g.y, m === 'j' ? W.cuerpo : b.polvo, Math.min(10, g.v * .5 | 0), g); }
  }
  polvo(x, y, col, n, g, f = 1) { for (let i = 0; i < n && this.parts.length < 170; i++) { const a = g ? Math.atan2(g.ny, g.nx) + (Math.random() - .5) * 2.4 : Math.random() * 6.28, v = (1 + Math.random() * 4) * f; this.parts.push({ x, y, z: (Math.random() - .3) * .6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: (Math.random() - .3) * 3 * f, t: 0, d: .35 + Math.random() * .35 * f, s: .04 + Math.random() * .07 * f, c: new THREE.Color(col), g: 9 }); } }
  estrellas(x, y, n, tx, ty) { for (let i = 0; i < n; i++) this.parts.push({ e: 1, x, y, z: 1, x0: x, y0: y, tx, ty, r: Math.random() * 6, cx: x + (Math.random() - .5) * 5, cy: y + 2 + Math.random() * 2.5, t: -i * .05, d: .6, s: .5 + Math.random() * .15, i }); }
  confeti(x, y) { this.feliz = 1; for (const c of ['#ffd21f', '#ff4d6d', '#29c7e8', '#5bd64a', '#ffffff']) this.polvo(x, y, c, 8, { nx: 0, ny: 1 }, 1.9); }
  explosion() { for (const it of this.items) if (it.k !== 'j') this.polvo(it.G.position.x, it.G.position.y, this.mundo.col[1], 9, null, 2.4); this.temblor = .5; }
  cuadro(mundo, alfa, dt, visible, enEstrella) {
    const T = this.t += dt, t = mundo.t; this.anim += dt; const b = mundo.b, dent = mundo.canon, x = mundo.px + (b.x - mundo.px) * alfa, y = mundo.py + (b.y - mundo.py) * alfa;
    if (this.L === mundo.nivel) for (const it of this.items) {
      const o = it.o, O = mundo.objs[it.i]; if (!O) continue; const p = O.p, G = it.G; if (!G.userData.fijo) { G.position.set(p.x, p.y, 0); if (it.k === 'n') it.cab.rotation.z = p.a; else G.rotation.z = p.a; }
      const k = Math.min(1, Math.max(0, (this.anim - it.i * .018) / .34)), e = k >= 1 ? 1 : 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2; G.scale.setScalar(Math.max(.001, e)); G.visible = !O.roto; it.pulso = (it.pulso || 0) * Math.exp(-dt * 7); const u = it.pulso;
      if (it.som) { it.som.position.x = p.x; it.som.material.opacity = O.roto ? 0 : .6 * k; }
      switch (it.k) {
        case 't': it.cab.scale.set(1 + u * .12, 1 - u * .35 + Math.sin(u * 14) * u * .2, 1); break;
        case 'g': it.cab.scale.setScalar(1 + u * .22); it.hal.material.opacity = .35 + u * .6; break;
        case 'q': it.cab.scale.set(1 + Math.sin(T * 3 + it.i) * .012 + u * .12, 1 - Math.sin(T * 3 + it.i) * .02 - u * .16, 1); break;
        case 'o': { const d = mundo['btn' + o.id]; it.cab.position.y += ((d ? -.1 : .05) - it.cab.position.y) * Math.min(1, dt * 20); it.hal.material.opacity = d ? 0 : .3 + Math.sin(T * 5) * .2; break; }
        case 'z': it.tz.offset.x = -(T * Math.abs(o.s) * .16) % 1; for (const r of it.ruedas) r.rotation.y = -T * o.s * 1.4; break;
        case 'n': { const c = dent?.O === O; it.cab.scale.set(1 - (c ? .1 : 0) + u * .1, 1 + (c ? .08 : 0), 1 + (c ? .08 : 0)); it.hal.material.opacity = c ? dent.t : u * .9; break; }
        case 'v': { const on = encendido(o, t); it.vis = (it.vis ?? on) + (on - (it.vis ?? on)) * Math.min(1, dt * 9); const v = it.vis, ax = o.ax || 0, ay = o.ay || 0, L = Math.hypot(ax, ay), cx = ax / L, cy = ay / L; it.m.opacity = (it.gei ? .2 : .1) * v; it.mr.opacity = (it.gei ? .55 : .6) * v; for (const r of it.rayas) { const d = r.userData, s = dt * (4 + L * .16) * d.v; d.a += cx * s; d.b += cy * s; const w = o.w / 2 - .1, h = o.h / 2 - .1; if (d.a > w) d.a = -w; if (d.a < -w) d.a = w; if (d.b > h) d.b = -h; if (d.b < -h) d.b = h; r.position.set(d.a, d.b, d.z); r.visible = Math.min(w - Math.abs(d.a) * Math.abs(cx), h - Math.abs(d.b) * Math.abs(cy)) > .25; } break; }
        case 'w': { const q = it.ola.geometry.attributes.position; for (let i = 0; i <= 40; i++) { const X = q.getX(i), s = Math.sin(X * 2.4 + T * 2.6) * .05 + Math.sin(X * 4.1 - T * 1.9) * .025; q.setY(i, .06 + s); q.setY(i + 41, -.09 + s); } q.needsUpdate = true; for (const e of it.burb) { const d = e.userData, f = (d.f + T * d.v) % 1; e.position.set(d.x + Math.sin(T * 2 + d.f * 9) * .08, (f - .5) * o.h * .92, .3); } break; }
        case 'p': it.rem.forEach((d, i) => { d.rotation.z = T * (i ? 3 : -3); }); break;
        case 'i': it.cab.rotation.y = T * .5; for (const r of it.ond) { const f = 1 - (r.userData.f + T * .3) % 1; r.scale.setScalar(o.r + (o.R - o.r) * f); r.material.opacity = .5 * Math.sin(f * Math.PI); } break;
        case 'l': { const on = encendido(o, t); it.haz.visible = !!on; it.haz.scale.x = .85 + Math.sin(T * 40) * .2; it.guia.visible = !on; break; }
      }
    }
    // Cara del recipiente: mira a la bola, parpadea y celebra
    if (this.ojos) { const J = this.jarra.position, f = this.feliz, ce = f || (T % 3.7 < .13) ? .12 : 1; for (const { O, pu, te } of this.ojos) { const dx = x - J.x - O.position.x, dy = y - J.y - O.position.y, l = Math.hypot(dx, dy) || 1, q = Math.min(1, l / 2) * te * .36; pu.position.x += (dx / l * q - pu.position.x) * Math.min(1, dt * 14); pu.position.y += (dy / l * q - pu.position.y) * Math.min(1, dt * 14); O.scale.y += (ce - O.scale.y) * Math.min(1, dt * 25); } this.boca.scale.set(1 + f * .5, 1 + f * .9, 1); if (f) this.jarra.scale.y = 1 + Math.sin(T * 16) * .045; }
    for (const s of this.recog || []) { const ok = mundo.estr[s.i]?.ok; s.ida += ((ok ? 1 : 0) - s.ida) * Math.min(1, dt * 14); s.G.scale.setScalar(Math.max(.001, Math.min(1, this.anim * 3) * (1 - s.ida))); s.e.rotation.y = T * 2.2 + s.i; s.G.position.y = (mundo.estr[s.i]?.y ?? 0) + Math.sin(T * 2.4 + s.i) * .07; }
    if (this.lav) { this.tL.offset.set(T * .03, Math.sin(T * .5) * .05); const q = this.lav.geometry.attributes.position; for (let i = 0; i <= 60; i++) q.setY(i, .7 + Math.sin(q.getX(i) * 1.7 + T * 1.8) * .05); q.needsUpdate = true; }
    const F = this.fondo[this.fa], F2 = this.fondo[this.fa ^ 1]; if (F.material.opacity < 1) { F.material.opacity = Math.min(1, F.material.opacity + dt * 2.5); F2.visible = F.material.opacity < 1; }
    // Bola
    const oculta = !visible || dent || (mundo.quemada && mundo.quemada !== 'nada'); this.bola.visible = this.sombra.visible = !oculta;
    this.bola.position.set(x, y, 0); this.aplasta *= Math.exp(-dt * 13); const a = this.aplasta; this.bola.rotation.z = this.eje; this.bola.scale.set(1 - a, 1 + a * .5, 1 + a * .5); this.giro.rotation.z = b.a - this.eje;
    const alt = Math.max(0, y - this.radio), s = this.radio * (2.9 + alt * .5); this.sombra.position.set(x, .04, -.05); this.sombra.scale.set(s, 1, s * .85); this.sombra.material.opacity = this.lav ? 0 : .8 * Math.exp(-alt * .9);
    if (mundo.lanzada && !oculta && !mundo.dentro && !mundo.pegada) { this.pos.unshift([x, y]); if (this.pos.length > this.NE) this.pos.pop(); } else this.pos.pop();
    const P = this.pos, ar = this.gEst.attributes.position, n = P.length; let nx = 0, ny = 0;
    for (let i = 0; i < this.NE; i++) { const c = P[Math.min(i, n - 1)] || [x, y], d = P[Math.min(i + 1, n - 1)] || c, l = Math.hypot(d[0] - c[0], d[1] - c[1]); if (l > 1e-4) { nx = -(d[1] - c[1]) / l; ny = (d[0] - c[0]) / l; } const w = n > 2 && i < n ? this.radio * .55 * (1 - i / n) : 0; ar.setXYZ(i * 2, c[0] + nx * w, c[1] + ny * w, -.25); ar.setXYZ(i * 2 + 1, c[0] - nx * w, c[1] - ny * w, -.25); } ar.needsUpdate = true;
    // Puntos: último tiro fallado y mira del tirachinas
    let nq = 0; const o = this.o, q = new THREE.Color(); o.rotation.set(0, 0, 0); for (const [L2, r, c] of [[this.fant, .055, '#ffffff'], [this.guia, .1, '#ffe14a']]) L2.forEach(([X, Y], i) => { if (nq >= 90) return; o.position.set(X, Y, .5); o.scale.setScalar(r * (L2 === this.guia ? 1 - i / L2.length * .6 : 1)); o.updateMatrix(); this.iPun.setMatrixAt(nq, o.matrix); this.iPun.setColorAt(nq++, q.set(c)); }); this.iPun.count = nq; this.iPun.instanceMatrix.needsUpdate = true; if (this.iPun.instanceColor) this.iPun.instanceColor.needsUpdate = true;
    // Partículas
    let ne = 0, np = 0; this.parts = this.parts.filter(f => { f.t += dt; if (f.t >= f.d) { if (f.e) enEstrella(f.i); return false; } return true; });
    for (const f of this.parts) if (f.e) { if (f.t < 0 || ne >= 40) continue; const k = f.t / f.d, u = 1 - k; o.position.set(u * u * f.x0 + 2 * u * k * f.cx + k * k * f.tx, u * u * f.y0 + 2 * u * k * f.cy + k * k * f.ty, 1.2); o.rotation.set(0, f.t * 7 + f.r, f.t * 3); o.scale.setScalar(f.s * Math.min(1, f.t * 9) * (1 - k * .35)); o.updateMatrix(); this.iEst.setMatrixAt(ne++, o.matrix); }
    else if (np < 130) { f.vy -= f.g * dt; f.x += f.vx * dt; f.y = Math.max(.03, f.y + f.vy * dt); f.z += f.vz * dt; o.position.set(f.x, f.y, f.z); o.rotation.set(f.t * 9, f.t * 7, 0); o.scale.setScalar(f.s * (1 - (f.t / f.d) ** 2)); o.updateMatrix(); this.iPol.setMatrixAt(np, o.matrix); this.iPol.setColorAt(np++, f.c); }
    this.iEst.count = ne; this.iPol.count = np; this.iEst.instanceMatrix.needsUpdate = this.iPol.instanceMatrix.needsUpdate = true; if (this.iPol.instanceColor) this.iPol.instanceColor.needsUpdate = true;
    // Ambiente: hojas, nieve, brasas o motas de luz
    const A = this.aire.geometry.attributes.position, sube = this.bAct === 'volcan' || this.bAct === 'dulces' ? 1 : this.bAct === 'espacio' ? .15 : -1; this.motas.forEach((m, i) => { m.y += sube * m.v * dt; m.x += (Math.sin(T * .7 + m.f) * .3 + (this.bAct === 'selva' ? .35 : .05)) * dt; if (m.y < 0) m.y = 12; if (m.y > 12) m.y = 0; if (m.x > 11) m.x = -11; A.setXYZ(i, m.x, m.y, m.z); }); A.needsUpdate = true;
    this.temblor *= Math.exp(-dt * 9); const tb = this.temblor; this.pxx = (this.pxx || 0) + ((visible ? x * .1 : 0) - (this.pxx || 0)) * Math.min(1, dt * 3);
    this.camara(this.pxx + (Math.random() - .5) * tb, (Math.random() - .5) * tb); this.r.render(this.s, this.cam);
    // Si el móvil no llega a ~48 fps, baja resolución poco a poco
    if (dt > .0208 && dt < .2) this.lento++; else this.lento = Math.max(0, this.lento - .5); if (this.lento > 50 && this.dpr > 1) { this.dpr = Math.max(1, this.dpr - .25); this.lento = 0; this.medir(this.w, this.h); }
  }
}
