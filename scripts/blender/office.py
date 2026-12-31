"""Open office of the office map (x -30..-6, z 3..22): low, tiled ceiling, carpet, twelve desks and windows without daylight.

Run it like lab.py. Rules for geometry near players are the same as in lab.py.
"""
import os

ROOM = "office"
X0, X1, Z0, Z1, H = -30.0, -6.15, 3.15, 22.0, 4.0
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, "room.py"), encoding="utf-8").read())
VIEWS = (((-24, 1.9, 5), (-14, 1.3, 20), True), ((-8, 1.9, 18), (-28, 1.2, 9), True), ((-24, 1.9, 5), (-14, 1.3, 20), False))
LOWER, UPPER, ACCENT = (0.085, 0.10, 0.105), (0.40, 0.385, 0.34), (0.03, 0.20, 0.22)
CEIL = 3.4
OAK, WALNUT, FABRIC = (0.55, 0.40, 0.26), (0.20, 0.12, 0.075), (0.045, 0.085, 0.10)

# ---------------------------------------------------------------- walls
wall("S", X0, -25.72, ["poster3", "plain"], tall=False)
wall("S", -22.28, -11.47, ["poster1", "plain", "memo", 1, "vent"], tall=False)
wall("S", -8.53, X1, ["plain"], tall=False)
wall("N", X0, X1, ["plain", "window", "windowDark", "window", "plain", "window", "window", "windowDark", "plain", "window"], tall=False)
wall("W", Z0, Z1, ["vent", "plain", "plain", 4, "plain", "poster2", "pipes", "plain"], tall=False)
wall("E", Z0, 16.53, ["vent", "poster3", "plain", 7, "plain", "plain"], tall=False)
wall("E", 19.47, Z1, ["exit"], tall=False)
passages([("S", -24, 3, "corridor"), ("S", -10, 2.5, "corridor"), ("E", 18, 2.5, "meeting")], [])
S_, N_, W_, E_ = Wall("S"), Wall("N"), Wall("W"), Wall("E")
switch_box(S_, -20)

# ---------------------------------------------------------------- floor: carpet, with a lighter path from door to door


def carpet_shade(x, z):
    k = 0.9 + 0.2 * rnd.random()
    path = z < 6.2 or -25.3 < x < -22.4 or 18 < z < 19.5 and x > -23
    return tuple(c * k for c in ((0.24, 0.25, 0.25) if path else (0.095, 0.15, 0.175)))


floor_tiles(24, 19, carpet_shade, "carpet", 2.0)
for x, z, w_, d_, yaw in ((-27.6, 15.2, 2.0, 1.0, 1.2), (-7.7, 9.6, 2.2, 1.0, 0.2)):
    decals.card("sign", (x, 0.0185, z), (math.cos(yaw) * w_ / 2, 0, -math.sin(yaw) * w_ / 2), (-math.sin(yaw) * d_ / 2, 0, -math.cos(yaw) * d_ / 2), SIGN["stain"][0])
for i in range(34):  # papers blown off the desks
    paper(rnd.uniform(-28.6, -7.5), 0.0195 + i * 0.0001, rnd.choice((6.4, 10.3, 14.8, 19.0)) + rnd.uniform(-1.0, 1.0), rnd.random() * 6.3, "memo" if rnd.random() < 0.8 else "sketch")

