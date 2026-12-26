"""Modelos del juego en Blender (bpy). Uso: python tools/blender_modelos.py [salida]
Recipientes torneados desde js/recipientes.js, aros, emblemas en relieve y estrella, con oclusión horneada por Cycles
en el color de vértice. Exporta un GLB y lo guarda en base64 en assets/modelos.json (algunos alojamientos no sirven .glb)"""
import bpy, json, math, re, sys, os, subprocess
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REC = json.loads(subprocess.check_output(['node', '--input-type=module', '-e',
    f"import {{RECIPIENTES as r}} from '{RAIZ}/js/recipientes.js';console.log(JSON.stringify(r))"]))
bpy.ops.wm.read_factory_settings(use_empty=True)
C = bpy.context; S = C.scene; S.render.engine = 'CYCLES'; S.cycles.samples = 48; S.cycles.device = 'CPU'
W = bpy.data.worlds.new('w'); S.world = W; W.light_settings.distance = 2.2
mats = {n: bpy.data.materials.new(n) for n in ('cuerpo', 'borde', 'dentro')}

def contorno(p, t, sub=7):
    """Perfil cerrado (exterior, labio redondo, interior) alrededor de la línea central, suavizado."""
    q = [p[0]]
    for a, b in zip(p, p[1:]):
        n = max(2, int(math.dist(a, b) / .07)); q += [(a[0] + (b[0]-a[0])*k/n, a[1] + (b[1]-a[1])*k/n) for k in range(1, n+1)]
    for _ in range(sub):
        q = [q[0]] + [((a[0]+2*b[0]+c[0])/4, (a[1]+2*b[1]+c[1])/4) for a, b, c in zip(q, q[1:], q[2:])] + [q[-1]]
    ext, inn = [], []
    for i, (x, y) in enumerate(q):
        a, b = q[max(i-1, 0)], q[min(i+1, len(q)-1)]; d = math.dist(a, b) or 1
        nx, ny = (b[1]-a[1])/d, -(b[0]-a[0])/d
        ext.append((x+nx*t/2, y+ny*t/2)); inn.append((x-nx*t/2, y-ny*t/2))
    ex, ey = q[-1]; a = q[-2]; ang = math.atan2(ey-a[1], ex-a[0])
    labio = [(ex+math.cos(ang-math.pi/2+k*math.pi/8)*t/2, ey+math.sin(ang-math.pi/2+k*math.pi/8)*t/2) for k in range(1, 8)]
    base = [(.0, .02), (p[0][0]-.12, .02), (p[0][0]-.02, .035), (p[0][0]+t*.36, .075)]
    fondo = [(p[0][0]-t/2-.03, p[0][1]+t/2+.03), (p[0][0]-t/2-.12, p[0][1]+t/2), (0, p[0][1]+t/2)]
    ext = [e for e in ext if e[1] > .1]; inn = [e for e in inn if e[1] > p[0][1]+t/2+.06]
    return base, ext, labio, inn[::-1], fondo

def torno(nombre, tramos, yborde, seg=56):
    V, F, M, UV = [], [], [], []; prof, zona = [], []
    for z, tr in zip((0, 0, 1, 2, 2), tramos):
        for p in tr: prof.append(p); zona.append(z)
    L = [0]
    for a, b in zip(prof, prof[1:]): L.append(L[-1] + math.dist(a, b))
    ymax = max(y for _, y in prof); n = len(prof)
    for (r, y) in prof:
        for s in range(seg+1):
            a = 2*math.pi*s/seg; r2 = max(r, 1e-4); V.append((math.sin(a)*r2, math.cos(a)*r2, y))
    # u=0.5 mira a la cámara (−Y en Blender = +Z en el juego)
    for i in range(n-1):
        for s in range(seg):
            a = i*(seg+1)+s; F.append((a+1, a, a+seg+1, a+seg+2)); ym = (prof[i][1]+prof[i+1][1])/2
            z = max(zona[i], zona[i+1]) if zona[i] else zona[i+1] if zona[i+1] == 1 else 0
            M.append(2 if zona[i] == 2 or (zona[i] == 1 and zona[i+1] == 2) else 1 if ym > yborde else 0)
            for (ii, ss) in ((i, s+1), (i, s), (i+1, s), (i+1, s+1)): UV.append((ss/seg, prof[ii][1]/ymax))
    me = bpy.data.meshes.new(nombre); me.from_pydata(V, [], F)
    for m in ('cuerpo', 'borde', 'dentro'): me.materials.append(mats[m])
    uv = me.uv_layers.new(name='UVMap')
    for k, l in enumerate(me.loops): uv.data[k].uv = UV[k]
    for k, p in enumerate(me.polygons): p.material_index = M[k]; p.use_smooth = True
    o = bpy.data.objects.new(nombre, me); C.collection.objects.link(o); return o

