"""The other characters. Each one is the body, skeleton and clips of the first character (chibi.py) with its own hair, headwear, jacket and colours.

chibi.py is not changed and its files are not written: its text is run part by part, and pieces are left out, reshaped or added in between.
Looks only: nothing here says anything about a profession or a secret role.
Usage: blender -b --factory-startup --python scripts/blender/roster.py -- --who <id> [--pictures <full path and prefix>] [the options of chibi.py]
"""
import os
import sys
HERE = os.path.dirname(os.path.abspath(__file__))
WHO = sys.argv[sys.argv.index("--who") + 1]
TEXT = open(os.path.join(HERE, "chibi.py"), encoding="utf-8").read()


def run_part(start, end=None):
    """Runs chibi.py from one piece of text up to another."""
    a = TEXT.index(start) if start else 0
    b = TEXT.index(end, a) if end else len(TEXT)
    exec(compile("\n" * TEXT[:a].count("\n") + TEXT[a:b], "chibi.py", "exec"), globals())


run_part(None, "\n# ---------------------------------------------------------------- head")
NAME = "chibi-" + WHO
KINDS += ["crown", "brim", "button", "shell", "helmet", "visor", "glyph", "arc", "catear", "earin", "slider", "pack", "trim", "cord", "glove", "tee", "lamp"]
DROP, WARP = [], []  # name starts; (name starts, function of game coordinates)
plain_add = Kit.add


def add(self, name, *a):
    if any(name == d[:-1] if d.endswith("!") else name.startswith(d) for d in DROP):  # "!" means this name only
        return
    n = len(self.parts)
    plain_add(self, name, *a)
    for names, f in WARP:
        if name.startswith(names):
            for ob in self.parts[n:]:
                v = np.empty(len(ob.data.vertices) * 3, np.float32)
                ob.data.vertices.foreach_get("co", v)
                v = v.reshape(-1, 3)
                p = np.array(f(np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1).astype(float)))
                ob.data.vertices.foreach_set("co", np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1).astype(np.float32).ravel())
                ob.data.update()


Kit.add = add


def on(sleeve):
    """A warp in the frame of the arm: `sleeve(y)` gives how much wider the sleeve is at y along the arm."""
    a = math.radians(ARM)

    def f(p):
        s = np.sign(p[:, 0].mean())
        x, y = s * p[:, 0] - SHOULDER[0], p[:, 1] - SHOULDER[1]
        u, w = x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a)
        k = sleeve(w)
        u, z = u * k, SHOULDER[2] + (p[:, 2] - SHOULDER[2]) * k
        return np.stack([s * (SHOULDER[0] + u * math.cos(a) - w * math.sin(a)), SHOULDER[1] + u * math.sin(a) + w * math.cos(a), z], 1)
    return f


def torso(wide=0.0, longer=0.0, top=0.0):
    """A warp of the jacket: wider at the hem, longer, wider at the chest."""
    def f(p):
        y = p[:, 1]
        low = ease(0.72, 0.50, y)
        k = 1 + wide * low + top * ease(0.60, 0.70, y) * ease(0.86, 0.78, y)
        return np.stack([p[:, 0] * k, y - longer * low, p[:, 2] * k], 1)
    return f


JACKET = ("jacket", "placket", "pocket_zip")

# ---------------------------------------------------------------- pieces that several of them wear


def bell(rows, n=32, e=2.4, narrow=0.0):
    """Rings around the face, one behind the other: (z, half width, up, down, middle, point on top, lean, bow). The first are the lining."""
    t = np.arange(n) / n * math.tau + math.pi
    s, k = np.sin(t), np.cos(t)
    out = []
    for z, a, up, down, cy, peak, lean, bow in rows:
        x = a * np.sign(s) * np.abs(s) ** (2 / e)
        y = np.where(k > 0, up, down) * np.sign(k) * np.abs(k) ** (2 / e)
        y = cy + y + peak * np.exp(-(x / 0.13) ** 2) * (k > 0)
        x = x * (1 - narrow * ease(1.12, 0.84, y))
        out.append(np.stack([x, y, z + lean * k - bow * (x / max(a, 1e-6)) ** 2], 1))
    return out


