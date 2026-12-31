"""Kernel Panic: the specimen that broke out and grew into the server room. Flesh, plates and cables around a burning core."""
import os
HERE, NAME = os.path.dirname(os.path.abspath(__file__)), "boss"
exec(open(os.path.join(HERE, "sculpt.py"), encoding="utf-8").read())

LOOK = {  # colour, roughness, metal, share of the suit colour, glow
    "flesh": ((0.115, 0.050, 0.052), 0.46, 0, 0, 0), "bone": ((0.36, 0.30, 0.23), 0.55, 0, 0, 0),
    "plate": ((0.080, 0.088, 0.098), 0.45, 0.6, 0, 0), "rack": ((0.045, 0.05, 0.058), 0.5, 0.3, 0, 0), "steel": ((0.27, 0.28, 0.30), 0.4, 0.9, 0, 0),
    "cable": ((0.022, 0.022, 0.026), 0.55, 0, 0, 0), "wire": ((0.30, 0.07, 0.02), 0.6, 0, 0, 0), "hazard": ((0.50, 0.25, 0.02), 0.55, 0, 0, 0),
    "glow": ((1.0, 0.13, 0.03), 0.4, 0, 0, 1.0), "face": ((1.0, 0.16, 0.05), 0.15, 0, 0, 1.0), "led": ((1.0, 0.30, 0.05), 0.4, 0, 0, 0.8), "hole": ((0.008, 0.006, 0.007), 0.7, 0, 0, 0),
}
BONES = {
    "hips": (None, (0, 1.08, -0.08), (0, 1.25, -0.08)), "spine": ("hips", (0, 1.25, -0.08), (0, 1.55, -0.04)), "chest": ("spine", (0, 1.55, -0.04), (0, 2.05, 0.05)),
    "neck": ("chest", (0, 2.02, 0.22), (0, 2.08, 0.38)), "head": ("neck", (0, 2.08, 0.38), (0, 2.12, 0.70)), "jaw": ("head", (0, 2.00, 0.42), (0, 1.84, 0.66)),
}
for side, x in ((".L", 1), (".R", -1)):
    BONES |= {
        "shoulder" + side: ("chest", (0.22 * x, 1.98, 0), (0.56 * x, 2.00, 0.02)), "upperarm" + side: ("shoulder" + side, (0.56 * x, 2.00, 0.02), (0.84 * x, 1.48, 0.0)),
        "forearm" + side: ("upperarm" + side, (0.84 * x, 1.48, 0.0), (1.06 * x, 0.92, 0.06)), "hand" + side: ("forearm" + side, (1.06 * x, 0.92, 0.06), (1.13 * x, 0.70, 0.09)),
        "claw" + side: ("hand" + side, (1.13 * x, 0.72, 0.09), (1.18 * x, 0.42, 0.13)),
        "thigh" + side: ("hips", (0.24 * x, 1.05, -0.06), (0.33 * x, 0.60, -0.06)), "shin" + side: ("thigh" + side, (0.33 * x, 0.60, -0.06), (0.35 * x, 0.16, -0.06)),
        "foot" + side: ("shin" + side, (0.35 * x, 0.16, -0.06), (0.36 * x, 0.05, 0.20)),
    }
s = Sculpt((-1.45, -0.03, -0.92), (1.45, 2.80, 0.98), 0.0135 if "--draft" in ARGS else 0.0065, LOOK)
two = dict(mirror=True)
# Trunk
s.ball("flesh", (0, 1.10, -0.08), (0.31, 0.22, 0.24), bone="hips")
s.limb("flesh", (0, 1.15, -0.08), (0, 1.55, -0.05), 0.20, 0.24, k=0.10, bone="spine")
s.ball("flesh", (0, 1.80, 0.0), (0.47, 0.36, 0.34), k=0.12, bone="chest")
s.ball("flesh", (0, 2.02, -0.16), (0.42, 0.26, 0.30), k=0.12, bone="chest")
s.ball("flesh", (0.24, 1.86, 0.20), (0.22, 0.16, 0.15), k=0.07, bone="chest", **two)
for y, w in ((1.47, 0.075), (1.34, 0.07), (1.22, 0.06)):
    s.ball("flesh", (0.09, y, 0.115), (w, 0.062, 0.06), k=0.03, bone="spine", **two)
