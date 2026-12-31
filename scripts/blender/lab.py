"""Containment laboratory for the "workshop" zone of the office map (x 8..30, z -22..-3).

Run: blender -b --factory-startup --python scripts/blender/lab.py -- [--samples 256] [--size 2048] [--no-bake] [--preview file.png]
Writes the editable scene, the raw GLB, both light maps and the reflection panorama. `npm run assets` runs the whole chain.

The layout follows the collision boxes in packages/shared/src/maps/office.ts. Nothing here blocks anybody. Geometry
that players could touch stays within 16 cm of a wall, sits on top of a collision box, or hangs above 2.7 m.
"""
import os

ROOM = "lab"
X0, X1, Z0, Z1, H = 8.15, 30.0, -22.0, -3.15, 5.4
TANK = (17.2, -9.6)
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, "room.py"), encoding="utf-8").read())

wall("N", X0, 10.28, ["exit"])
wall("N", 13.72, 24.53, ["plain", "memo", "pipes", 6, "plain"])
wall("N", 27.47, X1, ["vent"])
wall("S", X0, X1, ["pipes", "vent", "hatch", 4, "plain", "vent", 1, "plain", "hatch"])
wall("W", Z0, -20.47, ["vent"])
wall("W", -17.53, Z1, ["volt", "hatch", "vent", "contain", "pipes", "plain"])
wall("E", Z0, -7.47, ["plain", "vent", "plain", "pipes", "plain", "plain"])
wall("E", -4.53, Z1, ["plain"])


door("N", 10.5, 13.5, "room")
door("N", 24.75, 27.25, "room")
door("W", -20.25, -17.75, "room")
door("E", -7.25, -4.75, "room", inner="generator", half=True)
outside(31.7, -6, 26, 6)

# ---------------------------------------------------------------- floor
floor_tiles(11, 10)

floor_card(12, -6.6, 1.0, 0.72, at(396, 416, 288, 208), math.pi / 2 + math.pi)
floor_card(26, -5.2, 1.0, 0.72, at(396, 416, 288, 208), math.pi / 2)
floor_card(14.4, -6.6, 2.2, 0.38, at(0, 670, 470, 84))
floor_card(25.9, -11.3, 2.0, 0.38, at(494, 652, 340, 84))
floor_card(20.4, -11.6, 1.5, 1.2, at(20, 412, 300, 236))
for a, b in (((10.35, -4.2), (10.35, -14.6)), ((24.4, -4.0), (24.4, -13.6)), ((28.0, -4.0), (28.0, -13.6))):
    l = math.dist(a, b)
    decals.card("decal", ((a[0] + b[0]) / 2, 0.0165, (a[1] + b[1]) / 2), (0, 0, l / 2), (0.05, 0, 0), (0, LINE[1], l / 3, LINE[3]))

# Hazard ring around the tank.
for i in range(48):
    t0, t1 = math.tau * i / 48, math.tau * (i + 1) / 48
    ids = [decals.vert((TANK[0] + math.sin(t) * r, 0.0168, TANK[1] + math.cos(t) * r), (0, 1, 0), (u, v), (1, 1, 1))
           for t, r, u, v in ((t0, 1.62, i / 6, 0.88), (t1, 1.62, (i + 1) / 6, 0.88), (t1, 1.84, (i + 1) / 6, 0.998), (t0, 1.84, i / 6, 0.998))]
    decals.face(ids, "decal")

# Drain channel with a grate, and cable covers from the tank to the benches.
solid.box("metal", 8.5, 0.0, -12.55, 29.7, 0.0165, -12.15, DARK, 0.003, "y")
for i in range(106):
    x = 8.6 + i * 0.2
    solid.box("metal", x, 0.012, -12.5, x + 0.09, 0.024, -12.2, GUN, 0.003, "y")


cover(13.55, -10.0, 16.05, -9.7)
cover(18.35, -9.3, 20.45, -8.4)

# ---------------------------------------------------------------- ceiling
solid.box("concrete", X0, H, Z0, X1, H + 0.1, Z1, (0.30, 0.32, 0.35), 0, "Y")
for x in (10.4, 14.3, 18.2, 22.1, 26.0):
    solid.box("paint", x - 0.02, 5.0, Z0, x + 0.02, H, Z1, RIB, 0.004)
    solid.box("paint", x - 0.13, 4.96, Z0, x + 0.13, 5.0, Z1, RIB, 0.01)
    solid.box("paint", x - 0.13, H - 0.05, Z0, x + 0.13, H, Z1, RIB, 0.01)
    for i in range(7):  # web stiffeners
        z = Z0 + 1.4 + i * 2.7
        solid.box("paint", x - 0.11, 5.0, z - 0.012, x + 0.11, H - 0.05, z + 0.012, RIB, 0.002)
for z in (-20.2, -15.3, -10.6, -6.0):
    solid.box("metal", X0, 5.02, z - 0.06, X1, 5.14, z + 0.06, DARK, 0.015)

