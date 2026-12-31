"""How each of the other characters differs from the first one. Runs in the namespace of roster.py.

`before` leaves out or reshapes pieces of the first character, `hair` and `after` add new ones. `palette` replaces its colours,
`kinds` does so for one material only, `paint` paints new materials, `deco` paints on top of an existing one.
"""


def nothing():
    pass


def tee(base, high, lines, ink, glow=0.0, wide=0.0045, dy=0.0, extra=None):
    """The shirt with a sign on the chest."""
    def f(P, N, L, UV):
        k = Look(mix(hexa(base), hexa(high), 0.35 * fractal(P, 7, 3)), len(P), 0.9)
        k.h = 0.0035 * folds(P, 8, 4) ** 2 + 0.00025 * np.sin(P[:, 1] * 2200)
        if extra:
            extra(k, P)
        s = inside(stroke(P[:, 0], P[:, 1] - 0.690 - dy, lines) - wide) * (P[:, 2] > 0)
        k.h = k.h * (1 - s) + 0.0008 * s
        return k.put(ink, s, glow)
    return f


def cups(shell, ring_, middle, core, light, ring_glow=0.0):
    """Headphone cups: dark or light shell, a broad ring, a round middle with a lit mark."""
    def f(P, N, L, UV):
        k = Look(hexa(shell), len(P), 0.40)
        r = np.hypot(L[:, 1], L[:, 2])
        out = N[:, 0] * np.sign(P[:, 0]) > 0.35
        k.put(ring_, inside(np.abs(r - 0.0845) - 0.0165, 0.0012) * out, ring_glow)
        k.put(middle, inside(r - 0.066, 0.0014) * out)
        k.put(core, inside(np.abs(r - 0.047) - 0.0022, 0.0012) * out, 0.35)
        k.put(light, inside(np.abs(L[:, 1]) / 0.026 + np.abs(L[:, 2]) / 0.014 - 1, 0.10) * out, 0.9)
        k.metal = k.metal + 0.2 * (r > 0.115)
        return k
    return f


def solid(color, rough=0.6, fold=0.0):
    def f(P, N, L, UV):
        k = Look(hexa(color), len(P), rough)
        k.h = fold * folds(P, 7, 13) ** 2
        return k
    return f


def fringe():
    run_part("# Fringe: broad pieces", "# Large pieces from the crown")


def under_cap(dark=True):
    """Hair below a cap: the fringe, short pieces that stand off below the rim at the sides, and the back of the neck."""
    hair_cap()
    fringe()
    for s in (-1, 1):
        lock([(s * 74, 1.42, 0.98), (s * 80, 1.33, 1.03), (s * 84, 1.265, 1.14, 0.2), (s * 87, 1.235, 1.34, 0.5)], (0.05, 0.080, 0.060, 0), (0.03, 0.045, 0.038, 0), 7)
    for az, y, r, w in ((112, 1.13, 1.22, 0.095), (138, 1.08, 1.24, 0.108), (164, 1.12, 1.20, 0.108), (-168, 1.07, 1.23, 0.108), (-142, 1.11, 1.22, 0.108), (-115, 1.09, 1.22, 0.095)):
        lock([(az, 1.42, 0.98), (az, 1.30, 1.02), (az, 1.20, 1.05), (az * 1.01, y + 0.04, 1.09, 0.2), (az * 1.02, y, r, 0.5)], (0.05, 0.09, w, 0.070, 0), (0.03, 0.045, 0.050, 0.040, 0))
    neck_hair()


def neck_hair():
    for az, y, r, w in ((122, 0.940, 1.10, 0.098), (152, 0.92, 1.08, 0.105), (180, 0.91, 1.06, 0.105), (-150, 0.92, 1.08, 0.105), (-120, 0.935, 1.10, 0.098)):
        lock([(az, 1.20, 0.96), (az, 1.08, 1.0), (az, y, r)], (0.07, w, 0), (0.03, 0.045, 0), 5)


def hair_cap():
    run_part("cap = []", "# Fringe: broad pieces")


# ================================================================ 2: fluffy white hair, pale headphones, dark jacket
def snow_before():
    DROP.extend(["headphone_arm"])
    WARP.append((JACKET, torso(0.05, 0.022)))
    WARP.append((("sleeve", "cuff"), on(lambda y: 1 + 0.05 * ease(-0.02, -0.12, y))))


def snow_hair():
    hair_cap()
    # Broad soft pieces; the middle one is the longest and has a cut end.
    for az0, az1, tip, w, end, split in ((-1, -3, 1.128, 0.102, 0.046, 0), (14, 9, 1.180, 0.066, 0.006, 0), (-27, -23, 1.182, 0.106, 0.010, 0), (-49, -45, 1.112, 0.092, 0.014, 0), (29, 25, 1.200, 0.102, 0.008, 0), (51, 47, 1.105, 0.092, 0.012, 0)):
        lock([(az0 * 0.7, 1.625, 1.0), (az0, 1.53, 1.055), (az0 * 1.05, 1.38, 1.075), (az1 * 1.05, (tip + 1.38) / 2 - 0.03, 1.04), (az1, tip, 0.98)], (0.030, w * 0.85, w * 1.02, w * 0.84, end), (0.03, 0.048, 0.050, 0.040, 0.014), 7)
    for s in (-1, 1):
        lock([(s * 55, 1.56, 1.0), (s * 66, 1.42, 1.02), (s * 68, 1.26, 1.03), (s * 66, 1.12, 1.0), (s * 63, 1.03, 0.98)], (0.03, 0.062, 0.064, 0.050, 0.006), (0.025, 0.042, 0.042, 0.034, 0.012), 7)
    # Tufts that point outwards, in front of the band and behind it.
    for s in (-1, 1):
        for az, top, y, r, w, az1 in ((56, 1.64, 1.500, 1.27, 0.090, 66), (63, 1.56, 1.330, 1.27, 0.080, 70), (112, 1.63, 1.455, 1.40, 0.105, 110), (110, 1.53, 1.300, 1.42, 0.100, 109)):
            y += 0.018 * s
            lock([(s * az * 0.9, top, 1.02), (s * az, top - 0.075, 1.07), (s * (az + az1) / 2, (top + y) / 2 - 0.02, 1.12), (s * az1, y + 0.045, 1.17, 0.15), (s * az1, y, r, 0.45)], (0.04, w * 0.95, w * 1.05, w * 0.72, 0), (0.03, 0.050, 0.055, 0.044, 0), 7)
    for az, y, r, w in ((138, 1.35, 1.34, 0.120), (178, 1.32, 1.32, 0.130), (-140, 1.34, 1.34, 0.120)):
        lock([(az * 0.8, 1.655, 1.02), (az * 0.95, 1.58, 1.08), (az, 1.47, 1.12), (az, y + 0.05, 1.17, 0.2), (az * 1.01, y, r, 0.6)], (0.03, 0.12, w, 0.088, 0), (0.03, 0.055, 0.060, 0.048, 0), 7)
    for az, y, r, w in ((117, 1.17, 1.34, 0.110), (155, 1.13, 1.33, 0.125), (-165, 1.155, 1.32, 0.125), (-122, 1.14, 1.34, 0.115)):
        lock([(az, 1.46, 1.02), (az, 1.34, 1.07), (az, 1.24, 1.10), (az * 1.01, y + 0.04, 1.15, 0.2), (az * 1.02, y, r, 0.5)], (0.05, 0.11, w, 0.084, 0), (0.03, 0.050, 0.055, 0.045, 0), 7)
    for az, y, r, w in ((112, 1.00, 1.22, 0.090), (138, 0.965, 1.22, 0.108), (168, 0.985, 1.19, 0.108), (-164, 0.955, 1.21, 0.108), (-136, 0.99, 1.21, 0.108), (-110, 0.985, 1.22, 0.088)):
        lock([(az, 1.26, 0.98), (az, 1.15, 1.03), (az, 1.06, 1.04), (az, y, r, 0.3)], (0.06, w, w * 0.8, 0), (0.03, 0.050, 0.045, 0), 6)
    neck_hair()
    Z = (0, 0, 1)
    lock([((0.030, 1.60, 0.02), Z), ((0.066, 1.680, 0.024), Z), ((0.074, 1.745, 0.030), Z), ((0.030, 1.796, 0.036), Z), ((-0.045, 1.812, 0.042), Z), ((-0.130, 1.790, 0.046), Z)], (0.028, 0.048, 0.062, 0.058, 0.036, 0), (0.026, 0.038, 0.044, 0.038, 0.024, 0), 11, "ahoge")