def hornear_ao(o, suelo):
    o.data.color_attributes.new('Col', 'BYTE_COLOR', 'POINT') if 'Col' not in o.data.color_attributes else None
    pl = None
    if suelo: bpy.ops.mesh.primitive_plane_add(size=14, location=(0, 0, 0)); pl = C.object
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); C.view_layer.objects.active = o
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    if pl: bpy.data.objects.remove(pl)
objs = []
def fuera(o): o.location = (0, 0, 0); o.hide_render = True; objs.append(o)

for n, j in REC.items():
    o = torno('j_'+n, contorno(j['p'], j['t']), j['borde']); hornear_ao(o, True); fuera(o)

# Aro unidad para cada ancho usado se escala en X/Z: radio 1, alto .72
o = torno('aro', ([], [(1.0-.02, -.30), (1.0, -.2), (1.02, 0), (1.0, .2), (1.0-.02, .30)],
    [(.96, .345), (.9, .36), (.84, .345)], [(.82, .28), (.8, 0), (.82, -.28)], [(.84, -.345), (.9, -.36), (.96, -.345), (.98, -.30)]), 9)
hornear_ao(o, False); fuera(o)

# Emblemas en relieve para las cajas
def curva(nombre, splines, bev=.05, ext=.03, relleno=False):
    cu = bpy.data.curves.new(nombre, 'CURVE'); cu.dimensions = '2D' if relleno else '3D'
    if relleno: cu.fill_mode = 'BOTH'; cu.extrude = ext; cu.bevel_depth = .035; cu.bevel_resolution = 3
    else: cu.bevel_depth = bev; cu.bevel_resolution = 3; cu.use_fill_caps = True
    for pts, cerrado in splines:
        s = cu.splines.new('NURBS' if not relleno and len(pts) > 3 else 'POLY'); s.points.add(len(pts)-1)
        for q, (x, y) in zip(s.points, pts): q.co = (x, y, 0, 1)
        s.use_cyclic_u = cerrado
        if s.type == 'NURBS': s.use_endpoint_u = True; s.order_u = 3; s.resolution_u = 4
    o = bpy.data.objects.new(nombre, cu); C.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); C.view_layer.objects.active = o
    bpy.ops.object.convert(target='MESH'); o = C.object
    for p in o.data.polygons: p.use_smooth = relleno is False
    o.rotation_euler = (math.pi/2, 0, 0); bpy.ops.object.transform_apply(rotation=True); fuera(o); return o
circ = lambda cx, cy, rx, ry=None, rot=0, n=22: ([(cx+math.cos(a)*rx*math.cos(rot)-math.sin(a)*(ry or rx)*math.sin(rot), cy+math.cos(a)*rx*math.sin(rot)+math.sin(a)*(ry or rx)*math.cos(rot)) for a in [2*math.pi*k/n for k in range(n)]], True)
esp = [(math.cos(a)*r, math.sin(a)*r) for a, r in ((k*.42, .02+k*.0125) for k in range(26))]
rayos = [([(math.cos(a)*.47, math.sin(a)*.47), (math.cos(a+.06)*.58, math.sin(a+.06)*.58), (math.cos(a)*.7, math.sin(a)*.7)], False) for a in [2*math.pi*k/8 for k in range(8)]]
curva('e_sol', [(esp, False)]+rayos)
curva('e_huella', [([(-.36,-.42),(-.42,-.2),(-.26,.02),(-.1,.12),(.1,.12),(.26,.02),(.42,-.2),(.36,-.42),(.18,-.46),(0,-.38),(-.18,-.46)], True),
    circ(-.46,.2,.12,.18,.35), circ(-.17,.45,.12,.19,.1), circ(.17,.45,.12,.19,-.1), circ(.46,.2,.12,.18,-.35)], relleno=True)
est = lambda R, r: ([(math.sin(k*math.pi/5)*(R if k % 2 == 0 else r), math.cos(k*math.pi/5)*(R if k % 2 == 0 else r)) for k in range(10)], True)
curva('e_estrella', [est(.6, .29)], relleno=True)
curva('e_rayo', [([(.1,.62),(-.34,-.06),(-.04,-.06),(-.14,-.62),(.34,.12),(.04,.12),(.3,.62)], True)], relleno=True)
curva('e_onda', [([(-.6+k*.1, .22*math.sin(k*1.05)+d) for k in range(13)], False) for d in (-.3, 0, .3)])
curva('e_rombo', [([(0,.6),(.6,0),(0,-.6),(-.6,0)], True), circ(0,0,.18)], relleno=True)
# Estrella moneda, hinchada
curva('estrella', [est(.5, .26)], ext=.05, relleno=True)

for o in objs: o.hide_render = False
bpy.ops.object.select_all(action='DESELECT')
for o in objs: o.select_set(True)
sal = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.environ.get('TMPDIR', '/tmp'), 'modelos.glb')
bpy.ops.export_scene.gltf(filepath=sal, use_selection=True, export_format='GLB', export_vertex_color='ACTIVE', export_yup=True, export_animations=False)
import base64
json.dump({'glb': base64.b64encode(open(sal, 'rb').read()).decode()}, open(RAIZ+'/assets/modelos.json', 'w'))
print('ok', sal, os.path.getsize(sal), [(o.name, len(o.data.vertices)) for o in objs])
