// Física 2D propia a paso fijo (240 Hz), determinista. La usa el juego y también el bot de pruebas.
import { RECIPIENTES } from './recipientes.js';
export const DT = 1 / 240, PARED = 8, G = 23, VMAX = 27, RED = .05;
const RAD = Math.PI / 180;
export const BOLA_BASE = { r: .46, e: .78, g: 1, mu: .3 };

// Posición de un objeto (con su movimiento) en el instante t.
export function pose(o, t, out) {
  const m = o.m;
  out.x = o.x; out.y = o.y; out.a = (o.a || 0) * RAD; out.vx = out.vy = out.w = 0;
  if (!m) return out;
  if (m.T) {
    const k = 2 * Math.PI / m.T, f = k * t + (m.f || 0) * 2 * Math.PI, s = Math.sin(f), c = Math.cos(f) * k;
    if (m.x) { out.x += m.x * s; out.vx = m.x * c; }
    if (m.y) { out.y += m.y * s; out.vy = m.y * c; }
    if (m.cx) { const q = m.cx * (m.s || 1); out.x += q * Math.cos(f); out.y += m.cx * s; out.vx = -q * s * k; out.vy = m.cx * c; }
    if (m.a) { out.a += m.a * RAD * s; out.w = m.a * RAD * c; }
    if (m.L) { const th = out.a; out.x = o.x + m.L * Math.sin(th); out.y = o.y + m.L * (1 - Math.cos(th)); out.vx = m.L * Math.cos(th) * out.w; out.vy = m.L * Math.sin(th) * out.w; }
  }
  if (m.w) { out.a += m.w * RAD * t; out.w = m.w * RAD; }
  return out;
}
// Intermitentes (géiser, láser, ráfagas): fracción `on` del periodo `T`. Devuelve 0..1
export function encendido(o, t) { if (!o.T) return 1; const f = ((t / o.T + (o.f || 0)) % 1 + 1) % 1; return f < (o.on ?? .5) ? 1 : 0; }

const CAJA = { b: 1, t: 1, c: 1, q: 1, z: 1, o: 1 }; // piezas con forma de caja
function formas(o) {
  if (CAJA[o.k]) return [{ box: 1, hw: o.w / 2 - RED, hh: o.h / 2 - RED, rad: RED }];
  if (o.k === 's' || o.k === 'g' || o.k === 'i') return [{ x1: 0, y1: 0, x2: 0, y2: 0, rad: o.r }];
  if (o.k === 'r') { const t = .1, x = o.w / 2 - t, h = o.h / 2 - t; return [-1, 1].map(s => ({ x1: s * x, y1: -h, x2: s * x, y2: h, rad: t })); }
  if (o.k !== 'j') return []; // zonas sin cuerpo
  const j = RECIPIENTES[o.tipo], out = [], rad = j.t / 2;
  for (const s of [-1, 1]) for (let i = 1; i < j.p.length; i++) out.push({ x1: s * j.p[i - 1][0], y1: j.p[i - 1][1], x2: s * j.p[i][0], y2: j.p[i][1], rad });
  out.push({ x1: -j.p[0][0], y1: j.p[0][1], x2: j.p[0][0], y2: j.p[0][1], rad });
  return out;
}

