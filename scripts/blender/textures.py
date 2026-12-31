"""Tiling PBR texture sets, made from scratch: base colour, normal (OpenGL) and ORM (occlusion, roughness, metallic).

Run: blender -b --factory-startup --python scripts/blender/textures.py
Base colours that get a tint in the model (paint, metal) are kept near neutral.
"""
import bpy, os
import numpy as np

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "assets", "textures")
rng = np.random.default_rng(7)


def fft_filter(a, f):
    return np.real(np.fft.ifft2(np.fft.fft2(a) * f))


def freq(n):
    k = np.fft.fftfreq(n) * n
    return np.meshgrid(k, k)


def noise(n, scale, falloff=1.6, stretch=(1, 1)):
    """Tiling cloud noise, 0..1. `scale` is the number of large features per tile."""
    fx, fy = freq(n)
    r = np.sqrt((fx * stretch[0]) ** 2 + (fy * stretch[1]) ** 2)
    f = np.where(r < scale * 0.5, 0, 1 / np.maximum(r, scale) ** falloff)
    a = fft_filter(rng.standard_normal((n, n)), f)
    lo, hi = np.percentile(a, [1, 99])
    return np.clip((a - lo) / (hi - lo), 0, 1)


def blur(a, px):
    fx, fy = freq(a.shape[0])
    s = px / a.shape[0]
    return fft_filter(a, np.exp(-2 * (np.pi * s) ** 2 * (fx ** 2 + fy ** 2)))


