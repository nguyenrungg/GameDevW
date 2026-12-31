"""Weapons, items and the marks of the professions. One mesh each, with the materials of the kit.

Weapons lie along +Z with the grip at the origin. Items stand around the origin. The marks of a profession are placed on the
player model in its rest pose; which bone carries them is stored in `extras`.
"""
import os

ROOM = "props"
X0, X1, Z0, Z1, H = 0, 1, 0, 1, 3
HERE = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(HERE, "room.py"), encoding="utf-8").read())
BLADE, GRIP, BLUE, GREEN = (0.72, 0.75, 0.78), (0.03, 0.03, 0.034), (0.03, 0.12, 0.42), (0.10, 0.17, 0.05)
PI = math.pi
done = []


def prop(name, bone=None):
    m = Model("GEO_" + name, len(done) + 3)
    done.append((m, bone))
    return m


def blade(m, w, t, z0, z1, tip, tint=BLADE, back=0.6):
    """Blade with its edge down: `w` high, `t` thick, straight up to `tip`, then pointed."""
    for x in (-1, 1):
        a, b, c, d = (0, w * back, z0), (0, -w * (1 - back), z0), (0, -w * (1 - back), tip), (0, w * back, z1)
        mid = [(x * t / 2, w * back * 0.55, z) for z in (z0, tip, z1 - (z1 - tip) * 0.25)]
        n = Vector((x, -0.35, 0)).normalized()
        m.face([m.vert(p, n, (p[2] * 1.5, p[1] * 1.5), tint) for p in (b, c, mid[1], mid[0])], "metal")
        m.face([m.vert(p, n, (p[2] * 1.5, p[1] * 1.5), tint) for p in (c, d, mid[2])], "metal")
        m.face([m.vert(p, n, (p[2] * 1.5, p[1] * 1.5), tint) for p in (c, mid[2], mid[1])], "metal")
        n = Vector((x, 0.5, 0)).normalized()
        m.face([m.vert(p, n, (p[2] * 1.5, p[1] * 1.5), GUN) for p in (mid[0], mid[2], d, a)], "metal")


def grip(m, z0, z1, r=0.017, tint=GRIP):
    m.rod("rubber", (0, 0, z0), (0, 0, z1), r, 8, tint)
    n = max(2, int((z1 - z0) / 0.03))
    for i in range(n):
        z = z0 + (z1 - z0) * (i + 0.5) / n
        m.rod("rubber", (0, 0, z - 0.005), (0, 0, z + 0.005), r + 0.003, 8, tint)


# ---------------------------------------------------------------- weapons
k = prop("knife")
grip(k, -0.065, 0.055)
k.rod("metal", (0, 0, -0.08), (0, 0, -0.065), 0.019, 8, STEEL)
k.box("metal", -0.012, -0.036, 0.055, 0.012, 0.030, 0.067, GUN, 0.004)
blade(k, 0.042, 0.007, 0.067, 0.31, 0.235)
for z in (0.09, 0.11, 0.13):
    k.box("metal", -0.0045, 0.018, z, 0.0045, 0.029, z + 0.008, GUN, 0.001)

# A maintenance blade: the arm of a paper cutter on a wrapped handle.
k = prop("sword")
grip(k, -0.13, 0.11, 0.0175)
k.rod("metal", (0, 0, -0.165), (0, 0, -0.13), 0.024, 8, ORANGE)
k.box("metal", -0.022, -0.070, 0.11, 0.022, 0.060, 0.135, GUN, 0.006)
k.box("paint", -0.018, -0.030, 0.135, 0.018, 0.034, 0.20, ORANGE, 0.006)
blade(k, 0.062, 0.011, 0.16, 0.86, 0.74)
for z in (0.26, 0.40, 0.54):
    k.box("metal", -0.0068, 0.004, z, 0.0068, 0.016, z + 0.07, DARK, 0.002)

