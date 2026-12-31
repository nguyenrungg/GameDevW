"""Hall where a room waits for its match: a research base around the glass cell of the Boss. It stands 200 m west of the map.

Run it like lab.py. All measures come from packages/shared/src/maps/hub.ts, where the collision boxes are. The crystal, the turning rings
and what the screens say are made in the game (HubStage.ts); only their light is baked here.
"""
import os

ROOM = "hub"
CX, CZ = -200.0, 0.0
X0, X1, Z0, Z1, H = CX - 16, CX + 16, -14.0, 14.0, 8.0
ALWAYS_ON = True  # no second light map: the power never fails here
SKY = 0.6
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, "room.py"), encoding="utf-8").read())
VIEWS = (((CX, 2.9, -13.2), (CX, 1.9, 2), True), ((CX - 9, 2.6, -8.5), (CX + 10, 1.7, 3), True), ((CX + 7.5, 2.2, 6.5), (CX - 6, 1.6, -11), True))
LOWER, UPPER, ACCENT, RIB = (0.085, 0.125, 0.27), (0.25, 0.31, 0.60), (0.02, 0.30, 0.65), (0.05, 0.05, 0.13)
NAVY, DEEP, PLUM, PEARL = (0.065, 0.10, 0.25), (0.035, 0.045, 0.11), (0.24, 0.09, 0.52), (0.50, 0.56, 0.70)
M["cyan"] = material("cyan", None, (0.12, 0.62, 1.0), glow=1.0, tint=False)
M["violet"] = material("violet", None, (0.46, 0.18, 1.0), glow=1.0, tint=False)
BLUE, VIOLET, WARM = (0.18, 0.55, 1.0), (0.48, 0.20, 1.0), (1.0, 0.82, 0.66)
r2 = random.Random(23)
pol = lambda a, r: (math.sin(a) * r, math.cos(a) * r)

# ---------------------------------------------------------------- walls
wall("N", X0, CX - 3.3, ["plain", "vent", "plain", "vent", "plain"])
wall("N", CX + 3.3, X1, ["plain", "vent", "plain", "vent", "plain"])
wall("E", Z0, Z1, ["plain", "vent", "plain", "pipes", "plain", "plain", "plain", "vent", "plain"])
wall("W", Z0, Z1, ["plain", "vent", "plain", "plain", "plain", "plain", "pipes", "vent", "plain"])
wall("S", X0, X1, ["plain", "vent", "plain", 2, "plain", "plain", "plain", 5, "plain", "vent", "plain"])
N_, S_, E_, W_ = Wall("N"), Wall("S"), Wall("E"), Wall("W")
for w, a, b in ((N_, X0 + 0.3, X1 - 0.3), (S_, X0 + 0.3, X1 - 0.3), (E_, Z0 + 0.3, Z1 - 0.3), (W_, Z0 + 0.3, Z1 - 0.3)):
    # A ledge above everyone's head hides a line of light, and dark cladding goes on up to the ceiling.
    w.box("paint", a, 5.45, 0, b, 5.85, 0.6, RIB, 0.04)
    n = round((b - a) / 2.6)
    for i in range(n):
        s0, s1 = a + i * (b - a) / n, a + (i + 1) * (b - a) / n
        w.box("paint", s0 + 0.05, 5.95, 0, s1 - 0.05, H - 0.1, 0.12, tuple(c * r2.uniform(0.5, 0.75) for c in UPPER), 0.04)
        glowing.rod("violet" if i % 4 == 1 else "cyan", w.p(s0 + 0.15, 5.42, 0.45), w.p(s1 - 0.15, 5.42, 0.45), 0.024, 6)
        lamp_light(LIGHT_ON, "ledge", w.p((s0 + s1) / 2, 5.25, 0.55), (0.3,), 24, VIOLET if i % 4 == 1 else BLUE, kind="POINT")

# ---------------------------------------------------------------- floor: polished slabs, rings and guiding lines
PATHS = (0.0, math.pi / 2 - 0.16, -math.pi / 2 + 0.16)  # to the gate and to both stations


def slab(x, z):
    d = math.hypot(x - CX, z - CZ)
    k = 0.52 + 0.10 * r2.random() + (0.14 if d < 7.2 else 0)
    return (k * 0.72, k * 0.84, k * 1.12)


