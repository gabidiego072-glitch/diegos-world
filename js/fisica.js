// Física 2D propia a paso fijo (240 Hz), determinista. La usa el juego y también el bot de pruebas.
import { RECIPIENTES } from './recipientes.js';
export const DT = 1 / 240, PARED = 8, G = 23, VMAX = 27, RED = .05;
const RAD = Math.PI / 180;

export const BOLA_BASE = { r: .46, e: .8, g: 1, mu: .3 };

// Posición de un objeto (con su movimiento) en el instante t.
export function pose(o, t, out) {
  const m = o.m;
  out.x = o.x; out.y = o.y; out.a = (o.a || 0) * RAD; out.vx = out.vy = out.w = 0;
  if (!m) return out;
  if (m.T) {
    const k = 2 * Math.PI / m.T, f = k * t + (m.f || 0) * 2 * Math.PI, s = Math.sin(f), c = Math.cos(f) * k;
    if (m.x) { out.x += m.x * s; out.vx = m.x * c; }
    if (m.y) { out.y += m.y * s; out.vy = m.y * c; }
    if (m.cx) { // giro en círculo
      const q = m.cx * (m.s || 1); out.x += q * Math.cos(f); out.y += m.cx * s; out.vx = -q * s * k; out.vy = m.cx * c;
    }
    if (m.a) { out.a += m.a * RAD * s; out.w = m.a * RAD * c; }
    if (m.L) { // péndulo colgado a distancia L por encima
      const th = out.a; out.x = o.x + m.L * Math.sin(th); out.y = o.y + m.L * (1 - Math.cos(th));
      out.vx = m.L * Math.cos(th) * out.w; out.vy = m.L * Math.sin(th) * out.w;
    }
  }
  if (m.w) { out.a += m.w * RAD * t; out.w = m.w * RAD; }
  return out;
}

// Convierte un objeto del nivel en formas de colisión locales.
function formas(o) {
  if (o.k === 'b') return [{ box: 1, hw: o.w / 2 - RED, hh: o.h / 2 - RED, rad: RED }];
  if (o.k === 's') return [{ x1: 0, y1: 0, x2: 0, y2: 0, rad: o.r }];
  if (o.k === 'r') {
    const t = .1, x = o.w / 2 - t, h = o.h / 2 - t;
    return [-1, 1].map(s => ({ x1: s * x, y1: -h, x2: s * x, y2: h, rad: t }));
  }
  const j = RECIPIENTES[o.tipo], out = [], rad = j.t / 2;
  for (const s of [-1, 1]) for (let i = 1; i < j.p.length; i++)
    out.push({ x1: s * j.p[i - 1][0], y1: j.p[i - 1][1], x2: s * j.p[i][0], y2: j.p[i][1], rad });
  out.push({ x1: -j.p[0][0], y1: j.p[0][1], x2: j.p[0][0], y2: j.p[0][1], rad });
  return out;
}

