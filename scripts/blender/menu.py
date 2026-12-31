"""Research chamber behind the main menu. Not part of the map: it stands 200 m away from it, so both can share one scene.

Run it like lab.py. The camera of the game looks along +Z from (200, 1.7, -9.4); +X is on the left of the picture.
The energy column, the crystal and the haze move, so they are made in the game (MenuStage.ts). Only their light is baked here.
"""
import os

ROOM = "menu"
CX, CZ = 200.0, 3.0
X0, X1, Z0, Z1, H = CX - 13, CX + 13, -11.0, 11.0, 7.4
ALWAYS_ON = True  # no second light map: the power never fails here
SKY = 0.42  # brighter than the rooms of the match: this is a picture to look at
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, "room.py"), encoding="utf-8").read())
VIEWS = (((CX, 1.75, -9.4), (CX, 2.55, CZ), True), ((CX + 5, 2.4, -6), (CX - 3, 2.2, CZ), True))
LOWER, UPPER, ACCENT, RIB = (0.075, 0.10, 0.15), (0.16, 0.20, 0.28), (0.02, 0.20, 0.42), (0.035, 0.045, 0.07)
M["cyan"] = material("cyan", None, (0.12, 0.55, 1.0), glow=1.0, tint=False)
M["violet"] = material("violet", None, (0.42, 0.16, 1.0), glow=1.0, tint=False)
BLUE, PALE = (0.16, 0.50, 1.0), (0.55, 0.78, 1.0)
r2 = random.Random(11)

# ---------------------------------------------------------------- walls
wall("N", X0, X1, ["pipes", 1, "vent", "plain", "vent", "plain", "vent", 6, "pipes"])
wall("E", Z0, Z1, ["plain", "vent", 2, "plain", "vent", "pipes", 5, "vent"])
wall("W", Z0, Z1, ["plain", "vent", 3, "pipes", "vent", "plain", 0, "vent"])
wall("S", X0, X1, ["plain"] * 9)
N_, E_, W_ = Wall("N"), Wall("E"), Wall("W")
for w, a, b in ((N_, X0 + 0.4, X1 - 0.4), (E_, Z0 + 0.4, Z1 - 0.4), (W_, Z0 + 0.4, Z1 - 0.4)):
    # Above the panels: a ledge with a line of warm light below it, then dark cladding up to the ceiling.
    w.box("paint", a, 5.3, 0, b, 5.75, 0.55, RIB, 0.03)
    n = int((b - a) / 2.4)
    for i in range(n):
        s0 = a + i * (b - a) / n
        w.box("paint", s0 + 0.05, 5.85, 0, s0 + (b - a) / n - 0.05, H - 0.1, 0.12, tuple(c * r2.uniform(0.45, 0.7) for c in UPPER), 0.03)
        if i % 3 != 1:
            p, q = w.p(s0 + 0.3, 5.26, 0.4), w.p(s0 + (b - a) / n - 0.3, 5.26, 0.4)
            glowing.rod("amber", p, q, 0.022, 6)
            m = w.p(s0 + (b - a) / n / 2, 5.1, 0.5)
            lamp_light(LIGHT_ON, "warm", m, (0.3,), 9, (1.0, 0.42, 0.12), kind="POINT")
text(solid, "paint", "B-1", E_.p(6.4, 4.1, 0.055), 1.25, (0, 0, -1), (0.42, 0.50, 0.62))
text(solid, "paint", "LÕI 01", W_.p(5.6, 4.15, 0.055), 0.8, (0, 0, 1), (0.42, 0.50, 0.62))

# ---------------------------------------------------------------- floor: dark polished slabs, lines of light towards the core
floor_tiles(13, 11, lambda x, z: 0.34 + 0.10 * r2.random())
for k in range(8):
    a = math.tau * (k + 0.5) / 8
    s, c = math.sin(a), math.cos(a)
    for q0, q1 in ((4.35, 5.9), (6.1, 9.5)):
        for off in (-0.42, 0.42):
            p = (CX + s * q0 + c * off, 0.0, CZ + c * q0 - s * off)
            q = (CX + s * q1 + c * off, 0.0, CZ + c * q1 - s * off)
            if all(X0 + 0.3 < v[0] < X1 - 0.3 and Z0 + 0.3 < v[2] < Z1 - 0.3 for v in (p, q)):
                with glowing.at(p[0], 0.012, p[2], yaw=a), solid.at(p[0], 0.0, p[2], yaw=a):
                    solid.box("metal", -0.05, 0.0, 0, 0.05, 0.016, q1 - q0, DARK, 0.003, "y")
                    glowing.box("cyan", -0.012, 0.0, 0.04, 0.012, 0.008, q1 - q0 - 0.04, bevel=0, skip="y")

