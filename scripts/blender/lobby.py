"""Reception hall of the office map (x -30..-10, z -22..-3), where every match begins.

Run it like lab.py. A ring of light hangs over the floor crest; the name of the site glows on the south wall.
Rules for geometry near players are the same as in lab.py.
"""
import os

ROOM = "lobby"
X0, X1, Z0, Z1, H = -30.0, -10.15, -22.0, -3.15, 5.4
CX, CZ = -20.0, -14.0
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, "room.py"), encoding="utf-8").read())
VIEWS = (((-20, 2.2, -4), (-20, 2.2, -20), True), ((-27, 2.0, -19), (-15, 1.6, -5), True), ((-20, 2.2, -4), (-20, 2.2, -20), False))

# ---------------------------------------------------------------- walls
wall("N", X0, -23.22, ["plain", "poster1", "vent"])
wall("N", -16.78, -13.22, ["plain", "plain"])
wall("N", -10.78, X1, ["plain"])
wall("S", X0, X1, ["pipes", "poster2", "vent", "plain", "plain", "vent", "poster3", "pipes"])
wall("W", Z0, Z1, ["vent", "hatch", 7, "plain", "plain", "poster3", "vent", "hatch"])
wall("E", Z0, -19.47, ["pipes"])
wall("E", -16.53, -7.92, [6, "contain", "hatch", "poster1"])
wall("E", -6.08, Z1, ["plain"])
crawl("E", -7.8, -6.2)
for x, width in ((-20, 6), (-12, 2)):
    door("N", x - width / 2, x + width / 2, "lobby", inner="corridor", half=True)
    outside(x, -1.6, 60 if width > 3 else 26, 9)
door("E", -19.25, -16.75, "lobby", inner="storage", half=True)
outside(-8.6, -18, 40, 8)

# ---------------------------------------------------------------- floor: a dark ring with the crest of the site
floor_tiles(10, 10, lambda x, z: (0.42 if 2.6 < math.hypot(x - CX, z - CZ) < 4.6 else 0.86) + 0.2 * rnd.random())


def ring(model, mat, r0, r1, y, n=64, tint=(1, 1, 1), uv=None):
    for i in range(n):
        t0, t1 = math.tau * i / n, math.tau * (i + 1) / n
        ids = [model.vert((CX + math.sin(t) * r, y, CZ + math.cos(t) * r), (0, 1, 0), uv(i + k, r) if uv else (math.sin(t) * r / 1.5, math.cos(t) * r / 1.5), tint)
               for t, r, k in ((t0, r0, 0), (t1, r0, 1), (t1, r1, 1), (t0, r1, 0))]
        model.face(ids, mat)


ring(solid, "metal", 2.50, 2.62, 0.0165, tint=GUN)
ring(solid, "metal", 4.48, 4.60, 0.0165, tint=GUN)
ring(decals, "decal", 2.70, 2.78, 0.0168, uv=lambda i, r: (i / 8, LINE[1] if r < 2.74 else LINE[3]))
decals.card("sign", (CX, 0.0172, CZ), (-1.5, 0, 0), (0, 0, 1.04), SIGN["b2"][0])
for x in (-22.75, -17.25):
    for i in range(2):
        decals.card("decal", (x, 0.0165, -3.95 - i * 1.6), (0, 0, 0.8), (0.05, 0, 0), (0, LINE[1], 0.6, LINE[3]))
for x, z, w_, d_, yaw in ((-28.2, -16.5, 2.4, 1.2, 1.2), (-11.6, -9.0, 2.6, 1.2, 1.7), (-15.2, -20.3, 2.6, 1.3, 0.2), (-24.8, -9.8, 2.0, 1.0, 0.6)):
    decals.card("sign", (x, 0.0185, z), (math.cos(yaw) * w_ / 2, 0, -math.sin(yaw) * w_ / 2), (-math.sin(yaw) * d_ / 2, 0, -math.cos(yaw) * d_ / 2), SIGN["stain"][0])
for x, z, a, k in ((-23.4, -9.3, 0.7, "memo"), (-22.9, -9.6, 2.2, "sketch"), (-16.4, -10.8, 1.2, "memo"), (-12.6, -15.6, 4.0, "memo"), (-26.3, -20.6, 3.0, "memo"), (-18.7, -5.2, 0.3, "memo")):
    paper(x, 0.0195, z, a, k)

# ---------------------------------------------------------------- ceiling
solid.box("concrete", X0, H, Z0, X1, H + 0.1, Z1, (0.30, 0.32, 0.35), 0, "Y")
for x in (-26.6, -23.3, -16.7, -13.4):
    solid.box("paint", x - 0.02, 5.0, Z0, x + 0.02, H, Z1, RIB, 0.004)
    solid.box("paint", x - 0.13, 4.96, Z0, x + 0.13, 5.0, Z1, RIB, 0.01)
    for i in range(7):
        z = Z0 + 1.4 + i * 2.7
        solid.box("paint", x - 0.11, 5.0, z - 0.012, x + 0.11, H - 0.05, z + 0.012, RIB, 0.002)
