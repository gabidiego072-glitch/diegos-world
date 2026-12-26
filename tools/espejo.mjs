// La segunda vuelta (101-200) debe comportarse igual que la primera pero reflejada.
import { Mundo, BOLA_BASE } from '../js/fisica.js'; import { nivel } from '../js/niveles.js';
let mal = 0; for (let n = 0; n < 100; n++) for (const [vx, vy] of [[9, 15], [-7, 18], [14, 6]]) {
  const A = new Mundo(nivel(n)), B = new Mundo(nivel(n + 100)); A.lanzar(vx, vy); B.lanzar(-vx, vy);
  for (let i = 0; i < 500; i++) { A.paso(); B.paso(); } if (Math.abs(A.b.x + B.b.x) > 1e-4 || Math.abs(A.b.y - B.b.y) > 1e-4) { mal++; console.log('distinto', n + 1, A.b.x, B.b.x); break; } }
console.log(mal ? mal + ' niveles no son simétricos' : 'OK: 101-200 son el reflejo exacto de 1-100'); process.exitCode = mal ? 1 : 0;