def snow_after():
    arc("band", 0.412, 1.692, 0.042, 0.017, y=1.32)
    cup_arms(0.010, 1.37)
    # A flap pocket on the left chest side of the jacket, and one on each sleeve.
    with kit.at(*SHOULDER, roll=ARM):
        with kit.at(0.102, -0.085, 0.012, yaw=6):
            kit.slab("sleeve_pocket", "trim", (0, 0, 0), (0.011, 0.034, 0.036), "upperarm.L", 0.008, 1, mirror=True)


def snow_jacket(k, P, N, L, UV):
    x, y = np.abs(P[:, 0]), P[:, 1]
    front = P[:, 2] > 0
    k.put("#c9d4ff", inside(np.abs(y - 0.632 - 0.35 * (x - 0.14)) - 0.0028) * (np.abs(x - 0.145) < 0.034) * front)
    k.put("#8f9be0", line(y - 0.777, 0.0022) * (P[:, 2] < 0), 0.1)


def snow_sleeve(k, P, N, L, UV):
    y, a = L[:, 1], np.arctan2(L[:, 2], L[:, 0])
    k.put("#1d1c30", line(y + 0.150, 0.0016))
    k.put("#b9c6ff", inside(stroke(a * 0.1, y + 0.012, [(-0.020, -0.010, 0.0, 0.008), (0.0, 0.008, 0.024, 0.0)]) - 0.0036), 0.1)


STYLE["snow"] = dict(
    before=snow_before, hair=snow_hair, after=snow_after, suit="#4a5796",
    palette=dict(hair="#e6e2f6", hair_hi="#ffffff", hair_lo="#b4acdf", white="#34344f", shade_w="#1b1b2e", cobalt="#4a5796", deep="#323c70", sky="#b9c6ff", cyan="#8fdcff", navy="#2a2a42", navy_hi="#3b3b58", black="#191a2c", rubber="#d9dcf0"),
    kinds=dict(hood=dict(cobalt="#26263c", deep="#1c1c2e"), pouch=dict(cobalt="#2a2a42", deep="#1e1e31"), placket=dict(cobalt="#a9b5ee", deep="#7f8bcb"), cuffR=dict(cobalt="#26263c", deep="#1c1c2e"), cuffL=dict(sky="#26263c", white="#26263c"), sleeve=dict(cobalt="#2b2b44", deep="#212136"),
               jacket=dict(navy="#26263b"), tongue=dict(white="#e8e8f8", sky="#8f9be0"), shoe=dict(white="#e8e8f8"), brow=dict(hair_lo="#8a83bd")),
    paint=dict(shirt=tee("#26263c", "#35354f", both((0, -0.024, 0.012, -0.002), (0.012, -0.002, 0.040, 0.018), (0.012, 0.012, 0.030, 0.026)), "#c3cdff", 0.12, 0.0036), cup=cups("#2f3050", "#e9ecff", "#c8c6f2", "#8fdcff", "#59d2ff", 0.10), arc=lambda P, N, L, UV: Look(hexa("#d8dafa"), len(P), 0.42).put("#8fb8f0", line(UV[:, 0] - 0.5, 0.055, 0.03)), slider=lambda P, N, L, UV: Look(hexa("#3a3b5c"), len(P), 0.4).put("#8fdcff", inside(np.hypot(L[:, 1] * 1.0, L[:, 2]) - 0.008) * (P[:, 1] > 1.2), 0.7),
               cord=solid("#c3cdff", 0.7), trim=lambda P, N, L, UV: Look(hexa("#3b4170"), len(P), 0.7).put("#c3cdff", line(L[:, 1] - 0.016, 0.0022))),
    shade=dict(lock=(0.70, 0.68, 0.88), cap=(0.74, 0.72, 0.90), ahoge=(0.70, 0.68, 0.88)),
    deco=dict(jacket=snow_jacket, sleeve=snow_sleeve))


# ================================================================ 3: pink bob, cat-ear headphones, white and pink jacket
def kitty_before():
    DROP.extend(["headphone_arm", "ear", "wrist_band", "device", "pocket_zip", "cargo"])
    WARP.append((JACKET, torso(0.14, -0.022)))
    WARP.append((("sleeve", "cuff"), on(lambda y: 1 + 0.10 * np.exp(-((y + 0.030) / 0.040) ** 2) - 0.05 * np.exp(-((y + 0.085) / 0.014) ** 2) + 0.14 * np.exp(-((y + 0.140) / 0.040) ** 2))))
    WARP.append((("headphone",), lambda p: p + np.stack([np.sign(p[:, 0]) * 0.052, p[:, 0] * 0, p[:, 0] * 0], 1)))


def kitty_hair():
    hair_cap()
    for az0, az1, tip, w, end in ((0, -1, 1.135, 0.108, 0.050), (-27, -23, 1.200, 0.106, 0.034), (28, 24, 1.205, 0.106, 0.034), (-50, -47, 1.165, 0.090, 0.030), (51, 48, 1.165, 0.090, 0.030)):
        lock([(az0 * 0.7, 1.625, 1.0), (az0, 1.53, 1.055), (az0 * 1.03, 1.38, 1.075), (az1 * 1.05, (tip + 1.38) / 2 - 0.03, 1.045), (az1, tip, 0.985)], (0.030, w * 0.85, w, w * 0.88, end), (0.03, 0.046, 0.048, 0.040, 0.016), 8, ridge=0.9)
    # The bob: long smooth pieces that swing out and turn in at the jaw.
    for az, w, y in ((63, 0.082, 0.925), (88, 0.105, 0.895), (114, 0.110, 0.885), (140, 0.115, 0.880), (167, 0.115, 0.878), (194, 0.115, 0.878), (220, 0.115, 0.880), (246, 0.110, 0.885), (272, 0.105, 0.895), (297, 0.082, 0.925)):
        q = az if az < 180 else az - 360
        lock([(q * 0.9, 1.64, 1.01), (q, 1.55, 1.05), (q, 1.38, 1.08), (q, 1.20, 1.12), (q, 1.05, 1.16), (q, 0.955, 1.145), (q * 0.99, y, 1.04)], (0.030, w * 0.80, w, w * 1.04, w * 1.06, w * 0.96, w * 0.50), (0.03, 0.045, 0.050, 0.050, 0.050, 0.046, 0.022), 9, ridge=0.95)