for z in (-19.0, -9.2, -5.6):
    solid.box("metal", X0, 5.02, z - 0.06, X1, 5.14, z + 0.06, DARK, 0.015)
for x in (-28.8, -11.3):  # one duct on each side
    solid.pipe("metal", [(x, 4.62, Z0), (x, 4.62, Z1)], 0.27, 16, (0.42, 0.44, 0.46), flange=1.9)
    for z in (-18.6, -13.0, -7.6):
        solid.box("metal", x - 0.18, 4.24, z - 0.24, x + 0.18, 4.42, z + 0.24, (0.42, 0.44, 0.46), 0.015)
        for i in range(3):
            solid.box("metal", x - 0.13 + i * 0.1, 4.225, z - 0.21, x - 0.09 + i * 0.1, 4.245, z + 0.21, DARK, 0.003)
    for i in range(6):
        for s in (-0.29, 0.29):
            solid.rod("metal", (x + s, 4.62, -20.6 + i * 3), (x + s, 5.38, -20.6 + i * 3), 0.01, 5, GUN, caps=False)

# The ring lamp: focal point of the hall, visible from the corridor.
for r, y in ((2.55, 4.15), (1.45, 4.5)):
    n = 64
    with solid.at(CX, y, CZ), glowing.at(CX, y, CZ):
        solid.lathe("paint", [(r - 0.11, 0.0), (r + 0.10, 0.0), (r + 0.13, -0.02), (r + 0.13, 0.10), (r + 0.11, 0.17), (r - 0.11, 0.17), (r - 0.11, 0.0)], n, RIB)
        glowing.lathe("lamp", [(r - 0.085, -0.004), (r + 0.085, -0.004)], n)
        for k in range(6):
            with solid.at(yaw=k * math.tau / 6 + r):
                solid.box("metal", -0.07, -0.03, r - 0.135, 0.07, 0.19, r + 0.145, GUN, 0.015)
                solid.rod("metal", (0, 0.17, r), (0, 5.02 - y, r * 0.55), 0.011, 6, STEEL, caps=False)
with solid.at(CX, 0, CZ):
    solid.lathe("metal", [(0.0, 4.9), (0.5, 4.9), (0.9, 5.0), (1.5, 5.0), (1.5, 5.1), (0.4, 5.1), (0.4, 5.39)], 32, GUN)
for k in range(8):
    t = math.tau * k / 8
    lamp_light(LIGHT_ON, "ring", (CX + math.sin(t) * 2.55, 4.1, CZ + math.cos(t) * 2.55), (0.9, 0.9), 34, (0.86, 0.94, 1.0))
    if k % 2 == 0:
        socket(f"lamp_ring_{k}", (CX + math.sin(t) * 2.55, 4.12, CZ + math.cos(t) * 2.55), fx="lamp")
for x, z in ((-27.0, -19.2), (-13.2, -19.2), (-27.0, -10.2), (-20.0, -5.4), (-13.0, -5.4)):
    strip_lamp(x, 4.45, z, 58, 0, 0.9)
broken_lamp(-13.2, 4.05, -10.2, 2.6)

# ---------------------------------------------------------------- the two columns, on collision boxes of 0.8 x 0.8 m
for x in (-27.0, -13.0):
    with solid.at(x, 0, -6), glowing.at(x, 0, -6), decals.at(x, 0, -6):
        solid.box("concrete", -0.36, 0, -0.36, 0.36, H, 0.36, (0.5, 0.52, 0.55), 0.02)
        solid.box("metal", -0.41, 0, -0.41, 0.41, 0.3, 0.41, DARK, 0.03)
        solid.box("rubber", -0.385, 0.42, -0.385, 0.385, 1.0, 0.385, (0.45, 0.22, 0.015), 0.012)
        for y in (0.5, 0.75):
            solid.box("rubber", -0.388, y, -0.388, 0.388, y + 0.13, 0.388, (0.012, 0.012, 0.014), 0.012)
        for sx in (-1, 1):
            for sz in (-1, 1):
                solid.box("paint", sx * 0.40, 1.05, sz * 0.40, sx * 0.29, 5.0, sz * 0.29, RIB, 0.02)
        for y in (1.05, 3.1, 4.86):
            solid.box("metal", -0.41, y, -0.41, 0.41, y + 0.12, 0.41, GUN, 0.02)
        solid.box("paint", -0.6, 5.0, -0.6, 0.6, H, 0.6, RIB, 0.05)
        for k in range(4):
            with solid.at(yaw=k * math.pi / 2), glowing.at(yaw=k * math.pi / 2):
                solid.box("metal", -0.06, 1.3, 0.35, 0.06, 2.95, 0.385, GUN, 0.01)
                glowing.box("lamp", -0.028, 1.36, 0.38, 0.028, 2.89, 0.392, bevel=0)
    for a in range(4):
        lamp_light(LIGHT_ON, "column", (x + math.sin(a * math.pi / 2) * 0.55, 2.2, -6 + math.cos(a * math.pi / 2) * 0.55), (0.25,), 7, (0.80, 0.92, 1.0), kind="POINT")

