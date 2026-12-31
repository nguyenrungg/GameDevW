"""Canteen of the office map (x 30..48, z 3..22): the only warm room of the building, left in the middle of a meal.

Run it like lab.py. Rules for geometry near players are the same as in lab.py.
"""
import os

ROOM = "canteen"
X0, X1, Z0, Z1, H = 30.3, 47.85, 3.15, 22.0, 4.0
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, "room.py"), encoding="utf-8").read())
VIEWS = (((34, 2.0, 4.2), (40, 1.2, 20), True), ((46.5, 1.9, 13), (32, 1.1, 18), True), ((34, 2.0, 4.2), (40, 1.2, 20), False))
LOWER, UPPER, ACCENT, PANEL = (0.10, 0.17, 0.15), (0.42, 0.27, 0.15), (0.58, 0.30, 0.05), "wood"
CREAM, PINE = (0.62, 0.56, 0.44), (0.46, 0.29, 0.15)

# ---------------------------------------------------------------- walls
for side, a, b, kinds in (("S", X0, 32.28, ["plain"]), ("S", 35.72, 43.28, ["plain", "poster1", "vent", "plain"]), ("S", 45.72, X1, ["exit"]),
                          ("N", X0, X1, ["plain", "vent", "plain", "plain", "vent", "plain", "pipes"]),
                          ("W", Z0, 11.03, ["plain", "poster3", "plain", "vent"]), ("W", 13.97, Z1, ["plain", "vent", "plain", "plain"]),
                          ("E", Z0, 15.53, ["vent", "plain", "plain", "plain", "poster2", "plain"]), ("E", 18.47, Z1, ["plain", "vent"])):
    wall(side, a, b, kinds, tall=False)
passages([("S", 34, 3, "hall"), ("S", 44.5, 2, "hall"), ("W", 12.5, 2.5, "server"), ("E", 17, 2.5, "security")], [])
S_, N_, W_, E_ = Wall("S"), Wall("N"), Wall("W"), Wall("E")
switch_box(S_, 37)

# ---------------------------------------------------------------- floor: worn chequered tiles, steel in the kitchen
for ix in range(22):
    for iz in range(24):
        sx, sz = (X1 - X0) / 22, (Z1 - Z0) / 24
        x0, z0 = X0 + ix * sx, Z0 + iz * sz
        k = rnd.uniform(0.85, 1.1)
        kitchen = z0 > 19.0
        c = (0.36, 0.38, 0.38) if kitchen else (0.50, 0.45, 0.35) if (ix + iz) % 2 else (0.13, 0.20, 0.18)
        g = rnd.randrange(4)
        uv = [(0, 0), (1, 0), (1, 1), (0, 1)]
        solid.face([solid.vert((x, 0.012, z), (0, 1, 0), uv[(i + g) % 4], tuple(q * k for q in c))
                    for i, (x, z) in enumerate(((x0 + 0.004, z0 + 0.004), (x0 + sx - 0.004, z0 + 0.004), (x0 + sx - 0.004, z0 + sz - 0.004), (x0 + 0.004, z0 + sz - 0.004)))], "floor")
solid.box("rubber", X0, 0.0, Z0, X1, 0.0105, Z1, (0.05, 0.05, 0.045), 0, "xXyzZ")
for x, z, w_, d_, yaw in ((39.4, 10.0, 2.4, 1.1, 0.8), (44.0, 16.6, 2.0, 1.0, 2.0), (33.0, 16.8, 2.2, 1.1, 0.2)):
    decals.card("sign", (x, 0.0190, z), (math.cos(yaw) * w_ / 2, 0, -math.sin(yaw) * w_ / 2), (-math.sin(yaw) * d_ / 2, 0, -math.cos(yaw) * d_ / 2), SIGN["stain"][0])
for i in range(8):
    paper(rnd.uniform(32, 46.5), 0.0200 + i * 0.0001, rnd.uniform(4.5, 17.5), rnd.random() * 6.3, "memo")

# ---------------------------------------------------------------- ceiling: dark, wooden slats above the tables, ducts to the kitchen
slab_ceiling((0.17, 0.17, 0.17), (6.3, 11.0, 16.6), 0.28)
for cx in (35.5, 42.0):
    for i in range(15):
        z = 5.2 + i * 0.85
        solid.box("wood", cx - 1.9, 3.42, z - 0.05, cx + 1.9, 3.58, z + 0.05, tuple(c * rnd.uniform(0.85, 1.15) for c in PINE), 0.008)
    for x in (cx - 1.5, cx + 1.5):
        solid.box("metal", x - 0.03, 3.58, 5.0, x + 0.03, 3.64, 17.3, DARK, 0.005)
