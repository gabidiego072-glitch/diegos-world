"""Escenarios de fondo en Blender/Cycles. Uso: python tools/blender_escenarios.py <selva|dulces|hielo|espacio|volcan> <dia|noche> [escala]
Render de 1536x1152 (30x22,5 unidades de juego) con niebla por distancia y desenfoque de cámara, y HDR de 256x128 de la misma escena para los reflejos."""
import bpy, math, random, sys, os
from mathutils import noise, Vector
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); TMP = os.environ.get('TMPDIR', '/tmp')
bio, hora = sys.argv[1], sys.argv[2]; esc = float(sys.argv[3]) if len(sys.argv) > 3 else 1; noche = hora == 'noche'
bpy.ops.wm.read_factory_settings(use_empty=True); C = bpy.context; S = C.scene; S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; random.seed(11); R = random.uniform
hexa = lambda h: tuple((int(h[i:i+2], 16)/255)**2.2 for i in (0, 2, 4))
def cam_dist(nt):
    c = nt.nodes.new('ShaderNodeCameraData'); return c.outputs['View Distance']
NIEBLA = {'selva': ('ffe2a8','35589a'), 'dulces': ('ffd3e6','7a5fc4'), 'hielo': ('d4ecff','3a62b0'), 'espacio': ('6a4fc0','c2577e'), 'volcan': ('c2502a','5a3a8c')}[bio][noche]
D0, D1 = {'selva': (34, 190), 'dulces': (36, 230), 'hielo': (36, 210), 'espacio': (45, 330), 'volcan': (36, 200)}[bio]
MATS = {}
def mat(nom, col, col2=None, esc_=2., rug=.6, coat=0., emis=None, fz=1., metal=0., bump=0., onda=None, sss=0., nieve=None, coord='Object'):
    if nom in MATS: return MATS[nom]
    m = bpy.data.materials.new(nom); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links; b = N['Principled BSDF']; out = N['Material Output']
    b.inputs['Roughness'].default_value = rug; b.inputs['Coat Weight'].default_value = coat; b.inputs['Metallic'].default_value = metal
    tc = N.new('ShaderNodeTexCoord'); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = esc_; n.inputs['Detail'].default_value = 6; L.new(tc.outputs[coord], n.inputs['Vector'])
    fac = n.outputs[0]
    if onda: w = N.new('ShaderNodeTexWave'); w.wave_type = onda[0]; w.inputs['Scale'].default_value = onda[1]; w.inputs['Distortion'].default_value = onda[2]; L.new(tc.outputs['Object'], w.inputs['Vector']); fac = w.outputs['Fac']
    r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position, e[1].position = (.49, .51) if onda else (.36, .64); e[0].color = (*hexa(col), 1); e[1].color = (*hexa(col2 or col), 1); L.new(fac, r.inputs[0]); color = r.outputs[0]
    if nieve: # cubre las caras que miran arriba
        g = N.new('ShaderNodeNewGeometry'); s = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Normal'], s.inputs[0]); q = N.new('ShaderNodeMapRange'); q.inputs[1].default_value, q.inputs[2].default_value = nieve[1], nieve[1]+.22; L.new(s.outputs[2], q.inputs[0])
        x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; L.new(q.outputs[0], x.inputs[0]); I = [k for k in x.inputs if k.type == 'RGBA']; L.new(color, I[0]); I[1].default_value = (*hexa(nieve[0]), 1); color = [k for k in x.outputs if k.type == 'RGBA'][0]
    L.new(color, b.inputs['Base Color'])
    if emis: b.inputs['Emission Color'].default_value = (*hexa(emis), 1); b.inputs['Emission Strength'].default_value = fz
    if bump: bu = N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = bump; bu.inputs['Distance'].default_value = .3; L.new(n.outputs[0], bu.inputs['Height']); L.new(bu.outputs[0], b.inputs['Normal'])
    mr = N.new('ShaderNodeMapRange'); mr.inputs[1].default_value, mr.inputs[2].default_value, mr.inputs[4].default_value = D0, D1, .8; L.new(cam_dist(nt), mr.inputs[0])
    em = N.new('ShaderNodeEmission'); em.inputs[0].default_value = (*hexa(NIEBLA), 1); em.inputs[1].default_value = .9; mx = N.new('ShaderNodeMixShader'); L.new(mr.outputs[0], mx.inputs[0]); L.new(b.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs[0]); MATS[nom] = m; return m
def obj(me, m, loc=(0,0,0), rot=(0,0,0), sc=1, suave=True):
    if m and not me.materials: me.materials.append(m)
    if suave: me.polygons.foreach_set('use_smooth', [True]*len(me.polygons))
    o = bpy.data.objects.new(me.name, me); o.location = loc; o.rotation_euler = rot; o.scale = (sc,)*3 if isinstance(sc, (int, float)) else sc; C.collection.objects.link(o); return o