# ---------------------------------------------------------------- reception desk: x -23..-17, z -8..-7, 1.1 m high. Visitors come from +Z.
with solid.at(-20, 0, -7.5), glowing.at(-20, 0, -7.5), decals.at(-20, 0, -7.5):
    solid.box("rubber", -2.95, 0, -0.44, 2.95, 0.12, 0.44, (0.012, 0.012, 0.014), 0.005)
    solid.box("paint", -2.97, 0.12, -0.46, 2.97, 1.04, 0.47, RIB, 0.02)
    solid.box("metal", -3.0, 1.04, -0.5, 3.0, 1.10, 0.5, (0.30, 0.32, 0.34), 0.018)
    for i in range(5):  # front: leaning panels with a line of light below the top
        a, b = -2.93 + i * 1.172 + 0.012, -2.93 + (i + 1) * 1.172 - 0.012
        solid.box("paint", a, 0.18, 0.46, b, 0.86, 0.495, tuple(c * (1.0 if i % 2 else 1.25) for c in LOWER), 0.016)
        solid.box("paint", a + 0.1, 0.27, 0.49, b - 0.1, 0.77, 0.502, tuple(c * (0.85 if i % 2 else 1.05) for c in LOWER), 0.012)
    glowing.box("amber", -2.9, 0.93, 0.468, 2.9, 0.965, 0.476, bevel=0)
    decals.card("sign", (0, 0.52, 0.5045), (0.62, 0, 0), (0, 0.219, 0), SIGN["lobby"][0])
    for sx in (-1, 1):
        solid.box("metal", sx * 2.97, 0.2, -0.36, sx * 2.995, 0.95, 0.36, GUN, 0.01)
    for i in range(6):  # back: drawers and lockers
        a, b = -2.93 + i * 0.977 + 0.012, -2.93 + (i + 1) * 0.977 - 0.012
        for y0, y1 in ([(0.16, 0.42), (0.435, 0.70), (0.715, 0.99)] if i % 2 else [(0.16, 0.99)]):
            solid.box("paint", a, y0, -0.46, b, y1, -0.482, tuple(c * (1.5 if i % 2 else 1.2) for c in LOWER), 0.008)
            solid.rod("metal", ((a + b) / 2 - 0.1, y1 - 0.06, -0.495), ((a + b) / 2 + 0.1, y1 - 0.06, -0.495), 0.007, 6, STEEL)
T = 1.1
monitor(-22.2, T, -7.4, math.pi - 0.2, 4)
monitor(-20.6, T, -7.35, math.pi, 1)
monitor(-19.95, T, -7.4, math.pi - 0.35, 6)
monitor(-17.9, T, -7.4, math.pi + 0.25, 3)
for x in (-22.2, -20.4, -18.0):
    keyboard(x, T, -7.78, math.pi)
paper(-21.4, T + 0.003, -7.75, 2.9)
paper(-19.3, T + 0.003, -7.3, 0.2)
paper(-19.05, T + 0.004, -7.42, -0.3, "sketch")
with solid.at(-18.75, T, -7.45, 0.3), glowing.at(-18.75, T, -7.45, 0.3):  # desk lamp
    solid.rod("metal", (0, 0, 0), (0, 0.025, 0), 0.08, 16, GUN)
    solid.pipe("metal", [(0, 0.02, 0), (0, 0.38, 0.03), (0, 0.42, -0.16)], 0.01, 6, STEEL, bend=0.1)
    solid.rod("paint", (0, 0.45, -0.2), (0, 0.38, -0.21), 0.05, 14, ORANGE, r2=0.09)
with solid.at(-21.05, T, -7.2):  # telephone with the receiver off the hook
    solid.box("rubber", -0.11, 0, -0.1, 0.11, 0.05, 0.1, (0.016, 0.017, 0.019), 0.015)
    solid.pipe("rubber", [(0.11, 0.02, 0), (0.2, 0.01, 0.06), (0.26, 0.012, 0.1)], 0.006, 5, (0.012, 0.012, 0.014))
    solid.rod("rubber", (0.24, 0.025, 0.02), (0.30, 0.025, 0.2), 0.022, 8, (0.016, 0.017, 0.019))
