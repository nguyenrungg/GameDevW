"""Generator room of the office map (x 30..48, z -22..-3): two diesel machines that have run for days without anyone to watch them.

Run it like lab.py. Rules for geometry near players are the same as in lab.py.
"""
import os

ROOM = "generator"
X0, X1, Z0, Z1, H = 30.3, 47.85, -22.0, -3.15, 5.4
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, "room.py"), encoding="utf-8").read())
VIEWS = (((39.5, 2.0, -4.2), (36, 1.4, -18), True), ((46.5, 2.2, -21), (32, 1.4, -8), True), ((39.5, 2.0, -4.2), (36, 1.4, -18), False))
LOWER, UPPER, ACCENT = (0.13, 0.15, 0.10), (0.30, 0.32, 0.25), YELLOW
GREEN = (0.10, 0.20, 0.12)

# ---------------------------------------------------------------- walls
for side, a, b, kinds in (("N", X0, 37.28, ["volt", "pipes", "vent"]), ("N", 40.72, X1, ["plain", "vent", "volt"]),
                          ("S", X0, X1, ["vent", "pipes", "hatch", "plain", "vent", "pipes", "plain"]),
                          ("W", Z0, -7.47, ["pipes", "vent", "plain", "plain", "hatch", "volt"]), ("W", -4.53, Z1, ["plain"]),
                          ("E", Z0, -7.47, ["plain", "vent", "pipes", "vent", "contain", "plain"]), ("E", -4.53, Z1, ["plain"])):
    wall(side, a, b, kinds)
passages([("N", 39, 3, "hall"), ("W", -6, 2.5, "room"), ("E", -6, 2.5, "containment")], [])
S_, N_, W_, E_ = Wall("S"), Wall("N"), Wall("W"), Wall("E")
switch_box(N_, 42)
for coll, p in ((LIGHT_ON, 22), (LIGHT_OFF, 9)):
    lamp_light(coll, "cell", (49.4, 2.4, -6), (0.5,), p, (1.0, 0.22, 0.10), kind="POINT")

# ---------------------------------------------------------------- floor: oiled concrete, machines on striped islands, channels for the cables
floor_tiles(6, 6, lambda x, z: 0.42 + 0.14 * rnd.random(), "concrete", 3.0)
for z0 in (-11, -17):
    x0, x1, a, b = 33.1, 38.9, z0 - 1.6, z0 + 1.6
    for c, r, u in (((36, a), (2.9, 0), 6), ((36, b), (2.9, 0), 6)):
        decals.card("decal", (c[0], 0.0168, c[1]), (r[0], 0, 0), (0, 0, -0.09), (0, 0.88, u, 0.998))
    for x in (x0, x1):
        decals.card("decal", (x, 0.0168, z0), (0, 0, -1.6), (-0.09, 0, 0), (0, 0.88, 3.3, 0.998))
for z in (-14.2, -13.8):
    solid.box("metal", 30.6, 0, z - 0.03, 43.0, 0.0165, z + 0.03, DARK, 0.003, "y")
for i in range(24):
    x = 30.65 + i * 0.515
    solid.box("tread", x, 0, -14.17, x + 0.5, 0.0165, -13.83, (0.5, 0.5, 0.5), 0.003, "y")
cover(38.6, -11.6, 43.3, -11.6)
cover(38.6, -16.4, 42.9, -17.8)
for x, z, w_, d_, yaw in ((39.6, -12.9, 2.6, 1.4, 0.4), (33.4, -19.4, 2.8, 1.3, 1.2), (43.0, -16.2, 2.4, 1.3, 2.4), (36.4, -13.6, 2.2, 1.1, 0.1), (45.8, -7.0, 1.8, 1.1, 0.9)):
    decals.card("sign", (x, 0.0190 + yaw * 0.0002, z), (math.cos(yaw) * w_ / 2, 0, -math.sin(yaw) * w_ / 2), (-math.sin(yaw) * d_ / 2, 0, -math.cos(yaw) * d_ / 2), SIGN["stain"][0])
