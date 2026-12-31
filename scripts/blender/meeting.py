"""Meeting room of the office map (x -6..8, z 3..22): dark wood, one long table under a frame of light, a wall of screens.

Run it like lab.py. Rules for geometry near players are the same as in lab.py.
"""
import os

ROOM = "meeting"
X0, X1, Z0, Z1, H = -5.85, 7.85, 3.15, 22.0, 4.0
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, "room.py"), encoding="utf-8").read())
VIEWS = (((1, 2.0, 4.4), (1, 1.4, 20), True), ((6.5, 1.9, 19.5), (-4, 1.1, 8), True), ((1, 2.0, 4.4), (1, 1.4, 20), False))
LOWER, UPPER, ACCENT, PANEL = (0.07, 0.075, 0.08), (0.36, 0.20, 0.11), (0.45, 0.27, 0.10), "wood"
WALNUT, LEATHER = (0.24, 0.135, 0.08), (0.03, 0.026, 0.024)

# ---------------------------------------------------------------- walls
wall("S", X0, -0.47, ["plain", "poster1", "plain"], tall=False)
wall("S", 2.47, X1, ["plain", "plain", "vent"], tall=False)
wall("N", X0, X1, ["plain", "vent", "plain", "plain", "vent", "plain"], tall=False)
wall("W", Z0, 16.53, ["plain", "plain", "plain", "poster3", "plain", "plain"], tall=False)
wall("W", 19.47, Z1, ["plain"], tall=False)
wall("E", Z0, 6.08, ["plain"], tall=False)
wall("E", 7.92, 17.53, ["plain", "plain", 2, "plain"], tall=False)
wall("E", 20.47, Z1, ["exit"], tall=False)
passages([("S", 1, 2.5, "corridor"), ("W", 18, 2.5, "office"), ("E", 19, 2.5, "server")], [])
crawl("E", 6.2, 7.8)
S_, N_, W_, E_ = Wall("S"), Wall("N"), Wall("W"), Wall("E")
switch_box(S_, 3.5)

# ---------------------------------------------------------------- floor: parquet, with a carpet below the table
def parquet(x, z):
    k = 0.85 + 0.4 * rnd.random()
    return (0.25 * k, 0.155 * k, 0.10 * k)


for ix in range(18):  # squares of five strips, every second one turned
    for iz in range(25):
        sx, sz = (X1 - X0) / 18, (Z1 - Z0) / 25
        for k in range(5):
            u0, v0 = rnd.random(), rnd.random()
            across = (ix + iz) % 2
            x0, x1 = (X0 + ix * sx, X0 + (ix + 1) * sx) if across else (X0 + (ix + k / 5) * sx, X0 + (ix + (k + 1) / 5) * sx - 0.004)
            z0, z1 = (Z0 + (iz + k / 5) * sz, Z0 + (iz + (k + 1) / 5) * sz - 0.004) if across else (Z0 + iz * sz, Z0 + (iz + 1) * sz)
            tint = parquet(0, 0)
            solid.face([solid.vert((x, 0.012, z), (0, 1, 0), (u0 + (x if across else z) / 2, v0 + (z if across else x) / 2), tint) for x, z in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))], "wood")
solid.box("rubber", X0, 0.0, Z0, X1, 0.0105, Z1, (0.02, 0.013, 0.01), 0, "xXyzZ")
solid.box("carpet", -3.2, 0.0, 9.5, 5.2, 0.0165, 14.5, (0.16, 0.045, 0.04), 0.003, "y")
for a, b, c, d in ((-3.2, 9.5, 5.2, 9.62), (-3.2, 14.38, 5.2, 14.5), (-3.2, 9.62, -3.08, 14.38), (5.08, 9.62, 5.2, 14.38)):
    solid.box("carpet", a, 0.01, b, c, 0.0175, d, (0.30, 0.20, 0.09), 0.002, "y")
for x, z, w_, d_, yaw in ((3.9, 16.6, 2.4, 1.1, 0.8), (-3.0, 6.4, 2.0, 1.0, 2.0)):
    decals.card("sign", (x, 0.0190, z), (math.cos(yaw) * w_ / 2, 0, -math.sin(yaw) * w_ / 2), (-math.sin(yaw) * d_ / 2, 0, -math.cos(yaw) * d_ / 2), SIGN["stain"][0])
