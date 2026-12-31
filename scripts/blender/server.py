"""Server room of the office map (x 8..30, z 3..22): ten rows of racks in the dark. Something came through the ceiling here.

Run it like lab.py. The boss broke in at (20.25, 0, 12.5), long before a match begins. Rules for geometry near players are the same as in lab.py.
"""
import os

ROOM = "server"
X0, X1, Z0, Z1, H = 8.15, 30.0, 3.15, 22.0, 5.4
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, "room.py"), encoding="utf-8").read())
VIEWS = (((16.7, 2.0, 4.0), (17.4, 1.5, 20), True), ((10, 2.0, 12.5), (28, 2.4, 12.5), True), ((10, 2.0, 12.5), (28, 2.4, 12.5), False))
LOWER, UPPER, ACCENT = (0.05, 0.068, 0.085), (0.13, 0.165, 0.19), (0.015, 0.26, 0.25)
RACKS = [(x, z) for x in (11.5, 15, 18.5, 22, 25.5) for z in (9, 16)]
GX, GZ = 20.25, 12.5

# ---------------------------------------------------------------- walls
wall("S", X0, 12.28, ["plain", "vent"])
wall("S", 15.72, 25.78, ["vent", "volt", "pipes", 7, "vent"])
wall("S", 28.22, X1, ["plain"])
wall("N", X0, X1, ["vent", "pipes", "plain", "vent", "plain", "plain", "vent", "pipes", "vent"])
wall("W", Z0, 6.08, ["plain"])
wall("W", 7.92, 17.53, ["vent", 2, "vent", "poster2"])
wall("W", 20.47, Z1, ["exit"])
wall("E", Z0, 11.03, ["plain", "plain", "vent"])
wall("E", 13.97, Z1, ["vent", 6, "vent", "volt"])
passages([("S", 14, 3, "corridor"), ("S", 27, 2, "corridor"), ("W", 19, 2.5, "meeting"), ("E", 12.5, 2.5, "canteen")], [])
crawl("W", 6.2, 7.8)
S_, N_, W_, E_ = Wall("S"), Wall("N"), Wall("W"), Wall("E")
switch_box(S_, 10.8)

# ---------------------------------------------------------------- floor: raised slabs, grated between the racks with light below
floor_tiles(11, 10, lambda x, z: 0.50 + 0.2 * rnd.random())
AISLES = (13.25, 16.75, 20.25, 23.75)
for x in AISLES:
    for z0 in (6.5, 13.5):
        for i in range(5):
            c = 0.5 + 0.3 * rnd.random()
            solid.box("tread", x - 0.5, 0.0, z0 + i + 0.005, x + 0.5, 0.0175, z0 + i + 0.995, (c, c, c), 0.004, "y")
        for s in (-1, 1):
            solid.box("metal", x + s * 0.5, 0.0, z0, x + s * 0.60, 0.0165, z0 + 5, DARK, 0.003, "y")
            glowing.box("teal", x + s * 0.535, 0.010, z0 + 0.05, x + s * 0.565, 0.0185, z0 + 4.95, bevel=0, skip="y")
for a, b in (((9.4, 12.5), (18.4, 12.5)), ((22.2, 12.5), (28.9, 12.5))):
    l = b[0] - a[0]
    for s in (-0.95, 0.95):
        decals.card("decal", ((a[0] + b[0]) / 2, 0.0168, 12.5 + s), (l / 2, 0, 0), (0, 0, -0.05), (0, LINE[1], l / 3, LINE[3]))
# Where it landed: scorched, clawed slabs.
for w_, d_, yaw, k in ((3.6, 2.6, 0.4, "stain"), (3.0, 2.2, 2.3, "stain"), (1.7, 1.5, 0.9, "claws"), (1.5, 1.4, 3.9, "claws"), (1.3, 1.2, 5.3, "claws")):
    dx, dz = (0, 0) if k == "stain" else (math.sin(yaw) * 1.25, math.cos(yaw) * 1.2)
    decals.card("sign", (GX + dx, 0.0190 + yaw * 0.0002, GZ + dz), (math.cos(yaw) * w_ / 2, 0, -math.sin(yaw) * w_ / 2), (-math.sin(yaw) * d_ / 2, 0, -math.cos(yaw) * d_ / 2), SIGN[k][0])