# Core behind the ribs
s.ball("hole", (0, 1.70, 0.35), (0.20, 0.25, 0.20), k=0.0, cut=True)
s.ball("glow", (0, 1.70, 0.17), (0.115, 0.145, 0.10), bone="chest", rigid=True)
s.path("cable", [(0.03, 1.86, 0.10), (0.10, 1.76, 0.22), (0.04, 1.62, 0.27), (-0.08, 1.56, 0.20)], 0.018, bone="chest")
s.path("cable", [(-0.05, 1.88, 0.12), (-0.11, 1.72, 0.22), (-0.02, 1.68, 0.29), (0.10, 1.58, 0.20)], 0.015, bone="chest")
for i, y in enumerate((1.91, 1.80, 1.69, 1.58, 1.49)):
    w = (0.26, 0.29, 0.28, 0.25, 0.20)[i]
    s.path("bone", [(w + 0.05, y + 0.04, 0.12), (w - 0.02, y + 0.015, 0.29), (w * 0.52, y - 0.02, 0.375), (0.055, y - 0.055, 0.365)], 0.030, 0.014, k=0.012, bone="chest", **two)
s.limb("bone", (0, 1.90, 0.375), (0, 1.80, 0.385), 0.034, 0.020, k=0.02, bone="chest")
# Hump of server hardware
with s.at(0, 2.08, -0.34, pitch=-16):
    s.box("rack", (0, 0.03, 0), (0.33, 0.29, 0.20), 0.02, bone="chest", rigid=True)
    for i in range(5):
        y = -0.17 + i * 0.098
        s.box("plate", (0.0, y, -0.205), (0.29, 0.037, 0.018), 0.008, bone="chest", rigid=True)
        s.box("hole", (-0.05, y, -0.222), (0.15, 0.016, 0.010), 0.004, bone="chest", rigid=True)
        for j in range(3):
            s.box("led" if (i + j) % 3 else "steel", (0.17 + j * 0.04, y, -0.224), (0.012, 0.012, 0.009), 0.004, bone="chest", rigid=True)
        s.box("plate", (0.335, y, 0.0), (0.014, 0.036, 0.16), 0.008, bone="chest", rigid=True, **two)
    s.box("steel", (0.24, 0.325, 0.03), (0.030, 0.035, 0.13), 0.012, bone="chest", rigid=True, **two)
    s.box("hazard", (0, 0.325, 0.03), (0.17, 0.016, 0.12), 0.008, bone="chest", rigid=True)
    s.box("rack", (0.07, 0.40, -0.02), (0.020, 0.13, 0.11), 0.008, bone="chest", rigid=True)
    with s.at(-0.10, 0.37, 0.0, roll=17):
        s.box("rack", (0, 0, 0), (0.018, 0.13, 0.10), 0.008, bone="chest", rigid=True)
s.ball("flesh", (0.30, 2.04, -0.24), (0.17, 0.17, 0.20), k=0.08, bone="chest", **two)
# Cables from the hump
for x0, y0, z0, pts, r in (
    (0.24, 2.30, -0.44, [(0.52, 2.26, -0.42), (0.72, 1.90, -0.26), (0.80, 1.60, -0.10)], 0.034), (-0.22, 2.28, -0.46, [(-0.50, 2.32, -0.40), (-0.70, 2.02, -0.28), (-0.79, 1.66, -0.12)], 0.030),
    (0.12, 1.92, -0.52, [(0.20, 1.55, -0.52), (0.16, 1.28, -0.34), (0.10, 1.16, -0.24)], 0.030), (-0.14, 1.94, -0.52, [(-0.24, 1.62, -0.56), (-0.18, 1.30, -0.40), (-0.14, 1.14, -0.24)], 0.036),
):
    s.path("cable", [(x0, y0, z0), *pts], r, k=0.01, bone="chest" if abs(pts[-1][0]) < 0.5 else ("upperarm.L" if x0 > 0 else "upperarm.R"))
