"""Horneados y renders en Blender (bpy). Uso: python tools/blender_texturas.py luz|bolas|iconos
luz: entorno HDR de estudio y mapas de luz de la sala · bolas: texturas de las bolas · iconos: HUD renderizado con Cycles"""
import bpy, math, sys, os, random
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); TMP = os.environ.get('TMPDIR', '/tmp'); que = sys.argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
C = bpy.context; S = C.scene; S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.view_settings.view_transform = 'Standard'
S.world = bpy.data.worlds.new('w'); S.world.use_nodes = True
fondo = next(n for n in S.world.node_tree.nodes if n.type == 'BACKGROUND')
def fnd(c, f): fondo.inputs[0].default_value = (*c, 1); fondo.inputs[1].default_value = f
def mat(n, color=(1,1,1), rug=.4, metal=0, coat=0, emis=None, fuerza=1):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF'].inputs
    b['Base Color'].default_value = (*color, 1); b['Roughness'].default_value = rug; b['Metallic'].default_value = metal; b['Coat Weight'].default_value = coat
    if emis: b['Emission Color'].default_value = (*emis, 1); b['Emission Strength'].default_value = fuerza
    return m
def panel(loc, sx, sy, mira, color, f):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc); o = C.object; o.scale = (sx, sy, 1)
    from mathutils import Vector
    o.rotation_euler = (Vector(mira)-Vector(loc)).to_track_quat('Z', 'Y').to_euler(); o.data.materials.append(mat('p', (0,0,0), emis=color, fuerza=f)); return o

if que == 'luz':
    # Entorno de estudio: tres softbox, ventana y suelo cálido
    fnd((.62,.74,.9), .55)
    panel((-3, -3, 5), 3.4, 2.2, (0,0,0), (1,.95,.86), 9); panel((4.5, -2, 3), 1.2, 3.4, (0,0,0), (.86,.93,1), 6)
    panel((0, 5, 4), 5, 1, (0,0,0), (1,.9,.8), 3); panel((-5, 1.5, 1.2), .7, 3, (0,0,0), (1,1,1), 5)
    panel((0,0,-2.4), 16, 16, (0,0,5), (.55,.4,.3), .55)
    cam = bpy.data.cameras.new('c'); cam.type = 'PANO'
    try: cam.panorama_type = 'EQUIRECTANGULAR'
    except Exception: cam.cycles.panorama_type = 'EQUIRECTANGULAR'
    co = bpy.data.objects.new('c', cam); co.rotation_euler = (math.pi/2, 0, 0); C.collection.objects.link(co); S.camera = co
    S.render.resolution_x, S.render.resolution_y = 512, 256; S.cycles.samples = 64
    S.view_settings.view_transform = 'Raw'; S.render.image_settings.file_format = 'OPEN_EXR'; S.render.image_settings.color_depth = '32'
    S.render.filepath = TMP+'/env.exr'; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(TMP+'/env.exr'); px = list(im.pixels)
    # Compresión de rango: guardado = (L/16)^(1/3); el juego lo deshace
    out = bpy.data.images.new('e', 512, 256); out.colorspace_settings.name = 'Non-Color'
    out.pixels = [1 if i % 4 == 3 else min(1, max(0, v)/16)**(1/3) for i, v in enumerate(px)]
    out.filepath_raw = RAIZ+'/assets/tex/entorno.png'; out.file_format = 'PNG'; out.save()
    # Sala: luz global horneada en pared y suelo
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    fnd((.8,.9,1), .55)
    def plano(n, v, uv=((0,0),(1,0),(1,1),(0,1))):
        me = bpy.data.meshes.new(n); me.from_pydata(v, [], [(0,1,2,3)]); u = me.uv_layers.new()
        for k in range(4): u.data[k].uv = uv[k]
        o = bpy.data.objects.new(n, me); C.collection.objects.link(o); m = mat(n, (.72,.72,.72), 1); me.materials.append(m)
        o['m'] = m.name; return o
    pared = plano('pared', [(-14,2.4,0),(14,2.4,0),(14,2.4,14),(-14,2.4,14)]); suelo = plano('suelo', [(-14,-2,0),(14,-2,0),(14,2.4,0),(-14,2.4,0)])
    for s in (-1, 1): # cristales: tapan un poco la luz de las esquinas
        bpy.ops.mesh.primitive_cube_add(size=1, location=(s*8.25, .3, 7)); o = C.object; o.scale = (.4, 4.2, 14)
        g = mat('v', (.85,1,.92), .05); g.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .5; o.data.materials.append(g)
    def area(loc, mira, e, t, c):
        from mathutils import Vector
        l = bpy.data.lights.new('a', 'AREA'); l.energy = e; l.size = t; l.color = c; o = bpy.data.objects.new('a', l); o.location = loc
        o.rotation_euler = (Vector(loc)-Vector(mira)).to_track_quat('Z', 'Y').to_euler(); C.collection.objects.link(o)
    area((-5,-9,12), (0,2,3), 2300, 5, (1,.95,.86)); area((9,-8,6), (2,2,2), 500, 6, (.8,.9,1))
    S.cycles.samples = 160; S.render.bake.use_pass_color = False
    for o, n, w, h in ((pared, 'luz_pared', 512, 256), (suelo, 'luz_suelo', 512, 128)):
        im = bpy.data.images.new(n, w, h, float_buffer=True); nt = bpy.data.materials[o['m']].node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; nt.nodes.active = t
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); C.view_layer.objects.active = o
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT','INDIRECT'}, margin=0)
        px = list(im.pixels); mx = sorted(px[0::4])[int(w*h*.995)]
        o2 = bpy.data.images.new(n+'o', w, h); o2.colorspace_settings.name = 'Non-Color'
        o2.pixels = [1 if i % 4 == 3 else min(1, v/mx) for i, v in enumerate(px)]
        o2.filepath_raw = f'{RAIZ}/assets/tex/{n}.png'; o2.file_format = 'PNG'; o2.save(); print(n, mx)