for i in range(12):
    paper(rnd.uniform(-4.8, 6.8), 0.0200 + i * 0.0001, rnd.choice((rnd.uniform(5, 10), rnd.uniform(14, 20))), rnd.random() * 6.3, "memo" if rnd.random() < 0.7 else "sketch")

# ---------------------------------------------------------------- ceiling: dark, with wooden fins across and a frame of light above the table
solid.box("concrete", X0, H, Z0, X1, H + 0.1, Z1, (0.16, 0.17, 0.18), 0, "Y")
for i in range(38):
    z = Z0 + 0.35 + i * 0.5
    solid.box("wood", X0 + 0.1, 3.42, z - 0.03, X1 - 0.1, 3.66, z + 0.03, (0.30, 0.175, 0.10), 0.006)
for x in (-3.6, 1.0, 5.6):
    solid.box("metal", x - 0.03, 3.66, Z0, x + 0.03, 3.72, Z1, DARK, 0.005)
solid.pipe("metal", [(-4.6, 3.84, Z0), (-4.6, 3.84, Z1)], 0.12, 12, (0.42, 0.44, 0.46), flange=1.9)
with solid.at(1, 2.95, 12), glowing.at(1, 2.95, 12):
    for x0, z0, x1, z1 in ((-2.7, -0.95, 2.7, -0.80), (-2.7, 0.80, 2.7, 0.95), (-2.7, -0.80, -2.55, 0.80), (2.55, -0.80, 2.7, 0.80)):
        solid.box("metal", x0, 0, z0, x1, 0.10, z1, (0.30, 0.22, 0.12), 0.01)
        cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
        glowing.card("lamp", (cx, -0.002, cz), ((x1 - x0) / 2 - 0.03, 0, 0), (0, 0, (z1 - z0) / 2 - 0.03))
    for x in (-2.6, 2.6):
        for z in (-0.87, 0.87):
            solid.rod("metal", (x, 0.1, z), (x, 1.04, z), 0.008, 5, GUN, caps=False)
    for x in (-1.8, 0, 1.8):
        for z in (-0.87, 0.87):
            lamp_light(LIGHT_ON, "table", (1 + x, 2.9, 12 + z), (1.6, 0.12), 26, (1.0, 0.90, 0.76))
    for x in (-2.0, 0, 2.0):
        socket(f"lamp_table_{x}", (1 + x, 2.93, 12), fx="lampSmall")
for x, z in ((-4.4, 5.6), (-4.4, 9.4), (-4.4, 14.0), (6.4, 9.6), (6.4, 13.2), (6.4, 16.4), (1.0, 6.0), (4.6, 5.0), (-4.2, 20.3), (6.3, 20.6)):  # small round lamps between the fins
    dead = (x, z) in ((6.4, 13.2), (-4.4, 5.6))
    with solid.at(x, 3.34, z), glowing.at(x, 3.34, z):
        solid.lathe("metal", [(0.10, 0.0), (0.13, 0.0), (0.13, 0.12), (0.03, 0.14), (0.03, 0.34)], 16, GUN)
        solid.lathe("metal", [(0.10, 0.05), (0.10, 0.0)], 16, GUN, inside=True)
        (solid if dead else glowing).lathe("rubber" if dead else "lamp", [(0.0, 0.03), (0.10, 0.03)], 16, (0.03, 0.03, 0.03))
    if not dead:
        lamp_light(LIGHT_ON, "spot", (x, 3.3, z), (0.18, 0.18), 17, (1.0, 0.88, 0.72))
        socket(f"spot_{x}_{z}", (x, 3.33, z), fx="lampSmall")

# ---------------------------------------------------------------- table: x -2..4, z 10.9..13.1, 0.75 m high
with solid.at(1, 0, 12), decals.at(1, 0, 12), glowing.at(1, 0, 12):
    for i in range(4):
        a, b = -3 + i * 1.5 + 0.003, -3 + (i + 1) * 1.5 - 0.003
        solid.box("wood", a, 0.69, -1.1, b, 0.75, 1.1, tuple(c * (0.9 + 0.2 * rnd.random()) for c in WALNUT), 0.012)
    solid.box("metal", -3.0, 0.655, -1.09, 3.0, 0.69, 1.09, (0.30, 0.22, 0.12), 0.006)
    for x in (-1.9, 1.9):
        solid.box("paint", x - 0.35, 0.05, -0.28, x + 0.35, 0.66, 0.28, RIB, 0.02)
        solid.box("metal", x - 0.45, 0, -0.42, x + 0.45, 0.05, 0.42, GUN, 0.015)
    solid.box("rubber", -2.2, 0.75, -0.10, 2.2, 0.756, 0.10, (0.012, 0.012, 0.014), 0.002)  # sockets along the middle
    for i in range(9):
        solid.box("metal", -2.0 + i * 0.5 - 0.05, 0.756, -0.04, -2.0 + i * 0.5 + 0.05, 0.761, 0.04, GUN, 0.002)