# ---------------------------------------------------------------- ceiling: concrete above, a grid of tiles below. Some have fallen.
solid.box("concrete", X0, H, Z0, X1, H + 0.1, Z1, (0.24, 0.25, 0.27), 0, "Y")
NX, NZ = 20, 16
SX, SZ = (X1 - X0) / NX, (Z1 - Z0) / NZ
LIT_TILES = [(2, 2), (2, 6), (2, 13), (6, 4), (6, 9), (6, 13), (10, 2), (10, 6), (10, 12), (14, 4), (14, 9), (14, 13), (17, 2), (17, 6), (17, 11)]
DEAD_TILES = [(2, 9), (10, 9), (17, 14)]
HOLE = {(11, 9), (12, 9), (11, 10), (12, 10), (12, 8), (13, 9), (11, 8), (12, 11), (4, 11), (5, 11), (8, 1), (15, 6), (0, 8), (18, 13), (7, 14)}
for i in range(NX):
    for j in range(NZ):
        x, z = X0 + i * SX, Z0 + j * SZ
        if (i, j) in HOLE:
            continue
        c = 0.40 + 0.10 * rnd.random()
        lamp = (i, j) in LIT_TILES or (i, j) in DEAD_TILES
        if lamp:
            solid.box("metal", x + 0.03, CEIL - 0.012, z + 0.2, x + SX - 0.03, CEIL + 0.05, z + SZ - 0.2, GUN, 0.004, "Y")
            card_y, m = CEIL - 0.0135, "lamp" if (i, j) in LIT_TILES else None
            (glowing if m else solid).card(m or "rubber", (x + SX / 2, card_y, z + SZ / 2), (SX / 2 - 0.09, 0, 0), (0, 0, SZ / 2 - 0.26), tint=(0.05, 0.055, 0.06))
            for k in range(7):
                a = x + 0.09 + (k + 0.5) * (SX - 0.18) / 7
                solid.box("metal", a - 0.004, CEIL - 0.03, z + 0.26, a + 0.004, CEIL - 0.0137, z + SZ - 0.26, STEEL, 0)
            if m:
                lamp_light(LIGHT_ON, "panel", (x + SX / 2, CEIL - 0.06, z + SZ / 2), (0.95, 0.6), 36, (0.84, 0.94, 1.0))
                socket(f"lamp_{i}_{j}", (x + SX / 2, CEIL - 0.03, z + SZ / 2), fx="lampSmall")
        for z0, z1 in (((z + 0.012, z + 0.2), (z + SZ - 0.2, z + SZ - 0.012)) if lamp else ((z + 0.012, z + SZ - 0.012),)):
            solid.box("concrete", x + 0.012, CEIL, z0, x + SX - 0.012, CEIL + 0.02, z1, (c, c, c * 0.95), 0.006)
for i in range(NX + 1):
    solid.box("metal", X0 + i * SX - 0.014, CEIL - 0.006, Z0, X0 + i * SX + 0.014, CEIL + 0.03, Z1, (0.34, 0.35, 0.36), 0.002)
for j in range(NZ + 1):
    solid.box("metal", X0, CEIL - 0.006, Z0 + j * SZ - 0.014, X1, CEIL + 0.03, Z0 + j * SZ + 0.014, (0.34, 0.35, 0.36), 0.002)
# What the large hole shows: a duct that has come down on one side, cables, a tile on its last wire.
hx, hz = X0 + 12.5 * SX, Z0 + 10 * SZ
solid.pipe("metal", [(hx - 5, 3.72, hz - 0.4), (hx - 0.8, 3.72, hz - 0.4), (hx + 0.9, 2.98, hz + 0.2)], 0.2, 14, (0.42, 0.44, 0.46), bend=0.5, flange=1.6)
solid.pipe("metal", [(hx + 1.6, 3.72, hz + 0.5), (hx + 6, 3.72, hz + 0.9)], 0.2, 14, (0.42, 0.44, 0.46), flange=1.6)
for k, (dx, dz, low, c) in enumerate(((-0.6, 0.7, 2.76, (0.10, 0.012, 0.01)), (0.3, 1.0, 2.9, (0.012, 0.012, 0.014)), (0.8, -0.8, 2.8, (0.02, 0.05, 0.09)), (-1.1, -0.2, 3.0, (0.012, 0.012, 0.014)), (0.1, 0.2, 2.74, (0.012, 0.012, 0.014)))):
    solid.pipe("rubber", [(hx + dx, H, hz + dz), (hx + dx + 0.05, 3.5, hz + dz), (hx + dx + 0.16, low, hz + dz + 0.1), (hx + dx + 0.34, low + 0.25, hz + dz + 0.2)], 0.013, 6, c, bend=0.2)