def kitty_after():
    arc("band", 0.434, 1.694, 0.056, 0.020, y=1.32)
    cup_arms(0.042, 1.38)
    cat_ears(0.268, 1.585, -0.012, 1.28, tilt=17)
    # Heart-shaped pull on the zip, and rolled ends of the trousers.
    kit.loft("trouser_roll", "trim", [flat(y, ring(a, a * 1.06, 18, 2.4, (leg_x(0.2) + 0.004, 0))) for y, a in ((0.186, 0.100), (0.184, 0.118), (0.196, 0.126), (0.224, 0.125), (0.232, 0.117), (0.230, 0.106))], "shin.L", caps=(False, False), mirror=True)
    with kit.at(0.226, 0.375, 0.004, roll=5):
        kit.slab("side_pocket", "pocket", (0, 0, 0), (0.014, 0.046, 0.046), "thigh.L", 0.010, 1, mirror=True)


PINK, HOT = "#f58cc0", "#ea5a9f"


def kitty_jacket(k, P, N, L, UV):
    x, y, front = np.abs(P[:, 0]), P[:, 1], P[:, 2] > 0
    out = np.einsum("ij,ij->i", N[:, [0, 2]], P[:, [0, 2]]) > 0
    k.put(PINK, inside(np.abs(y - 0.592) - 0.0075) * out)
    k.put(PINK, inside(y - 0.572) * out)
    heart = np.abs(P[:, 0] + 0.135) * 1.0
    hy = y - 0.715
    k.put(HOT, inside(np.hypot(heart, hy - 0.62 * np.sqrt(heart * 0.02 + 1e-9) * 1.0) - 0.0145, 0.0015) * front * out)
    k.put(PINK, inside(np.abs(y - 0.772) - 0.004) * ~front * out)
    # A cat's head on the back.
    b = np.minimum(np.hypot(P[:, 0], (y - 0.665) * 1.15) - 0.040, np.minimum(*[np.maximum(np.maximum(-(y - 0.690), (P[:, 0] * s - 0.040)), (y - 0.690) * 0.8 - (P[:, 0] * s - 0.006)) for s in (1, -1)]))
    k.put(PINK, inside(b, 0.0014) * ~front * out)


def kitty_sleeve(k, P, N, L, UV):
    y = L[:, 1]
    k.put("#fbf4fb", inside(np.abs(y + 0.02) - 0.062))
    k.put(PINK, inside(np.abs(y + 0.090) - 0.0105), tint=0)
    k.put(HOT, inside(np.abs(y + 0.106) - 0.0030))
    k.put(PINK, inside(np.abs(y + 0.182) - 0.0110), tint=1)


def kitty_shirt(k, P):
    y, x = P[:, 1], np.abs(P[:, 0])
    k.put("#cfc7ea", inside(np.abs(y - 0.80 + 0.9 * (0.05 - x)) - 0.0035) * (x < 0.06) * (P[:, 2] > 0))
    k.put(PINK, inside(np.abs(y - 0.690 - 0.8 * x) - 0.0085) * (x < 0.060) * (P[:, 2] > 0))


STYLE["kitty"] = dict(
    before=kitty_before, hair=kitty_hair, after=kitty_after, suit=PINK,
    palette=dict(hair="#f56fbb", hair_hi="#ffaedd", hair_lo="#c7418f", white="#fbf4fb", shade_w="#d9bfe0", cobalt=PINK, deep=HOT, sky="#ffb3da", cyan="#8fe3ff", navy="#d9d0ee", navy_hi="#ebe4f8", black="#6d5a94", rubber="#fff6fb"),
    kinds=dict(hood=dict(cobalt="#f7a9d0"), pouch=dict(cobalt="#fbf4fb", deep="#dccbe8"), jacket=dict(navy="#f2e6f6", sky=PINK), sleeve=dict(cobalt="#fbf4fb", deep="#e6d5ee", navy="#efe2f4"), cuffR=dict(cobalt="#fbe0ef", deep=PINK), cuffL=dict(sky="#fbc4de"), brow=dict(hair_lo="#a8367c"),
               shoe=dict(navy_hi="#fbf4fb", black="#c98bb8"), ankle=dict(navy="#fbf4fb", navy_hi="#ffffff"), pocket=dict(navy="#cfc4e8", navy_hi="#ddd3f0")),
    paint=dict(shirt=tee("#f3eefb", "#ffffff", both((0, 0.004, 0.050, 0.046)), HOT, 0.0, 0.0070, 0.0, kitty_shirt), cup=cups("#5b4b86", "#fff0fa", PINK, "#8fe3ff", "#59d2ff"), arc=lambda P, N, L, UV: Look(hexa("#5b4b86"), len(P), 0.4).put(PINK, line(UV[:, 0] - 0.5, 0.05, 0.02)), slider=lambda P, N, L, UV: Look(hexa("#5b4b86"), len(P), 0.4).put("#8fe3ff", inside(np.abs(L[:, 1]) + np.abs(L[:, 2]) - 0.012), 0.6),
               catear=solid(PINK, 0.5), earin=lambda P, N, L, UV: Look(mix(hexa("#bfeaff"), hexa("#ffd3ec"), ease(1.62, 1.74, P[:, 1])), len(P), 0.55), trim=solid(PINK, 0.7)),
    shade=dict(lock=(0.80, 0.42, 0.74), cap=(0.80, 0.45, 0.76), pants=(0.66, 0.60, 0.84), ankle=(0.66, 0.60, 0.84), pocket=(0.66, 0.60, 0.84), jacket=(0.76, 0.64, 0.86), sleeve=(0.76, 0.64, 0.86), pouch=(0.76, 0.64, 0.86)),
    deco=dict(jacket=kitty_jacket, sleeve=kitty_sleeve))


# ================================================================ 4: yellow cap, yellow and black jacket
def squeeze_hair():
    """Hair below a cap lies flatter."""
    def f(p):
        k = 1 - 0.125 * ease(1.24, 1.40, p[:, 1])
        return np.stack([p[:, 0] * k, np.minimum(p[:, 1], 1.40 + (p[:, 1] - 1.40) * 0.80), -0.022 + (p[:, 2] + 0.022) * k], 1)
    WARP.append((("hair_",), f))


def sunny_before():
    DROP.extend(["headphone", "device_foot", "hood_bag"])
    WARP.append((("ear",), lambda p: p + np.stack([np.sign(p[:, 0]) * 0.022, p[:, 0] * 0 + 0.01, p[:, 0] * 0], 1)))
    squeeze_hair()
    WARP.append((JACKET, torso(0.10, 0.0, 0.02)))
    WARP.append((("sleeve", "cuff"), on(lambda y: 1 + 0.07 * np.exp(-((y + 0.11) / 0.06) ** 2))))