solid.pipe("metal", [(31.4, 3.66, Z0), (31.4, 3.66, 20.6), (X1, 3.66, 20.6)], 0.24, 14, (0.42, 0.44, 0.46), flange=1.9, bend=0.5)
for x in (35.5, 42.0):
    for z in (6.7, 8.3, 13.7, 15.3):
        if (x, z) != (42.0, 15.3):
            pendant(x, 2.62, z, 62)
broken_lamp(42.0, 2.9, 15.6, 1.2, 0.5)
for x in (34.8, 38.2, 41.6):
    strip_lamp(x, 3.2, 20.2, 52, 0, 0.78)
for x, z in ((46.0, 6.0), (46.2, 14.6), (32.3, 10.8)):
    pendant(x, 3.0, z, 60, (1.0, 0.86, 0.68), 0.18)

# ---------------------------------------------------------------- tables, 3 x 0.75 x 1 m, with stools that stay below the top
def stool(x, z):
    with solid.at(x, 0, z):
        solid.lathe("metal", [(0, 0.0), (0.16, 0.0), (0.16, 0.02), (0.03, 0.04), (0.03, 0.40)], 14, GUN)
        solid.lathe("rubber", [(0.15, 0.40), (0.165, 0.42), (0.165, 0.45), (0.14, 0.47), (0, 0.47)], 16, (0.30, 0.05, 0.03))


def tray(x, y, z, yaw):
    with solid.at(x, y, z, yaw):
        solid.box("rubber", -0.2, 0, -0.14, 0.2, 0.014, 0.14, (0.10, 0.19, 0.17), 0.006)
        solid.lathe("paint", [(0, 0.014), (0.05, 0.014), (0.095, 0.03), (0.09, 0.034), (0, 0.022)], 18, WHITE)
        solid.box("paint", 0.12, 0.014, -0.1, 0.17, 0.05, -0.04, (0.55, 0.16, 0.04), 0.008)
        solid.rod("metal", (-0.14, 0.018, -0.09), (-0.14, 0.018, 0.09), 0.005, 5, STEEL)


def cup(x, y, z, fallen=False):
    with solid.at(x, y + (0.036 if fallen else 0), z, rnd.random() * 6, roll=math.pi / 2 if fallen else 0):
        solid.lathe("paint", [(0, 0), (0.028, 0), (0.036, 0.09), (0.032, 0.09), (0.026, 0.01), (0, 0.01)], 12, (0.60, 0.58, 0.52))


for tx in (35.5, 42.0):
    for tz in (7.5, 14.5):
        solid.box("wood", tx - 1.5, 0.70, tz - 0.5, tx + 1.5, 0.75, tz + 0.5, tuple(c * rnd.uniform(0.9, 1.1) for c in PINE), 0.014)
        solid.box("metal", tx - 1.44, 0.66, tz - 0.44, tx + 1.44, 0.70, tz + 0.44, GUN, 0.006)
        for s in (-1.1, 1.1):
            solid.box("metal", tx + s - 0.04, 0.05, tz - 0.05, tx + s + 0.04, 0.67, tz + 0.05, GUN, 0.01)
            solid.box("metal", tx + s - 0.05, 0, tz - 0.4, tx + s + 0.05, 0.05, tz + 0.4, GUN, 0.012)
        for i in range(4):
            x = tx - 1.05 + i * 0.7
            for s in (-1, 1):
                if rnd.random() < 0.85:
                    stool(x, tz + s * 0.31)
                if rnd.random() < 0.55:
                    tray(x, 0.75, tz + s * 0.29, (0 if s < 0 else math.pi) + rnd.uniform(-0.3, 0.3))
                elif rnd.random() < 0.6:
                    cup(x + 0.1, 0.75, tz + s * 0.25, rnd.random() < 0.35)
        paper(tx + 0.2, 0.7525, tz + 0.02, 0.4, "memo")

# ---------------------------------------------------------------- pillars, 0.8 m square
for px in (38.8, 45.0):
    solid.box("concrete", px - 0.38, 0, 10.62, px + 0.38, H, 11.38, (0.40, 0.41, 0.42), 0.03)
    solid.box("wood", px - 0.4, 0.12, 10.6, px + 0.4, 2.2, 11.4, tuple(c * 0.9 for c in UPPER), 0.02)
    solid.box("metal", px - 0.4, 0, 10.6, px + 0.4, 0.12, 11.4, DARK, 0.02)
    solid.box("metal", px - 0.41, 2.2, 10.59, px + 0.41, 2.27, 11.41, GUN, 0.012)
    for s in (-1, 1):
        decals.card("sign", (px, 1.5, 11 + s * 0.402), (s * 0.36, 0, 0), (0, 0.495, 0), SIGN["poster1" if px < 40 else "poster3"][0])