k = prop("axe")
grip(k, -0.15, 0.12, 0.019)
k.rod("paint", (0, 0, 0.12), (0, 0, 0.62), 0.0165, 8, RED)
k.box("metal", -0.024, -0.045, 0.515, 0.024, 0.045, 0.605, RED, 0.007)
for x in (-1, 1):
    n = Vector((x, -0.12, 0)).normalized()
    k.face([k.vert(p, n, (p[2] * 2, p[1] * 2), RED) for p in ((x * 0.022, -0.04, 0.525), (x * 0.022, -0.04, 0.595), (x * 0.010, -0.125, 0.630), (x * 0.010, -0.125, 0.490))], "paint")
    k.face([k.vert(p, n, (p[2] * 2, p[1] * 2), BLADE) for p in ((x * 0.010, -0.125, 0.490), (x * 0.010, -0.125, 0.630), (0, -0.168, 0.650), (0, -0.168, 0.470))], "metal")
for z, s in ((0.49, -1), (0.63, 1)):
    k.face([k.vert(p, (0, 0, s), (p[0], p[1]), RED) for p in ((-0.022, -0.04, 0.56 + s * 0.035), (0.022, -0.04, 0.56 + s * 0.035), (0.010, -0.125, z), (-0.010, -0.125, z))], "paint")
    k.face([k.vert(p, (0, 0, s), (p[0], p[1]), BLADE) for p in ((-0.010, -0.125, z), (0.010, -0.125, z), (0, -0.168, z + s * 0.02))], "metal")
k.rod("metal", (0, 0.04, 0.56), (0, 0.135, 0.56), 0.020, 8, BLADE, r2=0.002)

k = prop("gun")
k.box("rubber", -0.017, -0.085, -0.030, 0.017, 0.030, 0.022, GRIP, 0.008)
k.box("paint", -0.026, 0.030, -0.120, 0.026, 0.095, 0.230, DARK, 0.008)
k.box("paint", -0.021, 0.040, 0.230, 0.021, 0.085, 0.330, LOWER, 0.008)
k.rod("metal", (0, 0.066, 0.330), (0, 0.066, 0.415), 0.011, 10, GUN)
k.rod("metal", (0, 0.066, 0.385), (0, 0.066, 0.430), 0.0165, 10, DARK)
k.box("metal", -0.019, -0.075, 0.085, 0.019, 0.032, 0.130, GUN, 0.005)
k.box("paint", -0.0265, 0.052, 0.02, 0.0265, 0.064, 0.17, ORANGE, 0.001)
k.box("metal", -0.012, 0.095, -0.07, 0.012, 0.106, 0.25, GUN, 0.003)
k.box("paint", -0.016, 0.106, 0.0, 0.016, 0.138, 0.085, DARK, 0.006)
k.card("teal", (0, 0.122, -0.0005), (-0.010, 0, 0), (0, 0.010, 0))
k.pipe("metal", [(0, 0.020, 0.030), (0, -0.018, 0.034), (0, -0.018, 0.070), (0, 0.030, 0.078)], 0.0035, 6, GUN)
k.box("metal", -0.010, 0.050, -0.225, 0.010, 0.066, -0.115, GUN, 0.003)
k.box("rubber", -0.016, -0.010, -0.245, 0.016, 0.085, -0.222, GRIP, 0.007)


# ---------------------------------------------------------------- items
def case(name, tint, w=0.19, h=0.13, d=0.075):
    m = prop(name)
    m.box("paint", -w, -h, -d, w, h, d, tint, 0.022)
    m.box("rubber", -w - 0.004, -0.008, -d - 0.004, w + 0.004, 0.008, d + 0.004, GRIP, 0.004)
    for x in (-0.11, 0.11):
        m.box("metal", x - 0.02, -0.03, d, x + 0.02, 0.035, d + 0.012, STEEL, 0.004)
    m.pipe("rubber", [(-0.06, h - 0.004, 0), (-0.06, h + 0.045, 0), (0.06, h + 0.045, 0), (0.06, h - 0.004, 0)], 0.011, 8, GRIP)
    for x in (-w, w):
        for y in (-h, h):
            m.box("rubber", x - 0.022, y - 0.022, -d - 0.006, x + 0.022, y + 0.022, d + 0.006, GRIP, 0.008)
    return m


