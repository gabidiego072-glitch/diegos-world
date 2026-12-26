// Aspecto de los 20 mundos, bolas de la tienda y dibujos a tinta de la pared.
// col: [caja, principal, secundario] · mat: 'pintura' | 'madera'
const M = (nombre, pared, suelo, col, cuerpo, borde, emblema, dib, mat = 'pintura', sello = 'estrella') => ({ nombre, pared, suelo, col, cuerpo, borde, emblema, dib, mat, sello });
export const MUNDOS = [
  M('Cajas', '#6fe0a4', '#e9a26a', ['#23b53c', '#1597b3', '#23b53c'], '#f7c80e', '#8fc31c', 'e_sol', 'mano'),
  M('Planchas', '#74dcea', '#f0812a', ['#f5c400', '#f5c400', '#e98b12'], '#e3d312', '#2f7fae', 'e_rayo', 'huellas', 'pintura', 'rayo'),
  M('Aros', '#7fe3e6', '#4db52b', ['#f5c400', '#22b3bd', '#f5c400'], '#eef0ee', '#28a4cf', 'e_sol', 'nubes', 'pintura', 'sol'),
  M('Escaleras', '#ffd07a', '#b5542e', ['#e8452f', '#f28a1f', '#f7c233'], '#2c6fbb', '#f2efe6', 'e_huella', 'montes', 'pintura', 'huella'),
  M('Esferas', '#5aa9ee', '#7a4a66', ['#7b4bd1', '#23b7b7', '#7b4bd1'], '#1f5fae', '#7b46dd', 'e_rombo', 'cohete', 'pintura', 'rombo'),
  M('Torres', '#a6e696', '#eab07c', ['#d9a066', '#d9a066', '#d39455'], '#f0a81c', '#4f9d2a', 'e_onda', 'arbol', 'madera', 'onda'),
  M('Péndulos', '#ff9f8a', '#8a3b4a', ['#ffd23c', '#c4283f', '#ffd23c'], '#f6e7c8', '#c4283f', 'e_estrella', 'reloj'),
  M('Molinos', '#8fd0ff', '#5fae3f', ['#e23d3d', '#e23d3d', '#f3f3ee'], '#f3f3ee', '#e23d3d', 'e_onda', 'molino', 'pintura', 'onda'),
  M('Estantes', '#9f97f2', '#5c3f7a', ['#22c552', '#f7d20f', '#22c552'], '#f59a1c', '#22b06a', 'e_sol', 'fantasma', 'pintura', 'sol'),
  M('El fugitivo', '#ffb3cf', '#a2466c', ['#ee4a86', '#6b43c9', '#ee4a86'], '#37c7c0', '#fff3e0', 'e_huella', 'pajaro', 'pintura', 'huella'),
  M('Compuertas', '#ffdf6e', '#3f7f8f', ['#1c8f9c', '#ef6a24', '#1c8f9c'], '#ef6a24', '#1c6f7c', 'e_rayo', 'candado', 'pintura', 'rayo'),
  M('Embudos', '#7be0c4', '#2f6f7c', ['#f26b3a', '#ffcf3b', '#f26b3a'], '#ffcf3b', '#f26b3a', 'e_onda', 'tornado', 'pintura', 'onda'),
  M('Aros locos', '#6bc6f4', '#d48a2e', ['#ff8a1f', '#f0428a', '#ff8a1f'], '#fff3e0', '#f0428a', 'e_estrella', 'pez'),
  M('La cueva', '#7f8fc2', '#4a3f66', ['#8b5cf0', '#24c3a4', '#8b5cf0'], '#24c3a4', '#f2d13c', 'e_rombo', 'murcielago', 'pintura', 'rombo'),
  M('Constelación', '#5a76d8', '#33407f', ['#ffd23c', '#ffd23c', '#ff7a4d'], '#ff7a4d', '#ffe9b0', 'e_estrella', 'astros'),
  M('Balancines', '#c4e86b', '#8f5a2c', ['#d9a066', '#c98744', '#d9a066'], '#2a9d63', '#f7e08a', 'e_huella', 'gato', 'madera', 'huella'),
  M('Cubos', '#ffab6b', '#7d3f8c', ['#8d3fc0', '#26b4c9', '#f5d02a'], '#26b4c9', '#fff1d8', 'e_sol', 'cubos', 'pintura', 'sol'),
  M('Zigzag', '#7fe8d0', '#c24b4b', ['#e84a5f', '#ff9a3c', '#2a6fb0'], '#2a6fb0', '#ff9a3c', 'e_rayo', 'laberinto', 'pintura', 'rayo'),
  M('Relojería', '#e9c08f', '#6a4632', ['#b8722c', '#cf9a34', '#8a4a2a'], '#8a4a2a', '#e4b94a', 'e_sol', 'engranes', 'madera', 'sol'),
  M('Gran final', '#ff8f9e', '#30305e', ['#ffcf2e', '#2f49c8', '#ffcf2e'], '#ffcf2e', '#e2284e', 'e_estrella', 'corona'),
];

