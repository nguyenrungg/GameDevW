"""Sculpting for characters: smooth shapes are added up in a volume, turned into a fine mesh, and baked onto a light one.

All coordinates are game coordinates (metres, Y up, facing +Z, the right hand at -X). Runs in the namespace of a character
script, which sets HERE and NAME. Order: add shapes to a `Sculpt`, `high()`, `low()`, `bake()`, then rig.py.
"""
import bpy, math, os, sys, time
import numpy as np
import openvdb
from mathutils import Matrix, Vector

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
RAW = os.path.join(ROOT, "assets", "export")
SCENES = os.path.join(ROOT, "assets", "blender", "scenes")
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
os.makedirs(RAW, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
FAR = 0.12
FLIP = Matrix.Diagonal((-1, 1, 1, 1))


def twin(name):
    return name[:-1] + {"L": "R", "R": "L"}[name[-1]] if name and name[-2:] in (".L", ".R") else name


class Sculpt:
    """Signed distances on a grid. `look` maps a material name to (colour, roughness, metal, share of the suit colour, glow)."""

    def __init__(self, lo, hi, voxel, look):
        self.lo, self.voxel, self.look, self.names = np.array(lo, np.float32), voxel, look, list(look)
        n = np.ceil((np.array(hi) - lo) / voxel).astype(int) + 1
        self.d, self.mat = np.full(n, FAR, np.float32), np.zeros(n, np.uint8)
        self.m, self.shapes = Matrix.Identity(4), []

    def at(self, x=0, y=0, z=0, yaw=0, pitch=0, roll=0, scale=1):
        """Local space for a `with` block. Angles in degrees."""
        me, old = self, self.m

        class Space:
            def __enter__(_):
                r = math.radians
                me.m = old @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(r(yaw), 4, "Y") @ Matrix.Rotation(r(pitch), 4, "X") @ Matrix.Rotation(r(roll), 4, "Z") @ Matrix.Scale(scale, 4)

            def __exit__(_, *a):
                me.m = old
        return Space()

    # -- shapes: distance functions of local x, y, z and the box around them -----
    def ball(self, mat, c, r, **kw):
        c, r = np.array(c, np.float32), np.broadcast_to(np.array(r, np.float32), 3)

        def f(x, y, z):
            x, y, z = (x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]
            a = np.sqrt(x * x + y * y + z * z) + 1e-6
            b = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2) + 1e-6
            return a * (a - 1) / b
        self.add(f, c - r, c + r, mat, **kw)

    def limb(self, mat, a, b, ra, rb=None, **kw):
        """Capsule that changes its radius along the way."""
        a, b, rb = np.array(a, np.float32), np.array(b, np.float32), ra if rb is None else rb
        ab, big = b - a, max(ra, rb)
        l2 = float(ab @ ab) or 1

        def f(x, y, z):
            x, y, z = x - a[0], y - a[1], z - a[2]
            h = np.clip((x * ab[0] + y * ab[1] + z * ab[2]) / l2, 0, 1)
            return np.sqrt((x - ab[0] * h) ** 2 + (y - ab[1] * h) ** 2 + (z - ab[2] * h) ** 2) - (ra + (rb - ra) * h)
        self.add(f, np.minimum(a, b) - big, np.maximum(a, b) + big, mat, **kw)

    def path(self, mat, pts, r, r2=None, steps=5, **kw):
        """Hose through points, as a smooth curve."""
        p = [Vector(q) for q in pts]
        p = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]
        out = []
        for i in range(1, len(p) - 2):
            for s in range(steps):
                t = s / steps
                out.append(0.5 * (2 * p[i] + (p[i + 1] - p[i - 1]) * t + (2 * p[i - 1] - 5 * p[i] + 4 * p[i + 1] - p[i + 2]) * t * t + (3 * p[i] - p[i - 1] - 3 * p[i + 1] + p[i + 2]) * t ** 3))
        out.append(p[-2])
        r2 = r if r2 is None else r2
        for i, (a, b) in enumerate(zip(out, out[1:])):
            n = len(out) - 1
            self.limb(mat, a, b, r + (r2 - r) * i / n, r + (r2 - r) * (i + 1) / n, **kw)

    def box(self, mat, c, h, r=0.01, taper=0.0, **kw):
        """Rounded box from its centre and half sizes. `taper` narrows x and z towards the top."""
        c, h = np.array(c, np.float32), np.array(h, np.float32)
        q = h - r

        def f(x, y, z):
            y = y - c[1]
            s = 1 - taper * np.clip(y / h[1], -1, 1)
            x, y, z = np.abs((x - c[0]) / s) - q[0], np.abs(y) - q[1], np.abs((z - c[2]) / s) - q[2]
            out = np.sqrt(np.maximum(x, 0) ** 2 + np.maximum(y, 0) ** 2 + np.maximum(z, 0) ** 2)
            return (out + np.minimum(np.maximum(np.maximum(x, y), z), 0) - r) * (1 - abs(taper))
        self.add(f, c - h * (1 + abs(taper)), c + h * (1 + abs(taper)), mat, **kw)

    def drum(self, mat, c, r, h, axis="y", edge=0.006, hole=0.0, **kw):
        """Cylinder with rounded edges, half height `h`; with `hole` a ring."""
        c = np.array(c, np.float32)
        i = "xyz".index(axis)

        def f(x, y, z):
            p = [x - c[0], y - c[1], z - c[2]]
            u, (v, w) = p.pop(i), p
            a, b = np.sqrt(v * v + w * w), np.abs(u) - h + edge
            a = np.abs(a - (r + hole) / 2) - (r - hole) / 2 + edge if hole else a - r + edge
            return np.sqrt(np.maximum(a, 0) ** 2 + np.maximum(b, 0) ** 2) + np.minimum(np.maximum(a, b), 0) - edge
        e = np.full(3, r, np.float32)
        e[i] = h
        self.add(f, c - e, c + e, mat, **kw)

    def add(self, f, lo, hi, mat, k=0.0, bone=None, rigid=False, cut=False, mirror=False, grow=0.0):
        """`k` is the width of the smooth blend. `cut` removes the shape; `mirror` repeats it on the other side."""
        g = (lambda *p: f(*p) - grow) if grow else f
        for m, b in ((self.m, bone), (FLIP @ self.m, twin(bone)))[:2 if mirror else 1]:
            inv = np.array(m.inverted(), np.float32)
            size = abs(m.to_scale().y)  # negative for a mirrored space
            corners = np.array([m @ Vector((x, y, z)) for x in (lo[0] - grow, hi[0] + grow) for y in (lo[1] - grow, hi[1] + grow) for z in (lo[2] - grow, hi[2] + grow)])
            pad = max(k, 0.02) + 2 * self.voxel
            i0 = np.clip(((corners.min(0) - pad - self.lo) / self.voxel).astype(int), 0, self.d.shape)
            i1 = np.clip(((corners.max(0) + pad - self.lo) / self.voxel).astype(int) + 2, 0, self.d.shape)
            if bone and not cut:
                self.shapes.append((g, inv, size, b, rigid))
            if (i1 <= i0).any():
                continue
            s = tuple(slice(a, b_) for a, b_ in zip(i0, i1))
            w = [(np.arange(a, b_, dtype=np.float32) * self.voxel + o).reshape([-1 if j == i else 1 for j in range(3)]) for i, (a, b_, o) in enumerate(zip(i0, i1, self.lo))]
            d1 = (g(*(inv[r, 0] * w[0] + inv[r, 1] * w[1] + inv[r, 2] * w[2] + inv[r, 3] for r in range(3))) * size).astype(np.float32)
            d0 = self.d[s]
            if cut:
                if mat:
                    self.mat[s][-d1 > d0] = self.names.index(mat)
                self.d[s] = np.maximum(d0, -d1)
                continue
            self.mat[s][d1 < d0] = self.names.index(mat)
            if k:
                h = np.clip(0.5 + 0.5 * (d0 - d1) / k, 0, 1)
                self.d[s] = d0 + (d1 - d0) * h - k * h * (1 - h)
            else:
                self.d[s] = np.minimum(d0, d1)

    def weights(self, pts, parents, soft=0.03):
        """Bones follow the shapes nearest to a point: (n, bones) array, at most four per point."""
        bones = list(parents)
        d = np.full((len(pts), len(bones)), 9.0, np.float32)
        hard = np.full(len(pts), 9.0, np.float32)
        hard_bone = np.zeros(len(pts), int)
        for f, inv, size, b, rigid in self.shapes:
            q = pts @ inv[:3, :3].T + inv[:3, 3]
            v = f(q[:, 0], q[:, 1], q[:, 2]) * size
            i = bones.index(b)
            if rigid:
                hard_bone[v < hard] = i
                hard = np.minimum(hard, v)
            else:
                d[:, i] = np.minimum(d[:, i], v)
        near = d.argmin(1)
        allowed = np.array([[a == b or parents[a] == b or parents[b] == a for b in bones] for a in bones])
        w = np.where(allowed[near], np.exp(-(d - d.min(1, keepdims=True)) / soft), 0)
        w[w < 0.03] = 0
        w[np.arange(len(w))[:, None], np.argsort(-w, 1)[:, 4:]] = 0
        solid = hard < d.min(1)
        w[solid] = 0
        w[solid, hard_bone[solid]] = 1
        return w / w.sum(1, keepdims=True)


