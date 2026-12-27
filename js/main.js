import { Mundo, DT, VMAX } from './fisica.js';
import { nivel, NIVELES, PREMIO, TOTAL } from './niveles.js';
import { MUNDOS, BOLAS } from './mundos.js';
import { Escena } from './escena.js';
import { audio } from './audio.js';
import { ESTRELLAS } from './estrellas.js';

const $ = id => document.getElementById(id), app = $('app'), espera = ms => new Promise(r => setTimeout(r, ms));
// ---------- datos guardados ----------
const CLAVE = 'zarpaball1';
const D = { estrellas: 0, mejor: 0, tope: 0, bola: 'tigre', bolas: ['tigre'], vidasX: 0, bombasX: 0, suerte: 50, vidasSig: 0, bombasSig: 0, libres: {}, superM: 0, mus: true, son: true, vib: true, con: true, sen: 100, giro: false, modo: 'clasico', barajar: false, salida: 0, partida: null, tira: false, inf: false, mejorInf: 0 };
try { Object.assign(D, JSON.parse(localStorage.getItem(CLAVE)) || {}); } catch {}
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(D)); } catch {} };
// Vidas ilimitadas: solo en clásico y con récord aparte. Una partida que las ha usado cuenta siempre en ese récord.
const sinFin = () => D.inf && P?.modo === 'clasico', record = () => D.inf ? D.mejorInf : D.mejor;
const anotar = () => { if (D.inf) P.inf = true; const k = P.inf ? 'mejorInf' : 'mejor'; D[k] = Math.max(D[k], P.puntos); };
const bolaAct = () => BOLAS.find(b => b.id === D.bola) || BOLAS[0];

// ---------- estado ----------
let E, M, P = null, pantalla = 'carga', fase = 'espera', capa = null, acum = 0, ultimo = 0, gesto = null, nivelActual = 0, ultimoGolpe = 0;
const vibra = p => { if (D.vib) try { navigator.vibrate?.(p); } catch {} };
const ver = (id, si) => $(id).classList.toggle('ver', si);
function abrir(id) { if (capa) ver(capa, false); capa = id; if (id) ver(id, true); }
function ir(p) { pantalla = p; app.dataset.pantalla = p; }
let tAviso; function aviso(t) { const a = $('aviso'); a.textContent = t; a.classList.remove('ver'); void a.offsetWidth; a.classList.add('ver'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('ver'), 1300); }
function consejo(t) { if (t && D.con) $('consejo').textContent = t; ver('consejo', !!t && D.con); }
const late = id => { const e = $(id); e.classList.remove('late'); void e.offsetWidth; e.classList.add('late'); };