floor_tiles(16, 14, slab)
with solid.at(CX, 0, CZ), glowing.at(CX, 0, CZ):
    for r, w_, mat in ((3.75, 0.05, "cyan"), (7.2, 0.035, "violet"), (7.45, 0.02, "cyan")):
        solid.lathe("metal", [(r + w_ + 0.09, 0.012), (r + w_ + 0.09, 0.022), (r - 0.09, 0.022), (r - 0.09, 0.012)], 96, DARK)
        glowing.lathe(mat, [(r + w_, 0.025), (r, 0.025)], 128)
    for a in PATHS:
        for off in (-0.55, 0.55):
            with solid.at(yaw=a), glowing.at(yaw=a):
                solid.box("metal", off - 0.05, 0.0, 3.95, off + 0.05, 0.018, 7.05, DARK, 0.003, "y")
                glowing.box("cyan", off - 0.014, 0.0, 4.0, off + 0.014, 0.021, 7.0, bevel=0, skip="y")
                far = 13.8 if a == 0 else 11.3
                solid.box("metal", off - 0.05, 0.0, 7.6, off + 0.05, 0.018, far, DARK, 0.003, "y")
                glowing.box("cyan", off - 0.014, 0.0, 7.65, off + 0.014, 0.021, far - 0.05, bevel=0, skip="y")
        for i in range(3):  # arrows
            with solid.at(yaw=a):
                for s in (-1, 1):
                    solid.prism("paint", [(s * 0.02, 5.1 + i * 0.55), (s * 0.02, 5.24 + i * 0.55), (s * 0.27, 4.99 + i * 0.55), (s * 0.27, 4.85 + i * 0.55)], 0.012, 0.02, "y", (0.05, 0.30, 0.55))

# ---------------------------------------------------------------- the cell: machine base, glass, head
with solid.at(CX, 0, CZ), glowing.at(CX, 0, CZ), decals.at(CX, 0, CZ):
    solid.lathe("paint", [(3.06, 0.0), (3.06, 0.10), (2.9, 0.14)], 48, DEEP)
    solid.lathe("paint", [(2.86, 0.10), (2.86, 0.62), (2.72, 0.72), (2.25, 0.74)], 32, NAVY)
    glowing.lathe("cyan", [(2.875, 0.50), (2.875, 0.54)], 72)
    solid.lathe("metal", [(2.26, 0.72), (2.26, 1.22), (2.10, 1.36), (1.66, 1.40), (1.66, 1.62), (1.54, 1.70), (1.36, 1.70), (1.36, 1.60)], 48, GUN)
    glowing.lathe("cyan", [(2.275, 1.06), (2.275, 1.12)], 72)
    glowing.lathe("lamp", [(1.48, 1.705), (1.40, 1.705)], 64)
    for k in range(8):
        with solid.at(yaw=math.tau * (k + 0.5) / 8), glowing.at(yaw=math.tau * (k + 0.5) / 8), decals.at(yaw=math.tau * (k + 0.5) / 8):
            solid.box("paint", -0.66, 0.10, 2.25, 0.66, 1.12, 3.0, NAVY, 0.06)
            solid.box("paint", -0.72, 1.10, 2.2, 0.72, 1.2, 3.05, PEARL, 0.035)
            for s in (-1, 1):
                solid.box("metal", s * 0.66, 0.10, 2.5, s * 0.74, 1.1, 3.03, DARK, 0.02)
            if k % 2:
                solid.box("rubber", -0.44, 0.36, 2.98, 0.44, 0.98, 3.03, (0.01, 0.012, 0.02), 0.015)
                glowing.card("screen", (0, 0.67, 3.032), (0.40, 0, 0), (0, 0.27, 0), screen_uv(k % 8))
            else:
                for y in range(4):
                    solid.box("rubber", -0.44, 0.40 + y * 0.13, 2.98, 0.44, 0.46 + y * 0.13, 3.03, (0.01, 0.012, 0.02), 0.008)
                glowing.rod("violet", (-0.36, 0.98, 3.02), (0.36, 0.98, 3.02), 0.016, 6)
    for k in range(6):
        with solid.at(yaw=math.tau * (k + 0.5) / 6), glowing.at(yaw=math.tau * (k + 0.5) / 6):
            solid.box("paint", -0.13, 1.6, 1.44, 0.13, 5.5, 1.70, NAVY, 0.04)
            solid.box("metal", -0.08, 1.7, 1.68, 0.08, 5.3, 1.74, GUN, 0.015)
            glowing.box("cyan", -0.014, 1.95, 1.738, 0.014, 5.05, 1.748, bevel=0, skip="z")
            for y in (2.3, 3.5, 4.7):
                solid.box("metal", -0.18, y - 0.07, 1.42, 0.18, y + 0.07, 1.76, DARK, 0.02)
    solid.lathe("metal", [(1.36, 5.32), (1.36, 5.2), (1.66, 5.2), (1.78, 5.4), (1.78, 5.75), (2.5, 6.0), (2.5, 6.45), (2.0, 6.7), (2.0, H)], 48, GUN)
    glowing.lathe("lamp", [(1.40, 5.195), (1.58, 5.195)][::-1], 64)
    glowing.lathe("violet", [(1.795, 5.52), (1.795, 5.60)], 72)
    glowing.lathe("cyan", [(2.515, 6.18), (2.515, 6.26)], 72)
