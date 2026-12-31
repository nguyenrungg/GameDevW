"""Cell of the boss (x 48..62, z -9..9): a bare, tall chamber around the ring that holds it. Three barred gates keep it shut.

Run it like lab.py. The boss stands at (55.2, 0, 0) until it is let out. Rules for geometry near players are the same as in lab.py.
The gates are an object of their own, GEO_gates, which the game lifts.
"""
import os

ROOM = "containment"
X0, X1, Z0, Z1, H = 48.15, 62.0, -9.0, 8.85, 5.4
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, "room.py"), encoding="utf-8").read())
VIEWS = (((49, 2.0, 7.5), (57, 1.2, -4), True), ((60.5, 2.2, -8), (50, 1.6, 4), True), ((40, 1.7, 0.4), (55, 1.5, 0), True), ((49, 2.0, 7.5), (57, 1.2, -4), False))
LOWER, UPPER, ACCENT = (0.12, 0.12, 0.125), (0.24, 0.245, 0.25), (0.45, 0.03, 0.02)
BX, BZ = 55.2, 0.0

# ---------------------------------------------------------------- walls
wall("W", Z0, -7.47, ["plain"])
wall("W", -4.53, -2.22, ["contain"])
wall("W", 2.22, Z1, ["plain", "vent", "plain"])
wall("N", X0, 49.8, ["plain"])
wall("N", 55.2, 57.03, ["plain"])
wall("N", 59.97, X1, ["vent"])
wall("E", Z0, Z1, ["vent", "plain", "plain", "plain", "plain", "plain", "plain", "vent"])
wall("S", X0, X1, ["plain", "vent", "plain", "plain", "vent", "plain"])
pane("N", 50, 55, 1.0, 2.8, False)
passages([("W", 0, 4, "hall"), ("W", -6, 2.5, "generator"), ("N", 58.5, 2.5, "security")], [])
S_, N_, W_, E_ = Wall("S"), Wall("N"), Wall("W"), Wall("E")
lamp_light(LIGHT_ON, "window", (52.5, 2.2, 10.6), (1.0,), 40, (0.7, 0.86, 1.0), kind="POINT")

# ---------------------------------------------------------------- floor: scarred slabs, and the ring
floor_tiles(7, 9, lambda x, z: 0.40 + 0.18 * rnd.random())
R = 2.3
for i in range(48):
    t0, t1 = math.tau * i / 48, math.tau * (i + 1) / 48
    decals.face([decals.vert((BX + math.sin(t) * r, 0.0168, BZ + math.cos(t) * r), (0, 1, 0), (u, v), (1, 1, 1))
                 for t, r, u, v in ((t0, R + 0.1, i / 5, 0.88), (t1, R + 0.1, (i + 1) / 5, 0.88), (t1, R + 0.36, (i + 1) / 5, 0.998), (t0, R + 0.36, i / 5, 0.998))], "decal")
with solid.at(BX, 0, BZ), glowing.at(BX, 0, BZ):
    solid.lathe("tread", [(R, 0.0), (R, 0.0165), (0, 0.0165)], 48, (0.45, 0.45, 0.47))
    glowing.lathe("emergency", [(R - 0.12, 0.018), (R - 0.16, 0.018)], 64)
    glowing.lathe("teal", [(1.32, 0.018), (1.28, 0.018)], 64)
    for i in range(12):
        with solid.at(yaw=i * math.tau / 12):
            solid.box("metal", -0.03, 0.012, 1.4, 0.03, 0.022, R - 0.22, GUN, 0.003, "y")
