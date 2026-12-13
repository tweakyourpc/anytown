# Rebuild a distilled district in Blender and render a camera shot.
#
#   blender -b --factory-startup -P scripts/blender-distill.py -- \
#       renders/district-anytown.json --shot maindolly --out renders/shot-main
#
# Game coords are x east / z south; Blender gets x east / y north / z up.
# Shots: orbit (high spiral over the district center), maindolly (low tracking
# along the main street), monument (orbit a named place, default Washington
# Monument). Renders a PNG sequence and encodes MP4 when ffmpeg is present.
# Designed for legion's GPU Blender; runs anywhere Blender does.

import bpy
import json
import math
import os
import shutil
import subprocess
import sys
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1 :]
scene_path = argv[0]


def opt(name, default):
    return argv[argv.index(name) + 1] if name in argv else default


shot = opt("--shot", "orbit")
out = opt("--out", "renders/shot")
frames_total = int(opt("--frames", 144))
fps = int(opt("--fps", 24))
width, height = (int(v) for v in opt("--size", "1280x720").split("x"))
target_name = opt("--target", "Washington Monument")

data = json.load(open(scene_path))
H = data["heights"]
hx0, hz0, step, rows = H["x0"], H["z0"], H["step"], H["rows"]


def ground_h(x, z):
    i = (x - hx0) / step
    j = (z - hz0) / step
    i0, j0 = int(math.floor(i)), int(math.floor(j))
    i0 = max(0, min(len(rows[0]) - 2, i0))
    j0 = max(0, min(len(rows) - 2, j0))
    u, v = i - i0, j - j0
    return (rows[j0][i0] * (1 - u) * (1 - v) + rows[j0][i0 + 1] * u * (1 - v)
            + rows[j0 + 1][i0] * (1 - u) * v + rows[j0 + 1][i0 + 1] * u * v)


def B(x, z, y=0.0):
    return (x, -z, y)


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    for block in (bpy.data.meshes, bpy.data.curves, bpy.data.cameras, bpy.data.lights):
        for item in list(block):
            block.remove(item)


def mesh_obj(name, verts, faces, mat):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if mat:
        me.materials.append(mat)
    return ob


def principal(name, color, roughness=0.9):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


def hexcol(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


clear_scene()
scene = bpy.context.scene

# Ground from the height grid.
verts, faces = [], []
for j, row in enumerate(rows):
    for i, h in enumerate(row):
        verts.append(B(hx0 + i * step, hz0 + j * step, h - 0.05))
W = len(rows[0])
for j in range(len(rows) - 1):
    for i in range(W - 1):
        a = j * W + i
        faces.append((a, a + 1, a + 1 + W, a + W))
ground = mesh_obj("Ground", verts, faces, principal("GroundMat", hexcol("#7d8457"), 1))
for p in ground.data.polygons:
    p.use_smooth = True

# Roads as ribbons following the ground.
rv, rf = [], []
for r in data["roads"]:
    (ax, az), (bx, bz) = r["a"], r["b"]
    dx, dz = bx - ax, bz - az
    ln = math.hypot(dx, dz)
    if ln < 0.01:
        continue
    px, pz = -dz / ln * r["width"] / 2, dx / ln * r["width"] / 2
    base = len(rv)
    for (x, z) in ((ax - px, az - pz), (ax + px, az + pz), (bx + px, bz + pz), (bx - px, bz - pz)):
        rv.append(B(x, z, ground_h(x, z) + 0.04))
    rf.append((base, base + 1, base + 2, base + 3))
mesh_obj("Roads", rv, rf, principal("RoadMat", hexcol("#3d4046"), 0.95))

# Buildings as prisms with vertex colors.
bv, bf, bc = [], [], []
for b in data["buildings"]:
    pts = b["points"]
    if len(pts) < 3:
        continue
    cx = sum(p[0] for p in pts) / len(pts)
    cz = sum(p[1] for p in pts) / len(pts)
    gy = ground_h(cx, cz) - 0.15
    col = hexcol(b.get("color") or "#b8a888")
    base = len(bv)
    for (x, z) in pts:
        bv.append(B(x, z, gy))
    for (x, z) in pts:
        bv.append(B(x, z, gy + b["height"]))
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bf.append((base + i, base + j, base + n + j, base + n + i))
    for i in range(1, n - 1):
        bf.append((base + n, base + n + i + 1, base + n + i))
    bc.extend([col] * (2 * n))
buildings = mesh_obj("Buildings", bv, bf, None)
bmat = bpy.data.materials.new("BuildingsMat")
bmat.use_nodes = True
bsdf = bmat.node_tree.nodes["Principled BSDF"]
bsdf.inputs["Roughness"].default_value = 0.85
vc = bmat.node_tree.nodes.new("ShaderNodeVertexColor")
bmat.node_tree.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
buildings.data.materials.append(bmat)
layer = buildings.data.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="POINT")
for i, c in enumerate(bc):
    layer.data[i].color = (*c, 1)