CLOTH = [("head", (0.895, 0.045)), ("neck", (0.84, 0.03)), ("chest", (None, 0))]


def arc(name, a, top, wide, thick, z=-0.02, y=1.25, mid=1.27, kind="arc", n=8, k=22, lean=0.0):
    # `lean` moves its top to the front.
    """A band over the head from one cup to the other."""
    pts = [(a * math.sin(q), mid + (top - mid) * math.cos(q) if abs(q) < math.pi / 2 else mid - (mid - y) * 1.0, z + lean * math.cos(q), thick, wide) for q in np.radians(np.linspace(-90, 90, 9))]
    kit.tube(name, kind, [(-a * 1.0, y, z, thick, wide)] + pts + [(a * 1.0, y, z, thick, wide)], "head", n, k, up=(0, 0, 1), caps=(True, True))


def cat_ears(x, y, z, size=1.0, tilt=14, yaw=16):
    """Two pointed ears with a coloured inside, set on a band or a hood."""
    corners = [np.array(q) for q in ((-0.098, -0.03), (0.098, -0.03), (0.030, 0.205))]
    line = []
    for i in range(3):  # rounded triangle
        a, b, c = corners[i - 1], corners[i], corners[(i + 1) % 3]
        for q in (0.0, 0.5, 1.0):
            r = 0.13
            p, s = b + (a - b) * r, b + (c - b) * r
            line.append((1 - q) ** 2 * p + 2 * q * (1 - q) * b + q * q * s)
        line.append((b + c) / 2)
    line = np.array(line) * size
    mid = np.array((0.010, 0.045)) * size

    def rim(k, depth):
        p = mid + (line - mid) * k
        return np.stack([p[:, 0], p[:, 1], np.full(len(p), depth * size)], 1)
    with kit.at(x, y, z, yaw=yaw, roll=-tilt):
        kit.loft("cat_ear", "catear", [rim(0.72, -0.040), rim(0.95, -0.030), rim(1, 0.004), rim(0.95, 0.030), rim(0.66, 0.032), rim(0.62, 0.010)], "head", caps=(True, False), mirror=True, sharp=42)
        kit.loft("cat_ear_inside", "earin", [rim(0.64, 0.012), rim(0.30, 0.016)], "head", caps=(False, True), mirror=True)


def a_cap(tilt=-9, y=1.350, reach=0.250):
    """A cap: crown, button and a broad brim that bends down at the sides."""
    A, B = 0.402, 0.388
    with kit.at(0, y, -0.022, pitch=tilt):
        rows = [(0.030, 0.90), (-0.012, 0.955), (-0.018, 0.985), (0.0, 1.0), (0.055, 1.012), (0.12, 0.99), (0.185, 0.93), (0.245, 0.81), (0.292, 0.64), (0.322, 0.42), (0.336, 0.20)]
        kit.loft("cap_crown", "crown", [flat(h, ring(A * k, B * k, 32, 2.25)) for h, k in rows], "head", caps=(False, True), density=1.3)
        kit.loft("cap_button", "button", [flat(h, ring(r, r, 10, 2)) for h, r in ((0.326, 0.030), (0.342, 0.029), (0.350, 0.016))], "head", caps=(False, True))
        out = []
        for u in np.linspace(-1, 1, 19):
            q = math.radians(72 * u)
            root = np.array((A * math.sin(q), B * math.cos(q)))
            far = np.array((0.335 * math.sin(math.radians(90 * u)), B * math.cos(math.radians(72)) + (B * (1 - math.cos(math.radians(72))) + reach) * math.cos(math.radians(90 * u)) ** 0.72))
            side = u * u
            sec = []
            for f, h in ((-0.10, 0.012), (0.35, 0.020), (0.75, 0.014), (0.985, 0.004), (1.0, -0.006), (0.97, -0.013), (0.6, -0.007), (-0.10, -0.012)):
                p = root + (far - root) * f
                drop = -0.034 * max(f, 0) ** 1.5 - 0.075 * side * max(f, 0) + 0.018 * math.sin(math.pi * max(f, 0)) * (1 - side)
                sec.append((p[0], 0.012 + h + drop, p[1]))
            out.append(sec)
        kit.loft("cap_brim", "brim", out, "head", density=1.2, sharp=44)


