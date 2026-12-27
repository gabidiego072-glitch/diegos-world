// Efectos sintetizados con WebAudio y música ragtime en bucle.
let ac, sfx, mus, ruido, pedido = false;
export const audio = {
  sonido: true, musica: true,
  async iniciar() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ac = new AC(); const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
      sfx = ac.createGain(); sfx.connect(comp); mus = ac.createGain(); mus.gain.value = 0; mus.connect(comp);
      ruido = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
    this.volumen();
    if (!pedido) { pedido = true; try {
      const b = await (await fetch('assets/audio/ragtime.mp3')).arrayBuffer(), buf = await ac.decodeAudioData(b);
      const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(mus); s.start();
    } catch { pedido = false; } }
  },
  volumen() { if (ac) { mus.gain.setTargetAtTime(this.musica ? .22 : 0, ac.currentTime, .1); sfx.gain.value = this.sonido ? .9 : 0; } },
  pausa(p) { if (ac) p ? ac.suspend() : ac.resume(); },
  tono(f, d, v, tipo = 'sine', f2 = f, t = 0) {
    if (!ac || !this.sonido) return; const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + t;
    o.type = tipo; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), n + d);
    g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + .004); g.gain.exponentialRampToValueAtTime(.0001, n + d); o.connect(g).connect(sfx); o.start(n); o.stop(n + d + .02);
  },
  soplo(d, v, fc, q = 1, t = 0, fc2 = fc) {
    if (!ac || !this.sonido) return; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), n = ac.currentTime + t;
    s.buffer = ruido; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(fc, n); f.frequency.exponentialRampToValueAtTime(fc2, n + d);
    g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0001, n + d); s.connect(f).connect(g).connect(sfx); s.start(n, Math.random() * .3); s.stop(n + d);
  },
  golpe(v, mat) {
    const T = (...a) => this.tono(...a), S = (...a) => this.soplo(...a);
    switch (mat) {
      case 'muelle': return T(170, .3, .4, 'sine', 620), T(340, .22, .12, 'triangle', 1100);
      case 'bumper': return T(880, .16, .22, 'square', 1240), T(220, .14, .35, 'sine', 420);
      case 'romper': return S(.28, .8, 1900, .5, 0, 500), T(150, .16, .4, 'sine', 60), S(.12, .4, 4200, 1, .06);
      case 'pegar': return T(260, .22, .35, 'sine', 90), S(.14, .3, 500, 2, 0, 160);
      case 'portal': return T(300, .28, .22, 'sine', 1500), S(.25, .2, 700, 2, 0, 3000);
      case 'portal2': return T(1500, .28, .18, 'sine', 400);
      case 'carga': return T(130, .6, .25, 'sawtooth', 420);
      case 'disparo': return S(.35, 1, 600, .4, 0, 80), T(120, .3, .8, 'sine', 35);
      case 'boton': return T(720, .1, .25, 'square', 720), T(1080, .22, .22, 'square', 1080, .09), S(.5, .15, 240, 1, .1);
      case 'estrella': return T(1320, .12, .2, 'triangle'), T(1980, .25, .16, 'triangle', 1980, .07);
      case 'agua': return S(.35, .5, 900, .7, 0, 260), T(420, .2, .12, 'sine', 160);
      case 'lava': return S(.6, .6, 2600, .4, 0, 300), T(110, .4, .4, 'sine', 40);
      case 'laser': return T(1400, .35, .2, 'sawtooth', 90), S(.3, .4, 3000, 1);
    }
    const k = Math.min(1, v / 20), a = .08 + k * .42, p = 1 + k * .25 + Math.random() * .06;
    this.tono(190 * p, .16, a, 'sine', 85); this.soplo(.03, a * .5, 1400, .8);
    if (mat === 'cristal') { this.tono(1750 * p, .22, a * .16, 'sine', 1700); this.tono(2630 * p, .16, a * .08); }
    else if (mat === 'j') { this.tono(620 * p, .2, a * .3, 'triangle', 590); this.tono(1490 * p, .12, a * .12); }
    else if (mat === 'r') { this.tono(980 * p, .35, a * .22, 'sine', 960); }
    else if (mat === 'b') { this.tono(330 * p, .09, a * .45, 'triangle', 240); }
  },
  lanzar(v) { this.soplo(.22, .1 + v / 130, 500, .9, 0, 1500 + v * 40); },
  gol(n) { const b = [0, 4, 7, 12, 16]; b.forEach((s, i) => { const f = 523 * 2 ** ((s + Math.min(n - 1, 7)) / 12); this.tono(f, .34, .2, 'triangle', f, i * .065); this.tono(f * 2, .2, .06, 'sine', f * 2, i * .065); }); this.tono(120, .22, .5, 'sine', 60); },
  estrella(i) { this.tono(1320 * (1 + i * .06), .1, .09, 'square', 1500 * (1 + i * .06)); },
  fallo() { this.tono(330, .16, .2, 'triangle', 290); this.tono(247, .3, .22, 'triangle', 170, .13); },
  boton() { this.tono(560, .07, .2, 'triangle', 760); },
  moneda() { for (let i = 0; i < 12; i++) this.tono(2300 + (i % 2) * 300, .05, .1, 'sine', 2400, i * .11); },
  bomba() { this.soplo(.9, 1, 700, .4, 0, 60); this.tono(130, .7, .9, 'sine', 28); },
  premio() { [0, 4, 7, 12, 7, 12, 16, 19].forEach((s, i) => this.tono(523 * 2 ** (s / 12), .25, .18, 'square', undefined, i * .08)); },
  fin() { [0, -3, -5, -12].forEach((s, i) => this.tono(392 * 2 ** (s / 12), .32, .2, 'triangle', undefined, i * .2)); },
};