function hud() {
  $('nVidas').textContent = sinFin() ? '∞' : P ? P.vidas : 0; $('nBombas').textContent = P ? P.bombas : 0; $('bBomba').classList.toggle('vacia', !P?.bombas);
  $('nEstr').textContent = D.estrellas; $('nPuntos').textContent = P ? P.puntos : 0; $('combo').textContent = P && P.combo > 1 ? 'x' + P.combo : '';
  if (P?.modo === 'libres') { $('lNiv').textContent = `Nivel ${P.nivel + 1}`; const b = D.libres[P.nivel] || 0; $('lBest').textContent = `Mejor racha ${b}  ${'★'.repeat((b >= 3) + (b >= 6) + (b >= 10))}${'☆'.repeat(3 - (b >= 3) - (b >= 6) - (b >= 10))}`; }
}
function menu() {
  ir('menu'); abrir(null); consejo(null); P = null; app.dataset.modo = D.modo; fase = 'menu';
  const sup = D.mejor >= 25;
  if (D.modo === 'super' && !sup) D.modo = 'clasico';
  document.querySelectorAll('#modos button').forEach(b => { b.classList.toggle('act', b.dataset.modo === D.modo); b.classList.toggle('cerrado', b.dataset.modo === 'super' && !sup); });
  E.guia = E.fant = []; $('mejor').textContent = D.modo === 'super' ? `Mejor: ${D.superM}` : D.modo === 'libres' ? `Niveles vistos: ${Math.max(5, Math.min(TOTAL, D.tope + 1))}` : D.inf ? `Mejor con ∞: ${D.mejorInf}` : `Mejor: ${D.mejor}`;
  $('bInf').hidden = D.modo !== 'clasico'; $('bInf').setAttribute('aria-pressed', D.inf);
  $('bBarajar').hidden = D.modo !== 'clasico'; $('bBarajar').setAttribute('aria-pressed', D.barajar);
  const s = $('bSalida'), pc = D.partida; s.hidden = D.modo !== 'clasico' || (record() < 25 && !pc); D.salida = Math.min(D.salida, Math.floor(record() / 25) * 25);
  s.innerHTML = pc && D.salida === 0 ? `Continuar en <b>${pc.nivel + 1}</b>` : `Empezar en <b>${Math.max(0, D.salida) + 1}</b>`;
  const m = mundoDe(pc?.nivel ?? D.tope); M = new Mundo({ b: [0], j: ['tarro', 30], o: [] }, bolaAct()); E.ponerBola(bolaAct()); E.montar(M.nivel, m, false, false); hud();
}
// Punto de salida: 0 (o continuar) → checkpoints 25, 50… → -1 = nivel 1 aunque haya partida guardada
function rotarSalida() { const pc = D.partida, op = [0, ...(pc ? [-1] : [])]; for (let n = 25; n <= record() && n < TOTAL; n += 25) op.push(n); D.salida = op[(op.indexOf(D.salida) + 1) % op.length]; guardar(); menu(); }

function jugar() {
  audio.iniciar(); audio.boton(); app.dataset.modo = D.modo;
  if (D.modo === 'libres') P = { modo: 'libres', nivel: Math.min(D.tope, TOTAL - 1), puntos: 0, vidas: 0, bombas: 0, combo: 0 };
  else if (D.modo === 'super') P = { modo: 'super', puntos: 0, vidas: 3, bombas: 0, combo: 0, nivel: azar() };
  else if (D.partida && D.salida === 0) P = { ...D.partida };
  else { P = { modo: 'clasico', nivel: Math.max(0, D.salida), puntos: Math.max(0, D.salida), vidas: 5 + D.vidasX + D.vidasSig, bombas: D.bombasX + D.bombasSig, combo: 0, orden: D.barajar ? baraja(Math.max(0, D.salida)) : null }; D.vidasSig = D.bombasSig = 0; guardar(); }
  ir('juego'); cargarNivel();
}
const azar = () => Math.random() * Math.max(25, Math.min(TOTAL, D.tope + 1)) | 0;
function baraja(n) { const o = [...Array(TOTAL).keys()].slice(n); for (let i = o.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [o[i], o[j]] = [o[j], o[i]]; } return [...Array(n).keys(), ...o]; }

const mundoDe = n => (Math.floor((n % 100) / 5) + (n >= 100 ? 7 : 0)) % 20;
function cargarNivel(entrada = true) {
  const n = nivelActual = P.orden ? P.orden[P.nivel] : P.nivel, esp = n >= 100, mi = mundoDe(n), es = ESTRELLAS[n % 100].map(([x, y]) => [esp ? -x : x, y]);
  M = new Mundo(nivel(n), bolaAct(), es); E.ponerBola(bolaAct()); E.montar(M.nivel, mi, esp, entrada, es); E.fant = []; E.guia = []; P.primer = true; P.fallosNivel = 0; fase = 'espera'; gesto = null;
  if (P.modo === 'clasico') { D.partida = { ...P }; D.tope = Math.max(D.tope, P.nivel); guardar(); }
  hud();
  consejo(P.modo !== 'clasico' ? null : P.nivel === 0 && !P.orden ? D.tira ? 'Arrastra hacia atrás, apunta y suelta' : 'Desliza el dedo desde la bola hacia donde quieras lanzarla' : P.nivel === 1 && !P.orden ? 'Más rápido = más fuerte. Los puntos blancos son tu último tiro. ¿Mal tiro? Toca para repetir' : n < 100 && n % 5 === 0 ? MUNDOS[mi].pista : null);
  if (P.modo === 'clasico' && !P.orden && P.nivel % 5 === 0 && P.nivel > 0) aviso(MUNDOS[mi].nombre);
}
function rondaPremio() { P.premio = { tiros: 5, goles: 0 }; M = new Mundo(PREMIO, bolaAct()); E.montar(PREMIO, 4, false, true); fase = 'espera'; aviso('¡Ronda de premio!'); consejo('5 tiros: cada enceste es una vida. Con 5 de 5, además, una bomba'); audio.premio(); }

