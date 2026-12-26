"""Amostra: uma casa de canal holandesa com empena de pescoço, modelada no Blender para a vista da rua.
Unidade = centésimo da unidade do jogo (a casa `tall`: 10 de frente, 20 até o beiral, 13 de fundo). Z para cima, frente em -Y.
Uso: python casa.py <saida.json> [render.png]"""
import sys, json, math
import bpy, bmesh
from mathutils import Matrix, Vector
out = sys.argv[1]; png = sys.argv[2] if len(sys.argv) > 2 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; col = sc.collection
W, H, D, TOP = 10.0, 20.0, 13.0, 34.0
F = -D / 2
STONE, FRAME, GLASS, DOOR, IRON, GOLD = 'f1e6d2', 'f7f1e4', 'ffd98a', '263a2e', '2b2a2c', 'dca846'
parts = []  # (objeto, cor, tint, glow, lote)

def add(o, color, tint=0, glow=0, lot='wall'):
    parts.append((o, color, tint, glow, lot)); return o

def mesh_obj(bm, name='m'):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); col.objects.link(o); return o

def bevel(bm, r, seg=1):
    if r: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=r, segments=seg, affect='EDGES', profile=0.6, clamp_overlap=True)

def box(x0, x1, y0, y1, z0, z1, r=0.06):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.transform(bm, matrix=Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)) @ Matrix.Diagonal((x1 - x0, y1 - y0, z1 - z0, 1)), verts=bm.verts)
    bevel(bm, r); return mesh_obj(bm)

def plate(loops, y0, y1, r=0.0):
    """Contorno no plano da fachada (x, z), com furos, extrudado de y0 (fora) a y1 (dentro)."""
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    cu.extrude = (y1 - y0) / 2 - r; cu.bevel_depth = r; cu.bevel_resolution = 0; cu.offset = -r
    for lp in loops:
        s = cu.splines.new('POLY'); s.points.add(len(lp) - 1); s.use_cyclic_u = True
        for p, (x, z) in zip(s.points, lp): p.co = (x, z, 0, 1)
    o = bpy.data.objects.new('p', cu); col.objects.link(o)
    o.matrix_world = Matrix.Translation((0, (y0 + y1) / 2, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world)
    bpy.data.objects.remove(o); m = bpy.data.objects.new('p', me); col.objects.link(m); return m

rect = lambda x0, x1, z0, z1: [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
def arc(x0, x1, z, rise, n=6):
    """Arco abatido de (x1, z) a (x0, z)."""
    w = (x1 - x0) / 2; R = (w * w + rise * rise) / (2 * rise); a = math.asin(w / R); cx = (x0 + x1) / 2
    return [(cx + R * math.sin(a - 2 * a * i / n), z + rise - R + R * math.cos(a - 2 * a * i / n)) for i in range(n + 1)]
hole = lambda x0, x1, z0, z1, rise=0.35: [(x0, z0), (x1, z0)] + arc(x0, x1, z1 - rise, rise)

def grid_cut(o, xs, zs):
    bm = bmesh.new(); bm.from_mesh(o.data)
    for x in xs: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(x, 0, 0), plane_no=(1, 0, 0))
    for z in zs: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, z), plane_no=(0, 0, 1))
    bm.to_mesh(o.data); bm.free(); return o

def pane(x0, x1, y, z0, z1):
    """Vidro: dois triângulos só, porque o jogo acende a janela por par de triângulos. Os cantos ficam dentro da parede."""
    bm = bmesh.new(); bm.faces.new([bm.verts.new(v) for v in ((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1))]); add(mesh_obj(bm), GLASS, 0, 1)