for i in range(26):  # splinters, flat enough to walk over
    t, q = rnd.random() * math.tau, 0.5 + rnd.random() ** 0.6 * 1.6
    with solid.at(GX + math.sin(t) * q, 0.012, GZ + math.cos(t) * q, rnd.random() * 6):
        s = rnd.uniform(0.03, 0.10)
        solid.prism("concrete" if i % 3 else "metal", [(-s, -s * 0.7), (s * 0.9, -s * 0.5), (s * 0.2, s)], 0, rnd.uniform(0.01, 0.028), "y", (0.45, 0.46, 0.48))

# ---------------------------------------------------------------- racks: 1 x 2.3 x 5 m, six cabinets each. Fronts look to +X, cables hang at the back.


def rack(cx, cz, seed):
    r = random.Random(seed)
    with solid.at(cx, 0, cz), glowing.at(cx, 0, cz), decals.at(cx, 0, cz):
        solid.box("rubber", -0.46, 0, -2.47, 0.46, 0.08, 2.47, (0.010, 0.010, 0.012), 0.004)
        n, w_ = 6, 5.0 / 6
        for i in range(n):
            a = -2.5 + i * w_
            dead = r.random() < 0.16
            shade = r.uniform(0.85, 1.15)
            solid.box("paint", -0.49, 0.08, a + 0.004, 0.455, 2.3, a + w_ - 0.004, tuple(c * shade for c in (0.036, 0.042, 0.050)), 0.012, "y")
            for s in (a + 0.012, a + w_ - 0.052):  # door frame
                solid.box("metal", 0.45, 0.10, s, 0.495, 2.27, s + 0.04, DARK, 0.006)
            for y0, y1 in ((0.10, 0.15), (2.20, 2.27)):
                solid.box("metal", 0.45, y0, a + 0.05, 0.495, y1, a + w_ - 0.05, DARK, 0.006)
            y = 0.17
            while y < 2.12:
                k = r.choice((1, 1, 2, 2, 4))
                h = min(0.044 * k + 0.012, 2.19 - y)
                kind = r.random()
                c = r.choice(((0.05, 0.055, 0.06), (0.09, 0.095, 0.10), (0.03, 0.034, 0.04), (0.14, 0.145, 0.15)))
                if kind > 0.10:
                    solid.box("metal" if c[0] > 0.08 else "rubber", 0.44, y, a + 0.06, 0.470, y + h - 0.006, a + w_ - 0.06, c, 0, "xzZ")
                    if k > 1:
                        for q in range(2 if k == 2 else 3):  # drives or grille
                            z0 = a + 0.08 + q * 0.2
                            solid.box("rubber", 0.468, y + 0.010, z0, 0.476, y + h - 0.016, z0 + 0.17, (0.012, 0.013, 0.015), 0, "xzZ")
                    if not dead:
                        m = "amber" if r.random() < 0.10 else "led" if r.random() < 0.72 else "teal"
                        for q in range(r.randrange(1, 5 if k == 1 else 4)):
                            glowing.card(m, (0.4775, y + h * 0.5, a + w_ - 0.09 - q * 0.032), (0, 0, -0.0075), (0, 0.006, 0))
                y += h
            if r.random() < 0.12 and not dead:  # console
                glowing.card("screen", (0.4785, 1.32, a + w_ / 2), (0, 0, -0.26), (0, 0.19, 0), screen_uv(r.choice((1, 2, 7))))
            solid.rod("metal", (0.505, 1.0, a + 0.05), (0.505, 1.28, a + 0.05), 0.008, 6, STEEL)
            for q in range(4):  # back: cable bundle and vents
                z0 = a + 0.14 + q * 0.03
                solid.pipe("rubber", [(-0.495, 0.3 + r.random() * 0.5, z0), (-0.497, 1.5, z0 + r.uniform(-0.03, 0.06)), (-0.45, 2.34, z0 + 0.08), (-0.2, 2.62, z0 + 0.08)], 0.010, 4,
                           r.choice(((0.012, 0.012, 0.014), (0.02, 0.05, 0.09), (0.10, 0.012, 0.01), (0.02, 0.09, 0.08))), bend=0.12, steps=1)
            for q in range(6):
                solid.box("rubber", -0.494, 0.5 + q * 0.25, a + 0.36, -0.488, 0.62 + q * 0.25, a + w_ - 0.08, (0.006, 0.006, 0.007), 0, "X")
        glowing.box("teal", 0.462, 2.302, -2.44, 0.488, 2.312, 2.44, bevel=0, skip="y")
        # Ends with the number of the row.
        for s in (-1, 1):
            solid.box("paint", -0.44, 0.14, s * 2.475, 0.40, 2.24, s * 2.5, tuple(c * 1.6 for c in LOWER), 0.008)
            decals.card("decal", (0, 1.95, s * 2.5015), (s * 0.28, 0, 0), (0, 0.058, 0), TAGS["a1" if cx < 18 else "a2"])
            decals.card("decal", (0, 0.24, s * 2.5015), (s * 0.40, 0, 0), (0, 0.05, 0), (0, 0.88, 1, 0.998))
        # Tray above, 2.6 m and higher.
        for s in (-0.30, 0.30):
            solid.box("metal", s - 0.012, 2.72, -2.9, s + 0.012, 2.80, 2.9, GUN, 0.003)
        for q in range(15):
            solid.box("metal", -0.29, 2.73, -2.8 + q * 0.4, 0.29, 2.745, -2.77 + q * 0.4, GUN, 0)
        for q in range(4):
            solid.pipe("rubber", [(-0.2 + q * 0.11, 2.77, -2.9), (-0.18 + q * 0.11, 2.765, 0), (-0.2 + q * 0.11, 2.77, 2.9)], 0.028, 6, ((0.012, 0.012, 0.014), (0.02, 0.05, 0.09), (0.012, 0.012, 0.014), (0.02, 0.09, 0.08))[q], bend=0.2, steps=1)
        for z in (-2.4, 0, 2.4):
            for s in (-0.30, 0.30):
                solid.rod("metal", (s, 2.76, z), (s, 4.98, z), 0.008, 5, GUN, caps=False)


