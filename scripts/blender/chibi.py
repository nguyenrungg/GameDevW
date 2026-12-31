"""The default character: a small member of the IT team with a big head, messy hair, headphones and a white and blue jacket.

Nothing about a profession or a secret role is part of it. Looks only: every character uses the same skeleton, clips and rules.
Usage: blender -b --factory-startup --python scripts/blender/chibi.py -- [--draft] [--preview <prefix>] [--poses <prefix>]
"""
import os
HERE, NAME = os.path.dirname(os.path.abspath(__file__)), "chibi"
for part in ("sculpt", "loft"):
    exec(open(os.path.join(HERE, part + ".py"), encoding="utf-8").read())

BONES = {  # parent, start, end
    "root": (None, (0, 0, 0), (0, 0.12, 0)),
    "hips": ("root", (0, 0.47, 0), (0, 0.55, 0)), "spine": ("hips", (0, 0.55, 0), (0, 0.66, 0)), "chest": ("spine", (0, 0.66, 0), (0, 0.84, 0)),
    "neck": ("chest", (0, 0.84, -0.01), (0, 0.905, 0)), "head": ("neck", (0, 0.905, 0), (0, 1.60, 0)), "eyes": ("head", (0, 1.07, 0.22), (0, 1.07, 0.32)), "tuft": ("head", (0.012, 1.60, 0.02), (0.05, 1.70, 0.02)),
}
ARM = 32  # degrees between the arms and straight down in the pose of the model
SHOULDER = (0.178, 0.795, -0.005)


def on_arm(d, x=1):
    a = math.radians(ARM)
    return (x * (SHOULDER[0] + d * math.sin(a)), SHOULDER[1] - d * math.cos(a), SHOULDER[2])


for side, x in ((".L", 1), (".R", -1)):
    BONES |= {
        "shoulder" + side: ("chest", (0.05 * x, 0.80, 0), on_arm(0, x)),
        "upperarm" + side: ("shoulder" + side, on_arm(0, x), on_arm(0.135, x)), "forearm" + side: ("upperarm" + side, on_arm(0.135, x), on_arm(0.265, x)),
        "hand" + side: ("forearm" + side, on_arm(0.265, x), on_arm(0.36, x)),
        "thigh" + side: ("hips", (0.095 * x, 0.46, 0), (0.115 * x, 0.285, 0)), "shin" + side: ("thigh" + side, (0.115 * x, 0.285, 0), (0.135 * x, 0.10, 0)),
        "foot" + side: ("shin" + side, (0.135 * x, 0.10, 0), (0.16 * x, 0.04, 0.12)),
    }
KINDS = ["skin", "ear", "eye", "lash", "brow", "cap", "lock", "ahoge", "cup", "cushion", "band", "shirt", "collar", "jacket", "hem", "placket", "zip", "hood", "pouch",
         "sleeve", "cuffR", "cuffL", "wrist", "device", "hand", "pants", "ankle", "pocket", "strap", "sole", "shoe", "tongue", "lace"]
kit = Kit(KINDS, {n: p for n, (p, _, _) in BONES.items()})


def flat(y, xz):
    """A ring at one height."""
    return np.stack([xz[:, 0], np.full(len(xz), y), xz[:, 1]], 1)


# ---------------------------------------------------------------- head
FACE = np.array([  # height, half width, half depth
    (0.902, 0.10, 0.09), (0.906, 0.185, 0.165), (0.921, 0.240, 0.217), (0.950, 0.273, 0.249), (1.00, 0.293, 0.268), (1.07, 0.302, 0.277), (1.16, 0.305, 0.281),
    (1.27, 0.303, 0.280), (1.38, 0.285, 0.265), (1.47, 0.245, 0.230), (1.54, 0.175, 0.165), (1.575, 0.08, 0.08)])
EDGE = 2.75


def face(x, y):
    w, d = np.interp(y, FACE[:, 0], FACE[:, 1]), np.interp(y, FACE[:, 0], FACE[:, 2])
    return d * max(0, 1 - (abs(x) / w) ** EDGE) ** (1 / EDGE)


kit.loft("head", "skin", [flat(y, ring(a, b, 32, EDGE)) for y, a, b in spline(FACE, 14)], "head", density=1.5)
kit.loft("neck", "skin", [flat(y, ring(r, r * 0.95, 12, 2, (0, -0.005))) for y, r in ((0.83, 0.056), (0.87, 0.053), (0.915, 0.056))], [("head", (0.90, 0.02)), ("neck", (0.85, 0.02)), ("chest", (None, 0))], caps=(False, False))
with kit.at(0.305, 1.035, 0.035, yaw=22):
    kit.loft("ear", "ear", [np.stack([np.full(12, x), 0.062 * s * np.cos(t) * (1 + 0.12 * np.sin(t)), 0.044 * s * np.sin(t)], 1) for t in [np.arange(12) / 12 * math.tau] for x, s in ((-0.03, 0.8), (0.0, 1.0), (0.018, 0.98), (0.028, 0.8), (0.018, 0.55), (0.014, 0.2))], "head", caps=(False, True), mirror=True)
kit.patch("eye", "eye", face, (0.138, 1.072), (0.0385, 0.092), "eyes", lift=0.0055, p=4.5, n=(6, 10), mirror=True, density=3)
kit.patch("lash", "lash", face, (0.143, 1.161), (0.054, 0.0105), "eyes", lift=0.009, p=3, n=(8, 2), mirror=True, turn=3, bend=0.003, density=2)
kit.patch("brow", "brow", face, (0.140, 1.226), (0.047, 0.0085), "head", lift=0.007, p=2.6, n=(8, 2), mirror=True, turn=-4, bend=0.007, density=2)

# ---------------------------------------------------------------- hair
MID, RX, RY, RZ = np.array((0, 1.27, -0.025)), 0.352, 0.365, 0.342


def scalp(az, y, r, up=0.0):
    """A place around the head: degrees from the front towards its left, height, distance (1 lies on the hair)."""
    a, k = math.radians(az), (y - MID[1]) / RY
    out = math.sqrt(max(0.0, 1 - min(k, 1) ** 2)) if k > 0 else 1 - 0.16 * k * k
    p = MID + (RX * math.sin(a) * out * r, y - MID[1] + (r - 1) * RY * max(k, 0) * 0.9, RZ * math.cos(a) * out * r)
    n = np.array((math.sin(a) * max(out, 0.05) / RX, max(k, -0.15) / RY, math.cos(a) * max(out, 0.05) / RZ))
    n = n / np.linalg.norm(n) * (1 - up) + np.array((0, up, 0))
    return p, n / np.linalg.norm(n)


locks = 0


def lock(pts, wide, thick, rings=8, kind="lock", flat_tip=False, ridge=0.8):
    """Strand of hair through (azimuth, height, distance), or through ((x, y, z), normal). Its edges are sharp, its back is flat."""
    global locks
    locks += 1
    at = [scalp(*q) if len(q) > 2 else (np.array(q[0], float), np.array(q[1], float)) for q in pts]
    p = spline([np.concatenate(q) for q in at], rings)
    t = np.linspace(0, 1, rings)
    w, h = (np.interp(t, np.linspace(0, 1, len(q)), q) for q in (wide, thick))
    along = np.gradient(p[:, :3], axis=0)
    out = []
    for i in range(rings):
        d = along[i] / np.linalg.norm(along[i])
        n = p[i, 3:] - d * (p[i, 3:] @ d)
        n /= np.linalg.norm(n)
        s = np.cross(d, n)
        ww, hh = max(w[i], 0.0015), max(h[i], 0.0015)
        out.append([p[i, :3] + s * ww * a + n * hh * b for a, b in ((0, -0.5), (0.6, -0.35), (1, 0), (0.62, ridge * 0.72), (0.12, 1), (-0.45, ridge), (-1, 0), (-0.6, -0.35))])
    kit.loft(f"hair_{locks:02d}", kind, out, "tuft" if kind == "ahoge" else "head", caps=(False, True), sharp=48)


cap = []
for el in np.linspace(-62, 88, 11):
    e = math.radians(el)
    cap.append(flat(1.265 + 0.350 * math.sin(e), ring(0.338 * math.cos(e) ** 0.8, 0.312 * math.cos(e) ** 0.8, 20, 2.15, (0, -0.062))))