def prim(f, **k): getattr(bpy.ops.mesh, 'primitive_'+f)(**k); o = C.object; me = o.data; bpy.data.objects.remove(o); return me
def terreno(m, y0, y1, x0, x1, f, n=220):
    V, F = [], []; ny = max(20, int(n*.7))
    for j in range(ny+1):
        y = y0+(y1-y0)*(j/ny)**1.5
        for i in range(n+1): x = x0+(x1-x0)*i/n; V.append((x, y, f(x, y)))
    for j in range(ny):
        for i in range(n): a = j*(n+1)+i; F.append((a, a+1, a+n+2, a+n+1))
    me = bpy.data.meshes.new('ter'); me.from_pydata(V, [], F); return obj(me, m)
fb = lambda x, y, o=5: noise.fractal((x, y, 3.7), 1, 2, o)
cresta = lambda x, y: noise.ridged_multi_fractal((x, y, 1.3), 1, 2.1, 6, 1, 2)
def curva(pts, r, m, res=5):
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = res; cu.use_fill_caps = True; s = cu.splines.new('NURBS'); s.points.add(len(pts)-1); s.use_endpoint_u = True; s.order_u = 3
    for q, p, rr in zip(s.points, pts, r if isinstance(r, list) else [r]*len(pts)): q.co = (*p, 1); q.radius = rr
    cu.materials.append(m); o = bpy.data.objects.new('c', cu); C.collection.objects.link(o); return o
def deforma(me, amp, f):
    for v in me.vertices: v.co += v.co.normalized()*noise.fractal(v.co*f+Vector((9, 2, 4)), 1, 2, 4)*amp
    return me
def cielo(cols, nubes=None, estrellas=0, neb=None, fz=1.):
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; N, L = w.node_tree.nodes, w.node_tree.links; bg = next(n for n in N if n.type == 'BACKGROUND'); tc = N.new('ShaderNodeTexCoord'); s = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Generated'], s.inputs[0])
    r = N.new('ShaderNodeValToRGB'); E = r.color_ramp.elements
    while len(E) < len(cols): E.new(.5)
    for e, (p, c) in zip(E, cols): e.position = p; e.color = (*hexa(c), 1)
    L.new(s.outputs[2], r.inputs[0]); col = r.outputs[0]
    def mezcla(f, a, c, modo='MIX'):
        x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = modo; L.new(f, x.inputs[0]); I = [k for k in x.inputs if k.type == 'RGBA']; L.new(a, I[0]); I[1].default_value = c; return [k for k in x.outputs if k.type == 'RGBA'][0]
    def ruido(e, a, b, est=(1,1,1), det=8):
        mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = est; L.new(tc.outputs['Generated'], mp.inputs[0]); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = e; n.inputs['Detail'].default_value = det; n.inputs['Distortion'].default_value = .6; L.new(mp.outputs[0], n.inputs['Vector']); q = N.new('ShaderNodeMapRange'); q.inputs[1].default_value, q.inputs[2].default_value = a, b; L.new(n.outputs[0], q.inputs[0]); return q.outputs[0]
    for c, e, a, b in neb or []: col = mezcla(ruido(e, a, b), col, (*hexa(c), 1), 'ADD')
    if nubes: col = mezcla(ruido(3.2, .5, .72, (1, 1, 3.2)), col, (*hexa(nubes), 1))
    if estrellas:
        v = N.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 95; L.new(tc.outputs['Generated'], v.inputs['Vector']); q = N.new('ShaderNodeMapRange'); q.inputs[1].default_value, q.inputs[2].default_value, q.inputs[3].default_value, q.inputs[4].default_value = .03, .12, 1, 0; L.new(v.outputs['Distance'], q.inputs[0]); col = mezcla(q.outputs[0], col, (estrellas,)*3+(1,), 'ADD')
    L.new(col, bg.inputs[0]); bg.inputs[1].default_value = fz
def sol(rot, f, c, ang=3):
    l = bpy.data.lights.new('s', 'SUN'); l.energy = f; l.color = hexa(c); l.angle = math.radians(ang); o = bpy.data.objects.new('s', l); o.rotation_euler = [math.radians(a) for a in rot]; C.collection.objects.link(o)
def punto(p, e, c, r=.5):
    l = bpy.data.lights.new('p', 'POINT'); l.energy = e; l.color = hexa(c); l.shadow_soft_size = r; o = bpy.data.objects.new('p', l); o.location = p; C.collection.objects.link(o)