def sunny_after():
    a_cap()
    # Hood that lies flat and wide on the shoulders, and black straps over them.
    kit.loft("hood_flat", "pouch", [flat(y, ring(a, b, 20, 2.6, (0, z))) for y, a, b, z in spline([(0.668, 0.040, 0.016, -0.172), (0.680, 0.110, 0.034, -0.184), (0.730, 0.158, 0.060, -0.196), (0.800, 0.178, 0.076, -0.186), (0.862, 0.168, 0.068, -0.160), (0.885, 0.125, 0.046, -0.150)], 8)], "chest", density=1.2)
    for s in (1, -1):
        kit.tube("front_strap" + (".L" if s > 0 else ".R"), "trim", [(s * 0.168, 0.835, 0.070, 0.022, 0.008), (s * 0.172, 0.795, 0.124, 0.022, 0.008), (s * 0.176, 0.715, 0.146, 0.022, 0.008), (s * 0.184, 0.610, 0.142, 0.022, 0.008), (s * 0.188, 0.552, 0.138, 0.022, 0.008)], TORSO, 8, 10, up=(0, 0, 1))
    with kit.at(0.128, 0.735, 0.156, yaw=24, pitch=-4):
        kit.slab("chest_tag", "slider", (0, 0, 0), (0.013, 0.019, 0.006), "chest", 0.003, 1, mirror=True)


YELLOW, INK = "#ffc02e", "#23233a"


def sunny_crown(P, N, L, UV):
    k = Look(hexa(YELLOW), len(P), 0.72)
    a = np.degrees(np.arctan2(L[:, 0], L[:, 2]))
    back = inside((np.cos(np.radians(a)) - np.cos(np.radians(58))) * 0.3 + 0.10 * (L[:, 1] - 0.10), 0.002)
    k.put(INK, np.maximum(back, L[:, 1] < 0.022))
    k.put("#c98a12", line(L[:, 0], 0.0012) * (1 - back) + 0)
    k.put("#3a3a58", line(((a + 180) % 60 - 30) * 0.006, 0.0014) * back)
    k.put(INK, emblem(L) * (1 - back))
    k.h = 0.0010 * folds(P, 6, 5)
    return k


def sunny_brim(P, N, L, UV):
    k = Look(hexa(INK), len(P), 0.7)
    v = UV[:, 0]
    k.put("#3b3b5a", 0.6 * inside(np.abs(np.hypot(L[:, 0] * 1.05, L[:, 2]) - 0.485) - 0.0014) * (N[:, 1] > 0))
    return k


def sunny_jacket(k, P, N, L, UV):
    y, front = P[:, 1], P[:, 2] > 0
    out = np.einsum("ij,ij->i", N[:, [0, 2]], P[:, [0, 2]]) > 0
    k.put(INK, inside(0.150 - np.abs(P[:, 0])) * ~front * out * (y < 0.60))
    k.put(INK, inside(np.abs(np.abs(P[:, 0]) + 0.6 * (y - 0.60) - 0.150) - 0.010) * ~front * out)
    k.put(YELLOW, ~out, 0)
    k.c = k.c * (1 - 0.35 * ~out)[:, None]


def sunny_sleeve(k, P, N, L, UV):
    y = L[:, 1]
    k.put(INK, inside(np.abs(y + 0.118) - 0.0060) * (P[:, 0] > 0))
    k.put("#fff3cf", inside(box2(np.arctan2(L[:, 2], L[:, 0]) * 0.1 + 0.002, y + 0.028, 0.026, 0.012, 0.003)))
    k.put(INK, inside(np.abs(np.arctan2(L[:, 2], L[:, 0]) * 0.1 + 0.002) - 0.015) * inside(np.abs(y + 0.028) - 0.0025))


STYLE["sunny"] = dict(
    before=sunny_before, hair=under_cap, after=sunny_after, suit="#3f4470", beside=1.09,
    palette=dict(hair="#33314a", hair_hi="#5a5678", hair_lo="#1d1c30", white=YELLOW, shade_w="#c4860f", cobalt="#3f4470", deep="#2a2d4f", sky="#ffe08a", cyan="#7fd8ff", navy=INK, navy_hi="#34344f", black="#17172a", rubber="#f4efe2"),
    kinds=dict(hood=dict(cobalt="#e09c17", deep="#b87a0c"), pouch=dict(cobalt="#f3b024", deep="#c98a12"), hem=dict(sky=YELLOW), placket=dict(cobalt=INK, deep="#17172a"), jacket=dict(sky=INK), sleeve=dict(cobalt=YELLOW, deep="#dc9a18", sky=YELLOW), cuffR=dict(cobalt=INK, deep="#17172a"), cuffL=dict(sky="#e8a51d"),
               device=dict(cobalt="#2f3358", deep="#1f2240"), strap=dict(sky=YELLOW), shoe=dict(cobalt="#3f4470", white=YELLOW), tongue=dict(white=YELLOW, sky="#fff3cf"), lace=dict(sky="#fff3cf"), zip=dict(deep=INK, sky="#fff3cf")),
    paint=dict(crown=sunny_crown, brim=sunny_brim, button=solid(INK, 0.6), trim=lambda P, N, L, UV: Look(hexa(INK), len(P), 0.7), slider=lambda P, N, L, UV: Look(hexa("#4a4f7c"), len(P), 0.45).put("#ffe08a", inside(box2(L[:, 0], L[:, 1], 0.006, 0.011))),
               shirt=tee(INK, "#34344f", both((0.004, 0.0, 0.026, 0.026), (0.004, 0.0, 0.018, -0.026), (0.013, 0.018, 0.013, 0.030)), "#dfe6f6", 0.05, 0.0042)),
    shade=dict(jacket=(0.80, 0.55, 0.42), sleeve=(0.80, 0.55, 0.42), hood=(0.78, 0.52, 0.42), pouch=(0.78, 0.52, 0.42), crown=(0.74, 0.54, 0.50), cuffL=(0.8, 0.55, 0.42), tongue=(0.8, 0.55, 0.42)),
    deco=dict(jacket=sunny_jacket, sleeve=sunny_sleeve))


# ================================================================ 5: white hood over dark hair, white and blue outfit
def below_hood():
    """Hair that is seen through the opening of a hood. The rest is covered."""
    hair_cap()
    fringe()
    for s in (-1, 1):
        lock([(s * 68, 1.50, 0.98), (s * 76, 1.34, 1.0), (s * 77, 1.16, 1.0), (s * 72, 1.02, 0.95), (s * 68, 0.965, 0.90)], (0.04, 0.066, 0.068, 0.054, 0.010), (0.025, 0.035, 0.035, 0.030, 0.012), 7)


def hooded_before():
    DROP.extend(["headphone", "ear", "hood_bag", "hood", "pocket_zip"])
    WARP.append((("hair_",), lambda p: np.stack([p[:, 0] * 0.965, np.minimum(p[:, 1], 1.44 + (p[:, 1] - 1.44) * 0.9), p[:, 2]], 1)))
    WARP.append((JACKET, torso(0.12, 0.040)))
    WARP.append((("sleeve", "cuff"), on(lambda y: 1 + 0.13 * ease(0.0, -0.16, y))))


def hooded_after():
    rows = [(-0.10, 0.372, 0.372, 0.30, 1.26, 0, 0.02, 0), (0.06, 0.388, 0.392, 0.345, 1.255, 0.010, 0.06, 0.01), (0.175, 0.372, 0.375, 0.365, 1.235, 0.080, 0.10, 0.075), (0.196, 0.388, 0.392, 0.380, 1.235, 0.088, 0.10, 0.075), (0.180, 0.416, 0.420, 0.405, 1.240, 0.080, 0.10, 0.075),
            (0.085, 0.462, 0.462, 0.430, 1.258, 0.030, 0.07, 0.02), (-0.05, 0.478, 0.480, 0.442, 1.265, 0.012, 0.03, 0), (-0.18, 0.448, 0.455, 0.432, 1.262, 0.004, 0.01, 0), (-0.30, 0.355, 0.370, 0.385, 1.250, 0, 0, 0), (-0.375, 0.215, 0.235, 0.265, 1.235, 0, 0, 0), (-0.405, 0.070, 0.080, 0.090, 1.225, 0, 0, 0)]
    kit.loft("cowl", "shell", bell(spline(rows, 16), 32, 2.3, narrow=0.20), CLOTH, caps=(False, True), density=1.15, sharp=60)
    pack()
    cords(0.150, 0.082)
    for s in (1, -1):  # broad shoulder patches of the jacket
        with kit.at(0.132 * s, 0.690, 0.160, yaw=s * 22, pitch=-3):
            kit.slab("chest_zip" + (".L" if s > 0 else ".R"), "zip", (0, 0, 0), (0.0095, 0.050, 0.008), "chest", 0.004, 1)


