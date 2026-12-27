"""Texturas repetibles de los bloques por bioma (color, relieve y grietas) y conversión de los fondos de Blender a WebP.
Uso: python tools/texturas_biomas.py bloques | fondos"""
import numpy as np, os, sys, glob
from PIL import Image, ImageEnhance
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter as gf
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/assets/tex/'; T = 512; rng = np.random.default_rng(5); yy, xx = np.mgrid[0:T, 0:T] / T
def ruido(b=1.8, s=0):
    r = np.random.default_rng(s); f = np.fft.fftfreq(T) * T; k = np.hypot(*np.meshgrid(f, f)); k[0, 0] = 1; a = np.fft.ifft2(np.fft.fft2(r.normal(size=(T, T))) / k ** b * (k > 0)).real; a -= a.min(); return a / a.max()
def voro(n, s, est=(1, 1)):
    r = np.random.default_rng(s); p = r.random((n, 2)); w = (ruido(2.2, s + 50) - .5) * .06; q = np.stack([(xx + w) % 1, (yy + w.T) % 1], -1).reshape(-1, 2); d, i = cKDTree(p, boxsize=1).query(q, 2); return (d[:, 1] - d[:, 0]).reshape(T, T), i[:, 0].reshape(T, T), d[:, 0].reshape(T, T)
