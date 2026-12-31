"""Store of the office map (x -10..8, z -22..-3): wooden cases, containers, high shelves and a crane that stopped with its load.

Run it like lab.py. The doorway in the east wall belongs to the laboratory. Rules for geometry near players are the same as in lab.py.
"""
import os

ROOM = "storage"
X0, X1, Z0, Z1, H = -9.85, 7.85, -22.0, -3.15, 5.4
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, "room.py"), encoding="utf-8").read())
VIEWS = (((0.6, 2.0, -4.2), (-1.5, 1.8, -18), True), ((6.6, 2.0, -20.5), (-6, 1.6, -8), True), ((0.6, 2.0, -4.2), (-1.5, 1.8, -18), False))
LOWER, UPPER, ACCENT = (0.14, 0.13, 0.105), (0.33, 0.30, 0.235), (0.60, 0.33, 0.03)
PINE, OLD, OLIVE, RUST, BLUE = (0.66, 0.50, 0.32), (0.42, 0.31, 0.20), (0.11, 0.13, 0.075), (0.30, 0.10, 0.035), (0.04, 0.12, 0.19)
WARM = (1.0, 0.80, 0.56)

# ---------------------------------------------------------------- walls
wall("N", X0, -1.72, ["pipes", "vent", "plain", "poster1"])
wall("N", 1.72, X1, ["plain", "plain", "vent"])
wall("S", X0, -4.4, ["plain", "vent"])
wall("S", 2.4, X1, ["vent", "plain"])
wall("W", Z0, -19.47, ["vent"])
wall("W", -16.53, -7.92, ["plain", "plain", "contain", "vent"])
wall("W", -6.08, Z1, ["plain"])
wall("E", Z0, -20.47, ["plain"])
wall("E", -17.53, Z1, ["vent", "volt", "plain", "plain", "pipes", "vent"])
passages([("N", 0, 3, "corridor"), ("W", -18, 2.5, "lobby")], [("E", -19, 2.5)])
crawl("W", -7.8, -6.2)
S_, N_, W_, E_ = Wall("S"), Wall("N"), Wall("W"), Wall("E")
switch_box(N_, 3)

# ---------------------------------------------------------------- floor: bare concrete, yellow lanes, numbered bays
floor_tiles(9, 9, lambda x, z: 0.72 + 0.2 * rnd.random(), "concrete", 3.0)
for a, b in (((-1.75, -3.6), (-1.75, -13.4)), ((1.75, -3.6), (1.75, -13.4))):
    l = a[1] - b[1]
    decals.card("decal", (a[0], 0.0165, (a[1] + b[1]) / 2), (0, 0, l / 2), (0.05, 0, 0), (0, LINE[1], l / 3, LINE[3]))
for x, z, l in ((0, -17.0, 9.4), (0, -20.3, 4.2)):
    decals.card("decal", (x, 0.0165, z), (l, 0, 0) if l < 9 else (8.4, 0, 0), (0, 0, -0.05), (0, LINE[1], l / 1.5, LINE[3]))
for x0, z0, x1, z1 in ((-7.35, -12.4, -4.65, -7.65), (1.95, -10.55, 5.05, -7.45), (-1.85, -16.1, 1.85, -13.9), (3.9, -16.4, 6.1, -12.6), (-5.1, -20.1, -2.9, -17.9)):  # frames of the bays
    for a, b, c, d in ((x0, z0, x1, z0), (x0, z1, x1, z1), (x0, z0, x0, z1), (x1, z0, x1, z1)):
        l = math.dist((a, b), (c, d))
        decals.card("decal", ((a + c) / 2, 0.0168, (b + d) / 2), ((c - a) / 2, 0, (d - b) / 2), (0.035, 0, 0) if a == c else (0, 0, -0.035), (0, LINE[1], l / 3, LINE[3]))
for x, z, w_, d_, yaw in ((-8.2, -14.4, 2.6, 1.2, 1.3), (5.8, -6.0, 2.2, 1.0, 0.5)):
    decals.card("sign", (x, 0.0186, z), (math.cos(yaw) * w_ / 2, 0, -math.sin(yaw) * w_ / 2), (-math.sin(yaw) * d_ / 2, 0, -math.cos(yaw) * d_ / 2), SIGN["stain"][0])