# Main duct with outlets, ending in the wall fan.
DY, DZ = 4.62, -13.1
solid.pipe("metal", [(X0, DY, DZ), (X1, DY, DZ)], 0.31, 16, (0.42, 0.44, 0.46), flange=1.9)
for x in (12.2, 16.4, 23.6, 27.6):
    solid.box("metal", x - 0.26, DY - 0.45, DZ - 0.2, x + 0.26, DY - 0.22, DZ + 0.2, (0.42, 0.44, 0.46), 0.015)
    for i in range(4):
        solid.box("metal", x - 0.23, DY - 0.47, DZ - 0.16 + i * 0.09, x + 0.23, DY - 0.45, DZ - 0.12 + i * 0.09, DARK, 0.003)
for x in (9.4, 13.2, 17.4, 21.2, 25.0, 28.8):
    for s in (-0.33, 0.33):
        solid.rod("metal", (x, DY, DZ + s), (x, 5.35, DZ + s), 0.01, 6, GUN, caps=False)

# Pipe rack along the north side, and a cable ladder.
for i, (r, c, m) in enumerate(((0.075, ORANGE, "paint"), (0.05, STEEL, "metal"), (0.05, STEEL, "metal"), (0.09, (0.07, 0.16, 0.22), "paint"))):
    solid.pipe(m, [(X0, 4.72, -3.75 - i * 0.24), (X1, 4.72, -3.75 - i * 0.24)], r, 10, c, flange=2.6)
for i in range(9):
    x = 9.3 + i * 2.5
    solid.box("metal", x - 0.025, 4.58, -4.65, x + 0.025, 4.63, -3.55, GUN, 0.006)
    for z in (-3.6, -4.6):
        solid.rod("metal", (x, 4.6, z), (x, 5.35, z), 0.009, 5, GUN, caps=False)
for z in (-8.35, -8.75):
    solid.box("metal", X0, 4.80, z - 0.015, X1, 4.88, z + 0.015, GUN, 0.004)
for i in range(54):
    solid.box("metal", 8.4 + i * 0.4, 4.81, -8.74, 8.43 + i * 0.4, 4.83, -8.36, GUN, 0)
for i in range(6):
    z = -8.43 - i * 0.05
    solid.pipe("rubber", [(X0, 4.85, z)] + [(X0 + t * 21.85, 4.845 + rnd.uniform(0, 0.02), z + rnd.uniform(-0.015, 0.015)) for t in (0.2, 0.4, 0.6, 0.8)] + [(X1, 4.85, z)], 0.018, 5,
             rnd.choice([(0.012, 0.012, 0.014), (0.012, 0.012, 0.014), (0.10, 0.012, 0.01), (0.02, 0.05, 0.09)]), bend=0.05, steps=1)

# Ceiling lights. The one with `None` hangs broken from its cable.
LAMPS = [(11.9, -5.9), (17.2, -5.9), (23.4, -5.9), (26.4, -10.6), (12.0, -10.6), (19.6, -10.6), (11.2, -17.6), (15.6, -17.9), (20.4, -18.2), (27.2, -18.2)]


for x, z in LAMPS:
    y = 4.45 if z > -14 or x < 18 else 4.95
    with solid.at(x, y, z), glowing.at(x, y, z):
        fixture()
        for s in (-0.8, 0.8):
            solid.rod("metal", (s, 0.1, 0), (s, 5.35 - y, 0), 0.01, 5, GUN, caps=False)
    socket(f"lamp_{x}_{z}", (x, y, z), fx="lamp")
    lamp_light(LIGHT_ON, "strip", (x, y - 0.07, z), (2.3, 0.26), 80, (0.80, 0.92, 1.0))
with solid.at(21.0, 4.0, -7.3, yaw=0.5, roll=0.42):
    fixture(False)
solid.pipe("rubber", [(20.1, 5.3, -6.9), (20.05, 4.7, -6.9), (20.1, 4.35, -6.85)], 0.014, 6, (0.012, 0.012, 0.014))
solid.rod("metal", (20.25, 5.35, -6.92), (20.25, 4.42, -6.92), 0.01, 5, GUN, caps=False)
solid.pipe("rubber", [(22.3, 5.3, -7.7), (22.25, 4.6, -7.8), (22.1, 4.2, -7.9), (22.16, 4.0, -7.92)], 0.012, 6, (0.10, 0.012, 0.01))
socket("sparks_lamp", (22.1, 4.0, -7.9), fx="sparks")

# ---------------------------------------------------------------- mezzanine and stairs
for ix in range(6):
    for iz in range(4):
        c = 0.8 + rnd.random() * 0.3
        solid.box("tread", 18 + ix * 2 + 0.004, 2.34, -22 + iz * 2 + 0.004, 20 + ix * 2 - 0.004, 2.405, -20 + iz * 2 - 0.004, (c, c, c), 0.006)
for i in range(9):
    z = -21.8 + i * 0.96
    solid.box("paint", 18.05, 2.19, z - 0.04, 30, 2.34, z + 0.04, RIB, 0.01, "Y")