def seat(x, z, yaw):
    """Leather chair, pushed in: it stays under the table top."""
    with solid.at(x, 0, z, yaw):
        for s in (-0.2, 0.2):
            solid.pipe("metal", [(s, 0.40, 0.18), (s, 0.015, 0.18), (s, 0.015, -0.2), (s, 0.42, -0.2)], 0.012, 6, STEEL, bend=0.05)
        solid.box("rubber", -0.24, 0.40, -0.21, 0.24, 0.47, 0.22, LEATHER, 0.03)
        solid.box("rubber", -0.24, 0.48, -0.235, 0.24, 0.645, -0.185, LEATHER, 0.024)


for i in range(6):
    x = -1.55 + i * 1.02
    if i != 4:
        seat(x, 11.18, rnd.uniform(-0.12, 0.12))
    if i != 1:
        seat(x, 12.82, math.pi + rnd.uniform(-0.12, 0.12))
T = 0.75
for i in range(6):  # what everybody left behind
    x = -1.55 + i * 1.02
    for z, yaw in ((11.25, math.pi), (12.75, 0.0)):
        if rnd.random() < 0.8:
            paper(x + rnd.uniform(-0.1, 0.1), T + 0.0025 + i * 0.0002, z, yaw + rnd.uniform(-0.5, 0.5), "memo" if rnd.random() < 0.6 else "sketch")
        if rnd.random() < 0.6:
            with solid.at(x + 0.3, T, z + (0.2 if yaw else -0.2)):  # glass of water, one of them knocked over
                solid.lathe("metal", [(0, 0), (0.03, 0), (0.034, 0.11), (0.031, 0.11), (0.028, 0.01), (0, 0.01)], 12, STEEL)
monitor(3.0, T, 11.75, math.pi, 3, 0.7, 0.46)
keyboard(3.0, T, 11.42, math.pi)
for x, z, yaw, i in ((-0.5, 12.55, 0.1, 1), (1.6, 11.45, math.pi - 0.15, 5)):  # laptops
    with solid.at(x, T, z, yaw), glowing.at(x, T, z, yaw):
        solid.box("rubber", -0.17, 0, -0.02, 0.17, 0.018, 0.21, (0.03, 0.032, 0.035), 0.006)
        with solid.at(0, 0.018, -0.02, pitch=-0.25), glowing.at(0, 0.018, -0.02, pitch=-0.25):
            solid.box("rubber", -0.17, 0, -0.012, 0.17, 0.23, 0, (0.03, 0.032, 0.035), 0.005)
            glowing.card("screen", (0, 0.118, 0.0012), (0.155, 0, 0), (0, 0.10, 0), screen_uv(i))
# Bracket below the meeting button, which the game draws at (0, 0.9, 13.3).
solid.box("metal", -0.09, 0.66, 13.0, 0.09, 0.70, 13.34, GUN, 0.01)
with solid.at(0, 0.66, 13.3):
    solid.lathe("metal", [(0, 0), (0.10, 0), (0.12, 0.05), (0.12, 0.12), (0.28, 0.15), (0.28, 0.185), (0, 0.185)], 20, GUN)

# ---------------------------------------------------------------- wall of screens: x -1.5..3.5, y 1..2.8, z 21.7..21.9
solid.box("paint", -1.62, 0.0, 21.72, 3.62, 1.0, 22.0, LOWER, 0.012, "Z")
solid.box("metal", -1.66, 0.96, 21.68, 3.66, 1.01, 22.0, (0.30, 0.22, 0.12), 0.008, "Z")
solid.box("rubber", -1.5, 1.0, 21.715, 3.5, 2.8, 21.95, (0.010, 0.011, 0.012), 0.012)
for k, i in enumerate((6, 4, 3)):
    x = -0.68 + k * 1.68
    solid.box("metal", x - 0.82, 1.06, 21.702, x + 0.82, 2.74, 21.72, DARK, 0.008)
    glowing.card("screen", (x, 1.90, 21.7005), (-0.79, 0, 0), (0, 0.79, 0), screen_uv(i))