for x, z, a, k in ((-3.0, -5.6, 0.6, "memo"), (6.3, -8.7, 2.0, "memo"), (5.9, -8.1, 0.9, "sketch"), (-8.3, -11.3, 4.1, "memo"), (1.2, -18.4, 3.0, "memo")):
    paper(x, 0.0197, z, a, k)

# ---------------------------------------------------------------- cases and containers


def wood_case(x, z, w, h, d, tint, y=0.0, yaw=0.0, seed=0, mark=None):
    r = random.Random(seed + int(x * 10))
    with solid.at(x, y, z, yaw), decals.at(x, y, z, yaw):
        solid.box("rubber", -w / 2 + 0.05, 0.08, -d / 2 + 0.05, w / 2 - 0.05, h - 0.04, d / 2 - 0.05, (0.012, 0.010, 0.008), 0)
        for s in (-1, 0, 1):  # runners
            solid.box("wood", s * (w / 2 - 0.09) - 0.05, 0, -d / 2 + 0.02, s * (w / 2 - 0.09) + 0.05, 0.09, d / 2 - 0.02, OLD, 0.006)
        rows = max(3, round((h - 0.12) / 0.2))
        for k in range(rows):  # planks on the four sides
            y0, y1 = 0.09 + k * (h - 0.12) / rows + 0.004, 0.09 + (k + 1) * (h - 0.12) / rows - 0.004
            for s in (-1, 1):
                c = tuple(q * r.uniform(0.78, 1.15) for q in tint)
                solid.box("wood", -w / 2 + 0.03, y0, s * (d / 2 - 0.025), w / 2 - 0.03, y1, s * (d / 2 - 0.05), c, 0.005)
                c = tuple(q * r.uniform(0.78, 1.15) for q in tint)
                solid.box("wood", s * (w / 2 - 0.025), y0, -d / 2 + 0.03, s * (w / 2 - 0.05), y1, d / 2 - 0.03, c, 0.005)
        n = max(3, round(d / 0.22))
        for k in range(n):  # lid
            c = tuple(q * r.uniform(0.8, 1.15) for q in tint)
            solid.box("wood", -w / 2, h - 0.035, -d / 2 + k * d / n + 0.004, w / 2, h, -d / 2 + (k + 1) * d / n - 0.004, c, 0.005)
        for sx in (-1, 1):
            for sz in (-1, 1):  # posts, with steel corners
                solid.box("wood", sx * w / 2, 0.09, sz * (d / 2 - 0.10), sx * (w / 2 - 0.028), h - 0.035, sz * (d / 2), OLD, 0.006, turn=True)
                solid.box("wood", sx * (w / 2 - 0.03), 0.09, sz * d / 2, sx * (w / 2 - 0.12), h - 0.035, sz * (d / 2 - 0.028), OLD, 0.006, turn=True)
                for y0 in (0.09, h - 0.13):
                    solid.box("metal", sx * (w / 2 + 0.002), y0, sz * (d / 2 + 0.002), sx * (w / 2 - 0.1), y0 + 0.10, sz * (d / 2 - 0.1), GUN, 0.006)
        for s in (-1, 1):
            # Diagonal brace on the long sides.
            solid.rod("wood", (-w / 2 + 0.14, 0.16, s * (d / 2 - 0.02)), (w / 2 - 0.14, h - 0.12, s * (d / 2 - 0.02)), 0.022, 4, OLD, caps=False)
            if mark:
                text(solid, "rubber", mark, (s * w * 0.14, h * 0.60, s * (d / 2 + 0.002)), min(0.2, h * 0.2), (s, 0, 0), (0.015, 0.012, 0.01))