decals.card("sign", (46.3, 0.0198, -5.8), (0.9, 0, 0), (0, 0, -0.6), SIGN["claws"][0])
for x, z, a, k in ((40.6, -5.2, 0.7, "memo"), (32.0, -12.4, 2.1, "sketch"), (42.4, -13.0, 4.0, "memo")):
    paper(x, 0.0205, z, a, k)

# ---------------------------------------------------------------- ceiling
slab_ceiling((0.28, 0.29, 0.30), (-20.0, -16.0, -12.0, -8.0, -4.4))
solid.pipe("metal", [(X0, 4.55, -5.4), (X1, 4.55, -5.4)], 0.30, 16, (0.42, 0.44, 0.46), flange=1.9)
for z, r, c, m in ((-21.4, 0.09, YELLOW, "paint"), (-21.15, 0.05, STEEL, "metal"), (-20.95, 0.05, COPPER, "metal")):
    solid.pipe(m, [(X0, 4.7, z), (X1, 4.7, z)], r, 10, c, flange=2.6)
for x, z in ((33.0, -7.2), (39.4, -7.4), (45.6, -9.4), (41.2, -14.0), (32.2, -14.0), (41.0, -19.6), (33.6, -20.0)):
    high_bay(x, z, 105)
high_bay(46.4, -16.6, lit=False)


# ---------------------------------------------------------------- generators: 5 x 2.3 x 2.4 m around (36, z)
def genset(cz, tint, seed, running):
    r = random.Random(seed)
    with solid.at(36, 0, cz), glowing.at(36, 0, cz), decals.at(36, 0, cz):
        for s in (-1, 1):  # skid
            solid.box("metal", -2.5, 0, s * 0.95 - 0.14, 2.5, 0.24, s * 0.95 + 0.14, DARK, 0.02)
        for x in (-2.0, 0, 2.0):
            solid.box("metal", x - 0.12, 0.02, -1.1, x + 0.12, 0.2, 1.1, DARK, 0.015)
        solid.box("paint", -2.45, 0.24, -1.1, -0.55, 2.02, 1.1, tint, 0.04)  # alternator housing
        for s in (-1, 1):
            for i in range(9):
                solid.box("rubber", -2.2, 0.5 + i * 0.11, s * 1.1, -1.3, 0.55 + i * 0.11, s * 1.108, (0.008, 0.008, 0.009), 0)
                solid.box("paint", -2.24, 0.55 + i * 0.11, s * 1.1, -1.26, 0.585 + i * 0.11, s * 1.135, tint, 0.006)
            solid.box("metal", -1.15, 0.45, s * 1.09, -0.7, 1.75, s * 1.12, GUN, 0.01)
            decals.card("decal", (-0.925, 1.35, s * 1.1225), (s * 0.18, 0, 0), (0, 0.13, 0), SIGN["volt"][0])
            decals.card("decal", (0.0, 0.33, s * 1.2 - s * 0.108), (s * 2.4, 0, 0), (0, 0.06, 0), (0, 0.88, 5, 0.998))
        solid.box("paint", -0.5, 0.3, -0.62, 1.35, 1.25, 0.62, (0.16, 0.17, 0.17), 0.05)  # engine block
        for s in (-1, 1):
            for i in range(4):
                x = -0.25 + i * 0.42
                solid.box("metal", x - 0.15, 1.15, s * 0.28, x + 0.15, 1.52, s * 0.66, GUN, 0.03)
                solid.pipe("metal", [(x, 1.42, s * 0.6), (x, 1.42, s * 0.86), (x + 0.12, 1.62, s * 0.9)], 0.05, 8, (0.36, 0.20, 0.12), bend=0.08)
                solid.rod("rubber", (x, 1.5, s * 0.47), (x, 1.6, s * 0.47), 0.03, 8, (0.02, 0.02, 0.022))
            solid.pipe("metal", [(-0.35, 1.68, s * 0.9), (1.2, 1.68, s * 0.9), (1.45, 1.68, s * 0.5), (1.45, 2.0, 0.0 + s * 0.12)], 0.09, 10, (0.36, 0.20, 0.12), bend=0.15)
            solid.box("metal", -0.45, 0.42, s * 0.62, 1.3, 0.6, s * 0.78, STEEL, 0.02)
            for i in range(5):
                solid.rod("metal", (-0.3 + i * 0.36, 0.9, s * 0.62), (-0.3 + i * 0.36, 0.9, s * 0.66), 0.045, 8, STEEL)
        solid.lathe("metal", [(0, 1.5), (0.18, 1.5), (0.24, 1.6), (0.24, 1.86), (0.16, 1.96), (0, 1.96)], 18, GUN)
        solid.pipe("metal", [(1.45, 1.95, 0), (1.45, 3.0, 0), (1.45, 5.35, 0)], 0.15, 14, (0.40, 0.24, 0.15), flange=1.0)  # exhaust
        solid.box("paint", 1.62, 0.24, -1.1, 2.45, 2.3, 1.1, tint, 0.04)  # radiator
        solid.box("rubber", 2.44, 0.45, -0.95, 2.462, 2.12, 0.95, (0.008, 0.008, 0.009), 0)
        for i in range(17):
            solid.box("metal", 2.455, 0.47 + i * 0.1, -0.95, 2.49, 0.5 + i * 0.1, 0.95, GUN, 0.004)
        for i in range(5):
            solid.box("metal", 2.46, 0.45, -0.96 + i * 0.47, 2.5, 2.12, -0.93 + i * 0.47, GUN, 0.004)
        solid.box("rubber", -0.55, 1.98, -1.05, -0.5, 2.0, 1.05, (0.01, 0.01, 0.01), 0)
        # Control box at the end, with lights that tell which one still runs.
        solid.box("paint", -2.2, 2.02, -0.55, -1.2, 2.3, 0.55, RIB, 0.02)
        for s in (-1, 1):
            for i in range(4):
                glowing.card(("led" if running else "emergency") if i < 3 else "amber", (-2.0 + i * 0.2, 2.17, s * 0.5525), (s * 0.03, 0, 0), (0, 0.03, 0))
        for i in range(3):
            solid.pipe("rubber", [(-1.6 + i * 0.1, 2.28, 0.1), (-1.6 + i * 0.1, 3.4, 0.1), (-1.9 + i * 0.1, 4.4, 0.4), (-1.9 + i * 0.1, 5.38, 0.4)], 0.03, 6, ((0.012, 0.012, 0.014), (0.10, 0.012, 0.01), (0.012, 0.012, 0.014))[i], bend=0.3)
        text(solid, "paint", "MÁY " + ("1" if running else "2"), (-1.5, 1.78, 1.113), 0.16, (1, 0, 0), WHITE)
        text(solid, "paint", "MÁY " + ("1" if running else "2"), (-1.5, 1.78, -1.113), 0.16, (-1, 0, 0), WHITE)


