"""East hall of the office map (x 30..48, z -3..3): the way to the cell of the boss. It gets more serious towards the gate.

Run it like lab.py. Rules for geometry near players are the same as in lab.py.
"""
import os

ROOM = "hall"
X0, X1, Z0, Z1, H = 30.3, 47.85, -2.85, 2.85, 3.5
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, "room.py"), encoding="utf-8").read())
VIEWS = (((31, 1.9, 0.6), (48, 1.4, 0), True), ((46.5, 1.9, -0.5), (30, 1.4, 0), True), ((31, 1.9, 0.6), (48, 1.4, 0), False))
LOWER, UPPER, ACCENT = (0.13, 0.135, 0.14), (0.30, 0.315, 0.32), (0.55, 0.05, 0.03)

# ---------------------------------------------------------------- walls
for side, a, b, kinds in (("N", X0, 32.28, ["vent"]), ("N", 35.72, 43.28, ["plain", "pipes", "poster2", "volt"]), ("N", 45.72, X1, ["contain"]),
                          ("S", X0, 37.28, ["poster1", "plain", "vent", "plain"]), ("S", 40.72, X1, ["pipes", "contain", 6, "vent"])):
    wall(side, a, b, kinds, tall=False)
for x, width, sign in ((34, 3, "canteen"), (44.5, 2, "canteen")):
    door("N", x - width / 2, x + width / 2, "hall", inner=sign, half=True)
    outside(x, 4.8, 28, 6)
door("S", 37.5, 40.5, "hall", inner="generator", half=True)
outside(39, -4.8, 28, 6)
for side, w2, name in (("W", 2.2, "corridor"), ("E", 2.0, "containment")):
    w = Wall(side)
    for s in (-1, 1):
        w.box("concrete", s * (w2 + 0.2), 0, -0.02, s * 2.85, H, 0.004, (0.42, 0.44, 0.47), 0)
        w.box("paint", s * (w2 + 0.22), 0.3, 0, s * 2.85, 3.06, 0.05, LOWER, 0.015)
    door(side, -w2, w2, "hall", inner=name, half=True)
outside(28.4, 0, 30, 6)
lamp_light(LIGHT_ON, "cell", (49.6, 2.6, 0), (0.6,), 40, (1.0, 0.30, 0.16), kind="POINT")
lamp_light(LIGHT_OFF, "cell", (49.6, 2.6, 0), (0.6,), 14, (1.0, 0.14, 0.06), kind="POINT")

# ---------------------------------------------------------------- floor: slabs, a grated strip, lanes that turn into a danger area
floor_tiles(9, 3, lambda x, z: (0.60 if abs(z) > 1 else 0.5) + 0.2 * rnd.random())
for i in range(17):
    x, c = X0 + i * (X1 - X0) / 17, 0.55 + 0.25 * rnd.random()
    solid.box("tread", x + 0.006, 0.0, -0.6, x + (X1 - X0) / 17 - 0.006, 0.0175, 0.6, (c, c, c), 0.004, "y")
for z in (-0.72, 0.72):
    solid.box("metal", X0, 0.0, z - 0.09, X1, 0.0155, z + 0.09, DARK, 0.003, "y")
    for i in range(4):
        decals.card("decal", (31.9 + i * 3, 0.0185, z * 1.35), (1.5, 0, 0), (0, 0, -0.045), (0, LINE[1], 1, LINE[3]))
for z in (-2.3, 2.3):
    decals.card("decal", (45.6, 0.0188, z), (2.2, 0, 0), (0, 0, -0.10), (0, 0.88, 5, 0.998))
decals.card("decal", (43.3, 0.0188, 0), (0, 0, -2.4), (-0.10, 0, 0), (0, 0.88, 5, 0.998))
floor_card(41.8, 0, 1.7, 0.3, at(494, 652, 340, 84), -math.pi / 2, 0.0192)
for x, z, w_, d_, yaw, k in ((46.2, 0.3, 2.6, 1.3, 0.2, "stain"), (45.2, -0.8, 1.6, 1.2, 1.7, "claws"), (33.0, -0.9, 2.2, 1.0, 1.9, "stain")):
    decals.card("sign", (x, 0.0197 + yaw * 0.0002, z), (math.cos(yaw) * w_ / 2, 0, -math.sin(yaw) * w_ / 2), (-math.sin(yaw) * d_ / 2, 0, -math.cos(yaw) * d_ / 2), SIGN[k][0])
for x, z, a, k in ((36.2, 1.4, 0.7, "memo"), (42.6, -1.3, 2.1, "sketch"), (43.1, 1.6, 4.0, "memo")):
    paper(x, 0.0205, z, a, k)

