"""Main corridor of the office map (x -30..30, z -3..3): a long, low service tunnel.

Run it like lab.py. The west end is a sealed blast door, the east end leads to the east wing.
Rules for geometry near players are the same as in lab.py.
"""
import os

ROOM = "corridor"
X0, X1, Z0, Z1, H = -30.0, 30.0, -2.85, 2.85, 3.5
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, "room.py"), encoding="utf-8").read())
VIEWS = (((-3, 1.9, 0.4), (-30, 1.4, 0), True), ((9, 1.9, 0.3), (30, 1.4, 0), True), ((-14, 1.9, -1.2), (-30, 1.4, 0), False))

# ---------------------------------------------------------------- walls. The frames at x 12 and 26 on the south side belong to the laboratory.
for side, a, b, kinds in (
    ("N", X0, -25.72, ["volt", "pipes"]), ("N", -22.28, -11.47, ["west2", "poster3", "vent", "east2"]), ("N", -8.53, -0.47, ["plain", "pipes", 4]),
    ("N", 2.47, 12.28, ["poster1", "vent", "hatch", "west2"]), ("N", 15.72, 25.78, ["plain", "pipes", 6, "poster2"]), ("N", 28.22, X1, ["vent"]),
    ("S", X0, -23.22, ["poster2", "hatch", "west1"]), ("S", -16.78, -13.22, ["plain"]), ("S", -10.78, -1.72, ["pipes", "vent", "east1", "plain"]),
    ("S", 1.72, 10.28, ["poster3", 7, "pipes"]), ("S", 13.72, 24.53, ["west1", "vent", "contain", "hatch"]), ("S", 27.47, X1, ["plain"])):
    wall(side, a, b, kinds, tall=False)
for x, width, sign in ((-24, 3, "office"), (-10, 2.5, "office"), (1, 2.5, "meeting"), (14, 3, "server"), (27, 2, "server")):
    door("N", x - width / 2, x + width / 2, "corridor", inner=sign, half=True)
    outside(x, 4.8, 28, 6)
for x, width in ((-20, 6), (-12, 2)):
    door("S", x - width / 2, x + width / 2, "corridor", inner="lobby", half=True)
door("S", -1.5, 1.5, "corridor", inner="storage", half=True)
outside(0, -4.8, 28, 6)

# ---------------------------------------------------------------- floor: dark slabs, a grated strip in the middle, painted lanes
floor_tiles(30, 3, lambda x, z: (0.62 if abs(z) > 1 else 0.5) + 0.2 * rnd.random())
for i in range(60):
    x, c = -30 + i, 0.55 + 0.25 * rnd.random()
    solid.box("tread", x + 0.006, 0.0, -0.6, x + 0.994, 0.0175, 0.6, (c, c, c), 0.004, "y")
for z in (-0.72, 0.72):
    solid.box("metal", X0, 0.0, z - 0.09, X1, 0.0155, z + 0.09, DARK, 0.003, "y")
    for i in range(20):
        decals.card("decal", (-28.5 + i * 3, 0.0185, z * 1.35), (1.5, 0, 0), (0, 0, -0.045), (0, LINE[1], 1, LINE[3]))
for x, z, yaw in ((-18.5, 1.75, 0), (3.2, -1.75, 0), (22.8, 1.75, 0)):
    floor_card(x, z, 1.7, 0.3, at(494, 652, 340, 84), yaw)
for x, z, w, d, yaw in ((-27.4, 0.5, 3.0, 1.4, 0.3), (-8.0, -1.3, 2.2, 1.0, 1.9), (18.2, 0.9, 2.6, 1.2, 0.2), (28.3, -0.8, 2.0, 1.0, 2.6)):
    decals.card("sign", (x, 0.0195, z), (math.cos(yaw) * w / 2, 0, -math.sin(yaw) * w / 2), (-math.sin(yaw) * d / 2, 0, -math.cos(yaw) * d / 2), SIGN["stain"][0])
for x, z, a, k in ((-25.6, 1.9, 0.7, "memo"), (-14.6, -1.1, 2.1, "sketch"), (-13.9, -1.5, 0.4, "memo"), (4.6, 1.5, 1.2, "memo"), (17.0, -1.6, 4.0, "memo")):
    paper(x, 0.0205, z, a, k)

# ---------------------------------------------------------------- ceiling
solid.box("concrete", X0, H, Z0, X1, H + 0.1, Z1, (0.34, 0.36, 0.39), 0, "Y")
for i in range(13):
    x = min(max(-30 + i * 5, X0 + 0.16), X1 - 0.16)
    solid.box("paint", x - 0.16, 3.24, Z0, x + 0.16, H, Z1, RIB, 0.02, "Y")
    solid.box("metal", x - 0.10, 3.21, Z0 + 0.2, x + 0.10, 3.25, Z1 - 0.2, DARK, 0.008)