kit.loft("hair_cap", "cap", cap, "head", caps=(True, True))
# Fringe: broad pieces with cut ends, longest at the sides of the face.
lock([(4, 1.625, 1.0), (6, 1.52, 1.04), (3, 1.36, 1.05), (0, 1.22, 1.01), (-2, 1.135, 0.96)], (0.035, 0.085, 0.104, 0.086, 0.036), (0.03, 0.045, 0.042, 0.032, 0.014))
lock([(12, 1.60, 1.0), (15, 1.46, 1.02), (14, 1.30, 1.01), (9, 1.175, 0.965)], (0.03, 0.07, 0.066, 0.006), (0.02, 0.036, 0.034, 0.010), 7)
lock([(-8, 1.625, 1.0), (-19, 1.52, 1.05), (-27, 1.37, 1.07), (-29, 1.26, 1.03), (-24, 1.188, 0.98)], (0.035, 0.085, 0.104, 0.080, 0.012), (0.03, 0.045, 0.045, 0.034, 0.012))
lock([(-28, 1.60, 1.0), (-42, 1.48, 1.03), (-50, 1.33, 1.045), (-52, 1.21, 1.01), (-46, 1.128, 0.98)], (0.03, 0.075, 0.088, 0.068, 0.016), (0.025, 0.042, 0.042, 0.032, 0.012))
lock([(16, 1.625, 1.0), (24, 1.53, 1.055), (30, 1.38, 1.07), (31, 1.27, 1.03), (25, 1.196, 0.98)], (0.03, 0.08, 0.100, 0.076, 0.012), (0.03, 0.045, 0.045, 0.034, 0.012))
lock([(34, 1.60, 1.0), (45, 1.48, 1.03), (52, 1.33, 1.045), (53, 1.21, 1.01), (47, 1.122, 0.98)], (0.03, 0.075, 0.088, 0.066, 0.014), (0.025, 0.042, 0.042, 0.032, 0.012))
for s in (-1, 1):  # in front of the headphones
    lock([(s * 50, 1.57, 1.0), (s * 63, 1.42, 1.02), (s * 66, 1.24, 1.02), (s * 65, 1.08, 1.0), (s * 63, 0.978 if s < 0 else 0.995, 0.975)], (0.03, 0.065, 0.068, 0.056, 0.030), (0.025, 0.04, 0.04, 0.032, 0.014), 7)
# Large pieces from the crown that flick outwards at the sides. The last number turns their broad side up.
lock([(-50, 1.655, 1.02), (-68, 1.600, 1.055), (-80, 1.520, 1.10), (-86, 1.462, 1.24, 0.3), (-88, 1.458, 1.46, 0.6)], (0.045, 0.110, 0.115, 0.078, 0), (0.028, 0.042, 0.046, 0.038, 0), 9)
lock([(-66, 1.61, 1.03), (-84, 1.49, 1.09), (-94, 1.375, 1.16, 0.1), (-98, 1.300, 1.29, 0.35), (-99, 1.272, 1.48, 0.6)], (0.045, 0.105, 0.112, 0.078, 0), (0.035, 0.055, 0.055, 0.044, 0), 9)
lock([(-46, 1.60, 1.02), (-61, 1.50, 1.08), (-70, 1.39, 1.12), (-74, 1.315, 1.18, 0.3), (-77, 1.268, 1.29, 0.6)], (0.035, 0.085, 0.088, 0.056, 0), (0.03, 0.05, 0.048, 0.034, 0))
lock([(56, 1.655, 1.02), (72, 1.605, 1.055), (81, 1.535, 1.10), (87, 1.482, 1.22, 0.2), (90, 1.476, 1.43, 0.4)], (0.045, 0.105, 0.108, 0.072, 0), (0.028, 0.042, 0.046, 0.036, 0), 9)
lock([(68, 1.61, 1.03), (85, 1.50, 1.09), (95, 1.39, 1.16, 0.1), (99, 1.322, 1.29, 0.35), (100, 1.302, 1.49, 0.6)], (0.045, 0.105, 0.110, 0.076, 0), (0.035, 0.055, 0.055, 0.044, 0), 9)
lock([(50, 1.60, 1.02), (63, 1.50, 1.08), (71, 1.39, 1.12), (75, 1.315, 1.18, 0.3), (78, 1.265, 1.30, 0.6)], (0.035, 0.085, 0.088, 0.056, 0), (0.03, 0.05, 0.048, 0.034, 0))
# Back of the head: three layers, each ends in points that stand off.
for az, y, r, w in ((120, 1.30, 1.42, 0.118), (148, 1.23, 1.33, 0.125), (176, 1.29, 1.36, 0.125), (-154, 1.22, 1.35, 0.125), (-125, 1.27, 1.42, 0.118)):
    lock([(az * 0.8, 1.655, 1.02), (az * 0.95, 1.57, 1.08), (az, 1.43, 1.12), (az, y + 0.065, 1.18, 0.2), (az * 1.01, y, r, 0.6)], (0.03, 0.10, w, 0.078, 0), (0.03, 0.052, 0.056, 0.044, 0), 9)
for az, y, r, w in ((113, 1.09, 1.30, 0.090), (137, 1.05, 1.30, 0.108), (163, 1.085, 1.27, 0.108), (-170, 1.04, 1.29, 0.108), (-143, 1.075, 1.30, 0.108), (-116, 1.06, 1.31, 0.095)):
    lock([(az, 1.44, 1.0), (az, 1.30, 1.05), (az, 1.18, 1.08), (az * 1.01, y + 0.04, 1.13, 0.2), (az * 1.02, y, r, 0.5)], (0.05, 0.09, w, 0.070, 0), (0.03, 0.045, 0.050, 0.040, 0))
for az, y, r, w in ((116, 0.950, 1.12, 0.080), (142, 0.915, 1.12, 0.092), (168, 0.90, 1.08, 0.094), (-166, 0.915, 1.12, 0.094), (-140, 0.90, 1.09, 0.092), (-115, 0.945, 1.13, 0.080)):
    lock([(az, 1.22, 0.96), (az, 1.10, 1.0), (az, 1.00, 0.99), (az, y, r)], (0.06, w, w * 0.8, 0), (0.03, 0.045, 0.040, 0), 7)
# The curved tuft on top.
Z = (0, 0, 1)
lock([((0.012, 1.60, 0.02), Z), ((0.050, 1.685, 0.022), Z), ((0.078, 1.755, 0.028), Z), ((0.052, 1.822, 0.036), Z), ((-0.030, 1.862, 0.044), Z), ((-0.142, 1.858, 0.050), Z)],
     (0.026, 0.044, 0.060, 0.058, 0.034, 0), (0.024, 0.034, 0.040, 0.034, 0.022, 0), 12, "ahoge")

# ---------------------------------------------------------------- headphones
turn = np.arange(24) / 24 * math.tau + math.pi


def lathe(name, kind, profile, n=24, **kw):
    """Rings around the local x axis from (x, radius)."""
    a = np.arange(n) / n * math.tau + math.pi
    kit.loft(name, kind, [np.stack([np.full(n, x), r * np.cos(a), r * np.sin(a)], 1) for x, r in profile], "head", mirror=True, **kw)


with kit.at(0.366, 1.145, -0.02, yaw=4, roll=3):
    lathe("headphone_cushion", "cushion", ((-0.045, 0.085), (-0.040, 0.108), (-0.022, 0.120), (0.0, 0.117)), 20, caps=(False, False))
    lathe("headphone_cup", "cup", ((-0.008, 0.115), (-0.004, 0.130), (0.024, 0.133), (0.040, 0.124), (0.044, 0.112), (0.039, 0.106), (0.039, 0.103), (0.047, 0.099), (0.047, 0.070), (0.039, 0.066), (0.038, 0.060), (0.046, 0.052), (0.048, 0.02)), 22, caps=(False, True), sharp=38, density=1.6)
for s in (1, -1):  # The band disappears below the hair.
    kit.tube("headphone_arm" + (".L" if s > 0 else ".R"), "band", [(s * 0.385, 1.235, -0.02, 0.014, 0.030), (s * 0.388, 1.30, -0.022, 0.013, 0.028), (s * 0.370, 1.40, -0.024, 0.012, 0.026), (s * 0.31, 1.52, -0.026, 0.012, 0.026)], "head", 8, 6, up=(0, 0, 1), caps=(False, False))