s.path("wire", [(0.18, 2.24, -0.40), (0.44, 2.36, -0.20), (0.34, 2.20, 0.12), (0.16, 2.06, 0.26)], 0.015, bone="chest")
s.path("wire", [(-0.18, 2.30, -0.36), (-0.36, 2.38, -0.12), (-0.30, 2.18, 0.14), (-0.13, 2.10, 0.28)], 0.017, bone="chest")
# Neck and head: a skull that grew into a broken monitor
s.limb("flesh", (0, 2.00, 0.12), (0, 2.08, 0.42), 0.17, 0.125, k=0.09, bone="neck")
s.path("cable", [(0.10, 1.96, 0.22), (0.15, 1.99, 0.36), (0.11, 2.06, 0.47)], 0.024, bone="neck", **two)
s.ball("flesh", (0, 2.13, 0.48), (0.145, 0.145, 0.165), k=0.05, bone="head")
with s.at(0, 2.19, 0.55, pitch=12, roll=-5):
    s.box("rack", (0, 0, 0), (0.205, 0.135, 0.115), 0.028, taper=0.0, bone="head", rigid=True)
    s.box("plate", (0, 0.0, 0.108), (0.212, 0.142, 0.018), 0.012, bone="head", rigid=True)
    s.box("hole", (0, 0.004, 0.128), (0.172, 0.104, 0.024), 0.012, cut=True)
    s.box("hole", (0, 0.004, 0.104), (0.176, 0.108, 0.006), 0.004, bone="head", rigid=True)
    # The error on the screen is its face: two eyes of unequal size and a torn line.
    s.box("face", (-0.085, 0.030, 0.110), (0.036, 0.030, 0.006), 0.004, bone="head", rigid=True)
    s.box("face", (0.080, 0.036, 0.110), (0.050, 0.017, 0.007), 0.004, bone="head", rigid=True)
    for x, y, w in ((-0.105, -0.050, 0.024), (-0.055, -0.040, 0.020), (-0.008, -0.056, 0.022), (0.042, -0.042, 0.022), (0.095, -0.054, 0.026)):
        s.box("face", (x, y, 0.110), (w, 0.011, 0.007), 0.003, bone="head", rigid=True)
    s.box("steel", (0.216, 0.05, -0.01), (0.012, 0.050, 0.060), 0.006, bone="head", rigid=True)
    s.limb("steel", (-0.15, 0.13, -0.03), (-0.22, 0.31, -0.10), 0.014, 0.009, bone="head", rigid=True)
    s.limb("steel", (-0.10, 0.13, -0.05), (-0.10, 0.24, -0.12), 0.012, 0.008, bone="head", rigid=True)
# Jaw with teeth
s.path("bone", [(0.135, 2.03, 0.42), (0.140, 1.93, 0.52), (0.085, 1.885, 0.64), (0, 1.875, 0.675)], 0.032, 0.028, k=0.02, bone="jaw", **two)
s.ball("flesh", (0, 1.935, 0.53), (0.115, 0.045, 0.12), k=0.03, bone="jaw")
for i, (x, z) in enumerate(((0.02, 0.678), (0.060, 0.660), (0.095, 0.618), (0.118, 0.570), (0.130, 0.52))):
    s.limb("bone", (x, 1.895, z), (x * 0.96, 1.985 - 0.012 * (i % 2), z + 0.012), 0.0165, 0.004, bone="jaw", **two)
    s.limb("bone", (x * 1.05, 2.070, z + 0.005), (x, 2.000 + 0.014 * (i % 2), z + 0.01), 0.0155, 0.004, bone="head", **two)