def window(x, z0, z1, w=2.1, y=F, sash=True):
    x0, x1 = x - w / 2, x + w / 2
    out_, in_ = hole(x0, x1, z0, z1), hole(x0 + 0.2, x1 - 0.2, z0 + 0.2, z1 - 0.2)
    add(plate([out_, in_], y + 0.16, y + 0.5, 0.05), FRAME)
    pane(x0 + 0.1, x1 - 0.1, y + 0.45, z0 + 0.1, z1 - 0.1)
    zm = z0 + (z1 - z0) * 0.6
    add(box(x - 0.09, x + 0.09, y + 0.22, y + 0.46, z0 + 0.1, z1 - 0.12, 0.03), FRAME)
    add(box(x0 + 0.1, x1 - 0.1, y + 0.2, y + 0.46, zm - 0.1, zm + 0.1, 0.03), FRAME)
    for sx in (-1, 1) if sash else (): add(box(x + sx * w * 0.22 - 0.025, x + sx * w * 0.22 + 0.025, y + 0.36, y + 0.45, z0 + 0.2, z1 - 0.3, 0), FRAME)
    n = 5 if sash else 1
    for i in range(1, n):
        z = z0 + 0.2 + (z1 - z0 - 0.4) * i / n
        if abs(z - zm) > 0.25: add(box(x0 + 0.2, x1 - 0.2, y + 0.36, y + 0.45, z - 0.025, z + 0.025, 0), FRAME)
    add(box(x0 - 0.16, x1 + 0.16, y - 0.22, y + 0.3, z0 - 0.26, z0 + 0.02, 0.06), STONE)
    # Verga de tijolo em pé, com a chave e os arranques de arenito.
    outer = arc(x0 - 0.12, x1 + 0.12, z1 - 0.3, 0.42); inner = arc(x0, x1, z1 - 0.35, 0.35)
    up = [(px, pz + 0.55) for px, pz in outer]
    add(plate([inner[::-1] + up], y - 0.07, y + 0.2, 0.03), 'd8b8a8', 1)
    for t, ww in ((0, 0.2), (-0.92, 0.17), (0.92, 0.17)):
        cx = x + t * w / 2; zb = z1 - 0.35 + 0.35 * (1 - t * t)
        add(plate([[(cx - ww * 0.8, zb - 0.02), (cx + ww * 0.8, zb - 0.02), (cx + ww + t * 0.1, zb + 0.74), (cx - ww + t * 0.1, zb + 0.74)]], y - 0.14, y + 0.2, 0.04), STONE)

