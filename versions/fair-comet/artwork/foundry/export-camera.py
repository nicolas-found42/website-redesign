"""Export the authored camera and the same carrier on one timeline."""
import sys

import bpy


def to_nla(obj, clip_name, start):
    animation = obj.animation_data
    if not animation or not animation.action:
        return
    action = animation.action
    slot = animation.action_slot
    animation.action = None
    track = animation.nla_tracks.new()
    track.name = clip_name
    track.strips.new(obj.name, start, action).action_slot = slot


scene = bpy.context.scene
source = scene.camera
camera = bpy.data.objects.new("Experience camera", source.data.copy())
scene.collection.objects.link(camera)
camera.rotation_mode = "QUATERNION"
previous = None
for frame in range(scene.frame_start, scene.frame_end + 1):
    scene.frame_set(frame)
    position, direction, _ = source.evaluated_get(bpy.context.evaluated_depsgraph_get()).matrix_world.decompose()
    if previous is not None and previous.dot(direction) < 0:
        direction.negate()
    previous = direction.copy()
    camera.location, camera.rotation_quaternion = position, direction
    camera.keyframe_insert("location", frame=frame)
    camera.keyframe_insert("rotation_quaternion", frame=frame)

scene.frame_set(scene.frame_start)
bpy.ops.object.select_all(action="DESELECT")
text_objects = [node for node in scene.objects if node.type == "FONT"]
if text_objects:
    for node in text_objects:
        node.select_set(True)
    bpy.context.view_layer.objects.active = text_objects[0]
    bpy.ops.object.convert(target="MESH")
bpy.ops.object.select_all(action="DESELECT")
for obj in scene.objects:
    if obj.type not in {"MESH", "EMPTY"} and obj != camera:
        continue
    obj.select_set(True)
    to_nla(obj, "opening-to-workflows", scene.frame_start)
bpy.context.view_layer.objects.active = camera
bpy.ops.export_scene.gltf(
    filepath=sys.argv[sys.argv.index("--") + 1],
    export_format="GLB",
    use_selection=True,
    export_apply=True,
    export_cameras=True,
    export_extras=True,
    export_animation_mode="NLA_TRACKS",
    export_force_sampling=True,
)
