"""Pictures of the Boss for the main menu, from our own model: a dark figure behind the logo and one for the news banner.

Run after boss.py: blender -b --factory-startup --python scripts/blender/menuart.py [-- --draft]
"""
import math, os, sys
import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "assets", "export")
DRAFT = "--draft" in sys.argv
bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, "assets", "blender", "scenes", "boss.blend"))
scene = bpy.context.scene
for o in list(scene.objects):
    if o.type in ("LIGHT", "CAMERA") or o.name == "GEO_boss_LOD1":
        bpy.data.objects.remove(o)
rig = bpy.data.objects["RIG_boss"]
scene.render.engine = "CYCLES"
scene.cycles.samples, scene.cycles.use_denoising = (12 if DRAFT else 96), True
scene.render.film_transparent = True
scene.view_settings.view_transform = "AgX"
scene.render.image_settings.file_format, scene.render.image_settings.color_mode = "PNG", "RGBA"
world = bpy.data.worlds.new("Dark")
scene.world = world
world.use_nodes = True
back = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
cam = scene.camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
scene.collection.objects.link(cam)
P = lambda x, y, z: Vector((x, -z, y))  # game axes to Blender


def pose(name, frame):
    rig.animation_data_create()
    for t in rig.animation_data.nla_tracks:
        t.mute = True
    a = rig.animation_data.action = bpy.data.actions[name]
    if a.slots:
        rig.animation_data.action_slot = a.slots[0]
    scene.frame_set(frame)


def shot(name, size, eye, target, lens, lights, ambient, glow):
    for o in [o for o in scene.objects if o.type == "LIGHT"]:
        bpy.data.objects.remove(o)
    for pos, watts, size_, colour in lights:
        l = bpy.data.lights.new("rim", "AREA")
        l.energy, l.size, l.color = watts, size_, colour
        o = bpy.data.objects.new("rim", l)
        o.location = P(*pos)
        o.rotation_euler = (P(0, 1.6, 0) - o.location).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(o)
    back.inputs[0].default_value, back.inputs[1].default_value = (*ambient, 1), 1
    for m in bpy.data.materials:
        for n in (m.node_tree.nodes if m.node_tree else []):
            if n.type == "BSDF_PRINCIPLED" and n.inputs["Emission Strength"].default_value > 0:
                n.inputs["Emission Strength"].default_value = glow
    cam.location = P(*eye)
    cam.rotation_euler = (P(*target) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.filepath = os.path.join(OUT, name + ".png")
    bpy.ops.render.render(write_still=True)


BLUE, RED, VIOLET = (0.15, 0.55, 1.0), (1.0, 0.08, 0.10), (0.5, 0.12, 1.0)
pose("roar", 14)
shot("menu_boss_logo", (720, 560), (0.9, 2.0, 4.2), (0.0, 1.72, 0.1), 62, [((-2.4, 3.2, -2.2), 420, 0.8, BLUE), ((2.6, 3.0, -2.0), 300, 0.8, BLUE)], (0.004, 0.008, 0.018), 3.2)
pose("roar", 30)
shot("menu_boss_event", (960, 720), (1.5, 1.3, 4.5), (0.22, 1.62, 0.1), 52, [((-2.6, 2.6, -1.8), 700, 0.8, VIOLET), ((2.6, 3.0, -1.6), 520, 0.7, RED), ((1.8, 0.4, 2.4), 22, 1.2, VIOLET)], (0.016, 0.006, 0.03), 3.4)
print("ART OK")
