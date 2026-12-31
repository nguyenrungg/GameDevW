"""Security room of the office map (x 48..62, z 9..22): screens on every side, and a thick window onto what they were guarding.

Run it like lab.py. Rules for geometry near players are the same as in lab.py.
"""
import os

ROOM = "security"
X0, X1, Z0, Z1, H = 48.15, 62.0, 9.15, 22.0, 4.0
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, "room.py"), encoding="utf-8").read())
VIEWS = (((49.2, 2.0, 18.5), (60, 1.2, 12), True), ((58, 2.0, 20.5), (52, 1.2, 9), True), ((49.2, 2.0, 18.5), (60, 1.2, 12), False))
LOWER, UPPER, ACCENT = (0.06, 0.085, 0.13), (0.22, 0.26, 0.31), (0.02, 0.16, 0.34)

# ---------------------------------------------------------------- walls
wall("W", Z0, 15.53, ["plain", "poster2", "plain"], tall=False)
wall("W", 18.47, Z1, ["vent", "plain"], tall=False)
wall("N", X0, 52.4, [4, 6, "plain"], tall=False)
wall("N", 52.4, 55.6, ["plain"], tall=False)
wall("N", 55.6, X1, [3, 0, "vent", "plain"], tall=False)
wall("E", Z0, Z1, ["plain", "vent", "plain", "plain", "vent", "plain"], tall=False)
wall("S", X0, 49.8, ["plain"], tall=False)
wall("S", 55.2, 57.03, ["plain"], tall=False)
wall("S", 59.97, X1, ["contain"], tall=False)
pane("S", 50, 55, 1.0, 2.8, True)
passages([("W", 17, 2.5, "canteen"), ("S", 58.5, 2.5, "containment")], [])
S_, N_, W_, E_ = Wall("S"), Wall("N"), Wall("W"), Wall("E")
switch_box(W_, 14.4)
switch_box(S_, 56.2)
for coll, p, c in ((LIGHT_ON, 26, (1.0, 0.36, 0.22)), (LIGHT_OFF, 9, (1.0, 0.14, 0.06))):
    lamp_light(coll, "cell", (52.5, 2.2, 7.4), (1.0,), p, c, kind="POINT")

# ---------------------------------------------------------------- floor: carpet squares, a bare strip before the gate
floor_tiles(14, 13, lambda x, z: tuple(c * rnd.uniform(0.8, 1.15) for c in ((0.07, 0.09, 0.13) if (int(x) + int(z)) % 2 else (0.10, 0.12, 0.16))), "carpet", 2.0)
solid.box("tread", 57.0, 0, 9.15, 60.0, 0.0175, 11.4, (0.5, 0.5, 0.5), 0.004, "y")
for x in (57.1, 59.9):
    decals.card("decal", (x, 0.0188, 10.3), (0, 0, -1.1), (-0.08, 0, 0), (0, 0.88, 2.4, 0.998))
decals.card("decal", (58.5, 0.0188, 11.35), (1.4, 0, 0), (0, 0, -0.08), (0, 0.88, 3, 0.998))
decals.card("sign", (58.4, 0.0196, 10.4), (0.9, 0, 0.1), (0.07, 0, -0.62), SIGN["claws"][0])
for x, z, a, k in ((52.6, 12.2, 0.7, "memo"), (56.0, 18.4, 2.1, "sketch"), (50.4, 14.2, 4.0, "memo"), (57.4, 14.0, 1.0, "memo")):
    paper(x, 0.0200, z, a, k)

# ---------------------------------------------------------------- ceiling: dark grid with a few cold panels
slab_ceiling((0.10, 0.11, 0.13), (12.2, 15.4, 18.6), 0.24)
for x in range(49, 62, 2):
    solid.box("metal", x - 0.02, 3.70, Z0, x + 0.02, 3.76, Z1, DARK, 0.004)
for x, z in ((51.5, 13.8), (57.0, 13.8), (54.2, 17.0), (50.8, 20.2), (59.0, 19.9)):
    solid.box("metal", x - 0.65, 3.55, z - 0.34, x + 0.65, 3.70, z + 0.34, GUN, 0.015)
    glowing.card("lamp", (x, 3.549, z), (0.58, 0, 0), (0, 0, 0.27))
    lamp_light(LIGHT_ON, "panel", (x, 3.53, z), (1.1, 0.5), 62, (0.74, 0.88, 1.0))
    socket(f"lamp_{x}_{z}", (x, 3.52, z), fx="lamp")
solid.pipe("metal", [(49.0, 3.62, Z0), (49.0, 3.62, Z1)], 0.15, 12, (0.40, 0.42, 0.45), flange=1.9)