# ---------------------------------------------------------------- clothes
TORSO = [("chest", (0.70, 0.05)), ("spine", (0.57, 0.04)), ("hips", (None, 0))]
kit.loft("shirt", "shirt", [flat(y, ring(a, b, 24, 2.7)) for y, a, b in ((0.505, 0.180, 0.128), (0.56, 0.180, 0.130), (0.66, 0.178, 0.131), (0.75, 0.170, 0.125), (0.81, 0.145, 0.105), (0.845, 0.100, 0.082), (0.858, 0.072, 0.066))], TORSO, density=1.5)
kit.tube("shirt_collar", "collar", [(0.070 * math.sin(a), 0.858 - 0.016 * (0.5 + 0.5 * math.cos(a)), 0.067 * math.cos(a), 0.012, 0.012) for a in np.linspace(math.pi, 3 * math.pi, 17)], "chest", 6, 16, caps=(False, False))
SHELL = np.array([  # height, half width, half depth, half width of the opening
    (0.515, 0.206, 0.152, 0.082), (0.54, 0.212, 0.158, 0.083), (0.60, 0.216, 0.161, 0.084), (0.68, 0.216, 0.161, 0.084), (0.75, 0.209, 0.155, 0.081), (0.80, 0.190, 0.142, 0.075), (0.838, 0.150, 0.118, 0.068), (0.862, 0.110, 0.094, 0.060)])


def shell(y, a, b, gap, thick=0.017, e=2.9, n=22):
    """Cross-section of an open jacket: once around the outside and back along the lining."""
    line = []
    for a_, b_, k in ((a, b, 1), (a - thick, b - thick, -1)):
        t0 = math.asin(min(1, (gap / a_) ** (e / 2)))
        t = np.linspace(t0, math.tau - t0, n)
        s, c = np.sin(t), np.cos(t)
        line.append(np.stack([a_ * np.sign(s) * np.abs(s) ** (2 / e), np.full(n, y), b_ * np.sign(c) * np.abs(c) ** (2 / e)], 1)[::k])
    return np.vstack(line)


def jacket(name, kind, rows, sharp=45, **kw):
    r = [shell(*q) for q in rows]
    kit.loft(name, kind, r, TORSO, caps=(False, False), sharp=sharp, density=1.25)
    n = len(r[0]) // 2
    for end, tag in ((0, "low"), (-1, "top")):
        a, b = r[end][:n], r[end][n:][::-1]
        kit.loft(f"{name}_{tag}", kind, [a, b], TORSO, caps=(False, False), closed=False)


jacket("jacket", "jacket", spline(SHELL, 7))
jacket("jacket_hem", "hem", [(0.500, 0.206, 0.151, 0.080, 0.024), (0.505, 0.215, 0.160, 0.080, 0.032), (0.545, 0.220, 0.165, 0.080, 0.036), (0.552, 0.214, 0.159, 0.080, 0.030)])
for s in (1, -1):  # facing along the opening
    kit.tube("placket" + (".L" if s > 0 else ".R"), "placket", [(s * (g + 0.004), y, b * (1 - ((g + 0.004) / a) ** 2.9) ** (1 / 2.9) + 0.002, 0.011, 0.0075) for y, a, b, g in SHELL[1:]], TORSO, 8, 9, up=(0, 0, 1))
with kit.at(0.142, 0.715, 0.140, yaw=30, pitch=-3):
    kit.slab("pocket_zip", "zip", (0, 0, 0), (0.0085, 0.043, 0.008), "chest", 0.004, 1, mirror=True, density=2)

# Hood, folded down: a thick roll around the neck and the bag behind it.
roll = [(0.079, 0.735, 0.155, 0.014, 0.010), (0.098, 0.795, 0.146, 0.036, 0.018), (0.142, 0.852, 0.092, 0.050, 0.026), (0.172, 0.880, 0.010, 0.054, 0.033), (0.152, 0.890, -0.085, 0.056, 0.038), (0.080, 0.890, -0.150, 0.058, 0.040)]
kit.tube("hood", "hood", roll + [(0, 0.888, -0.168, 0.058, 0.040)] + [(-x, *q) for x, *q in roll[::-1]], "chest", 10, 19, density=1.3)
kit.loft("hood_bag", "pouch", [flat(y, ring(a, b, 20, 2.3, (0, z))) for y, a, b, z in spline([(0.612, 0.020, 0.012, -0.176), (0.630, 0.066, 0.034, -0.186), (0.680, 0.118, 0.060, -0.198), (0.745, 0.152, 0.074, -0.198), (0.810, 0.168, 0.076, -0.180), (0.865, 0.160, 0.066, -0.158), (0.885, 0.120, 0.045, -0.150)], 8)], "chest", density=1.2)

# ---------------------------------------------------------------- arms; -Y runs along the arm
ELBOW = [("upperarm.L", (-0.135, 0.035)), ("forearm.L", (None, 0))]


def tube_y(rows, n=16, e=2.2):
    return [flat(y, ring(a, b, n, e, (x, 0), start=-math.pi / 2)) for y, a, b, x in rows]


for right in (False, True):
    x, tag = (-1, ".R") if right else (1, ".L")
    turn_kit = kit.m
    kit.m = (FLIP if right else Matrix.Identity(4))
    chain = ELBOW if not right else [(twin(n), a) for n, a in ELBOW]
    with kit.at(*SHOULDER, roll=ARM):
        end = -0.180 if right else -0.232
        rows = [(0.082, 0.030, 0.034, -0.012), (0.066, 0.066, 0.070, -0.008), (0.030, 0.090, 0.095, 0.0), (-0.025, 0.100, 0.106, 0.004), (-0.085, 0.103, 0.109, 0.004), (-0.135, 0.101, 0.106, 0.002)]
        rows += [(-0.168, 0.099, 0.103, 0.0), (end, 0.088, 0.092, 0.0)] if right else [(-0.185, 0.094, 0.098, 0.0), (-0.218, 0.086, 0.090, 0.0), (end, 0.074, 0.078, 0.0)]
        kit.loft("sleeve" + tag, "sleeve", tube_y(spline(rows, 10)), chain, density=1.2)
        if right:  # The right sleeve is pushed up, so that the device on the wrist can be seen.
            kit.loft("cuff.R", "cuffR", tube_y([(-0.160, 0.096, 0.100, 0), (-0.163, 0.105, 0.109, 0), (-0.194, 0.103, 0.107, 0), (-0.198, 0.090, 0.094, 0), (-0.190, 0.066, 0.070, 0)]), chain, caps=(False, False), sharp=38)
            kit.loft("wrist_band", "wrist", tube_y([(-0.170, 0.066, 0.070, 0), (-0.200, 0.072, 0.076, 0), (-0.262, 0.068, 0.073, 0), (-0.270, 0.060, 0.065, 0)]), "forearm.R", caps=(False, True))
            with kit.at(0.072, -0.232, 0.022, yaw=-18):
                kit.slab("device_body", "device", (0.010, 0, 0), (0.021, 0.036, 0.036), "forearm.R", 0.009, density=2.5)
                kit.slab("device_foot", "wrist", (-0.008, 0, 0), (0.012, 0.028, 0.050), "forearm.R", 0.006, 1)
        else:
            kit.loft("cuff.L", "cuffL", tube_y([(-0.216, 0.078, 0.082, 0), (-0.219, 0.088, 0.092, 0), (-0.254, 0.082, 0.086, 0), (-0.259, 0.072, 0.076, 0), (-0.250, 0.05, 0.054, 0)]), "forearm.L", caps=(False, False), sharp=38)
    kit.m = turn_kit
with kit.at(*on_arm(0.265), roll=ARM):
    kit.loft("wrist", "hand", tube_y([(0.05, 0.040, 0.043, 0), (-0.02, 0.041, 0.046, 0)], 12), "forearm.L", caps=(False, False), mirror=True)
    kit.loft("palm", "hand", [flat(y, ring(a, b, 14, 3.0, (x, 0), start=-math.pi / 2)) for y, a, b, x in ((-0.004, 0.034, 0.040, 0.002), (-0.016, 0.043, 0.054, 0.003), (-0.045, 0.047, 0.066, 0.004), (-0.080, 0.045, 0.069, 0.004), (-0.104, 0.038, 0.066, 0.001), (-0.114, 0.022, 0.056, -0.004))], "hand.L", mirror=True)
    for i, z in enumerate((0.050, 0.017, -0.016, -0.048)):  # a fist around a grip that points to +Z
        t = (0.0205, 0.0215, 0.0205, 0.0185)[i]
        kit.tube(f"finger{i + 1}", "hand", [(0.012, -0.086, z, t, t * 0.95), (-0.012, -0.124, z, t, t), (-0.050, -0.128, z, t, t), (-0.064, -0.098, z, t * 0.95, t), (-0.030, -0.074, z, t * 0.75, t * 0.8)], "hand.L", 6, 6, up=(0, 0, 1), mirror=True)
    kit.tube("thumb", "hand", [(-0.004, -0.034, 0.052, 0.022, 0.022), (-0.032, -0.050, 0.074, 0.023, 0.022), (-0.060, -0.078, 0.072, 0.021, 0.021), (-0.068, -0.098, 0.060, 0.013, 0.013)], "hand.L", 6, 6, up=(1, 0, 0), mirror=True)