if bio == 'selva':
    cielo([(.0,'ffd9a0'),(.08,'ffe9bf'),(.28,'8fd6ee'),(.7,'3a97d8')], 'fffaf0', fz=.9) if not noche else cielo([(0,'4a7cc0'),(.12,'2b4f9c'),(.6,'101c4c')], '3f5fa5', 1.6, fz=.8)
    sol((52,0,-128), 5.5, 'ffe0a0') if not noche else sol((50,0,-130), 2.6, 'a8c8ff'); sol((55,0,30), 1.5 if not noche else .7, 'dff0ff' if not noche else '7fa0ff')
    H = lambda x, y: -4.5+fb(x*.05, y*.05)*2.4+max(0, (y-30)*.05)+max(0, abs(x)-9)*.16
    terreno(mat('pasto','3f8f2c','7cc03c', .35, .9, bump=.6), -14, 150, -95, 95, H, 260)
    terreno(mat('monte','2f7f4a','5aa85a', .1, .95), 110, 200, -160, 160, lambda x, y: -4+cresta(x*.018, y*.018)*17, 160)
    # Matas de hojas de verdad: miles de hojitas sobre una forma ondulada
    def follaje(sem, n=1500, a=.3):
        random.seed(sem); base = deforma(prim('ico_sphere_add', subdivisions=4, radius=1), .35, 1.5); V, F = [], []; ps = base.vertices
        for _ in range(n):
            v = ps[random.randrange(len(ps))]; p = v.co*R(.8, 1.06); nr = (v.normal+Vector((R(-.6,.6), R(-.6,.6), R(-.2,.9)))).normalized(); t = nr.cross(Vector((R(-1,1), R(-1,1), R(-1,1)))).normalized(); u = nr.cross(t); L = a*R(.6, 1.2); i = len(V)
            V += [p-t*L*.5, p+u*L*.3+nr*.03, p+t*L*.6, p-u*L*.3+nr*.03]; F.append((i, i+1, i+2, i+3))
        me = bpy.data.meshes.new('fol'); me.from_pydata(V, [], F); return me
    hojas = [mat('h%d' % i, a, b, 1.6, .55) for i, (a, b) in enumerate((('2f8a24','8fd13c'), ('1f7a3a','5fbf4a'), ('6fae1e','d2e04a'), ('217a4c','3fae6a')))]
    fol = [follaje(i) for i in range(4)]; nuc = deforma(prim('ico_sphere_add', subdivisions=3, radius=.86), .3, 1.5); osc = mat('osc','174d1c','1f5f22'); tro = mat('tronco','6a4526','8f6338', 3, .9, bump=1)
    def arbol(x, y, h, s, k):
        z = H(x, y)-.5; dx = R(-1, 1); curva([(x, y, z), (x+dx*.3, y, z+h*.5), (x+dx, y, z+h)], [s*.24, s*.15, s*.09], tro)
        for _ in range(6): p = (x+dx+R(-1,1)*s*.95, y+R(-.6,.6)*s, z+h+R(-.35,.7)*s); q = s*R(.55, .9); r = (R(0,6), R(0,6), R(0,6)); me = fol[(k+_) % 4].copy(); me.materials.clear(); obj(me, hojas[(k+(_ == 3)) % 4], p, r, q, False); obj(nuc, osc, p, r, q*.93)
    for i, (x, y, h, s) in enumerate(((-15,9,9,3.2),(14.5,8,8,3),(-20,18,9,3.4),(20,17,10,3.6),(-11.5,24,6,2.6),(11,27,6,2.8),(-26,32,9,4),(27,34,9,4),(-15,42,6,3),(17,46,6,3.2),(-34,55,9,5),(36,58,9,5),(-8,60,5,3),(24,70,6,4),(-24,75,7,4.5))): arbol(x, y, h, s, i)
    for i in range(38): x = R(-24, 24); y = R(6, 40); s = R(.5, 1.4); me = fol[i % 4].copy(); me.materials.clear(); obj(me, hojas[i % 4], (x, y, H(x, y)+s*.1), (R(0,6), 0, R(0,6)), (s*1.3, s*1.3, s), False)
    pie = mat('templo','a8a08a','d8cba6', 1.2, .85, bump=.9, nieve=('6f9a3c', .75)); z = H(2, 52)-1
    for i in range(7): w = 17-i*2.1; obj(prim('cube_add', size=1), pie, (3, 52, z+i*1.7+.8), sc=(w, w, 1.7), suave=False); 
    for i in range(16): obj(prim('cube_add', size=1), pie, (3, 52-9.4+i*.46, z+i*.74+.2), sc=(3, .9, .75), suave=False)
    obj(prim('cube_add', size=1), pie, (3, 52, z+13.2), sc=(4.4, 4.4, 2.6), suave=False); obj(prim('cube_add', size=1), mat('hueco','1a120c'), (3, 49.7, z+12.9), sc=(1.3, .4, 1.9), suave=False); obj(prim('cube_add', size=1), pie, (3, 52, z+14.8), sc=(5.4, 5.4, .6), suave=False)
    roca = mat('roca','6f6a5c','a59a80', .5, .9, bump=1, nieve=('5f9a34', .6))
    for x, y, s in ((-17, 40, 7), (-22, 44, 9), (-13, 45, 6)): obj(deforma(prim('ico_sphere_add', subdivisions=5, radius=1), .45, 1.3), roca, (x, y, H(x, y)+s*.4), (0, 0, x), (s*.8, s*.6, s*1.1))
    agua = mat('cascada','eafcff','8fdcf0', 2, .25, emis='bfeaff', fz=.5); obj(prim('cube_add', size=1), agua, (-16.4, 35.4, 1.2), (.05, 0, 0), (1.7, .3, 11), False); lago = prim('circle_add', radius=1, fill_type='NGON', vertices=64); obj(lago, mat('lago','2fa8c0','4cc8d0', .4, .06, coat=1), (-12, 27, -4.1), sc=(12, 8, 1))
    if noche:
        for i in range(46): p = (R(-20, 20), R(6, 40), R(-2.5, 6)); obj(prim('uv_sphere_add', radius=.07, segments=8, ring_count=6), mat('luc','fff7a0', emis='e8ff6a', fz=30), p)
        obj(prim('uv_sphere_add', radius=9, segments=48, ring_count=24), mat('luna','fffbe6', emis='fff3cc', fz=3), (-42, 230, 72)); punto((3, 48, z+13), 1500, 'ffb050')