with solid.at(hx - 1.35, 3.06, hz + 0.9, 0.2, 0.0, 1.0):
    solid.box("concrete", -0.56, 0, -0.56, 0.56, 0.02, 0.56, (0.42, 0.42, 0.40), 0.006)
socket("sparks_hole", (hx + 0.26, 2.95, hz + 0.3), fx="sparks")
socket("steam_hole", (hx + 0.9, 2.95, hz + 0.2), fx="steam")
broken_lamp(X0 + 15.5 * SX, 3.05, Z0 + 6.5 * SZ, 0.5, 0.35)
for i, z in enumerate((5.2, 12.0, 17.4)):  # services in the space above
    solid.pipe("metal", [(X0, 3.75, z), (X1, 3.75, z)], 0.05, 6, (GUN, COPPER, ORANGE)[i])

# ---------------------------------------------------------------- desks on collision boxes of 2.4 x 0.75 x 1.1 m; people sit on the -Z side


def chair(x, z, yaw):
    """Pushed under the desk: it stays below 0.71 m."""
    with solid.at(x, 0, z, yaw):
        for k in range(5):
            t = k * math.tau / 5
            solid.rod("metal", (0, 0.07, 0), (math.sin(t) * 0.2, 0.045, math.cos(t) * 0.2), 0.013, 6, GUN)
            solid.rod("rubber", (math.sin(t) * 0.2 - 0.015, 0.027, math.cos(t) * 0.2), (math.sin(t) * 0.2 + 0.015, 0.027, math.cos(t) * 0.2), 0.026, 8, (0.012, 0.012, 0.014))
        solid.rod("metal", (0, 0.06, 0), (0, 0.4, 0), 0.025, 8, STEEL)
        solid.box("rubber", -0.23, 0.39, -0.2, 0.23, 0.46, 0.22, FABRIC, 0.03)
        solid.box("rubber", -0.21, 0.47, -0.235, 0.21, 0.705, -0.19, FABRIC, 0.022)
        solid.box("metal", -0.03, 0.4, -0.25, 0.03, 0.62, -0.235, GUN, 0.005)