def facade(mirror):
    """A fachada da rua; `mirror` = a de trás, igual, sem porta."""
    before = len(parts)
    bays = (-3.05, 0, 3.05)
    wins = [(x, 9.0, 13.1) for x in bays] + [(x, 15.0, 18.9) for x in bays] + [(x, 2.3, 6.8) for x in (bays if mirror else bays[:2])]
    holes = [hole(x - 1.05, x + 1.05, a, b) for x, a, b in wins] + [hole(-1.0, 1.0, 22.4, 26.6, 0.5)]
    if not mirror: holes.append(hole(1.9, 4.2, 0.9, 7.0, 0.45))
    nk = 2.5
    body = rect(-W / 2, W / 2, 0, H + 1.0)[:3] + [(nk, H + 1.0), (nk, 31.2), (-nk, 31.2), (-nk, H + 1.0), (-W / 2, H + 1.0)]
    wall = add(plate([body] + holes, F, F + 0.8), 'ffffff', 1)
    grid_cut(wall, [-4.4, -1.5, 1.5, 4.4], [0.8, 2.0, 5, 7.6, 8.6, 11, 13.9, 14.7, 17, 19.6, 22, 24.5, 27.5, 29.5])
    for x, a, b in wins: window(x, a, b, sash=not mirror)
    # Cordões de arenito, com o filete por baixo, e as âncoras de ferro das vigas.
    for z in (7.9, 14.1, 20.0):
        add(box(-W / 2 - 0.22, W / 2 + 0.22, F - 0.26, F + 0.2, z, z + 0.3, 0.07), STONE)
        add(box(-W / 2 - 0.12, W / 2 + 0.12, F - 0.13, F + 0.2, z - 0.16, z, 0.03), STONE)
        if z < 20:
            for x in (-4.62, -1.52, 1.52, 4.62):
                add(box(x - 0.05, x + 0.05, F - 0.12, F, z + 0.42, z + 0.95, 0.02), IRON); add(box(x - 0.17, x + 0.17, F - 0.12, F, z + 0.62, z + 0.72, 0.02), IRON)
    # Cunhais de arenito alternados com o tijolo.
    for i in range(9):
        z = 0.9 + i * 2.25
        if min(abs(z + 0.3 - c) for c in (7.9, 14.1, 20)) < 0.6: continue
        for s in (-1, 1):
            a, b = sorted((s * (W / 2 + 0.07), s * (W / 2 - (0.75 if i % 2 else 0.45))))
            add(box(a, b, F - 0.07, F + (0.45 if i % 2 else 0.8), z, z + 0.62, 0.05), STONE)
    add(box(-W / 2 - 0.1, (W / 2 + 0.1) if mirror else 1.55, F - 0.12, F + 0.3, 0, 0.8, 0.07), 'a8a093')
    # Porta do sótão, em duas folhas, com a viga e a roldana de içar.
    for s in (-1, 1):
        a, b = sorted((s * 0.03, s * 0.98)); add(box(a, b, F + 0.3, F + 0.45, 22.4, 26.5, 0.04), DOOR)
        for z in (23.2, 25.4): add(box(min(a, b) + 0.05, max(a, b) - 0.05, F + 0.24, F + 0.32, z, z + 0.12, 0.02), IRON)
    add(plate([hole(-1.25, 1.25, 22.1, 26.9, 0.6), hole(-0.95, 0.95, 22.4, 26.55, 0.5)], F - 0.1, F + 0.3, 0.05), STONE)
    add(box(-1.45, 1.45, F - 0.3, F + 0.2, 21.75, 22.1, 0.07), STONE)
    if not mirror:
        add(box(-0.16, 0.16, F - 1.9, F + 0.3, 28.1, 28.45, 0.05), '4a3428')
        add(box(-0.05, 0.05, F - 1.72, F - 1.6, 27.3, 28.15, 0.01), IRON); add(box(-0.13, 0.13, F - 1.76, F - 1.56, 27.1, 27.4, 0.05), IRON)
    # As garras da empena: a curva em S que apoia o pescoço, com volutas nas duas pontas.
    for s in (-1, 1):
        n = 14; crv = []
        for i in range(n + 1):
            t = i / n; crv.append((s * (nk + 0.1 + 2.35 * (1 - t) ** 2.4 + 0.16 * math.sin(t * math.pi * 2)), 21.0 + 8.2 * t))
        add(plate([[(s * nk, 21.0)] + crv + [(s * nk, 29.2)]], F - 0.12, F + 0.55, 0.07), STONE)
        inner = [(s * (nk + 0.22), 21.5)] + [(x - s * 0.42, z) for x, z in crv[1:9]] 
        add(plate([inner], F - 0.22, F - 0.05, 0.05), 'e4d8bc')
        for cx, cz, r in ((4.55, 21.55, 0.62), (2.95, 29.0, 0.42)):
            for rr, yy in ((r, 0.2), (r * 0.62, 0.3), (r * 0.26, 0.4)):
                add(plate([[(s * cx + rr * math.cos(a * math.pi / 7), cz + rr * math.sin(a * math.pi / 7)) for a in range(14)]], F - yy, F + 0.3, 0.05), STONE if rr != r * 0.62 else 'dccdae')
    # O alto do pescoço: cornija e frontão abaulado, com a esfera.
    add(box(-nk - 0.35, nk + 0.35, F - 0.4, F + 1.0, 31.0, 31.35, 0.08), STONE); add(box(-nk - 0.18, nk + 0.18, F - 0.22, F + 0.95, 30.75, 31.0, 0.05), STONE)
    add(plate([[(-nk - 0.2, 31.35), (nk + 0.2, 31.35)] + arc(-nk - 0.2, nk + 0.2, 31.35, 1.35, 10)[1:-1]], F - 0.3, F + 0.85, 0.09), STONE)
    add(plate([[(-nk + 0.35, 31.55), (nk - 0.35, 31.55)] + arc(-nk + 0.35, nk - 0.35, 31.55, 0.9, 10)[1:-1]], F - 0.36, F - 0.2, 0.03), 'e4d8bc')
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=7, radius=0.42); bmesh.ops.translate(bm, verts=bm.verts, vec=(0, F + 0.2, 33.25)); add(mesh_obj(bm), GOLD)
    add(box(-0.3, 0.3, F - 0.1, F + 0.5, 32.55, 32.9, 0.06), STONE)
    if not mirror:
        # Porta: portal de arenito, folha com almofadas, bandeira de vidro e a soleira alta.
        add(plate([[(1.55, 0.9), (4.55, 0.9), (4.55, 7.4), (1.55, 7.4)], hole(2.05, 4.05, 0.9, 6.95, 0.4)], F - 0.22, F + 0.5, 0.07), STONE)
        add(box(1.3, 4.8, F - 0.5, F + 0.2, 7.3, 7.65, 0.08), STONE)
        add(box(2.0, 4.1, F + 0.35, F + 0.5, 0.9, 5.35, 0), DOOR); add(box(2.0, 4.1, F + 0.2, F + 0.5, 5.25, 5.5, 0.04), FRAME)
        pane(2.1, 4.0, F + 0.43, 5.45, 6.9)
        for i in range(1, 4): add(box(2.05 + i * 0.5 - 0.025, 2.05 + i * 0.5 + 0.025, F + 0.33, F + 0.44, 5.5, 6.9, 0), FRAME)
        for cx in (2.55, 3.55):
            for a, b in ((1.2, 2.5), (2.75, 3.9), (4.12, 5.1)): add(box(cx - 0.38, cx + 0.38, F + 0.27, F + 0.4, a, b, 0.07), '2f4738')
        add(box(3.0, 3.1, F + 0.18, F + 0.36, 2.95, 3.15, 0.03), GOLD)
        for i, (z, y) in enumerate(((0.9, 1.0), (0.6, 1.6), (0.3, 2.2))): add(box(1.4 - i * 0.12, 4.7 + i * 0.12, F - y, F + 0.3, z - 0.32, z, 0.06), 'b9b2a4')
        for x in (1.35, 4.75):
            add(box(x - 0.07, x + 0.07, F - 0.95, F - 0.8, 0.8, 2.9, 0.02), IRON); add(box(x - 0.05, x + 0.05, F - 0.95, F, 2.8, 2.9, 0.02), IRON)
    if mirror:
        for o, *_ in parts[before:]: o.data.transform(Matrix.Rotation(math.pi, 4, 'Z'))