BLUE = "#2f6fe0"


def hooded_shell(P, N, L, UV):
    k = Look(hexa("#f2f4fc"), len(P), 0.76)
    v = UV[:, 1]
    lining = (v < 0.245)
    k.put("#27407e", lining)
    k.put("#cdd6f0", inside(np.abs(v - 0.335) - 0.004, 0.002))
    k.put("#c3cdea", line(P[:, 0], 0.0014) * (P[:, 1] > 1.2) * (v > 0.33) + line(np.abs(P[:, 0]) - 0.30 - 0.10 * (P[:, 1] - 1.3), 0.0012) * (v > 0.36))
    k.put(BLUE, inside(P[:, 1] - 0.875 - 0.0 * v, 0.002) * (v > 0.3))
    k.h = 0.0045 * folds(P, 5, 17, (1, 1.6, 1)) ** 2 * ~lining - 0.0016 * line(P[:, 0], 0.0016) * (v > 0.33)
    return k


def hooded_jacket(k, P, N, L, UV):
    x, y, front = np.abs(P[:, 0]), P[:, 1], P[:, 2] > 0
    out = np.einsum("ij,ij->i", N[:, [0, 2]], P[:, [0, 2]]) > 0
    k.put(BLUE, inside(np.abs(y - 0.585) - 0.0065) * out)
    k.put("#6fc3ff", inside(np.abs(y - 0.602) - 0.0025) * out)


def hooded_sleeve(k, P, N, L, UV):
    y = L[:, 1]
    k.put("#6fc3ff", inside(np.abs(y + 0.150) - 0.0045))
    k.put(BLUE, inside(np.abs(y + 0.166) - 0.0070), tint=1)


def white_pack(P, N, L, UV):
    k = Look(hexa("#e9edf9"), len(P), 0.7)
    k.put(BLUE, inside(np.abs(P[:, 1] - 0.768) - 0.009))
    k.put("#6fc3ff", inside(box2(P[:, 0], P[:, 1] - 0.676, 0.030, 0.0055, 0.003)) * (P[:, 2] < -0.26), 0.5)
    return k


STYLE["hooded"] = dict(
    before=hooded_before, hair=below_hood, after=hooded_after, suit=BLUE, beside=1.17,
    palette=dict(hair="#302e48", hair_hi="#56527a", hair_lo="#1b1a2e", white="#f2f4fc", shade_w="#b5c0e2", cobalt=BLUE, deep="#214fae", sky="#6fc3ff", cyan="#4fdcff", navy="#25273f", navy_hi="#363a5a", black="#15172b", rubber="#eef2fc"),
    kinds=dict(shoe=dict(navy_hi="#f2f4fc", black="#8fa3d8", white="#dfe6fa"), sleeve=dict(navy="#dfe5f7"), strap=dict(cobalt="#2f6fe0")),
    paint=dict(shell=hooded_shell, pack=white_pack, trim=solid(BLUE, 0.7), cord=solid("#6fc3ff", 0.7), slider=solid("#dfe6fa", 0.4), shirt=tee("#25273f", "#363a5a", [(-0.024, 0.026, -0.002, -0.014), (-0.002, -0.014, 0.022, 0.022), (-0.020, -0.028, 0.022, -0.028)], "#3fb4ff", 0.45, 0.0048)),
    shade=dict(shell=(0.60, 0.64, 0.86)),
    deco=dict(jacket=hooded_jacket, sleeve=hooded_sleeve))


# ================================================================ 6: red cap and headphones, red and black jacket
def ruby_before():
    DROP.extend(["headphone_arm", "ear", "device", "pocket_zip"])
    squeeze_hair()
    WARP.append((JACKET, torso(0.04, 0.012, 0.03)))
    WARP.append((("sleeve", "cuff"), on(lambda y: 1 + 0.08 * np.exp(-((y + 0.02) / 0.05) ** 2) - 0.05 * ease(-0.10, -0.20, y))))
    WARP.append((("headphone",), lambda p: p + np.stack([np.sign(p[:, 0]) * 0.030, p[:, 0] * 0, p[:, 0] * 0], 1)))


def ruby_after():
    a_cap(tilt=-5, reach=0.185)
    with kit.at(0.418, 1.335, -0.02, roll=2):
        kit.slab("slider", "slider", (0, 0, 0), (0.012, 0.072, 0.034), "head", 0.008, 1, mirror=True)
        kit.slab("slider_plate", "slider", (0.004, 0.048, 0), (0.012, 0.030, 0.050), "head", 0.008, 1, mirror=True)
    # Padded plates on the right cuff and the shoulders.
    a = kit.m
    with kit.at(*SHOULDER, roll=ARM):
        with kit.at(0.106, -0.035, 0.0):
            kit.slab("shoulder_pad", "trim", (0, 0, 0), (0.014, 0.036, 0.056), "upperarm.L", 0.010, 1, mirror=True)
    kit.m = FLIP
    with kit.at(*SHOULDER, roll=ARM):
        with kit.at(0.070, -0.232, 0.012):
            kit.slab("wrist_plate", "pack", (0, 0, 0), (0.014, 0.026, 0.040), "forearm.R", 0.008, 1)
    kit.m = a


RED = "#e3263f"


def ruby_crown(P, N, L, UV):
    k = Look(hexa("#e8213f"), len(P), 0.70)
    a = np.degrees(np.arctan2(L[:, 0], L[:, 2]))
    back = inside((np.cos(np.radians(a)) - np.cos(np.radians(62))) * 0.3 + 0.10 * (L[:, 1] - 0.10), 0.002)
    k.put("#a8162f", back)
    k.put("#8d1027", line(L[:, 0], 0.0013) + inside(np.abs(L[:, 1] - 0.012) - 0.0013) + line(((a + 180) % 60 - 30) * 0.006, 0.0014) * back)
    k.put("#4b1226", emblem(L) * (1 - back))
    k.h = 0.0010 * folds(P, 6, 5)
    return k


def ruby_brim(P, N, L, UV):
    k = Look(hexa("#d41c38"), len(P), 0.66).put("#7a1026", N[:, 1] < -0.3)
    return k.put("#8d1027", inside(np.abs(np.hypot(L[:, 0] * 1.05, L[:, 2]) - 0.460) - 0.0014) * (N[:, 1] > 0))