glass = Model("GEO_core_glass", 8)
with glass.at(CX, 0, CZ):
    glass.lathe("glass", [(1.32, 1.66), (1.32, 5.24)], 48)
for k in range(4):
    x, z = pol(math.tau * (k + 0.5) / 4, 1.5)
    lamp_light(LIGHT_ON, "core", (CX + x, 3.2, CZ + z), (0.6,), 170, BLUE, kind="POINT")

# ---------------------------------------------------------------- ceiling: two rings of light, beams towards the walls
solid.box("concrete", X0, H, Z0, X1, H + 0.1, Z1, (0.14, 0.17, 0.27), 0, "XxZzY")
with solid.at(CX, 0, CZ), glowing.at(CX, 0, CZ):
    for r0, y, mat in ((5.6, 7.15, "lamp"), (9.6, 7.35, "lamp")):
        solid.lathe("paint", [(r0 - 0.42, y), (r0 + 0.42, y), (r0 + 0.42, y + 0.4), (r0 - 0.42, y + 0.4), (r0 - 0.42, y)], 96, RIB)
        glowing.lathe(mat, [(r0 + 0.17, y - 0.005), (r0 - 0.17, y - 0.005)], 128)
        glowing.lathe("violet", [(r0 + 0.426, y + 0.16), (r0 + 0.426, y + 0.24)], 128)
    for k in range(12):
        with solid.at(yaw=math.tau * (k + 0.5) / 12):
            solid.box("paint", -0.14, H - 0.55, 2.0, 0.14, H - 0.02, 13.4, RIB, 0.03)
for r, n, watts in ((5.6, 10, 120), (9.6, 14, 105)):
    for k in range(n):
        x, z = pol(math.tau * (k + 0.5) / n, r)
        lamp_light(LIGHT_ON, "ring", (CX + x, 7.05, CZ + z), (1.3, 1.3), watts, (0.80, 0.90, 1.0))

# ---------------------------------------------------------------- pillars, 0.9 m square
for x in (-9.2, 9.2):
    for z in (8.6, -6.6):
        with solid.at(CX + x, 0, z), glowing.at(CX + x, 0, z):
            solid.box("paint", -0.45, 0, -0.45, 0.45, 0.34, 0.45, DEEP, 0.05)
            solid.box("paint", -0.37, 0.3, -0.37, 0.37, H, 0.37, NAVY, 0.07)
            solid.box("paint", -0.43, 5.2, -0.43, 0.43, 5.9, 0.43, RIB, 0.05)
            for y in (0.42, 2.6, 4.9):
                solid.box("metal", -0.41, y, -0.41, 0.41, y + 0.1, 0.41, GUN, 0.03)
            for k in range(4):
                with solid.at(yaw=k * math.pi / 2), glowing.at(yaw=k * math.pi / 2):
                    glowing.box("violet" if k % 2 else "cyan", -0.022, 0.62, 0.366, 0.022, 2.5, 0.378, bevel=0, skip="z")
                    solid.box("paint", -0.2, 2.85, 0.36, 0.2, 4.75, 0.40, PEARL, 0.03)

# ---------------------------------------------------------------- the gate to the match
G = Model("GEO_gates", 9)
for s in (-1, 1):
    solid.box("paint", CX + s * 3.4, 0, 13.84, CX + s * 2.62, 4.3, 14.3, DEEP, 0.05)
    solid.box("paint", CX + s * 3.2, 0.3, 13.78, CX + s * 2.82, 3.9, 13.9, NAVY, 0.04)
    glowing.box("cyan", CX + s * 3.04, 0.6, 13.765, CX + s * 2.98, 3.6, 13.79, bevel=0, skip="Z")
    solid.box("paint", CX + s * 2.66, 0, 14.3, CX + s * 2.6, 4.0, 17.0, NAVY, 0.01)
    for z in (14.9, 15.9, 16.9):
        solid.box("paint", CX + s * 2.64, 0, z - 0.1, CX + s * 2.4, 3.9, z + 0.1, RIB, 0.03)
        glowing.box("violet", CX + s * 2.40, 0.3, z - 0.02, CX + s * 2.385, 3.6, z + 0.02, bevel=0)