for i, (x, z) in enumerate(RACKS):
    rack(x, z, 40 + i)
for z in (6.0, 12.5, 19.1):  # cross trays
    x1 = 26 if z != 12.5 else 18.9
    for s in (-0.2, 0.2):
        solid.box("metal", 11, 2.94, z + s - 0.012, x1, 3.02, z + s + 0.012, GUN, 0.003)
    for q in range(int((x1 - 11) / 0.5)):
        solid.box("metal", 11.1 + q * 0.5, 2.95, z - 0.19, 11.13 + q * 0.5, 2.965, z + 0.19, GUN, 0)
    for q in range(3):
        solid.pipe("rubber", [(11, 2.99, z - 0.11 + q * 0.11), (x1, 2.99, z - 0.11 + q * 0.11)], 0.032, 6, ((0.012, 0.012, 0.014), (0.02, 0.05, 0.09), (0.10, 0.012, 0.01))[q])

# ---------------------------------------------------------------- ceiling, with the hole
R = 1.9
solid.box("concrete", X0, H, Z0, GX - R, H + 0.1, Z1, (0.20, 0.22, 0.25), 0, "Y")
solid.box("concrete", GX + R, H, Z0, X1, H + 0.1, Z1, (0.20, 0.22, 0.25), 0, "Y")
solid.box("concrete", GX - R, H, Z0, GX + R, H + 0.1, GZ - R, (0.20, 0.22, 0.25), 0, "Y")
solid.box("concrete", GX - R, H, GZ + R, GX + R, H + 0.1, Z1, (0.20, 0.22, 0.25), 0, "Y")
rim = [(GX + math.sin(math.tau * i / 22) * (1.35 + 0.42 * rnd.random()), GZ + math.cos(math.tau * i / 22) * (1.35 + 0.42 * rnd.random())) for i in range(22)]
for (ax, az), (bx, bz) in zip(rim, rim[1:] + rim[:1]):  # broken edge: slabs from the rim out to the square, and the thickness of the ceiling
    def out(x, z):
        k = R / max(abs(x - GX), abs(z - GZ))
        return GX + (x - GX) * k, GZ + (z - GZ) * k
    (cx, cz), (dx, dz) = out(bx, bz), out(ax, az)
    solid.face([solid.vert((x, H, z), (0, -1, 0), (x / 3, z / 3), (0.20, 0.22, 0.25)) for x, z in ((ax, az), (bx, bz), (cx, cz), (dx, dz))], "concrete")
    nx, nz = GX - (ax + bx) / 2, GZ - (az + bz) / 2
    solid.face([solid.vert((x, y, z), (nx, 0, nz), ((x + z) / 3, y / 3), (0.30, 0.31, 0.32)) for x, y, z in ((ax, H, az), (bx, H, bz), (bx, H + 0.45, bz), (ax, H + 0.45, az))], "concrete")