# ---------------------------------------------------------------- noise
def noise(p, freq, seed=0):
    """Smooth value noise, 0 to 1, at points (n, 3)."""
    q = p * freq + seed * 17.31 + 1000
    i = np.floor(q).astype(np.int64)
    f = q - i
    f = f * f * (3 - 2 * f)
    out = 0
    for c in range(8):
        o = np.array([c & 1, c >> 1 & 1, c >> 2 & 1])
        h = (i + o) @ np.array([374761393, 668265263, 2147483647 // 3]) + seed * 144665
        h = (h ^ (h >> 13)) * 1274126177 & 0x7FFFFFFF
        out = out + ((h ^ (h >> 16)) & 0xFFFF) / 65535 * np.prod(np.where(o, f, 1 - f), 1)
    return out


def fractal(p, freq, seed=0, octaves=3):
    return sum(noise(p, freq * 2 ** o, seed + o) / 2 ** o for o in range(octaves)) / (2 - 2 ** (1 - octaves))


def new_mesh(name, v, faces, link=True):
    me = bpy.data.meshes.new(name)
    v = np.asarray(v, np.float32)
    me.vertices.add(len(v))
    me.vertices.foreach_set("co", np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).ravel())
    me.loops.add(faces.size)
    me.loops.foreach_set("vertex_index", faces.ravel().astype(np.int32))
    me.polygons.add(len(faces))
    me.polygons.foreach_set("loop_start", np.arange(0, faces.size, faces.shape[1], dtype=np.int32))
    me.update(calc_edges=True)
    me.shade_smooth()
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    return ob


def read(me, what, name, n):
    a = np.empty(len(getattr(me, what)) * n, np.float32)
    getattr(me, what).foreach_get(name, a)
    return a.reshape(-1, n) if n > 1 else a


def game(a):
    """Blender to game coordinates."""
    return np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)