solid.box("paint", CX - 3.4, 3.72, 13.80, CX + 3.4, 4.75, 14.3, DEEP, 0.05)
solid.box("paint", CX - 2.5, 3.86, 13.74, CX + 2.5, 4.6, 13.84, (0.02, 0.026, 0.05), 0.03)
glowing.rod("cyan", (CX - 3.3, 4.8, 13.85), (CX + 3.3, 4.8, 13.85), 0.02, 6)
solid.box("concrete", CX - 3.4, 4.7, 13.99, CX + 3.4, H, 14.02, (0.42, 0.44, 0.47), 0)
solid.box("paint", CX - 3.2, 4.9, 13.95, CX + 3.2, 5.4, 14.0, UPPER, 0.02)
solid.box("tread", CX - 2.6, 0.0, 13.9, CX + 2.6, 0.02, 17.0, (0.5, 0.55, 0.7), 0.004)
solid.box("concrete", CX - 2.7, 4.0, 14.2, CX + 2.7, 4.1, 17.1, (0.2, 0.23, 0.32), 0)
solid.box("paint", CX - 2.7, 0, 16.98, CX + 2.7, 4.0, 17.1, NAVY, 0)
glowing.card("cyan", (CX, 1.9, 16.97), (-1.3, 0, 0), (0, 0.03, 0))
for y in (1.2, 2.6):
    glowing.card("violet", (CX, y, 16.97), (-2.0, 0, 0), (0, 0.02, 0))
lamp_light(LIGHT_ON, "beyond", (CX, 2.6, 15.6), (0.5,), 90, BLUE, kind="POINT")
for s in (-1, 1):  # two leaves in one object, which the game lifts
    a, b = sorted((CX + s * 0.012, CX + s * 2.62))
    G.box("paint", a, 0.02, 14.08, b, 3.74, 14.24, PEARL, 0.03)
    G.box("paint", a + 0.22, 0.35, 14.03, b - 0.22, 1.5, 14.1, NAVY, 0.03)
    G.box("paint", a + 0.22, 1.85, 14.03, b - 0.22, 3.4, 14.1, NAVY, 0.03)
    G.box("metal", a, 1.58, 14.02, b, 1.77, 14.1, GUN, 0.02)
    for i in range(5):  # hazard stripes
        q = a + 0.25 + i * 0.44
        G.prism("paint", [(q, 0.06), (q + 0.2, 0.06), (q + 0.36, 0.26), (q + 0.16, 0.26)], 14.055, 14.082, "z", (0.75, 0.42, 0.05))
    x = CX + s * 0.2
    G.box("metal", x - 0.09, 1.2, 13.99, x + 0.09, 2.15, 14.1, DARK, 0.03)


def BORROW():
    return [bpy.data.objects["GEO_gates"]]