for i in range(4):  # corners of the square that the slabs leave open
    sx, sz = ((1, 1), (1, -1), (-1, -1), (-1, 1))[i]
    solid.face([solid.vert((x, H + 0.002, z), (0, -1, 0), (x / 3, z / 3), (0.20, 0.22, 0.25)) for x, z in ((GX + sx * R, GZ + sz * R), (GX + sx * R, GZ + sz * 0.9), (GX + sx * 0.9, GZ + sz * R))], "concrete")
solid.box("rubber", GX - 3, 7.4, GZ - 3, GX + 3, 7.5, GZ + 3, (0.004, 0.004, 0.005), 0, "Y")
for s in (-1, 1):
    solid.box("rubber", GX + s * 2.4, H + 0.1, GZ - 3, GX + s * 2.5, 7.5, GZ + 3, (0.006, 0.006, 0.007), 0)
    solid.box("rubber", GX - 3, H + 0.1, GZ + s * 2.4, GX + 3, 7.5, GZ + s * 2.5, (0.006, 0.006, 0.007), 0)
for i in range(13):  # bent reinforcement
    t = math.tau * i / 13 + rnd.uniform(-0.1, 0.1)
    e = (math.sin(t), math.cos(t))
    q = 1.75
    solid.pipe("metal", [(GX + e[0] * q, H + 0.2, GZ + e[1] * q), (GX + e[0] * (q - 0.5), H + 0.15, GZ + e[1] * (q - 0.5)), (GX + e[0] * (q - rnd.uniform(0.6, 0.9)), H - rnd.uniform(0.3, 0.95), GZ + e[1] * (q - 0.75))], 0.013, 6, (0.30, 0.20, 0.14), bend=0.25)
for i in range(7):  # cables, some of them still live
    t = rnd.random() * math.tau
    x, z, low = GX + math.sin(t) * 1.1, GZ + math.cos(t) * 1.1, rnd.uniform(2.85, 3.9)
    solid.pipe("rubber", [(x, 7.0, z), (x + 0.05, 5.0, z), (x + 0.1, low, z + 0.06), (x + rnd.uniform(0.2, 0.4), low + 0.25, z + 0.15)], 0.018, 6, rnd.choice(((0.012, 0.012, 0.014), (0.10, 0.012, 0.01), (0.02, 0.05, 0.09))), bend=0.3)
    if i < 2:
        socket(f"sparks_hole_{i}", (x + 0.1, low, z + 0.06), fx="sparks")
socket("steam_hole", (GX + 1.0, 5.2, GZ + 0.6), fx="steam")
lamp_light(LIGHT_ON, "hole", (GX, 5.9, GZ), (1.2,), 85, (1.0, 0.36, 0.12), kind="POINT")
lamp_light(LIGHT_OFF, "hole", (GX, 5.9, GZ), (1.2,), 40, (1.0, 0.16, 0.05), kind="POINT")
for x in (10.4, 14.0, 17.2, 23.4, 27.2):  # beams
    solid.box("paint", x - 0.02, 5.0, Z0, x + 0.02, H, Z1, RIB, 0.004)
    solid.box("paint", x - 0.13, 4.96, Z0, x + 0.13, 5.0, Z1, RIB, 0.01)
for z, r_ in ((5.1, 0.30), (17.8, 0.30)):  # air ducts with outlets
    solid.pipe("metal", [(X0, 4.55, z), (X1, 4.55, z)], r_, 16, (0.40, 0.43, 0.46), flange=1.9)
    for x in (12.0, 16.0, 20.0, 24.0, 28.0):
        solid.box("metal", x - 0.28, 4.10, z - 0.2, x + 0.28, 4.32, z + 0.2, (0.40, 0.43, 0.46), 0.015)
        for i in range(4):
            solid.box("metal", x - 0.24, 4.085, z - 0.16 + i * 0.09, x + 0.24, 4.105, z - 0.12 + i * 0.09, DARK, 0.003)
        for s in (-0.32, 0.32):
            solid.rod("metal", (x - 1, 4.55, z + s), (x - 1, 5.38, z + s), 0.01, 5, GUN, caps=False)