# ---------------------------------------------------------------- serving counter: x 33.5..42.5, z 18.35..19.25, 1.1 m high
solid.box("rubber", 33.56, 0, 18.43, 42.44, 0.1, 19.2, (0.012, 0.012, 0.014), 0.005)
for i in range(9):
    solid.box("wood", 33.52 + i, 0.1, 18.38, 34.48 + i, 0.98, 18.5, tuple(c * rnd.uniform(0.85, 1.15) for c in UPPER), 0.01)
    solid.box("metal", 33.52 + i, 0.1, 18.5, 34.48 + i, 1.0, 19.22, (0.42, 0.44, 0.46), 0.01)
solid.box("metal", 33.5, 1.0, 18.35, 42.5, 1.1, 19.25, STEEL, 0.02)
for s in (-0.12, 0.0):  # tray rail stays inside of the collision box
    solid.rod("metal", (33.6, 0.93, 18.36), (42.4, 0.93, 18.36), 0.012, 8, STEEL)
for i in range(5):  # food wells
    x = 34.3 + i * 0.95
    solid.box("rubber", x - 0.38, 1.098, 18.5, x + 0.38, 1.104, 19.05, (0.02, 0.02, 0.022), 0.003)
    solid.box("paint", x - 0.33, 1.10, 18.54, x + 0.33, 1.115, 19.01, ((0.42, 0.18, 0.04), (0.30, 0.33, 0.08), (0.50, 0.44, 0.30), (0.10, 0.10, 0.09), (0.45, 0.08, 0.03))[i], 0.01)
for x in (33.8, 38.7):  # sneeze guard with a warm lamp below it
    solid.rod("metal", (x, 1.1, 18.75), (x, 1.62, 18.75), 0.014, 8, STEEL)
solid.box("metal", 33.75, 1.60, 18.55, 38.75, 1.66, 18.95, GUN, 0.012)
glowing.card("amber", (36.25, 1.598, 18.75), (2.4, 0, 0), (0, 0, 0.05))
lamp_light(LIGHT_ON, "food", (36.25, 1.57, 18.75), (4.6, 0.2), 16, (1.0, 0.50, 0.18))
# Till below the station at (40, 1.4, 18.8).
solid.box("rubber", 39.76, 1.1, 18.6, 40.24, 1.18, 19.05, (0.03, 0.032, 0.035), 0.012)
with solid.at(40, 1.17, 18.95, math.pi, pitch=-0.3), glowing.at(40, 1.17, 18.95, math.pi, pitch=-0.3):
    solid.box("rubber", -0.17, 0, -0.02, 0.17, 0.24, 0.015, (0.02, 0.021, 0.023), 0.01)
    glowing.card("screen", (0, 0.12, 0.0165), (0.15, 0, 0), (0, 0.10, 0), screen_uv(5))