def pack(tall=0.118, wide=0.122, deep=0.052, z=-0.208):
    """A small flat bag on the back, for outfits whose hood is not folded down."""
    kit.slab("pack", "pack", (0, 0.705, z), (wide, tall, deep), "chest", 0.030, 2, taper=0.12, density=1.2)
    kit.slab("pack_pocket", "pack", (0, 0.668, z - deep + 0.001), (wide * 0.70, tall * 0.42, 0.013), "chest", 0.010, 1)
    for s in (1, -1):
        kit.tube("pack_strap" + (".L" if s > 0 else ".R"), "trim", [(s * 0.105, 0.800, -0.165, 0.021, 0.008), (s * 0.110, 0.862, -0.085, 0.021, 0.008), (s * 0.118, 0.868, 0.02, 0.021, 0.008), (s * 0.128, 0.808, 0.122, 0.021, 0.008), (s * 0.142, 0.720, 0.152, 0.020, 0.008), (s * 0.186, 0.610, 0.118, 0.018, 0.008)], TORSO, 8, 14, up=(0, 0.3, 1))


def cords(length=0.13, x=0.074):
    """Strings of the hood with a metal end."""
    for s in (1, -1):
        d = length * (1 if s > 0 else 0.86)
        kit.tube("cord" + (".L" if s > 0 else ".R"), "cord", [(s * x, 0.800, 0.158, 0.0065, 0.0065), (s * (x + 0.004), 0.800 - d * 0.5, 0.172, 0.0065, 0.0065), (s * (x + 0.002), 0.800 - d, 0.172, 0.0065, 0.0065)], TORSO, 6, 5, up=(0, 0, 1))
        kit.tube("cord_end" + (".L" if s > 0 else ".R"), "slider", [(s * (x + 0.002), 0.803 - d, 0.172, 0.009, 0.009), (s * (x + 0.002), 0.776 - d, 0.172, 0.008, 0.008)], TORSO, 6, 3, up=(0, 0, 1))


def cup_arms(dx=0.0, top=1.36):
    """The piece that joins a cup to its band."""
    with kit.at(0.392 + dx, (1.262 + top) / 2 - 0.02, -0.02, roll=2):
        kit.slab("slider", "slider", (0, 0, 0), (0.013, (top - 1.262) / 2 + 0.03, 0.036), "head", 0.008, 1, mirror=True)


# ---------------------------------------------------------------- colours, helpers for the painters
def stroke(x, y, lines):
    """Distance to the nearest of some straight pieces."""
    d = np.full(len(x), 9.0)
    for ax, ay, bx, by in lines:
        k = np.clip(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1)
        d = np.minimum(d, np.hypot(x - ax - k * (bx - ax), y - ay - k * (by - ay)))
    return d


def both(*lines):
    return [*lines, *[(-a, b, -c, d) for a, b, c, d in lines]]


class Look:
    """What a painter returns, with defaults."""

    def __init__(self, c, n, rough=0.7):
        self.c, z = np.broadcast_to(np.asarray(c, float), (n, 3)).copy(), np.zeros(n)
        self.rough, self.metal, self.tint, self.glow, self.h = z + rough, z, z.copy(), np.zeros((n, 3)), z.copy()

    def put(self, color, k, glow=0.0, tint=0.0):
        k = np.broadcast_to(np.clip(np.asarray(k, float), 0, 1), len(self.c))
        color = hexa(color) if isinstance(color, str) else np.asarray(color)
        self.c = mix(self.c, color, k)
        self.tint = self.tint * (1 - k) + tint * k
        self.glow = self.glow * (1 - k)[:, None] + np.asarray(color) * glow * k[:, None]
        return self

    def __iter__(self):
        return iter((self.c, self.rough, self.metal, self.tint, self.glow, self.h))


EMBLEM = [*both((0, 0.034, 0.030, -0.006)), (-0.074, -0.022, 0.074, -0.022), *both((0.074, -0.022, 0.046, 0.006), (0.046, 0.006, 0.030, -0.006))]