for i in range(12):  # coffer panels between the beams
    for a, b in ((-2.7, -1.0), (0.95, 2.7)):
        solid.box("paint", -29.7 + i * 5, H - 0.05, a, -25.3 + i * 5, H, b, tuple(c * rnd.uniform(0.42, 0.55) for c in UPPER), 0.02, "Y")
solid.pipe("metal", [(X0, 3.10, 2.12), (X1, 3.10, 2.12)], 0.19, 14, (0.42, 0.44, 0.46), flange=1.9)
for x in (-25.0, -14.0, -5.5, 5.5, 19.5):
    solid.box("metal", x - 0.24, 2.86, 1.98, x + 0.24, 2.96, 2.26, (0.42, 0.44, 0.46), 0.012)
    for k in range(3):
        solid.box("metal", x - 0.21, 2.85, 2.01 + k * 0.08, x + 0.21, 2.865, 2.045 + k * 0.08, DARK, 0.002)
for z, r, c, m in ((-2.32, 0.07, ORANGE, "paint"), (-2.12, 0.045, STEEL, "metal"), (-1.98, 0.045, COPPER, "metal"), (-1.78, 0.085, (0.07, 0.16, 0.22), "paint")):
    solid.pipe(m, [(X0, 3.10, z), (X1, 3.10, z)], r, 10, c, flange=2.6)
for i in range(24):
    x = -28.8 + i * 2.5
    solid.box("metal", x - 0.02, 2.99, -2.45, x + 0.02, 3.02, -1.65, GUN, 0.004)
    for z in (-2.43, -1.67):
        solid.rod("metal", (x, 3.0, z), (x, H, z), 0.008, 5, GUN, caps=False)
    solid.rod("metal", (x, 3.28, 2.12), (x, H, 2.12), 0.01, 5, GUN, caps=False)
for i in range(4):  # loose cables along the middle
    z = 1.15 + i * 0.05
    solid.pipe("rubber", [(X0, 3.3, z)] + [(X0 + 5 * k, 3.2 + rnd.uniform(-0.05, 0.02), z + rnd.uniform(-0.02, 0.02)) for k in range(1, 12)] + [(X1, 3.3, z)], 0.016, 5,
               [(0.012, 0.012, 0.014), (0.10, 0.012, 0.01), (0.012, 0.012, 0.014), (0.02, 0.05, 0.09)][i], bend=0.3, steps=2)

# One lamp in every field. One hangs broken and one is missing, so the tunnel has two dark stretches.
for i in range(12):
    x = -27.5 + i * 5
    if i == 4:
        broken_lamp(x, 3.0, 0.1, 0.25, 0.3)
    elif i != 8:
        strip_lamp(x, 3.36, 0, 42)
for i in range(13):  # small lights along the foot of the walls: they show the way without power
    for w, z in (("N", 1), ("S", -1)):
        x = -28.75 + i * 5 - (1.25 if z < 0 else 0)
        if any(abs(x - c) < width / 2 + 0.6 for c, width, s in ((-24, 3, 1), (-10, 2.5, 1), (1, 2.5, 1), (14, 3, 1), (27, 2, 1), (-20, 6, -1), (-12, 2, -1), (0, 3, -1), (12, 3, -1), (26, 2.5, -1)) if s == z):
            continue
        k = Wall(w)
        k.box("metal", x - 0.22, 0.19, 0.06, x + 0.22, 0.28, 0.10, GUN, 0.01)
        k.card(glowing, "amber", x, 0.235, 0.1015, 0.36, 0.035, (0, 0, 1, 1))
        lamp_light(LIGHT_OFF, "foot", k.p(x, 0.3, 0.25), (0.1,), 1.6, (1.0, 0.42, 0.1), kind="POINT")

# ---------------------------------------------------------------- west end: blast door to B3
w = Wall("W")
w.box("concrete", Z0, 0, -0.02, Z1, H, 0.004, (0.42, 0.44, 0.47), 0)
for s in (-1, 1):
    w.box("paint", s * 1.95, 0, 0, s * 2.85, H, 0.12, RIB, 0.03)
    w.box("metal", s * 2.05, 0.3, 0.1, s * 2.35, 3.0, 0.155, GUN, 0.02)
    w.bolts([(s * 2.6, 0.4 + 0.45 * i) for i in range(6)], 0.12, 0.03)
    for y in range(4):
        decals.card("decal", w.p(s * 1.99, 0.7 + y * 0.42, 0.1225), (0, 0.21, 0), (0, 0, 0.04), (0.004, 0.88, 0.504, 0.998))