k = case("medkit", RED)
for s in (1, -1):  # a white plus on both sides
    for a, b in ((0.058, 0.020), (0.020, 0.058)):
        k.box("paint", -a, -b, s * 0.070, a, b, s * 0.0815, (0.85, 0.87, 0.85), 0.002)
k = case("reviveKit", BLUE)
for s in (1, -1):  # a white bolt
    k.prism("paint", [(0.012, 0.075), (0.045, 0.075), (0.020, 0.012), (-0.022, 0.0)], s * 0.070, s * 0.0815, tint=(0.85, 0.87, 0.85))
    k.prism("paint", [(-0.012, -0.075), (0.040, 0.012), (0.020, 0.012), (-0.022, 0.0)], s * 0.070, s * 0.0815, tint=(0.85, 0.87, 0.85))


def grenade(name, tint, band, ribs):
    m = prop(name)
    m.lathe("paint", [(0, -0.085), (0.044, -0.085), (0.056, -0.070), (0.056, 0.050), (0.042, 0.072), (0.022, 0.078), (0, 0.078)], 14, tint)
    if ribs:
        for y in (-0.050, -0.022, 0.006, 0.034):
            m.lathe("metal", [(0.055, y - 0.008), (0.061, y - 0.006), (0.061, y + 0.006), (0.055, y + 0.008)], 14, tint)
    m.lathe("paint", [(0.0565, -0.028), (0.0585, -0.026), (0.0585, 0.008), (0.0565, 0.010)], 14, band)
    m.rod("metal", (0, 0.074, 0), (0, 0.108, 0), 0.017, 8, STEEL)
    m.box("metal", -0.011, 0.100, -0.012, 0.011, 0.112, 0.056, GUN, 0.003)
    m.box("metal", -0.011, -0.030, 0.052, 0.011, 0.110, 0.064, GUN, 0.003)
    m.pipe("metal", [(-0.016, 0.092, 0), (-0.045, 0.100, 0), (-0.050, 0.070, 0), (-0.026, 0.066, 0.0), (-0.018, 0.088, 0)], 0.003, 5, STEEL)


grenade("frag", GREEN, YELLOW, True)
grenade("stun", (0.45, 0.47, 0.48), YELLOW, False)
grenade("smoke", (0.17, 0.19, 0.20), (0.75, 0.77, 0.78), False)

# ---------------------------------------------------------------- professions. The air pack ends at z = -0.23, its top at y = 1.46.
k = prop("job_programmer", "chest")  # laptop strapped to the pack
with k.at(0, 1.315, -0.246, pitch=0.04):
    k.box("metal", -0.150, -0.100, -0.012, 0.150, 0.105, 0.003, GUN, 0.006)
    k.box("paint", -0.150, -0.100, 0.004, 0.150, 0.105, 0.012, DARK, 0.004)
    for x in (-0.095, 0.095):
        k.box("rubber", x - 0.011, -0.112, -0.016, x + 0.011, 0.117, 0.016, GRIP, 0.004)
    for x, r in ((-0.036, 1), (0.036, -1)):  # angle brackets
        for s in (1, -1):
            k.rod("lamp", (x + 0.012 * r, s * 0.030, -0.0135), (x - 0.016 * r, 0, -0.0135), 0.0035, 5, caps=False)
    k.rod("lamp", (-0.008, 0.032, -0.0135), (0.010, -0.032, -0.0135), 0.0035, 5, caps=False)

k = prop("job_network", "chest")  # router with antennas, and a coil of cable
k.box("paint", -0.092, 1.468, -0.205, 0.092, 1.502, -0.118, DARK, 0.008)
for x in (-0.05, -0.025, 0.0, 0.025):
    k.box("led", x - 0.006, 1.481, -0.2075, x + 0.006, 1.488, -0.2045, bevel=0)
for x in (-0.078, 0.078):
    k.rod("rubber", (x, 1.500, -0.165), (x * 1.55, 1.78, -0.195), 0.009, 7, GRIP, r2=0.006)
    k.rod("rubber", (x, 1.495, -0.165), (x, 1.515, -0.165), 0.014, 8, GRIP)