let traza = [], nTraza = 0;
function reponer() { E.fant = traza; M.reiniciar(); fase = 'espera'; gesto = null; }
async function gol() {
  fase = 'gol'; consejo(null); vibra([20, 40, 30]); const J = M.objs[M.objs.length - 1].p, x = J.x, y = J.y + M.alto, mio = P;
  E.confeti(x, y);
  if (P.premio) { P.premio.goles++; P.vidas++; audio.gol(P.premio.goles); aviso('+1 vida'); late('cVidas'); hud(); await espera(750); if (P === mio) sigPremio(); return; }
  if (P.modo === 'libres') { P.puntos++; D.libres[P.nivel] = Math.max(D.libres[P.nivel] || 0, P.puntos); audio.gol(Math.min(8, P.puntos)); late('puntos'); D.estrellas++; guardar(); hud(); await espera(700); if (P === mio && fase === 'gol') reponer(); return; }
  P.combo = P.primer ? P.combo + 1 : 1; P.puntos++; const cog = M.estr.filter(e => e.ok).length, gan = 5 * Math.min(P.combo, 10) + cog * 3 + (cog === 3 ? 6 : 0); P.porLlegar = gan; audio.gol(P.combo); late('puntos');
  const [px, py] = centroDe('cEstr'), [tx, ty] = E.aMundo(px, py), n = Math.min(12, 3 + P.combo * 2); E.estrellas(x, y, n, tx * .93, ty); P.restoE = { n, gan };
  if (cog === 3) aviso('¡Las 3 estrellas!'); else if (P.combo > 1) aviso(['', '', '¡Doble!', '¡Triple!', '¡Imparable!', '¡Bestial!'][Math.min(5, P.combo)] + ` x${P.combo}`);
  D.estrellas += gan; $('combo').textContent = P.combo > 1 ? 'x' + P.combo : ''; $('nPuntos').textContent = P.puntos;
  if (P.modo === 'clasico') { P.nivel++; anotar(); if (P.nivel < TOTAL) D.partida = { ...P, premio: undefined }; if (P.nivel === 25 && D.superM === 0) setTimeout(() => aviso('¡Supervivencia abierta!'), 1500); } else { P.nivel = azar(); D.superM = Math.max(D.superM, P.puntos); }
  guardar(); await espera(1050); if (P !== mio) return; hud();
  if (P.modo === 'clasico' && P.nivel >= TOTAL) return final(true);
  if (P.modo === 'clasico' && P.combo > 0 && P.combo % 5 === 0 && P.primer) return rondaPremio();
  cargarNivel();
}
async function sigPremio() {
  const p = P.premio, mio = P; if (--p.tiros > 0) return reponer();
  if (p.goles === 5) { P.bombas++; late('bBomba'); aviso('¡Pleno! +1 bomba'); audio.premio(); } else aviso(p.goles ? `+${p.goles} ${p.goles > 1 ? 'vidas' : 'vida'}` : 'Otra vez será');
  P.premio = null; consejo(null); hud(); fase = 'pausa'; await espera(1100); if (P === mio) cargarNivel();
}
async function fallo() {
  if (fase !== 'vuelo') return; audio.fallo(); vibra(35);
  if (M.quemada) { const mio = P, mundo = M; fase = 'pausa'; await espera(480); if (P !== mio || M !== mundo || fase !== 'pausa') return; }
  if (P.premio) { fase = 'pausa'; return void sigPremio(); }
  if (P.modo === 'libres') { P.puntos = 0; hud(); return reponer(); }
  P.primer = false; P.combo = 0; P.fallosNivel++; hud();
  if (sinFin()) { P.inf = true; D.partida = { ...P }; guardar(); return reponer(); }
  if (P.vidas > 0) { P.vidas--; late('cVidas'); hud(); if (P.modo === 'clasico') { D.partida = { ...P }; guardar(); } if (P.modo === 'super' && P.vidas === 0) return final(false); reponer(); if (P.fallosNivel === 4 && P.bombas) consejo('¿Atascado? Toca la bomba para saltar el nivel'); return; }
  fase = 'moneda'; tirada = false; $('mTit').textContent = '¿Cara o cruz?'; $('mTxt').textContent = `Sin vidas. Si sale el corazón, sigues. Suerte: ${D.suerte} %. Toca la moneda`; document.querySelector('.mon').style.transform = ''; abrir('moneda');
}
let tirada = false;
async function lanzarMoneda() {
  if (tirada) return; tirada = true; const gana = Math.random() * 100 < D.suerte, m = document.querySelector('.mon'), mio = P; audio.moneda();
  if (!gana) { D.partida = null; guardar(); } // cerrar la app no evita la cruz
  m.animate([{ transform: 'translateY(0) rotateY(0)' }, { transform: 'translateY(-34%) rotateY(1080deg) scale(1.12)', offset: .5 }, { transform: `translateY(0) rotateY(${gana ? 2160 : 2340}deg)` }], { duration: 1500, easing: 'cubic-bezier(.3,.5,.4,1)', fill: 'none' }); m.style.transform = `rotateY(${gana ? 0 : 180}deg)`;
  await espera(1500); if (P !== mio) return; $('mTit').textContent = gana ? '¡Salvado!' : 'Cruz…'; $('mTxt').textContent = gana ? 'Tienes otro tiro' : ''; gana ? audio.premio() : audio.fin(); vibra(gana ? 30 : [60, 60, 120]);
  await espera(1000); if (P !== mio) return; abrir(null); gana ? reponer() : final(false);
}
function final(victoria) {
  fase = 'fin'; if (P.modo === 'clasico') D.partida = null; D.salida = Math.max(0, D.salida); guardar(); if (victoria) audio.premio(); else if (P.modo === 'super') audio.fin();
  const mj = P.inf ? D.mejorInf : D.mejor, ch = Math.floor(mj / 25) * 25; $('fTit').textContent = victoria ? '¡Te has pasado los 200!' : 'Fin de la partida'; $('fPts').textContent = P.puntos; $('fTxt').textContent = P.modo === 'super' ? `Mejor en supervivencia: ${D.superM}` : `${P.inf ? 'Mejor con ∞' : 'Mejor'}: ${mj}${ch ? `. Puedes empezar en el nivel ${Math.min(ch, TOTAL - 25) + 1}` : '. Llega al 25 para guardar un punto de salida'}`; abrir('fin');
}
function bomba() {
  if (!P || P.modo !== 'clasico' || P.premio || !P.bombas || (fase !== 'espera' && fase !== 'vuelo') || capa) return;
  P.bombas--; P.puntos++; P.nivel++; P.combo = 0; anotar(); fase = 'pausa'; audio.bomba(); vibra([80, 30, 60]); E.explosion(); E.nivel.visible = false; consejo(null); hud(); const mio = P;
  setTimeout(() => { E.nivel.visible = true; if (P === mio) P.nivel >= TOTAL ? final(true) : cargarNivel(); }, 650);
}

