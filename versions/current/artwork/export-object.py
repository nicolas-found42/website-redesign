"""Export the working object (with its mechanism) from a Studio scene to glTF."""
import sys
import bpy

model = bpy.data.objects.get('Working Object') or bpy.data.objects['Folio construction']
bpy.context.scene.frame_set(1)
bpy.ops.object.select_all(action='DESELECT')
for part in (model, *model.children_recursive):
    part.select_set(True)
bpy.context.view_layer.objects.active = model
bpy.ops.export_scene.gltf(
    filepath=sys.argv[sys.argv.index('--') + 1],
    export_format='GLB',
    use_selection=True,
    export_apply=True,
    export_animation_mode='ACTIVE_ACTIONS',
)