# ---------------------------------------------------------------- the core
with solid.at(CX, 0, CZ), glowing.at(CX, 0, CZ), decals.at(CX, 0, CZ):
    solid.lathe("metal", [(4.15, 0.0), (4.15, 0.03), (3.55, 0.03), (3.55, 0.0)], 72, DARK)
    glowing.lathe("cyan", [(3.90, 0.034), (3.84, 0.034)], 96)
    # Steps of the base
    solid.lathe("tread", [(3.25, 0.0), (3.25, 0.20), (2.85, 0.22)], 48, (0.4, 0.42, 0.46))
    solid.lathe("paint", [(2.86, 0.20), (2.86, 0.62), (2.72, 0.72), (2.25, 0.74)], 24, (0.055, 0.07, 0.10))
    glowing.lathe("cyan", [(2.875, 0.50), (2.875, 0.54)], 72)
    solid.lathe("metal", [(2.26, 0.72), (2.26, 1.22), (2.10, 1.36), (1.62, 1.40), (1.62, 1.62), (1.50, 1.70), (1.34, 1.70), (1.34, 1.60)], 48, GUN)
    glowing.lathe("cyan", [(2.275, 1.10), (2.275, 1.13)], 72)
    glowing.lathe("lamp", [(1.46, 1.705), (1.38, 1.705)], 64)
    for k in range(8):
        a = math.tau * k / 8
        with solid.at(yaw=a), glowing.at(yaw=a), decals.at(yaw=a):
            # Machine blocks around the base, every second one with a desk
            solid.box("paint", -0.62, 0.22, 2.25, 0.62, 1.12, 3.02, (0.07, 0.09, 0.13), 0.04)
            solid.box("metal", -0.68, 1.10, 2.2, 0.68, 1.18, 3.06, GUN, 0.02)
            for s in (-1, 1):
                solid.box("metal", s * 0.62, 0.22, 2.5, s * 0.70, 1.1, 3.05, DARK, 0.02)
                solid.rod("metal", (s * 0.5, 0.9, 3.03), (s * 0.5, 0.35, 3.03), 0.03, 8, STEEL)
            if k % 2 == 0:
                solid.box("rubber", -0.42, 0.42, 3.0, 0.42, 0.98, 3.05, (0.01, 0.012, 0.016), 0.01)
                glowing.card("screen", (0, 0.70, 3.052), (0.38, 0, 0), (0, 0.24, 0), screen_uv(k % 8))
                solid.prism("paint", [(3.06, 1.18), (2.45, 1.52), (2.3, 1.52), (2.3, 1.18)], -0.55, 0.55, "x", (0.055, 0.07, 0.10))
            else:
                for y in range(5):
                    solid.box("rubber", -0.42, 0.40 + y * 0.12, 3.0, 0.42, 0.46 + y * 0.12, 3.04, (0.01, 0.012, 0.016), 0.006)
                glowing.rod("amber", (-0.3, 1.02, 3.035), (0.3, 1.02, 3.035), 0.012, 6)
        # Columns that carry the head, with a wide gap towards the camera
        with solid.at(yaw=math.pi + math.radians((-162, -118, -86, -50, 50, 86, 118, 162)[k])), glowing.at(yaw=math.pi + math.radians((-162, -118, -86, -50, 50, 86, 118, 162)[k])):
            solid.box("paint", -0.15, 1.6, 1.42, 0.15, 5.1, 1.72, (0.06, 0.075, 0.11), 0.04)
            solid.box("metal", -0.09, 1.7, 1.70, 0.09, 4.9, 1.76, GUN, 0.015)
            glowing.box("cyan", -0.012, 1.95, 1.758, 0.012, 4.55, 1.768, bevel=0, skip="z")
            for y in (2.2, 3.2, 4.2):
                solid.box("metal", -0.2, y - 0.07, 1.4, 0.2, y + 0.07, 1.78, DARK, 0.02)
    # Head: collars that widen towards the ceiling
    solid.lathe("metal", [(1.34, 4.70), (1.34, 4.58), (1.62, 4.58), (1.85, 4.80), (1.85, 5.15), (2.35, 5.35), (2.35, 5.80), (1.95, 6.0), (1.95, H)], 48, GUN)
    glowing.lathe("lamp", [(1.38, 4.575), (1.56, 4.575)][::-1], 64)
    glowing.lathe("cyan", [(1.865, 4.95), (1.865, 5.02)], 72)
    glowing.lathe("cyan", [(2.365, 5.55), (2.365, 5.60)], 72)
    # Two rings of light around the head
    for r0, y, t in ((3.55, 5.05, 0.34), (4.75, 5.85, 0.30)):
        solid.lathe("paint", [(r0 - 0.22, y), (r0 + 0.22, y), (r0 + 0.22, y + t), (r0 - 0.22, y + t), (r0 - 0.22, y)], 72, (0.045, 0.058, 0.085))
        glowing.lathe("cyan", [(r0 + 0.13, y - 0.004), (r0 - 0.13, y - 0.004)], 96)
        glowing.lathe("cyan", [(r0 + 0.226, y + 0.13), (r0 + 0.226, y + 0.19)], 96)
        glowing.lathe("cyan", [(r0 - 0.226, y + 0.19), (r0 - 0.226, y + 0.13)], 96, inside=True)
        for k in range(6):
            a = math.tau * k / 6 + (0.3 if y > 5.5 else 0)
            s, c = math.sin(a), math.cos(a)
            solid.rod("metal", (s * (r0 - 0.2), y + t / 2, c * (r0 - 0.2)), (s * 1.9, y + 0.4, c * 1.9), 0.05, 8, GUN)
            solid.rod("metal", (s * r0, y + t, c * r0), (s * r0, H, c * r0), 0.022, 6, GUN, caps=False)
            solid.box("metal", s * r0 - 0.12, y + t, c * r0 - 0.12, s * r0 + 0.12, y + t + 0.12, c * r0 + 0.12, DARK, 0.02)
    # Hoses from the base to the floor
    for k in range(10):
        a = math.tau * (k + 0.2) / 10
        s, c = math.sin(a), math.cos(a)
        solid.pipe("rubber", [(s * 2.8, 0.45, c * 2.8), (s * 3.35, 0.42, c * 3.35), (s * 3.45, 0.05, c * 3.45), (s * 4.5, 0.05, c * 4.5 + 0.2)], 0.045, 8, (0.012, 0.014, 0.018), bend=0.16)