def step(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def scratches(n, count, length, angle=None, spread=3.2, curve=0.004):
    """Fine lines that wrap around the tile. Their strength fades at both ends."""
    a = np.zeros((n, n))
    for _ in range(count):
        t = (angle if angle is not None else 0) + rng.normal(0, spread)
        x, y = rng.random(2) * n
        l = int(rng.uniform(0.2, 1) * length * n)
        s = np.arange(l)
        t = t + np.cumsum(np.full(l, rng.normal(0, curve)))
        xs = (x + np.cumsum(np.cos(t))).astype(int) % n
        ys = (y + np.cumsum(np.sin(t))).astype(int) % n
        a[ys, xs] = np.maximum(a[ys, xs], np.sin(np.pi * (s + 1) / (l + 1)) * rng.uniform(0.3, 1))
    return a


def normal(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    v = np.dstack([-dx, -dy, np.ones_like(h)])
    return v / np.linalg.norm(v, axis=2, keepdims=True) * 0.5 + 0.5


def save(name, rgb):
    """Rows go bottom to top, as in Blender, so +V is up."""
    n = rgb.shape[0]
    img = bpy.data.images.new(name, n, n)
    img.pixels.foreach_set(np.dstack([np.clip(rgb, 0, 1), np.ones((n, n))]).astype(np.float32).ravel())
    img.filepath_raw = os.path.join(OUT, name + ".png")
    img.file_format = "PNG"
    img.save()


def write(name, base, height, strength, ao, rough, metal):
    save(name + "_base", base)
    save(name + "_normal", normal(height, strength))
    save(name + "_orm", np.dstack([np.broadcast_to(x, height.shape) for x in (ao, rough, metal)]))


def grey(v, tint=(1, 1, 1)):
    return np.dstack([v * t for t in tint])


def mix(a, b, k):
    return a * (1 - k[..., None]) + b * k[..., None]


def paint(n=1024):
    """Sprayed enamel. Chips show primer, then bare steel; dirt runs down."""
    patches = noise(n, 5, 1.5)
    chips = step(noise(n, 26, 1.1) * 0.55 + patches * 0.6, 0.985, 1.0)
    rim = np.clip(step(blur(chips, 3), 0.04, 0.3) - chips, 0, 1)
    runs = step(noise(n, 5, 1.4, (0.14, 1.6)), 0.5, 1)
    dirt = noise(n, 3, 1.8)
    fine = scratches(n, 170, 0.12)
    v = 0.86 - 0.1 * dirt - 0.12 * runs * dirt + 0.06 * fine
    base = grey(v, (1, 0.995, 0.98))
    base = mix(base, grey(np.full((n, n), 0.42), (1, 0.8, 0.66)), rim * 0.8)
    base = mix(base, grey(0.42 + 0.2 * noise(n, 40, 0.8)), chips)
    h = -chips * 0.9 + 0.05 * noise(n, 120, 0.4) - fine * 0.25
    rough = 0.44 + 0.2 * dirt + 0.16 * runs - 0.12 * fine
    write("paint", base, blur(h, 0.8), 3.2, 1 - 0.25 * blur(chips, 4), np.where(chips > 0.5, 0.42, rough), chips * 0.95)


def metal(n=1024):
    """Rolled steel: grain along U, handling scratches and dull oil marks."""
    grain = noise(n, 60, 0.7, (1, 0.06))
    smudge = noise(n, 4, 1.7)
    fine = scratches(n, 260, 0.2, 0.0, 0.5)
    deep = scratches(n, 26, 0.35, None, 3.2)
    v = 0.6 + 0.08 * grain - 0.16 * smudge + 0.16 * fine + 0.25 * deep
    stain = step(noise(n, 9, 1.9), 0.7, 1.1)
    base = mix(grey(v, (0.98, 0.99, 1.0)), grey(v * 0.7, (1, 0.8, 0.62)), stain * 0.55)
    rough = 0.33 + 0.26 * smudge + 0.1 * grain - 0.12 * fine + 0.25 * stain
    write("metal", base, blur(0.12 * grain - 0.3 * fine - 0.8 * deep, 0.6), 2.4, 1.0, rough, 1 - 0.35 * stain)


def floor(n=1024):
    """Two by two metres of coated slabs: sealed joints, traffic wear, scuffs."""
    u = np.arange(n) / n * 2 % 1
    x, y = np.meshgrid(u, u)
    edge = np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y))  # metres to the nearest joint
    joint = 1 - step(edge, 0.006, 0.011)
    lip = 1 - step(edge, 0.011, 0.045)
    wear = noise(n, 6, 1.5)
    worn = step(wear * 0.75 + lip * 0.35 + noise(n, 60, 0.7) * 0.25, 0.86, 0.95)
    scuff = blur(scratches(n, 60, 0.14, None, 3.2, 0.012), 1.1) * 2.2
    pits = step(noise(n, 160, 0.3), 0.93, 1)
    grit = noise(n, 200, 0.2)
    v = 0.30 + 0.05 * (noise(n, 3, 1.8) - 0.5) + 0.03 * (grit - 0.5) - 0.11 * np.clip(scuff, 0, 1)
    base = grey(v, (0.92, 0.98, 1.05))
    base = mix(base, grey(0.45 + 0.08 * (grit - 0.5), (1, 0.97, 0.92)), worn * 0.75)
    base = mix(base, grey(np.full((n, n), 0.05)), joint)
    h = -joint * 3 - lip * 0.25 - worn * 0.35 - pits * 0.4 + 0.06 * grit
    rough = 0.36 + 0.2 * wear + 0.3 * worn + 0.12 * np.clip(scuff, 0, 1) + 0.3 * joint
    write("floor", base, blur(h, 0.8), 2.2, 1 - 0.8 * blur(joint, 5), rough, 0.0)


def tread(n=512):
    """Half a metre of raised-lozenge plate, polished on top by boots."""
    u = np.arange(n) / n * 8
    x, y = np.meshgrid(u, u)
    h = np.zeros((n, n))
    for cx in range(-1, 10):
        for cy in range(-1, 10):
            s = 1 if (cx + cy) % 2 else -1
            dx, dy = x - cx, y - cy
            a, b = (dx + s * dy) * 0.7071, (dx - s * dy) * 0.7071
            h = np.maximum(h, 1 - step(np.sqrt((a / 0.42) ** 2 + (b / 0.13) ** 2), 0.75, 1.0))
    dirt = noise(n, 5, 1.5)
    v = 0.42 - 0.18 * dirt * (1 - h) + 0.25 * h
    write("tread", grey(v, (0.98, 0.99, 1)), blur(h, 1.2), 3, 1 - 0.35 * blur(1 - h, 6) * (1 - h), 0.62 - 0.3 * h + 0.15 * dirt, 0.95)