def ruby_jacket(k, P, N, L, UV):
    x, y, front = np.abs(P[:, 0]), P[:, 1], P[:, 2] > 0
    out = np.einsum("ij,ij->i", N[:, [0, 2]], P[:, [0, 2]]) > 0
    k.put("#7b1a2e", inside(np.maximum(0.605 - y, y - 0.690), 0.002) * inside(0.120 - x, 0.002) * front * out)
    k.put(RED, inside(np.abs(y - 0.600) - 0.0045) * out)
    k.put("#f3e9ef", inside(box2(P[:, 0] + 0.128, y - 0.722, 0.010, 0.030, 0.003)) * front * out)
    k.put("#2a2238", inside(np.minimum(np.abs(y - 0.736), np.minimum(np.abs(y - 0.722), np.abs(y - 0.708))) - 0.0028) * inside(np.abs(P[:, 0] + 0.128) - 0.006) * front * out)
    k.put("#f3e9ef", inside(box2(P[:, 0] - 0.132, y - 0.728, 0.009, 0.016, 0.003)) * front * out)
    # Broad arrow on the back.
    k.put(RED, inside(np.abs(y - 0.655 - 0.62 * x) - 0.014) * (x < 0.120) * ~front * out)


def ruby_sleeve(k, P, N, L, UV):
    y, a = L[:, 1], np.arctan2(L[:, 2], L[:, 0])
    plaid = np.maximum(inside(np.abs(((a * 0.1 + 1) % 0.062) - 0.031) - 0.012, 0.002), inside(np.abs(((y + 1) % 0.056) - 0.028) - 0.011, 0.002))
    k.put("#6f1a30", 0.75 * plaid * inside(np.abs(y + 0.045) - 0.075))
    k.put(RED, inside(np.abs(y + 0.140) - 0.017), tint=0)
    k.put("#f3e9ef", inside(np.abs(y + 0.163) - 0.0045))
    k.put("#f3e9ef", inside(box2(a * 0.1 + 0.002, y + 0.018, 0.02, 0.010, 0.003)))


STYLE["ruby"] = dict(
    before=ruby_before, hair=under_cap, after=ruby_after, suit="#b3203a", beside=1.10,
    palette=dict(hair="#322d44", hair_hi="#5a5072", hair_lo="#1c1a2b", white="#33293d", shade_w="#1d1726", cobalt="#b3203a", deep="#7c1429", sky="#f0506a", cyan="#ff6b80", navy="#262335", navy_hi="#383349", black="#17141f", rubber="#efe6ec"),
    kinds=dict(hood=dict(cobalt="#2a2234", deep="#1c1724", sky=RED), pouch=dict(cobalt="#33293d", deep="#211a29"), placket=dict(cobalt=RED, deep="#b3203a"), sleeve=dict(cobalt="#33293d", deep="#241d2d", sky="#33293d"), cuffR=dict(cobalt="#f3e9ef", deep="#c9b8c6"), cuffL=dict(white="#2a2234", sky="#2a2234"), shoe=dict(white="#f3e9ef"), tongue=dict(white=RED, sky="#f3e9ef"), lace=dict(sky="#f3e9ef")),
    paint=dict(crown=ruby_crown, brim=ruby_brim, button=solid("#a8162f", 0.6), trim=solid("#b3203a", 0.6), pack=solid("#f3e9ef", 0.55), cup=cups("#241f30", "#ea3149", "#3a4a80", "#7fc8ff", "#59c8ff"), slider=lambda P, N, L, UV: Look(hexa("#2a2438"), len(P), 0.4).put("#cfe6ff", inside(box2(L[:, 1] - 0.052, L[:, 2], 0.006, 0.014, 0.002)), 0.5),
               shirt=tee("#262335", "#383349", both((0, -0.022, 0.034, 0.014), (0, -0.004, 0.020, 0.018)), "#ff3f5a", 0.35, 0.0052),
               hand=lambda P, N, L, UV: ruby_hand(P, N, L, UV)),
    shade=dict(crown=(0.62, 0.34, 0.50), brim=(0.62, 0.34, 0.50)),
    deco=dict(jacket=ruby_jacket, sleeve=ruby_sleeve))


def gloved(palm, knuckle):
    """A half glove on the right hand; the fingers stay bare."""
    def f(P, N, L, UV):
        k = Look(C["white"], len(P))
        k.c, k.rough, k.metal, k.tint, k.glow, k.h = master_paint("hand", P, N, L, UV, np.ones(len(P)))
        g = inside(-0.096 - L[:, 1], 0.0015) * (P[:, 0] < 0)
        k.put(palm, g)
        k.put(knuckle, inside(np.abs(L[:, 1] + 0.092) - 0.0035) * (P[:, 0] < 0))
        k.rough = k.rough + 0.15 * g
        return k
    return f


ruby_hand = gloved("#221d2c", RED)


# ================================================================ 7: navy cat-ear hood and headphones, blue and black outfit
def neko_before():
    DROP.extend(["headphone_arm", "ear", "hood_bag", "hood"])
    WARP.append((("hair_",), lambda p: np.stack([p[:, 0] * 0.94, np.minimum(p[:, 1], 1.44 + (p[:, 1] - 1.44) * 0.80), p[:, 2]], 1)))
    WARP.append((("headphone",), lambda p: p + np.stack([np.sign(p[:, 0]) * 0.058, p[:, 0] * 0, p[:, 0] * 0], 1)))
    WARP.append((JACKET, torso(0.0, 0.030, 0.0)))
    WARP.append((("sleeve", "cuff"), on(lambda y: 0.97 + 0.08 * ease(-0.10, -0.20, y))))


def neko_after():
    rows = [(-0.10, 0.352, 0.350, 0.29, 1.26, 0, 0.02, 0), (0.06, 0.368, 0.368, 0.330, 1.25, 0, 0.05, 0.01), (0.165, 0.352, 0.356, 0.345, 1.245, 0.018, 0.085, 0.05), (0.186, 0.368, 0.372, 0.360, 1.245, 0.020, 0.085, 0.05), (0.172, 0.392, 0.396, 0.376, 1.247, 0.018, 0.085, 0.05),
            (0.085, 0.416, 0.420, 0.392, 1.254, 0.006, 0.05, 0.02), (-0.05, 0.422, 0.428, 0.400, 1.258, 0, 0.02, 0), (-0.18, 0.402, 0.408, 0.392, 1.255, 0, 0.01, 0), (-0.30, 0.320, 0.330, 0.340, 1.245, 0, 0, 0), (-0.370, 0.195, 0.205, 0.225, 1.232, 0, 0, 0), (-0.398, 0.065, 0.070, 0.080, 1.225, 0, 0, 0)]
    kit.loft("cowl", "shell", bell(spline(rows, 16), 32, 2.6, narrow=0.10), CLOTH, caps=(False, True), density=1.15, sharp=60)
    arc("band", 0.438, 1.712, 0.050, 0.014, y=1.30, lean=0.085)
    cup_arms(0.052, 1.36)
    cat_ears(0.286, 1.590, -0.035, 1.28, tilt=18)
    pack(0.105, 0.112, 0.050)
    kit.tube("collar_up", "trim", [(0.150 * math.sin(a), 0.862 + 0.012 * math.cos(a), 0.012 + 0.118 * math.cos(a), 0.012, 0.026) for a in np.radians(np.linspace(38, 322, 13))], "chest", 8, 17, up=(0, 1, 0))


ROYAL, NIGHT = "#2b59d8", "#20223c"


def neko_shell(P, N, L, UV):
    k = Look(hexa(NIGHT), len(P), 0.74)
    v = UV[:, 1]
    k.put("#14162a", v < 0.25)
    k.put("#35395f", inside(np.abs(v - 0.335) - 0.005, 0.002))
    k.put("#3a4a9a", line(P[:, 0], 0.0016) * (P[:, 2] < -0.05))
    k.h = 0.0040 * folds(P, 5, 19, (1, 1.6, 1)) ** 2 * (v > 0.3)
    return k