# ---------------------------------------------------------------- stations: a console and a tall screen. The words on it are drawn by the game
for side, glow, trim in ((1, "violet", PLUM), (-1, "cyan", (0.03, 0.22, 0.42))):
    c, s = (12.9 if side > 0 else -12.9), side
    with solid.at(CX + c, 0, 2.0, -side * math.pi / 2), glowing.at(CX + c, 0, 2.0, -side * math.pi / 2):
        # Local: +z looks into the hall. Console z 0.2..1.0, screen z -0.3..0.2, x -2.6..2.6
        solid.box("paint", -2.6, 0, -0.3, 2.6, 0.5, 0.18, DEEP, 0.05)
        solid.box("paint", -2.6, 0.5, -0.28, 2.6, 3.68, 0.12, NAVY, 0.08)
        solid.box("paint", -2.52, 1.16, 0.1, 2.52, 3.6, 0.17, (0.012, 0.016, 0.03), 0.04)
        for q in (-1, 1):
            solid.box("paint", q * 2.6, 0.4, -0.3, q * 2.44, 3.7, 0.2, trim, 0.05)
            glowing.box(glow, q * 2.54, 0.7, 0.196, q * 2.50, 3.5, 0.208, bevel=0, skip="z")
        solid.box("paint", -2.5, 0, 0.22, 2.5, 0.86, 0.86, NAVY, 0.06)
        solid.prism("paint", [(0.2, 0.84), (0.98, 0.84), (0.98, 0.93), (0.2, 1.05)], -2.58, 2.58, "x", PEARL)
        glowing.box(glow, -2.4, 0.12, 0.862, 2.4, 0.16, 0.872, bevel=0, skip="z")
        for i in range(5):
            x = -2.0 + i * 1.0
            solid.box("paint", x - 0.42, 0.26, 0.85, x + 0.42, 0.74, 0.885, tuple(k * 1.5 for k in NAVY), 0.025)
            with solid.at(x, 0.958, 0.6, pitch=0.153), glowing.at(x, 0.958, 0.6, pitch=0.153):
                solid.box("rubber", -0.38, 0, -0.26, 0.38, 0.02, 0.26, (0.012, 0.014, 0.024), 0.012)
                if i % 2:
                    glowing.card("screen", (0, 0.0215, 0), (0.33, 0, 0), (0, 0, -0.21), screen_uv((i + 3 * (side > 0)) % 8))
                else:
                    for a in range(3):
                        for b in range(6):
                            glowing.card(glow if r2.random() < 0.6 else "lamp", (-0.27 + b * 0.108, 0.0215, -0.14 + a * 0.14), (0.03, 0, 0), (0, 0, -0.03))
    lamp_light(LIGHT_ON, "station", (CX + side * 11.6, 2.5, 2.0), (0.6,), 95, VIOLET if side > 0 else BLUE, kind="POINT")

# ---------------------------------------------------------------- racks beside the gate: x 9.2..15.2, z 12.9..14
for side in (-1, 1):
    for i in range(6):
        a = CX + side * (9.25 + i * 0.99) + (0 if side > 0 else -0.95)
        solid.box("paint", a, 0.04, 12.96, a + 0.95, 2.66, 13.98, tuple(k * r2.uniform(0.85, 1.2) for k in (DEEP if i % 3 else NAVY)), 0.03)
        y = 0.2
        while y < 2.4:
            t = r2.choice((0.07, 0.12, 0.12, 0.22))
            solid.box("metal" if r2.random() < 0.5 else "rubber", a + 0.08, y, 12.93, a + 0.87, y + t - 0.014, 12.97, DARK if r2.random() < 0.6 else (0.02, 0.026, 0.045), 0.006)
            for q in range(r2.randrange(1, 8)):
                glowing.card("cyan" if r2.random() < 0.65 else "violet" if r2.random() < 0.7 else "led", (a + 0.14 + q * 0.055, y + t / 2, 12.925), (-0.015, 0, 0), (0, 0.009, 0))
            y += t
    solid.box("paint", CX + side * 9.2, 2.62, 12.92, CX + side * 15.2, 2.7, 13.98, GUN, 0.02)

# ---------------------------------------------------------------- lounges
SEAT, BACK, CUSHION = (0.10, 0.13, 0.27), (0.075, 0.095, 0.21), (0.36, 0.17, 0.66)


def plant(x, z, big=1.0):
    with solid.at(CX + x, 0, z), glowing.at(CX + x, 0, z):
        solid.lathe("paint", [(0.0, 0.0), (0.24, 0.0), (0.29, 0.5), (0.25, 0.5), (0.24, 0.44), (0.0, 0.44)], 24, PEARL)
        glowing.lathe("cyan", [(0.285, 0.40), (0.287, 0.43)], 32)
        for i in range(13):
            tilt, l = 0.18 + (i % 3) * 0.24, big * (1.18 - (i % 3) * 0.26)
            with solid.at(0, 0.42, 0, i * 2.4, tilt):
                g = r2.uniform(0.7, 1.15)
                for u0, w0, u1, w1 in ((0.0, 0.03, 0.45, 0.085), (0.45, 0.085, 0.8, 0.06), (0.8, 0.06, 1.0, 0.008)):
                    for face in (-1, 1):
                        bend = lambda u: 0.22 * u * u * l
                        solid.face([solid.vert((q * w, u * l, bend(u) + face * 0.002), (0, -0.3 * face, face), (q, u), (0.05 * g, 0.30 * g, 0.16 * g))
                                    for q, w, u in ((-1, w0, u0), (1, w0, u0), (1, w1, u1), (-1, w1, u1))], "paint")