def concrete(n=1024):
    """Cast panels: form marks, tie holes and water stains."""
    u = np.arange(n) / n
    x, y = np.meshgrid(u, u)
    seam = 1 - step(np.minimum(np.abs(x - 0.5), np.minimum(x, 1 - x)), 0.001, 0.004)
    seam = np.maximum(seam, 1 - step(np.minimum(y, 1 - y), 0.001, 0.004))
    holes = np.zeros((n, n))
    for cx in (0.125, 0.375, 0.625, 0.875):
        for cy in (0.2, 0.8):
            holes = np.maximum(holes, 1 - step(np.hypot(x - cx, y - cy), 0.008, 0.011))
    clouds, grit = noise(n, 3, 1.7), noise(n, 130, 0.5)
    runs = step(noise(n, 7, 1.4, (0.1, 1.5)), 0.55, 1)
    pits = step(noise(n, 90, 0.5), 0.9, 0.96)
    v = 0.40 + 0.12 * (clouds - 0.5) + 0.05 * (grit - 0.5) - 0.12 * runs - 0.2 * seam - 0.25 * holes - 0.1 * pits
    write("concrete", grey(v, (1, 0.99, 0.96)), blur(-seam * 0.8 - holes * 2.5 - pits * 0.7 + 0.12 * grit, 0.8), 2.4,
          1 - 0.6 * blur(np.maximum(seam, holes), 4), 0.8 - 0.15 * runs + 0.1 * (grit - 0.5), 0.0)


def carpet(n=1024):
    """Two by two metres of carpet squares. The pile of every second square runs the other way."""
    u = np.arange(n) / n
    x, y = np.meshgrid(u, u)
    turn = ((x * 4).astype(int) + (y * 4).astype(int)) % 2
    a, b = noise(n, 190, 0.35, (1, 0.3)), noise(n, 190, 0.35, (0.3, 1))
    pile = np.where(turn == 0, a, b)
    qx, qy = x * 4 % 1, y * 4 % 1
    seam = 1 - step(np.minimum(np.minimum(qx, 1 - qx), np.minimum(qy, 1 - qy)), 0.004, 0.016)
    worn, spots = noise(n, 4, 1.7), step(noise(n, 6, 1.9), 0.84, 1.05)
    v = 0.50 + 0.30 * (pile - 0.5) + 0.05 * turn - 0.12 * worn - 0.14 * spots - 0.07 * seam
    write("carpet", grey(v, (1, 0.99, 0.97)), blur(pile * 0.8 - seam * 0.5, 0.7), 2.8, 1 - 0.4 * blur(seam, 4) - 0.15 * (1 - pile), 0.93 - 0.1 * spots, 0.0)


def wood(n=1024):
    """Two by two metres of veneer with the grain along U."""
    wave = noise(n, 3, 1.9, (1, 0.45)) * 7 + noise(n, 12, 1.3, (1, 0.1)) * 1.5
    rings = 0.5 + 0.5 * np.sin(wave * 2 * np.pi)
    pores = step(noise(n, 40, 0.5, (1, 0.05)), 0.74, 1)
    fine, dirt = noise(n, 30, 0.6, (1, 0.04)), noise(n, 4, 1.7)
    knocks = scratches(n, 40, 0.16, None, 3.2)
    v = 0.60 + 0.16 * (rings - 0.5) + 0.16 * (fine - 0.5) - 0.20 * pores - 0.14 * dirt + 0.12 * knocks
    write("wood", grey(v, (1.0, 0.93, 0.84)), blur(-pores * 0.6 + 0.2 * fine - 0.4 * knocks, 0.7), 2.0, 1 - 0.2 * pores, 0.48 + 0.18 * dirt + 0.14 * pores, 0.0)


os.makedirs(OUT, exist_ok=True)
for make in (paint, metal, floor, tread, concrete, carpet, wood):  # new ones go last, or the others would change
    make()
print("TEXTURES OK")