# Arms. The right one is heavier and ends in a torn blast door plate.
s.ball("flesh", (0.55, 2.00, 0.0), (0.21, 0.20, 0.21), k=0.09, bone="upperarm.L", **two)
s.limb("flesh", (0.58, 1.96, 0.02), (0.83, 1.50, 0.0), 0.150, 0.105, k=0.05, bone="upperarm.L", **two)
s.ball("flesh", (0.735, 1.72, 0.055), (0.115, 0.17, 0.115), k=0.05, bone="upperarm.L", **two)
s.limb("flesh", (0.84, 1.48, 0.0), (0.92, 1.28, 0.025), 0.105, 0.145, k=0.05, bone="forearm.L", **two)
s.limb("flesh", (0.92, 1.28, 0.025), (1.05, 0.94, 0.06), 0.145, 0.090, k=0.04, bone="forearm.L", **two)
s.ball("flesh", (1.09, 0.82, 0.075), (0.095, 0.13, 0.12), k=0.04, bone="hand.L", **two)
for i, (dx, dz) in enumerate(((0.045, 0.125), (0.075, 0.050), (0.070, -0.035))):
    s.limb("flesh", (1.10 + dx * 0.4, 0.78, 0.08 + dz * 0.7), (1.13 + dx, 0.60, 0.10 + dz * 1.25), 0.043, 0.031, k=0.03, bone="claw.L", **two)
    s.path("bone", [(1.13 + dx, 0.615, 0.10 + dz * 1.25), (1.15 + dx, 0.48, 0.14 + dz * 1.3), (1.12 + dx * 0.8, 0.34, 0.21 + dz * 1.2)], 0.034, 0.006, k=0.012, bone="claw.L", **two)
s.limb("flesh", (1.03, 0.80, 0.13), (0.96, 0.66, 0.20), 0.040, 0.028, k=0.03, bone="claw.L", **two)
s.path("bone", [(0.965, 0.67, 0.195), (0.945, 0.56, 0.245), (0.97, 0.46, 0.29)], 0.030, 0.006, k=0.012, bone="claw.L", **two)
s.path("bone", [(0.90, 1.44, -0.08), (0.97, 1.52, -0.20), (0.96, 1.66, -0.30)], 0.044, 0.007, k=0.03, bone="forearm.L", **two)
with s.at(-0.62, 2.07, 0.01, roll=30):
    s.box("plate", (0, 0.10, 0), (0.22, 0.045, 0.24), 0.03, bone="upperarm.R", rigid=True)
    s.box("hazard", (0, 0.147, 0), (0.17, 0.010, 0.050), 0.006, bone="upperarm.R", rigid=True)
    for x in (-0.17, 0.17):
        for z in (-0.19, 0.19):
            s.drum("steel", (x, 0.147, z), 0.021, 0.012, bone="upperarm.R", rigid=True)
with s.at(-1.00, 1.17, 0.04, roll=-21, pitch=-5):
    s.box("plate", (-0.105, 0.02, 0.0), (0.052, 0.30, 0.185), 0.024, bone="forearm.R", rigid=True)
    s.box("steel", (-0.158, 0.05, 0.0), (0.012, 0.19, 0.105), 0.008, bone="forearm.R", rigid=True)
    for y in (-0.18, 0.20):
        s.box("steel", (0, y, 0), (0.150, 0.026, 0.160), 0.02, bone="forearm.R", rigid=True)
with s.at(0.60, 2.13, 0.0, roll=-25):
    for x, z, h in ((0.0, 0.08, 0.22), (0.07, -0.05, 0.27), (-0.06, -0.10, 0.18)):
        s.limb("bone", (x, 0.02, z), (x * 1.7, h, z * 1.5), 0.040, 0.006, k=0.03, bone="upperarm.L")
s.path("cable", [(0.80, 1.60, -0.10), (0.96, 1.40, -0.10), (1.05, 1.15, -0.05), (1.08, 0.95, 0.0)], 0.028, k=0.01, bone="forearm.L")
# Legs
s.limb("flesh", (0.23, 1.04, -0.06), (0.325, 0.62, -0.05), 0.205, 0.130, k=0.08, bone="thigh.L", **two)
s.limb("flesh", (0.33, 0.60, -0.06), (0.345, 0.36, -0.10), 0.128, 0.125, k=0.05, bone="shin.L", **two)
s.limb("flesh", (0.345, 0.36, -0.10), (0.35, 0.15, -0.06), 0.120, 0.088, k=0.05, bone="shin.L", **two)
s.ball("plate", (0.335, 0.615, 0.055), (0.105, 0.125, 0.050), bone="shin.L", rigid=True, **two)
s.box("steel", (0.345, 0.38, -0.08), (0.140, 0.028, 0.142), 0.05, bone="shin.L", **two)
s.ball("flesh", (0.355, 0.085, 0.01), (0.125, 0.085, 0.165), k=0.05, bone="foot.L", **two)
for i, a in enumerate((-20, 4, 28)):
    with s.at(0.355, 0.0, 0.06, yaw=a):
        s.limb("flesh", (0, 0.065, 0.03), (0, 0.050, 0.17), 0.054, 0.040, k=0.03, bone="foot.L", **two)
        s.path("bone", [(0, 0.055, 0.17), (0, 0.062, 0.235), (0, 0.012, 0.30)], 0.030, 0.007, k=0.01, bone="foot.L", **two)