glass = Model("GEO_core_glass", 8)
with glass.at(CX, 0, CZ):
    glass.lathe("glass", [(1.30, 1.66), (1.30, 4.62)], 48)
for k in range(4):
    a = math.tau * (k + 0.5) / 4
    lamp_light(LIGHT_ON, "core", (CX + math.sin(a) * 1.5, 3.0, CZ + math.cos(a) * 1.5), (0.6,), 210, BLUE, kind="POINT")
lamp_light(LIGHT_ON, "coreFloor", (CX, 1.0, CZ - 4.6), (0.5,), 26, BLUE, kind="POINT")

# ---------------------------------------------------------------- racks along the back and the sides


def rack(cx, cz, yaw, n=3, h=2.6):
    with solid.at(cx, 0, cz, yaw), glowing.at(cx, 0, cz, yaw):
        for i in range(n):
            a = (i - n / 2) * 0.9
            solid.box("paint", a + 0.01, 0.06, -0.5, a + 0.89, h, 0.46, tuple(c * r2.uniform(0.8, 1.2) for c in (0.045, 0.055, 0.08)), 0.02)
            for s in (a + 0.02, a + 0.82):
                solid.box("metal", s, 0.1, 0.44, s + 0.06, h - 0.04, 0.5, DARK, 0.008)
            y = 0.2
            while y < h - 0.25:
                t = r2.choice((0.055, 0.10, 0.10, 0.19))
                solid.box("metal" if r2.random() < 0.6 else "rubber", a + 0.1, y, 0.45, a + 0.8, y + t - 0.012, 0.475, DARK if r2.random() < 0.6 else (0.02, 0.024, 0.032), 0.004)
                for q in range(r2.randrange(1, 7)):
                    glowing.card("cyan" if r2.random() < 0.75 else "led" if r2.random() < 0.6 else "amber", (a + 0.15 + q * 0.045, y + t / 2, 0.4765), (0.012, 0, 0), (0, 0.007, 0))
                y += t
        solid.box("metal", -n * 0.45, h, -0.48, n * 0.45, h + 0.08, 0.46, GUN, 0.02)