for side in (-1, 1):
    def b(mat, x0, y0, z0, x1, y1, z1, tint, bevel):
        solid.box(mat, CX + side * x0, y0, z0, CX + side * x1, y1, z1, tint, bevel)
    b("paint", 9.6, 0.06, -12.68, 15.18, 0.2, -11.45, DEEP, 0.03)
    b("paint", 13.95, 0.06, -11.5, 15.18, 0.2, -7.65, DEEP, 0.03)
    for i in range(3):
        b("carpet", 9.66 + i * 1.42, 0.2, -12.36, 11.04 + i * 1.42, 0.48, -11.4, SEAT, 0.07)
        b("carpet", 9.66 + i * 1.42, 0.42, -12.7, 11.04 + i * 1.42, 0.98, -12.34, BACK, 0.09)
    for i in range(3):
        b("carpet", 13.9, 0.2, -11.36 + i * 1.25, 14.86, 0.48, -10.15 + i * 1.25, SEAT, 0.07)
        b("carpet", 14.86, 0.42, -11.36 + i * 1.25, 15.2, 0.98, -10.15 + i * 1.25, BACK, 0.09)
    b("carpet", 13.92, 0.2, -12.7, 15.2, 0.98, -11.42, BACK, 0.09)
    glowing.rod("cyan", (CX + side * 9.7, 0.1, -11.43), (CX + side * 13.9, 0.1, -11.43), 0.014, 6)
    glowing.rod("cyan", (CX + side * 13.93, 0.1, -11.4), (CX + side * 13.93, 0.1, -7.7), 0.014, 6)
    for x, z, yaw in ((10.3, -12.2, 0.15), (12.9, -12.2, -0.2), (14.72, -8.5, side * -1.45)):
        with solid.at(CX + side * x, 0.68, z, yaw, -0.25, 0.1):
            solid.box("carpet", -0.21, -0.21, -0.07, 0.21, 0.21, 0.07, CUSHION if x != 12.9 else (0.05, 0.36, 0.60), 0.065)
    b("paint", 10.6, 0.34, -10.0, 12.4, 0.42, -8.8, PEARL, 0.035)
    b("paint", 10.8, 0.0, -9.8, 12.2, 0.34, -9.0, NAVY, 0.04)
    glowing.card("screen", (CX + side * 11.5, 0.4215, -9.4), (0.55, 0, 0), (0, 0, 0.32), screen_uv(3 if side > 0 else 6))
    for x, z in ((8.6, -12.6), (15.05, -6.6), (6.4, 13.2)):
        plant(side * x, z, 1.15 if z < 0 else 1.3)
    # A rug of light around the table
    lamp_light(LIGHT_ON, "lounge", (CX + side * 12.2, 3.4, -9.6), (1.2,), 130, WARM, kind="POINT")

# ---------------------------------------------------------------- banners and big letters
for w, s, d in ((E_, -4.6, (0, 0, 1)), (E_, 9.4, (0, 0, 1)), (W_, -4.6, (0, 0, -1)), (W_, 9.4, (0, 0, -1)), (N_, CX - 7.6, (-1, 0, 0)), (N_, CX + 7.6, (-1, 0, 0))):
    w.box("carpet", s - 0.62, 3.25, 0.1, s + 0.62, 5.36, 0.13, PLUM if w is not N_ else (0.03, 0.13, 0.30), 0.01)
    w.box("metal", s - 0.7, 5.33, 0.08, s + 0.7, 5.41, 0.15, STEEL, 0.015)
    w.box("paint", s - 0.62, 3.2, 0.09, s + 0.62, 3.29, 0.14, PEARL, 0.015)
    c = w.p(s, 4.55, 0.135)
    text(solid, "paint", "IT", c, 0.52, d, (0.55, 0.80, 1.0))
    text(solid, "paint", "SURVIVAL", w.p(s, 3.98, 0.135), 0.155, d, (0.55, 0.80, 1.0))
text(solid, "paint", "PHÒNG THÍ NGHIỆM B-1", S_.p(CX, 6.95, 0.14), 0.62, (1, 0, 0), (0.62, 0.80, 1.0))
letters = Model("GEO_letters", 8)
text(letters, "cyan", "CỔNG VÀO TRẬN", (CX, 4.23, 13.735), 0.36, (-1, 0, 0))

finish((CX, 2.2, -7.0), [glass, letters, G])