socket("steam_a", (12.0, 4.0, 5.1), fx="steam")
socket("steam_b", (24.0, 4.0, 17.8), fx="steam")
for x, z in ((13.25, 9.0), (16.75, 9.0), (23.75, 9.0), (13.25, 16.0), (20.25, 16.6), (23.75, 16.0), (28.2, 12.4), (9.7, 12.4), (28.2, 5.4)):  # few lamps, along the aisles
    strip_lamp(x, 4.35, z, 46, math.pi / 2, 0.62)
broken_lamp(17.0, 3.95, 15.2, 1.4, 0.4)
for x in AISLES:  # what the lines in the floor give
    for z in (9.0, 16.0):
        lamp_light(LIGHT_ON, "line", (x, 0.12, z), (0.9, 4.6), 5.5, (0.10, 0.85, 0.75), rot=(math.pi, 0, 0))

# ---------------------------------------------------------------- north wall: name of the room and the state of the core
letters = Model("GEO_letters", 8)
N_.box("paint", 14.6, 3.55, 0.03, 24.0, 4.75, 0.17, RIB, 0.03)
text(letters, "teal", "LÕI DỮ LIỆU", N_.p(19.3, 4.28, 0.176), 0.56, (-1, 0, 0))
text(letters, "amber", "TỰ HỌC: KHÔNG THỂ DỪNG", N_.p(19.3, 3.80, 0.1765), 0.20, (-1, 0, 0))
for i, k in enumerate((1, 3, 0, 7)):
    wall_screen(N_, 16.6 + i * 1.75, 2.32, k, 1.35, 0.14)
lamp_light(LIGHT_ON, "name", (19.3, 4.2, 21.2), (4, 0.4), 22, (0.15, 0.9, 0.8), rot=(math.radians(-90), 0, 0))
# Switch panel at (29.8, 1.2, 6), a station of the match.
E_.box("paint", 5.30, 0.5, 0, 6.70, 2.05, 0.13, (0.10, 0.12, 0.13), 0.02)
E_.box("rubber", 5.38, 0.58, 0.12, 6.62, 1.97, 0.135, (0.006, 0.006, 0.007), 0)
for k in range(8):
    y = 0.64 + k * 0.16
    E_.box("metal", 5.42, y, 0.13, 6.58, y + 0.11, 0.145, DARK if k % 2 else GUN, 0.003)
    for q in range(16):
        s = 5.50 + q * 0.066
        E_.box("rubber", s, y + 0.03, 0.144, s + 0.04, y + 0.065, 0.1465, (0.004, 0.004, 0.005), 0)
        if rnd.random() < 0.7:
            E_.card(glowing, "led" if rnd.random() < 0.85 else "amber", s + 0.02, y + 0.085, 0.1465, 0.016, 0.012, (0, 0, 1, 1))
    if k % 2:
        E_.pipe("rubber", [(5.52 + k * 0.05, y + 0.045, 0.146), (5.62 + k * 0.05, y - 0.03, 0.158), (6.1, y - 0.06, 0.158), (6.3, y + 0.045 - 0.16, 0.146)], 0.006, 5, ((0.02, 0.05, 0.09), (0.02, 0.09, 0.08))[k % 4 == 1], bend=0.06, steps=2)
E_.pipe("metal", [(5.6, 2.05, 0.07), (5.6, 3.08, 0.07)], 0.032, 8, GUN)
E_.pipe("metal", [(6.4, 2.05, 0.07), (6.4, 3.08, 0.07)], 0.032, 8, GUN)
E_.card(decals, "sign", 17.8, 1.05, 0.066, 1.9, 0.95, SIGN["claws"][0])
W_.card(decals, "sign", 13.8, 1.05, 0.066, 1.7, 0.86, SIGN["claws"][0])
for w, s, h in ((S_, 9.4, 3.95), (S_, 20.6, 3.95), (N_, 12.0, 3.95), (N_, 27.2, 3.95), (W_, 10.6, 3.95), (W_, 16.2, 3.95), (E_, 8.6, 3.95), (E_, 15.6, 3.95), (E_, 20.4, 3.95)):
    emergency_lamp(w, s, h, 80)
for x, z in ((13.25, 9), (16.75, 16), (23.75, 9), (20.25, 16)):  # the lines run on batteries, faintly
    lamp_light(LIGHT_OFF, "line", (x, 0.12, z), (0.9, 4.6), 2.4, (0.10, 0.85, 0.75), rot=(math.pi, 0, 0))
security_camera(8.9, 21.2, 2.4)
security_camera(29.3, 3.9, -0.8)

finish((16.75, 1.9, 12.5), [letters])