def container(x, z, w, h, d, tint, y=0.0, mark="A-01"):
    """Steel box with ribbed sides."""
    with solid.at(x, y, z), decals.at(x, y, z):
        solid.box("paint", -w / 2 + 0.045, 0.05, -d / 2 + 0.045, w / 2 - 0.045, h - 0.03, d / 2 - 0.045, tuple(c * 0.75 for c in tint), 0.004)
        for sx in (-1, 1):
            for sz in (-1, 1):
                solid.box("paint", sx * w / 2, 0, sz * d / 2, sx * (w / 2 - 0.12), h, sz * (d / 2 - 0.12), tint, 0.012)
                for y0 in (0, h - 0.13):
                    solid.box("metal", sx * w / 2, y0, sz * d / 2, sx * (w / 2 - 0.15), y0 + 0.13, sz * (d / 2 - 0.15), GUN, 0.015)
            for y0 in (0.02, h - 0.1):
                solid.box("paint", sx * w / 2, y0, -d / 2 + 0.1, sx * (w / 2 - 0.06), y0 + 0.1, d / 2 - 0.1, tint, 0.01)
                solid.box("paint", -w / 2 + 0.1, y0, sx * d / 2, w / 2 - 0.1, y0 + 0.1, sx * (d / 2 - 0.06), tint, 0.01)
        solid.box("paint", -w / 2 + 0.06, h - 0.05, -d / 2 + 0.06, w / 2 - 0.06, h - 0.01, d / 2 - 0.06, tuple(c * 0.9 for c in tint), 0.006)
        for s in (-1, 1):
            n = round((d - 0.3) / 0.2)
            for k in range(n):
                a = -d / 2 + 0.15 + (k + 0.2) * (d - 0.3) / n
                solid.box("paint", s * (w / 2 - 0.05), 0.12, a, s * (w / 2 - 0.012), h - 0.1, a + 0.6 * (d - 0.3) / n, tint, 0.012)
            n = round((w - 0.3) / 0.2)
            for k in range(n):
                a = -w / 2 + 0.15 + (k + 0.2) * (w - 0.3) / n
                solid.box("paint", a, 0.12, s * (d / 2 - 0.05), a + 0.6 * (w - 0.3) / n, h - 0.1, s * (d / 2 - 0.012), tint, 0.012)
            decals.card("decal", (0, h * 0.66, s * (d / 2 - 0.0105)), (s * 0.30, 0, 0), (0, 0.062, 0), TAGS["a1" if mark == "A-01" else "a2"])
            decals.card("decal", (s * (w / 2 - 0.0105), h * 0.55, 0), (0, 0, -s * 0.30), (0, 0.218, 0), SIGN["volt" if h < 1.5 else "contain"][0])


wood_case(-6, -9, 2, 1, 2, PINE, seed=1, mark="B2-117")
container(-6, -11, 2, 2, 2, BLUE)
wood_case(3.5, -9, 2.4, 1, 2.4, PINE, seed=2, mark="DỄ VỠ")
wood_case(0, -15, 3, 1, 1.5, OLD, seed=3, mark="KHÔNG MỞ")
container(5, -14.5, 1.5, 2, 3, RUST, mark="A-02")
wood_case(-4, -19, 1.5, 1, 1.5, PINE, seed=4, mark="07")
# Smaller things on the one container that players cannot reach by jumping.
wood_case(5.0, -13.7, 0.9, 0.62, 0.9, PINE, 2.0, 0.2, 5)
container(4.95, -15.2, 0.95, 0.72, 0.9, OLIVE, 2.0)

# ---------------------------------------------------------------- high shelves above 2.7 m, on brackets
LOAD = [("case", PINE), ("box", OLIVE), ("carton", (0.30, 0.21, 0.12)), ("carton", (0.26, 0.18, 0.10)), ("case", OLD), ("box", BLUE), ("drum", RUST), ("drum", BLUE)]