w.box("paint", -2.85, 2.95, 0, 2.85, H, 0.15, RIB, 0.03)
for s in (-1, 1):  # two leaves
    w.box("paint", s * 0.012, 0.03, 0, s * 1.94, 2.94, 0.06, tuple(c * 0.9 for c in LOWER), 0.02)
    w.box("paint", s * 0.18, 0.2, 0.05, s * 1.78, 0.95, 0.085, tuple(c * 1.15 for c in LOWER), 0.02)
    w.box("paint", s * 0.18, 2.0, 0.05, s * 1.78, 2.78, 0.085, tuple(c * 1.15 for c in LOWER), 0.02)
    for y in (1.12, 1.78):
        w.box("metal", s * 0.08, y, 0.05, s * 1.92, y + 0.09, 0.12, GUN, 0.015)
        w.rod("metal", (s * 1.9, y - 0.05, 0.13), (s * 1.9, y + 0.14, 0.13), 0.035, 10, STEEL)
    w.bolts([(s * (0.28 + 0.28 * i), y) for i in range(6) for y in (0.28, 0.88, 2.08, 2.7)], 0.085, 0.02)
c = w.p(0, 1.5, 0)
with solid.at(*c, yaw=math.pi / 2), glowing.at(*c, yaw=math.pi / 2), solid.at(pitch=math.pi / 2):  # lock
    solid.lathe("metal", [(0.44, 0.05), (0.44, 0.10), (0.36, 0.13), (0.34, 0.13), (0.34, 0.11), (0, 0.11)], 28, GUN)
    solid.lathe("paint", [(0.24, 0.11), (0.24, 0.14), (0.20, 0.145), (0, 0.145)], 24, RED)
    for i in range(6):
        with solid.at(yaw=i * math.pi / 3):
            solid.box("metal", -0.03, 0.10, 0.2, 0.03, 0.15, 0.42, STEEL, 0.008)
w.card(decals, "sign", -1.0, 2.4, 0.0875, 0.95, 0.575, SIGN["sealed"][0])
text(solid, "rubber", "B3", w.p(1.0, 2.4, 0.088), 0.55, (0, 0, -1))
w.card(decals, "sign", 0.95, 1.0, 0.0905, 1.25, 1.3, SIGN["claws"][0])
w.card(decals, "sign", -0.9, 0.62, 0.0905, 1.0, 0.75, SIGN["claws"][0])
for s in (-1.4, 1.4):
    w.box("metal", s - 0.16, 3.1, 0.14, s + 0.16, 3.32, 0.18, GUN, 0.02)
    glowing.rod("amber", w.p(s, 3.21, 0.18), w.p(s, 3.21, 0.24), 0.06, 12)
lamp_light(LIGHT_ON, "seal", (-28.7, 2.9, 0), (0.3,), 16, (1.0, 0.36, 0.1), kind="POINT")

# ---------------------------------------------------------------- east end: passage to the east wing
e = Wall("E")
for s in (-1, 1):
    e.box("concrete", s * 2.4, 0, -0.02, s * 2.85, H, 0.004, (0.42, 0.44, 0.47), 0)
    e.box("paint", s * 2.42, 0.3, 0, s * 2.85, 3.06, 0.05, LOWER, 0.015)
door("E", -2.2, 2.2, "corridor", inner="hall", half=True)
outside(31.7, 0, 34, 7)
for s in (-1.75, 1.75):  # warning lights: what is kept there is no secret
    e.box("metal", s - 0.16, 2.5, 0.10, s + 0.16, 2.7, 0.18, GUN, 0.02)
lamp_light(LIGHT_ON, "wing", (29.0, 2.9, 0), (0.3,), 10, (1.0, 0.42, 0.12), kind="POINT")

# ---------------------------------------------------------------- things to hide behind, exactly on their collision boxes
cabinet(-4, 2.3, 1.6, 1.0, 0.8, -1)
cabinet(7, -2.3, 1.6, 1.0, 0.8, 1)
crate(20, 0, 1.2, 1.1, 1.2, (0.30, 0.17, 0.05))
crate(-16, 1.6, 1.1, 1.1, 1.1, (0.12, 0.17, 0.15))
switch_box(Wall("S"), -3)
security_camera(-28.6, -2.3, 0.9, 2.9, 0.5)
security_camera(10.6, 2.3, -2.2, 2.9, 0.5)
for side, s in (("N", -13.1), ("S", -26.6), ("S", -6.2), ("N", 5.6), ("S", 16.6), ("N", 22.4)):
    emergency_lamp(Wall(side), s, 2.85, 34)
emergency_lamp(w, 0, 3.22, 40)
emergency_lamp(Wall("N"), 29.3, 2.85, 26)
for x, y, z in ((-22.0, 3.1, -2.3), (8.3, 3.1, -2.3), (24.0, 3.0, 2.1)):
    socket(f"steam_{x}", (x, y, z), fx="steam")

finish((-1.0, 1.8, 0.0))