if que == 'bolas':
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48); esf = C.object
    m = bpy.data.materials.new('b'); m.use_nodes = True; esf.data.materials.append(m); nt = m.node_tree; N = nt.nodes; L = nt.links
    W, H = 1024, 512; S.cycles.samples = 4; S.render.bake.margin = 8
    rgb = lambda h: tuple(((int(h[i:i+2], 16)/255)**2.2) for i in (0, 2, 4))
    def rampa(ent, paradas, interp='LINEAR'):
        r = N.new('ShaderNodeValToRGB'); e = r.color_ramp; e.interpolation = interp
        while len(e.elements) < len(paradas): e.elements.new(.5)
        for q, (p, c) in zip(e.elements, paradas): q.position = p; q.color = (*rgb(c), 1)
        L.new(ent, r.inputs[0]); return r.outputs[0]
    def coord(sc=1, rot=(0,0,0)):
        t = N.new('ShaderNodeTexCoord'); p = N.new('ShaderNodeMapping'); p.inputs['Scale'].default_value = (sc,)*3 if not isinstance(sc, tuple) else sc; p.inputs['Rotation'].default_value = rot
        L.new(t.outputs['Object'], p.inputs[0]); return p.outputs[0]
    def ruido(e, d=4, r=.5, dist=0, co=None):
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = e; n.inputs['Detail'].default_value = d; n.inputs['Roughness'].default_value = r; n.inputs['Distortion'].default_value = dist
        L.new(co or coord(), n.inputs['Vector']); return n.outputs[0]
    def onda(e, dist, det, dsc, co=None, tipo='BANDS', eje='Z'):
        n = N.new('ShaderNodeTexWave'); n.wave_type = tipo
        if tipo == 'BANDS': n.bands_direction = eje
        for k, v in (('Scale', e), ('Distortion', dist), ('Detail', det), ('Detail Scale', dsc)): n.inputs[k].default_value = v
        L.new(co or coord(), n.inputs['Vector']); return n.outputs['Fac']
    def voro(e, rasgo='F1', co=None, azar=1):
        n = N.new('ShaderNodeTexVoronoi'); n.feature = rasgo; n.inputs['Scale'].default_value = e; n.inputs['Randomness'].default_value = azar; L.new(co or coord(), n.inputs['Vector']); return n
    def mezcla(f, a, b, modo='MIX'):
        x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = modo
        i = [k for k in x.inputs if k.type == 'RGBA']; o = [k for k in x.outputs if k.type == 'RGBA'][0]
        fa = x.inputs[0]
        if isinstance(f, (int, float)): fa.default_value = f
        else: L.new(f, fa)
        for s, v in zip(i, (a, b)):
            if isinstance(v, str): s.default_value = (*rgb(v), 1)
            else: L.new(v, s)
        return o
    def mt(op, a, b=0.):
        x = N.new('ShaderNodeMath'); x.operation = op
        for s, v in zip(x.inputs, (a, b)):
            if isinstance(v, (int, float)): s.default_value = v
            else: L.new(v, s)
        return x.outputs[0]
    def xyz(co=None):
        s = N.new('ShaderNodeSeparateXYZ'); L.new(co or coord(), s.inputs[0]); return s.outputs
    def tigre():
        r = onda(.62, 3.6, .6, 1.1, coord(1, (.5,.35,0)))
        base = rampa(ruido(1.6, 3), [(.3,'f0a300'),(.55,'ffc928'),(.8,'ffe98a')])
        return mezcla(rampa(r, [(.44,'000000'),(.465,'ffffff')]), '0b0806', base), None
    def basket():
        s = xyz(); d = mt('MINIMUM', mt('ABSOLUTE', s[0]), mt('ABSOLUTE', s[2]))
        arco = mt('ABSOLUTE', mt('SUBTRACT', mt('ABSOLUTE', s[1]), mt('ADD', .5, mt('MULTIPLY', mt('MULTIPLY', s[0], s[0]), .0))))
        d = mt('MINIMUM', d, arco); g = voro(34, azar=.4).outputs[0]
        base = rampa(ruido(5), [(.3,'c4480c'),(.75,'e8711f')])
        return mezcla(rampa(d, [(.018,'000000'),(.03,'ffffff')]), '120a07', base), mt('ADD', mt('MULTIPLY', g, -.35), mt('MINIMUM', mt('MULTIPLY', d, 12), .5))
    def golf():
        g = voro(9.5, 'SMOOTH_F1', azar=.15).outputs[0]; return rampa(ruido(3), [(.3,'eef1ee'),(.7,'ffffff')]), mt('MINIMUM', mt('MULTIPLY', g, 1.6), .55)
    def sandia():
        r = onda(1.3, 3, 4, 2.2, coord((1,1,.18)), 'RINGS'); s = xyz(); at = mt('ARCTAN2', s[1], s[0]); z = mt('SINE', mt('ADD', mt('MULTIPLY', at, 9), mt('MULTIPLY', ruido(5, 5), 5)))
        return rampa(mt('ADD', mt('MULTIPLY', z, .5), .5), [(.2,'0c3b14'),(.42,'17621f'),(.6,'62b23a'),(.9,'93d455')]), None
    def lava():
        v = voro(3.1, 'DISTANCE_TO_EDGE', coord()).outputs[0]; n = ruido(7, 6, .6)
        return rampa(mt('ADD', v, mt('MULTIPLY', n, .12)), [(.06,'fff3a0'),(.1,'ff9a10'),(.155,'d42a04'),(.24,'2a0d0a'),(.6,'120a0c')]), mt('MINIMUM', mt('MULTIPLY', v, 2.5), .6)
    def marmol():
        n = ruido(2.2, 8, .62, 2.4); return rampa(n, [(.36,'ffffff'),(.47,'e9edf2'),(.5,'5b6d86'),(.53,'e4e9ef'),(.7,'c79a4b'),(.72,'f7f8fa')]), None
    def planeta():
        n = ruido(1.7, 10, .58); t = rampa(n, [(.0,'06224f'),(.44,'0e5fa8'),(.5,'36b4cf'),(.515,'e6cf8d'),(.55,'3f9a45'),(.66,'2a6b33'),(.78,'f2f5f7')])
        return mezcla(rampa(ruido(2.6, 8, .6, 1.4), [(.56,'000000'),(.68,'ffffff')]), t, 'ffffff'), None
    def playa():
        s = xyz(); at = mt('FRACT', mt('ADD', mt('DIVIDE', mt('ARCTAN2', s[1], s[0]), 2*math.pi), .5))
        c = rampa(at, [(0,'f4f4f0'),(1/6,'e8322f'),(2/6,'f4f4f0'),(3/6,'1c77d9'),(4/6,'f4f4f0'),(5/6,'f7bd17')], 'CONSTANT')
        return mezcla(rampa(mt('ABSOLUTE', s[2]), [(.955,'000000'),(.965,'ffffff')]), c, 'f4f4f0'), None
    def acero(): return rampa(ruido(24, 2, .5, 0, coord((1,1,9))), [(.3,'b7bec8'),(.7,'e6eaef')]), None
    def ojo():
        s = xyz(); d = mt('ARCCOSINE', mt('MULTIPLY', s[1], -1)); an = mt('ARCTAN2', s[0], s[2])
        iris = rampa(ruido(16, 4, .5, 0, coord((1,.1,1))), [(.3,'0f7d3a'),(.6,'67d64b'),(.8,'e7ff83')])
        venas = rampa(voro(4, 'DISTANCE_TO_EDGE').outputs[0], [(.0,'d6322c'),(.035,'fff6ea')])
        c = mezcla(rampa(d, [(.56,'000000'),(.6,'ffffff')]), iris, mezcla(.45, venas, 'fff8ee'))
        return mezcla(rampa(d, [(.24,'000000'),(.26,'ffffff')]), '050505', c), None
    os.makedirs(RAIZ+'/assets/tex', exist_ok=True)
    solo = sys.argv[2:]
    for f in (tigre, basket, golf, sandia, lava, marmol, planeta, playa, acero, ojo):
        if solo and f.__name__ not in solo: continue
        for n in list(N): N.remove(n)
        out = N.new('ShaderNodeOutputMaterial'); em = N.new('ShaderNodeEmission'); col, alt = f(); L.new(col, em.inputs[0]); L.new(em.outputs[0], out.inputs[0])
        def baker(tipo, nom, datos=False):
            im = bpy.data.images.new(nom, W, H); t = N.new('ShaderNodeTexImage'); t.image = im; N.active = t
            if datos: im.colorspace_settings.name = 'Non-Color'
            bpy.ops.object.bake(type=tipo); im.filepath_raw = f'{TMP}/{nom}.png'; im.file_format = 'PNG'; im.save(); N.remove(t)
        baker('EMIT', 'b_'+f.__name__)
        if alt:
            p = N.new('ShaderNodeBsdfDiffuse'); bu = N.new('ShaderNodeBump'); bu.inputs['Distance'].default_value = .035; L.new(alt, bu.inputs['Height']); L.new(bu.outputs[0], p.inputs['Normal']); L.new(p.outputs[0], out.inputs[0])
            baker('NORMAL', 'n_'+f.__name__, True)