// ---------- gesto de lanzamiento ----------
const local = e => app.classList.contains('girado') ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];
// Curva suave: 1000 px/s → 11, 2000 → 17,6, 3000 → 21,4. Así un tirón fuerte no sale siempre al máximo.
const fuerza = px => VMAX * (1 - Math.exp(-px * D.sen / 100 / 1900));
function lanzar(tFin) { // tiempos del propio toque, no de cuándo lo procesa el navegador
  const t = gesto.pts, f = t[t.length - 1]; let i = t.length - 1; while (i > 0 && f.t - t[i - 1].t < 140) i--; const quieto = tFin - f.t > 110; gesto = null;
  // Fuerza: el tramo más rápido del final. Dirección: el recorrido entero de ese final, no el último temblor del dedo.
  let px = 0; for (let k = i, j = i; j < t.length; j++) { while (t[j].t - t[k].t > 60) k++; const dt = Math.max(.016, (t[j].t - t[k].t) / 1000); if (j > k) px = Math.max(px, Math.hypot(t[j].x - t[k].x, t[j].y - t[k].y) / dt); }
  const dx = f.x - t[i].x, dy = t[i].y - f.y, L = Math.hypot(dx, dy); if (quieto || L < 14) return; const v = fuerza(px); if (v < 2.6) return; tirar(dx / L * v, dy / L * v);
}
const TIRA = 170; // px de arrastre para la fuerza máxima del tirachinas
function apuntar(p) { const dx = gesto.x0 - p.x, dy = p.y - gesto.y0, L = Math.hypot(dx, dy); if (L < 16) return null; const v = 4 + 23 * Math.min(1, (L - 16) / TIRA); return [dx / L * v, dy / L * v]; }
function mira(v) { // simula el arranque del tiro para dibujar la guía
  if (!v) { E.guia = []; return; } const m = new Mundo(M.nivel, M.bola); m.t = M.t; m.b = { ...M.b }; m.pegada = M.pegada; const g = []; m.lanzar(...v); for (let i = 1; i <= 110 && !m.estado(); i++) { m.paso(); if (i % 9 === 0) g.push([m.b.x, m.b.y]); } E.guia = g; }