def desk(x, z, seed):
    r = random.Random(seed)
    with solid.at(x, 0, z), glowing.at(x, 0, z), decals.at(x, 0, z):
        solid.box("wood", -1.2, 0.71, -0.55, 1.2, 0.75, 0.55, OAK, 0.008)
        for s in (-1, 1):
            solid.box("paint", s * 1.17, 0.0, -0.5, s * 1.13, 0.71, 0.5, RIB, 0.008)
        solid.box("paint", -1.13, 0.22, 0.44, 1.13, 0.71, 0.47, tuple(c * 1.2 for c in LOWER), 0.006)
        solid.box("metal", -1.13, 0.62, 0.30, 1.13, 0.67, 0.42, DARK, 0.006)
        d = 1 if r.random() < 0.5 else -1  # drawers
        solid.box("paint", d * 0.70, 0.05, -0.46, d * 1.12, 0.70, 0.4, (0.16, 0.18, 0.185), 0.01)
        for k in range(3):
            solid.box("paint", d * 0.715, 0.08 + k * 0.2, -0.485, d * 1.105, 0.265 + k * 0.2, -0.455, (0.22, 0.24, 0.245), 0.008)
            solid.rod("metal", (d * 0.84, 0.225 + k * 0.2, -0.495), (d * 0.98, 0.225 + k * 0.2, -0.495), 0.007, 6, STEEL)
        # Low screen towards the neighbour, with a row of notes.
        solid.box("rubber", -1.18, 0.75, 0.47, 1.18, 1.06, 0.51, FABRIC, 0.008)
        solid.box("metal", -1.2, 1.06, 0.465, 1.2, 1.075, 0.515, GUN, 0.004)
        for k in range(r.randrange(1, 5)):
            c = r.choice(((0.70, 0.55, 0.12), (0.62, 0.64, 0.6), (0.55, 0.22, 0.12)))
            q = r.uniform(-1.0, 1.0)
            solid.box("rubber", q, 0.86 + r.uniform(-0.03, 0.06), 0.463, q + 0.076, 0.94 + r.uniform(-0.01, 0.06), 0.4695, c, 0, "Z")
        chair(-d * 0.15 + r.uniform(-0.1, 0.1), -0.28, r.uniform(-0.25, 0.25))
        # Computer under the desk.
        solid.box("rubber", -d * 1.08, 0.04, -0.2, -d * 0.88, 0.48, 0.28, (0.018, 0.02, 0.022), 0.012)
        glowing.card("led", (-d * 0.98, 0.42, -0.2015), (-0.008, 0, 0), (0, 0.008, 0))
        a, b = r.sample((0, 1, 2, 4, 5, 7), 2)
        for s, i in ((-1, a), (1, b)):
            yaw = math.pi + s * 0.10
            if r.random() < 0.72:
                monitor(s * 0.29, 0.75, 0.0, yaw, i)
            else:  # switched off
                with solid.at(s * 0.29, 0.75, 0, yaw):
                    solid.box("metal", -0.13, 0, -0.1, 0.13, 0.015, 0.1, GUN, 0.005)
                    solid.box("metal", -0.025, 0.01, -0.05, 0.025, 0.26, -0.02, GUN, 0.005)
                    solid.box("rubber", -0.28, 0.16, -0.03, 0.28, 0.56, 0.02, (0.016, 0.017, 0.019), 0.012)
                    solid.box("rubber", -0.26, 0.18, 0.01, 0.26, 0.54, 0.0215, (0.004, 0.005, 0.006), 0)
        keyboard(-0.05, 0.75, -0.33, math.pi + r.uniform(-0.1, 0.1))
        solid.box("rubber", 0.24, 0.75, -0.38, 0.30, 0.775, -0.28, (0.016, 0.017, 0.019), 0.012)
        for k in range(r.randrange(2, 5)):
            paper(r.uniform(-1.0, 1.0), 0.7525 + k * 0.0012, r.uniform(-0.38, 0.3), math.pi + r.uniform(-0.9, 0.9), "memo" if r.random() < 0.7 else "sketch")
        s = r.choice((-1, 1))
        for k in range(r.randrange(2, 6)):  # folders
            c = r.choice(((0.05, 0.11, 0.16), (0.30, 0.05, 0.03), (0.25, 0.24, 0.2), (0.04, 0.12, 0.09)))
            q = s * 0.80 + r.uniform(-0.02, 0.02)
            solid.box("rubber", q - 0.15, 0.75 + k * 0.034, 0.12, q + 0.15, 0.782 + k * 0.034, 0.36, c, 0.004)
        with solid.at(-s * 0.72, 0.75, -0.2):  # mug
            solid.lathe("paint", [(0, 0), (0.038, 0), (0.042, 0.09), (0.036, 0.09), (0.034, 0.015), (0, 0.015)], 12, r.choice((WHITE, ORANGE, (0.05, 0.16, 0.2))))
        if r.random() < 0.55:  # desk lamp
            with solid.at(-s * 0.95, 0.75, 0.28, r.uniform(-0.5, 0.5)):
                solid.rod("metal", (0, 0, 0), (0, 0.022, 0), 0.075, 14, GUN)
                solid.pipe("metal", [(0, 0.02, 0), (0, 0.36, 0.05), (0, 0.42, -0.16)], 0.009, 6, STEEL, bend=0.08)
                solid.rod("paint", (0, 0.45, -0.19), (0, 0.38, -0.2), 0.045, 12, ACCENT, r2=0.085)


for i, x in enumerate((-26, -20.5, -15, -9.5)):
    for j, z in enumerate((8, 12.5, 17)):
        desk(x, z, 20 + i * 3 + j)