with k.at(0.0, 1.33, -0.262, roll=0):
    for i, (r, z) in enumerate(((0.082, 0.0), (0.082, 0.017), (0.072, -0.008), (0.092, 0.010))):
        ring = [(r * math.cos(PI * j / 6), r * math.sin(PI * j / 6), z) for j in range(13)]
        k.pipe("rubber", ring, 0.0085, 6, BLUE if i % 2 else (0.05, 0.20, 0.55), bend=0.02, steps=1)
    k.box("rubber", -0.012, 0.055, -0.024, 0.012, 0.106, 0.030, GRIP, 0.004)

k = prop("job_security", "chest")  # badge and radio
k.prism("metal", [(-0.030, 1.408), (0.030, 1.408), (0.034, 1.372), (0.0, 1.340), (-0.034, 1.372)], 0.130, 0.143, tint=(0.85, 0.55, 0.12))
k.prism("paint", [(-0.018, 1.398), (0.018, 1.398), (0.021, 1.375), (0.0, 1.354), (-0.021, 1.375)], 0.130, 0.1455, tint=DARK)
k.box("paint", 0.082, 1.400, 0.085, 0.122, 1.480, 0.118, DARK, 0.007)
k.rod("rubber", (0.112, 1.478, 0.10), (0.116, 1.60, 0.096), 0.006, 6, GRIP)
k.box("led", 0.090, 1.462, 0.1175, 0.098, 1.468, 0.1195, bevel=0)
for i in range(4):
    k.box("rubber", 0.090, 1.415 + i * 0.010, 0.117, 0.114, 1.420 + i * 0.010, 0.1195, GRIP, 0)
k.rod("rubber", (-0.125, 1.20, -0.215), (-0.125, 1.56, -0.215), 0.016, 8, GRIP)
k.rod("rubber", (-0.125, 1.50, -0.215), (-0.170, 1.50, -0.215), 0.012, 8, GRIP)

k = prop("job_technician", "chest")  # a large wrench across the pack
with k.at(0, 1.33, -0.243, roll=0.75):
    k.box("metal", -0.017, -0.20, -0.008, 0.017, 0.19, 0.008, STEEL, 0.004)
    k.box("paint", -0.0195, -0.17, -0.010, 0.0195, 0.00, 0.010, ORANGE, 0.004)
    for s in (1, -1):
        with k.at(0, 0.215, 0, roll=-0.25):
            k.prism("metal", [(s * 0.012, -0.03), (s * 0.046, -0.012), (s * 0.050, 0.045), (s * 0.024, 0.052), (s * 0.018, 0.006)], -0.011, 0.011, tint=STEEL)
    k.lathe("metal", [(0.013, -0.010), (0.030, -0.010), (0.030, 0.010), (0.013, 0.010)], 12, STEEL)
    k.box("rubber", -0.035, -0.06, -0.013, 0.035, -0.045, 0.013, GRIP, 0.003)
    k.box("rubber", -0.035, 0.09, -0.013, 0.035, 0.105, 0.013, GRIP, 0.003)

k = prop("job_analyst", "chest")  # tablet on the vest with a chart
with k.at(0, 1.315, 0.150, pitch=-0.10):
    k.box("paint", -0.080, -0.060, -0.010, 0.080, 0.060, 0.008, DARK, 0.008)
    k.box("rubber", -0.068, -0.048, 0.006, 0.068, 0.048, 0.0095, GRIP, 0.001)
    for i, h in enumerate((0.022, 0.040, 0.030, 0.058, 0.074)):
        k.box("teal" if i != 3 else "amber", -0.056 + i * 0.024, -0.040, 0.008, -0.040 + i * 0.024, -0.040 + h, 0.0112, bevel=0)

