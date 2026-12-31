"""The player: an employee in a sealed work suit. The visor hides the face, so nothing about a role can be read from it."""
import os
HERE, NAME = os.path.dirname(os.path.abspath(__file__)), "player"
exec(open(os.path.join(HERE, "sculpt.py"), encoding="utf-8").read())

LOOK = {  # colour, roughness, metal, share of the suit colour, glow
    "suit": ((0.80, 0.80, 0.80), 0.78, 0, 1, 0), "legs": ((0.085, 0.092, 0.105), 0.82, 0, 0.12, 0),
    "shell": ((0.86, 0.86, 0.86), 0.42, 0, 1, 0), "armor": ((0.075, 0.085, 0.095), 0.5, 0, 0, 0),
    "rubber": ((0.028, 0.03, 0.034), 0.66, 0, 0, 0), "visor": ((0.012, 0.018, 0.026), 0.08, 0, 0, 0),
    "steel": ((0.30, 0.32, 0.34), 0.38, 0.9, 0, 0), "strap": ((0.05, 0.05, 0.052), 0.85, 0, 0, 0), "lens": ((0.75, 0.85, 0.9), 0.15, 0, 0, 0),
}
BONES = {  # parent, start, end
    "hips": (None, (0, 0.95, 0), (0, 1.07, 0)), "spine": ("hips", (0, 1.07, 0), (0, 1.22, 0)), "chest": ("spine", (0, 1.22, 0), (0, 1.47, 0)),
    "neck": ("chest", (0, 1.47, -0.01), (0, 1.54, 0)), "head": ("neck", (0, 1.54, 0), (0, 1.80, 0)),
}
for side, x in ((".L", 1), (".R", -1)):
    BONES |= {
        "shoulder" + side: ("chest", (0.06 * x, 1.42, 0), (0.185 * x, 1.42, -0.01)),
        "upperarm" + side: ("shoulder" + side, (0.185 * x, 1.42, -0.01), (0.372 * x, 1.233, -0.01)),
        "forearm" + side: ("upperarm" + side, (0.372 * x, 1.233, -0.01), (0.556 * x, 1.049, -0.01)),
        "hand" + side: ("forearm" + side, (0.556 * x, 1.049, -0.01), (0.625 * x, 0.98, -0.01)),
        "thigh" + side: ("hips", (0.105 * x, 0.93, 0), (0.105 * x, 0.51, 0)),
        "shin" + side: ("thigh" + side, (0.105 * x, 0.51, 0), (0.105 * x, 0.11, 0)),
        "foot" + side: ("shin" + side, (0.105 * x, 0.11, 0), (0.105 * x, 0.04, 0.16)),
    }

s = Sculpt((-0.76, -0.02, -0.34), (0.76, 1.88, 0.34), 0.0068 if "--draft" in ARGS else 0.004, LOOK)
two = dict(mirror=True)
# Body
s.ball("legs", (0, 0.96, -0.005), (0.165, 0.115, 0.125), bone="hips")
s.ball("suit", (0, 1.10, 0), (0.148, 0.12, 0.108), k=0.04, bone="spine")
s.ball("suit", (0, 1.30, -0.005), (0.182, 0.19, 0.128), k=0.05, bone="chest")
s.ball("suit", (0.115, 1.405, -0.012), (0.105, 0.075, 0.09), k=0.05, bone="chest", **two)
s.limb("rubber", (0, 1.42, -0.01), (0, 1.55, 0.0), 0.075, bone="neck")
# Arms
s.ball("suit", (0.195, 1.415, -0.01), (0.088, 0.085, 0.085), k=0.04, bone="upperarm.L", **two)
s.limb("suit", (0.205, 1.40, -0.01), (0.365, 1.24, -0.01), 0.071, 0.056, k=0.03, bone="upperarm.L", **two)
s.limb("suit", (0.372, 1.233, -0.01), (0.50, 1.105, -0.01), 0.058, 0.058, k=0.02, bone="forearm.L", **two)
# Legs
s.limb("legs", (0.098, 0.91, 0), (0.105, 0.53, 0.004), 0.103, 0.069, k=0.03, bone="thigh.L", **two)
s.limb("legs", (0.105, 0.51, 0.002), (0.105, 0.24, -0.012), 0.069, 0.078, k=0.025, bone="shin.L", **two)
# Boots
s.limb("rubber", (0.105, 0.285, -0.012), (0.105, 0.12, -0.012), 0.079, 0.066, bone="shin.L", **two)
s.drum("rubber", (0.105, 0.285, -0.012), 0.089, 0.017, bone="shin.L", **two)
s.ball("rubber", (0.105, 0.075, 0.0), (0.066, 0.075, 0.085), k=0.03, bone="foot.L", **two)
s.ball("rubber", (0.108, 0.055, 0.105), (0.068, 0.060, 0.105), k=0.035, bone="foot.L", **two)
s.box("rubber", (0.107, 0.018, 0.058), (0.060, 0.019, 0.128), 0.016, k=0.018, bone="foot.L", rigid=True, **two)
s.box("armor", (0.107, 0.078, 0.150), (0.050, 0.030, 0.045), 0.026, bone="foot.L", rigid=True, **two)
for y in (0.115, 0.165, 0.215):
    s.box("strap", (0.105, y, 0.055), (0.045, 0.009, 0.022), 0.006, bone="shin.L", **two)
