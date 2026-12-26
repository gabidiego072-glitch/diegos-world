// Bot: lanza miles de tiros por nivel y mide qué fracción encesta y cuánta tolerancia tiene el mejor tiro.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import os from 'node:os';
import { Mundo, DT } from '../js/fisica.js';
import { NIVELES } from '../js/niveles.js';
const tiro = (M, ang, v, t0, tmax = 9) => {
  M.t = t0; M.reiniciar(); M.lanzar(Math.cos(ang) * v, Math.sin(ang) * v);
  for (let i = 0; i < tmax / DT; i++) { M.paso(); const e = M.estado(); if (e) return e === 'gol' ? M.tv : 0; }
  return 0;
};
if (isMainThread) {
  const ids = process.argv[2] ? process.argv[2].split(',').map(n => n - 1) : NIVELES.map((_, i) => i), res = [];
  const nw = Math.min(os.cpus().length, 4); let fin = 0;
  for (let w = 0; w < nw; w++) new Worker(new URL(import.meta.url), { workerData: ids.filter((_, i) => i % nw === w) })
    .on('message', r => res.push(r)).on('exit', () => { if (++fin < nw) return;
      res.sort((a, b) => a.n - b.n); let mal = 0;
      for (const r of res) { const f = r.pct < .25 || r.tol < .25 || !r.libre; if (f) mal++; console.log(`${f ? '✗' : ' '} ${String(r.n).padStart(3)}  acierto ${r.pct.toFixed(2).padStart(5)}%  tolerancia ${(r.tol * 100 | 0).toString().padStart(3)}%  mejor ${r.a}° ${r.v} t0=${r.t}${r.libre ? '' : '  BOLA/JARRA SOLAPADA'}`); }
      console.log(mal ? `${mal} niveles por revisar` : `OK: los ${res.length} niveles se pueden superar`); process.exitCode = mal ? 1 : 0; });
} else for (const i of workerData) {
  const L = NIVELES[i], M = new Mundo(L), movil = L.jm || L.o.some(o => o.m); let n = 0, ok = 0; const buenos = [];
  // comprobación: la bola no nace dentro de nada
  let libre = true; for (let t = 0; t < 12; t += .1) { M.t = t; M.reiniciar(); M.lanzar(0, 0); M.paso(); if (Math.hypot(M.b.vx, M.b.vy) > .5 || M.dentro) libre = false; }
  for (let a = 4; a <= 176; a += 4) for (let v = 9; v <= 26; v += .85) {
    const t0 = movil ? (n * .618) % 6 : 0; n++;
    const g = tiro(M, a * Math.PI / 180, v, t0); if (g) { ok++; buenos.push([a, v, t0, g]); }
  }
  buenos.sort((x, y) => x[3] - y[3]); let best = { tol: 0 };
  for (const [a, v, t0] of buenos.slice(0, 24)) { let k = 0, m = 0;
    for (let da = -2; da <= 2; da++) for (let dv = -2; dv <= 2; dv++) { m++; if (tiro(M, (a + da * .8) * Math.PI / 180, v * (1 + dv * .015), t0 + (movil ? da * dv * .02 : 0))) k++; }
    if (k / m > best.tol) best = { tol: k / m, a, v: +v.toFixed(1), t: +t0.toFixed(2) }; }
  parentPort.postMessage({ n: i + 1, pct: 100 * ok / n, libre, ...best });
}