function tirar(vx, vy) { E.guia = []; E.fant = []; traza = []; nTraza = 0; M.lanzar(vx, vy); fase = 'vuelo'; const v = Math.hypot(M.b.vx, M.b.vy); audio.lanzar(v); vibra(8); if (P.nivel > 1 || P.premio) consejo(null); }
const lienzo = $('lienzo');
const cerca = (x, y, r) => { const [bx, by] = E.aPantalla(M.b.x, M.b.y); return Math.hypot(x - bx, y - by) < r; };
lienzo.addEventListener('pointerdown', e => {
  e.preventDefault(); audio.iniciar(); if (pantalla !== 'juego' || capa || gesto) return; const [x, y] = local(e); try { lienzo.setPointerCapture(e.pointerId); } catch {}
  gesto = { id: e.pointerId, x0: x, y0: y, t0: e.timeStamp, fase, tv: M.tv, cogida: fase === 'espera' && cerca(x, y, Math.max(64, E.radio * 2.4 * E.h / E.vis)), pts: [{ x, y, t: e.timeStamp }] };
});
lienzo.addEventListener('pointermove', e => {
  if (!gesto || gesto.id !== e.pointerId) return; const evs = e.getCoalescedEvents?.() || [];
  for (const q of evs.length ? evs : [e]) { const [x, y] = local(q); gesto.pts.push({ x, y, t: q.timeStamp }); }
  if (gesto.pts.length > 60) gesto.pts.splice(0, 20);
  if (gesto.fase !== 'espera' || fase !== 'espera') return; const p = gesto.pts[gesto.pts.length - 1];
  if (D.tira) { mira(apuntar(p)); return; }
  if (!gesto.cogida) { if (cerca(p.x, p.y, Math.max(30, E.radio * 1.2 * E.h / E.vis))) { gesto.cogida = true; gesto.x0 = p.x; gesto.y0 = p.y; } return; }
  if (Math.hypot(p.x - gesto.x0, p.y - gesto.y0) > 230) lanzar(p.t); // el dedo ya soltó la bola
}, { passive: true });
const soltar = e => {
  if (!gesto || gesto.id !== e.pointerId) return; const g = gesto, [x, y] = local(e);
  if (D.tira && g.fase === 'espera' && fase === 'espera') { const v = e.type === 'pointerup' && apuntar({ x, y }); gesto = null; E.guia = []; if (v) tirar(...v); return; }
  if (g.cogida && fase === 'espera' && e.type === 'pointerup') { lanzar(e.timeStamp); gesto = null; return; }
  gesto = null; if (g.fase === 'vuelo' && fase === 'vuelo' && g.tv > .3 && Math.hypot(x - g.x0, y - g.y0) < 22) fallo();
};
lienzo.addEventListener('pointerup', soltar); lienzo.addEventListener('pointercancel', soltar);
addEventListener('touchmove', e => { if (!e.target.closest?.('#tLista,.ops')) e.preventDefault(); }, { passive: false }); addEventListener('contextmenu', e => e.preventDefault()); addEventListener('gesturestart', e => e.preventDefault());

