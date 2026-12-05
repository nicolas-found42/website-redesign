from pathlib import Path
import sys

import bpy
import numpy as np

args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
if len(args) != 1:
    raise SystemExit("Pass the output directory after --.")
out = Path(args[0]).resolve()
out.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
scene.frame_set(1)
scene.cycles.samples = 64
scene.cycles.max_bounces = 5
scene.render.image_settings.file_format = 'OPEN_EXR'
scene.render.image_settings.color_depth = '16'
scene.render.image_settings.exr_codec = 'ZIP'

# The rough wall, floor and structural castings contribute localized lighting.
prefixes = ('Ground with cast edge','Back wall','Long foundation','Portal column',
 'Low portal header','Lower factory foundation','Deep workshop shell')
receivers = [o for o in scene.objects if o.type == 'MESH' and o.name.startswith(prefixes)]
print('RECEIVERS',len(receivers),[o.name for o in receivers],flush=True)
if not 0 < len(receivers) <= 16:
    raise ValueError("The 4-by-4 atlas requires between one and sixteen receivers.")

atlas = bpy.data.images.new('Found42 local RGB irradiance',1024,1024,alpha=False,float_buffer=True)
atlas.colorspace_settings.name = 'Linear Rec.709'
materials = {m for o in receivers for m in o.data.materials if m and m.use_nodes}
bake_nodes = []
for material in materials:
    node = material.node_tree.nodes.new('ShaderNodeTexImage')
    node.image = atlas
    material.node_tree.nodes.active = node
    bake_nodes.append((material,node))

for n, receiver in enumerate(receivers):
    print('UNWRAP',n,receiver.name,flush=True)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = receiver
    receiver.select_set(True)
    if not receiver.data.uv_layers:
        receiver.data.uv_layers.new(name='Surface')
    light = receiver.data.uv_layers.new(name='LightUV',do_init=False)
    receiver.data.uv_layers.active = light
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.08,island_margin=.042)
    bpy.ops.object.mode_set(mode='OBJECT')

    # Reserve one cell per receiver, with a gutter for filtering.
    col,row=n%4,n//4
    light = receiver.data.uv_layers['LightUV']
    for coord in light.data:
        u,v = coord.uv
        coord.uv = (col+.06+.88*u)/4,(row+.06+.88*v)/4
    receiver['lightmap'] = True

def moves(obj):
    carrier = obj
    while carrier:
        if carrier.animation_data and carrier.animation_data.action:
            return True
        carrier = carrier.parent
    return False

# Exclude moving components from the illumination solve to avoid ghost shadows
# in the baked floor and wall. The live scene renders their one shadow instead.
moving = [obj for obj in scene.objects if obj.type in {'MESH','FONT'} and moves(obj)]
print('MOVING',len(moving),[obj.name for obj in moving],flush=True)
for obj in moving:
    obj.hide_render=True
bpy.ops.object.select_all(action='DESELECT')
for obj in receivers:
    obj.select_set(True)
bpy.context.view_layer.objects.active=receivers[0]
bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},uv_layer='LightUV',margin=9,margin_type='EXTEND')

atlas.save_render(str(out/'foundry-light-atlas.exr'),scene=scene)
pixels=np.zeros(1024*1024*4,dtype=np.float32)
atlas.pixels.foreach_get(pixels)
rgb=pixels.reshape(1024,1024,4)[:,:,:3]
print('IRRADIANCE percentile',np.percentile(rgb,[50,80,95,99,99.9,100]),flush=True)
weight=max(float(np.percentile(rgb,99.75)),1.0)
(out/'atlas-intensity.txt').write_text(str(weight))
quant=np.rint(np.clip(rgb/weight,0,1)*255).astype(np.uint8)
(out/'baked-light.rgb').write_bytes(quant.tobytes())

for obj in moving:
    obj.hide_render=False
for obj in list(scene.objects):
    if obj.name.startswith('Window fin shadow occluder'):
        bpy.data.objects.remove(obj,do_unlink=True)
for material,node in bake_nodes:
    material.node_tree.nodes.remove(node)
# Export the scalar material values. The browser consumes the separate
# light map and supplies its own reflections.
for material in bpy.data.materials:
    if not material.use_nodes: continue
    shader=material.node_tree.nodes.get('Principled BSDF')
    if not shader: continue
    for key in ['Base Color','Roughness','Normal']:
        texture=shader.inputs[key]
        for link in list(texture.links):
            material.node_tree.links.remove(link)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'foundry-web-light.blend'))