# Filing cabinets at x -29.9..-28.9, z 18.75..21.25, 2 m high.
for k in range(3):
    a, b = 18.75 + k * 0.8333, 18.75 + (k + 1) * 0.8333
    solid.box("paint", -29.9, 0, a + 0.004, -28.93, 2.0, b - 0.004, (0.17, 0.19, 0.19), 0.012)
    for y in range(4):
        solid.box("paint", -28.935, 0.08 + y * 0.48, a + 0.03, -28.91, 0.53 + y * 0.48, b - 0.03, (0.23, 0.25, 0.25), 0.01)
        solid.rod("metal", (-28.9, 0.42 + y * 0.48, (a + b) / 2 - 0.09), (-28.9, 0.42 + y * 0.48, (a + b) / 2 + 0.09), 0.008, 6, STEEL)
        solid.box("rubber", -28.912, 0.25 + y * 0.48, (a + b) / 2 - 0.07, -28.908, 0.33 + y * 0.48, (a + b) / 2 + 0.07, (0.5, 0.49, 0.44), 0)
for z, h, c in ((19.1, 0.26, (0.30, 0.22, 0.12)), (19.8, 0.32, (0.34, 0.25, 0.14)), (20.8, 0.24, (0.28, 0.2, 0.11))):
    solid.box("rubber", -29.8, 2.0, z - 0.2, -29.25, 2.0 + h, z + 0.25, c, 0.008)

# ---------------------------------------------------------------- walls: board of notices, clock, marks
W_.box("wood", 8.0, 1.72, 0.03, 10.08, 3.0, 0.07, WALNUT, 0.012)
W_.box("rubber", 8.07, 1.79, 0.06, 10.01, 2.93, 0.075, (0.22, 0.14, 0.075), 0)
for k in range(11):
    s, h, kind = 8.22 + (k % 6) * 0.32 + rnd.uniform(-0.05, 0.05), (2.65 if k < 6 else 2.12) + rnd.uniform(-0.08, 0.08), "memo" if k % 3 else "sketch"
    W_.card(decals, "decal", s, h, 0.0775 + k * 0.0004, *SIGN[kind][1:3], SIGN[kind][0])
    W_.rod("paint", (s, h + 0.12, 0.075), (s, h + 0.12, 0.088), 0.012, 6, RED)
for a, b in (((8.2, 2.7), (9.2, 2.2)), ((9.2, 2.2), (9.8, 2.75)), ((8.5, 2.2), (9.5, 2.7))):  # red thread
    W_.rod("rubber", (*a, 0.086), (*b, 0.086), 0.004, 4, (0.45, 0.01, 0.01), caps=False)
with solid.at(*E_.p(11.75, 2.45, 0.05), yaw=-math.pi / 2), solid.at(pitch=math.pi / 2):  # clock, stopped at 3:07
    solid.lathe("metal", [(0.3, 0), (0.3, 0.05), (0.27, 0.06), (0.27, 0.035), (0, 0.035)], 28, GUN)
    solid.lathe("paint", [(0.268, 0.037), (0, 0.037)], 28, WHITE)
    for ang, l, w_ in ((1.63, 0.14, 0.014), (0.73, 0.22, 0.009)):
        with solid.at(yaw=math.pi - ang):
            solid.box("rubber", -w_, 0.038, -0.03, w_, 0.045, l, (0.01, 0.01, 0.01), 0)
E_.card(decals, "sign", 14.6, 1.05, 0.066, 1.7, 0.86, SIGN["claws"][0])
N_.card(decals, "sign", -20.0, 1.0, 0.066, 1.6, 0.8, SIGN["claws"][0])
for w, s in ((S_, -28.6), (S_, -16.8), (N_, -28.8), (N_, -18.2), (N_, -7.4), (W_, 13.0), (E_, 8.6), (E_, 20.6)):
    emergency_lamp(w, s, 3.24, 60)
for x, z in ((-26, 7.6), (-15, 12.1), (-20.5, 16.6)):  # screens that run on batteries
    lamp_light(LIGHT_OFF, "battery", (x + 0.9, 0.95, z + 0.3), (0.15,), 1.4, (1.0, 0.42, 0.1), kind="POINT")
security_camera(-29.2, 4.0, 0.8, 3.1, 0.3)
security_camera(-7.0, 21.2, -2.4, 3.1, 0.3)

finish((-17.7, 1.8, 10.2))