// ---------- botones ----------
const clic = (id, f) => $(id).addEventListener('click', e => { audio.iniciar(); f(e); });
const centroDe = id => { let x = 0, y = 0, e = $(id); const r = e.getBoundingClientRect(); return app.classList.contains('girado') ? [r.top + r.height / 2, innerWidth - r.left - r.width / 2] : [r.left + r.width / 2, r.top + r.height / 2]; };
clic('bJugar', jugar); clic('bBomba', bomba); clic('bMoneda', lanzarMoneda); clic('bSalida', () => { audio.boton(); rotarSalida(); });
clic('bInf', () => { D.inf = !D.inf; audio.boton(); guardar(); menu(); });
clic('bBarajar', () => { D.barajar = !D.barajar; D.partida = null; audio.boton(); guardar(); menu(); });
document.querySelectorAll('#modos button').forEach(b => b.addEventListener('click', () => { audio.iniciar(); audio.boton(); if (b.classList.contains('cerrado')) return aviso('Llega al nivel 25'); D.modo = b.dataset.modo; guardar(); menu(); }));
clic('lAnt', () => mover(-1)); clic('lSig', () => mover(1));
function mover(d) { if (fase === 'gol') return; const n = Math.max(5, Math.min(TOTAL, D.tope + 1)); P.nivel = (P.nivel + d + n) % n; P.puntos = 0; audio.boton(); cargarNivel(); }
clic('fMenu', () => { audio.boton(); menu(); }); clic('fOtra', () => { abrir(null); jugar(); });
clic('bMenu', () => { audio.boton(); $('oSalir').hidden = pantalla !== 'juego'; pintarAjustes(); abrir('ajustes'); }); clic('oSalir', () => { audio.boton(); menu(); });
document.querySelectorAll('[data-cerrar]').forEach(b => b.addEventListener('click', () => { audio.boton(); abrir(null); if (pantalla === 'menu') menu(); }));
function pintarAjustes() { $('oMus').checked = D.mus; $('oSon').checked = D.son; $('oVib').checked = D.vib; $('oCon').checked = D.con; $('oTira').checked = D.tira; $('oSen').value = D.sen; $('vSen').textContent = D.sen + ' %'; $('oGiro').textContent = D.giro ? 'Quitar el giro' : 'Girar el juego'; $('oGiro').hidden = innerWidth > innerHeight; }
for (const [id, k] of [['oMus', 'mus'], ['oSon', 'son'], ['oVib', 'vib'], ['oCon', 'con'], ['oTira', 'tira']]) $(id).addEventListener('change', e => { D[k] = e.target.checked; audio.musica = D.mus; audio.sonido = D.son; audio.volumen(); if (!D.con) consejo(null); guardar(); });
$('oSen').addEventListener('input', e => { D.sen = +e.target.value; $('vSen').textContent = D.sen + ' %'; guardar(); });
const girar = () => { audio.boton(); D.giro = !D.giro; guardar(); medir(); pintarAjustes(); }; clic('oGiro', girar); clic('bGiro', girar);
clic('oPant', async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); screen.orientation?.lock?.('landscape').catch(() => {}); } } catch { aviso('No disponible aquí'); } });
clic('bTienda', () => { audio.boton(); tienda(); abrir('tienda'); });

