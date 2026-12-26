"""Texturas repetibles (lino, madera, pintura) y música ragtime original. Uso: python tools/texturas_y_musica.py <carpeta con horneados>"""
import numpy as np, os, sys, glob, subprocess, wave
from PIL import Image
from scipy.ndimage import gaussian_filter
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); T = R+'/assets/tex/'; rng = np.random.default_rng(7); n = 512
gf = lambda s, sg: gaussian_filter(s, sg, mode='wrap')
norm = lambda a: (a-a.min())/(a.max()-a.min())
def normal(h, f, nom):
    dx = (np.roll(h,-1,1)-np.roll(h,1,1))*f; dy = (np.roll(h,-1,0)-np.roll(h,1,0))*f; z = np.ones_like(h); l = np.sqrt(dx**2+dy**2+1)
    Image.fromarray((np.stack([-dx/l, dy/l, z/l], -1)*127.5+127.5).astype('uint8')).save(T+nom, quality=88)
gris = lambda a, nom: Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).save(T+nom, quality=86)
y, x = np.mgrid[0:n, 0:n]
# Lino: hilos cruzados de grosor irregular
hx = gf(rng.random((n,n)), (.6, 26)); hy = gf(rng.random((n,n)), (26, .6)); hx, hy = norm(hx), norm(hy)
k = 2*np.pi*64/n; trama = np.where(np.sin(x*k/2+np.pi*((y*64//n)%2)) > 0, np.abs(np.sin(y*k/2))*.6+hx*.8, np.abs(np.sin(x*k/2))*.6+hy*.8)
manchas = norm(gf(rng.random((n,n)), (3, 34))*.6+gf(rng.random((n,n)), (34, 3))*.4)
gris(.72+.16*gf(trama,.7)+.14*manchas, 'lino.jpg'); normal(gf(trama,.8), 1.5, 'lino_n.jpg')
# Madera: veta a lo largo con tablas
veta = norm(gf(rng.random((n,n)), (1.1, 60))); ancha = norm(gf(rng.random((n,n)), (9, 120))); anillos = .5+.5*np.sin((ancha*9+veta*.6)*2*np.pi)
tabla = (y//(n//4)); tono = np.array([.0,.07,-.05,.035])[tabla]; j = np.minimum(y%(n//4), n//4-1-y%(n//4)); junta = np.clip(j/3, 0, 1)
m = (.74+.12*anillos+.16*veta+tono)*(.45+.55*junta); gris(m, 'madera.jpg'); normal(gf(veta*.5+anillos*.18,.6)*1+junta*.8, 1.6, 'madera_n.jpg')
# Pintura satinada con pincelada fina
p = norm(gf(rng.random((n,n)), (1, 18))+.6*gf(rng.random((n,n)), 2)); normal(p, .8, 'pintura_n.jpg')
# Convertir horneados de Blender
B = sys.argv[1]
for f in glob.glob(B+'/[bn]_*.png'): Image.open(f).convert('RGB').save(T+os.path.basename(f)[:-4]+'.jpg', quality=88)
for f in ('luz_pared','luz_suelo'):
    im = Image.open(T+f+'.png').convert('L'); a = gaussian_filter(np.asarray(im).astype(float), 2.2, mode='nearest'); Image.fromarray(a.astype('uint8')).save(T+f+'.jpg', quality=94); os.remove(T+f+'.png')
# Música: ragtime original de 16 compases, piano de cantina desafinado
sr = 32000; bpm = 176; cor = 60/bpm/2; comp = 8*cor
F = lambda m: 440*2**((m-69)/12)
pista = np.zeros((int(sr*(comp*32+3)), 2))
def nota(t, m, d, v, pan=0):
    L = int(sr*(d+.5)); tt = np.arange(L)/sr; s = np.zeros(L)
    for det, g in ((-.09,.5),(.08,.5)):
        f = F(m+det)
        for h in range(1, 11):
            if f*h > sr*.45: break
            s += g*np.sin(2*np.pi*f*h*(1+.0004*h*h)*tt+h)*np.exp(-tt*(2.2+h*1.1+m*.02))/h**1.05
    s += rng.normal(0,1,L)*np.exp(-tt*220)*.12
    s *= np.where(tt > d, np.exp(-(tt-d)*18), 1)*np.minimum(1, tt*600)*v
    i = int(t*sr); pista[i:i+L,0] += s[:len(pista)-i]*(1-pan); pista[i:i+L,1] += s[:len(pista)-i]*(1+pan)
ac = {'C':(36,43,(52,55,60)),'C7':(36,43,(52,58,60)),'F':(41,36,(53,57,60)),'Fm':(41,36,(53,56,60)),'G7':(43,38,(53,55,59)),'A7':(45,40,(52,55,61)),'D7':(38,45,(54,57,60)),'E7':(40,47,(56,59,62)),'Am':(45,40,(52,57,60))}
A = ['C','A7','D7','G7','C','C7','F','Fm','C','A7','D7','G7','F','Fm','C G7','C']; Bs = ['F','F','C','C','D7','D7','G7','G7','F','E7','Am','Fm','C','A7','D7 G7','C']
mA = ['. 76 79 84 . 79 76 79','. 76 79 85 . 79 76 73','. 74 78 81 . 78 81 84','83 . 79 77 . 74 71 .','. 76 79 84 . 88 84 79','. 82 79 76 . 79 82 84','81 . 84 89 . 84 81 77','80 . 84 89 . 86 84 80','. 79 84 88 . 84 79 76','. 81 85 88 . 85 81 79','. 78 81 86 . 84 81 78','77 . 79 83 86 . 83 79','84 81 . 84 81 . 77 81','84 80 . 84 80 . 77 80','79 76 84 . 83 79 77 74','72 . 76 79 84 . . .']
mB = ['89 . 84 81 . 84 89 .','88 87 86 . 84 . 81 .','88 . 84 79 . 84 88 .','87 86 84 . 79 . 76 .','86 . 81 78 . 81 86 .','84 83 82 81 . 78 74 .','83 . 86 89 . 86 83 .','79 80 81 82 83 . . .','89 . 84 81 . 84 89 .','88 . 83 80 . 83 86 .','84 . 81 76 . 81 84 .','80 . 77 80 . 84 89 .','88 84 . 79 88 84 . 79','85 81 . 79 85 81 . 79','84 81 78 . 83 79 77 .','84 . 79 76 72 . . .']
for c, (h, mel) in enumerate([*zip(A,mA), *zip(Bs,mB)]):
    t0 = c*comp; cs = h.split()
    for b in range(4):
        q = ac[cs[min(b//2, len(cs)-1)] if len(cs) > 1 else cs[0]]; t = t0+b*2*cor
        if b % 2 == 0: nota(t, q[0] if b == 0 else q[1], cor*1.5, .34, -.25); nota(t, (q[0] if b == 0 else q[1])-12, cor*1.4, .2, -.25)
        else:
            for m_ in q[2]: nota(t, m_, cor*.8, .13, -.15)
    for i, s in enumerate(mel.split()):
        if s != '.': sw = .10*cor if i % 2 else 0; m_ = int(s); nota(t0+i*cor+sw, m_, cor*1.3, .30, .2); (i in (0,4)) and nota(t0+i*cor+sw, m_-12, cor*1.2, .12, .2)
fin = int(sr*comp*32); pista[:len(pista)-fin] += pista[fin:]; pista = pista[:fin]   # la cola se pliega para un bucle perfecto
pista = np.tanh(pista/np.abs(pista).max()*1.5)*.8
w = wave.open(B+'/m.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr); w.writeframes((pista*32767).astype('<i2').tobytes()); w.close()
subprocess.run(['ffmpeg','-y','-loglevel','error','-i',B+'/m.wav','-b:a','80k',R+'/assets/audio/ragtime.mp3'], check=True); print('musica', fin/sr, 's')