def relief(name, p, n):
    one = np.ones(len(p))
    if name == "flesh":
        warp = fractal(p, 3.2, 3)[:, None] * 0.5
        strands = 1 - np.abs(2 * noise((p + warp) * np.array([1.0, 0.45, 1.0]), 15, 1) - 1)
        veins = 1 - np.abs(2 * noise(p + warp * 0.6, 7, 9) - 1)
        vein = np.clip((veins - 0.90) * 10, 0, 1)
        return 0.017 * (strands ** 2 - 0.35) + 0.010 * vein + 0.002 * noise(p, 90, 2), (0.55 + 0.75 * strands ** 2) * (1 + 0.9 * vein)
    if name == "bone":
        return 0.003 * (fractal(p, 45, 4) - 0.5), 0.55 + 0.7 * fractal(p, 14, 6)
    if name == "hazard":
        return 0 * one, np.where(np.sin((p[:, 0] + p[:, 2] + p[:, 1]) * 70) > 0, 1.0, 0.06)
    if name in ("plate", "rack"):
        return 0.002 * (fractal(p, 18, 7) - 0.5), one * (0.75 + 0.5 * fractal(p, 11, 8))
    if name == "cable":
        return 0.0016 * np.sin(p[:, 1] * 420), one
    return 0 * one, one


if "--preview" in ARGS:
    ob = high(s, relief)
    show(ob)
    mid = (0, 1.33, 0)
    studio(ARGS[ARGS.index("--preview") + 1], [("a", (2.2, 2.0, 4.5), mid, 3.0), ("b", (-2.7, 2.6, -4), mid, 3.0), ("c", (5, 1.6, 0.6), mid, 3.0), ("d", (0.8, 2.2, 3.2), (0, 1.95, 0.2), 1.35)], (620, 640))
    sys.exit()

exec(open(os.path.join(HERE, "rig.py"), encoding="utf-8").read())
rig = Rig(BONES, lower=-20, legs=dict(hip=(1.05, 0.0), thigh=0.45, shin=0.44, ankle=0.16))
S, C, TAU = math.sin, math.cos, math.tau


def body(hy, legs, spine=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), jaw=6, l=(0, 0, 0), r=(0, 0, 0), fl=-28, fr=-28, hl=0, hr=0, claw=-10, hz=0.0, hips=(0, 0, 0)):
    """One pose. `legs` holds (forward, height, heel) of the left and the right foot."""
    p = {}
    for side, (z, y, pitch) in ((".L", legs[0]), (".R", legs[1])):
        p |= rig.leg(side, hy, hz, y, z, pitch)
    return p | {"loc": (0, hy, hz), "hips": hips, "spine": spine, "chest": chest, "neck": neck, "head": head, "jaw": (jaw, 0, 0), "upperarm.L": l, "upperarm.R": r,
                "forearm.L": (fl, 0, 0), "forearm.R": (fr, 0, 0), "hand.L": (hl, 0, 0), "hand.R": (hr, 0, 0), "claw.L": (claw, 0, 0), "claw.R": (claw, 0, 0)}


STAND = ((0.10, 0, 0), (-0.12, 0, 0))


def idle(t):
    b = S(TAU * t)
    return body(-0.10 + 0.010 * b, STAND, (12 + b, 0, 0), (8 + 2 * b, 3 * C(TAU * t), 0), (-6, 0, 0), (-8 - b, 7 * S(TAU * t), 4 * S(2 * TAU * t)), 8 + 5 * b, (-6 + 2 * b, 0, 12), (-2 + 2 * b, 0, -10), -26 + 2 * b, -22)