elif bio == 'dulces':
    cielo([(0,'ffe3ef'),(.12,'ffc6e2'),(.4,'b6d7ff'),(.9,'7fb6ff')], 'ffffff', fz=.95) if not noche else cielo([(0,'d58ad8'),(.15,'8a68cf'),(.6,'2b2a78')], 'b588dd', 1.4, fz=.75)
    sol((48,0,-35), 4 if not noche else 2, 'fff0d8' if not noche else 'd0b8ff'); sol((60,0,140), 2.2, 'ffb0d8' if not noche else '7f8cff')
    H = lambda x, y: -4.2+fb(x*.035, y*.035, 2)*2.6+max(0, abs(x)-10)*.12+max(0, y-30)*.03
    glas = [mat('gl%d' % i, a, b, .15, .28, .7) for i, (a, b) in enumerate((('ff8fc0','ffb8d8'), ('8fe0c8','baf2df'), ('ffd98a','ffecb8'), ('b79aff','d6c4ff')))]
    terreno(glas[0], -14, 160, -110, 110, H, 200)
    for i, (x, y, s) in enumerate(((-32,60,16),(30,66,18),(-4,95,20),(-60,95,26),(58,100,28),(16,120,22))): obj(prim('uv_sphere_add', segments=64, ring_count=32), glas[(i+1) % 4], (x, y, -6), sc=(s, s*.8, s*.72))
    crema = mat('crema','fffdf6','fff0e0', .5, .35, .4)
    for i, (x, y, s) in enumerate(((-32,60,16),(30,66,18),(-60,95,26),(58,100,28))): obj(deforma(prim('uv_sphere_add', segments=64, ring_count=32), .14, 2.2), crema, (x, y, -6+s*.36), sc=(s*.72, s*.6, s*.42))
    def piruleta(x, y, h, r, c1, c2, k):
        z = H(x, y)-.4; curva([(x, y, z), (x, y, z+h)], r*.075, crema); m = mat('pir%d' % k, c1, c2, rug=.12, coat=1, onda=('RINGS', .55, 5)); me = prim('uv_sphere_add', segments=64, ring_count=32); o = obj(me, m, (x, y, z+h+r*.8), (math.pi/2, 0, R(-.4, .4)), (r, r, r*.24)); n = m.node_tree.nodes
        w = next(q for q in n if q.type == 'TEX_WAVE'); w.rings_direction = 'Z'
    for k, a in enumerate(((-14.5,10,6.4,2.5,'ff3d6e','fff6f0'),(14,11,5.4,2.2,'22b8d6','fdfdf0'),(-10.5,24,4.6,2.1,'ff9a1f','fff3c0'),(18.5,24,8,2.9,'8b4bea','ffd0f0'),(-22,28,8,3,'30c56a','f4ffe0'),(8,38,5,2.2,'ff4fa0','fff'+'0f8'),(-3.5,44,4.4,1.9,'ffcf20','ff6a3a'))): piruleta(*a, k)
    bas = mat('baston','f02848','fffaf4', rug=.15, coat=1, onda=('BANDS', .75, 0))
    w = next(q for q in bas.node_tree.nodes if q.type == 'TEX_WAVE'); w.bands_direction = 'DIAGONAL'
    for x, y, h, d in ((-19,14,8,1),(10.5,18,5.5,-1),(24,34,9,-1),(-15,38,7,1),(2,54,6,1)): z = H(x, y)-.4; r = h*.17; curva([(x, y, z), (x, y, z+h*.75), (x, y, z+h), (x+d*r*.7, y, z+h+r*1.1), (x+d*r*2, y, z+h+r*.6), (x+d*r*2.2, y, z+h-r*.6)], h*.062, bas, 8)
    gomas = [mat('go%d' % i, c, c2, 30, .5, .2, bump=.6) for i, (c, c2) in enumerate((('ff4060','ff8fa0'), ('ffb020','ffe08a'), ('38c860','a8f0a0'), ('8a50f0','c8a8ff'), ('20b0e8','a0e4ff')))]
    for i in range(44): x = R(-26, 26); y = R(6, 60); s = R(.45, 1.3); obj(prim('uv_sphere_add', segments=28, ring_count=16), gomas[i % 5], (x, y, H(x, y)+s*.2), sc=(s, s, s*1.15))
    masa = mat('masa','c98548','e8b070', 1, .7)
    for i, (x, y, s) in enumerate(((-6,17,1.5),(17,15,1.7),(-24,20,2.4),(12,48,3.4),(-14,52,3.6))):
        z = H(x, y); obj(prim('torus_add', major_radius=1, minor_radius=.45, major_segments=56, minor_segments=20), masa, (x, y, z+s*.8), (1.25, .15*i, .4*i), s); obj(deforma(prim('torus_add', major_radius=1, minor_radius=.47, major_segments=56, minor_segments=20), .02, 4), glas[(i*2+1) % 4] if i else mat('fresa','ff4f93','ff7fb0', 1, .15, 1), (x, y-s*.1, z+s*.86), (1.25, .15*i, .4*i), (s*.99, s*.99, s*.9))
    chis = prim('uv_sphere_add', segments=10, ring_count=8)
    for i in range(320): x = R(-24, 24); y = R(6, 45); me = chis.copy(); obj(me, gomas[i % 5], (x, y, H(x, y)+.05), (1.57, 0, R(0, 6)), (.075, .075, .26))
    nub = mat('algodon','fff4fa','ffd6ea', 1, .95, emis='ffd0e8', fz=.12)
    for x, y, z, s in ((-30,75,24,7),(22,85,27,8),(48,95,20,7),(-52,90,18,8),(2,110,36,8)):
        for _ in range(7): obj(deforma(prim('ico_sphere_add', subdivisions=4, radius=1), .25, 1.4), nub, (x+R(-1.2,1.2)*s, y, z+R(-.25,.35)*s), (R(0,6),)*3, s*R(.45, .8))
    if noche:
        for i in range(30): obj(prim('uv_sphere_add', radius=.1, segments=8, ring_count=6), mat('luc','ffffff', emis='ffd0ff', fz=22), (R(-20,20), R(6,40), R(-2,8)))