# ---------------------------------------------------------------- legs
kit.loft("pants_top", "pants", [flat(y, ring(a, b, 24, 2.6)) for y, a, b in ((0.395, 0.055, 0.060), (0.410, 0.115, 0.100), (0.440, 0.170, 0.124), (0.480, 0.186, 0.134), (0.525, 0.184, 0.132))], "hips", caps=(True, False))


def leg_x(y):
    return float(np.interp(y, (0.10, 0.285, 0.46), (0.135, 0.115, 0.095)))


LEG = [("thigh.L", (0.285, 0.035)), ("shin.L", (None, 0))]
kit.loft("pants_leg", "pants", [flat(y, ring(a, b, 18, 2.5, (leg_x(y) + 0.004, 0))) for y, a, b in ((0.515, 0.050, 0.060), (0.500, 0.080, 0.095), (0.450, 0.094, 0.116), (0.390, 0.099, 0.118), (0.340, 0.103, 0.118), (0.285, 0.107, 0.120), (0.240, 0.112, 0.121), (0.206, 0.114, 0.121), (0.192, 0.107, 0.114), (0.189, 0.080, 0.086))], LEG, mirror=True, density=1.1)
kit.loft("pants_ankle", "ankle", [flat(y, ring(a, a * 1.08, 16, 2.3, (leg_x(y), -0.004))) for y, a in ((0.205, 0.080), (0.180, 0.085), (0.130, 0.076))], "shin.L", caps=(False, False), mirror=True)
with kit.at(0.216, 0.355, 0.004, roll=5):
    kit.slab("cargo_pocket", "pocket", (0, 0, 0), (0.021, 0.062, 0.058), "thigh.L", 0.010, 1, mirror=True)
    kit.slab("cargo_flap", "strap", (0.004, 0.040, 0), (0.024, 0.017, 0.064), "thigh.L", 0.006, 1, mirror=True)
    kit.slab("cargo_strap", "strap", (0.004, -0.026, 0), (0.024, 0.017, 0.064), "thigh.L", 0.006, 1, mirror=True)

# ---------------------------------------------------------------- shoes, turned a little outwards
with kit.at(0.140, 0, -0.004, yaw=10, scale=1.13):
    def print_of(k, n=20):
        """Outline of the sole: round at the heel, broad at the ball of the foot."""
        p = ring(0.090 * k, 0.152 * k, n, 3.1)
        z = p[:, 1] / 0.152
        return np.stack([p[:, 0] * (0.90 + 0.13 * ease(-0.7, 0.5, z)), p[:, 1] + 0.042], 1)
    kit.loft("sole", "sole", [flat(y, print_of(k)) for y, k in ((0.0, 0.93), (0.006, 0.985), (0.014, 1.0), (0.050, 1.0), (0.058, 0.965))], "foot.L", mirror=True, sharp=36)
    rows = spline([(-0.103, 0.040, 0.105), (-0.094, 0.064, 0.165), (-0.060, 0.075, 0.182), (-0.010, 0.078, 0.180), (0.040, 0.079, 0.160), (0.085, 0.081, 0.137), (0.125, 0.080, 0.124), (0.155, 0.070, 0.108), (0.174, 0.050, 0.086), (0.181, 0.030, 0.070)], 11)
    kit.loft("shoe", "shoe", [np.stack([q[:, 0], np.maximum(0.052 + (h - 0.052) * np.where(q[:, 1] > 0, q[:, 1], 0), 0.050), np.full(16, z)], 1) for z, w, h in rows for q in [ring(w, 1, 16, 2.8)]], "foot.L", mirror=True, density=1.4)
    with kit.at(0, 0.156, 0.119, pitch=-13):
        kit.slab("shoe_tongue", "tongue", (0, 0.004, 0), (0.054, 0.040, 0.019), "foot.L", 0.012, mirror=True, taper=-0.06, density=1.8)
    with kit.at(0, 0.124, 0.133, pitch=-52):
        kit.slab("shoe_lace", "lace", (0, 0, 0), (0.058, 0.017, 0.012), "foot.L", 0.007, 1, mirror=True)

# ---------------------------------------------------------------- colours
C = {k: hexa(v) for k, v in dict(
    skin="#f8c9ad", blush="#f29a8c", shade="#e29f90", ink="#15152b", ink2="#35314f", hair="#34324f", hair_hi="#5d5a85", hair_lo="#1d1c33", white="#eef1f8", shade_w="#b9c2e2", cobalt="#2760d2",
    deep="#1b3c94", sky="#5fb4f5", cyan="#39d5ff", navy="#23253f", navy_hi="#33365a", black="#14162a", rubber="#dfe6f4").items()}


def mix(a, b, k):
    k = np.clip(np.asarray(k, float), 0, 1)[..., None]
    return np.asarray(a) * (1 - k) + np.asarray(b) * k


def line(d, w, soft=0.0010):
    """1 on a line, from the distance to its middle."""
    return 1 - np.clip((np.abs(d) - w) / soft + 0.5, 0, 1)


def inside(d, soft=0.0010):
    return np.clip(-d / soft + 0.5, 0, 1)


def box2(x, y, w, h, r=0.0):
    a, b = np.abs(x) - w + r, np.abs(y) - h + r
    return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r


def folds(p, freq=9.0, seed=1, stretch=(1, 2.3, 1)):
    w = fractal(p, 6, seed, 2)[:, None] * 0.16
    return 1 - np.abs(2 * noise((p + w) * np.array(stretch), freq, seed) - 1)