# Knee plates
with s.at(0.105, 0.515, 0.062, pitch=-4):
    s.box("armor", (0, 0, 0), (0.052, 0.070, 0.022), 0.018, taper=-0.12, bone="shin.L", rigid=True, **two)
    s.box("steel", (0, 0.0, 0.021), (0.026, 0.034, 0.006), 0.005, bone="shin.L", rigid=True, **two)
    s.box("strap", (0, -0.03, -0.065), (0.071, 0.013, 0.073), 0.012, bone="shin.L", **two)
# Gloves: local space along the forearm, -Y towards the fingers
with s.at(0.556, 1.049, -0.01, roll=45):
    s.limb("rubber", (0, 0.085, 0), (0, 0.0, 0), 0.052, 0.042, bone="forearm.L", **two)
    s.drum("armor", (0, 0.10, 0), 0.066, 0.022, bone="forearm.L", rigid=True, **two)
    s.box("armor", (0.045, 0.135, 0), (0.020, 0.062, 0.040), 0.015, bone="forearm.L", rigid=True, **two)
    s.box("rubber", (0.004, -0.055, 0.0), (0.026, 0.047, 0.044), 0.022, k=0.015, bone="hand.L", **two)
    for i, z in enumerate((0.034, 0.012, -0.010, -0.032)):  # fist around a grip that points to +Z
        t = 0.0145 - 0.0008 * i
        s.limb("rubber", (0.004, -0.092, z), (-0.026, -0.108, z), t, k=0.004, bone="hand.L", **two)
        s.limb("rubber", (-0.026, -0.108, z), (-0.047, -0.086, z), t, k=0.004, bone="hand.L", **two)
        s.limb("rubber", (-0.047, -0.086, z), (-0.036, -0.066, z), t * 0.95, k=0.004, bone="hand.L", **two)
    s.limb("rubber", (-0.008, -0.030, 0.040), (-0.040, -0.052, 0.050), 0.016, k=0.012, bone="hand.L", **two)
    s.limb("rubber", (-0.040, -0.052, 0.050), (-0.050, -0.078, 0.036), 0.0145, k=0.004, bone="hand.L", **two)
    s.box("armor", (0.030, -0.052, 0.0), (0.009, 0.028, 0.034), 0.008, bone="hand.L", rigid=True, **two)
# Shoulder plates
with s.at(0.222, 1.445, -0.01, roll=-38):
    s.ball("shell", (0, 0, 0), (0.088, 0.052, 0.092), bone="upperarm.L", **two)
# Vest
s.box("armor", (0, 1.325, 0.088), (0.122, 0.098, 0.040), 0.030, taper=0.10, bone="chest", rigid=True)
s.box("armor", (0, 1.325, -0.095), (0.128, 0.115, 0.040), 0.030, taper=0.08, bone="chest", rigid=True)
s.box("strap", (0.108, 1.44, 0.0), (0.026, 0.030, 0.105), 0.020, bone="chest", **two)
s.box("strap", (0, 1.245, 0.0), (0.176, 0.021, 0.112), 0.045, bone="chest")
s.box("steel", (0, 1.245, 0.119), (0.026, 0.015, 0.010), 0.005, bone="chest", rigid=True)
for x in (-0.072, 0.072):
    s.box("armor", (x, 1.292, 0.128), (0.038, 0.032, 0.015), 0.009, bone="chest", rigid=True)
    s.box("strap", (x, 1.318, 0.141), (0.036, 0.007, 0.006), 0.004, bone="chest", rigid=True)