solid.box("paint", 18.0, 2.14, -14.06, 30, 2.42, -13.975, RIB, 0.012)
solid.box("paint", 17.975, 2.14, -22, 18.06, 2.42, -13.975, RIB, 0.012)
decals.card("decal", (24, 2.29, -13.970), (6, 0, 0), (0, 0.07, 0), (0, 0.88, 11, 0.998))
decals.card("decal", (17.970, 2.29, -19.5), (0, 0, 2.5), (0, 0.07, 0), (0, 0.88, 5, 0.998))
for x in (18.3, 24.0, 29.7):
    for a, b in ((-0.13, -0.105), (0.105, 0.13)):
        solid.box("paint", x - 0.13, 0.03, -14.3 + a, x + 0.13, 2.2, -14.3 + b, RIB, 0.006)
    solid.box("paint", x - 0.015, 0.03, -14.41, x + 0.015, 2.2, -14.19, RIB, 0.004)
    solid.box("metal", x - 0.21, 0.0, -14.51, x + 0.21, 0.035, -14.09, GUN, 0.008)
    for a in (-0.16, 0.16):
        for b in (-0.16, 0.16):
            solid.rod("metal", (x + a, 0.035, -14.3 + b), (x + a, 0.06, -14.3 + b), 0.018, 6, STEEL)
    solid.box("rubber", x - 0.14, 0.5, -14.44, x + 0.14, 0.95, -14.16, (0.45, 0.22, 0.015), 0.012)
    for s in (0.58, 0.76):
        solid.box("rubber", x - 0.1435, s, -14.4435, x + 0.1435, s + 0.09, -14.1565, (0.012, 0.012, 0.014), 0.012)


def rail(x0, z0, x1, z1):
    a, b = Vector((x0, 0, z0)), Vector((x1, 0, z1))
    l = (b - a).length
    n = max(1, round(l / 1.25))
    for y, r in ((3.38, 0.03), (3.05, 0.016), (2.75, 0.016)):
        solid.rod("paint", a + Vector((0, y, 0)), b + Vector((0, y, 0)), r, 8, ORANGE if y > 3.3 else RIB)
    for i in range(n + 1):
        p = a.lerp(b, i / n)
        solid.rod("paint", p + Vector((0, 2.4, 0)), p + Vector((0, 3.38, 0)), 0.024, 8, RIB)
        solid.box("metal", p.x - 0.05, 2.4, p.z - 0.05, p.x + 0.05, 2.42, p.z + 0.05, GUN, 0.004)
    solid.box("metal", min(x0, x1) - 0.008, 2.405, min(z0, z1) - 0.008, max(x0, x1) + 0.008, 2.52, max(z0, z1) + 0.008, DARK, 0.003)


rail(18.05, -14.05, 22.97, -14.05)
rail(25.03, -14.05, 29.95, -14.05)
rail(18.05, -21.95, 18.05, -17.04)
rail(18.05, -14.96, 18.05, -14.1)

for i in range(12):
    x, y = 13.8 + i * 0.35, (i + 1) * 0.2
    solid.box("tread", x - 0.02, y - 0.045, -16.97, x + 0.36, y + 0.004, -15.03, (0.75, 0.75, 0.78), 0.006)
    solid.box("rubber", x - 0.024, y - 0.03, -16.95, x + 0.045, y + 0.0065, -15.05, (0.45, 0.22, 0.015), 0.005)
    solid.box("metal", x + 0.02, y - 0.2, -16.97, x + 0.035, y - 0.04, -15.03, (0.05, 0.05, 0.055), 0)
for z0, z1 in ((-17.03, -16.96), (-15.04, -14.97)):
    solid.prism("paint", [(13.72, 0.0), (14.02, 0.0), (18.0, 2.10), (18.0, 2.42), (17.65, 2.42), (13.72, 0.24)], z0, z1, "z", LOWER)
    out = -17.034 if z0 < -16 else -14.966
    s = -1 if z0 < -16 else 1
    for i in range(3):  # panels closing the side
        x = 14.9 + i * 1.03
        top = (x - 14.02) * 0.5276
        solid.prism("paint", [(x, 0.0), (x + 1.0, 0.0), (x + 1.0, top + 0.5276), (x, top)], out - s * 0.05, out - s * 0.02, "z", tuple(c * 0.8 for c in LOWER))
    for i in range(12):
        x = 13.98 + i * 0.35
        glowing.box("amber", x, (i + 1) * 0.2 - 0.06, out - 0.004, x + 0.16, (i + 1) * 0.2 - 0.035, out + 0.004, bevel=0)

# The end of the stairs, seen from below the deck.
solid.box("paint", 17.98, 0.0, -17.0, 18.03, 2.2, -15.0, tuple(c * 0.8 for c in LOWER), 0.012)
solid.box("metal", 18.03, 0.35, -16.55, 18.05, 1.75, -15.45, GUN, 0.015)
solid.box("paint", 18.05, 0.42, -16.48, 18.07, 1.68, -15.52, ORANGE, 0.015)
solid.rod("metal", (18.1, 0.95, -15.65), (18.1, 1.2, -15.65), 0.013, 8, STEEL)

# Under the deck: service pipes and work lights.
for i, (r, c) in enumerate(((0.05, STEEL), (0.035, COPPER), (0.035, COPPER))):
    solid.pipe("metal", [(18.2, 2.08, -21.4 + i * 0.16), (X1, 2.08, -21.4 + i * 0.16)], r, 8, c, flange=2.0)