def gait(stride, duty, lift, crouch, lean, swing, roll, elbow=-34):
    def pose(t):
        feet = []
        for off in (0, 0.5):
            u = (t + off) % 1
            if u < duty:
                k = u / duty
                feet.append((stride * (0.5 - k), 0.06 * max(0, k - 0.6) / 0.4, 35 * max(0, k - 0.6) / 0.4))
            else:
                k = (u - duty) / (1 - duty)
                e = k * k * (3 - 2 * k)
                feet.append((stride * (e - 0.5), 0.06 * (1 - k) + lift * S(math.pi * k), 35 - 35 * e))
        s, b = C(TAU * t), C(2 * TAU * (t - 0.12))
        return body(-crouch + 0.035 * b, feet, (lean * 0.6, 8 * s, -roll * s), (lean * 0.4 + 2 * b, 12 * s, 0), (-lean * 0.4, -8 * s, 0), (-lean * 0.45 - 2 * b, -10 * s, roll * s), 10 + 4 * b,
                    (swing * s - lean * 0.6, 0, 10), (-swing * s - lean * 0.6, 0, -10), elbow - 8 * s, elbow + 8 * s)
    return pose


rig.clip("idle", 72, idle)
rig.clip("walk", 36, gait(0.92, 0.60, 0.13, 0.13, 20, 24, 5), metres=1.53)
rig.clip("run", 22, gait(1.24, 0.42, 0.26, 0.17, 34, 42, 4, -48), metres=2.95)


def sprint(t):
    p = gait(1.45, 0.36, 0.30, 0.24, 52, 10, 2)(t)
    s = C(TAU * t)
    return p | {"upperarm.L": (24 + 14 * s, 0, 26), "upperarm.R": (-78 + 6 * s, 0, 24), "forearm.R": (-70, 0, 0), "forearm.L": (-30, 0, 0), "chest": (14, 24, 0), "head": (-26, -22, 0), "jaw": (30, 0, 0)}


rig.clip("charging", 14, sprint, metres=4.0)
rig.clip("stunned", 48, lambda t: body(-0.26 + 0.015 * S(TAU * t), ((0.16, 0, 0), (-0.14, 0, 0)), (24, 5 * S(TAU * t), 6 * C(TAU * t)), (22, 0, 5 * C(TAU * t)), (22, 0, 0), (26 + 5 * S(2 * TAU * t), 12 * S(TAU * t), 10 * C(TAU * t)), 26, (-38 + 5 * S(TAU * t), 0, 6), (-34, 0, -6), -14, -16, claw=4))

# Warnings last exactly as long as in the rules, and the last frames already carry the blow.
rest = idle(0)
up = body(-0.06, ((0.22, 0, 0), (-0.26, 0, 14)), (-10, 0, 0), (-16, 0, 0), (-4, 0, 0), (2, 0, 0), 34, (-158, 0, -4), (-164, 0, 4), -34, -30, claw=-30, hz=-0.10)
down = body(-0.34, ((0.34, 0, 0), (-0.34, 0, 24)), (44, 0, 0), (30, 0, 0), (-14, 0, 0), (-30, 0, 0), 26, (-86, 0, -4), (-88, 0, 4), -10, -10, claw=10, hz=0.10)
rig.keys("slam", 24, [(0, rest), (10, body(-0.24, STAND, (22, 0, 0), (12, 0, 0), (-8, 0, 0), (-16, 0, 0), 12, (-20, 0, 20), (-20, 0, -20), -70, -70)), (18, up), (21, up), (24, down)])
rig.keys("slamEnd", 15, [(0, down), (2, body(-0.37, ((0.34, 0, 0), (-0.34, 0, 26)), (47, 0, 0), (33, 0, 0), (-14, 0, 0), (-36, 0, 0), 34, (-82, 0, -4), (-84, 0, 4), -8, -8, claw=14, hz=0.10)), (8, down), (15, rest)])
low_ = body(-0.36, ((0.42, 0, 0), (-0.40, 0, 34)), (46, 0, 0), (22, 10, 0), (-16, 0, 0), (-38, -10, 0), 18, (-42, 0, 14), (-62, 0, -6), -36, -20, claw=8, hz=-0.06)
rig.keys("charge", 30, [(0, rest), (9, low_), (14, body(-0.35, ((0.42, 0, 0), (-0.18, 0.09, 40)), (47, 0, 0), (23, 12, 0), (-16, 0, 0), (-40, -12, 0), 30, (-44, 0, 14), (-62, 0, -6), -36, -20, claw=8, hz=-0.08)),
                        (19, low_), (24, body(-0.38, ((0.42, 0, 0), (-0.42, 0, 40)), (50, 0, 0), (24, 18, 0), (-18, 0, 0), (-42, -18, 0), 36, (-20, 0, 22), (-70, 0, 10), -40, -50, claw=0, hz=-0.14)), (30, sprint(0))])