elif bio == 'hielo':
    cielo([(0,'e6f4ff'),(.12,'bfe0ff'),(.45,'6fb2f2'),(.9,'2f74cc')], 'ffffff', fz=.9) if not noche else cielo([(0,'4f86c8'),(.12,'2a4f9a'),(.5,'0c1a4a')], None, 1.8, fz=.8)
    sol((55,0,-120), 4.6 if not noche else 1.8, 'ffe6c8' if not noche else 'b0d0ff'); sol((50,0,35), 1.4 if not noche else .7, 'cfe6ff')
    H = lambda x, y: -4+fb(x*.04, y*.04, 3)*1.8*min(1, max(.05, (abs(x-2)-5)/10))+max(0, abs(x)-9)*.12
    niev = mat('nieve','eaf5ff','ffffff', .4, .6, bump=.35); terreno(niev, -14, 120, -90, 90, H, 200)
    pico = mat('pico','5b7fb0','8fb4dc', .12, .7, bump=.8, nieve=('f7fbff', .52))
    terreno(pico, 60, 190, -170, 170, lambda x, y: -7+cresta(x*.017+2, y*.017)*(9+max(0, abs(x+6)-10)*.18)*1.25, 300)
    lago = prim('circle_add', radius=1, fill_type='NGON', vertices=72); obj(lago, mat('lago','8fd4f0','5fb0e4', .5, .07, 1), (2, 26, -3.95), sc=(10, 17, 1))
    cri = [mat('cr%d' % i, a, b, .8, .08, 1, emis=e, fz=.35 if not noche else 1.3) for i, (a, b, e) in enumerate((('5fc8f4','c4f2ff','2a9ce8'), ('8fa8ff','dfe4ff','5a6af0'), ('7ff0e4','e0fffa','20c8c0')))]
    def cristal(x, y, s, k):
        for _ in range(7):
            h = s*R(.8, 2.6); r = s*R(.18, .36); V = []; F = []
            for q, zz in ((r, 0), (r*1.12, h*.75), (0, h)):
                if q: V += [(math.cos(a*math.pi/3)*q, math.sin(a*math.pi/3)*q, zz) for a in range(6)]
                else: V.append((r*.2, 0, zz))
            for a in range(6): F += [(a, (a+1) % 6, 6+(a+1) % 6, 6+a), (6+a, 6+(a+1) % 6, 12)]
            me = bpy.data.meshes.new('cr'); me.from_pydata(V, [], F); obj(me, cri[k], (x+R(-.7,.7)*s, y+R(-.5,.5)*s, H(x, y)-.3), (R(-.5,.5), R(-.55,.55), R(0,6)), suave=False)
    for i, (x, y, s) in enumerate(((-13.5,9,2.2),(13.5,10,1.9),(-18,20,3),(19,22,3.3),(-9,30,1.6),(12,34,2),(-27,38,4),(29,42,4),(-6,50,2),(17,56,3))): cristal(x, y, s, i % 3)
    verde = mat('pino','1f5f52','3a8a6c', 2, .8, bump=.6, nieve=('f4faff', .42)); tro = mat('tronco','5a4030')
    def pino(x, y, h):
        z = H(x, y)-.3; curva([(x, y, z), (x, y, z+h*.4)], h*.035, tro)
        for i in range(6): f = i/6; obj(deforma(prim('cone_add', radius1=h*.25*(1-f*.8), depth=h*.3, vertices=28), .1*h*.1, 5/h), verde, (x, y, z+h*(.24+f*.72)), (0, 0, R(0,6)), suave=False)
    for i in range(34): x = random.choice((-1, 1))*R(8.5, 34); y = R(11, 62); pino(x, y, R(4, 8.5))
    if noche:
        for k, (c, y, z) in enumerate((('3dffa0',170,58),('46c8ff',185,72),('b06aff',200,88))): # aurora
            V, F = [], []; n = 90
            for i in range(n+1): x = -130+260*i/n; yy = y+math.sin(i*.16+k)*16; b = z+math.sin(i*.11+k*2)*9; V += [(x, yy, b-12), (x, yy, b+20)]
            for i in range(n): F.append((i*2, i*2+2, i*2+3, i*2+1))
            me = bpy.data.meshes.new('au'); me.from_pydata(V, [], F); uv = me.uv_layers.new(); [setattr(uv.data[l], 'uv', (0, me.loops[l].vertex_index % 2)) for l in range(len(me.loops))]
            m = bpy.data.materials.new('au'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; t = N.new('ShaderNodeTexCoord'); s = N.new('ShaderNodeSeparateXYZ'); L.new(t.outputs['UV'], s.inputs[0]); r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].color = (0,0,0,1); e.new(.18).color = (.75,)*3+(1,); e[-1].color = (0,0,0,1); L.new(s.outputs[1], r.inputs[0])
            em = N.new('ShaderNodeEmission'); em.inputs[0].default_value = (*hexa(c), 1); em.inputs[1].default_value = 1.5; tr = N.new('ShaderNodeBsdfTransparent'); mx = N.new('ShaderNodeMixShader'); L.new(r.outputs[0], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], next(q for q in N if q.type == 'OUTPUT_MATERIAL').inputs[0]); obj(me, m)