lamp_light(LIGHT_ON, "screens", (1, 1.9, 21.2), (4.6, 1.5), 16, (0.55, 0.85, 1.0), rot=(math.radians(-90), 0, 0))
letters = Model("GEO_letters", 8)
text(letters, "amber", "HỌP KHẨN: AI TRONG CHÚNG TA?", (1, 3.04, 21.755), 0.17, (-1, 0, 0))
solid.box("paint", -1.7, 2.84, 21.76, 3.7, 3.24, 22.0, RIB, 0.015, "Z")

# ---------------------------------------------------------------- partition: x -4.75..-2.25, z 16.35..16.65, 2.4 m high
solid.box("metal", -4.75, 0, 16.36, -2.25, 0.12, 16.64, DARK, 0.012)
solid.box("paint", -4.75, 0.12, 16.38, -2.25, 2.4, 16.62, RIB, 0.012)
for i in range(16):
    x = -4.70 + i * 0.1525
    solid.box("wood", x, 0.16, 16.35, x + 0.11, 2.36, 16.65, tuple(c * (0.85 + 0.3 * rnd.random()) for c in UPPER), 0.012, turn=True)

# ---------------------------------------------------------------- whiteboard at (-5.7, 1.2, 8), a station of the match
W_.box("metal", 6.35, 0.95, 0.03, 9.65, 2.55, 0.147, STEEL, 0.012)
W_.box("paint", 6.41, 1.01, 0.08, 9.59, 2.49, 0.150, (0.72, 0.74, 0.73), 0)
W_.box("metal", 6.6, 0.93, 0.05, 9.4, 0.96, 0.19, STEEL, 0.006)
INK, BLOOD = (0.02, 0.03, 0.06), (0.42, 0.015, 0.012)
for body, s, h, size, c in (("AI ĐÃ TẮT ĐIỆN?", 8.65, 2.30, 0.13, INK), ("1. Phòng máy chủ, 02:51", 8.7, 2.07, 0.085, INK), ("2. Tiếng cào trên trần", 8.75, 1.91, 0.085, INK), ("3. Thiếu một người", 8.85, 1.75, 0.085, INK),
                            ("ĐỪNG TIN AI", 7.4, 1.35, 0.15, BLOOD), ("7", 6.9, 2.1, 0.42, BLOOD)):
    text(solid, "rubber", body, W_.p(s, h, 0.1515), size, (0, 0, -1), c)
for (a, b), (c, d) in (((9.4, 1.66), (8.3, 1.66)), ((8.0, 1.22), (6.75, 1.25)), ((6.62, 1.82), (7.2, 1.80)), ((6.62, 1.82), (6.62, 2.40)), ((7.2, 1.80), (7.2, 2.40)), ((6.62, 2.40), (7.2, 2.40))):
    W_.rod("rubber", (a, b, 0.1515), (c, d, 0.1515), 0.007, 4, BLOOD, caps=False)
for i, c in enumerate((INK, BLOOD, (0.02, 0.16, 0.08))):
    W_.rod("rubber", (7.4 + i * 0.2, 0.972, 0.165), (7.53 + i * 0.2, 0.972, 0.175), 0.009, 8, c)
lamp_light(LIGHT_ON, "board", (-4.6, 3.1, 8), (1.6, 0.2), 14, (0.95, 0.95, 1.0))
# Framed plan and marks.
E_.box("wood", 10.9, 1.8, 0.03, 12.2, 2.9, 0.075, (0.42, 0.27, 0.12), 0.012)
E_.card(decals, "sign", 11.55, 2.35, 0.0775, 0.72, 0.99, SIGN["poster2"][0])
E_.card(decals, "sign", 15.9, 1.1, 0.066, 1.7, 0.86, SIGN["claws"][0])
for w, s in ((S_, -3.4), (S_, 5.6), (W_, 11.9), (W_, 20.8), (E_, 9.0), (E_, 16.4), (N_, -4.4), (N_, 6.4)):
    emergency_lamp(w, s, 3.24, 34)
lamp_light(LIGHT_OFF, "table", (1.6, 1.0, 11.6), (0.2,), 3, (1.0, 0.42, 0.1), kind="POINT")
security_camera(7.0, 4.0, -0.7, 3.1, 0.3)

finish((1.0, 1.9, 8.2), [letters])