s.box("shell", (0, 1.385, 0.124), (0.052, 0.021, 0.010), 0.007, bone="chest", rigid=True)
# Belt
s.drum("strap", (0, 1.035, 0), 0.158, 0.021, edge=0.010, bone="hips")
s.box("steel", (0, 1.035, 0.150), (0.029, 0.020, 0.010), 0.005, bone="hips", rigid=True)
for a in (48, 88, -88, 132, -132):
    with s.at(0, 1.02, 0, yaw=a):
        s.box("armor", (0, 0, 0.160), (0.033, 0.038, 0.020), 0.010, bone="hips", rigid=True)
        s.box("strap", (0, 0.022, 0.178), (0.034, 0.012, 0.005), 0.004, bone="hips", rigid=True)
# Air pack
s.box("armor", (0, 1.335, -0.160), (0.098, 0.128, 0.044), 0.022, bone="chest", rigid=True)
s.box("shell", (0, 1.395, -0.202), (0.058, 0.042, 0.012), 0.010, bone="chest", rigid=True)
for x in (-0.062, 0.062):
    s.limb("steel", (x, 1.23, -0.195), (x, 1.36, -0.195), 0.033, bone="chest", rigid=True)
    s.drum("strap", (x, 1.27, -0.195), 0.037, 0.008, bone="chest", rigid=True)
    s.drum("steel", (x, 1.405, -0.195), 0.012, 0.018, bone="chest", rigid=True)
# Helmet
s.drum("armor", (0, 1.525, 0.004), 0.108, 0.020, edge=0.012, bone="neck")
s.ball("shell", (0, 1.665, -0.008), (0.142, 0.152, 0.158), bone="head", rigid=True)
s.box("shell", (0, 1.585, 0.055), (0.088, 0.046, 0.088), 0.036, k=0.03, bone="head", rigid=True)
s.ball("armor", (0, 1.668, 0.050), (0.129, 0.104, 0.118), bone="head", rigid=True)
s.ball("visor", (0, 1.670, 0.057), (0.119, 0.091, 0.120), bone="head", rigid=True)
s.drum("armor", (0.140, 1.655, -0.005), 0.047, 0.018, axis="x", bone="head", rigid=True, **two)
s.drum("steel", (0.158, 1.655, -0.005), 0.024, 0.008, axis="x", bone="head", rigid=True, **two)
s.box("steel", (0, 1.785, 0.098), (0.030, 0.017, 0.018), 0.007, bone="head", rigid=True)
s.box("lens", (0, 1.785, 0.115), (0.022, 0.010, 0.005), 0.004, bone="head", rigid=True)
for x in (-0.048, 0.048):
    s.drum("steel", (x, 1.572, 0.138), 0.024, 0.016, axis="z", bone="head", rigid=True)
    s.drum("rubber", (x, 1.572, 0.152), 0.017, 0.007, axis="z", bone="head", rigid=True)
s.path("rubber", [(-0.075, 1.555, 0.115), (-0.135, 1.50, 0.075), (-0.150, 1.44, -0.06), (-0.075, 1.41, -0.185)], 0.014, bone="chest")


def relief(name, p, n):
    one = np.ones(len(p))
    if name in ("suit", "legs"):
        # Cloth gathers around joints: long folds, warped so that no two look the same.
        warp = fractal(p, 5, 3)[:, None] * 0.22
        folds = 1 - np.abs(2 * noise((p + warp) * np.array([1.0, 2.6, 1.0]), 13, 1) - 1)
        seam = np.exp(-(p[:, 2] / 0.0035) ** 2) if name == "legs" else np.exp(-((np.abs(p[:, 0]) - 0.055) / 0.003) ** 2) * (p[:, 1] < 1.24)
        weave = noise(p, 420, 2) - 0.5
        return 0.0085 * (folds ** 2 - 0.4) - 0.0022 * seam + 0.0005 * weave, one * (0.84 + 0.22 * folds) * (1 - 0.4 * seam)
    if name == "shell":
        line = np.exp(-((p[:, 1] - 1.735) / 0.0026) ** 2) * (p[:, 1] > 1.5) + np.exp(-((p[:, 2] + 0.045) / 0.0026) ** 2) * (p[:, 1] > 1.5) * (np.abs(p[:, 0]) > 0.03)
        return -0.0022 * np.minimum(line, 1), 1 - 0.65 * np.minimum(line, 1)
    if name == "strap":
        return 0.0006 * np.sign(np.sin(p[:, 1] * 900)), one
    if name == "rubber":
        return 0.0012 * (noise(p, 60, 4) - 0.5), one * (0.85 + 0.3 * noise(p, 25, 6))
    return 0 * one, one * (0.9 + 0.2 * noise(p, 30, 7))


