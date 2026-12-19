# Export the Lincoln Memorial .blend (legion: ~/Projects/anytown-lincoln-memorial)
# to two decimated GLBs for Anytown's packed-model pipeline (scripts/sculta-models.mjs).
#
#   ~/opt/blender-5.3.0-linux-x64/blender -b lincoln_memorial.blend \
#       -P scripts/export-lincoln.py -- --split arch --out sculta/build/lincoln-arch.glb
#   ... --split statue --out sculta/build/lincoln-statue.glb
#
# FONT inscription objects, Site, cameras and lights are dropped: inscriptions and
# murals become canvas panels in src/props.js (drawLincoln). Procedural node
# materials are flattened to one Principled base colour per material name;
# scripts/sculta-models.mjs maps names to Anytown shader kinds.
import bpy
import sys
import os

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
split = argv[argv.index("--split") + 1] if "--split" in argv else "arch"
out_path = os.path.abspath(argv[argv.index("--out") + 1]) if "--out" in argv else "lincoln.glb"

# sRGB hex per source material name (substring match, first hit wins).
COLORS = [
    ("Amber Marble Skylight", "#e09a35", 0.0),
    ("Mural:", "#8a7a5c", 0.0),
    ("Mural Frame", "#7a6438", 0.6),
    ("Bronze", "#6b4e33", 0.85),
    ("Pedestal Gilt", "#b28c4f", 0.85),
    ("Georgia Marble", "#e6dfd0", 0.0),
    ("Yule Marble (interior", "#e2dccb", 0.0),
    ("Yule Marble (cella", "#d5cdb4", 0.0),
    ("Yule Marble (exterior", "#ded8c6", 0.0),
    ("Yule Marble Paving", "#d8d2c0", 0.0),
    ("Indiana Limestone (N/S", "#d3c4a8", 0.0),
    ("Indiana Limestone (W/E", "#d3c4a8", 0.0),
    ("Indiana Limestone (dressed", "#d3c4a8", 0.0),
    ("Indiana Limestone (trim", "#c9b895", 0.0),
    ("Floor: Pink Tennessee", "#caa48f", 0.0),
    ("Floor: Rose", "#b98a76", 0.0),
    ("Floor: Cream", "#e9dfc9", 0.0),
    ("Pink Tennessee", "#c49a86", 0.0),
    ("Pink Marble", "#c49a86", 0.0),
    ("Plinth Marble", "#cfc8b2", 0.0),
    ("Carved Marble", "#d8d0ba", 0.0),
    ("Frieze Letters", "#8a7c62", 0.0),
    ("Granite", "#9d978a", 0.0),
    ("Terrace Paving", "#b3aa97", 0.0),
    ("Stair Granite", "#a89f8d", 0.0),
    ("Lawn", "#77804e", 0.0),
    ("Foliage", "#5f7440", 0.0),
    ("Bark", "#5e4533", 0.0),
]


def srgb(hexcol):
    return tuple((int(hexcol[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5))


def flatten_materials():
    for mat in bpy.data.materials:
        hit = next((c for c in COLORS if c[0] in mat.name), None)
        if not hit:
            continue
        mat.use_nodes = True
        bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if not bsdf:
            continue
        r, g, b = srgb(hit[1])
        for inp in bsdf.inputs:
            for link in list(inp.links):
                mat.node_tree.links.remove(link)
        bsdf.inputs["Base Color"].default_value = (r, g, b, 1)
        bsdf.inputs["Metallic"].default_value = hit[2]
        bsdf.inputs["Roughness"].default_value = 0.55
        if "Amber" in mat.name:
            bsdf.inputs["Emission Color"].default_value = (r, g, b, 1)
            bsdf.inputs["Emission Strength"].default_value = 1.2


def ratio_for(obj):
    name = obj.name
    if "Statue_Head" in name:
        return 0.07
    if "Statue_Body" in name:
        return 0.11
    if "Fasces" in name:
        return 0.55
    if "Tripod_Urns" in name:
        return 0.3
    if "Carving" in name:
        return 0.08
    if "Wall_Frame" in name:
        return 0.12
    if "Column_Ionic" in name:
        return 0.20
    if name.startswith("Column_"):
        return 0.18
    if "Attic_Block" in name:
        return 0.45
    tris = sum(len(p.vertices) - 2 for p in obj.data.polygons)
    if tris > 20000:
        return 16000 / tris
    if tris > 8000:
        return 0.5
    return None


_baked = {}


def decimate(obj):
    # Bake once per mesh datablock: the 38 Doric columns share one mesh, so
    # evaluate the decimate through the depsgraph and share the baked mesh.
    if obj.data.name in _baked:
        obj.data = _baked[obj.data.name]
        obj.modifiers.clear()
        return
    ratio = ratio_for(obj)
    if ratio is None or ratio >= 0.99:
        _baked[obj.data.name] = obj.data
        return
    mod = obj.modifiers.new("AnytownDecimate", "DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = max(0.01, ratio)
    dg = bpy.context.evaluated_depsgraph_get()
    baked = bpy.data.meshes.new_from_object(obj.evaluated_get(dg), depsgraph=dg)
    baked.name = obj.data.name + "_anytown"
    obj.modifiers.clear()
    obj.data = baked
    _baked[baked.name.replace("_anytown", "")] = baked


flatten_materials()

keep_collections = {"Statue"} if split == "statue" else {"Exterior", "Interior", "Site"}
# Site dressing Anytown already provides (terrain, trees, hedges): keep only
# the terrace, retaining walls, approach stairs and urns.
drop_site = {"Site_Ground_Plaza", "Trees", "Hedges"}
drop = []
for obj in list(bpy.data.objects):
    colls = {c.name for c in obj.users_collection}
    is_mural = any(s and s.name.startswith("Mural:") for s in obj.data.materials) if obj.type == "MESH" else False
    if obj.type != "MESH" or not (colls & keep_collections) or is_mural or obj.name in drop_site:
        drop.append(obj)
for obj in drop:
    bpy.data.objects.remove(obj, do_unlink=True)

# Flat shading on the Site masonry: smooth normals smear stair treads and
# risers together and the approach flight reads as a dark slot.
for obj in bpy.data.objects:
    if obj.type == "MESH" and "Site" in {c.name for c in obj.users_collection}:
        for poly in obj.data.polygons:
            poly.use_smooth = False

total_before = total_after = 0
for obj in bpy.data.objects:
    if obj.type != "MESH":
        continue
    total_before += sum(len(p.vertices) - 2 for p in obj.data.polygons)
    decimate(obj)
    total_after += sum(len(p.vertices) - 2 for p in obj.data.polygons)

print(f"LINCOLN-EXPORT split={split} tris {total_before} -> {total_after} objects={len(bpy.data.objects)}")
os.makedirs(os.path.dirname(out_path), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=out_path,
    export_format="GLB",
    export_yup=True,
    export_apply=True,
    export_cameras=False,
    export_lights=False,
    export_animations=False,
)
print("LINCOLN-EXPORT wrote", out_path, os.path.getsize(out_path))