def emblem(L, dy=0.105):
    """A peak between two smaller ones, on the front of a cap or helmet. L is the place on it."""
    return inside(stroke(L[:, 0], L[:, 1] - dy, EMBLEM) - 0.0085, 0.0014) * (L[:, 2] > 0.1)


STYLE = {}  # id -> dict(palette, kinds, paint, deco, tint, shade, build)
exec(open(os.path.join(HERE, "roster_looks.py"), encoding="utf-8").read())
style = STYLE[WHO]
style["before"]()
run_part("# ---------------------------------------------------------------- head", "# ---------------------------------------------------------------- hair")
run_part("# ---------------------------------------------------------------- hair", "cap = []")
style["hair"]()
run_part("# ---------------------------------------------------------------- headphones", "# ---------------------------------------------------------------- colours")
style["after"]()
run_part("# ---------------------------------------------------------------- colours", 'mesh = kit.join("GEO_chibi")')
master_paint, MASTER = paint, dict(C)
C.update({k: hexa(v) for k, v in style["palette"].items()})
OWN = dict(C)
# What stays in the colour of the player during a match: a few small pieces, so that each character keeps its own colours.
TINTED = {"hem": 1, "strap": 1, "sleeve": 1, "shoe": 1, "trim": 1}
NO_SHADE = ("skin", "ear", "hand", "eye", "lash", "brow", "glyph")


def paint(kind, P, N, L, UV, ao):
    C.clear()
    C.update(OWN)
    C.update({k: hexa(v) for k, v in style.get("kinds", {}).get(kind, {}).items()})
    n = len(P)
    if kind in NO_SHADE and kind not in style["paint"]:
        return master_paint(kind, P, N, L, UV, ao)
    if kind in style["paint"]:
        k = style["paint"][kind](P, N, L, UV)
    else:
        k = Look(C["white"], n)
        k.c, k.rough, k.metal, k.tint, k.glow, k.h = master_paint(kind, P, N, L, UV, np.ones(n))
        k.tint = np.clip(k.tint * TINTED.get(kind, 0), 0, 1)
        if kind in style.get("deco", {}):
            style["deco"][kind](k, P, N, L, UV)
    if kind not in NO_SHADE:
        s = np.array(style.get("shade", {}).get(kind, (0.42, 0.40, 0.60) if kind in ("lock", "cap", "ahoge", "pants", "ankle", "pocket") else (0.52, 0.52, 0.74)))
        k.c = k.c * (1 - ease(0.85, 0.15, np.clip(ao, 0, 1))[:, None] * (1 - s) * 0.9)
    return tuple(k)


run_part('mesh = kit.join("GEO_chibi")', "# ---------------------------------------------------------------- skeleton and clips")
if "--pictures" in ARGS:  # for the documents and the menu, with the light and views of the first character
    out = ARGS[ARGS.index("--pictures") + 1]
    away = lambda q: (5 * math.sin(math.radians(q)), 1.15, 5 * math.cos(math.radians(q)))
    sheet(out, [(n, away(q), (0, 0.93, 0), 2.1) for n, q in (("front", 0), ("front34", -32), ("back34", 148))], (700, 800), 24)
    scene.render.film_transparent = True
    sheet(out, [("card", away(-30), (0.0, 1.24, 0), 1.6)], (640, 760), 48)
    sheet(out, [("figure", away(-32), (0, 0.93, 0), 2.1)], (1050, 1200), 48)
    scene.render.film_transparent = False
run_part("# ---------------------------------------------------------------- skeleton and clips", 'rig.ob["character"] =')
# Brightness of the pieces that take the colour of the player, and how far the headwear stands out beside the ears.
run_part('rig.ob["character"] =', 'if "--poses" in ARGS')
rig.ob["character"] = json.dumps(json.loads(rig.ob["character"]) | {"suit": round(float(hexa(style["suit"]) @ np.array((0.2126, 0.7152, 0.0722))), 4), "beside": style.get("beside", 1)})
run_part('if "--poses" in ARGS')