if "--preview" in ARGS:
    ob = high(s, relief)
    show(ob)
    mid = (0, 0.92, 0)
    studio(ARGS[ARGS.index("--preview") + 1], [("a", (1.6, 1.4, 3), mid, 2.05), ("b", (-1.8, 1.5, -3), mid, 2.05), ("c", (3, 1.1, 0.0), mid, 2.05), ("d", (0.7, 1.8, 2.2), (0, 1.48, 0), 0.95)])
    sys.exit()

exec(open(os.path.join(HERE, "rig.py"), encoding="utf-8").read())

# Rest pose has the arms at 45 degrees. All angles below start from hanging arms.
rig = Rig(BONES, lower=-40, legs=dict(hip=(0.93, 0.0), thigh=0.42, shin=0.40, ankle=0.11))
S, C = math.sin, math.cos
TAU = math.tau


def arms(up_l, up_r, bend_l, bend_r, out=6):
    return {"upperarm.L": (up_l, 0, out), "upperarm.R": (up_r, 0, -out), "forearm.L": (bend_l, 0, 0), "forearm.R": (bend_r, 0, 0)}


def gait(stride, duty, lift, crouch, lean, swing, elbow, bob, sway):
    """Steps from foot targets: on the ground a foot moves back evenly, in the air it swings forward."""
    def pose(t):
        p = {}
        hy = -crouch + bob * C(2 * TAU * (t - 0.10))
        for side, off in ((".L", 0.0), (".R", 0.5)):
            u = (t + off) % 1
            if u < duty:
                k = u / duty
                z, y, pitch = stride * (0.5 - k), 0.05 * max(0, k - 0.55) / 0.45, 45 * max(0, k - 0.55) / 0.45 - 12 * max(0, 0.2 - k) / 0.2
            else:
                k = (u - duty) / (1 - duty)
                e = k * k * (3 - 2 * k)
                z, y, pitch = stride * (e - 0.5), 0.05 * (1 - k) + lift * S(math.pi * min(1, k * 1.1)) ** 1.3 if k * 1.1 < 1 else 0, 45 + (-57) * e
            p |= rig.leg(side, hy, 0.0, y, z, pitch)
        s = C(TAU * t)  # the left foot is in front at t = 0, so the left arm is behind
        p |= arms(swing * s - crouch * 60, -swing * s - crouch * 60, elbow - 12 * s, elbow + 12 * s, 8)
        p |= {"loc": (0, hy, 0), "spine": (lean * 0.6, sway * s, 0), "chest": (lean * 0.6, sway * 1.2 * s, 0), "neck": (-lean * 0.5, -sway * s, 0), "head": (-lean * 0.7, -sway * 1.2 * s, 0)}
        return p
    return pose


def still(crouch, lean, up, bend, wide=0.0):
    def pose(t):
        b = S(TAU * t)
        hy = -crouch + 0.004 * b
        p = rig.leg(".L", hy, 0, 0, 0.06 + wide, 0) | rig.leg(".R", hy, 0, 0, -0.05 - wide, 0 if wide < 0.05 else 28)
        p |= arms(up + 1.5 * b, up - 1.5 * b, bend, bend, 7 + b)
        return p | {"loc": (0, hy, 0), "spine": (lean * 0.5 + 0.8 * b, 0, 0), "chest": (lean * 0.5 + 1.2 * b, 0, 0), "head": (-lean * 0.8 - b, 3 * S(TAU * t), 0)}
    return pose


rig.clip("idle", 72, still(0.012, 2, 2, -14))
rig.clip("walk", 24, gait(0.82, 0.46, 0.12, 0.035, 7, 32, -48, 0.018, 7), metres=1.78)
rig.clip("run", 20, gait(1.04, 0.36, 0.24, 0.06, 15, 52, -82, 0.028, 10), metres=2.89)
rig.clip("crouch", 72, still(0.36, 34, -34, -52, 0.13))
rig.clip("sneak", 30, gait(0.62, 0.58, 0.07, 0.33, 34, 16, -58, 0.012, 5), metres=1.07)
rig.clip("air", 30, lambda t: rig.leg(".L", 0, 0, 0.26, 0.20, 18) | rig.leg(".R", 0, 0, 0.14, -0.16, 40) | arms(-38 + 3 * S(TAU * t), -18, -46, -40, 34) | {"spine": (8, 0, 0), "head": (-6, 0, 0)})