for i in range(6):
    cup(41.1 + (i % 3) * 0.1, 1.1, 18.7 + (i // 3) * 0.1)

# ---------------------------------------------------------------- kitchen: shelves at x 34..38, stove and sink against the wall stay flat
for x in (34.05, 35.35, 36.65, 37.95):
    for z in (21.2, 21.88):
        solid.box("metal", x - 0.03, 0, z - 0.03, x + 0.03, 2.2, z + 0.03, GUN, 0.006)
for y in (0.16, 0.72, 1.28, 1.84):
    solid.box("metal", 34.0, y, 21.16, 38.0, y + 0.03, 21.92, STEEL, 0.008)
    x = 34.2
    while x < 37.75:
        r_, h = rnd.uniform(0.09, 0.17), rnd.uniform(0.14, 0.38)
        if rnd.random() < 0.55:
            with solid.at(x + r_, y + 0.03, 21.5 + rnd.uniform(-0.06, 0.06)):
                solid.lathe("metal", [(0, 0), (r_, 0), (r_, h), (r_ * 1.05, h), (r_ * 1.05, h + 0.02), (0.02, h + 0.05), (0, h + 0.07)], 16, rnd.choice((STEEL, GUN, COPPER)))
        else:
            solid.box("paint", x, y + 0.03, 21.3, x + 2 * r_, y + 0.03 + h, 21.75, rnd.choice(((0.45, 0.30, 0.14), (0.50, 0.47, 0.38), (0.12, 0.20, 0.17), (0.42, 0.06, 0.03))), 0.012)
        x += 2 * r_ + rnd.uniform(0.04, 0.16)
solid.box("rubber", 34.0, 2.19, 21.16, 38.0, 2.2, 21.92, (0.02, 0.02, 0.02), 0.002)
N_.box("metal", 39.4, 0.9, 0.0, 42.6, 0.95, 0.16, STEEL, 0.01)  # shelf with hooks
for i in range(7):
    s = 39.7 + i * 0.42
    N_.rod("metal", (s, 1.85, 0.03), (s, 1.85, 0.12), 0.008, 6, STEEL)
    with solid.at(*N_.p(s, 1.52, 0.115), pitch=math.pi / 2):
        solid.lathe("metal", [(0, 0), (0.10 + 0.015 * (i % 3), 0), (0.115 + 0.015 * (i % 3), 0.03), (0.10, 0.01), (0, 0.01)], 16, (GUN, COPPER, STEEL)[i % 3])
    N_.box("metal", s - 0.01, 1.62, 0.10, s + 0.01, 1.86, 0.115, GUN, 0.003)

# ---------------------------------------------------------------- vending machines: x 46.95..47.85, z 7.5..9.7, 2 m high. Station at (46.75, 1.2, 8.6)
for k, (z0, tint, mat) in enumerate(((7.52, (0.36, 0.03, 0.02), "amber"), (8.63, (0.02, 0.12, 0.22), "teal"))):
    z1 = z0 + 1.05
    solid.box("paint", 46.99, 0.04, z0, 47.85, 2.0, z1, tint, 0.03, "X")
    solid.box("rubber", 47.02, 0, z0 + 0.04, 47.8, 0.05, z1 - 0.04, (0.012, 0.012, 0.014), 0.004)
    solid.box("rubber", 46.97, 0.62, z0 + 0.08, 47.0, 1.72, z0 + 0.76, (0.006, 0.006, 0.008), 0.004)
    glowing.box(mat, 46.965, 1.78, z0 + 0.08, 46.995, 1.93, z1 - 0.08, bevel=0)
    for r_ in range(4):
        for q in range(5):
            if rnd.random() < 0.8:
                solid.box("paint", 46.955, 0.72 + r_ * 0.25, z0 + 0.13 + q * 0.12, 46.985, 0.88 + r_ * 0.25, z0 + 0.20 + q * 0.12, rnd.choice((ORANGE, RED, YELLOW, WHITE, (0.03, 0.25, 0.20))), 0.008)
        glowing.card("led", (46.953, 0.70 + r_ * 0.25, z0 + 0.42), (0, 0, -0.32), (0, 0.004, 0))
    solid.box("metal", 46.955, 1.0, z0 + 0.84, 46.985, 1.5, z1 - 0.06, STEEL, 0.006)
    glowing.card("screen", (46.952, 1.42, z0 + 0.915), (0, 0, -0.06), (0, 0.05, 0), screen_uv(2))
    solid.box("rubber", 46.96, 0.2, z0 + 0.1, 46.99, 0.42, z0 + 0.74, (0.01, 0.01, 0.012), 0.006)
    lamp_light(LIGHT_ON, "vending", (46.6, 1.5, z0 + 0.5), (0.3,), 5, (1.0, 0.4, 0.15) if k == 0 else (0.2, 0.9, 0.8), kind="POINT")

# ---------------------------------------------------------------- board above the counter
letters = Model("GEO_letters", 8)
solid.box("wood", 33.6, 2.75, 19.12, 42.4, 3.32, 19.2, tuple(c * 0.5 for c in UPPER), 0.015)
for x in (34.0, 38.0, 42.0):
    solid.rod("metal", (x, 3.3, 19.16), (x, H, 19.16), 0.012, 6, GUN, caps=False)
text(letters, "amber", "THỰC ĐƠN HÔM NAY", (35.8, 3.04, 19.115), 0.20, (-1, 0, 0))
text(solid, "paint", "Cơm rang  ·  Phở bò  ·  Cà phê đen", (39.9, 3.04, 19.116), 0.13, (-1, 0, 0), WHITE)
text(solid, "paint", "ĐỪNG ĂN MỘT MÌNH", W_.p(16.3, 2.3, 0.062), 0.16, (0, 0, -1), (0.42, 0.015, 0.012))

for w, s in ((S_, 41.4), (S_, 31.3), (N_, 32.6), (N_, 45.6), (W_, 9.8), (W_, 18.4), (E_, 6.4), (E_, 13.2)):
    emergency_lamp(w, s, 3.24, 34)

finish((39.0, 1.9, 12.6), [letters])