const MEJORAS = [
  { id: 'v1', n: '1 vida', d: 'Próxima partida', p: () => 100, img: 'corazon', f: () => D.vidasSig++ }, { id: 'v3', n: '3 vidas', d: 'Próxima partida', p: () => 250, img: 'corazon', f: () => D.vidasSig += 3 },
  { id: 'b1', n: '1 bomba', d: 'Próxima partida', p: () => 200, img: 'bomba', f: () => D.bombasSig++ }, { id: 'vx', n: 'Vida fija', d: () => `Para siempre (${D.vidasX}/7)`, p: () => D.vidasX < 7 ? 400 + D.vidasX * 200 : 0, img: 'corazon', f: () => D.vidasX++ },
  { id: 'bx', n: 'Bomba fija', d: () => `Para siempre (${D.bombasX}/4)`, p: () => D.bombasX < 4 ? 900 + D.bombasX * 400 : 0, img: 'bomba', f: () => D.bombasX++ }, { id: 's', n: 'Suerte +2 %', d: () => `Moneda al ${D.suerte} %`, p: () => D.suerte < 80 ? 60 : 0, img: 'cara', f: () => D.suerte += 2 }];
function tienda() {
  $('tSaldo').textContent = D.estrellas; const L = $('tLista'), pos = L.scrollTop, est = '<img src="assets/ui/estrella.png" alt="estrellas">';
  L.innerHTML = '<h3>Bolas: cada una bota distinto</h3>' + BOLAS.map(b => { const mia = D.bolas.includes(b.id), pu = D.bola === b.id; return `<button class="art ${pu ? 'puesta' : mia ? 'mia' : D.estrellas < b.precio ? 'caro' : ''}" data-b="${b.id}"><i class="bol" style="background-image:url(assets/tex/b_${b.id}.jpg)"></i><strong>${b.nombre}</strong><small>${b.nota}</small><span>${pu ? 'Puesta' : mia ? 'Usar' : b.precio + est}</span></button>`; }).join('')
    + '<h3>Mejoras</h3>' + MEJORAS.map(m => { const p = m.p(); return `<button class="art ${!p || D.estrellas < p ? 'caro' : ''}" data-m="${m.id}"><img src="assets/ui/${m.img}.png" alt=""><strong>${m.n}</strong><small>${typeof m.d === 'function' ? m.d() : m.d}</small><span>${p ? p + est : 'Al máximo'}</span></button>`; }).join(''); L.scrollTop = pos;
}
$('tLista').addEventListener('click', e => {
  const a = e.target.closest('.art'); if (!a) return; const { b: idb, m: idm } = a.dataset;
  if (idb) { const b = BOLAS.find(q => q.id === idb); if (!D.bolas.includes(idb)) { if (D.estrellas < b.precio) return audio.fallo(); D.estrellas -= b.precio; D.bolas.push(idb); audio.premio(); } else audio.boton(); D.bola = idb; E.ponerBola(b); }
  else { const m = MEJORAS.find(q => q.id === idm), p = m.p(); if (!p || D.estrellas < p) return audio.fallo(); D.estrellas -= p; m.f(); audio.premio(); } guardar(); tienda(); hud();
});