for x in (21.0, 27.0):
    solid.box("paint", x - 0.5, 2.12, -18.1, x + 0.5, 2.19, -17.9, RIB, 0.012)
    glowing.box("lamp", x - 0.46, 2.112, -18.05, x + 0.46, 2.121, -17.95, bevel=0)
    lamp_light(LIGHT_ON, "under", (x, 2.10, -18), (0.9, 0.1), 34, (0.80, 0.92, 1.0))
    socket(f"lamp_under_{x}", (x, 2.1, -18), fx="lampSmall")

# ---------------------------------------------------------------- specimen tank
tank_glass, tank_fluid = Model("GEO_tank_glass", 8), Model("GEO_tank_fluid", 9)
with solid.at(TANK[0], 0, TANK[1]), glowing.at(TANK[0], 0, TANK[1]), decals.at(TANK[0], 0, TANK[1]), tank_glass.at(TANK[0], 0, TANK[1]), tank_fluid.at(TANK[0], 0, TANK[1]):
    solid.lathe("metal", [(1.10, 0.0), (1.10, 0.10), (1.06, 0.14), (0.97, 0.14)], 24, DARK)
    solid.lathe("paint", [(0.97, 0.14), (0.97, 0.50), (1.02, 0.55), (1.02, 0.62), (0.98, 0.66), (0.78, 0.66)], 24, LOWER)
    glowing.lathe("teal", [(0.885, 0.6605), (0.80, 0.6605)], 32)
    solid.lathe("metal", [(0.80, 0.66), (0.80, 0.72), (0.85, 0.72), (0.85, 0.66)], 32, GUN)
    solid.lathe("metal", [(0.85, 2.78), (0.85, 2.72), (0.80, 2.72), (0.80, 2.78)], 32, GUN)
    glowing.lathe("teal", [(0.80, 2.779), (0.90, 2.779)], 32)
    solid.lathe("paint", [(0.76, 2.78), (0.98, 2.78), (1.02, 2.84), (1.02, 2.98), (0.90, 3.08), (0.62, 3.30), (0.62, 3.46), (0.30, 3.52), (0, 3.52)], 24, LOWER)
    solid.lathe("metal", [(1.035, 2.86), (1.035, 2.96)], 24, GUN)
    for i in range(4):
        with solid.at(yaw=math.pi / 4 + i * math.pi / 2), glowing.at(yaw=math.pi / 4 + i * math.pi / 2), decals.at(yaw=math.pi / 4 + i * math.pi / 2):
            # Pump housings around the base and the struts above them.
            solid.box("paint", -0.27, 0.12, 0.90, 0.27, 0.60, 1.20, RIB, 0.03)
            solid.box("metal", -0.20, 0.2, 1.19, 0.20, 0.5, 1.215, GUN, 0.01)
            for k in range(4):
                solid.box("rubber", -0.16, 0.25 + k * 0.06, 1.21, 0.16, 0.275 + k * 0.06, 1.222, (0.006, 0.007, 0.008), 0)
            solid.box("metal", -0.05, 0.6, 0.93, 0.05, 2.84, 1.01, GUN, 0.012)
            for y in (0.95, 1.75, 2.5):
                solid.box("metal", -0.085, y, 0.85, 0.085, y + 0.07, 1.03, DARK, 0.012)
            solid.pipe("metal", [(0.16, 0.6, 1.08), (0.16, 0.78, 1.08), (0.16, 0.78, 0.92)], 0.03, 8, COPPER)
        with solid.at(yaw=i * math.pi / 2), glowing.at(yaw=i * math.pi / 2):
            solid.pipe("rubber", [(0, 3.40, 0.5), (0, 3.75, 0.72), (0.05, 4.3, 0.55), (0, 5.35, 0.42 + 0.1 * i)], 0.055, 8, (0.014, 0.014, 0.016), bend=0.35, flange=0)
    solid.pipe("metal", [(0, 3.5, 0), (0, 5.38, 0)], 0.14, 12, (0.42, 0.44, 0.46), flange=0.5)
    # Control desk on the side of the doors.
    solid.box("paint", -0.36, 0.14, 0.92, 0.36, 0.98, 1.09, RIB, 0.02)
    with solid.at(0, 1.10, 1.0, pitch=-0.45), glowing.at(0, 1.10, 1.0, pitch=-0.45):
        solid.box("paint", -0.36, -0.2, -0.07, 0.36, 0.22, 0.03, RIB, 0.02)
        glowing.card("screen", (-0.09, 0.03, 0.032), (0.21, 0, 0), (0, 0.15, 0), screen_uv(0))
        for k in range(6):
            solid.box("rubber", 0.17 + (k % 2) * 0.08, 0.1 - (k // 2) * 0.08, 0.028, 0.23 + (k % 2) * 0.08, 0.15 - (k // 2) * 0.08, 0.045, (ORANGE, WHITE, RED)[k % 3], 0.008)
    decals.card("decal", (0, 2.91, 1.04), (0.24, 0, 0), (0, 0.045, 0), TAGS["fluid"])
    decals.card("decal", (0, 2.91, -1.04), (-0.24, 0, 0), (0, 0.045, 0), TAGS["fluid"])
    tank_glass.lathe("glass", [(0.82, 0.70), (0.82, 2.75)], 40)
    # Seen from outside only the far wall of the liquid shows: glowing murk that hides what is behind the tank.
    k = 14
    tank_fluid.lathe("fluid", [(0.775, 0.68 + 2.08 * i / k) for i in range(k + 1)], 32, inside=True)
socket("tank", (TANK[0], 1.7, TANK[1]), fx="tank", radius=0.7, height=2.0)
for a in range(4):
    lamp_light(LIGHT_ON, "tank", (TANK[0] + math.sin(a * math.pi / 2) * 0.9, 1.7, TANK[1] + math.cos(a * math.pi / 2) * 0.9), (0.5,), 12, (0.25, 0.85, 0.75), kind="POINT")
    lamp_light(LIGHT_OFF, "tank", (TANK[0] + math.sin(a * math.pi / 2) * 0.9, 1.5, TANK[1] + math.cos(a * math.pi / 2) * 0.9), (0.5,), 4.5, (0.10, 0.85, 0.72), kind="POINT")

# Murk: dark at the back, bright near the lamps above and below. Painted into a small texture.
n = 128
v, u = np.meshgrid(np.arange(n) / n, np.arange(n) / n, indexing="ij")
wave = sum(np.sin(math.tau * (u * f + v * g) + p) / f for f, g, p in ((1, 1.3, 0.4), (2, -1.7, 2), (3, 2.2, 4), (5, 3.1, 1)))
lum = 0.10 + 0.85 * np.exp(-v * 6) + 0.65 * np.exp(-(1 - v) * 7) + 0.05 * wave
px = np.dstack([lum * 0.05, lum * 0.95, lum * 0.80, np.ones((n, n))]).clip(0, 1)
murk = bpy.data.images.new("murk", n, n)
murk.pixels.foreach_set((np.where(px <= 0.0031308, px * 12.92, 1.055 * px ** (1 / 2.4) - 0.055)).astype(np.float32).ravel())
murk.filepath_raw, murk.file_format = os.path.join(TEX, "murk.png"), "PNG"
murk.save()
M["fluid"] = material("fluid", "murk", glow=1.0, rough=0.9, tint=False)

# The specimen: a curled, long-limbed body with claws, never fully visible in the murk.
mb = bpy.data.metaballs.new("specimen")
mb.resolution = mb.render_resolution = 0.035
mb.threshold = 0.35


def blob(pts, r0, r1, n=14):
    for i in range(n + 1):
        t = i / n
        k = t * (len(pts) - 1)
        j = min(int(k), len(pts) - 2)
        p = Vector(pts[j]).lerp(Vector(pts[j + 1]), k - j)
        e = mb.elements.new()
        e.co = (p.x, -p.z, p.y)
        e.radius = (r0 + (r1 - r0) * t) * 1.7


blob([(0, 1.05, -0.02), (0.04, 1.25, -0.20), (0.03, 1.55, -0.27), (0, 1.85, -0.18), (0, 2.02, 0.0)], 0.12, 0.13, 22)
blob([(0, 1.62, -0.1), (0, 1.86, -0.04)], 0.21, 0.17, 8)
blob([(0, 2.06, 0.04), (0.02, 2.14, 0.17), (0.03, 2.05, 0.33)], 0.13, 0.075, 9)
for s in (-1, 1):
    blob([(s * 0.17, 1.88, -0.03), (s * 0.40, 1.62, 0.10), (s * 0.24, 1.36, 0.36), (s * 0.12, 1.55, 0.44)], 0.075, 0.04, 18)
    for f in (-1, 0, 1):
        blob([(s * 0.12, 1.55, 0.44), (s * 0.10 + f * 0.06, 1.72, 0.47), (s * 0.08 + f * 0.09, 1.86, 0.40)], 0.03, 0.012, 8)
    blob([(s * 0.10, 1.08, 0.0), (s * 0.24, 1.28, 0.30), (s * 0.20, 0.98, 0.18), (s * 0.12, 0.82, 0.02), (s * 0.12, 0.76, 0.18)], 0.10, 0.03, 20)
for i in range(6):
    y = 1.35 + i * 0.12
    blob([(0.03, y, -0.27 + abs(y - 1.55) * 0.12), (0.03, y + 0.05, -0.40 + abs(y - 1.55) * 0.2)], 0.045, 0.012, 4)
ob = bpy.data.objects.new("GEO_specimen", mb)
scene.collection.objects.link(ob)
bpy.context.view_layer.update()
me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
bpy.data.objects.remove(ob)
me.name = "GEO_specimen"
me.materials.clear()
me.materials.append(M["flesh"])
specimen = bpy.data.objects.new("GEO_specimen", me)
specimen.location = (TANK[0], -TANK[1], 0.02)
LIVE.objects.link(specimen)
dec = specimen.modifiers.new("Decimate", "DECIMATE")
dec.ratio = min(1, 7000 / max(1, len(me.polygons) * 2))
me.shade_smooth()

# ---------------------------------------------------------------- work benches
# Soldering bench: electronics.
bench(12, -10)
T = 0.9
monitor(11.0, T, -10.25, 0.25, 5)
keyboard(11.1, T, -9.75, 0.1)
with solid.at(12.95, T, -10.2, -0.3), glowing.at(12.95, T, -10.2, -0.3):  # oscilloscope
    solid.box("paint", -0.2, 0.02, -0.16, 0.2, 0.28, 0.12, WHITE, 0.02)
    glowing.card("screen", (-0.06, 0.16, 0.122), (0.11, 0, 0), (0, 0.085, 0), screen_uv(5))
    for k in range(6):
        solid.rod("metal", (0.10 + 0.05 * (k % 2), 0.09 + 0.06 * (k // 2), 0.12), (0.10 + 0.05 * (k % 2), 0.09 + 0.06 * (k // 2), 0.145), 0.016, 8, GUN)
with solid.at(12.35, T, -9.85, 0.3):  # circuit board in a holder, with chips
    solid.box("metal", -0.2, 0, -0.03, 0.2, 0.05, 0.03, GUN, 0.006)
    solid.box("paint", -0.17, 0.05, -0.12, 0.17, 0.06, 0.12, (0.01, 0.10, 0.05), 0.002)
    for k in range(9):
        a, b = -0.13 + 0.09 * (k % 4), -0.08 + 0.075 * (k // 4)
        solid.box("rubber", a, 0.06, b, a + 0.05, 0.075, b + 0.035, (0.016, 0.017, 0.019), 0.002)
with solid.at(12.45, T, -10.35):  # robot arm
    solid.rod("metal", (0, 0, 0), (0, 0.1, 0), 0.1, 14, GUN)
    solid.rod("paint", (0, 0.1, 0), (0, 0.24, 0), 0.07, 12, ORANGE)
    solid.rod("metal", (-0.07, 0.27, 0), (0.07, 0.27, 0), 0.055, 12, GUN)
    solid.rod("paint", (0, 0.27, 0), (0.05, 0.72, -0.08), 0.042, 10, ORANGE, r2=0.034)
    solid.rod("metal", (-0.02, 0.72, -0.08), (0.12, 0.72, -0.08), 0.045, 12, GUN)
    solid.rod("paint", (0.05, 0.72, -0.08), (-0.02, 0.62, 0.32), 0.034, 10, ORANGE, r2=0.026)
    solid.rod("metal", (-0.02, 0.62, 0.32), (-0.02, 0.42, 0.40), 0.018, 8, STEEL, r2=0.006)
solid.box("paint", 13.05, T, -9.75, 13.4, T + 0.16, -9.5, RED, 0.015)
solid.rod("metal", (13.1, T + 0.2, -9.625), (13.35, T + 0.2, -9.625), 0.01, 6, STEEL)
paper(11.75, T + 0.003, -9.62, 0.4)
paper(11.9, T + 0.004, -9.75, -0.2, "sketch")
# Repair bench: an opened pump and samples.
bench(22, -8)
monitor(20.95, T, -8.2, 0.35, 3)
monitor(21.55, T, -8.3, 0.0, 7)
keyboard(21.35, T, -7.75)
with solid.at(22.75, T, -8.05, 0.3):
    solid.box("metal", -0.36, 0, -0.2, 0.36, 0.04, 0.2, GUN, 0.01)
    solid.rod("paint", (-0.3, 0.2, 0), (0.05, 0.2, 0), 0.16, 18, (0.07, 0.16, 0.22))
    solid.rod("metal", (0.05, 0.2, 0), (0.09, 0.2, 0), 0.185, 18, GUN)
    solid.rod("metal", (0.09, 0.2, 0), (0.33, 0.2, 0), 0.035, 10, STEEL)
    for k in range(8):
        t = math.tau * k / 8
        solid.rod("metal", (0.09, 0.2 + math.sin(t) * 0.15, math.cos(t) * 0.15), (0.105, 0.2 + math.sin(t) * 0.15, math.cos(t) * 0.15), 0.014, 6, STEEL)
    for k in range(5):
        solid.box("paint", -0.27 + k * 0.065, 0.03, -0.17, -0.245 + k * 0.065, 0.37, 0.17, (0.07, 0.16, 0.22), 0.004)
for k in range(5):  # sample tubes
    x = 22.0 + k * 0.05
    solid.rod("metal", (x, T, -7.62), (x, T + 0.04, -7.62), 0.02, 8, GUN)
    glowing.rod("teal", (x, T + 0.04, -7.62), (x, T + 0.10 + 0.012 * (k % 3), -7.62), 0.011, 8)
for k in range(4):  # tools
    solid.rod("metal", (22.4 + k * 0.09, T + 0.012, -7.62), (22.45 + k * 0.09, T + 0.012, -7.5 - 0.02 * k), 0.01, 6, STEEL)
paper(20.75, T + 0.003, -7.65, 0.15, "sketch")
for x, z, a, k in ((14.9, -11.3, 0.7, "memo"), (15.5, -8.2, 2.2, "sketch"), (24.9, -9.5, 1.2, "memo"), (19.4, -6.3, 4.0, "memo")):
    paper(x, 0.0185, z, a, k)

# ---------------------------------------------------------------- equipment on the walls
E_, N_, W_, S_ = Wall("E"), Wall("N"), Wall("W"), Wall("S")
# Main breaker. The game puts its status light at (29.8, 1.2, -10).
E_.box("paint", -10.75, 0.42, 0.0, -9.25, 2.35, 0.19, (0.16, 0.18, 0.19), 0.025)
E_.box("paint", -10.68, 0.50, 0.18, -10.03, 2.27, 0.215, (0.20, 0.225, 0.235), 0.015)
E_.box("paint", -9.97, 0.50, 0.18, -9.32, 2.27, 0.215, (0.20, 0.225, 0.235), 0.015)
E_.box("metal", -10.2, 0.85, 0.2, -9.8, 1.55, 0.235, GUN, 0.015)
E_.box("rubber", -10.03, 0.92, 0.23, -9.97, 1.48, 0.24, (0.006, 0.006, 0.007), 0)
for s in (-10.12, -9.88):
    E_.rod("metal", (s, 1.0, 0.24), (s, 1.28, 0.30), 0.012, 8, STEEL)
E_.rod("paint", (-10.16, 1.29, 0.30), (-9.84, 1.29, 0.30), 0.024, 10, RED)
E_.card(decals, "decal", -10.36, 1.9, 0.2165, 0.5, 0.364, SIGN["volt"][0])
E_.card(decals, "decal", -9.64, 1.98, 0.2165, 0.5, 0.103, TAGS["stop"])
for i in range(3):
    E_.card(glowing, "led", -9.78 + i * 0.13, 1.78, 0.2165, 0.05, 0.05, (0, 0, 1, 1))
for i, s in enumerate((-10.55, -10.3, -10.05, -9.7, -9.45)):
    E_.pipe("metal", [(s, 2.3, 0.1), (s, 3.0 if i % 2 else 4.7, 0.1), (s, 3.02 if i % 2 else 5.35, 0.1)], 0.035, 8, GUN, flange=0.9)
E_.box("rubber", -10.9, 0.012, 0.0, -9.1, 0.028, 0.95, (0.02, 0.02, 0.022), 0.006, hide=False)
c = E_.p(-10, 0.031, 0.99)
decals.card("decal", c, (0, 0, 0.9), (0.05, 0, 0), (0, 0.88, 3, 0.998))
# Room switch, status light at (15, 1.2, -3.2).
N_.box("paint", 14.72, 0.88, 0.04, 15.28, 1.62, 0.12, (0.16, 0.18, 0.19), 0.02)
N_.box("metal", 14.88, 0.94, 0.115, 15.12, 1.34, 0.135, GUN, 0.01)
N_.pipe("metal", [(15.0, 1.6, 0.08), (15.0, 3.08, 0.08)], 0.025, 8, GUN)
# Control station of the upper level at (29.8, 3.6, -17).
E_.box("paint", -18.35, 2.41, 0, -15.65, 3.22, 0.24, RIB, 0.03)
with solid.at(29.72, 3.26, -17, yaw=-math.pi / 2, pitch=-1.0), glowing.at(29.72, 3.26, -17, yaw=-math.pi / 2, pitch=-1.0):
    solid.box("paint", -1.35, -0.18, -0.06, 1.35, 0.16, 0.0, LOWER, 0.015)
    for k in range(20):
        a = -1.2 + (k % 10) * 0.125
        solid.box("rubber", a, -0.12 + 0.11 * (k // 10), -0.005, a + 0.08, -0.06 + 0.11 * (k // 10), 0.014, rnd.choice([WHITE, WHITE, ORANGE, RED, (0.03, 0.1, 0.16)]), 0.006)
    glowing.card("screen", (0.75, 0, 0.002), (0.45, 0, 0), (0, 0.13, 0), screen_uv(1))
for i, k in enumerate((2, 0, 3)):
    wall_screen(E_, -17.95 + i * 0.95, 3.95, k, 0.82, 0.08)
# Window-like screens over the deck.
for s, k in ((21.4, 4), (24.0, 6)):
    wall_screen(S_, s, 4.05, k, 1.5, 0.08)
S_.card(decals, "decal", 27.2, 4.0, 0.05, 1.5, 0.27, at(0, 670, 470, 84))
decals.card("decal", (16.4, 4.2, Z1 - 0.045), (-0.95, 0, 0), (0, 0.73, 0), at(20, 412, 300, 236))

# Servers in the rack on the deck (26.75..29.25, 2.4..4.2, -21..-20).
for i in range(3):
    x0, x1 = 26.77 + i * 0.83, 27.58 + i * 0.83
    solid.box("paint", x0, 2.405, -20.98, x1, 4.2, -20.04, (0.03, 0.034, 0.04), 0.015)
    for k in range(12):
        y = 2.52 + k * 0.135
        solid.box("metal", x0 + 0.06, y, -20.05, x1 - 0.06, y + 0.115, -20.015, DARK if k % 3 else GUN, 0.006)
        for q in range(rnd.randrange(2, 7)):
            glowing.card("led" if rnd.random() < 0.8 else "amber", (x0 + 0.14 + q * 0.05, y + 0.06, -20.0135), (0.009, 0, 0), (0, 0.009, 0))

# Fan high on the west wall, blades are a separate moving part.
FAN = (X0 + 0.3, 4.2, -10.6)
with solid.at(*FAN, yaw=math.pi / 2, pitch=math.pi / 2):
    solid.lathe("paint", [(0.62, -0.26), (0.62, 0.10), (0.68, 0.14), (0.60, 0.16), (0.56, 0.10), (0.56, -0.26)], 28, RIB)
    solid.lathe("rubber", [(0.56, -0.25), (0, -0.25)], 28, (0.004, 0.004, 0.005))
    for k in range(4):
        with solid.at(yaw=k * math.pi / 4):
            solid.box("metal", -0.6, 0.12, -0.008, 0.6, 0.135, 0.008, GUN, 0)
    solid.lathe("metal", [(0.30, 0.135), (0.30, 0.12), (0.285, 0.12), (0.285, 0.135)], 24, GUN)
fan = Model("GEO_fan", 10)
fan.lathe("metal", [(0, 0.05), (0.10, 0.04), (0.12, -0.05)], 14, GUN)
for k in range(5):
    with fan.at(yaw=k * math.tau / 5):
        with fan.at(0, 0, 0, roll=0, pitch=0):
            fan.box("metal", 0.09, -0.006, -0.10, 0.53, 0.006, 0.10, GUN, 0.004)

# Gas bottles in two corners, held by a strap.
for x, z in ((8.36, -3.42), (8.62, -3.38), (29.78, -13.72)):
    c = rnd.choice([(0.07, 0.16, 0.22), ORANGE])
    with solid.at(x, 0.012, z):
        solid.lathe("paint", [(0.10, 0), (0.115, 0.02), (0.115, 1.2), (0.09, 1.32), (0.04, 1.38), (0.035, 1.45), (0, 1.45)], 14, c)
        solid.lathe("metal", [(0.05, 1.42), (0.05, 1.54), (0, 1.54)], 10, STEEL)
        solid.lathe("rubber", [(0.119, 0.85), (0.119, 0.9)], 14, (0.012, 0.012, 0.014))
# Fire extinguisher beside the second door.
with solid.at(24.05, 0.75, Z1 - 0.13):
    solid.lathe("paint", [(0.06, 0), (0.075, 0.02), (0.075, 0.42), (0.03, 0.50), (0.03, 0.54), (0, 0.54)], 14, RED)
    solid.pipe("rubber", [(0, 0.54, 0), (0.1, 0.55, 0), (0.1, 0.2, 0.0)], 0.012, 6, (0.012, 0.012, 0.014))

# Security cameras.
security_camera(8.7, -4.9, 2.2)
security_camera(29.5, -12.0, -1.1)

# Emergency lamps, dark while the power is on.
for w, s, h in ((N_, 12.0, 3.95), (N_, 26.0, 3.95), (W_, -19.0, 3.95), (S_, 12.6, 3.95), (E_, -8.0, 3.95), (S_, 20.0, 5.05), (E_, -20.0, 5.0), (E_, -12.8, 1.75)):
    emergency_lamp(w, s, h, 60 if h > 2 else 24)
lamp_light(LIGHT_OFF, "stairs", (15.9, 1.6, -14.4), (0.3,), 5, (1.0, 0.42, 0.1), kind="POINT")
for x, z in ((12, -3.6), (26, -3.6)):
    lamp_light(LIGHT_ON, "door", (x, 3.0, z), (0.2,), 7, (1.0, 0.42, 0.1), kind="POINT")
for x, z in ((12, -1.6), (26, -1.6), (6.4, -19)):  # light from the neighbouring rooms, so the outer frames are not black
    lamp_light(LIGHT_ON, "outside", (x, 3.2, z), (0.5,), 60, (0.9, 0.95, 1), kind="POINT")
    lamp_light(LIGHT_OFF, "outside", (x, 3.2, z), (0.5,), 9, (1, 0.45, 0.35), kind="POINT")

for x, y, z in ((9.6, 1.6, -21.8), (29.7, 4.6, -12.3)):
    socket(f"steam_{x}", (x, y, z), fx="steam")

solid_ob = solid.build(STATIC, M)
decal_ob = decals.build(LIVE, M)
glow_ob = glowing.build(LIVE, M)
glass_ob = tank_glass.build(LIVE, M)
fluid_ob = tank_fluid.build(LIVE, M)
fan_ob = fan.build(LIVE, M)
socket("fan", FAN, fx="fan")
fan_ob.location = (FAN[0], -FAN[2], FAN[1])
fan_ob.rotation_mode = "QUATERNION"
fan_ob.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector((1, 0, 0)))

tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in (solid_ob, decal_ob, glow_ob, glass_ob, fluid_ob, fan_ob)}
print("TRIANGLES", tris, "total", sum(tris.values()))

UNLIT = [glass_ob, fluid_ob, specimen, decal_ob]
PANORAMA = (14.6, 1.9, -11.8)
VIEWS = (((11.6, 2.3, -3.9), (18, 1.4, -13), True), ((27.5, 4.3, -15), (14, 1.2, -9), True), ((11.6, 2.3, -3.9), (18, 1.4, -13), False))
exec(open(os.path.join(HERE, "bake.py"), encoding="utf-8").read())
