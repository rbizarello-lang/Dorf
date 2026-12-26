# Prancha das casas da rua (`src/render/kits/casas*.ts`), com sol e céu do Cycles: é onde se vê telha que fura a empena, peça que flutua e
# oclusão borrada antes de abrir o jogo. Roda por `node scripts/casas.mjs`, que monta as formas e as entrega em JSON.
# Uso: python casas.py <casas.json> <saida.png> [costas]
import json
import sys

import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
src, png = args[:2]
back = -1 if 'costas' in args[2:] else 1
houses = json.load(open(src))


def linear(h):
    return [((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 255 / 12.92 for c in bytes.fromhex(h[1:])]


def material(name, color=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = True
    shader = m.node_tree.nodes['Principled BSDF']
    shader.inputs['Roughness'].default_value = .85
    if color:
        shader.inputs['Base Color'].default_value = color
    else:
        ink = m.node_tree.nodes.new('ShaderNodeVertexColor')
        ink.layer_name = 'cor'
        m.node_tree.links.new(ink.outputs[0], shader.inputs['Base Color'])
    return m


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
kit = material('kit')
STEP = 24
for n, house in enumerate(houses):
    for part in ('wall', 'roof'):
        lot = house[part]
        pos, col, tint, ink = lot['pos'], lot['cor'], lot['tint'], linear(lot['tinta'])
        count = len(tint)
        mesh = bpy.data.meshes.new(house['id'])
        # Do jogo (y para cima, frente em +z) para o Blender (z para cima, frente em -y), em centésimos.
        mesh.from_pydata([(pos[i * 3] * 100 * back, -pos[i * 3 + 2] * 100 * back, pos[i * 3 + 1] * 100) for i in range(count)], [], [(i, i + 1, i + 2) for i in range(0, count, 3)])
        paint = mesh.color_attributes.new('cor', 'FLOAT_COLOR', 'CORNER')
        for i in range(count):
            paint.data[i].color = [col[i * 3 + k] * (1 + (ink[k] - 1) * tint[i]) for k in range(3)] + [1]
        mesh.materials.append(kit)
        obj = bpy.data.objects.new(house['id'], mesh)
        obj.location.x = n * STEP
        scene.collection.objects.link(obj)

bpy.ops.mesh.primitive_plane_add(size=900)
bpy.context.object.data.materials.append(material('chao', (.2, .19, .15, 1)))
sun = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN'))
sun.data.energy, sun.data.angle, sun.rotation_euler = 4, .02, (.75, .1, -.7)
scene.collection.objects.link(sun)
scene.world = bpy.data.worlds.new('ceu')
scene.world.use_nodes = True
sky = scene.world.node_tree.nodes['Background'].inputs
sky[0].default_value, sky[1].default_value = (.45, .62, .9, 1), .6

wide = (len(houses) - 1) * STEP
camera = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
camera.location = (wide / 2 + wide * .18 + 10, -(wide + 72), 17)
camera.rotation_euler = (Vector((wide / 2, 0, 16)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
camera.data.lens = 46
scene.collection.objects.link(camera)
scene.camera = camera
scene.render.engine = 'CYCLES'
scene.cycles.samples = 12
scene.render.resolution_x, scene.render.resolution_y = (1500, 900) if len(houses) < 4 else (2000, 700)
scene.view_settings.view_transform = 'AgX'
scene.render.filepath = png
bpy.ops.render.render(write_still=True)