// ---------- tamaño y bucle ----------
function medir() {
  const w = innerWidth, h = innerHeight, g = D.giro && h > w; app.classList.toggle('girado', g); $('bGiro').textContent = g ? 'Jugar en vertical' : 'Jugar en horizontal';
  Object.assign(app.style, g ? { width: h + 'px', height: w + 'px', transform: `translateX(${w}px) rotate(90deg)` } : { width: '100%', height: '100%', transform: '' }); E?.medir(g ? h : w, g ? w : h);
}
addEventListener('resize', medir); addEventListener('orientationchange', () => setTimeout(medir, 250));
document.addEventListener('visibilitychange', () => { audio.pausa(document.hidden); ultimo = 0; if (!document.hidden) gesto = null; });

const enEstrella = i => { audio.estrella(i); const r = P?.restoE; if (r) { r.ll = (r.ll || 0) + 1; $('nEstr').textContent = D.estrellas - r.gan + Math.round(r.gan * Math.min(1, r.ll / r.n)); } };
function simular(dt) {
  const parado = capa || pantalla === 'carga'; if (parado) return; acum += Math.min(dt, .05);
  while (acum >= DT) {
    acum -= DT; M.paso();
    if (M.golpes.length) { for (const g of M.golpes) { E.golpe(g); const n = performance.now(); if (n - ultimoGolpe > 28) { audio.golpe(g.v, g.mat); ultimoGolpe = n; if (g.v > 9) vibra(6); } } M.golpes.length = 0; }
    if (fase === 'vuelo') { const e = M.estado(); if (e === 'gol') gol(); else if (e === 'fallo') fallo(); else if (e === 'pegada') { fase = 'espera'; gesto = null; traza = []; } else if (nTraza++ % 14 === 0 && traza.length < 60 && !M.canon) traza.push([M.b.x, M.b.y]); }
  }
}
function cuadro(t) {
  requestAnimationFrame(cuadro); const dt = ultimo ? Math.min(.1, (t - ultimo) / 1000) : .016; ultimo = t; simular(dt);
  E.cuadro(M, acum / DT, dt, true, enEstrella);
  const [fx, fy] = E.aPantalla(M.b.x, M.b.y + E.radio), f = $('flecha'); if (fy < 0 && pantalla === 'juego') { f.style.opacity = 1; f.style.transform = `translateX(${fx}px) scale(${Math.max(.6, 1 + fy / E.h * .6)})`; } else f.style.opacity = 0;
}

// ---------- arranque ----------
{
  let d = ''; for (let i = 0; i < 9; i++) for (const [a, r] of [[0, 34], [.18, 46], [.52, 46], [.7, 34]]) { const q = (i + a) / 9 * 6.283; d += `${d ? 'L' : 'M'}${(Math.cos(q) * r).toFixed(1)} ${(Math.sin(q) * r).toFixed(1)}`; } $('engr').setAttribute('d', d + 'z');
  let p = ''; const n = 15; for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI, r = i % 2 ? .66 : .9 + ((i * 7) % 5) * .035; p += `${i ? 'L' : 'M'}${(100 + Math.cos(a) * 96 * r).toFixed(1)} ${(75 + Math.sin(a) * 72 * r).toFixed(1)}`; } $('pum').setAttribute('d', p + 'z'); $('pum0').setAttribute('d', p + 'z');
}
(async () => {
  audio.musica = D.mus; audio.sonido = D.son;
  try { E = new Escena(lienzo); await E.cargar(k => { $('cBarra').style.width = k * 100 + '%'; }, mundoDe(D.partida?.nivel ?? D.tope)); }
  catch (e) { console.error(e); $('cTxt').textContent = 'No se pudo cargar el juego. Revisa la conexión y vuelve a abrirlo.'; return; }
  medir(); menu(); requestAnimationFrame(cuadro); $('carga').classList.add('fuera');
  window.__zarpa = { D, get M() { return M; }, get P() { return P; }, get fase() { return fase; }, E, jugar, tirar, cargarNivel, menu, rondaPremio, hud }; // para las pruebas automáticas
  if (location.protocol === 'https:' && 'serviceWorker' in navigator && self === top) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