sm = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1)); C = lambda h: np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255.
mez = lambda a, b, t: a + (b - a) * t[..., None]; img = lambda a, n: Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).save(R + n, quality=88)
def normal(h, n, f=6): gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * f; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * f; v = np.stack([-gx, gy, np.ones_like(h)], -1); img(v / np.linalg.norm(v, axis=-1, keepdims=True) * .5 + .5, n)
if sys.argv[1] == 'bloques':
    n1, n2, n3 = ruido(1.7, 1), ruido(1.1, 2), ruido(2.4, 3)
    # Selva: sillares de piedra con musgo en las juntas
    v = yy * 4; fila = v.astype(int); u = (xx * 2 + (fila % 2) * .5) % 2; e = np.minimum(np.minimum(u % 1, 1 - u % 1) * 2, np.minimum(v % 1, 1 - v % 1)); e = e + (n2 - .5) * .16; j = sm(.03, .17, e); tono = np.random.default_rng(1).random(8)[(fila * 2 + u.astype(int)) % 8]
    c = mez(C('8d8570'), C('d9cba4'), np.clip(n1 * .75 + tono * .5 - .15, 0, 1)); c *= (.62 + .38 * j)[..., None]; mus = sm(.5, .68, n3 + (1 - j) * .3 + n2 * .1); c = mez(c, mez(C('4c7d24'), C('8bbf3a'), n2), mus * .85); img(c * 1.05, 'q_selva.jpg'); normal(gf(j * .5 + n2 * .22 + mus * .12, 1), 'q_selva_n.jpg', 7)
    # Dulces: barquillo con cuadrícula y pepitas de colores
    g = np.minimum(np.abs((xx * 6 + yy * 6) % 1 - .5), np.abs((xx * 6 - yy * 6) % 1 - .5)) * 2; r = sm(.12, .5, g); c = mez(C('fbd694'), C('d9943f'), r); c = mez(c, C('b5702c'), sm(.55, .9, n1) * .3); h = 1 - r * .9 + n2 * .1; img(c * 1.06, 'q_dulces.jpg'); normal(gf(h, 2.2), 'q_dulces_n.jpg', 12)
    # Hielo: placas con vetas y grietas blancas
    d, i, _ = voro(16, 4); d2, _, _ = voro(60, 5); t = np.random.default_rng(3).random(16)[i]; c = mez(C('4fa9e6'), C('b4e6ff'), np.clip(n1 * .8 + t * .45 - .1, 0, 1)); c = mez(c, C('ffffff'), (1 - sm(0, .022, d)) * .85); c = mez(c, C('f0fbff'), (1 - sm(0, .012, d2)) * .28); img(c, 'q_hielo.jpg'); normal(gf(sm(0, .04, d) * .5 + n3 * .6 + t * .15, 1.2), 'q_hielo_n.jpg', 6)
    # Espacio: paneles metálicos con juntas, remaches y luces
    P = [(0, 0, 2, 1), (2, 0, 1, 2), (3, 0, 1, 1), (0, 1, 1, 2), (1, 1, 1, 1), (3, 1, 1, 2), (1, 2, 2, 1), (0, 3, 1, 1), (1, 3, 2, 1), (3, 3, 1, 1)]; h = np.zeros((T, T)); c = np.zeros((T, T, 3)); q = T // 4
    for k, (a, b, w, l) in enumerate(P):
        s = np.s_[b * q:(b + l) * q, a * q:(a + w) * q]; Y, X = np.mgrid[0:l * q, 0:w * q]; e = np.minimum(np.minimum(X, w * q - 1 - X), np.minimum(Y, l * q - 1 - Y)); h[s] = sm(1, 6, e); c[s] = mez(C('59648c'), C('a9b5d8'), np.full(e.shape, (k * 37 % 10) / 10)) * (.45 + .55 * sm(0, 5, e))[..., None]
        for px, py in ((14, 14), (w * q - 15, 14), (14, l * q - 15), (w * q - 15, l * q - 15)): r = np.hypot(X - px, Y - py); h[s] += .5 * (1 - sm(3, 6, r)); c[s] = mez(c[s], C('dfe6fa'), 1 - sm(3, 5, r))
        if k % 3 == 1: m = (np.abs(Y - l * q // 2) < 5) & (X > 26) & (X < w * q - 26); c[s][m] = C('5cf2ff')
    c *= (.86 + .28 * n2)[..., None]; img(c, 'q_espacio.jpg'); normal(gf(h, .9) + n2 * .03, 'q_espacio_n.jpg', 3)
    # Volcán: basalto agrietado con brasa dentro
    d, i, _ = voro(22, 8); t = np.random.default_rng(9).random(22)[i]; c = mez(C('33272d'), C('7a6262'), np.clip(n2 * .7 + t * .35, 0, 1)); g = 1 - sm(.004, .05, d); act = sm(.42, .6, n3); c *= (1 - .6 * g)[..., None]; em = mez(np.zeros((T, T, 3)), C('ff5a14'), g * act); em = mez(em, C('ffd860'), (1 - sm(0, .014, d)) * act); img(np.maximum(c, em * .9), 'q_volcan.jpg'); img(em, 'q_volcan_e.jpg'); normal(gf(sm(0, .07, d) * .6 + n2 * .3, 1), 'q_volcan_n.jpg', 8)
    # Rompible (gris para teñir) y lava
    d, i, _ = voro(13, 21); d2, _, _ = voro(40, 22); t = np.random.default_rng(2).random(13)[i]; c = (.78 + t * .22) * (.35 + .65 * sm(.0, .022, d)) * (.75 + .25 * sm(0, .012, d2)) * (.9 + n2 * .2); img(np.repeat(c[..., None], 3, 2), 'q_roto.jpg')
    d, _, r = voro(18, 31); k = np.clip(sm(0, .12, d) * .75 + n1 * .5 - .15, 0, 1); c = mez(C('fff2a0'), C('ff8a1a'), sm(0, .3, k)); c = mez(c, C('d42a08'), sm(.3, .62, k)); c = mez(c, C('4a1210'), sm(.6, .95, k)); img(c, 'q_lava.jpg')
else:
    for f in sorted(glob.glob(os.environ['TMPDIR'] + '/f_*.png')): im = Image.open(f).convert('RGB'); im = ImageEnhance.Contrast(ImageEnhance.Color(im).enhance(1.15 if 'espacio' in f or 'volcan' in f else 1.5)).enhance(1.12); im.save(R + os.path.basename(f)[:-4] + '.webp', quality=84, method=6); print(os.path.basename(f), im.size)