for x, z, yaw, n in ((-10.6, 8.9, math.pi, 3), (-7.4, 9.6, math.pi, 3), (7.4, 9.6, math.pi, 3), (10.6, 8.9, math.pi, 3),
                     (11.9, 4.2, -math.pi / 2, 3), (-11.9, 4.4, math.pi / 2, 3), (11.9, 0.6, -math.pi / 2, 3), (-11.9, 0.9, math.pi / 2, 3)):
    rack(CX + x, z, yaw, n)

# ---------------------------------------------------------------- work places


def desk(x, z, yaw, w=2.6, screens=3):
    with solid.at(CX + x, 0, z, yaw):
        solid.box("metal", -w / 2, 0.80, -0.45, w / 2, 0.86, 0.45, GUN, 0.015)
        for s in (-1, 1):
            solid.box("paint", s * w / 2, 0, -0.42, s * (w / 2 - 0.5), 0.80, 0.40, (0.055, 0.07, 0.10), 0.02)
            for y in (0.12, 0.34, 0.56):
                solid.box("paint", s * (w / 2 - 0.03), y, 0.39, s * (w / 2 - 0.47), y + 0.2, 0.42, (0.09, 0.11, 0.15), 0.01)
        solid.box("paint", -w / 2 + 0.5, 0.3, -0.42, w / 2 - 0.5, 0.80, -0.38, (0.05, 0.06, 0.09), 0.01)
    c, s = math.cos(yaw), math.sin(yaw)
    for i in range(screens):
        u = (i - (screens - 1) / 2) * 0.78
        turn = yaw - (i - (screens - 1) / 2) * 0.32
        monitor(CX + x + c * u - s * 0.15, 0.86, z - s * u - c * 0.15, turn, r2.randrange(8), 0.74, 0.46)
        # The back of a screen faces the camera on some desks: a line of light keeps it readable.
    keyboard(CX + x + s * 0.22, 0.86, z + c * 0.22, yaw)


def chair(x, z, yaw):
    with solid.at(CX + x, 0, z, yaw):
        solid.rod("metal", (0, 0.08, 0), (0, 0.45, 0), 0.03, 8, GUN)
        for k in range(5):
            a = math.tau * k / 5
            solid.rod("metal", (0, 0.09, 0), (math.sin(a) * 0.3, 0.05, math.cos(a) * 0.3), 0.02, 6, GUN)
        solid.box("rubber", -0.25, 0.45, -0.24, 0.25, 0.54, 0.25, (0.02, 0.024, 0.034), 0.03)
        solid.box("rubber", -0.23, 0.62, -0.28, 0.23, 1.22, -0.2, (0.02, 0.024, 0.034), 0.03)


for x, z, yaw in ((7.6, 2.0, math.pi + 0.5), (8.3, 5.9, math.pi + 0.25), (-7.6, 2.0, math.pi - 0.5), (-8.3, 5.9, math.pi - 0.25), (9.6, -2.6, math.pi + 0.8), (-9.6, -2.6, math.pi - 0.8)):
    desk(x, z, yaw)
    chair(x - math.sin(yaw) * -1.0, z + math.cos(yaw) * 1.0, yaw + math.pi + r2.uniform(-0.5, 0.5))


def board(x, y, z, yaw, w, t, i):
    """Large hanging display."""
    with solid.at(CX + x, y, z, yaw), glowing.at(CX + x, y, z, yaw):
        solid.box("paint", -w / 2 - 0.08, -t / 2 - 0.08, -0.1, w / 2 + 0.08, t / 2 + 0.08, 0.0, (0.03, 0.038, 0.055), 0.02)
        glowing.card("screen", (-w / 4 - 0.01, 0, 0.004), (w / 4 - 0.02, 0, 0), (0, t / 2, 0), screen_uv(i))
        glowing.card("screen", (w / 4 + 0.01, 0, 0.004), (w / 4 - 0.02, 0, 0), (0, t / 2, 0), screen_uv((i + 3) % 8))
        glowing.rod("cyan", (-w / 2, -t / 2 - 0.09, -0.02), (w / 2, -t / 2 - 0.09, -0.02), 0.012, 6)
        for s in (-1, 1):
            solid.rod("metal", (s * w * 0.35, t / 2 + 0.05, -0.05), (s * w * 0.35, H - y, -0.05), 0.025, 6, GUN, caps=False)
    lamp_light(LIGHT_ON, "board", (CX + x + math.sin(yaw) * 0.8, y, z + math.cos(yaw) * 0.8), (0.5,), 13, (0.35, 0.50, 1.0), kind="POINT")