elif bio == 'espacio':
    cielo([(0,'5a3fb0'),(.2,'2c2a80'),(.7,'0b0d33')], None, 2.4, [('b0308a',1.6,.5,.85),('1f6fd0',2.1,.5,.85)], .8) if not noche else cielo([(0,'e8789a'),(.18,'8a3f9a'),(.7,'1a1040')], None, 1.8, [('ff7a40',1.7,.52,.9),('5a30c0',2.2,.5,.8)], .8)
    sol((58,0,-125), 4.5, 'cfd8ff' if not noche else 'ffc0a0'); sol((50,0,30), 1.6, 'c0a0ff' if not noche else 'ff9ad0')
    crat = [(R(-40,40), R(8,90), R(1.2,5)) for _ in range(46)]
    def H(x, y):
        z = -4.4+fb(x*.05, y*.05)*1.3+max(0, abs(x)-10)*.09
        for a, b, r in crat:
            d = math.hypot(x-a, y-b)/r
            if d < 1.5: z += (-.5*(1-d*d) if d < .85 else .22*math.exp(-((d-1)/.17)**2))*r*.32
        return z
    terreno(mat('luna','8a86b8' if not noche else 'b0788a','c4c0e4' if not noche else 'e0a8a0', .3, .9, bump=.6), -14, 170, -100, 100, H, 420)
    met = mat('metal','c8d0e4','eef2fa', 3, .25, .4, metal=.7); osc = mat('oscuro','2c3050','3c4068', 3, .4, metal=.5); neon = [mat('neo%d' % i, c, emis=c, fz=9) for i, c in enumerate(('30e8ff','ff4fc0','ffd23c'))]; vent = mat('vent','ffe6a0', emis='ffd890', fz=5)
    vid = mat('domo','6fd8ff','a8ecff', .5, .06, 1, emis='2890d0', fz=.55)
    for i, (x, y, s) in enumerate(((-16,24,4.4),(19,28,5),(-4,48,4),(33,60,8),(-34,56,8))):
        z = H(x, y); obj(prim('uv_sphere_add', segments=64, ring_count=32), vid, (x, y, z+.4), sc=(s, s, s*.86)); obj(prim('cylinder_add', radius=1.09, depth=1, vertices=64), met, (x, y, z+.4), sc=(s, s, s*.3)); obj(prim('torus_add', major_radius=1.1, minor_radius=.025, major_segments=80), neon[i % 3], (x, y, z+.7+s*.12), sc=s)
        for a in range(8): curva([(x+math.cos(a*.785)*s*math.cos(q)*1.005, y+math.sin(a*.785)*s*math.cos(q)*1.005, z+.4+s*.865*math.sin(q)) for q in [k*math.pi/16 for k in range(9)]], s*.018, met, 2)
    for i in range(30):
        x = random.choice((-1,1))*R(9, 46); y = R(34, 100); h = R(7, 26); w = R(1.4, 3); z = H(x, y); obj(prim('cylinder_add', radius=1, depth=1, vertices=8 if i % 2 else 32), osc if i % 3 else met, (x, y, z+h/2), sc=(w, w, h), suave=False)
        for k in range(int(h/1.5)): a = -1.57+R(-.9, .9); obj(prim('cube_add', size=1), vent if k % 4 else neon[i % 3], (x+math.cos(a)*w, y+math.sin(a)*w, z+1+k*1.4), (0, 0, a), (.1, w*R(.25,.6), .34), False)
        obj(prim('torus_add', major_radius=1.05, minor_radius=.05), neon[i % 3], (x, y, z+h*.94), sc=(w, w, w)); curva([(x, y, z+h), (x, y, z+h+R(1.5, 4))], .06, met, 2); obj(prim('uv_sphere_add', radius=.17, segments=10, ring_count=8), neon[1], (x, y, z+h+2))
    pl = mat('gigante','e88a5a' if not noche else '58b8d8','ffd8a0' if not noche else 'c8f0ff', rug=.8, onda=('BANDS', .012, 3)); r = pl.node_tree.nodes; rr = next(q for q in r if q.type == 'VALTORGB').color_ramp.elements; rr[0].position, rr[1].position = .2, .85; next(q for q in r if q.type == 'TEX_WAVE').bands_direction = 'Z'
    for q in list(pl.node_tree.links):
        if q.to_node.type == 'OUTPUT_MATERIAL': pl.node_tree.links.remove(q)
    pl.node_tree.links.new(r['Principled BSDF'].outputs[0], r['Material Output'].inputs[0])
    obj(prim('uv_sphere_add', radius=42, segments=128, ring_count=64), pl, (-62, 300, 112), (.35, .4, 0))
    V = []; F = []; n = 160
    for i in range(n): a = 2*math.pi*i/n; V += [(math.cos(a)*q, math.sin(a)*q, 0) for q in (56, 66, 68, 86)]
    for i in range(n): j = (i+1) % n; F += [(i*4, j*4, j*4+1, i*4+1), (i*4+2, j*4+2, j*4+3, i*4+3)]
    me = bpy.data.meshes.new('an'); me.from_pydata(V, [], F); an = bpy.data.materials.new('an'); an.use_nodes = True; an.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.9,.75,.6,1); an.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .75; obj(me, an, (-62, 300, 112), (.5, .42, 0)); obj(deforma(prim('uv_sphere_add', radius=1, segments=64, ring_count=32), .03, 3), mat('l2','c8c4e8','f0ecff', 1.5, .9, emis='a090d0', fz=.25), (75, 280, 120), sc=11)