def neko_jacket(k, P, N, L, UV):
    x, y, front = np.abs(P[:, 0]), P[:, 1], P[:, 2] > 0
    out = np.einsum("ij,ij->i", N[:, [0, 2]], P[:, [0, 2]]) > 0
    p = inside(np.maximum(0.108 - x - 0.18 * (0.72 - y), np.maximum(x - 0.178 + 0.25 * (0.70 - y), y - 0.785)), 0.002) * front * out
    k.put(mix(hexa("#2450d0"), hexa("#8fb4ff"), ease(0.76, 0.60, y + 0.02 * np.sin(x * 60))), p)
    k.put("#dbe8ff", inside(np.abs(x - 0.112 - 0.18 * (y - 0.72)) - 0.0022) * front * out * (y > 0.58) * (y < 0.785))
    k.put(ROYAL, inside(np.abs(x - 0.045 - 0.42 * (y - 0.54)) - 0.007) * ~front * out)


def neko_sleeve(k, P, N, L, UV):
    y, a = L[:, 1], np.arctan2(L[:, 2], L[:, 0])
    k.put("#4f8dff", inside(np.maximum(np.abs(a * 0.1 - 0.4 * (y + 0.03)) - 0.018, np.abs(y + 0.03) - 0.016), 0.0015))
    k.put("#6fa2ff", inside(np.abs(y + 0.142) - 0.0035), 0.15)


STYLE["neko"] = dict(
    before=neko_before, hair=below_hood, after=neko_after, suit=ROYAL, beside=1.16,
    palette=dict(hair="#322f49", hair_hi="#58547c", hair_lo="#1c1b2f", white="#262843", shade_w="#14162a", cobalt=ROYAL, deep="#1c3c9c", sky="#6fa2ff", cyan="#4fc3ff", navy="#20223a", navy_hi="#313556", black="#121427", rubber="#c9d6fb"),
    kinds=dict(sleeve=dict(cobalt="#262843", deep="#1a1c32", sky="#262843"), cuffL=dict(white="#1e2038", sky="#1e2038"), cuffR=dict(cobalt="#1e2038", deep="#14162a"), placket=dict(cobalt="#6fa2ff", deep=ROYAL), shoe=dict(white="#8fb4ff"), tongue=dict(white="#2c3158", sky="#4fc3ff"), lace=dict(sky="#4f8dff")),
    paint=dict(shell=neko_shell, arc=lambda P, N, L, UV: Look(mix(hexa("#3f74ec"), hexa("#8fd0ff"), ease(-0.25, 0.30, -P[:, 0] + 0.4 * (P[:, 1] - 1.6))), len(P), 0.4).put("#20223c", inside(0.40 - np.abs(((UV[:, 0] + 0.0) % 1) - 0.5) * 1.0 - 0.0, 0.02) * 0), catear=solid("#1d1f38", 0.6), earin=lambda P, N, L, UV: Look(mix(hexa("#9fdcff"), hexa("#2f6cf0"), ease(1.60, 1.76, P[:, 1])), len(P), 0.5),
               cup=cups("#3a49a8", "#8fdcff", "#3565e0", "#bff0ff", "#eaffff", 0.55), slider=lambda P, N, L, UV: Look(hexa("#1d1f38"), len(P), 0.4).put("#4fc3ff", inside(box2(L[:, 1], L[:, 2], 0.012, 0.010, 0.003)), 0.8), pack=lambda P, N, L, UV: Look(hexa("#262843"), len(P), 0.65).put("#4fc3ff", inside(np.abs(P[:, 1] - 0.745) - 0.0035) * (np.abs(P[:, 0]) < 0.07), 0.6).put(ROYAL, inside(np.abs(np.abs(P[:, 0]) - 0.092) - 0.007)),
               trim=solid("#2347b4", 0.7), shirt=tee("#20223a", "#313556", [(-0.030, 0.020, -0.014, -0.018), (-0.014, -0.018, 0.002, 0.008), (0.002, 0.008, 0.012, -0.018), (0.012, -0.018, 0.030, 0.020)], "#4f9dff", 0.5, 0.0046)),
    deco=dict(jacket=neko_jacket, sleeve=neko_sleeve))


# ================================================================ 8: white helmet with a dark blue visor
VISOR = (0.288, 0.178, 1.112)  # half width, half height, middle


def visor_face(x, y):
    a, b = min(1, abs(x) / 0.45), min(1, abs(y - 1.13) / 0.62)
    return 0.392 * max(0, 1 - a ** 2.4 - b ** 2.4) ** (1 / 2.4) - 0.024


def comet_before():
    DROP.extend(["headphone_arm", "ear", "head!", "eye", "lash", "brow", "hood", "hood_bag", "device_body"])
    WARP.append((("headphone",), lambda p: p + np.stack([np.sign(p[:, 0]) * 0.062, p[:, 0] * 0, p[:, 0] * 0], 1)))
    WARP.append((JACKET, torso(0.10, 0.006, 0.05)))
    WARP.append((("sleeve", "cuff"), on(lambda y: 1.03 + 0.10 * np.abs(np.sin((y + 0.012) * math.pi / 0.074)) * ease(0.05, 0.0, y))))


def comet_after():
    w, h, m = VISOR
    rows = [(0.262, w * 0.97, h * 0.97, h * 0.97, m, 0, 0, 0.060), (0.330, w * 0.985, h * 0.98, h * 0.98, m, 0, 0, 0.060), (0.346, w * 1.02, h * 1.04, h * 1.02, m, 0, -0.004, 0.060), (0.340, w * 1.07, h * 1.15, h * 1.09, m + 0.004, 0, -0.012, 0.062), (0.285, 0.345, 0.262, 0.208, m + 0.030, 0, -0.030, 0.055),
            (0.185, 0.396, 0.348, 0.282, m + 0.082, 0, -0.030, 0.030), (0.060, 0.420, 0.408, 0.345, m + 0.128, 0, -0.010, 0.005), (-0.080, 0.424, 0.424, 0.366, m + 0.146, 0, 0, 0), (-0.205, 0.388, 0.392, 0.350, m + 0.146, 0, 0, 0), (-0.315, 0.290, 0.300, 0.290, m + 0.142, 0, 0, 0), (-0.385, 0.150, 0.160, 0.165, m + 0.136, 0, 0, 0), (-0.402, 0.045, 0.050, 0.050, m + 0.134, 0, 0, 0)]
    kit.loft("helmet", "helmet", bell(spline(rows, 20), 36, 2.7), "head", caps=(False, True), density=1.3, sharp=70)
    kit.patch("visor", "visor", visor_face, (0, m), (w * 1.0, h * 1.0), "head", lift=0.004, p=5.5, n=(14, 8), density=1.8)
    for x, wide, tall in ((0.130, 0.032, 0.074), ):
        kit.patch("glyph", "glyph", visor_face, (x, m - 0.010), (wide, tall), "eyes", lift=0.0085, p=3.0, n=(5, 8), mirror=True, density=2.5)
    arc("band", 0.440, 1.722, 0.060, 0.026, z=-0.045, y=1.32, n=10)
    arc("band_line", 0.436, 1.712, 0.012, 0.026, z=0.024, y=1.32, kind="trim", n=6)
    cup_arms(0.056, 1.38)
    for s in (1, -1):  # small fins at the end of the band
        with kit.at(s * 0.330, 1.625, -0.085, roll=-s * 30):
            kit.slab("fin" + (".L" if s > 0 else ".R"), "helmet", (0, 0.020, 0), (0.030, 0.064, 0.074), "head", 0.022, 2, taper=0.28)
    # Padded collar ring instead of a hood, and a flat pack.
    kit.tube("collar_ring", "hood", [(0.150 * math.sin(a), 0.848 + 0.010 * math.cos(a), -0.012 + 0.122 * math.cos(a), 0.030, 0.026) for a in np.radians(np.linspace(28, 332, 15))], "chest", 9, 19, up=(0, 1, 0))
    pack(0.108, 0.118, 0.050)