def lying(t):
    b = S(TAU * t)
    p = {"loc": (0, -0.79, -0.05), "hips": (-86, 0, 0), "spine": (-3 + b, 0, 4), "chest": (2 + 1.5 * b, 0, 5), "neck": (8, 0, 0), "head": (12 + 2 * b, 26, 0),
         "thigh.L": (-52, 0, 8), "shin.L": (80, 0, 0), "foot.L": (-20, 0, 0), "thigh.R": (-4, 0, -9), "shin.R": (6, 0, 0), "foot.R": (22, 0, 0)}
    return p | {"upperarm.L": (6, 0, 48), "forearm.L": (-34, 0, 0), "upperarm.R": (-14, 0, -20), "forearm.R": (-96 + 2 * b, 0, 0)}


rig.clip("downed", 72, lying)
# Upper body only: laid over whatever the legs do.
UP = ("spine", "chest", "neck", "head", "upperarm.L", "forearm.L", "hand.L", "upperarm.R", "forearm.R", "hand.R")
rig.clip("hold", 60, lambda t: arms(4, -18 + 1.5 * S(TAU * t), -26, -62, 9) | {"hand.R": (20, 0, 0)}, only=("upperarm.R", "forearm.R", "hand.R"))
rig.clip("aim", 60, lambda t: {"chest": (2, 14, 0), "head": (-2, -14, 0), "upperarm.R": (-62 + S(TAU * t), 0, 6), "forearm.R": (-30, 0, 0), "upperarm.L": (-68 + S(TAU * t), 0, -28), "forearm.L": (-34, 0, 0)}, only=UP)
# Strikes start at the raised weapon, because the blow counts at once.
rig.keys("swing", 15, [
    (0, {"spine": (-4, 10, 0), "chest": (-8, 22, 0), "head": (6, -24, 0), "upperarm.R": (-150, 0, -26), "forearm.R": (-62, 0, 0), "hand.R": (-14, 0, 0), "upperarm.L": (-34, 0, 16), "forearm.L": (-54, 0, 0)}),
    (4, {"spine": (12, -10, 0), "chest": (16, -22, 0), "head": (-14, 24, 0), "upperarm.R": (-56, 0, 14), "forearm.R": (-14, 0, 0), "hand.R": (26, 0, 0), "upperarm.L": (26, 0, 18), "forearm.L": (-60, 0, 0)}),
    (8, {"spine": (13, -13, 0), "chest": (17, -28, 0), "head": (-14, 30, 0), "upperarm.R": (-22, 0, 24), "forearm.R": (-20, 0, 0), "hand.R": (20, 0, 0), "upperarm.L": (30, 0, 18), "forearm.L": (-56, 0, 0)}),
    (15, {"spine": (3, 0, 0), "chest": (3, 0, 0), "head": (-4, 0, 0), "upperarm.R": (-18, 0, -9), "forearm.R": (-62, 0, 0), "hand.R": (20, 0, 0), "upperarm.L": (4, 0, 9), "forearm.L": (-26, 0, 0)}),
], only=UP)
rig.keys("shoot", 10, [
    (0, {"chest": (-3, 14, 0), "head": (0, -14, 0), "upperarm.R": (-74, 0, 6), "forearm.R": (-36, 0, 0), "upperarm.L": (-79, 0, -28), "forearm.L": (-38, 0, 0)}),
    (10, {"chest": (2, 14, 0), "head": (-2, -14, 0), "upperarm.R": (-62, 0, 6), "forearm.R": (-30, 0, 0), "upperarm.L": (-68, 0, -28), "forearm.L": (-34, 0, 0)}),
], only=UP)
rig.finish(s, relief, faces=6400, far=1700, texture=1024, grip=(-0.598, 0.971, -0.009), views=[
    ("idle", 0), ("walk", 0), ("walk", 6), ("run", 0), ("run", 5), ("crouch", 0), ("sneak", 4), ("air", 0), ("downed", 0), ("swing", 0), ("swing", 4), ("aim", 0)])