facade(False); facade(True)
# Laterais: parede inteira, janelas rasas, cordões e a calha.
for s in (-1, 1):
    n0 = len(parts)
    spots = [(y, a, b) for y in (-2.9, 2.9) for a, b in ((9.0, 13.1), (15.0, 18.9))]
    grid_cut(add(plate([rect(F + 0.79, -F - 0.79, 0, H)] + [hole(y - 1, y + 1, a, b) for y, a, b in spots], 0.0, 0.8), 'ffffff', 1), [-4.5, 0, 4.5], [0.8, 3, 7.6, 8.6, 11, 13.9, 14.7, 17, 19.6])
    for y, a, b in spots: window(y, a, b, 2.0, y=0, sash=False)
    for z in (7.9, 14.1): add(box(F + 0.3, -F - 0.3, -0.24, 0.1, z, z + 0.3, 0.06), STONE)
    add(box(F + 0.3, -F - 0.3, -0.12, 0.1, 0, 0.8, 0.05), 'a8a093')
    add(box(F + 0.6, -F - 0.6, -0.62, 0.05, 19.85, 20.25, 0.08), FRAME)
    m = Matrix.Translation((s * W / 2, 0, 0)) @ Matrix.Rotation(s * math.pi / 2, 4, 'Z')
    for o, *_ in parts[n0:]: o.data.transform(m)

# Telhado: telhas flamengas onduladas, uma fiada sobre a outra, com o beiral de cada uma saliente.
def slope(s):
    bm = bmesh.new(); rows, waves, seg = 11, 11, 4
    x0, z0, x1, z1 = 5.55, 19.9, 0.0, 30.2
    L = math.hypot(x0 - x1, z1 - z0); nx, nz = (z1 - z0) / L, (x0 - x1) / L
    y0, y1 = F + 0.75, -F - 0.75; n = waves * seg
    for r in range(rows):
        a, b = r / rows, (r + 1.08) / rows; ring = []
        for t, lift in ((a, 0.0), (a, 0.34), (b, 0.06)):
            line = []
            for i in range(n + 1):
                ph = i / seg * 2 * math.pi; h = lift + (0.13 * math.cos(ph) + 0.05 * math.cos(2 * ph + 0.8) if lift else 0)
                line.append(bm.verts.new((s * (x0 + (x1 - x0) * t + nx * h), y0 + (y1 - y0) * i / n, z0 + (z1 - z0) * t + nz * h)))
            ring.append(line)
        for p, q in zip(ring, ring[1:]):
            for i in range(n):
                f = (p[i], p[i + 1], q[i + 1], q[i]); bm.faces.new(f if s < 0 else f[::-1])
    return mesh_obj(bm)
for s in (-1, 1): add(slope(s), 'ffffff', 1, 0, 'roof')
for i in range(10):
    y = F + 0.8 + i * (D - 1.6) / 10; bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.5, radius2=0.42, depth=(D - 1.6) / 10 + 0.12)
    bmesh.ops.transform(bm, matrix=Matrix.Translation((0, y + (D - 1.6) / 20, 30.15)) @ Matrix.Rotation(math.pi / 2, 4, 'X'), verts=bm.verts)
    add(mesh_obj(bm), 'ffffff', 1, 0, 'roof')