k = prop("job_operator", "head")  # camera on the side of the helmet, whip antenna on the other
k.box("paint", 0.150, 1.700, -0.075, 0.196, 1.752, 0.085, DARK, 0.008)
k.rod("metal", (0.173, 1.726, 0.085), (0.173, 1.726, 0.118), 0.022, 12, GUN)
k.rod("rubber", (0.173, 1.726, 0.112), (0.173, 1.726, 0.1195), 0.017, 12, (0.02, 0.03, 0.06))
k.box("emergency", 0.180, 1.742, 0.0845, 0.189, 1.7485, 0.0865, bevel=0)
k.box("metal", 0.128, 1.700, -0.03, 0.156, 1.722, 0.03, GUN, 0.004)
k.rod("rubber", (-0.155, 1.665, -0.03), (-0.175, 1.96, -0.06), 0.006, 6, GRIP, r2=0.003)
k.rod("metal", (-0.150, 1.655, -0.03), (-0.158, 1.700, -0.033), 0.012, 8, GUN)

k = prop("job_researcher", "chest")  # three samples on the pack
k.box("paint", -0.098, 1.240, -0.262, 0.098, 1.272, -0.215, DARK, 0.006)
k.box("paint", -0.098, 1.418, -0.262, 0.098, 1.440, -0.215, DARK, 0.006)
for i, x in enumerate((-0.062, 0.0, 0.062)):
    k.rod("teal" if i != 1 else "amber", (x, 1.270, -0.240), (x, 1.390, -0.240), 0.0185, 10)
    k.rod("metal", (x, 1.388, -0.240), (x, 1.420, -0.240), 0.0215, 10, STEEL)
    k.rod("metal", (x, 1.268, -0.240), (x, 1.280, -0.240), 0.0215, 10, STEEL)

k = prop("job_support", "chest")  # yellow shoulder bag with a rolled manual
k.box("paint", 0.150, 0.985, -0.110, 0.232, 1.135, 0.085, YELLOW, 0.018)
k.box("paint", 0.146, 1.075, -0.114, 0.238, 1.142, 0.089, (0.52, 0.27, 0.02), 0.016)
k.box("metal", 0.236, 1.070, -0.025, 0.242, 1.092, 0.005, STEEL, 0.003)
k.pipe("rubber", [(0.165, 1.13, 0.075), (0.07, 1.26, 0.146), (-0.06, 1.42, 0.140), (-0.105, 1.492, 0.0), (-0.07, 1.44, -0.13)], 0.0105, 6, GRIP, bend=0.06)
k.rod("paint", (0.185, 1.06, -0.05), (0.180, 1.20, -0.06), 0.020, 10, (0.75, 0.75, 0.70))

# ---------------------------------------------------------------- the same professions for the small default character (chibi.py).
# Its hood hangs behind the back down to y = 0.61, z = -0.27; the emblem on the shirt stays free.
k = prop("chibi_programmer", "chest")
with k.at(0, 0.700, -0.290, pitch=0.05, scale=0.95):
    k.box("metal", -0.150, -0.100, -0.012, 0.150, 0.105, 0.003, GUN, 0.006)
    k.box("paint", -0.150, -0.100, 0.004, 0.150, 0.105, 0.012, DARK, 0.004)
    for x in (-0.095, 0.095):
        k.box("rubber", x - 0.011, -0.112, -0.016, x + 0.011, 0.117, 0.030, GRIP, 0.004)
    for x, r in ((-0.036, 1), (0.036, -1)):
        for s in (1, -1):
            k.rod("lamp", (x + 0.012 * r, s * 0.030, -0.0135), (x - 0.016 * r, 0, -0.0135), 0.0045, 5, caps=False)
    k.rod("lamp", (-0.008, 0.032, -0.0135), (0.010, -0.032, -0.0135), 0.0045, 5, caps=False)

k = prop("chibi_network", "chest")
k.box("paint", -0.115, 0.690, -0.315, 0.115, 0.735, -0.255, DARK, 0.008)
for x in (-0.06, -0.03, 0.0, 0.03):
    k.box("led", x - 0.008, 0.708, -0.318, x + 0.008, 0.717, -0.3145, bevel=0)
