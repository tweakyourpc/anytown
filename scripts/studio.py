# Local character studio: render exported Anytown characters to video, no cloud.
#
#   blender -b --factory-startup -P scripts/studio.py -- \
#       characters/town7.glb characters/town7.pose.json \
#       --preset orbit --out renders/town7-orbit --frames 48 --size 640
#
# Presets: orbit (360 turntable), hero (slow push-in), fpv (rising spiral),
# portrait (near-static). Writes frame_####.png sequence and, when ffmpeg is
# available, <out>.mp4. Same seed = same person, every angle, forever — the
# ownership-friendly answer to credit-based AI video character tools.

import bpy
import json
import math
import os
import shutil
import subprocess
import sys
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1 :]
glb, pose_path = argv[0], argv[1]


def opt(name, default):
    return argv[argv.index(name) + 1] if name in argv else default


preset = opt("--preset", "orbit")
out = opt("--out", "renders/character")
frames_total = int(opt("--frames", 48))
fps = int(opt("--fps", 24))
size = int(opt("--size", 640))
cycles = int(opt("--cycles", 2))

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete()
bpy.ops.import_scene.gltf(filepath=glb)
armature = next(o for o in bpy.data.objects if o.type == "ARMATURE")
pose = json.load(open(pose_path))
bone_frames = pose["frames"]

scene = bpy.context.scene
scene.frame_start = 0
scene.frame_end = frames_total - 1
scene.render.fps = fps

# Keyframe the sampled game pose, looping the stride cycle.
for cycle in range(cycles):
    offset = cycle * len(bone_frames)
    for entry in bone_frames:
        f = offset + entry["frame"]
        if f >= frames_total:
            break
        scene.frame_set(f)
        for name, data in entry["bones"].items():
            pb = armature.pose.bones.get(name)
            if pb is None:
                continue
            pb.rotation_mode = "XYZ"
            pb.rotation_euler = data["r"]
            pb.keyframe_insert("rotation_euler", frame=f)
            if name == "hip":
                pb.location = data["p"]
                pb.keyframe_insert("location", frame=f)

# Lit character material from exported vertex colors (the game's own palette).
for obj in bpy.data.objects:
    if obj.type != "MESH" or not obj.data.materials:
        continue
    mat = bpy.data.materials.new(obj.name + "_lit")
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    out_node = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.78
    layer = next((a.name for a in obj.data.color_attributes), None)
    if layer:
        vc = nodes.new("ShaderNodeVertexColor")
        vc.layer_name = layer
        links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
    links.new(bsdf.outputs["BSDF"], out_node.inputs["Surface"])
    obj.data.materials[0] = mat

# Studio floor + backdrop sky.
bpy.ops.mesh.primitive_circle_add(vertices=48, radius=3.4, fill_type="NGON")
floor = bpy.context.object
floor.name = "StudioFloor"
floor_mat = bpy.data.materials.new("Floor")
floor_mat.use_nodes = True
floor_mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.09, 0.1, 0.12, 1)
floor_mat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.95
floor.data.materials.append(floor_mat)

world = bpy.data.worlds.new("StudioWorld")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.03, 0.04, 0.06, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.55


def area_light(name, loc, energy, color, size=2.5):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.color = color
    data.shape = "DISK"
    data.size = size
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = loc
    direction = Vector((0, 0, 1.0)) - Vector(loc)
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return obj


area_light("Key", (2.6, -2.6, 3.6), 950, (1.0, 0.96, 0.9))
area_light("Rim", (-2.8, 2.2, 2.6), 550, (0.75, 0.85, 1.0))
area_light("Fill", (-1.8, -1.6, 1.4), 220, (1.0, 1.0, 1.0))

# Camera presets, keyframed every few frames.
cam_data = bpy.data.cameras.new("StudioCam")
cam_data.lens = 35
cam = bpy.data.objects.new("StudioCam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
target = Vector((0, 0, 1.02))


def cam_pose(t):
    if preset == "orbit":
        a = math.radians(-90 + 360 * t)
        return Vector((3.6 * math.cos(a), 3.6 * math.sin(a), 1.6)), target
    if preset == "hero":
        k = t * t * (3 - 2 * t)
        return Vector((2.9 - 1.3 * k, -3.7 + 1.5 * k, 1.85 - 0.45 * k)), target
    if preset == "fpv":
        a = math.radians(-90 + 210 * t)
        r = 3.4 - 1.7 * t
        return Vector((r * math.cos(a), r * math.sin(a), 1.2 + 1.1 * t)), target
    # portrait: gentle push on a near-static frame
    k = t
    return Vector((1.7 - 0.35 * k, -2.5 + 0.5 * k, 1.58 - 0.1 * k)), Vector((0, 0, 1.15))


for f in range(0, frames_total, 4):
    t = f / max(1, frames_total - 1)
    loc, look = cam_pose(t)
    cam.location = loc
    cam.rotation_euler = (look - loc).to_track_quat("-Z", "Y").to_euler()
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)

scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = size
scene.render.resolution_y = size
scene.render.resolution_percentage = 100
os.makedirs(out, exist_ok=True)
scene.render.filepath = os.path.join(os.path.abspath(out), "frame_")
bpy.ops.render.render(animation=True)
print("STUDIO rendered", frames_total, "frames to", out)

ffmpeg = shutil.which("ffmpeg")
if ffmpeg:
    mp4 = os.path.abspath(out + ".mp4")
    subprocess.run([ffmpeg, "-y", "-framerate", str(fps), "-i",
                    os.path.join(os.path.abspath(out), "frame_%04d.png"),
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4],
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print("STUDIO mp4:", mp4)