# ---------------------------------------------------------------- console below the window: x 50..55, z 9.15..9.95, 0.9 m high. Station at (51, 1.2, 9.6)
solid.box("rubber", 50.06, 0, 9.2, 54.94, 0.09, 9.86, (0.012, 0.012, 0.014), 0.005)
solid.box("paint", 50.02, 0.09, 9.16, 54.98, 0.84, 9.90, (0.10, 0.12, 0.15), 0.015)
solid.box("metal", 50.0, 0.84, 9.16, 55.0, 0.9, 9.95, (0.34, 0.36, 0.39), 0.012)
for i in range(5):
    solid.box("paint", 50.08 + i * 0.98, 0.15, 9.90, 50.98 + i * 0.98, 0.78, 9.925, LOWER, 0.01)
    solid.rod("metal", (50.4 + i * 0.98, 0.70, 9.94), (50.66 + i * 0.98, 0.70, 9.94), 0.009, 6, STEEL)
with solid.at(51, 0.9, 9.5), glowing.at(51, 0.9, 9.5), decals.at(51, 0.9, 9.5):  # controls of the gates
    solid.box("paint", -0.55, 0, -0.25, 0.55, 0.05, 0.3, RIB, 0.012)
    for i in range(3):
        x = -0.36 + i * 0.36
        solid.rod("metal", (x, 0.04, 0.12), (x, 0.07, 0.12), 0.062, 16, GUN)
        glowing.rod("emergency" if i else "amber", (x, 0.06, 0.12), (x, 0.09, 0.12), 0.045, 16)
        solid.box("rubber", x - 0.03, 0.05, -0.17, x + 0.03, 0.056, 0.02, (0.006, 0.006, 0.007), 0)
        solid.rod("paint", (x, 0.05, -0.08), (x, 0.17, -0.12), 0.014, 8, RED)
    decals.card("decal", (0, 0.0525, 0.245), (0.5, 0, 0), (0, 0, -0.03), (0, 0.88, 3, 0.998))
for x, i in ((52.3, 6), (53.2, 2), (54.1, 4)):
    with solid.at(x, 0.9, 9.42, 0, pitch=-0.75), glowing.at(x, 0.9, 9.42, 0, pitch=-0.75):
        solid.box("rubber", -0.38, 0, -0.03, 0.38, 0.34, 0.0, (0.016, 0.017, 0.019), 0.01)
        glowing.card("screen", (0, 0.17, 0.0015), (0.35, 0, 0), (0, 0.15, 0), screen_uv(i))
    keyboard(x, 0.9, 9.78, math.pi)
for x, k in ((54.75, 0), (51.75, 1)):
    with solid.at(x, 0.9, 9.72):
        solid.lathe("paint", [(0, 0), (0.036, 0), (0.042, 0.09), (0.036, 0.09), (0.03, 0.01), (0, 0.01)], 14, (WHITE, (0.35, 0.05, 0.03))[k])

# ---------------------------------------------------------------- bank of screens around the monitor of the match at (54, 2.05, 21.8)
for s, h, i in ((52.95, 2.62, 3), (52.95, 1.96, 6), (55.05, 2.62, 2), (55.05, 1.96, 7)):
    N_.box("rubber", s - 0.46, h - 0.29, 0.03, s + 0.46, h + 0.29, 0.10, (0.012, 0.013, 0.015), 0.012)
    N_.card(glowing, "screen", s, h, 0.1015, 0.86, 0.52, screen_uv(i))
lamp_light(LIGHT_ON, "screens", (54, 2.1, 21.2), (3.6, 1.0), 12, (0.45, 0.75, 1.0), rot=(math.radians(-90), 0, 0))
letters = Model("GEO_letters", 8)
text(letters, "cyan" if "cyan" in M else "teal", "TRUNG TÂM GIÁM SÁT", N_.p(54, 3.36, 0.11), 0.2, (-1, 0, 0))
N_.box("paint", 52.3, 3.22, 0.02, 55.7, 3.5, 0.105, RIB, 0.012)

# ---------------------------------------------------------------- table with a plan of the building: (54, 16), 2.4 x 0.75 x 1.2 m
solid.box("metal", 52.8, 0.69, 15.4, 55.2, 0.75, 16.6, (0.30, 0.32, 0.35), 0.012)
solid.box("paint", 53.0, 0.06, 15.6, 55.0, 0.69, 16.4, RIB, 0.02)
solid.box("metal", 52.9, 0, 15.5, 55.1, 0.06, 16.5, DARK, 0.012)
glowing.card("teal", (54, 0.7515, 15.44), (1.15, 0, 0), (0, 0, -0.008))
glowing.card("teal", (54, 0.7515, 16.56), (1.15, 0, 0), (0, 0, -0.008))
solid.box("rubber", 52.95, 0.748, 15.52, 55.05, 0.7525, 16.48, (0.012, 0.03, 0.045), 0.002)
for x0, z0, x1, z1 in ((-1.0, -0.4, -0.62, -0.05), (-0.58, -0.4, -0.3, -0.05), (-0.26, -0.4, 0.2, -0.05), (-1.0, 0.05, -0.5, 0.4), (-0.46, 0.05, -0.2, 0.4), (-0.16, 0.05, 0.2, 0.4), (0.25, -0.4, 0.6, -0.05), (0.25, 0.05, 0.6, 0.4), (0.66, -0.4, 0.95, -0.2), (0.66, -0.16, 0.95, 0.2)):
    for a, b, c, d in ((x0, z0, x1, z0), (x0, z1, x1, z1), (x0, z0, x0, z1), (x1, z0, x1, z1)):
        hot = x0 == 0.66 and z0 == -0.16
        glowing.box("emergency" if hot else "teal", 54 - max(a, c) - 0.003, 0.7535, 16 + min(b, d) - 0.003, 54 - min(a, c) + 0.003, 0.7545, 16 + max(b, d) + 0.003, bevel=0, skip="xXyzZ")