add(box(1.4, 3.0, 1.2, 3.0, 24, 32.2, 0), 'a04c34', 0, 0, 'roof')
add(box(1.2, 3.2, 1.0, 3.2, 32.2, 32.6, 0.08), STONE, 0, 0, 'roof'); add(box(1.3, 3.1, 1.1, 3.1, 31.6, 31.8, 0.05), 'b65b3d', 0, 0, 'roof')
for y in (1.65, 2.55):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.33, radius2=0.26, depth=0.9); bmesh.ops.translate(bm, verts=bm.verts, vec=(2.2, y, 33.0)); add(mesh_obj(bm), 'b65b3d', 0, 0, 'roof')

parts.sort(key=lambda p: -p[3])  # os vidros primeiro: os pares de triângulos começam no zero

# Oclusão cozida pelo Cycles nos cantos das faces.
sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.device = 'CPU'
bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, 0)); ground = bpy.context.object
sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.light_settings.distance = 4.5
lin = lambda h: [((c / 255 + 0.055) / 1.055) ** 2.4 if c / 255 > 0.04045 else c / 255 / 12.92 for c in bytes.fromhex(h)]
tag = {}
for o, color, tint, glow, lot in parts:
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.recalc_face_normals(bm, faces=bm.faces) if len(bm.faces) > 400 and lot == 'wall' and tint else None
    bm.to_mesh(o.data); bm.free()
    a = o.data.color_attributes.new('ao', 'FLOAT_COLOR', 'CORNER'); o.data.color_attributes.active_color = a
bpy.ops.object.select_all(action='DESELECT')
mat = bpy.data.materials.new('m')
for o, *_ in parts:
    o.data.materials.clear(); o.data.materials.append(mat)
    k = o.data.attributes.new('part', 'INT', 'FACE'); idx = next(i for i, p in enumerate(parts) if p[0] is o)
    k.data.foreach_set('value', [idx] * len(o.data.polygons)); o.select_set(True)
whole = parts[0][0]; bpy.context.view_layer.objects.active = whole; bpy.ops.object.join()
sc.render.bake.target = 'VERTEX_COLORS'
bpy.ops.object.bake(type='AO')
me = whole.data; ao = me.color_attributes['ao'].data; pid = me.attributes['part'].data
lots = {'wall': {'p': [], 'c': [], 'f': []}, 'roof': {'p': [], 'c': [], 'f': []}}
for poly in sorted(me.polygons, key=lambda p: (-parts[pid[p.index].value][3], p.index)):
    _, color, tint, glow, lot = parts[pid[poly.index].value]; c = lin(color); L = lots[lot]
    for li in poly.loop_indices:
        v = me.vertices[me.loops[li].vertex_index].co; k = 0.34 + 0.72 * min(1, ao[li].color[0]) ** 0.85
        if glow: k = 1
        L['p'] += [round(v.x * 100), round(v.z * 100), round(-v.y * 100)]; L['c'] += [round(255 * min(1, x * k) ** 0.5) for x in c]; L['f'].append(tint + 2 * glow)
json.dump(lots, open(out, 'w'), separators=(',', ':'))
print('triângulos', {k: len(v['f']) // 3 for k, v in lots.items()})
if png:
    nt = mat; nt.use_nodes = True; b = nt.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 0.85
    vc = me.color_attributes.new('cor', 'FLOAT_COLOR', 'CORNER')
    for poly in me.polygons:
        _, color, tint, glow, lot = parts[pid[poly.index].value]; c = lin('9a4a32' if lot == 'wall' else '6b6560') if tint else lin(color)
        base = lin(color) if tint else [1, 1, 1]
        for li in poly.loop_indices: vc.data[li].color = [c[i] * base[i] for i in range(3)] + [1]
    at = nt.node_tree.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'cor'; nt.node_tree.links.new(at.outputs[0], b.inputs['Base Color'])
    g = bpy.data.materials.new('g'); g.diffuse_color = (0.3, 0.27, 0.2, 1); g.use_nodes = True; g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.22, 0.2, 0.15, 1); ground.data.materials.append(g)
    sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 4; sun.data.angle = 0.02; sun.rotation_euler = (0.75, 0.1, -0.7); col.objects.link(sun)
    sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (0.45, 0.62, 0.9, 1); sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0.6
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); col.objects.link(cam); cam.location = (17, -44, 12); sc.camera = cam; cam.data.lens = 38
    cam.rotation_euler = (Vector((0, 0, 16.5)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.resolution_x, sc.render.resolution_y = 720, 900; sc.cycles.samples = 24; sc.render.filepath = png; sc.view_settings.view_transform = 'AgX'; bpy.ops.render.render(write_still=True)