// e: rebote · g: peso · mu: agarre (efecto) · r: radio
export const BOLAS = [
  { id: 'tigre', nombre: 'Tigre', precio: 0, e: .8, g: 1, mu: .3, r: .46, rug: .22, nota: 'La de siempre' },
  { id: 'playa', nombre: 'Playa', precio: 150, e: .8, g: .8, mu: .25, r: .49, rug: .35, nota: 'Flota más' },
  { id: 'basket', nombre: 'Básquet', precio: 250, n: 1, e: .75, g: 1, mu: .5, r: .47, rug: .7, nota: 'Mucho agarre' },
  { id: 'golf', nombre: 'Golf', precio: 350, n: 1, e: .84, g: 1.05, mu: .2, r: .38, rug: .25, nota: 'Pequeña y viva' },
  { id: 'sandia', nombre: 'Sandía', precio: 450, e: .68, g: 1.05, mu: .35, r: .47, rug: .3, nota: 'Bota poco' },
  { id: 'ojo', nombre: 'Ojo', precio: 600, e: .78, g: .92, mu: .3, r: .45, rug: .08, nota: 'Te vigila' },
  { id: 'marmol', nombre: 'Mármol', precio: 800, e: .62, g: 1.12, mu: .25, r: .44, rug: .1, nota: 'Pesada y precisa' },
  { id: 'planeta', nombre: 'Planeta', precio: 1000, e: .8, g: .72, mu: .3, r: .47, rug: .45, nota: 'Baja gravedad' },
  { id: 'acero', nombre: 'Acero', precio: 1400, e: .5, g: 1.2, mu: .2, r: .42, rug: .16, metal: 1, nota: 'Casi no rebota' },
  { id: 'lava', nombre: 'Lava', precio: 2000, n: 1, e: .87, g: 1, mu: .3, r: .46, rug: .75, brillo: 1, nota: 'Rebote salvaje' },
];

const arco = (x, y, r, a = 0, b = 360) => { // arco como path
  const p = d => [x + r * Math.cos(d * Math.PI / 180), y + r * Math.sin(d * Math.PI / 180)], [x1, y1] = p(a), [x2, y2] = p(Math.min(b, a + 359.9));
  return `M${x1} ${y1}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x2} ${y2}`; };
const nube = (x, y, s) => `M${x - 60 * s} ${y + 25 * s}c${-34 * s} 0 ${-34 * s} ${-44 * s} ${-2 * s} ${-44 * s}c${-6 * s} ${-36 * s} ${42 * s} ${-46 * s} ${54 * s} ${-18 * s}c${16 * s} ${-34 * s} ${70 * s} ${-18 * s} ${60 * s} ${20 * s}c${36 * s} 0 ${34 * s} ${42 * s} 0 ${42 * s}zM${x - 20 * s} ${y - 8 * s}q${14 * s} ${-14 * s} ${28 * s} 0`;
const zarpa = (x, y, s, g = 0) => { const c = Math.cos(g), n = Math.sin(g), P = (u, v) => `${x + s * (u * c - v * n)} ${y + s * (u * n + v * c)}`;
  const o = (u, v, r) => { const a = P(u - r, v), b = P(u + r, v); return `M${a}A${r * s} ${r * s * 1.25} ${g * 57} 1 1 ${b}A${r * s} ${r * s * 1.25} ${g * 57} 1 1 ${a}z`; };
  return o(-30, -8, 10) + o(-11, -28, 11) + o(11, -28, 11) + o(30, -8, 10) + `M${P(-24, 26)}Q${P(-20, 4)} ${P(0, 0)}Q${P(20, 4)} ${P(24, 26)}Q${P(14, 36)} ${P(0, 28)}Q${P(-14, 36)} ${P(-24, 26)}z`; };