genset(-11, (0.42, 0.24, 0.03), 3, True)
genset(-17, GREEN, 4, False)
socket("steam_1", (37.4, 2.4, -11.0), fx="steam")
socket("sparks_2", (34.6, 2.3, -16.6), fx="sparks")
lamp_light(LIGHT_ON, "engine", (36.4, 0.9, -13.4), (0.3,), 7, (1.0, 0.45, 0.12), kind="POINT")
lamp_light(LIGHT_OFF, "engine", (36.4, 1.6, -13.9), (0.3,), 6, (1.0, 0.30, 0.10), kind="POINT")

# ---------------------------------------------------------------- fuel tank: 2.4 m square around (44.5, -18.6), 3.5 m high
with solid.at(44.5, 0, -18.6), decals.at(44.5, 0, -18.6):
    for sx in (-1, 1):
        for sz in (-1, 1):
            solid.box("metal", sx * 1.2, 0, sz * 1.2, sx * 0.98, 3.3, sz * 0.98, GUN, 0.02)
        solid.box("metal", sx * 1.2, 0.0, -1.0, sx * 1.02, 0.3, 1.0, DARK, 0.015)
        solid.box("metal", -1.0, 0.0, sx * 1.2, 1.0, 0.3, sx * 1.02, DARK, 0.015)
        for y in (1.2, 2.4):
            solid.box("metal", sx * 1.2, y, -1.0, sx * 1.1, y + 0.1, 1.0, GUN, 0.012)
            solid.box("metal", -1.0, y, sx * 1.2, 1.0, y + 0.1, sx * 1.1, GUN, 0.012)
    solid.lathe("paint", [(0.4, 0.3), (0.98, 0.42), (1.04, 0.5), (1.04, 3.2), (0.96, 3.34), (0.3, 3.5), (0, 3.5)], 32, (0.55, 0.50, 0.40))
    for y in (0.9, 1.9, 2.9):
        solid.lathe("metal", [(1.042, y), (1.065, y + 0.01), (1.065, y + 0.07), (1.042, y + 0.08)], 32, GUN)
    solid.pipe("metal", [(0, 3.5, 0), (0, 4.7, 0), (0, 4.7, -2.55)], 0.09, 10, YELLOW, bend=0.25)
    text(solid, "paint", "DẦU DIESEL", (-1.052, 1.65, 0), 0.20, (0, 0, 1), RED)
    decals.card("decal", (-1.07, 2.2, 0), (0, 0, 0.31), (0, 0.225, 0), SIGN["contain"][0])