for x in (-0.095, 0.095):
    k.rod("rubber", (x, 0.725, -0.300), (x * 2.5, 0.985, -0.405), 0.010, 7, GRIP, r2=0.007)
    k.rod("rubber", (x, 0.722, -0.300), (x * 1.08, 0.745, -0.305), 0.015, 8, GRIP)
with k.at(0.0, 0.600, -0.262):
    for i, (r, z) in enumerate(((0.074, 0.0), (0.074, 0.017), (0.064, -0.008), (0.084, 0.010))):
        ring = [(r * math.cos(PI * j / 6), r * math.sin(PI * j / 6), z) for j in range(13)]
        k.pipe("rubber", ring, 0.0085, 6, BLUE if i % 2 else (0.05, 0.20, 0.55), bend=0.02, steps=1)
    k.box("rubber", -0.012, 0.055, -0.024, 0.012, 0.106, 0.030, GRIP, 0.004)

k = prop("chibi_security", "chest")
with k.at(-0.150, 0.700, 0.148, yaw=-0.42):
    k.prism("metal", [(-0.034, 0.036), (0.034, 0.036), (0.038, -0.004), (0.0, -0.040), (-0.038, -0.004)], -0.004, 0.010, tint=(0.85, 0.55, 0.12))
    k.prism("paint", [(-0.021, 0.025), (0.021, 0.025), (0.024, -0.001), (0.0, -0.024), (-0.024, -0.001)], -0.004, 0.0125, tint=DARK)
with k.at(-0.02, 0.690, -0.288, roll=0.95):  # baton across the back
    k.rod("rubber", (0, -0.20, 0), (0, 0.19, 0), 0.018, 8, GRIP)
    k.rod("rubber", (0, 0.11, 0), (0.055, 0.11, 0), 0.014, 8, GRIP)
    k.lathe("metal", [(0.0185, 0.05), (0.021, 0.052), (0.021, 0.064), (0.0185, 0.066)], 10, (0.85, 0.55, 0.12))

k = prop("chibi_technician", "chest")
with k.at(0, 0.690, -0.290, roll=0.80, scale=0.95):
    k.box("metal", -0.017, -0.20, -0.008, 0.017, 0.19, 0.008, STEEL, 0.004)
    k.box("paint", -0.0215, -0.17, -0.011, 0.0215, 0.00, 0.011, ORANGE, 0.004)
    for s in (1, -1):
        with k.at(0, 0.215, 0, roll=-0.25):
            k.prism("metal", [(s * 0.012, -0.03), (s * 0.046, -0.012), (s * 0.050, 0.045), (s * 0.024, 0.052), (s * 0.018, 0.006)], -0.011, 0.011, tint=STEEL)
    for y in (-0.06, 0.09):
        k.box("rubber", -0.035, y, -0.013, 0.035, y + 0.015, 0.025, GRIP, 0.003)

k = prop("chibi_analyst", "chest")
with k.at(0, 0.596, 0.156, pitch=-0.10, scale=0.88):
    k.box("paint", -0.080, -0.060, -0.010, 0.080, 0.060, 0.008, DARK, 0.008)
    k.box("rubber", -0.068, -0.048, 0.006, 0.068, 0.048, 0.0095, GRIP, 0.001)
    for i, h in enumerate((0.022, 0.040, 0.030, 0.058, 0.074)):
        k.box("teal" if i != 3 else "amber", -0.056 + i * 0.024, -0.040, 0.008, -0.040 + i * 0.024, -0.040 + h, 0.0112, bevel=0)

k = prop("chibi_operator", "head")  # camera at the left headphone, antenna at the right one
k.box("paint", 0.392, 1.235, -0.075, 0.438, 1.290, 0.070, DARK, 0.008)
k.rod("metal", (0.415, 1.262, 0.070), (0.415, 1.262, 0.104), 0.023, 12, GUN)
k.rod("rubber", (0.415, 1.262, 0.098), (0.415, 1.262, 0.1055), 0.018, 12, (0.02, 0.03, 0.06))
k.box("emergency", 0.422, 1.279, 0.0695, 0.431, 1.2855, 0.0715, bevel=0)
k.rod("rubber", (-0.405, 1.225, -0.05), (-0.560, 1.62, -0.10), 0.0065, 6, GRIP, r2=0.004)
k.rod("metal", (-0.398, 1.205, -0.05), (-0.420, 1.262, -0.055), 0.013, 8, GUN)