# Trees as merged cones.
tv, tf = [], []
for t in data["trees"]:
    x, z, h = t["x"], t["z"], t["h"]
    gy = ground_h(x, z)
    base = len(tv)
    tv.append(B(x, z, gy + h))
    ring = 6
    for i in range(ring):
        a = i / ring * math.tau
        tv.append(B(x + math.cos(a) * h * 0.22, z + math.sin(a) * h * 0.22, gy + h * 0.35))
    for i in range(ring):
        tf.append((base, base + 1 + i, base + 1 + (i + 1) % ring))
mesh_obj("Trees", tv, tf, principal("TreeMat", hexcol("#4d6338"), 1))

# Dusk lighting: low warm sun + cool sky fill.
world = bpy.data.worlds.new("Sky")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs[0].default_value = (0.16, 0.2, 0.3, 1)
bg.inputs[1].default_value = 0.55
sun_data = bpy.data.lights.new("Sun", "SUN")
sun_data.energy = 3.2
sun_data.color = (1.0, 0.72, 0.45)
sun_data.angle = 0.06
sun = bpy.data.objects.new("Sun", sun_data)
scene.collection.objects.link(sun)
sun.rotation_euler = (math.radians(68), 0, math.radians(-115))

# Camera shots (positions given in game coords, converted).
def find_place(name):
    for p in data.get("places", []):
        if name.lower() in p["name"].lower():
            return p["x"], p["z"]
    return 0, 0


def cam_path(t):
    if shot == "monument":
        cx, cz = find_place(target_name)
        a = math.radians(-90 + 300 * t)
        r = 190 - 90 * t
        return (cx + r * math.cos(a), cz + r * math.sin(a), 78 - 42 * t), (cx, cz, 55)
    if shot == "maindolly":
        # Low track eastward along Main Street (z=0) in Anytown-like districts:
        # start west, dolly east, eye-level looking slightly ahead/down-street.
        x = -70 + 130 * t
        return (x, 9, 2.2), (x + 26, 0, 3.2)
    # orbit: high spiral over district center, descending
    b = data["bounds"]
    cx, cz = (b["x0"] + b["x1"]) / 2, (b["z0"] + b["z1"]) / 2
    a = math.radians(-90 + 220 * t)
    r = 330 - 170 * t
    return (cx + r * math.cos(a), cz + r * math.sin(a), 150 - 95 * t), (cx, cz, 8)


cam_data = bpy.data.cameras.new("ShotCam")
cam_data.lens = 35
cam = bpy.data.objects.new("ShotCam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
for f in range(0, frames_total, 4):
    t = f / max(1, frames_total - 1)
    (gx, gz, alt), (tx, tz, talt) = cam_path(t)
    loc = Vector(B(gx, gz, ground_h(gx, gz) + alt))
    look = Vector(B(tx, tz, ground_h(tx, tz) + talt))
    cam.location = loc
    cam.rotation_euler = (look - loc).to_track_quat("-Z", "Y").to_euler()
    cam.keyframe_insert("location", frame=f)
    cam.keyframe_insert("rotation_euler", frame=f)

scene.frame_start = 0
scene.frame_end = frames_total - 1
scene.render.fps = fps
try:
    scene.render.engine = "BLENDER_EEVEE_NEXT"
except TypeError:
    scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = width
scene.render.resolution_y = height
scene.render.resolution_percentage = 100
os.makedirs(out, exist_ok=True)
scene.render.filepath = os.path.join(os.path.abspath(out), "frame_")
bpy.ops.render.render(animation=True)
print("DISTILL rendered", shot, frames_total, "frames to", out)

ffmpeg = shutil.which("ffmpeg")
if ffmpeg:
    mp4 = os.path.abspath(out + ".mp4")
    subprocess.run([ffmpeg, "-y", "-framerate", str(fps), "-i",
                    os.path.join(os.path.abspath(out), "frame_%04d.png"),
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4],
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print("DISTILL mp4:", mp4)