# ---------------------------------------------------------------- batteries: x 43.5..44.5, z -12.5..-8.5, 2.3 m high. Station at (43.3, 1.3, -10.5)
with solid.at(44, 0, -10.5), glowing.at(44, 0, -10.5), decals.at(44, 0, -10.5):
    solid.box("rubber", -0.44, 0, -1.94, 0.44, 0.08, 1.94, (0.01, 0.01, 0.012), 0.004)
    for x in (-0.47, 0.47):
        for z in (-1.97, -0.99, 0, 0.99, 1.97):
            solid.box("metal", x - 0.03, 0.04, min(max(z - 0.03, -2), 1.94), x + 0.03, 2.3, min(max(z - 0.03, -2), 1.94) + 0.06, GUN, 0.006)
    for k, y in enumerate((0.12, 0.66, 1.20, 1.74)):
        solid.box("metal", -0.48, y, -1.98, 0.48, y + 0.04, 1.98, DARK, 0.006)
        for i in range(8):
            z = -1.9 + i * 0.483
            lit = (k * 8 + i) % 11 != 4
            solid.box("rubber", -0.42, y + 0.04, z, 0.42, y + 0.42, z + 0.42, (0.03, 0.034, 0.04), 0.015)
            for s in (-1, 1):
                solid.box("paint", s * 0.42, y + 0.12, z + 0.06, s * 0.428, y + 0.34, z + 0.36, (0.30, 0.31, 0.30) if lit else (0.35, 0.05, 0.03), 0.004)
                glowing.card("led" if lit else "emergency", (s * 0.4295, y + 0.37, z + 0.33), (0, 0, s * 0.018), (0, 0.018, 0))
            for q, c in ((0.1, RED), (0.32, (0.012, 0.012, 0.014))):
                solid.rod("metal", (-0.25, y + 0.42, z + q), (-0.25, y + 0.45, z + q), 0.022, 8, COPPER)
            if i < 7:
                solid.pipe("rubber", [(-0.25, y + 0.45, z + 0.32), (-0.25, y + 0.49, z + 0.4), (-0.25, y + 0.45, z + 0.583)], 0.012, 5, RED if i % 2 else (0.012, 0.012, 0.014), bend=0.05, steps=2)
    solid.box("metal", -0.5, 2.24, -2.0, 0.5, 2.3, 2.0, DARK, 0.01)
    solid.box("rubber", -0.49, 1.02, -0.28, -0.44, 1.56, 0.28, (0.02, 0.021, 0.023), 0.012)
    glowing.card("screen", (-0.4915, 1.32, 0), (0, 0, 0.23), (0, 0.18, 0), screen_uv(4))
    for i in range(3):
        solid.pipe("rubber", [(0.1, 2.3, -0.4 + i * 0.12), (0.1, 3.2, -0.4 + i * 0.12), (0.5, 4.3, 0.1 + i * 0.12), (0.5, 5.38, 0.1 + i * 0.12)], 0.03, 6, (0.012, 0.012, 0.014), bend=0.4)