# ---------------------------------------------------------------- meshes
def high(s, relief):
    """Fine mesh with colours. `relief(material name, points, normals)` returns height in metres and a brightness factor."""
    grid = openvdb.FloatGrid(FAR)
    grid.copyFromArray(s.d)
    v, _, quads = grid.convertToPolygons(0.0, 0.0)
    v = v.astype(np.float32) * s.voxel + s.lo
    ids = np.clip(np.rint((v - s.lo) / s.voxel).astype(int), 0, np.array(s.d.shape) - 1)
    mat = s.mat[ids[:, 0], ids[:, 1], ids[:, 2]]
    a, b, c = v[quads[:, 0]], v[quads[:, 1]], v[quads[:, 2]]
    if np.einsum("ij,ij->", a, np.cross(b, c)) < 0:
        quads = quads[:, ::-1]
    ob = new_mesh(NAME + "_high", v, quads)
    me = ob.data
    n = game(read(me, "vertices", "normal", 3))
    col, surf, glow, h = np.zeros((len(v), 3)), np.zeros((len(v), 3)), np.zeros((len(v), 3)), np.zeros(len(v))
    # Edges stick out from the average of their neighbours, corners lie below it.
    e = np.empty(len(me.edges) * 2, np.int32)
    me.edges.foreach_get("vertices", e)
    e = e.reshape(-1, 2)
    bend = v.copy()
    for _ in range(3):
        total, count = np.zeros_like(v), np.zeros(len(v))
        for x, y in ((0, 1), (1, 0)):
            for k in range(3):
                total[:, k] += np.bincount(e[:, x], bend[e[:, y], k], len(v))
            count += np.bincount(e[:, x], minlength=len(v))
        bend = total / count[:, None]
    bend = np.einsum("ij,ij->i", v - bend, n) / s.voxel
    for i, name in enumerate(s.names):
        on = mat == i
        if not on.any():
            continue
        colour, rough, metal, tint, light = s.look[name]
        up, shade = relief(name, v[on], n[on])
        wear = np.clip((bend[on] - 0.16) * 3, 0, 1) * np.clip(fractal(v[on], 40, 5) * 2.2 - 0.6, 0, 1)
        dirt = np.clip(-bend[on] * 1.6, 0, 0.6) + 0.35 * np.clip(fractal(v[on], 9, 8) * 2 - 0.95, 0, 1)
        k = 0.0 if light else 1.0
        c = np.array(colour) * (shade * (1 - k * dirt))[:, None]
        worn = np.array([0.42, 0.43, 0.44]) if metal > 0.3 else np.minimum(np.array(colour) * 1.9 + 0.05, 0.9)
        col[on] = c + (worn - c) * (k * wear * 0.75)[:, None]
        surf[on] = np.stack([np.full(on.sum(), tint) * (1 - 0.5 * wear * k), np.clip(rough + 0.22 * dirt - 0.12 * wear, 0.05, 1), np.full(on.sum(), metal)], 1)
        glow[on] = np.array(colour) * light
        h[on] = up
    v = v + n * h[:, None]
    me.vertices.foreach_set("co", np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).astype(np.float32).ravel())
    for name, data in (("col", col), ("surf", surf), ("glow", glow)):
        attr = me.color_attributes.new(name, "FLOAT_COLOR", "POINT")
        attr.data.foreach_set("color", np.hstack([data, np.ones((len(v), 1))]).astype(np.float32).ravel())
    me.update()
    m = bpy.data.materials.new("sculpt")
    m.use_nodes = True
    ob.data.materials.append(m)
    print("HIGH", len(v), "vertices")
    return ob