const engrane = (x, y, r, n) => { let d = ''; for (let i = 0; i < n; i++) { const a = i / n * 6.283, b = .5 / n * 6.283; const p = (k, q) => `${x + Math.cos(k) * q} ${y + Math.sin(k) * q}`; d += `${i ? 'L' : 'M'}${p(a, r)}L${p(a + b * .25, r * 1.22)}L${p(a + b * .85, r * 1.22)}L${p(a + b * 1.1, r)}`; } return d + 'z' + arco(x, y, r * .35) + arco(x, y, r * .68); };
const est = (x, y, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, q = i % 2 ? r * .45 : r; d += `${i ? 'L' : 'M'}${x + Math.sin(a) * q} ${y - Math.cos(a) * q}`; } return d + 'z'; };
// t: trazo · f: relleno
const DIB = {
  mano: { t: 'M196 420L190 330Q150 290 118 236Q108 214 126 206Q144 200 160 222L190 262L176 130Q174 106 194 104Q212 104 216 128L232 230L238 96Q240 72 260 72Q280 74 280 98L280 230L306 116Q312 94 332 100Q350 106 346 130L324 244L360 180Q374 160 390 172Q404 184 394 204L346 318Q336 350 330 420zM196 420L330 420L334 462L192 462zM196 440L332 440M214 290Q262 262 316 292M222 320Q256 346 304 330M268 270Q250 310 262 350' },
  huellas: { f: zarpa(150, 150, 1.5, -.4) + zarpa(300, 210, 1.7, .3) + zarpa(180, 330, 1.5, -.2) + zarpa(360, 380, 1.6, .5) },
  nubes: { t: nube(270, 170, 1.7) + nube(120, 330, 1.05) + nube(390, 320, 1.1) },
  montes: { t: 'M30 400L170 160L232 262L300 140L480 400zM132 226L158 240L172 220L190 244L208 224M262 208L288 224L304 204L326 226L346 208M70 400Q150 350 220 400M280 400Q350 352 420 400' + arco(410, 130, 38) + 'M410 70L410 52M462 110L480 102M358 110L342 100' },
  cohete: { t: 'M256 60Q336 150 316 310L196 310Q176 150 256 60zM196 250Q140 290 150 370L200 330M316 250Q372 290 362 370L312 330M214 310L222 340L290 340L298 310' + arco(256, 180, 32) + arco(256, 180, 20) + 'M232 350Q220 400 256 450Q292 400 280 350M246 356Q242 390 256 416Q270 390 266 356M90 120L110 120M100 110L100 130M420 200L444 200M432 188L432 212M80 260L96 260M88 252L88 268' },
  arbol: { t: 'M236 450Q250 380 236 300M284 450Q270 380 288 300M236 340L190 296M286 330L330 290M170 300Q90 290 110 220Q90 150 170 140Q200 70 270 92Q350 70 366 150Q430 180 402 242Q400 310 330 300Q260 330 170 300zM170 210Q190 186 212 208M290 180Q312 158 336 182M240 256Q262 236 284 258M190 450L330 450' },
  reloj: { t: 'M176 60L336 60L336 440L176 440zM160 60L256 20L352 60M196 200L316 200L316 420L196 420zM160 440L352 440L352 464L160 464z' + arco(256, 128, 52) + 'M256 128L256 92M256 128L282 142M256 200L276 350' + arco(278, 372, 24) },
  molino: { t: 'M210 460L232 210L280 210L302 460zM228 210Q256 160 284 210M240 460L240 404Q256 384 272 404L272 460M256 200L130 90L160 66L268 186M256 200L390 86L416 112L272 206M256 206L380 326L352 352L250 214M256 206L134 314L108 286L244 200' + arco(256, 200, 12) + 'M150 108L178 84M174 130L200 106M360 108L386 134' },
  fantasma: { t: 'M130 440Q160 380 156 220Q156 80 256 80Q356 80 356 220Q352 380 384 440Q340 460 320 430Q290 470 256 434Q222 470 194 432Q170 460 130 440zM210 270Q256 310 302 270' , f: arco(222, 200, 13) + arco(292, 200, 13) },
  pajaro: { t: 'M110 300Q90 190 200 170Q250 100 330 140Q370 160 364 200L420 214L362 236Q350 340 230 346Q150 346 110 300zM110 300L50 270L70 330L118 322M180 236Q240 220 280 262Q230 310 176 280zM210 346L206 410M206 410L186 424M206 410L228 424M256 342L262 406M262 406L244 420M262 406L284 418', f: arco(318, 180, 9) },
  candado: { t: 'M130 230L382 230L382 440L130 440zM176 230L176 160Q180 70 256 70Q332 70 336 160L336 230M206 230L206 164Q210 102 256 102Q302 102 306 164L306 230M242 340L232 392L280 392L270 340' + arco(256, 320, 26) },
  tornado: { t: 'M100 100Q256 40 412 100Q420 130 256 140Q90 130 100 100M130 160Q256 190 384 158M156 214Q256 244 360 210M190 268Q260 294 334 262M214 322Q264 342 310 316M238 372Q266 388 294 366M252 420Q268 430 280 414M70 200L96 206M420 260L446 250M84 320L110 316' },
  pez: { t: 'M80 256Q170 130 320 200Q350 216 374 250L450 180Q430 256 454 340L374 270Q340 320 290 336Q160 370 80 256zM190 176Q230 110 300 160M200 344Q230 390 280 350M180 206Q210 256 180 310M240 220Q258 240 240 262M280 230Q298 250 280 272M240 280Q258 300 240 318' + arco(60, 150, 14) + arco(90, 110, 9) + arco(46, 90, 6), f: arco(136, 238, 9) },
  murcielago: { t: 'M256 180Q240 150 226 140L222 190Q150 100 40 150Q90 190 90 260Q130 230 160 262Q196 240 214 290Q236 330 256 350Q276 330 298 290Q316 240 352 262Q382 230 422 260Q422 190 472 150Q362 100 290 190L286 140Q272 150 256 180zM240 262L246 276L252 262M260 262L266 276L272 262', f: arco(240, 226, 8) + arco(272, 226, 8) },
  astros: { t: est(120, 130, 40) + est(330, 100, 30) + est(400, 280, 44) + est(200, 380, 34) + 'M150 158L310 120M340 128L386 240M364 300L236 372M184 350L130 172' + arco(258, 238, 46) + 'M198 262Q180 290 236 276Q330 246 336 212Q330 196 300 208' },
  gato: { t: 'M170 220L158 120L214 168Q256 156 298 168L354 120L342 220Q356 300 256 306Q156 300 170 220zM190 296Q140 360 160 450L352 450Q372 360 322 296M352 430Q440 420 420 330Q412 300 396 320M216 450L216 390M296 450L296 390M256 250L256 264M256 264Q240 282 226 268M256 264Q272 282 286 268M200 254L130 244M202 268L134 280M312 254L382 244M310 268L378 280', f: arco(220, 220, 11) + arco(292, 220, 11) + 'M244 244L268 244L256 256z' },
  cubos: { t: 'M256 60L340 106L340 200L256 246L172 200L172 106zM172 106L256 152L340 106M256 152L256 246M172 226L256 272L256 366L172 412L88 366L88 272zM88 272L172 318L256 272M172 318L172 412M340 226L424 272L424 366L340 412L256 366M256 272L340 318L424 272M340 318L340 412' },
  laberinto: { t: 'M80 80L432 80L432 432L80 432L80 140L370 140L370 370L142 370L142 202L308 202L308 308L204 308L204 260L256 260M80 80L80 100M432 256L400 256M256 432L256 400' },
  engranes: { t: engrane(190, 200, 90, 10) + engrane(360, 330, 64, 8) + engrane(200, 400, 36, 7) },
  corona: { t: 'M100 380L70 170L176 260L256 110L336 260L442 170L412 380zM100 380L412 380L408 424L104 424zM180 330L200 310L220 330L200 350zM236 330L256 306L276 330L256 354zM292 330L312 310L332 330L312 350z' + arco(70, 156, 13) + arco(256, 94, 15) + arco(442, 156, 13) },
};
export function dibujo(id, color = '#10151a', T = 512) {
  const c = document.createElement('canvas'); c.width = c.height = T; const g = c.getContext('2d'), d = DIB[id];
  g.scale(T / 512, T / 512); g.strokeStyle = g.fillStyle = color; g.lineJoin = g.lineCap = 'round';
  if (d.t) { const p = new Path2D(d.t); g.lineWidth = 8; g.stroke(p); g.globalAlpha = .45; g.lineWidth = 3.5; g.translate(4, 3); g.rotate(.008); g.stroke(p); g.globalAlpha = 1; }
  if (d.f) g.fill(new Path2D(d.f));
  return c;
}
// Sello dibujado en la panza de los recipientes
export function sello(id, v = .45, k = 1) { // v: altura del centro (0-1) · k: tamaño
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 256); g.strokeStyle = g.fillStyle = '#14110d'; g.lineWidth = 9; g.lineJoin = g.lineCap = 'round';
  const s = { estrella: [est(0, 0, 62)], rayo: ['M14 -66L-38 8L-6 8L-16 66L38 -14L6 -14L32 -66z'], sol: [arco(0, 0, 26) + [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i * Math.PI / 4; return `M${Math.cos(a) * 40} ${Math.sin(a) * 40}L${Math.cos(a) * 60} ${Math.sin(a) * 60}`; }).join('')],
    huella: [zarpa(0, 0, 1.3), 1], rombo: ['M0 -58L46 0L0 58L-46 0zM0 -28L22 0L0 28L-22 0z'], onda: [[-30, 0, 30].map(y => `M-60 ${y}q20 -26 40 0t40 0t40 0`).join('')] }[id];
  g.translate(512, 256 * v); g.scale(.95 * k, k); const p = new Path2D(s[0]); s[1] ? g.fill(p) : g.stroke(p); return c;
}