elif bio == 'volcan':
    cielo([(0,'ffb060'),(.07,'e0603a'),(.24,'7a2c48'),(.6,'2a1838')], '7a3230', fz=.8) if not noche else cielo([(0,'b07ae0'),(.12,'5c3a9c'),(.5,'1c1440')], '4a3080', 1., fz=.8)
    lavc = ('ff5a10','ffd040') if not noche else ('ff3a5a','ffb060'); sol((52,0,-40), 2.6, 'ffc8a0' if not noche else 'b0a0ff'); sol((60,0,145), 3.2, 'ff7a3a' if not noche else 'ff6aa0')
    H = lambda x, y: -4.7+(cresta(x*.05, y*.05)-.75)*3.4+max(0, abs(x)-9)*.22
    bas = mat('basalto','241c22','4a3a40', .5, .75, bump=1.1); terreno(bas, -14, 170, -100, 100, H, 380)
    lava = mat('lava', *lavc, .35, .5, emis=lavc[0], fz=5)
    n = lava.node_tree.nodes; lk = lava.node_tree.links; r2 = n.new('ShaderNodeValToRGB'); e = r2.color_ramp.elements; e[0].position, e[1].position = .4, .7; e[0].color = (*hexa(lavc[0]), 1); e[1].color = (*hexa(lavc[1]), 1); lk.new(next(q for q in n if q.type == 'TEX_NOISE').outputs[0], r2.inputs[0]); lk.new(r2.outputs[0], n['Principled BSDF'].inputs['Emission Color'])
    obj(prim('plane_add', size=1), lava, (0, 80, -4.55), sc=(260, 200, 1), suave=False)
    def cono(x, y, r, h, m):
        def f(X, Y): d = math.hypot(X-x, Y-y)/r; return -6+h*max(0, 1-d)**1.35*(1+.0)+cresta(X*.06, Y*.06)*1.7*(d < 1.1) if d > .16 else -6+h*.79-3
        terreno(m, y-r*1.05, y+r*.3, x-r*1.1, x+r*1.1, f, 200)
    cono(6, 118, 58, 56, bas); cono(-66, 140, 46, 34, bas); cono(78, 150, 50, 38, bas)
    for a, k in ((-1.75, 0), (-1.45, 1), (-1.15, 2), (-2.1, 3)):
        pts = []
        for i in range(16): d = .16+i*.055; aa = a+math.sin(i*.9+k)*.06; pts.append((6+math.cos(aa)*58*d, 118+math.sin(aa)*58*d, -5.2+56*max(0, 1-d)**1.35+1.25))
        curva(pts, [.55+i*.05+math.sin(i*1.7+k)*.25 for i in range(16)], lava, 3)
    punto((6, 100, 48), 90000, lavc[0], 4)
    humo = mat('humo','3a2428' if not noche else '3a2c58','8a4438' if not noche else '7a5aa8', .8, 1, emis=lavc[0], fz=.03)
    for i in range(16): obj(deforma(prim('ico_sphere_add', subdivisions=4, radius=1), .4, 1.3), humo, (6+R(-3,3)+i*1.9, 118, 42+i*3.2), (R(0,6),)*3, 4.5+i*.75)
    def columnas(x, y, s, n_):
        for _ in range(n_): h = s*R(1.2, 4.2); px, py = x+R(-1,1)*s*1.3, y+R(-1,1)*s; obj(prim('cylinder_add', radius=s*.36, depth=h, vertices=6), bas, (px, py, -5+h/2), (R(-.05,.05), R(-.05,.05), R(0,1)), suave=False)
    for x, y, s, k in ((-14,9,2.1,12),(14.5,10,2.2,13),(-21,22,3.2,14),(20,24,3,14),(-9,34,1.9,10),(13,42,2.4,11),(-30,46,4.5,14),(33,50,4.5,14),(-4,58,2.2,9)): columnas(x, y, s, k)
    for i in range(11): punto((R(-22,22), R(8,55), -3.4), 700, lavc[0], 1)
    for i in range(70): obj(prim('uv_sphere_add', radius=R(.03,.1), segments=8, ring_count=6), lava, (R(-20,20), R(5,45), R(-3,15)))