rig.keys("chargeEnd", 30, [(0, body(-0.32, ((0.52, 0, -10), (-0.20, 0, 20)), (4, 0, 0), (0, 10, 0), (0, 0, 0), (-6, 0, 0), 30, (-60, 0, 30), (-50, 0, -26), -30, -30, hz=-0.16)),
                           (12, body(-0.30, ((0.36, 0, 0), (-0.22, 0, 16)), (30, 0, 0), (18, 0, 0), (-4, 0, 0), (-10, 0, 0), 22, (-34, 0, 16), (-36, 0, -14), -20, -20)), (30, rest)])
curl = body(-0.42, ((0.20, 0, 0), (-0.24, 0, 20)), (42, 0, 0), (34, 0, 0), (16, 0, 0), (16, 0, 0), 4, (-52, 0, -30), (-52, 0, 30), -98, -98, claw=-30)
shake = [(f, curl | {"chest": (34 + (3 if i % 2 else -3), 3 if i % 2 else -3, 0), "head": (16, 0, 5 if i % 2 else -5)}) for i, f in enumerate(range(16, 43, 3))]
burst = body(-0.10, ((0.24, 0, 0), (-0.26, 0, 8)), (-16, 0, 0), (-26, 0, 0), (-18, 0, 0), (-22, 0, 0), 46, (-24, 0, 84), (-24, 0, -84), -24, -24, claw=20, hz=-0.04)
rig.keys("pulse", 48, [(0, rest), (13, curl), *shake, (44, curl), (48, burst)])
rig.keys("pulseEnd", 36, [(0, burst), (4, burst | {"chest": (-30, 0, 0), "jaw": (52, 0, 0)}), (12, burst | {"upperarm.L": (-18, 0, 76), "upperarm.R": (-18, 0, -76)}), (24, body(-0.26, STAND, (28, 0, 0), (18, 0, 0), (6, 0, 0), (6, 0, 0), 20, (-20, 0, 12), (-20, 0, -12), -20, -20)), (36, rest)])
roar = body(-0.16, ((0.26, 0, 0), (-0.28, 0, 6)), (-6, 0, 0), (-18, 0, 0), (-16, 0, 0), (-26, 0, 0), 48, (-16, 0, 58), (-16, 0, -58), -62, -62, claw=16, hz=-0.06)
rig.keys("roar", 60, [(0, rest), (10, body(-0.34, STAND, (36, 0, 0), (24, 0, 0), (6, 0, 0), (6, 0, 0), 6, (-30, 0, 4), (-30, 0, -4), -70, -70)), (18, roar),
                      *[(f, roar | {"head": (-26 + (4 if i % 2 else -4), 6 if i % 2 else -6, 0), "chest": (-18 + (2 if i % 2 else -2), 0, 0)}) for i, f in enumerate(range(22, 48, 3))], (50, roar), (60, rest)])
rig.finish(s, relief, faces=20000, far=5000, texture=2048, grip=(0, 0, 0), glows=True, reach=0.035, views=[
    ("idle", 0), ("walk", 0), ("walk", 9), ("run", 0), ("charging", 3), ("stunned", 0), ("slam", 20), ("slam", 24), ("charge", 10), ("pulse", 30), ("pulse", 48), ("roar", 30)])