for w_, d_, dx, dz, yaw, k in ((2.6, 1.6, 2.2, 1.2, 0.4, "stain"), (2.8, 1.5, -2.8, -1.4, 2.3, "stain"), (1.7, 1.4, -3.6, 0.5, 1.6, "claws"), (1.6, 1.3, 1.6, -3.0, 2.8, "claws"), (1.6, 1.3, 0.4, 3.4, 0.2, "claws"), (1.5, 1.2, 4.2, 2.0, 1.2, "claws"), (2.4, 1.3, 2.4, 6.6, 0.8, "stain"), (1.5, 1.2, 3.2, 7.0, 3.1, "claws")):
    decals.card("sign", (BX + dx, 0.0190 + yaw * 0.0003, BZ + dz), (math.cos(yaw) * w_ / 2, 0, -math.sin(yaw) * w_ / 2), (-math.sin(yaw) * d_ / 2, 0, -math.cos(yaw) * d_ / 2), SIGN[k][0])
for i in range(40):  # splinters, flat enough to walk over
    t, q = rnd.random() * math.tau, 2.6 + rnd.random() * 3.6
    with solid.at(BX + math.sin(t) * q, 0.012, BZ + math.cos(t) * q, rnd.random() * 6):
        s = rnd.uniform(0.03, 0.10)
        solid.prism("concrete" if i % 3 else "metal", [(-s, -s * 0.7), (s * 0.9, -s * 0.5), (s * 0.2, s)], 0, rnd.uniform(0.01, 0.026), "y", (0.42, 0.42, 0.44))

# ---------------------------------------------------------------- ceiling, and the crown of the restraint: everything hangs above 3.7 m
slab_ceiling((0.22, 0.23, 0.24), (-7.4, -4.6, 4.6, 7.4), 0.36)
with solid.at(BX, 0, BZ), glowing.at(BX, 0, BZ):
    solid.lathe("metal", [(1.5, 4.0), (1.72, 4.0), (1.78, 4.08), (1.78, 4.32), (1.70, 4.40), (1.5, 4.40)], 40, GUN)
    solid.lathe("metal", [(1.5, 4.40), (1.5, 4.0)], 40, DARK, inside=True)
    glowing.lathe("emergency", [(1.55, 3.998), (1.66, 3.998)], 48)
    solid.lathe("paint", [(0, 4.5), (0.5, 4.5), (0.7, 4.7), (0.7, 5.38)], 24, RIB)
    for i in range(8):
        a = i * math.tau / 8
        with solid.at(yaw=a):
            solid.box("metal", -0.05, 4.62, 0.6, 0.05, 4.72, 1.7, GUN, 0.012)
            solid.rod("metal", (0, 4.38, 1.62), (0, 5.38, 1.62), 0.03, 8, STEEL)
        if i % 2:
            with solid.at(yaw=a):  # torn restraints
                l = rnd.uniform(0.25, 0.5)
                for k in range(int(l / 0.075)):
                    with solid.at(0, 3.98 - k * 0.075, 1.62, yaw=(k % 2) * math.pi / 2):
                        solid.pipe("metal", [(math.sin(t) * 0.028, math.cos(t) * 0.048, 0) for t in [math.tau * j / 6 for j in range(7)]], 0.010, 5, STEEL, bend=0.005, steps=1)
    for i in range(5):
        t = i * 1.3
        solid.pipe("rubber", [(math.sin(t) * 0.6, 4.7, math.cos(t) * 0.6), (math.sin(t) * 1.0, 4.45, math.cos(t) * 1.0), (math.sin(t + 0.4) * 1.45, 4.3, math.cos(t + 0.4) * 1.45)], 0.035, 7, ((0.012, 0.012, 0.014), (0.10, 0.012, 0.01), (0.02, 0.09, 0.08))[i % 3], bend=0.3)
for coll, w, c in ((LIGHT_ON, 46, (1.0, 0.24, 0.12)), (LIGHT_OFF, 16, (1.0, 0.10, 0.04))):
    lamp_light(coll, "crown", (BX, 3.9, BZ), (0.9,), w, c, kind="POINT")
socket("emergency_crown", (BX, 3.95, BZ), fx="emergency")
for x, z in ((50.4, -6.6), (50.4, 6.6), (60.2, -7.0), (60.2, 6.6)):
    high_bay(x, z, 125)