def show(ob):
    """Material of the fine mesh for previews."""
    nt = ob.data.materials[0].node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")

    def attr(name):
        n = nt.nodes.new("ShaderNodeVertexColor")
        n.layer_name = name
        return n.outputs["Color"]
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(attr("surf"), sep.inputs[0])
    x, y = [i for i in mix.inputs if i.type == "RGBA"]
    nt.links.new(attr("col"), x)
    y.default_value = (0.06, 0.2, 0.75, 1)
    nt.links.new(sep.outputs[0], mix.inputs["Factor"])
    nt.links.new([o for o in mix.outputs if o.type == "RGBA"][0], b.inputs["Base Color"])
    nt.links.new(sep.outputs[1], b.inputs["Roughness"])
    nt.links.new(sep.outputs[2], b.inputs["Metallic"])
    nt.links.new(attr("glow"), b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 3


def low(source, faces, name):
    """Light copy with texture coordinates."""
    ob = source.copy()
    ob.data = source.data.copy()
    ob.name = ob.data.name = name
    scene.collection.objects.link(ob)
    use(ob)
    d = ob.modifiers.new("Decimate", "DECIMATE")
    d.ratio = faces / (2 * len(ob.data.polygons))
    d.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=d.name)
    for a in [a.name for a in ob.data.color_attributes]:
        ob.data.color_attributes.remove(ob.data.color_attributes[a])
    return ob


def unwrap(ob, angle=62, margin=0.004):
    use(ob)
    ob.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, area_weight=0.6)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, margin=margin, shape_method="CONCAVE")
    bpy.ops.object.mode_set(mode="OBJECT")


def use(ob, *more):
    bpy.ops.object.select_all(action="DESELECT")
    for o in (*more, ob):
        o.hide_set(False)
        o.select_set(True)
    bpy.context.view_layer.objects.active = ob