if que == 'iconos':
    fnd((.8,.88,1), .3); S.render.film_transparent = True; S.cycles.samples = 40; S.cycles.use_denoising = False
    panel((-3,-4,5), 3, 3, (0,0,0), (1,.96,.9), 9).visible_camera = False; panel((4,-3,1), 1.5, 4, (0,0,0), (.8,.9,1), 5).visible_camera = False
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2.35; co = bpy.data.objects.new('c', cam); co.location = (0,-9,0); co.rotation_euler = (math.pi/2,0,0); C.collection.objects.link(co); S.camera = co
    base = set(bpy.data.objects)
    def forma(pts, m, ext=.16, bev=.1, z=0, sc=1):
        cu = bpy.data.curves.new('f', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = ext; cu.bevel_depth = bev; cu.bevel_resolution = 6; cu.offset = -bev
        s = cu.splines.new('POLY'); s.points.add(len(pts)-1); s.use_cyclic_u = True
        for q, (x, y) in zip(s.points, pts): q.co = (x*sc, y*sc, 0, 1)
        o = bpy.data.objects.new('f', cu); o.rotation_euler = (math.pi/2,0,0); o.location = (0, -z, 0); cu.materials.append(m); C.collection.objects.link(o); return o
    def inflar(pts, m, alto, z=0, sc=1, K=14):
        # Contorno inflado hacia la cámara, sin picos en los vértices entrantes
        V, F, n = [], [], len(pts)
        for k in range(K):
            a = k/(K-1)*math.pi/2; e = math.cos(a)**.8 if k < K-1 else .001
            V += [(x*e*sc, -z-math.sin(a)*alto*sc, (y-.0)*e*sc) for x, y in pts]
        for k in range(K-1):
            for i in range(n): j = (i+1) % n; F.append((k*n+i, k*n+j, (k+1)*n+j, (k+1)*n+i))
        me = bpy.data.meshes.new('i'); me.from_pydata(V, [], F); me.materials.append(m); me.validate()
        for q in me.polygons: q.use_smooth = True
        o = bpy.data.objects.new('i', me); C.collection.objects.link(o); return o
    def bola(p, r, m, sc=(1,1,1)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=r, location=p); o = C.object; o.scale = sc; bpy.ops.object.shade_smooth(); o.data.materials.append(m); return o
    est = lambda R, r: [(math.sin(k*math.pi/5)*(R if k%2==0 else r), math.cos(k*math.pi/5)*(R if k%2==0 else r)) for k in range(10)]
    cora = [(16*math.sin(a)**3/17, (13*math.cos(a)-5*math.cos(2*a)-2*math.cos(3*a)-math.cos(4*a))/17+.12) for a in [2*math.pi*k/90 for k in range(90)]]
    rojo, negro, oro, blanco = mat('r',(.85,.012,.02),.18,0,1), mat('n',(.012,.012,.016),.2,0,1), mat('o',(1,.62,.04),.2,.75,.6), mat('b',(.95,.93,.88),.35,0,.5)
    def corazon(): inflar(cora, rojo, .5)
    def estrella(): forma(est(1.02,.54), oro, .05, .06); forma(est(.98,.52), mat('o3',(1,.75,.12),.16,.5,1), .02, .05, .1, .78)
    def bomba():
        bola((-.14,0,-.2), .78, negro); bpy.ops.mesh.primitive_cylinder_add(radius=.24, depth=.3, location=(.42,0,.42), rotation=(0,math.pi/4,0)); C.object.data.materials.append(negro)
        cu = bpy.data.curves.new('m','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.05; s = cu.splines.new('NURBS'); s.points.add(3); s.use_endpoint_u=True
        for q,p in zip(s.points, [(.5,0,.5),(.65,0,.8),(.82,0,.72),(.88,0,.86)]): q.co=(*p,1)
        o = bpy.data.objects.new('m',cu); cu.materials.append(mat('cu',(.6,.4,.2),.8)); C.collection.objects.link(o)
        for k in range(9):
            a = k*2*math.pi/9; bola((.88+math.cos(a)*.15,-.1,.88+math.sin(a)*.15), .035, mat('ch',(1,.5,.05), emis=(1,.45,.05), fuerza=6), (1,1,1))
        bola((.88,-.1,.88), .085, mat('ch2',(1,.8,.3), emis=(1,.8,.3), fuerza=8))
    def moneda(cara):
        def f():
            circ = [(math.cos(a), math.sin(a)) for a in [2*math.pi*k/96 for k in range(96)]]
            forma(circ, oro, .08, .06); forma([(x*.82,y*.82) for x,y in circ], mat('o2',(.8,.4,.02),.3,.8,.3), .02, .02, .13)
            if cara: inflar(cora, rojo, .4, .15, .6)
            else:
                bola((0,-.2,.08), .4, blanco, (1,.5,.92)); bola((0,-.2,-.24), .24, blanco, (1,.6,.8))
                for s in (-1,1): bola((s*.16,-.37,.06), .1, negro, (1,.6,1.1))
                bola((0,-.42,-.1), .045, negro)
        return f
    def huella():
        n = negro; bola((0,0,-.3), .52, n, (1.1,.4,.82))
        for x, z, r in ((-.68,.22,.24),(-.25,.6,.27),(.25,.6,.27),(.68,.22,.24)): bola((x,0,z), r, n, (.85,.6,1.15))
    for nom, f in (('corazon',corazon),('estrella',estrella),('bomba',bomba),('cara',moneda(True)),('cruz',moneda(False))):
        f(); S.render.resolution_x = S.render.resolution_y = 512 if nom in ('cara','cruz') else 256
        S.render.filepath = f'{RAIZ}/assets/ui/{nom}.png'; bpy.ops.render.render(write_still=True)
        for o in set(bpy.data.objects)-base: bpy.data.objects.remove(o)
    # Icono de la app: la bola con su textura sobre la peana
    S.render.film_transparent = False; fnd((.16,.75,.62), 1.1); cam.ortho_scale = 2.9; co.location = (0,-9,1.6); co.rotation_euler = (math.radians(80),0,0)
    b = bola((0,0,0), 1.05, mat('t',(1,1,1),.16,0,1)); b.rotation_euler = (.3,.2,.9); nt = b.data.materials[0].node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(TMP+'/b_tigre.png'); nt.links.new(t.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0,0,-1.05)); C.object.data.materials.append(mat('s',(1,.42,.06),.5)); S.render.resolution_x = S.render.resolution_y = 512; S.cycles.samples = 64
    S.render.filepath = RAIZ+'/assets/ui/icono.png'; bpy.ops.render.render(write_still=True)
print('LISTO', que)