def paint(kind, P, N, L, UV, ao):
    """Base colour, roughness, metal, share of the player's colour, glow, height."""
    n = len(P)
    zero, u, v = np.zeros(n), UV[:, 0], UV[:, 1]
    rough, metal, tint, glow, h = zero + 0.8, zero, zero, np.zeros((n, 3)), zero.copy()
    dark = np.clip(ao, 0, 1)
    warm = None
    if kind in ("skin", "ear", "hand"):
        c = np.tile(C["skin"], (n, 1))
        rough = zero + 0.56
        if kind == "skin":
            x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
            # The eyes leave no shadow on the skin: it would stay behind when they close.
            under = ease(0.09, 0.064, np.abs(x - 0.140)) * ease(0.135, 0.112, np.abs(y - 1.072)) * (z > 0)
            dark = dark + (np.maximum(dark, 0.93) - dark) * under
            cheek = np.exp(-(((x - 0.198) / 0.046) ** 2 + ((y - 0.985) / 0.024) ** 2)) * (z > 0)
            c = mix(c, C["blush"], 0.55 * cheek)
            c = mix(c, C["shade"], 0.55 * ease(0.945, 0.905, y) + 0.4 * ease(0.2, 0.30, x) * ease(1.12, 0.95, y))
        if kind == "ear":
            c = mix(c, C["blush"], 0.45 * ease(0.022, 0.012, L[:, 0]) * ease(0.055, 0.03, np.hypot(L[:, 1], L[:, 2])))
        if kind == "hand":
            c = mix(c, C["shade"], 0.35 * ease(-0.02, -0.12, L[:, 1]))
        warm = np.array((0.86, 0.52, 0.47))
    elif kind == "eye":
        c = mix(C["ink2"], C["ink"], ease(0.12, 0.55, v))
        c = mix(c, C["ink2"] * 1.7, 0.75 * inside(box2(u - 0.52, v - 0.115, 0.30, 0.055, 0.04), 0.03))
        rough = zero + 0.22
        dark = zero + 1
    elif kind in ("lash", "brow"):
        c = np.tile(C["ink"] if kind == "lash" else C["hair_lo"], (n, 1))
        dark = zero + 1
    elif kind in ("cap", "lock", "ahoge"):
        c = mix(C["hair_lo"], C["hair"], 1 if kind != "cap" else 0.25)
        c = np.broadcast_to(c, (n, 3)).copy()
        rough = zero + 0.62
        if kind != "cap":
            wave = np.sin(u * 46 + 1.3 * np.sin(v * 5 + P[:, 0] * 7))
            fine = np.sin(u * 118 + 2 * np.sin(v * 7))
            fade = ease(0, 0.12, v) * ease(1.0, 0.86, v)
            h = 0.0006 * wave * fade + 0.0002 * fine * fade
            c = mix(c, C["hair_lo"], 0.22 * ease(0.2, -1, wave) * fade + 0.45 * ease(0.16, 0.0, v))
            # A drawn band of light around the head, broken up by the strands.
            y = P[:, 1] + 0.010 * np.sign(np.sin(u * 30)) + 0.03 * (u - 0.6)
            band = ease(1.432, 1.438, y) * ease(1.486, 1.480, y) * (N[:, 1] > -0.1) * (np.abs(u - 0.58) < 0.22 + 0.05 * np.sin(np.floor(P[:, 0] * 7) * 5))
            if kind == "ahoge":
                band = ease(0.50, 0.53, v) * ease(0.66, 0.63, v) * (N[:, 2] > 0.2)
            c = mix(c, C["hair_hi"], 0.55 * band + 0.18 * ease(0.70, 1.0, v))
    elif kind in ("cup", "cushion", "band"):
        c = np.tile(C["black"], (n, 1))
        rough = zero + (0.82 if kind == "cushion" else 0.38)
        if kind == "cup":
            r = np.hypot(L[:, 1], L[:, 2])
            face_ = N[:, 0] * np.sign(P[:, 0]) > 0.35
            c = mix(c, C["navy_hi"], ease(0.118, 0.128, r))
            on = line(r - 0.0845, 0.0150, 0.0012) * face_
            c = mix(c, C["deep"], ease(0.066, 0.060, r))
            gem = inside(np.abs(L[:, 1]) / 0.017 + np.abs(L[:, 2]) / 0.009 - 1, 0.12) * face_
            thin = line(r - 0.046, 0.0016) * face_
            lit = np.maximum(on, np.maximum(gem, 0.5 * thin))
            c, glow = mix(c, C["cyan"], lit), C["cyan"] * lit[:, None] * (0.72 + 0.28 * ease(0.098, 0.075, r))[:, None]
            rough = rough - 0.12 * on
            metal = 0.25 * ease(0.112, 0.118, r)
            h = -0.0012 * line(r - 0.1265, 0.001)
        if kind == "band":
            c = mix(c, C["cobalt"], line(u - 0.5, 0.05, 0.03) * 0.8)
    elif kind in ("shirt", "collar"):
        c = mix(C["navy"], C["navy_hi"], 0.35 * fractal(P, 7, 3))
        h = 0.0035 * folds(P, 8, 4) ** 2 + 0.00025 * np.sin(P[:, 1] * 2200)
        rough = zero + 0.9
        if kind == "shirt":
            x, y = P[:, 0], P[:, 1] - 0.690
            s3 = math.sqrt(3) / 2
            tri = np.maximum(-y - 0.020, np.maximum(s3 * x + 0.5 * y, -s3 * x + 0.5 * y) - 0.020)  # distance to an equilateral triangle
            on = line(tri, 0.0052, 0.0010) * (P[:, 2] > 0)
            c, glow = mix(c, C["cyan"], on), C["cyan"] * 0.55 * on[:, None]
            h = h * (1 - on) + 0.0008 * on
            c = mix(c, C["black"], 0.7 * line(P[:, 1] - 0.553, 0.0018))
        else:
            c = mix(c, C["black"], 0.4)
    elif kind in ("jacket", "sleeve", "hood", "pouch", "hem", "placket", "cuffR", "cuffL"):
        c = np.tile(C["white"], (n, 1))
        rough = zero + 0.74
        f = folds(P, 7, 9)
        h = 0.0042 * f ** 2 + 0.00022 * noise(P, 600, 2)
        blue = zero.copy()
        if kind == "jacket":
            x, y = np.abs(P[:, 0]), P[:, 1]
            lining = v * 0 + (np.einsum("ij,ij->i", N[:, [0, 2]], P[:, [0, 2]]) < 0)
            navy = ease(0.0, 0.004, x - (0.186 + 0.10 * np.maximum(0, y - 0.70))) * (P[:, 2] > -0.09) * (y > 0.60)
            c = mix(c, C["navy"], navy)
            blue = np.maximum(lining, inside(0.180 - x, 0.004) * (1 - navy) * (P[:, 2] < -0.09) * 0)
            # Diagonal pocket and the seams of the panels.
            t = (x - 0.108) * 0.62 - (y - 0.602) * 0.78
            along = (x - 0.108) * 0.78 + (y - 0.602) * 0.62
            pocket = line(t, 0.0014) * (np.abs(along) < 0.040) * (P[:, 2] > 0) * (1 - lining)
            yoke = line(y - 0.765, 0.0013) * (P[:, 2] < 0) + line(P[:, 0], 0.0012) * (P[:, 2] < 0) * (y < 0.765)
            stitch = line(y - 0.575, 0.0011)
            c = mix(c, C["sky"], 0.9 * pocket)
            c = mix(c, C["shade_w"] * 0.7, 0.8 * np.clip(yoke + stitch, 0, 1) * (1 - lining))
            h = h - 0.0016 * np.clip(pocket + yoke + stitch, 0, 1)
        if kind == "hem":
            front = inside(np.abs(P[:, 0]) - 0.104, 0.002) * (P[:, 2] > 0)
            blue = 1 - front
            c = mix(c, C["sky"], 0.75 * front)
            rib = np.sin(u * 640)
            h = 0.0007 * rib * blue
        if kind == "placket":
            k = (L[:, 0] * np.sign(P[:, 0]) - np.interp(P[:, 1], SHELL[:, 0], SHELL[:, 3])) < 0.004
            blue = k * 1.0
            h = zero
        if kind == "hood":
            front = ease(0.030, 0.060, P[:, 2] + 0.25 * (P[:, 1] - 0.85))
            up = ease(0.15, 0.5, N[:, 1] + 0.35 * N[:, 2])
            blue = 1 - front * up
            c = mix(c, C["sky"], 0.7 * front * line(up - 0.5, 0.25, 0.2))
        if kind == "pouch":
            blue = zero + 1
            seam = line(P[:, 0], 0.0015)
            h = h * 1.4 - 0.002 * seam
        if kind == "sleeve":
            y, out, fwd = L[:, 1], L[:, 0], L[:, 2]
            a = np.arctan2(fwd, out)  # 0 outside, 90 degrees in front
            # A blue panel over the front of the shoulder that ends in a corner, and a tag outside.
            panel = np.maximum(-(a - 0.62) * 0.1, np.maximum(-(y + 0.052 - 0.5 * (a - 1.1) * 0.05), a * 0.1 - 0.21))
            blue = inside(panel, 0.003) * (y < 0.075)
            navy = inside(np.maximum(1.62 - np.abs(a), -(y + 0.09)) * 0.1, 0.003)
            c = mix(c, C["navy"], navy * (1 - blue))
            tag = inside(box2(a * 0.1 + 0.004, y + 0.028, 0.028, 0.0125, 0.003))
            mark = inside(box2(a * 0.1 + 0.010, y + 0.028, 0.015, 0.0022))
            if (P[:, 0] > 0).mean() > 0:  # left arm: a band above the elbow
                left = P[:, 0] > 0
                bandL = inside(np.abs(y + 0.118) - 0.017, 0.0012) * left
                edge = line(np.abs(y + 0.118) - 0.021, 0.0022) * left
                c, blue = mix(c, C["sky"], 0.8 * edge), np.maximum(blue, bandL)
            blue = np.maximum(blue, tag)
            c = mix(c, C["shade_w"] * 0.75, 0.75 * line(y - 0.018 - 0.02 * np.cos(a), 0.0011) * (1 - blue) * (1 - navy))
            h = 0.0055 * folds(P, 9, 21, (1, 2.8, 1)) ** 2 * (1 - tag) - 0.0014 * line(panel, 0.0012) + 0.0006 * tag
        if kind == "cuffR":
            blue = zero + 1
            h = 0.0006 * np.sin(u * 300)
        if kind == "cuffL":
            c = mix(c, C["sky"], 0.32)
            h = 0.0006 * np.sin(u * 300)
        c = mix(c, mix(C["cobalt"], C["deep"], 0.8 * (1 - f)), blue)
        if kind == "sleeve":
            c = mix(c, C["white"], 0.8 * mark)
            blue = blue * (1 - mark)
        tint = blue
        c = c * (1 - 0.10 * (1 - f) * (1 - blue))[:, None]
        warm = np.array((0.55, 0.60, 0.82))
    elif kind == "zip":
        c = mix(C["deep"], C["sky"], line(L[:, 0], 0.0032))
        glow, rough = C["cyan"] * 0.25 * line(L[:, 0], 0.0025)[:, None], zero + 0.45
    elif kind == "wrist":
        c = np.tile(C["black"], (n, 1))
        rough = zero + 0.7
        thin = line(L[:, 1] + 0.232, 0.0014) * (np.abs(np.arctan2(L[:, 2], L[:, 0])) > 0.5)
        c, glow = mix(c, C["cyan"], 0.6 * thin), C["cyan"] * 0.35 * thin[:, None]
        h = -0.001 * line(L[:, 1] + 0.212, 0.001)
    elif kind == "device":
        c = mix(C["cobalt"], C["deep"], ease(0.02, -0.03, L[:, 1]))
        front = L[:, 0] > 0.0295
        r = np.hypot(L[:, 1], L[:, 2])
        screen = inside(box2(L[:, 1], L[:, 2], 0.026, 0.026, 0.006)) * front
        ring_ = line(r - 0.0125, 0.0024) * screen
        dot = inside(r - 0.0045) * screen
        rim = line(box2(L[:, 1], L[:, 2], 0.0265, 0.0265, 0.006), 0.0013) * front
        c = mix(c, C["cobalt"] * 0.5, screen)
        lit = np.maximum(np.maximum(ring_, dot), 0.9 * rim)
        c = mix(c, C["cyan"], lit)
        glow = C["cyan"] * (0.85 * lit + 0.16 * screen)[:, None]
        rough, metal = zero + 0.34 - 0.14 * screen, zero + 0.2 * (1 - screen)
    elif kind in ("pants", "ankle", "pocket"):
        c = mix(C["navy"], C["navy_hi"], 0.4 * fractal(P, 6, 5))
        rough = zero + 0.86
        f = folds(P, 8, 31, (1, 2.4, 1))
        h = 0.0060 * f ** 2 * (kind != "pocket") + 0.00022 * noise(P, 700, 5)
        c = c * (0.82 + 0.26 * f)[:, None]
        if kind == "pants":
            x = np.abs(P[:, 0])
            slash = line((x - 0.142) * 0.9 - (P[:, 1] - 0.474) * 0.42, 0.0034) * (np.abs(P[:, 1] - 0.470) < 0.024) * (P[:, 2] > 0)
            c = mix(c, C["cobalt"], 0.85 * slash)
            tint = slash
            seam = np.clip(line(P[:, 0], 0.0010) * (P[:, 1] > 0.40) + line(P[:, 1] - 0.214, 0.0012), 0, 1)
            fly = line(P[:, 0] + 0.026, 0.0010) * (P[:, 1] > 0.44) * (P[:, 2] > 0)
            c = mix(c, C["black"], 0.75 * np.clip(seam + fly, 0, 1))
            h = h - 0.0015 * np.clip(seam + fly, 0, 1)
        if kind == "ankle":
            h = 0.0008 * np.sin(u * 260)
    elif kind == "strap":
        f = L[:, 2] > 0.034
        c = np.where(f[:, None], mix(C["cobalt"], C["sky"], 0.55), C["cobalt"])
        rough, tint = zero + 0.6, 1.0 - 0.45 * f
        h = -0.0009 * line(box2(L[:, 2], np.abs(L[:, 1] - 0.007) - 0.033, 0.058, 0.012), 0.0008)
    elif kind == "sole":
        y = L[:, 1]
        c = mix(C["rubber"], C["deep"], inside(y - 0.0105))
        groove = line(y - 0.0415, 0.0012) * (y > 0.02)
        side = np.abs(np.arctan2(L[:, 0], L[:, 2] - 0.042))
        c = mix(c, C["shade_w"], 0.75 * groove + 0.55 * line(side - 0.55, 0.012, 0.01) * (y > 0.012) * (y < 0.05))
        h = -0.0012 * groove
        rough = zero + 0.66
        warm = np.array((0.55, 0.60, 0.82))
    elif kind == "shoe":
        x, y, z = np.abs(L[:, 0]), L[:, 1], L[:, 2]
        c = np.tile(C["navy_hi"], (n, 1))
        cap_ = inside(0.130 + 0.35 * np.maximum(0, x - 0.045) - z + 0.0 * y, 0.0015)
        rim = line(0.124 + 0.35 * np.maximum(0, x - 0.045) - z, 0.0040)
        blue = inside(np.maximum(np.maximum(0.056 - x, 0.028 - z), z - 0.082 + 0.35 * (y - 0.06)), 0.0015)
        light = inside(np.maximum(np.maximum(0.054 - x, np.abs(z + 0.4 * (y - 0.10) - 0.018) - 0.009), 0.07 - y), 0.0015)
        heel = inside(np.maximum(z + 0.066, 0.075 - y), 0.0015)
        c = mix(c, C["cobalt"], np.maximum(blue, heel))
        c = mix(c, C["white"], np.maximum(cap_, light))
        c = mix(c, C["black"], 0.8 * rim * (1 - cap_))
        tint = np.maximum(blue, heel) * (1 - light)
        h = -0.0014 * rim
        rough = zero + 0.62 - 0.12 * cap_
    elif kind == "tongue":
        c = np.tile(C["white"], (n, 1))
        front = L[:, 2] > 0.012
        tag = inside(box2(L[:, 0], L[:, 1] - 0.012, 0.031, 0.015, 0.004)) * front
        c = mix(c, C["sky"], tag)
        glow, rough = C["cyan"] * 0.12 * tag[:, None], zero + 0.68
        h = 0.0006 * tag
        warm = np.array((0.55, 0.60, 0.82))
    else:  # lace
        c = np.tile(C["sky"], (n, 1))
        c = mix(c, C["white"], 0.55 * (L[:, 1] > 0.004))
        rough = zero + 0.6
    # Occlusion is drawn as a tinted shadow, like in an illustration, not as dirt.
    shadow = np.array((0.34, 0.33, 0.48)) if warm is None else warm
    k = ease(0.85, 0.15, dark)
    c = c * (1 - k[:, None] * (1 - shadow) * 0.9)
    return c, rough, metal, tint, glow, h


