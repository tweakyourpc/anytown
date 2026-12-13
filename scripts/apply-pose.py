# Apply exported game pose keyframes to an imported character in Blender.
#
#   blender -b --factory-startup \
#       --python scripts/apply-pose.py -- characters/town7.glb characters/town7.pose.json
#
# Imports the glTF armature, then keys every bone's rotation (and the hip's
# location) from the pose JSON sampled by scripts/export-character.mjs.
# Result is a looping walk cycle (or static pose) you can re-render from any
# camera angle, in any scene, forever — no credits, no rerolls.

import bpy
import json
import sys

argv = sys.argv[sys.argv.index("--") + 1 :]
glb, pose_path = argv[0], argv[1]

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete()
bpy.ops.import_scene.gltf(filepath=glb)

armature = next(o for o in bpy.data.objects if o.type == "ARMATURE")
pose = json.load(open(pose_path))
scene = bpy.context.scene
scene.frame_start = 0
scene.frame_end = max(0, len(pose["frames"]) - 1)

for entry in pose["frames"]:
    scene.frame_set(entry["frame"])
    for name, bone_data in entry["bones"].items():
        pb = armature.pose.bones.get(name)
        if pb is None:
            continue
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = bone_data["r"]
        pb.keyframe_insert("rotation_euler", frame=entry["frame"])
        if name == "hip":
            pb.location = bone_data["p"]
            pb.keyframe_insert("location", frame=entry["frame"])

scene.frame_set(0)
print("Anytown character:", armature.name, "bones:", len(armature.pose.bones),
      "keyframed frames:", len(pose["frames"]))