high_bay(50.2, 0.0, 110)
broken_lamp(58.6, 4.3, -2.6, 1.0, 0.45)
solid.pipe("metal", [(X0, 4.75, -8.3), (X1, 4.75, -8.3)], 0.28, 16, (0.40, 0.42, 0.45), flange=1.9)
for x, r, c in ((61.6, 0.08, RED), (61.35, 0.05, COPPER)):
    solid.pipe("metal" if c is COPPER else "paint", [(x, 4.7, Z0), (x, 4.7, Z1)], r, 10, c, flange=2.6)

# ---------------------------------------------------------------- pillars, 1 m square, with old claw marks
for px in (52.0, 58.4):
    for pz in (-5.4, 5.4):
        solid.box("concrete", px - 0.44, 0, pz - 0.44, px + 0.44, H, pz + 0.44, (0.40, 0.41, 0.42), 0.04)
        for sx in (-1, 1):
            for sz in (-1, 1):
                solid.box("metal", px + sx * 0.5, 0, pz + sz * 0.5, px + sx * 0.36, 3.4, pz + sz * 0.36, GUN, 0.02)
        for y in (0.0, 1.55, 3.2):
            solid.box("metal", px - 0.5, y, pz - 0.5, px + 0.5, y + (0.3 if y == 0 else 0.12), pz + 0.5, DARK, 0.02)
        s = -1 if px > 55 else 1
        decals.card("sign", (px + s * 0.443, 2.3, pz), (0, 0, -s * 0.34), (0, 0.4, 0), SIGN["claws"][0])
        decals.card("decal", (px, 0.9, pz - math.copysign(0.4425, pz)), (-math.copysign(0.34, pz), 0, 0), (0, 0.055, 0), (0, 0.88, 1, 0.998))

# ---------------------------------------------------------------- torn instruments along the east wall: x 60.9..61.9, z -2..2, 2.3 m high
with solid.at(61.4, 0, 0), glowing.at(61.4, 0, 0):
    solid.box("rubber", -0.46, 0, -1.96, 0.46, 0.08, 1.96, (0.01, 0.01, 0.012), 0.004)
    for i in range(4):
        a = -2.0 + i
        solid.box("paint", -0.42, 0.08, a + 0.01, 0.5, 2.3, a + 0.99, tuple(c * rnd.uniform(0.8, 1.2) for c in (0.13, 0.15, 0.16)), 0.02)
        if i == 1:  # ripped open
            solid.box("rubber", -0.43, 0.6, a + 0.14, -0.40, 1.9, a + 0.86, (0.006, 0.006, 0.007), 0.004)
            for k in range(7):
                z = a + 0.2 + k * 0.1
                solid.pipe("rubber", [(-0.42, 1.8, z), (-0.47, 1.4, z + 0.03), (-0.46, 1.0 - rnd.random() * 0.4, z - 0.05)], 0.012, 5, ((0.10, 0.012, 0.01), (0.02, 0.05, 0.09), (0.012, 0.012, 0.014))[k % 3], bend=0.2, steps=2)
            socket("sparks_rack", (60.9, 1.2, a + 0.5), fx="sparks")
        else:
            solid.box("rubber", -0.45, 1.2, a + 0.12, -0.41, 1.9, a + 0.88, (0.012, 0.013, 0.015), 0.01)
            if i != 3:
                glowing.card("screen", (-0.4515, 1.55, a + 0.5), (0, 0, 0.34), (0, 0.31, 0), screen_uv((5, 0, 7, 1)[i]))
            for k in range(5):
                glowing.card("emergency" if i == 3 else ("led", "amber", "led", "teal", "led")[k], (-0.4215, 0.95, a + 0.2 + k * 0.14), (0, 0, 0.02), (0, 0.02, 0))
        solid.box("metal", -0.46, 2.24, a + 0.01, 0.5, 2.3, a + 0.99, DARK, 0.008)
lamp_light(LIGHT_ON, "instruments", (60.2, 1.6, 0.4), (0.5,), 7, (0.4, 0.85, 1.0), kind="POINT")

