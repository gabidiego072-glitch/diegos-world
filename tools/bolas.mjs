// Encajes con cada bola de la tienda (tamaño y rebote distintos). Uso: node tools/bolas.mjs [parte] [partes]
import { Mundo } from '../js/fisica.js'; import { NIVELES } from '../js/niveles.js'; import { BOLAS } from '../js/mundos.js';
const [p = 0, q = 1] = process.argv.slice(2).map(Number); let mal = 0;
NIVELES.forEach((L, n) => { if (n % q !== p) return; for (const B of BOLAS) { let e = 0, t = 0, g = 0; const M = new Mundo(L, B); for (let a = 15; a <= 165; a += 15) for (let v = 10; v <= 26; v += 4) { t++; M.t = t * .37; M.reiniciar(); M.lanzar(Math.cos(a / 57.3) * v, Math.sin(a / 57.3) * v); let s; for (let i = 0; i < 2200 && !(s = M.estado()); i++) M.paso(); if (s === 'gol') g++;
  if (s === 'fallo' && !M.quemada && M.quieta > .3 && M.apoyo < .85 && !M.objs.some(O => O.o.k === 'i' && Math.hypot(M.b.x - O.p.x, M.b.y - O.p.y) < O.R + .55)) e++; } if (e / t > .04) { mal++; console.log(`nivel ${n + 1} bola ${B.id}: ${e}/${t} encajes`); } } }); console.log(mal ? mal + ' casos' : 'OK');
process.exitCode = mal ? 1 : 0;