mesh = kit.join("GEO_chibi")
kit.group.hide_render = True  # they lie exactly on the joined mesh and would shade it
print("TRIANGLES", len(mesh.data.polygons), "vertices", len(mesh.data.vertices), "pieces", len(kit.parts), "locks", locks)
draft = "--draft" in ARGS
bake_maps(mesh, 1024 if draft else 2048, paint, KINDS, 16 if draft else 64)
VIEWS = {"front": 0, "back": 180, "left": 90, "right": -90, "front34": -32, "back34": 148}
if "--preview" in ARGS:
    kit.group.hide_render = True
    out = ARGS[ARGS.index("--preview") + 1]
    d = lambda a, r=5, y=1.15: (r * math.sin(math.radians(a)), y, r * math.cos(math.radians(a)))
    want = ARGS[ARGS.index("--views") + 1].split(",") if "--views" in ARGS else VIEWS
    if want[0] in ("card", "figure"):  # pictures for the menu, without a background
        scene.render.film_transparent = True
        for name, size, view in (("card", (640, 760), (d(-30), (0.0, 1.24, 0), 1.6)), ("figure", (1050, 1200), (d(-32), (0, 0.93, 0), 2.1))):
            if name in want:
                sheet(out, [(name, *view)], size, 48)
        sys.exit()
    sheet(out, [(n, d(VIEWS[n]), (0, 0.93, 0), 2.1) for n in want if n in VIEWS] + ([("face", d(-32), (0, 1.32, 0), 1.25)] if "face" in want else []) + ([("body", d(-32), (0, 0.45, 0), 1.05)] if "body" in want else []), (700, 800), 24)
    sys.exit()