export class Mundo {
  constructor(nivel, bola = BOLA_BASE, estrellas = []) {
    this.bola = bola; this.nivel = nivel; this.t = 0;
    const jarra = { k: 'j', tipo: nivel.j[0], x: nivel.j[1], y: nivel.j[2] || 0, m: nivel.jm, e: .5 }; this.jarra = jarra;
    this.objs = [...nivel.o, jarra].map(o => {
      const f = formas(o), R = Math.max(0, ...f.map(s => s.box ? Math.hypot(s.hw, s.hh) + s.rad : Math.max(Math.hypot(s.x1, s.y1), Math.hypot(s.x2, s.y2)) + s.rad));
      return { o, f, R, p: pose(o, 0, {}), mov: !!o.m || !!o.u };
    });
    this.estr = estrellas.map(([x, y]) => ({ x, y, ok: false }));
    const pr = RECIPIENTES[jarra.tipo].p; this.boca = pr[pr.length - 1][0]; this.alto = pr[pr.length - 1][1]; this.hondo = Math.max(this.alto * .5 + bola.r * .35, .32 + bola.r);
    this.golpes = []; this.reiniciar();
  }
  reiniciar() {
    const b = this.b = { x: this.nivel.b[0], y: (this.nivel.b[1] || 0) + this.bola.r, vx: 0, vy: 0, w: 0, a: 0 };
    this.px = b.x; this.py = b.y; this.pa = 0; this.lanzada = this.pegada = this.canon = this.quemada = null; this.libre = null; this.tlibre = 0;
    this.dentro = this.quieta = this.tv = this.cd = this.lento = 0; this.apoyo = -1; this.golpes.length = 0; this.tiros = 0; this.toques = 0;
    for (const O of this.objs) { O.roto = false; O.ab = 0; O.usos = O.baja = 0; if (O.o.k === 'c' && !O.mov) { O.p.y = O.o.y; O.p.vy = 0; } O.pulsado = false; } for (const e of this.estr) e.ok = false; this.btn1 = this.btn2 = this.cayendo = false; this.agua = 0; this.salto = false;
  }
  lanzar(vx, vy) {
    const v = Math.hypot(vx, vy), k = v > VMAX ? VMAX / v : 1, b = this.b;
    if (this.pegada) { this.libre = this.pegada.O; this.tlibre = .16; this.pegada = null; }
    b.vx = vx * k; b.vy = vy * k; b.w = -vx * k * .2 / this.bola.r; this.lanzada = true; this.tv = this.quieta = this.lento = this.fijo = 0; this.ax = b.x; this.ay = b.y; this.tiros++;
  }
  ev(mat, v, x, y, nx = 0, ny = 1, i = -1) { if (this.golpes.length < 12) this.golpes.push({ x, y, nx, ny, v, mat, i }); }
  choque(nx, ny, pen, e, cvx, cvy, mat, mu, i) {
    const b = this.b, r = this.bola.r; b.x += nx * pen; b.y += ny * pen; this.nc++; if (ny > this.apoyo) this.apoyo = ny;
    const tx = -ny, ty = nx, rvx = b.vx - cvx, rvy = b.vy - cvy, vn = rvx * nx + rvy * ny;
    if (vn >= 0) return 0;
    const rest = -vn < .7 ? 0 : (e ?? this.bola.e) * (this.dentro ? .3 : 1), jn = -(1 + rest) * vn;
    const vt = rvx * tx + rvy * ty - b.w * r, lim = (mu ?? this.bola.mu) * jn; let jt = Math.max(-lim, Math.min(lim, -vt * 2 / 7));
    b.vx += nx * jn + tx * jt; b.vy += ny * jn + ty * jt; b.w -= jt * 2.5 / r;
    if (-vn > .9) { this.toques++; this.ev(mat, -vn, b.x - nx * r, b.y - ny * r, nx, ny, i); }
    return -vn;
  }
  derrumbe(O) { // las piezas rompibles apoyadas encima caen el hueco que deja la rota
    let techo = O.o.y - O.baja + O.o.h / 2; const h = O.o.h; for (let sigue = true; sigue;) { sigue = false; for (const Q of this.objs) if (Q.o.k === 'c' && !Q.mov && !Q.roto && Math.abs(Q.o.x - O.o.x) < .2 && Math.abs(Q.o.y - Q.baja - Q.o.h / 2 - techo) < .1) { techo = Q.o.y - Q.baja + Q.o.h / 2; Q.baja += h; this.cayendo = sigue = true; break; } }
  }
  empuje(nx, ny, v) { const b = this.b, vn = b.vx * nx + b.vy * ny; b.vx += nx * (v - vn); b.vy += ny * (v - vn); }
  paso() {
    this.t += DT; const b = this.b, r = this.bola.r, os = this.objs, t = this.t;
    for (const O of os) if (O.mov) { pose(O.o, t, O.p); if (O.o.u) { const obj = this[ 'btn' + O.o.u] ? 1 : 0; if (O.ab !== obj) O.ab = obj ? Math.min(1, O.ab + DT * 3) : 0; const s = O.ab * O.ab * (3 - 2 * O.ab); O.p.x += (O.o.dx || 0) * s; O.p.y += (O.o.dy || 0) * s; } }
    this.px = b.x; this.py = b.y; this.pa = b.a;
    if (this.pegada) { const { O, x, y, a } = this.pegada, p = O.p, c = Math.cos(p.a), s = Math.sin(p.a); b.x = p.x + x * c - y * s; b.y = p.y + x * s + y * c; b.a = a + p.a; return; }
    if (this.canon) { const C = this.canon, p = C.O.p; b.x = p.x; b.y = p.y; if ((C.t += DT) > .75) { const a = p.a, v = C.O.o.v; b.x += Math.cos(a) * 1.25; b.y += Math.sin(a) * 1.25; this.px = b.x; this.py = b.y; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.w = 0; this.canon = null; this.libre = C.O; this.tlibre = .4; this.ev('disparo', v, b.x, b.y, Math.cos(a), Math.sin(a), C.i); } return; }
    if (this.cayendo) { this.cayendo = false; for (const O of os) if (O.o.k === 'c' && !O.mov && O.p.y > O.o.y - O.baja) { O.p.vy -= G * DT; O.p.y = Math.max(O.o.y - O.baja, O.p.y + O.p.vy * DT); if (O.p.y > O.o.y - O.baja) this.cayendo = true; else O.p.vy = 0; } }
    if (!this.lanzada || this.quemada) return;
    this.tv += DT; this.nc = 0; this.apoyo = Math.max(-1, this.apoyo - DT * 5); if (this.cd > 0) this.cd -= DT; if (this.tlibre > 0 && (this.tlibre -= DT) <= 0) this.libre = null;
    let ax = 0, ay = -G * this.bola.g;
    if (!this.dentro) for (const O of os) { // zonas: viento, agua, planetas
      const o = O.o, k = o.k; if (k !== 'v' && k !== 'w' && k !== 'i') continue; const dx = b.x - O.p.x, dy = b.y - O.p.y;
      if (k === 'i') { const d = Math.hypot(dx, dy); if (d < o.R && d > .1) { const f = o.fz * Math.min(1, (o.R - d) / o.R * 1.6); ax -= dx / d * f; ay -= dy / d * f; } }
      else if (Math.abs(dx) < o.w / 2 && Math.abs(dy) < o.h / 2) {
        if (k === 'v') { if (encendido(o, t)) { ax += o.ax || 0; ay += o.ay || 0; const d = Math.exp(-DT * .5); b.vx *= d; b.vy *= d; } }
        else { const hon = Math.min(1, (o.h / 2 - dy) / .9); ay += 34 * hon; const d = Math.exp(-DT * 1.5); b.vx *= d; b.vy *= Math.exp(-DT * 2.2); b.w *= d; if (!this.agua) this.ev('agua', Math.hypot(b.vx, b.vy), b.x, O.p.y + o.h / 2); this.agua = 2; }
      }
    }
    if (this.agua) this.agua--;
    b.vx += ax * DT; b.vy += ay * DT;
    if (this.dentro) { b.vx *= .985; b.vy *= .997; this.dentro += DT; }
    b.x += b.vx * DT; b.y += b.vy * DT; b.a += b.w * DT;
    if (b.y < r) { if (this.nivel.lava && !this.dentro) { this.quemada = 'lava'; this.ev('lava', 9, b.x, 0); return; } this.choque(0, 1, r - b.y, undefined, 0, 0, 'suelo'); b.vx *= .9985; b.w *= .9985; }
    if (b.x < -PARED + r) this.choque(1, 0, -PARED + r - b.x, undefined, 0, 0, 'muro');
    if (b.x > PARED - r) this.choque(-1, 0, b.x - PARED + r, undefined, 0, 0, 'muro');
    for (let it = 0; it < 2; it++) for (let i = 0; i < os.length; i++) { // dos pasadas: no se cuela entre piezas juntas
      const O = os[i], o = O.o, p = O.p, k = o.k; if (O.roto || O === this.libre) continue; const dx = b.x - p.x, dy = b.y - p.y;
      if (k === 'n') { if (!it && dx * dx + dy * dy < .72 * .72) { this.canon = { O, t: 0, i }; b.vx = b.vy = b.w = 0; this.ev('carga', 5, p.x, p.y, 0, 1, i); return; } continue; }
      if (k === 'p') { if (it || this.cd > 0) continue; for (const [x, y, a, X, Y, A] of [[o.x, o.y, o.a, o.x2, o.y2, o.a2], [o.x2, o.y2, o.a2, o.x, o.y, o.a]]) { const nx = Math.cos(a * RAD), ny = Math.sin(a * RAD), qx = b.x - x, qy = b.y - y, dn = qx * nx + qy * ny, dt = -qx * ny + qy * nx;
          if (Math.abs(dn) < .3 && Math.abs(dt) < .8 && b.vx * nx + b.vy * ny < 0) { this.ev('portal', 6, x, y, nx, ny, i); const g = (A - a) * RAD + Math.PI, c = Math.cos(g), s = Math.sin(g), vx = b.vx * c - b.vy * s, vy = b.vx * s + b.vy * c, v = Math.hypot(vx, vy), m = Math.max(1, 6 / v); b.vx = vx * m; b.vy = vy * m; b.x = X + Math.cos(A * RAD) * .35 - Math.sin(A * RAD) * -dt; b.y = Y + Math.sin(A * RAD) * .35 + Math.cos(A * RAD) * -dt; this.px = b.x; this.py = b.y; this.salto = true; this.cd = .12; this.ev('portal2', 6, X, Y, Math.cos(A * RAD), Math.sin(A * RAD), i); return; } } continue; }
      if (k === 'l') { if (it || !encendido(o, t) || this.dentro) continue; const c = Math.cos(p.a), s = Math.sin(p.a), u = Math.max(-o.h / 2, Math.min(o.h / 2, -dx * s + dy * c)); if (Math.hypot(dx + s * u, dy - c * u) < r * .8 + .06) { this.quemada = 'laser'; this.ev('laser', 9, b.x, b.y); return; } continue; }
      const m = O.R + r; if (!O.f.length || dx * dx + dy * dy > m * m) continue;
      const c = Math.cos(p.a), s = Math.sin(p.a);
      for (const f of O.f) {
        const lx = (b.x - p.x) * c + (b.y - p.y) * s, ly = -(b.x - p.x) * s + (b.y - p.y) * c; let qx, qy, nx, ny, d;
        if (f.box) { qx = Math.max(-f.hw, Math.min(f.hw, lx)); qy = Math.max(-f.hh, Math.min(f.hh, ly));
          if (qx === lx && qy === ly) { const ex = f.hw - Math.abs(lx), ey = f.hh - Math.abs(ly); if (ex < ey) { nx = Math.sign(lx) || 1; ny = 0; d = -ex; } else { nx = 0; ny = Math.sign(ly) || 1; d = -ey; } }
        } else { const ux = f.x2 - f.x1, uy = f.y2 - f.y1, L = ux * ux + uy * uy, h = L ? Math.max(0, Math.min(1, ((lx - f.x1) * ux + (ly - f.y1) * uy) / L)) : 0; qx = f.x1 + ux * h; qy = f.y1 + uy * h; }
        if (nx === undefined) { nx = lx - qx; ny = ly - qy; d = Math.hypot(nx, ny); if (d >= r + f.rad) continue; d = d || 1e-6; nx /= d; ny /= d; }
        const pen = r + f.rad - d, wx = nx * c - ny * s, wy = nx * s + ny * c;
        if (k === 'c' && -(b.vx * wx + b.vy * wy) > (o.dur || 4)) { O.roto = true; this.derrumbe(O); b.vx *= .78; b.vy *= .78; this.ev('romper', 10, p.x, p.y, -wx, -wy, i); break; }
        if (k === 'q') { b.x += wx * pen; b.y += wy * pen; const X = b.x - p.x, Y = b.y - p.y; this.pegada = { O, x: X * c + Y * s, y: -X * s + Y * c, a: b.a - p.a }; b.vx = b.vy = b.w = 0; this.ev('pegar', 6, b.x - wx * r, b.y - wy * r, wx, wy, i); return; }
        if (k === 'o' && !this['btn' + o.id]) { this['btn' + o.id] = O.pulsado = true; this.ev('boton', 6, p.x, p.y, wx, wy, i); }
        const X = b.x - wx * r - p.x, Y = b.y - wy * r - p.y; let cvx = p.vx - p.w * Y, cvy = p.vy + p.w * X;
        if (k === 'z') { cvx += o.s * wy; cvy -= o.s * wx; }
        const v = this.choque(wx, wy, pen, k === 'i' ? .5 : k === 'j' ? .5 : o.e, cvx, cvy, k, k === 'z' ? 1.2 : undefined, i);
        if (k === 't' && v > .8 && ny > .7) { this.empuje(wx, wy, Math.max(o.pot * .84 ** Math.max(0, O.usos - 1), v * .8)); O.usos++; this.ev('muelle', 14, b.x, b.y - r, wx, wy, i); }
        if (k === 'g' && v > .3) { this.empuje(wx, wy, Math.max(o.pot || 11, v * .85)); this.ev('bumper', 12, b.x - wx * r, b.y - wy * r, wx, wy, i); }
      }
    }
    const J = os[os.length - 1].p;
    if (!this.dentro && Math.abs(b.x - J.x) < this.boca && b.y - J.y < this.hondo && b.y > J.y) this.dentro = DT;
    for (const e of this.estr) if (!e.ok && Math.hypot(b.x - e.x, b.y - e.y) < r + .42) { e.ok = true; this.ev('estrella', 3, e.x, e.y); }
    const v = Math.hypot(b.vx, b.vy); this.quieta = v < .35 && this.nc ? this.quieta + DT : 0; this.lento = v < 1.1 ? this.lento + DT : Math.max(0, this.lento - DT * 2);
    // sin avance: si en 2,4 s no sale de un círculo pequeño, el tiro está muerto
    if (Math.hypot(b.x - this.ax, b.y - this.ay) > .9) { this.ax = b.x; this.ay = b.y; this.fijo = 0; } else this.fijo += DT;
  }
  // 'gol' | 'fallo' | 'pegada' | null
  estado() {
    if (this.dentro) return 'gol'; if (this.quemada) return 'fallo'; if (this.pegada) return 'pegada';
    return this.lanzada && !this.canon && (this.quieta > .35 || this.lento > 1.1 || this.fijo > 2.4 || this.tv > 8.5) ? 'fallo' : null;
  }
}