k = prop("chibi_researcher", "chest")
k.box("paint", -0.105, 0.605, -0.318, 0.105, 0.640, -0.255, DARK, 0.006)
k.box("paint", -0.105, 0.775, -0.318, 0.105, 0.800, -0.255, DARK, 0.006)
for i, x in enumerate((-0.066, 0.0, 0.066)):
    k.rod("teal" if i != 1 else "amber", (x, 0.638, -0.296), (x, 0.752, -0.296), 0.0215, 10)
    for y in (0.636, 0.750):
        k.rod("metal", (x, y, -0.296), (x, y + 0.026, -0.296), 0.0245, 10, STEEL)

k = prop("chibi_support", "hips")  # yellow bag at the back of the belt with a rolled manual
k.box("paint", -0.105, 0.445, -0.235, 0.105, 0.570, -0.150, YELLOW, 0.020)
k.box("paint", -0.110, 0.520, -0.241, 0.110, 0.578, -0.146, (0.52, 0.27, 0.02), 0.016)
k.box("metal", -0.015, 0.512, -0.246, 0.015, 0.534, -0.240, STEEL, 0.003)
k.rod("paint", (-0.120, 0.588, -0.196), (0.120, 0.588, -0.196), 0.022, 10, (0.75, 0.75, 0.70))

tris = {}
for m, bone in done:
    ob = m.build(LIVE, M)
    if bone:
        ob["bone"] = bone
    tris[m.name[4:]] = sum(len(p.vertices) - 2 for p in ob.data.polygons)
print("TRIANGLES", tris)
if "--preview" in ARGS:
    out = ARGS[ARGS.index("--preview") + 1]
    scene.render.engine, scene.cycles.samples, scene.cycles.use_denoising = "CYCLES", 24, True
    scene.view_settings.view_transform = "AgX"
    world = scene.world = bpy.data.worlds.new("w")
    next(n for n in world.node_tree.nodes if n.type == "BACKGROUND").inputs[0].default_value = (0.35, 0.42, 0.5, 1)
    lamp_light(LIGHT_ON, "key", (1, 3, 2), (1.5, 1.5), 120, (1, 0.95, 0.9))
    cam = scene.camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    scene.collection.objects.link(cam)
    cam.data.type, cam.data.ortho_scale = "ORTHO", 4.4
    # Everything in two rows, seen from the side it shows in the game.
    for i, o in enumerate(o for o in LIVE.objects if o.name.startswith("GEO_")):
        job = "job_" in o.name
        j = i - (9 if job else 0)
        if job:
            c = sum((Vector(v) for v in o.bound_box), Vector()) / 8
            front = o.name[8:] in ("security", "analyst", "operator", "support")
            o.scale = (1, 1, 1)
            o.rotation_euler = (0, 0, 0.45 if front else math.pi - 0.45)
            c.rotate(o.rotation_euler)
            o.location = Vector((-1.9 + j * 0.54, 0, -0.45)) - c
        else:
            o.rotation_euler = (0, 0, 1.25) if i < 4 else (0, 0, 0.4)
            o.location = (-2.0 + j * 0.5, 0, 0.45)
    cam.location, cam.rotation_euler = (0, -6, 1.6), (math.radians(75), 0, 0)
    scene.render.resolution_x, scene.render.resolution_y = 1800, 800
    scene.render.filepath = out + ".png"
    bpy.ops.render.render(write_still=True)
    sys.exit()
os.makedirs(os.path.join(ROOT, "assets", "blender", "scenes"), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "assets", "blender", "scenes", "props.blend"), compress=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(RAW, "props.glb"), export_format="GLB", export_yup=True, export_extras=True, export_cameras=False, export_lights=False,
                          export_animations=False, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_image_format="NONE", export_tangents=False)
print("EXPORT OK", os.path.getsize(os.path.join(RAW, "props.glb")))