# ---------------------------------------------------------------- skeleton and clips
exec(open(os.path.join(HERE, "rig.py"), encoding="utf-8").read())
rig = Rig(BONES, lower=-22, legs=dict(hip=(0.46, 0.0), thigh=0.177, shin=0.187, ankle=0.10))
S, K, TAU = math.sin, math.cos, math.tau
UP = ("spine", "chest", "neck", "head", "tuft", "upperarm.L", "forearm.L", "hand.L", "upperarm.R", "forearm.R", "hand.R")


def arms(up_l, up_r, bend_l, bend_r, out=4, yaw_l=0, yaw_r=0, out_r=None):
    """`up` swings an arm back (+) or forward (-), `out` lifts it to the side, `yaw` turns it to the character's left."""
    return {"upperarm.L": (up_l, yaw_l, out), "upperarm.R": (up_r, yaw_r, -(out if out_r is None else out_r)), "forearm.L": (bend_l, 0, 0), "forearm.R": (bend_r, 0, 0)}


def gait(stride, duty, lift, drop, lean, swing, elbow, bob, sway, roll, splay=0):
    """Steps from foot targets: on the ground a foot moves back evenly, in the air it swings forward. The big head follows late."""
    def pose(t):
        hy = -drop + bob * K(2 * TAU * (t - 0.12))
        p = {}
        for side, off in ((".L", 0.0), (".R", 0.5)):
            u = (t + off) % 1
            if u < duty:
                k = u / duty
                push = max(0, k - 0.6) / 0.4
                z, y, pitch = stride * (0.5 - k), 0.035 * push, 42 * push - 16 * max(0, 0.25 - k) / 0.25
            else:
                k = (u - duty) / (1 - duty)
                e = k * k * (3 - 2 * k)
                z, y, pitch = stride * (e - 0.5), 0.035 * (1 - k) + lift * S(math.pi * k) ** 1.2, 42 - 58 * e
            p |= rig.leg(side, hy, 0.0, y, z, pitch, splay if side == ".L" else -splay)
        s, late = K(TAU * t), K(TAU * (t - 0.09))
        beat = K(2 * TAU * (t - 0.24))
        p |= arms(swing * s, -swing * s, elbow - 10 * s, elbow + 10 * s, 9)
        return p | {"loc": (0.012 * S(TAU * t), hy, 0), "hips": (0, -sway * 0.8 * s, roll * 0.5 * S(TAU * t)), "spine": (lean * 0.55, sway * s, -roll * 0.4 * S(TAU * t)), "chest": (lean * 0.45, sway * 1.1 * s, 0),
                    "neck": (-lean * 0.35, -sway * 0.7 * late, 0), "head": (-lean * 0.5 + 1.6 * beat, -sway * 0.6 * late, roll * S(TAU * (t - 0.06))), "tuft": (0, 0, 7 * K(2 * TAU * (t - 0.36)) + roll * 1.5 * S(TAU * (t - 0.18)))}
    return pose


def feet(hy, l, r, splay=0, hz=0):
    """Both legs from (height, place, heel) of each foot."""
    return rig.leg(".L", hy, hz, *l, splay) | rig.leg(".R", hy, hz, *r, -splay)


def idle(t):
    b, w = S(2 * TAU * t), S(TAU * t)
    hy = -0.004 + 0.003 * b
    p = feet(hy, (0, 0.006, 0), (0, -0.006, 0)) | arms(2 + 2 * b, 2 - 2 * b, -10 - 2 * b, -12 - 2 * b, 3 + 1.5 * b)
    return p | {"loc": (0.008 * w, hy, 0), "hips": (0, 0, 1.2 * w), "spine": (1.2 * b, 0, -0.8 * w), "chest": (1.5 * b, 2 * w, -0.6 * w), "head": (-1.8 * b, 7 * S(TAU * (t - 0.08)), 3.2 * S(TAU * (t - 0.15))), "tuft": (0, 0, 5 * S(2 * TAU * (t - 0.12)))}


def crouch(t):
    b = S(TAU * t)
    hy = -0.170 + 0.004 * b
    p = feet(hy, (0, 0.075, 0), (0.028, -0.085, 34), 14) | arms(-34 + b, -30 - b, -48, -54, 10)
    return p | {"loc": (0, hy, -0.02), "spine": (17, 0, 0), "chest": (15 + 1.5 * b, 0, 0), "neck": (-6, 0, 0), "head": (-19 - 1.5 * b, 5 * b, 0), "tuft": (0, 0, 4 * S(TAU * (t - 0.2)))}


def fall(t):
    b, c = S(TAU * t), K(TAU * t)
    p = feet(0, (0.075 + 0.02 * b, 0.10, 14), (0.045 - 0.02 * b, -0.10, 36), 5) | arms(-16 + 12 * b, -16 - 12 * b, -30, -30, 74 + 8 * c, out_r=74 - 8 * c)
    return p | {"spine": (6, 0, 0), "chest": (4, 0, 3 * b), "head": (8, 0, -3 * b), "tuft": (0, 0, -16 + 5 * c)}


def lying(t, tired=1.0):
    b = S(TAU * t)
    p = {"loc": (0, -0.325, -0.10), "hips": (-74, 0, 0), "spine": (3 + b, 0, 2), "chest": (4 + 1.8 * b, 0, 2), "neck": (4, 0, 0), "head": (5 + 2.5 * b, 15 + 5 * S(TAU * (t - 0.1)), 6),
         "thigh.L": (-58, 0, 10), "shin.L": (84, 0, 0), "foot.L": (-24, 0, 0), "thigh.R": (-16, 0, -10), "shin.R": (10, 0, 0), "foot.R": (14, 0, 0), "tuft": (0, 0, 5 * b)}
    return p | {"upperarm.L": (4, 0, 50), "forearm.L": (-26, 0, 0), "upperarm.R": (-24, 34, -6), "forearm.R": (-38 + 3 * b, 0, 0)}


def typing(t):
    """Both hands work in front of the chest, one after the other."""
    a, c = max(0, S(3 * TAU * t)), max(0, -S(3 * TAU * t))
    return arms(-46 + 7 * a, -46 + 7 * c, -44 + 10 * a, -44 + 10 * c, 2, -14, 14) | {"hand.L": (10 * a, 0, 0), "hand.R": (10 * c, 0, 0), "spine": (5, 0, 0), "chest": (5, 3 * S(TAU * t), 0), "head": (5 + 1.5 * S(2 * TAU * t), 5 * S(TAU * t), 2 * S(TAU * t)), "tuft": (0, 0, 3 * S(3 * TAU * t))}


def revive(t):
    """Kneels and pushes with both hands."""
    b = 0.5 - 0.5 * K(2 * TAU * t)
    hy = -0.205 - 0.012 * b
    p = feet(hy, (0, 0.085, 0), (0.078, -0.135, 62), 12) | arms(-50 + 10 * b, -50 + 10 * b, -22 - 12 * (1 - b), -22 - 12 * (1 - b), 0, -18, 18)
    return p | {"loc": (0, hy, 0), "spine": (18 + 8 * b, 0, 0), "chest": (13 + 7 * b, 0, 0), "neck": (-4, 0, 0), "head": (-14 - 8 * b, 0, 3 * S(TAU * t)), "tuft": (0, 0, 9 * S(2 * TAU * (t - 0.1)))}


rig.clip("Idle", 120, idle)
rig.clip("Walk", 30, gait(0.40, 0.52, 0.055, 0.022, 4, 30, -20, 0.012, 7, 4.5), metres=0.90)
rig.clip("Run", 24, gait(0.47, 0.36, 0.105, 0.040, 11, 46, -62, 0.026, 10, 4), metres=1.60)
rig.clip("Sprint", 20, gait(0.54, 0.30, 0.150, 0.055, 20, 62, -84, 0.034, 13, 3), metres=2.45)
rig.clip("Crouch", 72, crouch)
rig.clip("CrouchWalk", 30, gait(0.30, 0.58, 0.045, 0.160, 32, 14, -50, 0.008, 5, 3, 10), metres=0.62)
rig.keys("Jump", 14, [
    (0, feet(-0.10, (0, 0.03, 0), (0, -0.03, 10), 4) | arms(34, 34, -30, -30, 12) | {"loc": (0, -0.10, 0), "spine": (12, 0, 0), "chest": (9, 0, 0), "head": (-10, 0, 0), "tuft": (0, 0, 10)}),
    (4, feet(0.02, (0.03, -0.03, 40), (0.03, -0.07, 52)) | arms(-70, -70, -20, -20, 34) | {"loc": (0, 0.02, 0), "spine": (-3, 0, 0), "chest": (-4, 0, 0), "head": (-10, 0, 0), "tuft": (0, 0, 20)}),
    (14, feet(0, (0.12, 0.08, 20), (0.06, -0.10, 44), 5) | arms(-46, -30, -44, -38, 46) | {"spine": (7, 0, 0), "chest": (4, 0, 0), "head": (-2, 0, 0), "tuft": (0, 0, 6)})])