def shelf(side, s0, s1, depth=0.85):
    w, r = Wall(side), random.Random(int(s0 * 10))
    w.box("wood", s0, 2.76, 0.12, s1, 2.81, depth, OLD, 0.006)
    w.box("paint", s0, 2.72, depth - 0.03, s1, 2.84, depth + 0.02, ACCENT, 0.008, hide=False)
    n = max(2, round((s1 - s0) / 1.6) + 1)
    for i in range(n):
        s = s0 + 0.06 + i * (s1 - s0 - 0.12) / (n - 1)
        w.rod("metal", (s, 2.78, depth - 0.05), (s, 4.5, 0.06), 0.014, 6, GUN, caps=False)
        w.box("metal", s - 0.03, 2.72, 0.1, s + 0.03, 2.77, depth, GUN, 0.006, hide=False)
    s = s0 + 0.1
    while True:
        kind, c = r.choice(LOAD)
        l, h, d = r.uniform(0.5, 1.0), r.uniform(0.35, 0.8), r.uniform(0.45, 0.62)
        if kind == "drum":
            l = d = 0.56
            h = 0.85
        if s + l > s1 - 0.05:
            break
        x, y, z = w.p(s + l / 2, 2.81, 0.18 + d / 2)
        turned = side in "WE"
        lx, lz = (d, l) if turned else (l, d)
        if kind == "case":
            wood_case(x, z, lx, h, lz, c, y, seed=int(s * 7))
        elif kind == "box":
            container(x, z, lx, h, lz, c, y)
        elif kind == "drum":
            with solid.at(x, y, z):
                solid.lathe("paint", [(0, 0), (0.27, 0), (0.28, 0.02), (0.265, 0.05), (0.265, 0.27), (0.28, 0.285), (0.265, 0.30), (0.265, 0.55), (0.28, 0.565), (0.265, 0.58), (0.265, 0.80), (0.28, 0.83), (0.27, 0.85), (0.25, 0.83), (0, 0.83)], 18, c)
        else:
            with solid.at(x, y, z, r.uniform(-0.12, 0.12)):
                solid.box("rubber", -lx / 2, 0, -lz / 2, lx / 2, h, lz / 2, c, 0.01)
                solid.box("rubber", -lx / 2 - 0.001, h * 0.3, -0.03, lx / 2 + 0.001, h + 0.0015, 0.03, tuple(q * 1.5 for q in c), 0.002)
        s += l + r.uniform(0.04, 0.35)


shelf("W", -16.2, -8.6)
shelf("E", -17.2, -9.6)
shelf("N", -9.2, -2.4)
shelf("N", 2.3, 7.4)
shelf("S", -9.4, -5.0)
shelf("S", 3.0, 7.4)

# ---------------------------------------------------------------- south wall: rolling gate, shut and dented
S_.box("concrete", -4.4, 0, -0.02, 2.4, H, 0.004, (0.42, 0.44, 0.47), 0)
for a, b in ((-4.4, -3.95), (1.95, 2.4)):
    S_.box("paint", a, 0, 0, b, 3.9, 0.15, RIB, 0.025)
    for y in range(8):
        S_.card(decals, "decal", (a + b) / 2, 0.45 + y * 0.42, 0.1525, 0.16, 0.42, (0.02, 0.88, 0.27, 0.998))
S_.box("paint", -4.4, 3.55, 0, 2.4, 4.25, 0.16, RIB, 0.03)
for k in range(26):
    y = 0.05 + k * 0.135
    c = tuple(q * rnd.uniform(0.85, 1.1) for q in (0.24, 0.215, 0.16))
    S_.box("paint", -3.95, y, 0.0, 1.95, y + 0.127, 0.05 + 0.012 * (k % 2), c, 0.022)
S_.box("metal", -3.95, 0.02, 0, 1.95, 0.16, 0.09, DARK, 0.015)
S_.card(decals, "decal", -1.0, 0.72, 0.066, 5.6, 0.34, (0, 0.88, 6, 0.998))
S_.card(decals, "sign", -2.4, 1.75, 0.0665, 2.2, 1.35, SIGN["claws"][0])
S_.card(decals, "sign", 0.9, 1.5, 0.0665, 1.7, 1.15, SIGN["claws"][0])
letters = Model("GEO_letters", 8)
text(letters, "amber", "CỬA HÀNG 03: ĐÃ KHÓA", S_.p(-1.0, 3.90, 0.166), 0.30)
for s in (-3.6, 1.6):
    glowing.rod("amber", S_.p(s, 3.9, 0.16), S_.p(s, 3.9, 0.24), 0.07, 14)
    S_.rod("metal", (s, 3.9, 0.155), (s, 3.9, 0.18), 0.095, 14, GUN)