with solid.at(-19.6, T, -7.75):  # mug
    solid.lathe("paint", [(0.0, 0.0), (0.038, 0.0), (0.042, 0.09), (0.036, 0.09), (0.034, 0.015), (0, 0.015)], 14, WHITE)
letters = Model("GEO_letters", 8)  # not part of the bake: their light would show as a ghost on the plate behind them
# Hanging sign over the desk, readable from the entrance.
solid.box("paint", -21.9, 2.85, -7.56, -18.1, 3.45, -7.44, RIB, 0.03)
text(letters, "lamp", "TIẾP ĐÓN", (-20, 3.14, -7.437), 0.30)
text(letters, "lamp", "TIẾP ĐÓN", (-20, 3.14, -7.563), 0.30, (-1, 0, 0))
for x in (-21.6, -18.4):
    solid.rod("metal", (x, 3.45, -7.5), (x, 5.38, -7.5), 0.012, 6, GUN, caps=False)

# ---------------------------------------------------------------- south wall: the name of the site
S_, W_, E_, N_ = Wall("S"), Wall("W"), Wall("E"), Wall("N")
S_.box("paint", -25.1, 3.55, 0.03, -14.9, 4.9, 0.17, RIB, 0.03)
S_.box("metal", -25.0, 3.62, 0.16, -15.0, 3.67, 0.185, GUN, 0.008)
text(letters, "lamp", "KHU NGHIÊN CỨU B2", S_.p(-20, 4.30, 0.176), 0.62)
text(letters, "amber", "TIẾN BỘ KHÔNG NGỦ", S_.p(-20, 3.83, 0.176), 0.20)
lamp_light(LIGHT_ON, "name", (-20, 4.2, -21.1), (4, 0.4), 40, (0.80, 0.92, 1.0), rot=(math.radians(90), 0, 0))
# Electrical cabinet at (-29.8, 1.2, -12), a station of the match.
W_.box("paint", -12.62, 0.36, 0, -11.38, 2.3, 0.13, (0.16, 0.18, 0.19), 0.025)
for a, b in ((-12.57, -12.015), (-11.985, -11.43)):
    W_.box("paint", a, 0.43, 0.12, b, 2.23, 0.152, (0.20, 0.225, 0.235), 0.014)
    W_.box("rubber", a + 0.1, 0.55, 0.15, b - 0.1, 0.85, 0.1535, (0.006, 0.006, 0.007), 0)
W_.card(decals, "decal", -12.29, 1.85, 0.1535, 0.44, 0.32, SIGN["volt"][0])
W_.card(glowing, "screen", -11.71, 1.85, 0.1535, 0.36, 0.30, screen_uv(2))
for i in range(4):
    W_.card(glowing, "led" if i else "amber", -11.83 + i * 0.08, 1.58, 0.1535, 0.035, 0.035, (0, 0, 1, 1))
W_.rod("metal", (-12.06, 1.1, 0.17), (-12.06, 1.4, 0.17), 0.012, 8, STEEL)
for i in range(4):
    W_.pipe("metal", [(-12.4 + i * 0.27, 2.25, 0.07), (-12.4 + i * 0.27, 5.35, 0.07)], 0.032, 8, GUN, flange=0.9)
# Large plan of the floor, and marks of claws beside the way to the storage room.
wall_screen(W_, -7.0, 4.2, 4, 1.5, 0.08)
wall_screen(E_, -12.2, 4.2, 6, 1.5, 0.08)
E_.card(decals, "sign", -14.4, 1.0, 0.066, 1.6, 0.8, SIGN["claws"][0])
switch_box(N_, -15)
for x, z in ((-29.72, -3.45), (-29.42, -3.40)):
    with solid.at(x, 0.012, z):
        solid.lathe("paint", [(0.10, 0), (0.115, 0.02), (0.115, 1.2), (0.09, 1.32), (0.04, 1.38), (0.035, 1.45), (0, 1.45)], 14, ORANGE if x < -29.5 else (0.07, 0.16, 0.22))
        solid.lathe("metal", [(0.05, 1.42), (0.05, 1.54), (0, 1.54)], 10, STEEL)
security_camera(-29.4, -21.3, 0.8)
security_camera(-10.8, -4.0, -2.4)
for w, s, h in ((N_, -20, 3.95), (N_, -28.2, 3.95), (W_, -17.0, 3.95), (W_, -9.4, 3.95), (E_, -18.0, 3.95), (E_, -9.6, 3.95), (S_, -26.6, 3.95), (S_, -13.4, 3.95)):
    emergency_lamp(w, s, h, 34)
lamp_light(LIGHT_OFF, "desk", (-20, 0.9, -6.7), (0.3,), 2.5, (1.0, 0.42, 0.1), kind="POINT")
socket("steam_w", (-28.8, 4.2, -18.6), fx="steam")

finish((-20.0, 1.9, -11.5), [letters])
