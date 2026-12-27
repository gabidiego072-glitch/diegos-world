// Bot: lanza miles de tiros por nivel. Mide aciertos, tolerancia y sitios donde la bola se encaja; con --estrellas
// coloca las tres estrellas de cada nivel sobre la trayectoria de un tiro bueno (js/estrellas.js).
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import os from 'node:os'; import fs from 'node:fs';
import { Mundo, DT } from '../js/fisica.js'; import { NIVELES } from '../js/niveles.js';
const arg = process.argv.slice(2), RAD = Math.PI / 180;
const seguir = (M, ruta) => { for (let i = 0; i < 14.5 / DT; i++) { M.paso(); if (ruta && i % 12 === 0 && !M.canon) ruta.push([M.b.x, M.b.y]); const e = M.estado(); if (e) return e; } return 'fallo'; };
const tiro = (M, a, v, ruta) => { M.lanzar(Math.cos(a * RAD) * v, Math.sin(a * RAD) * v); return seguir(M, ruta); };
const foto = M => ({ t: M.t, b: { ...M.b }, pg: M.pegada, ob: M.objs.map(O => [O.roto, O.ab]), b1: M.btn1, b2: M.btn2 });
const poner = (M, f) => { M.reiniciar(); M.t = f.t; Object.assign(M.b, f.b); M.pegada = f.pg; M.objs.forEach((O, i) => { [O.roto, O.ab] = f.ob[i]; }); M.btn1 = f.b1; M.btn2 = f.b2; M.paso(); };
if (isMainThread) {
  const ids = (arg.find(a => /^[\d,]+$/.test(a))?.split(',').map(n => n - 1)) || NIVELES.map((_, i) => i), res = [], nw = Math.min(os.cpus().length, 4); let fin = 0;
  for (let w = 0; w < nw; w++) new Worker(new URL(import.meta.url), { workerData: ids.filter((_, i) => i % nw === w) }).on('message', r => res.push(r)).on('exit', () => { if (++fin < nw) return;
    res.sort((a, b) => a.n - b.n); let mal = 0; for (const r of res) { const f = [r.pct < .5 && 'DIFÍCIL', r.pct > 30 && 'FÁCIL', r.tol < .35 && 'JUSTO', r.enc > .4 && 'ENCAJE', r.et > 70 && 'ETERNA ' + r.et.toFixed(0), !r.libre && 'SOLAPE'].filter(Boolean); if (f.length) mal++; if (f.length || arg.includes('-v')) console.log(`${String(r.n).padStart(3)} acierto ${r.pct.toFixed(1)}% tol ${(r.tol * 100) | 0}% encaje ${r.enc.toFixed(1)}% ${r.donde || ''} pegadas ${r.peg.toFixed(0)}% mejor ${r.a}/${r.v}  ${f.join(' ')}`); }
    if (arg.includes('--estrellas')) fs.writeFileSync(new URL('../js/estrellas.js', import.meta.url), '// Generado por tools/solver.mjs --estrellas: tres estrellas por nivel sobre un tiro que encesta.\nexport const ESTRELLAS = ' + JSON.stringify(res.map(r => r.est)) + ';\n');
    console.log(mal ? `${mal} niveles por revisar` : `OK: ${res.length} niveles superables y sin encajes`); process.exitCode = mal ? 1 : 0; });
} else for (const i of workerData) {
  const L = NIVELES[i], M = new Mundo(L), movil = L.jm || L.o.some(o => o.m || o.T); let eterna = 0, n = 0, ok = 0, enc = 0, peg = 0, donde = ''; const buenos = [], pegs = [];
  let libre = true; for (let t = 0; t < 12; t += .1) { M.t = t; M.reiniciar(); M.lanzar(0, .01); M.paso(); if (Math.hypot(M.b.vx, M.b.vy) > .5 || M.dentro || M.estado()) libre = false; }
  for (let a = 5; a <= 175; a += 5) for (let v = 8; v <= 26; v += 1) {
    const t0 = movil ? (n * .618) % 6 : 0; n++; M.reiniciar(); M.t = t0; const e = tiro(M, a, v);
    if (e === 'gol') { ok++; buenos.push([a, v, t0, M.tv + M.toques * .4]); } else if (e === 'pegada') { peg++; if (pegs.length < 40 || n % 7 === 0) pegs.push([a, v, t0, foto(M)]); }
    else if (M.tv > 8.4) eterna++;
    else if (!M.quemada && M.quieta > .3 && M.apoyo < .85 && !M.objs.some(O => O.o.k === 'i' && Math.hypot(M.b.x - O.p.x, M.b.y - O.p.y) < O.R + .5)) { // parada sin un apoyo plano debajo = encajada
      enc++; donde = `(${M.b.x.toFixed(1)},${M.b.y.toFixed(1)})`; }
  }
  let dos = null; if (pegs.length) { let n2 = 0, k2 = 0; for (const [a, v, t0, f] of pegs.slice(0, 14)) for (let a2 = 5; a2 < 360; a2 += 9) for (let v2 = 7; v2 <= 23; v2 += 2.5) { poner(M, f); n2++; if (tiro(M, a2, v2) === 'gol') { k2++; const s = M.tv + M.toques * .4; if (!dos || s < dos[0]) dos = [s, a, v, t0, a2, v2]; } } ok += peg * Math.min(1, 5 * k2 / n2); }
  buenos.sort((x, y) => x[3] - y[3]); let best = { tol: dos ? .5 : 0, a: dos?.[1], v: dos?.[2], t: dos?.[3] };
  for (const [a, v, t0] of buenos.slice(0, 16)) { let k = 0, m = 0; for (let da = -2; da <= 2; da++) for (let dv = -2; dv <= 2; dv++) { m++; M.reiniciar(); M.t = t0; if (tiro(M, a + da * .9, v * (1 + dv * .018)) === 'gol') k++; } if (k / m > best.tol) best = { tol: k / m, a, v, t: t0 }; }
  const ruta = []; let est = []; if (best.a !== undefined) { M.reiniciar(); M.t = best.t; const e = tiro(M, best.a, best.v, ruta); if (e === 'pegada' && dos) { const [, a, v, t0, a2, v2] = dos; ruta.length = 0; M.reiniciar(); M.t = t0; tiro(M, a, v, ruta); tiro(M, a2, v2, ruta); }
    const libreE = ruta.filter(([x, y]) => y < 8 && y > .9 && Math.hypot(x - L.b[0], y - (L.b[1] || 0)) > 2 && Math.hypot(x - L.j[1], y - (L.j[2] || 0) - 1) > 2.2); for (const q of [.2, .5, .85]) { const p = libreE[Math.floor(q * libreE.length)]; if (p && !est.some(e => Math.hypot(e[0] - p[0], e[1] - p[1]) < 1.1)) est.push(p.map(z => +z.toFixed(2))); } }
  parentPort.postMessage({ n: i + 1, et: 100 * eterna / n, pct: 100 * ok / n, enc: 100 * enc / n, peg: 100 * peg / n, libre, donde, est, ...best });
}