# ---------------------------------------------------------------- writing on the walls
letters = Model("GEO_letters", 8)
E_.box("paint", -4.2, 3.55, 0.03, 4.2, 4.75, 0.17, RIB, 0.03)
text(letters, "emergency", "MẪU VẬT 07", E_.p(0, 4.27, 0.176), 0.56, (0, 0, 1))
text(letters, "amber", "KHÔNG MỞ CỔNG", E_.p(0, 3.79, 0.1765), 0.22, (0, 0, 1))
for w, s, h in ((S_, 51.0, 1.2), (S_, 57.6, 2.2), (E_, 6.0, 1.3), (W_, 5.4, 2.0), (E_, -6.2, 2.1)):
    w.card(decals, "sign", s, h, 0.068, 1.8, 0.95, SIGN["claws"][0])
for i in range(23):  # days, counted
    solid.rod("paint", S_.p(54.0 + (i // 5) * 0.42 + (i % 5) * 0.07, 1.95, 0.052), S_.p(54.0 + (i // 5) * 0.42 + (i % 5) * 0.07 + (0.02 if i % 5 < 4 else -0.3), 2.2 if i % 5 < 4 else 2.0, 0.052), 0.006, 4, (0.55, 0.55, 0.52))

# ---------------------------------------------------------------- gates: bars in a frame, inside of the walls. Their boxes: x 47.88..48.12 and z 8.88..9.12
gates = Model("GEO_gates", 9)


def gate(x, z, width, yaw):
    with gates.at(x, 0, z, yaw):
        h, w_ = 2.98, width / 2 - 0.02
        for y0, y1 in ((0.03, 0.17), (1.02, 1.12), (1.86, 1.96), (h - 0.24, h)):
            gates.box("metal", -w_, y0, -0.075, w_, y1, 0.075, GUN, 0.012)
        gates.box("paint", -w_, 0.17, -0.045, w_, 0.62, 0.045, (0.42, 0.24, 0.02), 0.01)
        for s in (-1, 1):
            gates.box("metal", s * w_, 0.03, -0.085, s * (w_ - 0.12), h, 0.085, DARK, 0.015)
            for k in range(-int(w_ / 0.3), int(w_ / 0.3) + 1):  # black stripes on the plate
                c = k * 0.3
                if abs(c) + 0.16 < w_ - 0.12:
                    gates.prism("rubber", [(c - 0.12, 0.19), (c - 0.02, 0.19), (c + 0.12, 0.60), (c + 0.02, 0.60)], s * 0.044, s * 0.0475, "z", (0.02, 0.02, 0.02))
        n = round((width - 0.3) / 0.19)
        for i in range(n):
            q = -w_ + 0.12 + (i + 0.5) * (2 * w_ - 0.24) / n
            gates.rod("metal", (q, 0.6, 0), (q, h - 0.2, 0), 0.026, 8, STEEL, caps=False)
        for s in (-1, 1):  # lock in the middle
            gates.box("metal", -0.22, 1.2, s * 0.03, 0.22, 1.76, s * 0.10, DARK, 0.02)
            gates.rod("paint", (0, 1.48, s * 0.09), (0, 1.48, s * 0.115), 0.11, 20, RED)


gate(48, 0, 4.0, math.pi / 2)
gate(48, -6, 2.5, math.pi / 2)
gate(58.5, 9, 2.5, 0)


def BORROW():
    return [bpy.data.objects["GEO_gates"]]


for w, s in ((S_, 53.2), (S_, 59.4), (E_, -4.6), (E_, 4.6), (W_, 7.6), (W_, -3.4), (N_, 56.1)):
    emergency_lamp(w, s, 3.95)
socket("steam_a", (49.4, 4.4, -8.0), fx="steam")
socket("steam_b", (60.6, 3.8, 7.8), fx="steam")

finish((52.6, 1.9, 3.0), [letters, gates])
