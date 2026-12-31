"""Everything that generated rooms share: materials, wall modules, doors, lamps, furniture.

Runs in the namespace of a room script, which first sets ROOM (file name) and X0, X1, Z0, Z1, H (inside of the room).
Static geometry goes into `solid`, paint and signs into `decals`, light sources into `glowing`.
"""
import bpy, math, os, random, sys, json
import numpy as np
from mathutils import Vector

sys.path.insert(0, HERE)
from kit import Model

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
TEX = os.path.join(ROOT, "assets", "textures")
RAW = os.path.join(ROOT, "assets", "export")
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default):
    return type(default)(ARGS[ARGS.index(name) + 1]) if name in ARGS else default


rnd = random.Random(3)

# Linear colours. The palette is cold and dark; orange marks danger and red marks emergency equipment.
LOWER, UPPER, RIB = (0.115, 0.15, 0.175), (0.33, 0.375, 0.385), (0.05, 0.06, 0.07)
ORANGE, RED, YELLOW, WHITE = (0.62, 0.17, 0.025), (0.42, 0.03, 0.02), (0.68, 0.36, 0.03), (0.62, 0.64, 0.62)
DARK, STEEL, GUN = (0.10, 0.11, 0.12), (0.62, 0.64, 0.66), (0.28, 0.30, 0.32)
COPPER = (0.55, 0.26, 0.13)
# A room may change LOWER, UPPER, ACCENT and PANEL (material of the upper panels) after running this file.
ACCENT, PANEL = ORANGE, "paint"

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def collection(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c


STATIC, LIVE, LIGHT_ON, LIGHT_OFF, MARK = (collection(n) for n in ("Static (light mapped)", "Moving and glowing", "Lights: power on", "Lights: power off", "Sockets"))


# ---------------------------------------------------------------- materials
def image(name, data):
    im = bpy.data.images.load(os.path.join(TEX, name + ".png"), check_existing=True)
    im.colorspace_settings.name = "Non-Color" if data else "sRGB"
    return im


def material(name, tex=None, color=(1, 1, 1), rough=0.6, metal=0.0, glow=0.0, alpha=None, tint=True, normal=1.0):
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal

    def node(kind, **kw):
        n = nt.nodes.new(kind)
        for k, v in kw.items():
            setattr(n, k, v)
        return n
    if tint and not glow:
        mix = node("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
        mix.inputs["Factor"].default_value = 1
        a, b = [s for s in mix.inputs if s.type == "RGBA"]
        a.default_value = (*color, 1)
        nt.links.new(node("ShaderNodeVertexColor", layer_name="Tint").outputs["Color"], b)
        nt.links.new([s for s in mix.outputs if s.type == "RGBA"][0], bsdf.inputs["Base Color"])
        if tex:
            nt.links.new(node("ShaderNodeTexImage", image=image(tex + "_base", False)).outputs["Color"], a)
    if tex and not glow and alpha is None:
        sep = node("ShaderNodeSeparateColor")
        nt.links.new(node("ShaderNodeTexImage", image=image(tex + "_orm", True)).outputs["Color"], sep.inputs["Color"])
        nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
        nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])
        nm = node("ShaderNodeNormalMap", uv_map="UVMap")
        nm.inputs["Strength"].default_value = normal
        nt.links.new(node("ShaderNodeTexImage", image=image(tex + "_normal", True)).outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    if glow:
        bsdf.inputs["Emission Color"].default_value = (*color, 1)
        bsdf.inputs["Emission Strength"].default_value = glow
        if tex:
            t = node("ShaderNodeTexImage", image=image(tex, False))
            nt.links.new(t.outputs["Color"], bsdf.inputs["Emission Color"])
            bsdf.inputs["Base Color"].default_value = (0.01, 0.012, 0.014, 1)
    if alpha is not None:
        if tex:
            t = node("ShaderNodeTexImage", image=image(tex, False))
            nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
            nt.links.new(t.outputs["Alpha"], bsdf.inputs["Alpha"])
        else:
            bsdf.inputs["Alpha"].default_value = alpha
        m.surface_render_method = "BLENDED"
    m.use_backface_culling = True  # exported as single-sided
    return m


M = {
    "paint": material("paint", "paint"), "metal": material("metal", "metal"), "floor": material("floor", "floor"),
    "tread": material("tread", "tread"), "concrete": material("concrete", "concrete"),
    "carpet": material("carpet", "carpet"), "wood": material("wood", "wood"),
    "rubber": material("rubber", None, rough=0.72),
    "decal": material("decal", "decals", alpha=1, rough=0.6, tint=False),
    "sign": material("sign", "signs", alpha=1, rough=0.6, tint=False),
    "screen": material("screen", "screens", glow=1.0, rough=0.2, tint=False),
    "lamp": material("lamp", None, (0.80, 0.92, 1.0), glow=1.0, tint=False),
    "amber": material("amber", None, (1.0, 0.36, 0.06), glow=1.0, tint=False),
    "emergency": material("emergency", None, (1.0, 0.07, 0.03), glow=1.0, tint=False),
    "led": material("led", None, (0.25, 0.9, 0.55), glow=1.0, tint=False),
    "teal": material("teal", None, (0.10, 0.85, 0.72), glow=1.0, tint=False),
    "glass": material("glass", None, (0.05, 0.2, 0.18), rough=0.06, alpha=0.2, tint=False),
    "flesh": material("flesh", None, (0.16, 0.10, 0.09), rough=0.35, tint=False),
}

# Lit by the light map. Glowing materials, paint and glass are not.
LIT = ("metal", "paint", "tread", "floor", "concrete", "rubber", "carpet", "wood")

solid, decals, glowing = Model(f"GEO_{ROOM}", 5), Model("GEO_decals", 6), Model("GEO_glow", 7)


def lamp_light(coll, name, pos, size, power, color, down=True, kind="AREA", rot=None):
    d = bpy.data.lights.new(name, kind)
    d.energy, d.color = power, color
    if kind == "AREA":
        d.shape, d.size, d.size_y = "RECTANGLE", *size
    else:
        d.shadow_soft_size = size[0]
    o = bpy.data.objects.new(name, d)
    o.location = (pos[0], -pos[2], pos[1])
    if rot:
        o.rotation_euler = rot
    coll.objects.link(o)


def socket(name, pos, **props):
    o = bpy.data.objects.new("SOCKET_" + name, None)
    o.location = (pos[0], -pos[2], pos[1])
    o.empty_display_size = 0.2
    for k, v in props.items():
        o[k] = v
    MARK.objects.link(o)


# ---------------------------------------------------------------- walls
class Wall:
    """Coordinates along a wall: s runs along it, h is height, d is distance from its face into the room."""

    def __init__(self, side):
        self.side = side

    def p(self, s, h, d):
        return {"N": (s, h, Z1 - d), "S": (s, h, Z0 + d), "W": (X0 + d, h, s), "E": (X1 - d, h, s)}[self.side]

    def box(self, mat, s0, h0, d0, s1, h1, d1, tint=(1, 1, 1), bevel=0.01, hide=True, turn=False):
        back = {"N": "Z", "S": "z", "W": "x", "E": "X"}[self.side] if hide else ""
        solid.box(mat, *self.p(s0, h0, d0), *self.p(s1, h1, d1), tint, bevel, back, turn)

    def rod(self, mat, a, b, r, seg=8, tint=(1, 1, 1), **kw):
        solid.rod(mat, self.p(*a), self.p(*b), r, seg, tint, **kw)

    def pipe(self, mat, pts, r, seg=8, tint=(1, 1, 1), **kw):
        solid.pipe(mat, [self.p(*q) for q in pts], r, seg, tint, **kw)

    def card(self, model, mat, s, h, d, w, t, uv, tint=(1, 1, 1)):
        o, n = Vector(self.p(0, 0, 0)), Vector(self.p(0, 0, 1)) - Vector(self.p(0, 0, 0))
        right = Vector((0, 1, 0)).cross(n)
        model.card(mat, self.p(s, h, d), right * w / 2, (0, t / 2, 0), uv, tint)

    def bolts(self, pts, d, r=0.014):
        for s, h in pts:
            self.rod("metal", (s, h, d), (s, h, d + 0.009), r, 6, GUN)


def at(x, y, w, h, size=(1024, 1024)):
    """Atlas pixels to UV."""
    return (x / size[0], 1 - (y + h) / size[1], (x + w) / size[0], 1 - y / size[1])


SIGN = {
    "volt": (at(8, 140, 330, 240), 0.55, 0.40), "contain": (at(348, 140, 330, 240), 0.62, 0.45),
    "exit": (at(688, 140, 328, 114), 0.75, 0.26), "room": (at(688, 264, 328, 116), 0.95, 0.336),
    "memo": (at(700, 392, 150, 200), 0.21, 0.28), "sketch": (at(860, 392, 150, 200), 0.21, 0.28),
}
# Second atlas, for the rooms outside the laboratory. The fourth value names its material.
SIGN |= {n: (at(8 + 340 * (i % 3), 6 + 122 * (i // 3), 328, 116), 0.95, 0.336, "sign") for i, n in enumerate(["lobby", "office", "meeting", "server", "storage", "corridor"])}
SIGN |= {n: (at(8 + 508 * (i % 2), 252 + 124 * (i // 2), 500, 118), 1.9, 0.448, "sign") for i, n in enumerate(["west1", "east1", "west2", "east2"])}
SIGN |= {"poster1": (at(8, 502, 240, 330), 0.72, 0.99, "sign"), "poster2": (at(256, 502, 240, 330), 0.72, 0.99, "sign"), "poster3": (at(504, 502, 240, 330), 0.72, 0.99, "sign"),
         "sealed": (at(752, 502, 264, 160), 0.9, 0.545, "sign"), "lift": (at(752, 670, 264, 160), 0.66, 0.4, "sign"),
         "b2": (at(8, 840, 260, 180), 1.9, 1.32, "sign"), "claws": (at(280, 840, 340, 180), 1.5, 0.79, "sign"), "stain": (at(632, 840, 384, 180), 2.4, 1.12, "sign")}
# Rooms added after the atlas was full: their plates carry real letters.
NAMES = {"hall": "HÀNH LANG ĐÔNG", "canteen": "CĂNG TIN", "generator": "PHÒNG MÁY PHÁT", "security": "PHÒNG AN NINH", "containment": "PHÒNG NHỐT BOSS"}
TAGS = {n: at(8 + 341 * (i % 3), 760 + 78 * (i // 3), 320, 66) for i, n in enumerate(["stop", "a1", "a2", "air", "water", "fluid"])}


def screen_uv(i):
    return at(256 * (i % 4) + 2, 256 * (i // 4) + 2, 252, 252, (1024, 512))


def wall_screen(w, s, h, i, wide=0.9, d=0.06):
    w.box("paint", s - wide / 2 - 0.05, h - 0.36, 0.03, s + wide / 2 + 0.05, h + 0.36, d + 0.02, RIB, 0.015)
    w.card(glowing, "screen", s, h, d + 0.022, wide, 0.62, screen_uv(i))
    w.box("metal", s - 0.12, h - 0.44, 0.03, s + 0.12, h - 0.37, 0.07, GUN)


def vent(w, s, h, wide, tall):
    w.box("metal", s - wide / 2, h - tall / 2, 0.02, s + wide / 2, h + tall / 2, 0.055, GUN, 0.012)
    w.box("rubber", s - wide / 2 + 0.05, h - tall / 2 + 0.05, 0.05, s + wide / 2 - 0.05, h + tall / 2 - 0.05, 0.058, (0.006, 0.007, 0.008), 0)
    n = int((tall - 0.12) / 0.07)
    for i in range(n):
        y = h - tall / 2 + 0.09 + i * 0.07
        w.box("metal", s - wide / 2 + 0.05, y, 0.055, s + wide / 2 - 0.05, y + 0.022, 0.085, GUN, 0.004)


def window(w, a, b, lit):
    """There is no daylight down here: a light box behind a blind plays the part of a window."""
    for s0, h0, s1, h1 in ((a, 1.74, b, 1.82), (a, 2.92, b, 3.0), (a, 1.82, a + 0.08, 2.92), (b - 0.08, 1.82, b, 2.92)):
        w.box("metal", s0, h0, 0, s1, h1, 0.09, GUN, 0.01)
    if lit:
        w.card(glowing, "lamp", (a + b) / 2, 2.37, 0.02, b - a - 0.16, 1.1, (0, 0, 1, 1))
        lamp_light(LIGHT_ON, "window", w.p((a + b) / 2, 2.37, 0.5), (0.5,), 16, (0.72, 0.88, 1.0), kind="POINT")
    else:
        w.box("rubber", a + 0.08, 1.82, 0, b - 0.08, 2.92, 0.02, (0.008, 0.011, 0.014), 0)
    fallen = rnd.randrange(4, 14)
    for i in range(18):
        h = 1.86 + i * 0.06
        sag = 0.0 if i != fallen or lit else 0.05
        w.box("metal", a + 0.09, h - sag, 0.035, b - 0.09, h + 0.036 - sag, 0.05, (0.34, 0.35, 0.36), 0.003)
    for s in (a + 0.35, b - 0.35):
        w.box("rubber", s - 0.006, 1.83, 0.05, s + 0.006, 2.92, 0.054, (0.02, 0.02, 0.022), 0)


def bay(w, s0, s1, kind, low=True):
    """One wall module between two ribs."""
    a, b, m = s0 + 0.10, s1 - 0.10, (s0 + s1) / 2
    shade = rnd.uniform(0.86, 1.1)
    dark, up = tuple(c * shade for c in LOWER), tuple(c * shade for c in UPPER)
    if low:
        w.box("paint", a, 0.32, 0, b, 1.40, 0.045, dark, 0.016)
        w.bolts([(x, y) for x in (a + 0.07, b - 0.07) for y in (0.40, 1.32)], 0.045)
        if b - a > 1.5:  # raised stiffener
            w.box("paint", a + 0.18, 0.46, 0.04, b - 0.18, 1.26, 0.062, tuple(c * 0.86 for c in dark), 0.012)
    if kind == "hatch":
        w.box("metal", m - 0.42, 1.80, 0, m + 0.42, 2.95, 0.05, GUN, 0.015)
        w.box("paint", m - 0.36, 1.86, 0.04, m + 0.36, 2.89, 0.085, ORANGE, 0.02)
        for y in (2.05, 2.70):
            w.rod("metal", (m - 0.38, y - 0.07, 0.085), (m - 0.38, y + 0.07, 0.085), 0.02, 8, STEEL)
        w.rod("metal", (m + 0.24, 2.25, 0.12), (m + 0.24, 2.5, 0.12), 0.014, 8, STEEL)
        for y in (2.25, 2.5):
            w.rod("metal", (m + 0.24, y, 0.08), (m + 0.24, y, 0.125), 0.012, 6, STEEL)
        for x in ((a, m - 0.46), (m + 0.46, b)):
            if x[1] - x[0] > 0.1:
                w.box("paint", x[0], 1.74, 0, x[1], 3.0, 0.045, up, 0.016)
    elif kind == "pipes":
        w.box("concrete", a, 1.74, 0, b, 3.0, 0.012, (0.55, 0.55, 0.55), 0)
        n = 5
        for i in range(n):
            x = a + 0.2 + i * (b - a - 0.4) / (n - 1)
            r = (0.05, 0.032, 0.032, 0.06, 0.028)[i]
            c = (GUN, COPPER, COPPER, ORANGE, STEEL)[i]
            w.pipe("paint" if i == 3 else "metal", [(x, 1.6, 0.075), (x, min(5.35, H - 0.02), 0.075)], r, 8, c, flange=1.1)
            for y in (1.95, 2.8):
                w.box("metal", x - r - 0.03, y - 0.02, 0.01, x + r + 0.03, y + 0.02, 0.035, GUN, 0.003)
        x = a + 0.2 + 3 * (b - a - 0.4) / 4  # hand wheel
        o, n3 = Vector(w.p(x, 2.35, 0.14)), Vector(w.p(0, 0, 1)) - Vector(w.p(0, 0, 0))
        e1, e2 = Vector((0, 1, 0)), n3.cross(Vector((0, 1, 0)))
        ring = [o + (e1 * math.cos(t) + e2 * math.sin(t)) * 0.12 for t in [math.tau * i / 12 for i in range(13)]]
        solid.pipe("paint", ring, 0.012, 6, RED, bend=0.01, steps=1)
        for t in range(3):
            q = (e1 * math.cos(t * math.tau / 3) + e2 * math.sin(t * math.tau / 3)) * 0.12
            solid.rod("paint", o, o + q, 0.008, 5, RED)
        solid.rod("metal", o - n3 * 0.06, o + n3 * 0.015, 0.02, 8, STEEL)
    elif kind in ("window", "windowDark"):
        window(w, a, b, kind == "window")
    else:
        if b - a > 1.7:
            w.box(PANEL, a, 1.74, 0, m - 0.006, 3.0, 0.045, up, 0.016)
            w.box(PANEL, m + 0.006, 1.74, 0, b, 3.0, 0.045, up, 0.016)
        else:
            w.box(PANEL, a, 1.74, 0, b, 3.0, 0.045, up, 0.016)
        w.bolts([(x, y) for x in (a + 0.07, b - 0.07) for y in (1.82, 2.92)], 0.045)
        if kind == "vent":
            vent(w, m, 2.4, min(1.2, b - a - 0.3), 0.7)
        elif isinstance(kind, int):
            wall_screen(w, m, 2.3, kind)
        elif kind in SIGN:
            uv, sw, sh, *mat = SIGN[kind]
            w.box("metal", m - sw / 2 - 0.02, 2.4 - sh / 2 - 0.02, 0.04, m + sw / 2 + 0.02, 2.4 + sh / 2 + 0.02, 0.056, GUN, 0.004)
            w.card(decals, *(mat or ["decal"]), m, 2.4, 0.0585, sw, sh, uv)


def wall(side, s0, s1, kinds, tall=True):
    """A stretch of wall between two openings."""
    w = Wall(side)
    n = len(kinds)
    w.box("concrete", s0, 0, -0.02, s1, H, 0.006, (0.42, 0.44, 0.47), 0)
    w.box("rubber", s0, 0, 0, s1, 0.13, 0.085, (0.012, 0.013, 0.015), 0.01)
    w.box("metal", s0, 0.13, 0, s1, 0.29, 0.07, DARK, 0.015)
    w.box("metal", s0, 1.45, 0, s1, 1.60, 0.075, GUN, 0.012)
    w.box("paint", s0, 1.625, 0, s1, 1.67, 0.055, ACCENT, 0.006)
    w.box("metal", s0, 3.06, 0, s1, 3.12, 0.15, DARK, 0.008)  # cable tray
    w.box("metal", s0, 3.12, 0.135, s1, 3.2, 0.15, DARK, 0.004)
    for i, (h, d, r) in enumerate(((3.15, 0.03, 0.022), (3.145, 0.075, 0.017), (3.15, 0.112, 0.02), (3.185, 0.055, 0.015))):
        w.pipe("rubber", [(s0, h, d)] + [(s0 + (s1 - s0) * t, h + rnd.uniform(-0.006, 0.01), d) for t in (0.3, 0.65)] + [(s1, h, d)], r, 6,
               ((0.012, 0.012, 0.014), (0.10, 0.012, 0.01), (0.012, 0.012, 0.014), (0.10, 0.055, 0.008))[i], bend=0.02, steps=1)
    step = (s1 - s0) / n
    for i, k in enumerate(kinds):
        bay(w, s0 + i * step, s0 + (i + 1) * step, k)
        if tall:
            a, b = s0 + i * step + 0.12, s0 + (i + 1) * step - 0.12
            w.box("paint", a, 3.42, 0, b, 5.02, 0.04, tuple(c * rnd.uniform(0.5, 0.62) for c in UPPER), 0.02)
            w.box("metal", a, 5.10, 0, b, 5.22, 0.09, DARK, 0.015)
    for i in range(n + 1):
        s = min(max(s0 + i * step, s0 + 0.085), s1 - 0.085)
        w.box("paint", s - 0.085, 0, 0, s + 0.085, H, 0.10, RIB, 0.02)
        w.box("metal", s - 0.045, 0.32, 0.09, s + 0.045, min(4.6, H - 0.02), 0.135, DARK, 0.012)
        w.box("metal", s - 0.11, 0, 0, s + 0.11, 0.32, 0.15, DARK, 0.025)
        w.bolts([(s - 0.065, 0.24), (s + 0.065, 0.24)], 0.15)
        if tall:
            w.box("metal", s - 0.14, 5.0, 0, s + 0.14, H, 0.30, DARK, 0.03)


def door(side, a, b, sign, wall_t=0.3, inner="exit", half=False):
    """Heavy frame around an opening. The passage itself keeps its full width. `sign` hangs outside, `inner` inside.
    `half`: the room on the other side builds its own half, so each half has the light of its room."""
    w = Wall(side)
    out = 0.09 - wall_t / 2 if half else -wall_t
    for s, o in ((a, -1), (b, 1)):
        w.box("paint", s - o * 0.015, 0, out - 0.09, s + o * 0.24, 3.5, 0.17, RIB, 0.03, hide=False)
        w.box("metal", s + o * 0.05, 0.25, out - 0.12, s + o * 0.19, 2.6, 0.20, GUN, 0.02, hide=False)
        for d, back in ((0.203, False), (out - 0.123, True))[:1 if half else 2]:
            for y in range(3):  # hazard band, bent to an upright strip
                c = Vector(w.p(s + o * 0.12, 0.62 + y * 0.42, d))
                n = (Vector(w.p(0, 0, 1)) - Vector(w.p(0, 0, 0))) * (-1 if back else 1)
                decals.card("decal", c, (0, 0.21, 0), n.cross(Vector((0, 1, 0))) * 0.05, (0.004, 0.88, 0.504, 0.998))
        # Slot of the open door leaf.
        w.box("metal", s - o * 0.02, 0.02, -wall_t / 2 - (0 if half else 0.05), s + o * 0.02, 2.7, -wall_t / 2 + 0.05, STEEL, 0.004, hide=False)
    w.box("paint", a - 0.24, 2.72, out - 0.09, b + 0.24, 3.5, 0.17, RIB, 0.03, hide=False)
    w.box("metal", a - 0.1, 2.80, out - 0.14, b + 0.1, 2.93, 0.22, GUN, 0.02, hide=False)
    if H > 3.6:
        w.box("concrete", a - 0.24, 3.5, -0.01, b + 0.24, H, 0.0, (0.42, 0.44, 0.47), 0, hide=False)
        w.box("paint", a, 3.62, 0, b, min(5.02, H - 0.05), 0.05, tuple(c * 0.55 for c in UPPER), 0.02)
    w.box("tread", a, 0.0, -wall_t / 2 if half else out - 0.05, b, 0.018, 0.12, (0.6, 0.6, 0.62), 0.006, hide=False)
    for d, back in ((0.223, 1), (out - 0.143, -1))[:1 if half else 2]:
        c = Vector(w.p((a + b) / 2, 2.865, d))
        n = (Vector(w.p(0, 0, 1)) - Vector(w.p(0, 0, 0))) * back
        decals.card("decal", c, Vector((0, 1, 0)).cross(n) * (b - a) / 2, (0, 0.05, 0), (0, 0.88, round((b - a) * 1.3), 0.998))
        name = inner if back == 1 else sign
        c = Vector(w.p((a + b) / 2, 3.2, 0.178 if back == 1 else out - 0.098))
        if name in NAMES:
            size = min(0.17, (b - a - 0.7) / (0.72 * len(NAMES[name])))
            text(solid, "paint", NAMES[name], c, size, Vector((0, 1, 0)).cross(n), (0.75, 0.78, 0.76))
        else:
            uv, sw, sh, *mat = SIGN[name]
            decals.card(*(mat or ["decal"]), c, Vector((0, 1, 0)).cross(n) * sw / 2, (0, sh / 2, 0), uv)
        for s in (a + 0.2, b - 0.2):
            q = w.p(s, 3.2, 0.17 if back == 1 else out - 0.09)
            e = w.p(s, 3.2, 0.21 if back == 1 else out - 0.13)
            solid.rod("metal", q, e, 0.06, 10, GUN)
            glowing.rod("amber", e, w.p(s, 3.2, 0.225 if back == 1 else out - 0.145), 0.045, 10)


def floor_card(x, z, w, d, uv, yaw=0.0, y=0.017):
    """Paint on the floor. At yaw 0 the top of the picture points to -Z."""
    c, s = math.cos(yaw), math.sin(yaw)
    decals.card("decal", (x, y, z), (c * w / 2, 0, -s * w / 2), (-s * d / 2, 0, -c * d / 2), uv)


LINE = (0.0, 1 - 962 / 1024, 1.0, 1 - 932 / 1024)
def cover(x0, z0, x1, z1):
    n = max(1, int(math.dist((x0, z0), (x1, z1)) / 0.9))
    for i in range(n):
        a, b = (Vector((x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t)) for t in ((i + 0.01) / n, (i + 0.99) / n))
        d = (b - a)
        with solid.at(a.x, 0.012, a.z, yaw=math.atan2(d.x, d.z)):
            solid.prism("rubber", [(-0.17, 0), (0.17, 0), (0.09, 0.04), (-0.09, 0.04)], 0, d.length, "z", (0.02, 0.02, 0.022))
            for s in (-0.045, 0.045):
                solid.box("rubber", s - 0.022, 0.036, 0.03, s + 0.022, 0.046, d.length - 0.03, (0.45, 0.22, 0.015), 0.004, "y")


def fixture(on=True):
    solid.box("paint", -1.2, 0.02, -0.15, 1.2, 0.10, 0.15, RIB, 0.02)
    for s in (-1, 1):
        solid.box("paint", -1.2, -0.05, s * 0.15 - 0.012, 1.2, 0.05, s * 0.15 + 0.012, RIB, 0.006)
        solid.box("metal", s * 1.2 - 0.05, -0.06, -0.165, s * 1.2 + 0.05, 0.11, 0.165, GUN, 0.015)
    if on:
        for z in (-0.06, 0.06):
            glowing.rod("lamp", (-1.12, 0.0, z), (1.12, 0.0, z), 0.024, 8, caps=False)
    for i in range(5):
        x = -0.9 + i * 0.45
        solid.box("metal", x - 0.006, -0.055, -0.15, x + 0.006, -0.045, 0.15, GUN, 0)


def bench(cx, cz, h=0.9, w=3.0, d=1.2):
    x0, x1, z0, z1 = cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2
    solid.box("rubber", x0 + 0.05, 0.01, z0 + 0.06, x1 - 0.05, 0.1, z1 - 0.06, (0.012, 0.012, 0.014), 0.005)
    solid.box("paint", x0 + 0.02, 0.1, z0 + 0.03, x1 - 0.02, h - 0.05, z1 - 0.03, LOWER, 0.012)
    solid.box("metal", x0, h - 0.055, z0, x1, h, z1, STEEL, 0.012)
    for side, z in ((1, z1 - 0.03), (-1, z0 + 0.03)):
        for i in range(4):
            a, b = x0 + 0.06 + i * (w - 0.12) / 4 + 0.012, x0 + 0.06 + (i + 1) * (w - 0.12) / 4 - 0.012
            rows = [(0.14, 0.36), (0.375, 0.59), (0.605, 0.82)] if i % 2 == 0 else [(0.14, 0.82)]
            for y0, y1 in rows:
                solid.box("paint", a, y0, z, b, y1, z + side * 0.02, tuple(c * (1.5 if i % 2 else 1.25) for c in LOWER), 0.008)
                solid.rod("metal", ((a + b) / 2 - 0.1, y1 - 0.06, z + side * 0.045), ((a + b) / 2 + 0.1, y1 - 0.06, z + side * 0.045), 0.008, 6, STEEL)


def monitor(x, y, z, yaw, i, w=0.56, t=0.40):
    with solid.at(x, y, z, yaw), glowing.at(x, y, z, yaw):
        solid.box("metal", -0.13, 0, -0.1, 0.13, 0.015, 0.1, GUN, 0.005)
        solid.box("metal", -0.025, 0.01, -0.05, 0.025, 0.26, -0.02, GUN, 0.005)
        solid.box("rubber", -w / 2, 0.16, -0.03, w / 2, 0.16 + t, 0.02, (0.016, 0.017, 0.019), 0.012)
        glowing.card("screen", (0, 0.16 + t / 2, 0.0215), (w / 2 - 0.02, 0, 0), (0, t / 2 - 0.02, 0), screen_uv(i))


def keyboard(x, y, z, yaw=0.0):
    with solid.at(x, y, z, yaw):
        solid.box("rubber", -0.2, 0, -0.07, 0.2, 0.018, 0.07, (0.016, 0.017, 0.019), 0.005)
        for r in range(4):
            solid.box("rubber", -0.185, 0.015, -0.056 + r * 0.029, 0.185, 0.025, -0.034 + r * 0.029, (0.06, 0.065, 0.07), 0.003, "y")


def paper(x, y, z, yaw, kind="memo"):
    uv, w, h = SIGN[kind]
    decals.card("decal", (x, y, z), (math.cos(yaw) * w / 2, 0, -math.sin(yaw) * w / 2), (-math.sin(yaw) * h / 2, 0, -math.cos(yaw) * h / 2), uv)


def floor_tiles(nx, nz, shade=lambda x, z: 0.82 + 0.3 * rnd.random(), mat="floor", span=0.0):
    """Covers the floor of the room with square slabs. `shade` gives the brightness of a slab from its centre, or its colour.
    `span`: metres covered by one repeat of the texture; without it every slab shows the whole picture, turned at random."""
    for ix in range(nx):
        for iz in range(nz):
            x0, z0 = X0 + ix * (X1 - X0) / nx, Z0 + iz * (Z1 - Z0) / nz
            x1, z1 = x0 + (X1 - X0) / nx, z0 + (Z1 - Z0) / nz
            c, g = shade((x0 + x1) / 2, (z0 + z1) / 2), rnd.randrange(4)
            c = c if isinstance(c, tuple) else (c, c, c)
            uv = [(x / span, z / span) for x, z in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))] if span else [(0, 0), (1, 0), (1, 1), (0, 1)]
            g = 0 if span else g
            idx = [solid.vert((x, 0.012, z), (0, 1, 0), uv[(i + g) % 4], c) for i, (x, z) in enumerate(((x0, z0), (x1, z0), (x1, z1), (x0, z1)))]
            solid.face(idx, mat)


def security_camera(x, z, yaw, y=3.75, rod=1.6):
    with solid.at(x, y, z, yaw), glowing.at(x, y, z, yaw):
        solid.rod("metal", (0, 0.0, 0), (0, rod, 0), 0.018, 6, GUN)
        with solid.at(pitch=0.42), glowing.at(pitch=0.42):
            solid.box("paint", -0.07, -0.07, -0.18, 0.07, 0.07, 0.18, WHITE, 0.015)
            solid.box("paint", -0.085, 0.07, -0.2, 0.085, 0.085, 0.25, WHITE, 0.006)
            solid.rod("rubber", (0, 0, 0.18), (0, 0, 0.215), 0.05, 12, (0.006, 0.006, 0.007))
            glowing.card("emergency", (0.045, -0.045, 0.1815), (0.008, 0, 0), (0, 0.008, 0))


def emergency_lamp(w, s, h, watts=60):
    """Dark while the power is on."""
    w.box("metal", s - 0.13, h - 0.09, 0, s + 0.13, h + 0.09, 0.07, GUN, 0.02)
    a, b = w.p(s, h, 0.07), w.p(s, h, 0.17)
    glowing.rod("emergency", a, b, 0.055, 12)
    for k in (-1, 0, 1):
        w.pipe("metal", [(s + k * 0.05, h - 0.075, 0.07), (s + k * 0.05, h - 0.075, 0.185), (s + k * 0.05, h + 0.075, 0.185), (s + k * 0.05, h + 0.075, 0.07)], 0.005, 5, GUN, bend=0.03, steps=2)
    p = w.p(s, h, 0.42)
    lamp_light(LIGHT_OFF, "emergency", p, (0.12,), watts, (1.0, 0.10, 0.04), kind="POINT")
    socket(f"emergency_{s}_{h}", w.p(s, h, 0.2), fx="emergency")


def crawl(side, a, b, top=1.35):
    """Low opening for crawling, and the wall above it."""
    w = Wall(side)
    a0, b0 = a - 0.12, b + 0.12
    w.box("concrete", a0, top, -0.02, b0, H, 0.006, (0.42, 0.44, 0.47), 0)
    for s0, s1 in ((a0, a), (b, b0)):
        w.box("paint", s0, 0, -0.15, s1, top + 0.1, 0.11, RIB, 0.02, hide=False)
    w.box("paint", a0, top, -0.15, b0, top + 0.12, 0.11, RIB, 0.02, hide=False)
    w.card(decals, "decal", (a + b) / 2, top + 0.06, 0.1125, b - a, 0.08, (0, 0.88, 2, 0.998))
    w.box("metal", a0, 1.47, 0, b0, 1.60, 0.075, GUN, 0.012)
    w.box("paint", a0, 1.625, 0, b0, 1.67, 0.055, ACCENT, 0.006)
    w.box("metal", a0, 3.06, 0, b0, 3.2, 0.15, DARK, 0.008)
    bay(w, a0 - 0.05, b0 + 0.05, "vent", low=False)
    if H > 5:
        w.box("paint", a0, 3.42, 0, b0, 5.02, 0.04, tuple(c * 0.56 for c in UPPER), 0.02)
        w.box("metal", a0, 5.10, 0, b0, 5.22, 0.09, DARK, 0.015)


def pane(side, a, b, lo, hi, glass):
    """Window between two rooms in a wall 0.3 m thick. Each room builds its half of the frame; one of them brings the glass."""
    w = Wall(side)
    w.box("concrete", a - 0.2, 0, -0.02, b + 0.2, lo, 0.006, (0.42, 0.44, 0.47), 0)
    w.box("concrete", a - 0.2, hi, -0.02, b + 0.2, H, 0.006, (0.42, 0.44, 0.47), 0)
    w.box("paint", a - 0.2, 0.13, 0, b + 0.2, lo - 0.08, 0.05, LOWER, 0.016)
    w.box("metal", a - 0.2, 0, 0, b + 0.2, 0.13, 0.085, DARK, 0.01)
    w.box("paint", a - 0.2, hi + 0.12, 0, b + 0.2, min(H - 0.05, 3.5), 0.05, UPPER, 0.016)
    if H > 5:
        w.box("paint", a - 0.2, 3.62, 0, b + 0.2, 5.02, 0.05, tuple(c * 0.55 for c in UPPER), 0.02)
    for h0, h1 in ((lo - 0.1, lo + 0.02), (hi - 0.02, hi + 0.14)):
        w.box("metal", a - 0.2, h0, -0.15, b + 0.2, h1, 0.10, GUN, 0.02, hide=False)
    n = max(2, round((b - a) / 1.7))
    for i in range(n + 1):
        s = a + (b - a) * i / n
        s0, s1 = (s - 0.2, s + 0.01) if i == 0 else (s - 0.01, s + 0.2) if i == n else (s - 0.035, s + 0.035)
        w.box("metal", s0, lo, -0.15, s1, hi, 0.09, GUN, 0.015, hide=False)
        w.bolts([(s0 + 0.03 if i == 0 else s1 - 0.03, lo + 0.2 + k * (hi - lo - 0.4) / 3) for k in range(4)] if i in (0, n) else [], 0.09, 0.02)
    if glass:
        for k in (-1, 1):
            c, o, m = Vector(w.p((a + b) / 2, (lo + hi) / 2, -0.15)), Vector(w.p(0, 0, 0)), Vector(w.p(0, 0, 1))
            decals.card("glass", c, Vector((0, 1, 0)).cross((m - o) * k) * (b - a) / 2, (0, (hi - lo) / 2, 0))


def pendant(x, y, z, watts, color=(1.0, 0.80, 0.55), r=0.24):
    """Lamp on a cord."""
    with solid.at(x, y, z), glowing.at(x, y, z):
        solid.lathe("metal", [(r, 0.0), (r * 0.92, 0.06), (r * 0.45, 0.17), (0.05, 0.22), (0.03, 0.30)], 20, GUN)
        solid.lathe("metal", [(r, 0.0), (r * 0.9, 0.05), (r * 0.42, 0.155)], 20, STEEL, inside=True)
        glowing.lathe("lamp", [(0.0, 0.03), (0.055, 0.035), (0.07, 0.08), (0.03, 0.14)], 12)
        solid.rod("rubber", (0, 0.29, 0), (0, H - y, 0), 0.008, 5, (0.012, 0.012, 0.014), caps=False)
    lamp_light(LIGHT_ON, "pendant", (x, y - 0.03, z), (r, r), watts, color)
    socket(f"pendant_{x}_{z}", (x, y + 0.02, z), fx="lampSmall")


def high_bay(x, z, watts=95, y=4.05, lit=True):
    """Factory lamp below the ceiling of a high room."""
    with solid.at(x, y, z), glowing.at(x, y, z):
        solid.lathe("metal", [(0.34, 0.0), (0.30, 0.10), (0.16, 0.24), (0.12, 0.42), (0.03, 0.44)], 20, GUN)
        solid.lathe("metal", [(0.34, 0.0), (0.29, 0.10), (0.15, 0.22)], 20, STEEL, inside=True)
        (glowing if lit else solid).lathe("lamp" if lit else "rubber", [(0.0, 0.08), (0.20, 0.09), (0.22, 0.13)], 16, (0.03, 0.03, 0.03))
        solid.rod("metal", (0, 0.43, 0), (0, H - y, 0), 0.015, 6, GUN, caps=False)
    if lit:
        lamp_light(LIGHT_ON, "bay", (x, y - 0.02, z), (0.5, 0.5), watts, (0.86, 0.93, 1.0))
        socket(f"bay_{x}_{z}", (x, y, z), fx="lamp")


def slab_ceiling(tint=(0.30, 0.32, 0.35), beams=(), depth=0.32):
    solid.box("concrete", X0, H, Z0, X1, H + 0.1, Z1, tint, 0, "Y")
    for z in beams:
        solid.box("paint", X0, H - depth, z - 0.12, X1, H, z + 0.12, RIB, 0.02, "Y")


def switch_box(w, s):
    """Light switch of a room. The game puts its status light in front of it, 1.2 m high."""
    w.box("paint", s - 0.28, 0.88, 0.04, s + 0.28, 1.62, 0.085, (0.16, 0.18, 0.19), 0.02)
    w.box("metal", s - 0.12, 0.94, 0.08, s + 0.12, 1.34, 0.095, GUN, 0.01)
    w.pipe("metal", [(s, 1.6, 0.06), (s, 3.08, 0.06)], 0.025, 8, GUN)
    w.card(decals, "decal", s, 1.5, 0.0875, 0.4, 0.083, TAGS["stop"])


def crate(x, z, w, h, d, tint, yaw=0.0):
    """Transport case on a collision box of the same size."""
    with solid.at(x, 0, z, yaw), decals.at(x, 0, z, yaw):
        solid.box("paint", -w / 2 + 0.03, 0.06, -d / 2 + 0.03, w / 2 - 0.03, h - 0.03, d / 2 - 0.03, tint, 0.015)
        for sx in (-1, 1):
            for sz in (-1, 1):  # corner posts and feet
                solid.box("metal", sx * w / 2, 0.02, sz * d / 2, sx * (w / 2 - 0.1), h, sz * (d / 2 - 0.1), GUN, 0.015)
            solid.box("metal", sx * w / 2, h - 0.09, -d / 2 + 0.1, sx * (w / 2 - 0.05), h, d / 2 - 0.1, GUN, 0.01)
            solid.box("metal", sx * w / 2, 0.05, -d / 2 + 0.1, sx * (w / 2 - 0.05), 0.13, d / 2 - 0.1, GUN, 0.01)
            solid.box("metal", -w / 2 + 0.1, h - 0.09, sx * d / 2, w / 2 - 0.1, h, sx * (d / 2 - 0.05), GUN, 0.01)
            solid.box("metal", -w / 2 + 0.1, 0.05, sx * d / 2, w / 2 - 0.1, 0.13, sx * (d / 2 - 0.05), GUN, 0.01)
            solid.box("paint", -w / 2 + 0.16, 0.2, sx * (d / 2 - 0.015), w / 2 - 0.16, h - 0.16, sx * (d / 2 - 0.04), tuple(c * 0.8 for c in tint), 0.012)
            solid.box("paint", sx * (w / 2 - 0.015), 0.2, -d / 2 + 0.16, sx * (w / 2 - 0.04), h - 0.16, d / 2 - 0.16, tuple(c * 0.8 for c in tint), 0.012)
            decals.card("decal", (0, h * 0.62, sx * (d / 2 - 0.0125)), (sx * 0.28, 0, 0), (0, 0.058, 0), TAGS["fluid"])
            decals.card("decal", (0, 0.3, sx * (d / 2 - 0.0125)), (sx * (w / 2 - 0.2), 0, 0), (0, 0.05, 0), (0, 0.88, 1, 0.998))
            decals.card("decal", (sx * (w / 2 - 0.0125), h * 0.55, 0), (0, 0, -sx * 0.2), (0, 0.145, 0), SIGN["volt"][0])
        solid.box("rubber", -w / 2 + 0.12, h - 0.03, -d / 2 + 0.12, w / 2 - 0.12, h - 0.018, d / 2 - 0.12, (0.02, 0.02, 0.022), 0.004)
        for s in (-0.25, 0.25):
            solid.rod("metal", (s - 0.09, h - 0.005, 0), (s + 0.09, h - 0.005, 0), 0.012, 8, STEEL)


def cabinet(x, z, w, h, d, face):
    """Network cabinet on a collision box. `face` is the side of the doors: 1 looks to +Z, -1 to -Z."""
    with solid.at(x, 0, z, 0 if face > 0 else math.pi), decals.at(x, 0, z, 0 if face > 0 else math.pi), glowing.at(x, 0, z, 0 if face > 0 else math.pi):
        solid.box("rubber", -w / 2 + 0.04, 0, -d / 2 + 0.04, w / 2 - 0.04, 0.09, d / 2 - 0.05, (0.012, 0.012, 0.014), 0.005)
        solid.box("paint", -w / 2, 0.09, -d / 2, w / 2, h, d / 2 - 0.03, (0.10, 0.12, 0.13), 0.02)
        for i in (-1, 1):
            c = i * w / 4
            solid.box("paint", c - w / 4 + 0.03, 0.13, d / 2 - 0.035, c + w / 4 - 0.03, h - 0.05, d / 2, LOWER, 0.012)
            solid.box("rubber", c - 0.27, 0.42, d / 2 - 0.005, c + 0.27, h - 0.12, d / 2 + 0.003, (0.005, 0.006, 0.007), 0)
            for k in range(4):  # switches behind the grille
                y = 0.46 + k * 0.105
                solid.box("metal", c - 0.25, y, d / 2, c + 0.25, y + 0.08, d / 2 + 0.008, DARK if k % 2 else GUN, 0.003)
                for q in range(9):
                    if rnd.random() < 0.75:
                        glowing.card("led" if rnd.random() < 0.8 else "amber", (c - 0.2 + q * 0.05, y + 0.04, d / 2 + 0.0095), (0.010, 0, 0), (0, 0.010, 0))
            solid.rod("metal", (c - i * 0.32, 0.5, d / 2 + 0.012), (c - i * 0.32, 0.75, d / 2 + 0.012), 0.009, 6, STEEL)
            for k in range(3):
                solid.box("rubber", c - 0.2, 0.2 + k * 0.05, d / 2 - 0.004, c + 0.2, 0.222 + k * 0.05, d / 2 + 0.002, (0.005, 0.006, 0.007), 0)
        for i in range(4):  # cables up the wall
            solid.pipe("rubber", [(-0.3 + i * 0.07, h - 0.02, -d / 2 + 0.12), (-0.3 + i * 0.07, h + 0.25, -d / 2 + 0.08), (-0.35 + i * 0.09, 3.1, -d / 2 + 0.05 - 0.06)], 0.018, 6, [(0.012, 0.012, 0.014), (0.10, 0.012, 0.01), (0.02, 0.05, 0.09), (0.012, 0.012, 0.014)][i], bend=0.15)


def text(model, mat, body, centre, height, right=(1, 0, 0), tint=(1, 1, 1)):
    """Flat letters. `right` is the reading direction, one unit long."""
    cu = bpy.data.curves.new("text", "FONT")
    cu.body, cu.align_x, cu.align_y, cu.resolution_u = body, "CENTER", "CENTER", 3
    ob = bpy.data.objects.new("text", cu)
    scene.collection.objects.link(ob)
    bpy.context.view_layer.update()
    me = ob.to_mesh()
    me.calc_loop_triangles()
    k, c, r = height / 0.72, Vector(centre), Vector(right)
    n = r.cross(Vector((0, 1, 0)))
    ids = [model.vert(c + r * v.co.x * k + Vector((0, v.co.y * k, 0)), n, (v.co.x, v.co.y), tint) for v in me.vertices]
    for tri in me.loop_triangles:
        model.face([ids[i] for i in tri.vertices], mat)
    ob.to_mesh_clear()
    bpy.data.objects.remove(ob)


def strip_lamp(x, y, z, watts, yaw=0.0, drop=0.0):
    """Ceiling lamp with its light and its halo."""
    with solid.at(x, y, z, yaw), glowing.at(x, y, z, yaw):
        fixture()
        for s in (-0.8, 0.8):
            if drop:
                solid.rod("metal", (s, 0.1, 0), (s, drop, 0), 0.01, 5, GUN, caps=False)
    socket(f"lamp_{x}_{z}", (x, y, z), fx="lamp")
    lamp_light(LIGHT_ON, "strip", (x, y - 0.07, z), (2.3, 0.26) if not yaw else (0.26, 2.3), watts, (0.80, 0.92, 1.0))


def broken_lamp(x, y, z, yaw, roll=0.42):
    """Hangs from one side and throws sparks now and then."""
    with solid.at(x, y, z, yaw, roll=roll):
        fixture(False)
    c, s = math.cos(yaw), -math.sin(yaw)
    e = 1.1 * math.cos(roll)
    hi, lo = (x + c * e, y + 1.1 * math.sin(roll), z + s * e), (x - c * e, y - 1.1 * math.sin(roll), z - s * e)
    solid.rod("metal", hi, (hi[0], H - 0.03, hi[2]), 0.01, 5, GUN, caps=False)
    solid.pipe("rubber", [(lo[0], H - 0.03, lo[2]), (lo[0] + 0.05, (lo[1] + H) / 2, lo[2] + 0.08), lo], 0.013, 6, (0.10, 0.012, 0.01), bend=0.2)
    socket("sparks_lamp", lo, fx="sparks")


def passages(own, others):
    """The openings of a room. `own`: (side, centre, width, name of the room behind); each room builds half of the frame.
    `others`: (side, centre, width) of frames that the room behind builds alone; only the wall above is missing there."""
    for side, c, width, behind in own:
        door(side, c - width / 2, c + width / 2, ROOM, inner=behind, half=True)
    for side, c, width in others:
        if H > 3.6:
            w = Wall(side)
            w.box("concrete", c - width / 2 - 0.24, 3.5, -0.01, c + width / 2 + 0.24, H, 0.0, (0.42, 0.44, 0.47), 0, hide=False)
            w.box("paint", c - width / 2, 3.62, 0, c + width / 2, min(5.02, H - 0.05), 0.05, tuple(k * 0.55 for k in UPPER), 0.02)
    for side, c, width, *_ in own + others:
        x, _, z = Wall(side).p(c, 0, -1.7)
        outside(x, z, 26, 6)


def outside(x, z, on=60, off=9):
    """Light of a neighbouring room, so the far side of a frame is not black."""
    lamp_light(LIGHT_ON, "outside", (x, 3.0, z), (0.5,), on, (0.9, 0.95, 1), kind="POINT")
    lamp_light(LIGHT_OFF, "outside", (x, 3.0, z), (0.5,), off, (1, 0.45, 0.35), kind="POINT")


def sign_plate(w, s, h, name, d=0.05):
    uv, sw, sh, *mat = SIGN[name]
    w.box("metal", s - sw / 2 - 0.02, h - sh / 2 - 0.02, 0.02, s + sw / 2 + 0.02, h + sh / 2 + 0.02, d, GUN, 0.004)
    w.card(decals, *(mat or ["decal"]), s, h, d + 0.0025, sw, sh, uv)


def finish(panorama, unlit=()):
    """Builds the meshes of a plain room, then bakes and exports."""
    global solid_ob, decal_ob, glow_ob, tris, UNLIT, PANORAMA
    solid_ob, decal_ob, glow_ob = solid.build(STATIC, M), decals.build(LIVE, M), glowing.build(LIVE, M)
    tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in (solid_ob, decal_ob, glow_ob)}
    print("TRIANGLES", tris, "total", sum(tris.values()))
    UNLIT, PANORAMA = [decal_ob] + [m.build(LIVE, M) for m in unlit], panorama
    exec(open(os.path.join(HERE, "bake.py"), encoding="utf-8").read(), globals())