def bake(source, target, size, reach=0.02, glows=False):
    """Colour (with some occlusion), occlusion-free surface values (suit share, roughness, metal), normals and glow, from fine to light."""
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.render.bake.use_selected_to_active = True
    scene.render.bake.cage_extrusion = reach
    scene.render.bake.max_ray_distance = reach * 2.2
    scene.render.bake.margin = 8
    nt = source.data.materials[0].node_tree
    nt.nodes.clear()
    out, em, attr = (nt.nodes.new(k) for k in ("ShaderNodeOutputMaterial", "ShaderNodeEmission", "ShaderNodeVertexColor"))
    nt.links.new(attr.outputs["Color"], em.inputs[0])
    nt.links.new(em.outputs[0], out.inputs[0])
    m = bpy.data.materials.new(NAME)
    m.use_nodes = True
    target.data.materials.clear()
    target.data.materials.append(m)
    node = m.node_tree.nodes.new("ShaderNodeTexImage")
    m.node_tree.nodes.active = node
    use(target, source)

    def run(kind, layer=None, samples=1):
        im = bpy.data.images.new("bake", size, size, float_buffer=True)
        im.colorspace_settings.name = "Non-Color"
        node.image = im
        scene.cycles.samples = samples
        if layer:
            attr.layer_name = layer
        bpy.ops.object.bake(type=kind)
        px = np.empty(size * size * 4, np.float32)
        im.pixels.foreach_get(px)
        bpy.data.images.remove(im)
        return px.reshape(size, size, 4)[..., :3]
    start = time.time()
    col, surf, nor, ao = run("EMIT", "col"), run("EMIT", "surf"), run("NORMAL"), run("AO", samples=32)
    maps = {"base": col * (0.3 + 0.7 * ao ** 1.3), "orm": surf, "normal": nor}
    if glows:
        maps["glow"] = run("EMIT", "glow")
    for kind, px in maps.items():
        srgb = kind in ("base", "glow")
        px = np.clip(px, 0, 1)
        if srgb:
            px = np.where(px <= 0.0031308, px * 12.92, 1.055 * px ** (1 / 2.4) - 0.055)
        im = bpy.data.images.new(f"{NAME}_{kind}", size, size)
        im.colorspace_settings.name = "sRGB" if srgb else "Non-Color"
        im.pixels.foreach_set(np.dstack([px, np.ones((size, size), np.float32)]).astype(np.float32).ravel())
        im.filepath_raw, im.file_format = os.path.join(RAW, f"{NAME}_{kind}.png"), "PNG"
        im.save()
    print("BAKE", NAME, size, round(time.time() - start), "s")
    finish_material(m, glows)


def finish_material(m, glows):
    nt = m.node_tree
    for n in [n for n in nt.nodes if n.type == "TEX_IMAGE"]:
        nt.nodes.remove(n)
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")

    def tex(kind):
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = bpy.data.images[f"{NAME}_{kind}"]
        return n.outputs["Color"]
    nt.links.new(tex("base"), b.inputs["Base Color"])
    sep, nm = nt.nodes.new("ShaderNodeSeparateColor"), nt.nodes.new("ShaderNodeNormalMap")
    nt.links.new(tex("orm"), sep.inputs[0])
    nt.links.new(sep.outputs[1], b.inputs["Roughness"])
    nt.links.new(sep.outputs[2], b.inputs["Metallic"])
    nt.links.new(tex("normal"), nm.inputs["Color"])
    nt.links.new(nm.outputs[0], b.inputs["Normal"])
    if glows:
        nt.links.new(tex("glow"), b.inputs["Emission Color"])
        b.inputs["Emission Strength"].default_value = 1
    m.use_backface_culling = True


# ---------------------------------------------------------------- pictures
def studio(out, views, size=(560, 760), samples=24):
    """Renders `views`: (name, camera position, target, width of the view in metres)."""
    scene.render.engine = "CYCLES"
    scene.cycles.samples, scene.cycles.use_denoising = samples, True
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.view_settings.view_transform = "AgX"
    if not scene.world:
        scene.world = bpy.data.worlds.new("Studio")
        scene.world.use_nodes = True
        next(n for n in scene.world.node_tree.nodes if n.type == "BACKGROUND").inputs[0].default_value = (0.09, 0.11, 0.14, 1)
        for p, e, s, c in (((2.5, 3.5, 3), 260, 1.5, (1, 0.96, 0.9)), ((-3, 2.2, 1.5), 90, 2, (0.6, 0.8, 1)), ((0, 3, -3), 200, 1.5, (0.7, 0.85, 1))):
            l = bpy.data.lights.new("studio", "AREA")
            l.energy, l.size, l.color = e, s, c
            o = bpy.data.objects.new("studio", l)
            o.location = (p[0], -p[2], p[1])
            o.rotation_euler = (Vector((0, 0, 1.1)) - o.location).to_track_quat("-Z", "Y").to_euler()
            scene.collection.objects.link(o)
        scene.camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
        scene.camera.data.type = "ORTHO"
        scene.collection.objects.link(scene.camera)
    for name, p, t, w in views:
        cam = scene.camera
        cam.location = (p[0], -p[2], p[1])
        cam.rotation_euler = Vector((t[0] - p[0], p[2] - t[2], t[1] - p[1])).to_track_quat("-Z", "Y").to_euler()
        cam.data.ortho_scale = w
        scene.render.filepath = f"{out}_{name}.png"
        bpy.ops.render.render(write_still=True)