export class Mundo {
  constructor(nivel, bola = BOLA_BASE) {
    this.bola = bola; this.nivel = nivel; this.t = 0;
    const jarra = { k: 'j', tipo: nivel.j[0], x: nivel.j[1], y: nivel.j[2] || 0, m: nivel.jm, e: .55 };
    this.jarra = jarra;
    this.objs = [...nivel.o, jarra].map(o => {
      const f = formas(o);
      const R = Math.max(...f.map(s => s.box ? Math.hypot(s.hw, s.hh) + s.rad
        : Math.max(Math.hypot(s.x1, s.y1), Math.hypot(s.x2, s.y2)) + s.rad));
      return { o, f, R, p: pose(o, 0, {}), e: o.e, mov: !!o.m };
    });
    const pr = RECIPIENTES[jarra.tipo].p;
    this.boca = pr[pr.length - 1][0]; this.alto = pr[pr.length - 1][1];
    this.hondo = Math.max(this.alto * .5 + bola.r * .35, .32 + bola.r);
    this.golpes = []; this.reiniciar();
  }
  reiniciar() {
    const b = this.b = { x: this.nivel.b[0], y: (this.nivel.b[1] || 0) + this.bola.r, vx: 0, vy: 0, w: 0, a: 0 };
    this.px = b.x; this.py = b.y; this.pa = 0;
    this.lanzada = false; this.dentro = 0; this.quieta = 0; this.tv = 0; this.golpes.length = 0;
  }
  lanzar(vx, vy) {
    const v = Math.hypot(vx, vy), k = v > VMAX ? VMAX / v : 1;
    this.b.vx = vx * k; this.b.vy = vy * k; this.b.w = -vx * k * .25 / this.bola.r; this.lanzada = true; this.tv = 0;
  }
  choque(nx, ny, pen, e, cvx, cvy, mat) {
    const b = this.b, r = this.bola.r;
    b.x += nx * pen; b.y += ny * pen;
    const tx = -ny, ty = nx, rvx = b.vx - cvx, rvy = b.vy - cvy;
    const vn = rvx * nx + rvy * ny;
    if (vn >= 0) return;
    const rest = -vn < .7 ? 0 : (e ?? this.bola.e) * (this.dentro ? .35 : 1);
    const jn = -(1 + rest) * vn;
    // rozamiento con giro (esfera maciza: 2/7 de la velocidad tangencial de contacto)
    const vt = rvx * tx + rvy * ty - b.w * r;
    let jt = -vt * 2 / 7; const lim = this.bola.mu * jn; jt = Math.max(-lim, Math.min(lim, jt));
    b.vx += nx * jn + tx * jt; b.vy += ny * jn + ty * jt; b.w -= jt * 2.5 / r;
    if (-vn > .9 && this.golpes.length < 8) this.golpes.push({ x: b.x - nx * r, y: b.y - ny * r, nx, ny, v: -vn, mat });
  }
  paso() {
    this.t += DT;
    const b = this.b, r = this.bola.r, os = this.objs;
    for (const O of os) if (O.mov) pose(O.o, this.t, O.p);
    this.px = b.x; this.py = b.y; this.pa = b.a;
    if (!this.lanzada) return;
    this.tv += DT;
    b.vy -= G * this.bola.g * DT;
    if (this.dentro) { b.vx *= .985; b.vy *= .997; this.dentro += DT; }
    b.x += b.vx * DT; b.y += b.vy * DT; b.a += b.w * DT;
    if (b.y < r) { this.choque(0, 1, r - b.y, undefined, 0, 0, 'suelo'); b.vx *= .9985; b.w *= .9985; }
    if (b.x < -PARED + r) this.choque(1, 0, -PARED + r - b.x, undefined, 0, 0, 'cristal');
    if (b.x > PARED - r) this.choque(-1, 0, b.x - PARED + r, undefined, 0, 0, 'cristal');
    for (const O of os) {
      const p = O.p, dx = b.x - p.x, dy = b.y - p.y, m = O.R + r;
      if (dx * dx + dy * dy > m * m) continue;
      const c = Math.cos(p.a), s = Math.sin(p.a);
      for (const f of O.f) {
        const lx = (b.x - p.x) * c + (b.y - p.y) * s, ly = -(b.x - p.x) * s + (b.y - p.y) * c;
        let qx, qy, nx, ny, d;
        if (f.box) {
          qx = Math.max(-f.hw, Math.min(f.hw, lx)); qy = Math.max(-f.hh, Math.min(f.hh, ly));
          if (qx === lx && qy === ly) { // centro dentro: salir por la cara más cercana
            const ex = f.hw - Math.abs(lx), ey = f.hh - Math.abs(ly);
            if (ex < ey) { nx = Math.sign(lx) || 1; ny = 0; d = -ex; } else { nx = 0; ny = Math.sign(ly) || 1; d = -ey; }
          }
        } else {
          const ux = f.x2 - f.x1, uy = f.y2 - f.y1, L = ux * ux + uy * uy;
          const k = L ? Math.max(0, Math.min(1, ((lx - f.x1) * ux + (ly - f.y1) * uy) / L)) : 0;
          qx = f.x1 + ux * k; qy = f.y1 + uy * k;
        }
        if (nx === undefined) { nx = lx - qx; ny = ly - qy; d = Math.hypot(nx, ny); if (d >= r + f.rad) continue; d = d || 1e-6; nx /= d; ny /= d; }
        const pen = r + f.rad - d, wx = nx * c - ny * s, wy = nx * s + ny * c;
        const ax = b.x - wx * r - p.x, ay = b.y - wy * r - p.y;
        this.choque(wx, wy, pen, O.e === undefined ? undefined : O.e, p.vx - p.w * ay, p.vy + p.w * ax, O.o.k);
      }
    }
    const J = os[os.length - 1].p;
    if (!this.dentro && Math.abs(b.x - J.x) < this.boca && b.y - J.y < this.hondo && b.y > J.y) this.dentro = DT;
    this.quieta = Math.hypot(b.vx, b.vy) < .35 ? this.quieta + DT : 0;
  }
  // 'gol' | 'fallo' | null
  estado() {
    if (this.dentro) return 'gol';
    if (this.lanzada && (this.quieta > .45 || this.tv > 16)) return 'fallo';
    return null;
  }
}