# ---------------------------------------------------------------- ceiling
solid.box("concrete", X0, H, Z0, X1, H + 0.1, Z1, (0.34, 0.36, 0.39), 0, "Y")
for x in (X0 + 0.16, 34.8, 39.1, 43.4, X1 - 0.16):
    solid.box("paint", x - 0.16, 3.24, Z0, x + 0.16, H, Z1, RIB, 0.02, "Y")
    solid.box("metal", x - 0.10, 3.21, Z0 + 0.2, x + 0.10, 3.25, Z1 - 0.2, DARK, 0.008)
for x in (30.75, 35.1, 39.4, 43.7):
    for a, b in ((-2.7, -1.0), (0.95, 2.7)):
        solid.box("paint", x, H - 0.05, a, x + 3.9, H, b, tuple(c * rnd.uniform(0.42, 0.55) for c in UPPER), 0.02, "Y")
solid.pipe("metal", [(X0, 3.10, 2.12), (X1, 3.10, 2.12)], 0.19, 14, (0.42, 0.44, 0.46), flange=1.9)
for z, r, c, m in ((-2.32, 0.07, ORANGE, "paint"), (-2.12, 0.045, STEEL, "metal"), (-1.98, 0.045, COPPER, "metal"), (-1.78, 0.085, (0.25, 0.03, 0.02), "paint")):
    solid.pipe(m, [(X0, 3.10, z), (X1, 3.10, z)], r, 10, c, flange=2.6)
for i in range(7):
    x = 31.5 + i * 2.5
    solid.box("metal", x - 0.02, 2.99, -2.45, x + 0.02, 3.02, -1.65, GUN, 0.004)
    for z in (-2.43, -1.67):
        solid.rod("metal", (x, 3.0, z), (x, H, z), 0.008, 5, GUN, caps=False)
    solid.rod("metal", (x, 3.28, 2.12), (x, H, 2.12), 0.01, 5, GUN, caps=False)
for x in (32.6, 37.0, 41.3):
    strip_lamp(x, 3.36, 0, 42)
broken_lamp(45.4, 3.0, 0.1, 0.2, 0.28)

# ---------------------------------------------------------------- the gate of the cell: beacons and a last warning
E_ = Wall("E")
for s in (-2.35, 2.35):
    E_.box("metal", s - 0.14, 2.0, 0.05, s + 0.14, 2.3, 0.12, GUN, 0.02)
    glowing.rod("amber", E_.p(s, 2.15, 0.12), E_.p(s, 2.15, 0.22), 0.07, 12)
    lamp_light(LIGHT_ON, "beacon", E_.p(s, 2.15, 0.5), (0.1,), 7, (1.0, 0.34, 0.08), kind="POINT")
    lamp_light(LIGHT_OFF, "beacon", E_.p(s, 2.15, 0.5), (0.1,), 4, (1.0, 0.34, 0.08), kind="POINT")
sign_plate(Wall("N"), 46.75, 1.05, "claws", 0.066)
for i in range(4):  # lights along the foot of the walls: they show the way without power
    for w, z, skip in (("N", 1, ((34, 2.1), (44.5, 1.6))), ("S", -1, ((39, 2.1),))):
        x = 31.6 + i * 4.6
        if any(abs(x - c) < r for c, r in skip):
            continue
        k = Wall(w)
        k.box("metal", x - 0.22, 0.19, 0.06, x + 0.22, 0.28, 0.10, GUN, 0.01)
        k.card(glowing, "amber", x, 0.235, 0.1015, 0.36, 0.035, (0, 0, 1, 1))
        lamp_light(LIGHT_OFF, "foot", k.p(x, 0.3, 0.25), (0.1,), 1.6, (1.0, 0.42, 0.1), kind="POINT")

# ---------------------------------------------------------------- things to hide behind, exactly on their collision boxes
cabinet(39.4, 2.3, 1.6, 1.0, 0.8, -1)
crate(34.2, -2.1, 1.2, 1.1, 1.2, (0.12, 0.17, 0.15))
crate(44.6, -2.1, 1.2, 1.1, 1.2, (0.34, 0.05, 0.03))
switch_box(Wall("S"), 36.6)
for side, s in (("N", 37.0), ("S", 32.6), ("S", 42.2), ("N", 42.6)):
    emergency_lamp(Wall(side), s, 2.85, 34)
socket("steam_a", (41.0, 3.0, -2.2), fx="steam")

finish((39.0, 1.8, 0.0))
