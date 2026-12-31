"""One small card per material, exported with textures. All rooms take their materials from this file, so nothing loads twice."""
import os

ROOM = "materials"
X0, X1, Z0, Z1, H = 0, 1, 0, 1, 3
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, "room.py"), encoding="utf-8").read())
M["fluid"] = material("fluid", "murk", glow=1.0, rough=0.9, tint=False)
M["cyan"] = material("cyan", None, (0.12, 0.55, 1.0), glow=1.0, tint=False)  # menu.py
M["violet"] = material("violet", None, (0.42, 0.16, 1.0), glow=1.0, tint=False)
for i, name in enumerate(M):
    solid.card(name, (i, 0, 0), (0.1, 0, 0), (0, 0.1, 0))
solid.build(STATIC, M)
bpy.ops.export_scene.gltf(filepath=os.path.join(RAW, "materials.glb"), export_format="GLB", export_yup=True, export_cameras=False, export_lights=False,
                          export_animations=False, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_image_format="AUTO", export_tangents=False)
print("EXPORT OK", os.path.getsize(os.path.join(RAW, "materials.glb")))