lamp_light(LIGHT_ON, "gate", (-1.0, 3.5, -21.2), (4.5, 0.2), 30, (1.0, 0.5, 0.18))

# ---------------------------------------------------------------- ceiling and crane
solid.box("concrete", X0, H, Z0, X1, H + 0.1, Z1, (0.28, 0.28, 0.27), 0, "Y")
for z in (-20.0, -16.5, -13.0, -9.5, -6.0):
    solid.box("paint", X0, 5.02, z - 0.02, X1, H, z + 0.02, RIB, 0.004)
    solid.box("paint", X0, 4.98, z - 0.13, X1, 5.02, z + 0.13, RIB, 0.01)
for x in (-7.6, 5.6):  # rails along the room, and the bridge
    solid.box("paint", x - 0.03, 4.62, Z0, x + 0.03, 4.98, Z1, YELLOW, 0.006)
    solid.box("paint", x - 0.12, 4.60, Z0, x + 0.12, 4.65, Z1, YELLOW, 0.008)
BZ, CXX = -11.9, -3.9
for s in (-0.45, 0.45):
    solid.box("paint", -7.9, 4.12, BZ + s - 0.09, 5.9, 4.50, BZ + s + 0.09, YELLOW, 0.015)
    decals.card("decal", (-1, 4.31, BZ + s + (0.0915 if s > 0 else -0.0915)), (6.0 if s > 0 else -6.0, 0, 0), (0, 0.10, 0), (0, 0.88, 9, 0.998))
for x in (-7.6, 5.6):
    solid.box("metal", x - 0.22, 4.46, BZ - 0.75, x + 0.22, 4.62, BZ + 0.75, GUN, 0.02)
with solid.at(CXX, 0, BZ):
    solid.box("metal", -0.5, 4.50, -0.62, 0.5, 4.62, 0.62, GUN, 0.015)
    solid.rod("paint", (-0.42, 4.80, 0), (0.42, 4.80, 0), 0.17, 18, ORANGE)
    solid.box("paint", 0.42, 4.62, -0.2, 0.72, 4.96, 0.2, RIB, 0.02)
    for x in (-0.08, 0.08):
        solid.rod("rubber", (x, 4.7, 0), (x, 4.24, 0), 0.012, 6, (0.05, 0.05, 0.055), caps=False)
    solid.box("paint", -0.16, 4.02, -0.09, 0.16, 4.26, 0.09, YELLOW, 0.03)
    solid.pipe("metal", [(0, 4.02, 0), (0, 3.93, 0), (0.08, 3.86, 0), (0, 3.79, 0), (-0.07, 3.84, 0)], 0.022, 8, STEEL, bend=0.05)
    for sx in (-1, 1):
        for sz in (-1, 1):
            solid.rod("metal", (0, 3.82, 0), (sx * 0.85, 3.62, sz * 0.62), 0.012, 6, STEEL, caps=False)
container(CXX, BZ, 2.0, 0.86, 1.5, OLIVE, 2.76, mark="A-02")
socket("steam_load", (CXX + 0.6, 2.8, BZ - 0.4), fx="steam")


def high_bay(x, z, watts=95, y=4.05, lit=True):
    with solid.at(x, y, z), glowing.at(x, y, z):
        solid.lathe("paint", [(0.34, 0.0), (0.33, 0.02), (0.13, 0.26), (0.10, 0.27), (0.10, 0.46), (0.05, 0.50), (0, 0.50)], 22, RIB)
        solid.lathe("metal", [(0.335, 0.0), (0.12, 0.24), (0, 0.24)], 22, STEEL, inside=True)
        (glowing if lit else solid).lathe("lamp" if lit else "rubber", [(0, 0.075), (0.235, 0.075)], 22, (0.02, 0.02, 0.02))
        solid.rod("metal", (0, 0.5, 0), (0, 5.36 - y, 0), 0.012, 6, GUN, caps=False)
    if lit:
        socket(f"lamp_{x}_{z}", (x, y, z), fx="lampSmall")
        lamp_light(LIGHT_ON, "bay", (x, y - 0.04, z), (0.45, 0.45), watts, WARM)