lamp_light(LIGHT_ON, "plan", (54, 0.95, 16), (0.4,), 5, (0.15, 0.85, 0.75), kind="POINT")
paper(54.7, 0.7535, 16.2, 0.5, "sketch")
with solid.at(53.3, 0.753, 15.8, 0.6):
    solid.box("rubber", -0.035, 0, -0.09, 0.035, 0.035, 0.09, (0.02, 0.022, 0.025), 0.01)
    solid.rod("rubber", (0.02, 0.02, 0.09), (0.02, 0.02, 0.2), 0.008, 6, (0.02, 0.02, 0.02))

# ---------------------------------------------------------------- servers of the cameras: x 61.05..61.95, z 13.5..17.5, 2.3 m high. Station at (60.85, 1.3, 15.5)
with solid.at(61.5, 0, 15.5), glowing.at(61.5, 0, 15.5):
    for i in range(5):
        a = -2.0 + i * 0.8
        solid.box("paint", -0.42, 0.06, a + 0.005, 0.45, 2.3, a + 0.795, (0.04, 0.048, 0.06), 0.014)
        for s in (a + 0.02, a + 0.74):
            solid.box("metal", -0.45, 0.08, s, -0.41, 2.27, s + 0.04, DARK, 0.006)
        y = 0.16
        while y < 2.1:
            h = rnd.choice((0.09, 0.09, 0.18, 0.27))
            solid.box("rubber" if rnd.random() < 0.6 else "metal", -0.44, y, a + 0.07, -0.415, y + h - 0.012, a + 0.73, rnd.choice(((0.03, 0.034, 0.04), (0.09, 0.095, 0.10), (0.05, 0.055, 0.06))), 0.003)
            for q in range(rnd.randrange(1, 6)):
                glowing.card("led" if rnd.random() < 0.8 else "amber", (-0.4415, y + h / 2, a + 0.14 + q * 0.05), (0, 0, 0.009), (0, 0.009, 0))
            y += h
    solid.box("rubber", -0.4, 0, -1.96, 0.42, 0.07, 1.96, (0.01, 0.01, 0.012), 0.004)
    solid.box("rubber", -0.448, 1.08, -0.3, -0.42, 1.52, 0.3, (0.02, 0.021, 0.023), 0.01)
    glowing.card("screen", (-0.4495, 1.30, 0), (0, 0, 0.27), (0, 0.19, 0), screen_uv(1))
for i in range(6):
    solid.pipe("rubber", [(61.6, 2.28, 14.2 + i * 0.1), (61.6, 3.0, 14.2 + i * 0.1), (61.9, 3.5, 14.6 + i * 0.1), (61.9, 3.98, 14.6 + i * 0.1)], 0.02, 6, [(0.012, 0.012, 0.014), (0.02, 0.05, 0.09), (0.10, 0.012, 0.01)][i % 3], bend=0.2)

# ---------------------------------------------------------------- lockers, flat against the wall, and what somebody wrote last
for i in range(4):
    s = 18.9 + i * 0.62
    E_.box("paint", s, 0.1, 0, s + 0.6, 1.4, 0.12, tuple(c * rnd.uniform(1.0, 1.4) for c in LOWER), 0.012)
    E_.rod("metal", (s + 0.5, 0.7, 0.13), (s + 0.5, 0.9, 0.13), 0.009, 6, STEEL)
    for k in range(3):
        E_.box("rubber", s + 0.15, 1.15 + k * 0.05, 0.119, s + 0.45, 1.17 + k * 0.05, 0.123, (0.006, 0.006, 0.007), 0)
text(solid, "paint", "NÓ NHÌN THẤY TA", S_.p(52.5, 3.2, 0.054), 0.2, (1, 0, 0), (0.42, 0.015, 0.012))
crate(49.2, 20.9, 1.2, 1.1, 1.2, (0.05, 0.09, 0.15))
for w, s in ((W_, 11.0), (W_, 20.6), (E_, 12.0), (N_, 50.4), (N_, 59.6)):
    emergency_lamp(w, s, 3.24, 34)

finish((54.6, 1.8, 13.4), [letters])