rig.clip("Fall", 24, fall)
rig.clip("Downed", 72, lying)
rig.clip("Interact", 60, typing, only=UP)
rig.clip("Revive", 48, revive)
rig.clip("Hold", 60, lambda t: arms(0, -20 + 1.5 * S(TAU * t), 0, -56, 4) | {"hand.R": (12, 0, 0)}, only=("upperarm.R", "forearm.R", "hand.R"))


def aim(kick=0.0, t=0.0):
    a = 1.2 * S(TAU * t)
    return arms(-76 + a + 6 * kick, -72 + a + 6 * kick, -10 - 22 * kick, -8 - 22 * kick, 0, -34, 14) | {"chest": (2 - 5 * kick, 8, 0), "head": (-2 + 2 * kick, -8, 4), "tuft": (0, 0, 12 * kick)}


rig.clip("Aim", 60, lambda t: aim(0, t), only=UP)
rig.keys("Shoot", 10, [(0, aim(1)), (3, aim(0.45)), (10, aim())], only=UP)
# The blow counts at once, so the clip starts with the weapon already drawn back. It sweeps past the big head, not over it.
rig.keys("Attack", 15, [
    (0, arms(-24, -84, -50, -30, 12, 0, -72, 0) | {"spine": (0, -12, 0), "chest": (-4, -24, 0), "head": (2, 28, -4), "hand.R": (34, 0, 0), "tuft": (0, 0, -10)}),
    (4, arms(22, -80, -44, -8, 16, 0, 22, 0) | {"spine": (8, 10, 0), "chest": (8, 24, 0), "head": (-8, -26, 5), "hand.R": (66, 0, 0), "tuft": (0, 0, 16)}),
    (8, arms(28, -66, -40, -18, 16, 0, 46, 0) | {"spine": (8, 14, 0), "chest": (9, 30, 0), "head": (-8, -34, 6), "hand.R": (60, 0, 0), "tuft": (0, 0, -6)}),
    (15, arms(0, -20, -10, -56, 4) | {"spine": (2, 0, 0), "chest": (2, 0, 0), "head": (-3, 0, 0), "hand.R": (12, 0, 0)})], only=UP)
rig.keys("Hurt", 12, [
    (0, arms(-30, -30, -40, -40, 22) | {"spine": (-10, 8, 0), "chest": (-12, 10, 5), "head": (-9, -14, 11), "tuft": (0, 0, 24)}),
    (4, arms(-46, -46, -66, -66, 14) | {"spine": (10, -3, 0), "chest": (10, -4, -2), "head": (11, 5, -6), "tuft": (0, 0, -16)}),
    (12, arms(2, 2, -10, -12, 3) | {"tuft": (0, 0, 4)})], only=UP)
rig.keys("Death", 45, [
    (0, feet(-0.02, (0, 0.02, 0), (0, -0.03, 0)) | arms(-34, -34, -44, -44, 20) | {"loc": (0, -0.02, 0), "spine": (-8, 0, 0), "chest": (-10, 0, 4), "head": (-12, 0, 8), "tuft": (0, 0, 18)}),
    (8, feet(-0.12, (0, 0.06, 0), (0, -0.05, 24), 6) | arms(-20, -20, -20, -20, 34) | {"loc": (0, -0.12, -0.02), "spine": (14, 4, 0), "chest": (12, 4, 0), "head": (14, 0, -10), "tuft": (0, 0, -14)}),
    (20, lying(0)),
    (26, lying(0.25)),
    (36, lying(0) | {"loc": (0, -0.335, -0.10), "hips": (-77, 0, 0), "thigh.L": (-8, 0, 12), "shin.L": (8, 0, 0), "foot.L": (24, 0, 0), "thigh.R": (-6, 0, -12), "shin.R": (6, 0, 0), "foot.R": (24, 0, 0), "upperarm.L": (2, 0, 62), "forearm.L": (-8, 0, 0),
                     "upperarm.R": (2, 0, -62), "forearm.R": (-8, 0, 0), "head": (4, 24, 10), "tuft": (0, 0, -12)}),
    (45, lying(0) | {"loc": (0, -0.335, -0.10), "hips": (-77, 0, 0), "thigh.L": (-6, 0, 13), "shin.L": (6, 0, 0), "foot.L": (26, 0, 0), "thigh.R": (-4, 0, -13), "shin.R": (4, 0, 0), "foot.R": (26, 0, 0), "upperarm.L": (2, 0, 64), "forearm.L": (-6, 0, 0),
                     "upperarm.R": (2, 0, -64), "forearm.R": (-6, 0, 0), "head": (5, 27, 11), "tuft": (0, 0, 0)})])

# ---------------------------------------------------------------- skin, light copy, files
for b in rig.ob.pose.bones:
    b.rotation_quaternion, b.location = (1, 0, 0, 0), (0, 0, 0)
for key in ("piece", "corner", "local", "kind"):
    mesh.data.attributes.remove(mesh.data.attributes[key])
mesh.data.uv_layers.remove(mesh.data.uv_layers["loc"])
light = mesh.copy()
light.data = mesh.data.copy()
light.name = light.data.name = "GEO_chibi_LOD1"
scene.collection.objects.link(light)
use(light)
d = light.modifiers.new("Decimate", "DECIMATE")
d.ratio = 3600 / len(light.data.polygons)
bpy.ops.object.modifier_apply(modifier=d.name)
skin = bpy.data.materials[NAME]
for ob in kit.parts:
    ob.data.materials.clear()
    ob.data.materials.append(skin)
    ob.data.uv_layers.remove(ob.data.uv_layers["loc"])
for ob in (mesh, light, *kit.parts):
    ob.parent = rig.ob
    ob.modifiers.new("Armature", "ARMATURE").object = rig.ob
print("TRIANGLES", light.name, len(light.data.polygons))
a = math.radians(ARM)
wrist = on_arm(0.265, -1)
grip = (wrist[0] + 0.036 * math.cos(a) - 0.104 * math.sin(a), wrist[1] - 0.036 * math.sin(a) - 0.104 * math.cos(a), wrist[2])
rig.ob["character"] = json.dumps({"metres": rig.metres, "once": rig.once, "only": rig.only, "grip": grip, "lower": rig.lower})
if "--poses" in ARGS:
    out = ARGS[ARGS.index("--poses") + 1]
    light.hide_render = True
    tracks = rig.ob.animation_data.nla_tracks
    want = [p.split(":") for p in ARGS[ARGS.index("--at") + 1].split(",")] if "--at" in ARGS else []
    for name, frame, *turned in want:
        for t in tracks:
            t.mute = t.name not in ("Idle", name)  # clips of the upper body need legs to stand on
        scene.frame_set(int(frame))
        r = math.radians(float(turned[0]) if turned else -40)
        sheet(f"{out}_{name}", [(frame, (5 * math.sin(r), 1.6, 5 * math.cos(r)), (0, 0.85, 0), 2.1)], (420, 460), 8)
    for t in tracks:
        t.mute = True
    sys.exit()
scene.frame_set(0)
os.makedirs(SCENES, exist_ok=True)
for im in bpy.data.images:
    if im.name.startswith(NAME + "_") and not im.name.endswith("height"):
        im.pack()
kit.group.hide_viewport = True  # the pieces to edit; the joined mesh is what the game gets
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SCENES, NAME + ".blend"), compress=True)
for t in rig.ob.animation_data.nla_tracks:
    t.mute = False
bpy.ops.object.select_all(action="DESELECT")
for ob in (rig.ob, mesh, light):
    ob.select_set(True)
path = os.path.join(RAW, NAME + ".glb")
bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_apply=False, export_extras=True, export_cameras=False, export_lights=False,
                          export_animations=True, export_animation_mode="NLA_TRACKS", export_force_sampling=True, export_optimize_animation_size=False, export_vertex_color="NONE",
                          export_image_format="AUTO", export_tangents=False)
print("EXPORT OK", os.path.getsize(path))