lamp_light(LIGHT_ON, "batteries", (42.7, 1.3, -10.5), (0.4,), 5, (0.35, 0.9, 0.6), kind="POINT")

# ---------------------------------------------------------------- control panel on the west wall. Station at (30.5, 1.2, -14)
W_.box("paint", -15.4, 0.35, 0, -12.6, 2.35, 0.17, (0.16, 0.18, 0.17), 0.025)
W_.box("paint", -15.3, 1.55, 0.16, -12.7, 2.27, 0.185, (0.20, 0.225, 0.21), 0.012)
for i in range(5):  # dials
    s = -15.0 + i * 0.5
    a, b = W_.p(s, 1.92, 0.18), W_.p(s, 1.92, 0.196)
    solid.rod("rubber", a, b, 0.17, 24, (0.02, 0.02, 0.022))
    solid.rod("paint", W_.p(s, 1.92, 0.19), W_.p(s, 1.92, 0.1975), 0.145, 24, (0.62, 0.62, 0.56))
    t = rnd.uniform(-2.0, 2.0)
    c = W_.p(s, 1.92, 0.199)
    solid.rod("paint", c, (c[0], c[1] + math.cos(t) * 0.12, c[2] + math.sin(t) * 0.12), 0.005, 4, RED)
W_.box("metal", -15.3, 0.98, 0.15, -14.4, 1.46, 0.185, GUN, 0.01)
W_.card(glowing, "screen", -14.85, 1.22, 0.187, 0.82, 0.40, screen_uv(0))
for i in range(10):
    s, h = -14.2 + (i % 5) * 0.2, 1.36 - (i // 5) * 0.2
    solid.rod("metal", W_.p(s, h, 0.165), W_.p(s, h, 0.185), 0.05, 12, GUN)
    glowing.rod(("led", "led", "amber", "led", "emergency")[(i * 3) % 5], W_.p(s, h, 0.18), W_.p(s, h, 0.196), 0.032, 12)
for s in (-13.1, -12.85):
    W_.box("rubber", s - 0.05, 1.0, 0.165, s + 0.05, 1.44, 0.18, (0.008, 0.008, 0.009), 0)
    W_.rod("paint", (s, 1.15, 0.17), (s, 1.32, 0.29), 0.018, 8, RED)
W_.box("paint", -15.3, 0.45, 0.16, -14.05, 0.9, 0.18, LOWER, 0.01)
W_.box("paint", -13.95, 0.45, 0.16, -12.7, 0.9, 0.18, LOWER, 0.01)
for i, s in enumerate((-15.1, -14.6, -13.4, -12.9)):
    W_.pipe("metal", [(s, 2.3, 0.1), (s, 3.0 if i % 2 else 4.6, 0.1), (s, 3.02 if i % 2 else 5.35, 0.1)], 0.035, 8, GUN, flange=0.9)
lamp_light(LIGHT_ON, "panel", (31.5, 2.9, -14), (0.2, 1.8), 14, (1.0, 0.9, 0.75))

crate(46.7, -14.2, 1.2, 1.0, 1.2, (0.34, 0.19, 0.04))
letters = Model("GEO_letters", 8)
S_.box("paint", 35.4, 3.6, 0.03, 42.6, 4.7, 0.17, RIB, 0.03)
text(letters, "amber", "MÁY PHÁT DỰ PHÒNG", S_.p(39, 4.28, 0.176), 0.44, (1, 0, 0))
text(letters, "amber", "ĐỂ MÁY NGUỘI TRƯỚC KHI TIẾP DẦU", S_.p(39, 3.82, 0.1765), 0.19, (1, 0, 0))
for w, s in ((S_, 33.0), (S_, 45.4), (N_, 33.6), (N_, 44.4), (W_, -10.4), (W_, -18.8), (E_, -9.8), (E_, -15.0)):
    emergency_lamp(w, s, 3.95)

finish((40.6, 1.9, -13.9), [letters])