board(8.9, 3.35, 5.4, math.pi + 0.45, 3.4, 1.45, 0)
board(-8.9, 3.35, 5.4, math.pi - 0.45, 3.4, 1.45, 4)
board(5.6, 3.9, 9.3, math.pi + 0.15, 2.3, 1.0, 2)
board(-5.6, 3.9, 9.3, math.pi - 0.15, 2.3, 1.0, 6)

# Tanks and pipes in the back
for x in (3.4, -3.4):
    with solid.at(CX + x, 0, 9.6), glowing.at(CX + x, 0, 9.6):
        solid.lathe("metal", [(0.75, 0.0), (0.75, 0.3), (0.62, 0.4), (0.62, 3.2), (0.45, 3.5), (0.12, 3.6), (0.12, H)], 24, GUN)
        for y in (0.9, 1.7, 2.5):
            solid.lathe("paint", [(0.65, y), (0.65, y + 0.12)], 24, (0.05, 0.06, 0.09))
        glowing.lathe("cyan", [(0.66, 2.05), (0.66, 2.09)], 32)
for x, z in ((6.2, -6.4), (-6.2, -6.4)):
    crate(CX + x * 1.55, z + 5.2, 1.2, 0.9, 1.0, (0.06, 0.08, 0.12), 0.3 * (1 if x > 0 else -1))

# ---------------------------------------------------------------- ceiling: deep beams, ducts, cold strips far apart
solid.box("concrete", X0, H, Z0, X1, H + 0.1, Z1, (0.16, 0.19, 0.24), 0, "XxZzY")
for z in (-8.4, -4.6, -0.8, 7.2):
    solid.box("paint", X0, H - 0.75, z - 0.2, X1, H - 0.02, z + 0.2, RIB, 0.03)
    solid.box("metal", X0, H - 0.82, z - 0.28, X1, H - 0.74, z + 0.28, DARK, 0.02)
for x in (-9.2, -6.2, 6.2, 9.2):
    solid.box("paint", CX + x - 0.18, H - 0.5, Z0, CX + x + 0.18, H - 0.02, Z1, RIB, 0.03)
for x, r in ((7.6, 0.32), (-7.6, 0.32), (10.8, 0.2), (-10.8, 0.2)):
    solid.pipe("metal", [(CX + x, H - 1.05, Z0), (CX + x, H - 1.05, Z1)], r, 14, (0.17, 0.19, 0.24), flange=2.4)
for x in (3.0, -3.0):
    for i in range(4):
        solid.pipe("rubber", [(CX + x + i * 0.09, H - 0.9, Z0), (CX + x + i * 0.09, H - 1.0 - 0.05 * i, -3), (CX + x * 0.7, H - 0.6, CZ - 1.6)], 0.028, 6, (0.012, 0.014, 0.018), bend=0.4)
for x, z in ((8.0, -5.6), (-8.0, -5.6), (8.0, 1.2), (-8.0, 1.2)):
    strip_lamp(CX + x, 5.55, z, 34, math.pi / 2, H - 5.6)
# Blue fill, so the far walls do not sink into black
for x, z, watts in ((-7.5, 4.0, 190), (7.5, 4.0, 190), (-8, -4.5, 120), (8, -4.5, 120), (0, 8.6, 110)):
    lamp_light(LIGHT_ON, "fill", (CX + x, 4.4, z), (1.6,), watts, (0.26, 0.46, 1.0), kind="POINT")
# Violet light from the side of the menu, faint
lamp_light(LIGHT_ON, "violet", (CX - 11.0, 3.0, -1.5), (1.0,), 70, (0.42, 0.18, 1.0), kind="POINT")
lamp_light(LIGHT_ON, "violet", (CX + 11.0, 2.0, 7.6), (1.0,), 40, (0.42, 0.18, 1.0), kind="POINT")

finish((CX, 2.2, -4.0), [glass])