def comet_helmet(P, N, L, UV):
    k = Look(hexa("#f4f6fd"), len(P), 0.36)
    v, y, x = UV[:, 1], P[:, 1], P[:, 0]
    d = box2(x, y - VISOR[2], VISOR[0], VISOR[1], 0.05)
    k.put("#1c2c66", (v < 0.075) * (P[:, 2] > 0.2))
    k.put("#59c8ff", inside(np.abs(v - 0.092) - 0.0085, 0.003) * (P[:, 2] > 0.2), 0.45)
    front = (P[:, 2] > 0.12) * (v > 0.12)
    k.put("#c2cdea", inside(np.abs(d - 0.062) - 0.0014) * front)
    k.put("#6fb6f0", inside(stroke(x, y - 1.452, [(q[0] * 0.8, q[1] * 0.8, q[2] * 0.8, q[3] * 0.8) for q in EMBLEM]) - 0.0070, 0.0014) * front)
    k.put("#c2cdea", (line(P[:, 2] + 0.150, 0.0014) + line(y - 1.02 - 0.25 * (P[:, 2] + 0.15), 0.0014) * (P[:, 2] < -0.15)))
    k.put("#59c8ff", inside(box2(x, y - 1.10, 0.060, 0.006, 0.003)) * (P[:, 2] < -0.2), 0.6)
    return k


def comet_visor(P, N, L, UV):
    u, v = UV[:, 0], UV[:, 1]
    k = Look(mix(hexa("#0b1440"), hexa("#1b3796"), ease(0.95, 0.15, v)), len(P), 0.16)
    k.put("#4a7be8", 0.40 * inside(np.abs(u - 0.70 - 0.22 * (v - 0.5)) - 0.045, 0.01) * (v > 0.42) + 0.30 * inside(np.abs(u - 0.80 - 0.22 * (v - 0.5)) - 0.012, 0.01) * (v > 0.42))
    k.put("#3fa8ff", inside(np.abs(v - 0.86) - 0.006, 0.004) * (np.abs(u - 0.5) < 0.36), 0.5)
    k.put("#3fa8ff", inside(np.hypot((u - 0.5) * 0.54, np.maximum(0.21 - v, (v - 0.21) * 3) * 0.34 - 0.020) - 0.0, 0.004) * 0)
    k.metal = k.metal + 0.1
    return k


def comet_jacket(k, P, N, L, UV):
    x, y, front = np.abs(P[:, 0]), P[:, 1], P[:, 2] > 0
    out = np.einsum("ij,ij->i", N[:, [0, 2]], P[:, [0, 2]]) > 0
    k.put("#8fd0ff", inside(np.abs(y - 0.628 - 0.45 * (x - 0.14)) - 0.0040) * (np.abs(x - 0.148) < 0.032) * front * out)
    k.put("#59c8ff", inside(np.abs(y - 0.580) - 0.0040) * out, 0.15)
    k.put("#c2cdea", line(y - 0.700, 0.0016) * out)


def comet_sleeve(k, P, N, L, UV):
    y, a = L[:, 1], np.arctan2(L[:, 2], L[:, 0])
    k.put("#b9c6ea", line(((y + 0.049 + 1) % 0.074) - 0.037, 0.0018) * (y < 0.03))
    k.put("#59c8ff", inside(box2(a * 0.1, y + 0.014, 0.024, 0.014, 0.004)), 0.1)
    k.put("#f4f6fd", inside(stroke(a * 0.1, y + 0.014, [(-0.012, -0.004, 0, 0.006), (0, 0.006, 0.012, -0.004)]) - 0.0022))
    k.put("#3f86ea", inside(np.abs(y + 0.176) - 0.0060), tint=1)


def comet_shirt(k, P):
    x, y = np.abs(P[:, 0]), P[:, 1]
    k.put("#25284a", inside(0.655 + 0.95 * x - y, 0.0015) * 0 + inside(y - 0.648 - 0.95 * x, 0.0015) * (P[:, 2] > 0))
    k.put("#8fd0ff", inside(np.abs(y - 0.648 - 0.95 * x) - 0.0036) * (P[:, 2] > 0))


STYLE["comet"] = dict(
    before=comet_before, hair=nothing, after=comet_after, suit="#3f86ea", beside=1.17,
    palette=dict(hair="#302e48", hair_hi="#56527a", hair_lo="#1b1a2e", white="#f4f6fd", shade_w="#b9c6ea", cobalt="#3f86ea", deep="#2a62c0", sky="#8fd0ff", cyan="#4fdcff", navy="#25284a", navy_hi="#363b68", black="#15172e", rubber="#eef2fc"),
    kinds=dict(hood=dict(cobalt="#dfe6f8", deep="#b9c6ea"), sleeve=dict(cobalt="#f4f6fd", deep="#d5deF4", navy="#e2e8f8", sky="#f4f6fd"), jacket=dict(navy="#e2e8f8"), shoe=dict(navy_hi="#e6ebfa", black="#8fa6dc"), cuffR=dict(cobalt="#3f86ea"), ankle=dict(navy="#e6ebfa", navy_hi="#f4f6fd")),
    paint=dict(helmet=comet_helmet, visor=comet_visor, glyph=lambda P, N, L, UV: Look(hexa("#7feaff"), len(P), 0.3).put("#7feaff", 1, 0.85), arc=lambda P, N, L, UV: Look(hexa("#f4f6fd"), len(P), 0.4), trim=solid("#3f86ea", 0.5), cup=cups("#2f5fc8", "#8fe6ff", "#3f7ee8", "#c6f4ff", "#efffff", 0.6),
               slider=lambda P, N, L, UV: Look(hexa("#1f2648"), len(P), 0.4).put("#59d2ff", inside(np.hypot(L[:, 1], L[:, 2]) - 0.010), 0.9), pack=lambda P, N, L, UV: Look(hexa("#e9eefb"), len(P), 0.5).put("#59d2ff", inside(np.abs(np.hypot(P[:, 0], P[:, 1] - 0.742) - 0.020) - 0.0045) * (P[:, 2] < -0.2), 0.8).put("#3f86ea", inside(np.abs(np.abs(P[:, 0]) - 0.098) - 0.006)),
               shirt=tee("#f1f3fc", "#ffffff", both((0, -0.012, 0.014, 0.010)), "#3fa8ff", 0.2, 0.0042, 0.030, comet_shirt), hand=gloved("#262a4e", "#59c8ff")),
    shade=dict(helmet=(0.58, 0.64, 0.88), arc=(0.58, 0.64, 0.88), visor=(0.8, 0.8, 0.9), shirt=(0.62, 0.64, 0.86)),
    deco=dict(jacket=comet_jacket, sleeve=comet_sleeve))