for x, z in ((0, -6.6), (-6.2, -6.2), (4.4, -8.4), (-6.0, -14.6), (2.6, -14.2), (-1.6, -18.6), (5.4, -19.2)):
    high_bay(x, z)
high_bay(-7.2, -18.4, lit=False)
broken_lamp(5.9, 3.85, -5.4, 0.7, 0.5)
for x, r_, c, m in ((-9.2, 0.07, ORANGE, "paint"), (-9.0, 0.045, STEEL, "metal"), (7.2, 0.12, (0.42, 0.44, 0.46), "metal")):
    solid.pipe(m, [(x, 4.75, Z0), (x, 4.75, Z1)], r_, 10, c, flange=2.4)

# ---------------------------------------------------------------- stations: scanner at (-9.7, 1.2, -12), stock board at (7.7, 1.2, -8)
W_.box("paint", -12.45, 0.72, 0.04, -11.55, 1.68, 0.12, (0.55, 0.30, 0.03), 0.025)
W_.box("rubber", -12.37, 1.14, 0.11, -11.85, 1.60, 0.135, (0.008, 0.009, 0.01), 0.008)
W_.card(glowing, "screen", -12.11, 1.37, 0.1365, 0.44, 0.38, screen_uv(7))
W_.box("rubber", -11.76, 1.10, 0.11, -11.62, 1.56, 0.155, (0.016, 0.017, 0.019), 0.02)
W_.card(glowing, "emergency", -11.69, 1.50, 0.1565, 0.07, 0.02, (0, 0, 1, 1))
W_.pipe("rubber", [(-11.69, 1.12, 0.135), (-11.69, 0.86, 0.15), (-11.9, 0.80, 0.15), (-12.1, 0.88, 0.13)], 0.010, 6, (0.012, 0.012, 0.014), bend=0.08)
for y in range(3):
    for k in range(4):
        W_.box("rubber", -12.34 + k * 0.075, 0.90 + y * 0.07, 0.118, -12.28 + k * 0.075, 0.95 + y * 0.07, 0.128, (0.05, 0.055, 0.06), 0.004)
W_.pipe("metal", [(-12.0, 1.68, 0.07), (-12.0, 2.74, 0.07)], 0.025, 8, GUN)
E_.box("wood", -9.0, 0.95, 0.04, -7.0, 2.35, 0.14, OLD, 0.012)
E_.box("paint", -8.94, 1.01, 0.12, -7.06, 2.29, 0.145, (0.045, 0.075, 0.06), 0)
CHALK = (0.6, 0.62, 0.58)
for body, s, h, size in (("KIỂM KÊ KHO", -8.0, 2.14, 0.13), ("Thùng gỗ       12 / 14", -8.0, 1.92, 0.08), ("Container       4 / 4", -8.0, 1.77, 0.08), ("Lồng số 07      0 / 1", -8.0, 1.62, 0.08), ("NÓ RA RỒI", -7.75, 1.25, 0.16)):
    text(solid, "rubber", body, E_.p(s, h, 0.1465), size, (0, 0, 1), CHALK if size < 0.15 else (0.45, 0.02, 0.015))
E_.card(decals, "decal", -8.72, 1.28, 0.1470, 0.21, 0.28, SIGN["memo"][0])
E_.card(decals, "sign", -13.4, 1.05, 0.066, 1.8, 0.9, SIGN["claws"][0])
for w, s, h in ((N_, -5.8, 3.95), (N_, 4.8, 3.95), (S_, -7.2, 3.95), (S_, 5.2, 3.95), (W_, -14.6, 3.95), (W_, -9.4, 3.95), (E_, -15.0, 3.95), (E_, -6.4, 3.95), (W_, -4.6, 3.2), (E_, -21.2, 3.2)):
    emergency_lamp(w, s, h, 60)
security_camera(-9.1, -4.0, 2.3)
security_camera(7.1, -21.2, -0.8)

finish((-0.5, 1.9, -8.0), [letters])