# Cámara: encuadre de 30 unidades de ancho en el plano de juego, desenfoque suave con la distancia
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); C.collection.objects.link(co); S.camera = co; d = 26; co.location = (0, -d, 2.6); co.rotation_euler = (math.pi/2, 0, 0)
cam.angle = 2*math.atan(15/d); cam.shift_y = (6.75-2.6)/30; cam.clip_end = 900; cam.dof.use_dof = True; cam.dof.focus_distance = d+12; cam.dof.aperture_fstop = .24
W, HH = int(1536*esc), int(1152*esc); S.render.resolution_x, S.render.resolution_y = W, HH; S.cycles.samples = 30 if esc == 1 else 20; S.cycles.use_adaptive_sampling = True; S.cycles.adaptive_threshold = .03; S.cycles.max_bounces = 5; S.cycles.sample_clamp_indirect = 4; S.cycles.use_denoising = True
try: S.cycles.denoiser = 'OPENIMAGEDENOISE'
except Exception as e: print('sin OIDN', e); S.cycles.use_denoising = False
S.view_settings.view_transform = 'AgX'
try: S.view_settings.look = 'AgX - High Contrast'
except Exception: pass
S.render.image_settings.file_format = 'PNG'; S.render.filepath = f'{TMP}/f_{bio}_{hora}.png'; bpy.ops.render.render(write_still=True)
if esc == 1:
    # HDR para reflejos
    p = bpy.data.cameras.new('p'); p.type = 'PANO'
    try: p.panorama_type = 'EQUIRECTANGULAR'
    except Exception: p.cycles.panorama_type = 'EQUIRECTANGULAR'
    po = bpy.data.objects.new('p', p); po.location = (0, 0, 3); po.rotation_euler = (math.pi/2, 0, 0); C.collection.objects.link(po); S.camera = po; S.render.resolution_x, S.render.resolution_y = 256, 128; S.cycles.samples = 48; S.view_settings.view_transform = 'Raw'
    try: S.view_settings.look = 'None'
    except Exception: pass
    S.render.image_settings.file_format = 'OPEN_EXR'; S.render.filepath = f'{TMP}/e.{bio}.{hora}.exr'; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(S.render.filepath); px = list(im.pixels)
    out = bpy.data.images.new('e', 256, 128); out.colorspace_settings.name = 'Non-Color'; out.pixels = [1 if i % 4 == 3 else min(1, max(0, v)/16)**(1/3) for i, v in enumerate(px)]; out.filepath_raw = f'{RAIZ}/assets/tex/e_{bio}_{hora}.png'; out.file_format = 'PNG'; out.save()
print('LISTO', bio, hora)
