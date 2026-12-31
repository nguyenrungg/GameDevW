"""Modelling for stylised characters: every piece is a clean mesh of its own, all share one painted texture.

Runs in the namespace of a character script, after sculpt.py, whose helpers it uses. Coordinates are game coordinates (metres,
Y up, facing +Z, the left hand at +X). A piece is a loft of rings, a rounded slab, or a patch laid on a surface. It carries:
its place in the pose it is modelled in, its place in its own local space, how far around and along it is, and a number for what
it is made of. `paint_textures` bakes these per texel and lets the character script colour them with plain functions.
"""
import bmesh


def hexa(h):
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def ease(a, b, x):
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def spline(pts, n):
    """`n` points along a smooth curve through `pts`; works for any number of columns."""
    p = np.array(pts, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    t = np.linspace(0, len(p) - 3 - 1e-9, n)
    i = t.astype(int)
    t = (t - i)[:, None]
    a, b, c, d = p[i], p[i + 1], p[i + 2], p[i + 3]
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)


def ring(a, b, n=20, e=2.5, c=(0, 0), start=math.pi, turn=0.0):
    """Superellipse in the ground plane as (n, 2). Point 0 is at the back, so the seam of the texture hides there."""
    t = np.arange(n) / n * math.tau + start
    s, k = np.sin(t), np.cos(t)
    x, z = a * np.sign(s) * np.abs(s) ** (2 / e), b * np.sign(k) * np.abs(k) ** (2 / e)
    r = math.radians(turn)
    return np.stack([c[0] + x * math.cos(r) + z * math.sin(r), c[1] - x * math.sin(r) + z * math.cos(r)], 1)


class Kit:
    def __init__(self, kinds, parents):
        self.kinds, self.parents, self.parts, self.m = kinds, parents, [], Matrix.Identity(4)
        self.group = bpy.data.collections.new("Parts")
        scene.collection.children.link(self.group)

    at = Sculpt.at

    # -- pieces ---------------------------------------------------------------
    def loft(self, name, kind, rings, bone, caps=(True, True), closed=True, mirror=False, sharp=50, density=1.0):
        """Surface through rings of the same number of points, (k, n, 3) in local space."""
        r = np.array(rings, float)
        k, n, _ = r.shape
        m = n if closed else n - 1
        around = np.linalg.norm(np.roll(r, -1, 1) - r, axis=2)
        if not closed:
            around = around[:, :-1]
        width = around.sum(1).max()
        along = np.concatenate([[0], np.linalg.norm(np.diff(r, axis=0), axis=2).mean(1).cumsum()])
        v, faces, uv, loc = [*r.reshape(-1, 3)], [], [], []
        cum = np.concatenate([np.zeros((k, 1)), around.cumsum(1)], 1) / np.maximum(around.sum(1, keepdims=True), 1e-9)
        for i in range(k - 1):
            for j in range(m):
                q = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
                faces.append([a * n + b % n for a, b in q])
                mean = np.linspace(0, 1, m + 1)
                uv.append([(mean[b] * width, along[a]) for a, b in q])
                loc.append([(mean[b], along[a] / max(along[-1], 1e-9)) for a, b in q])
        for end, want in ((0, caps[0]), (k - 1, caps[1])):
            if not want:
                continue
            c = len(v)
            v.append(r[end].mean(0))
            # A flat picture of the lid beside the strip.
            p = r[end] - v[-1]
            x = p[np.linalg.norm(p, axis=1).argmax()]
            x = x / (np.linalg.norm(x) + 1e-9)
            nn = sum(np.cross(p[j], p[(j + 1) % n]) for j in range(n))
            y = np.cross(nn / (np.linalg.norm(nn) + 1e-12), x)
            flat = [(float(q @ x) + width * 1.5, float(q @ y) + (end > 0) * 0.5) for q in p]
            for j in range(m):
                j2 = (j + 1) % n
                f = [end * n + j2, end * n + j, c] if end == 0 else [end * n + j, end * n + j2, c]
                faces.append(f)
                t = [flat[j2], flat[j]] if end == 0 else [flat[j], flat[j2]]
                uv.append([*t, (width * 1.5, (end > 0) * 0.5)])
                loc.append([(0.5, float(end > 0))] * 3)
        self.add(name, kind, np.array(v), faces, uv, loc, bone, mirror, sharp, density)

    def slab(self, name, kind, c, h, bone, r=0.008, seg=2, mirror=False, taper=0.0, density=1.0):
        """Box with rounded edges from its centre and half sizes. `taper` narrows it towards the top."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=2)
        for v in bm.verts:
            s = 1 - taper * v.co.y
            v.co = Vector((v.co.x * h[0] * s, v.co.y * h[1], v.co.z * h[2] * s))
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(r, min(h) * 0.95), segments=seg, profile=0.5, affect="EDGES")
        bm.normal_update()
        v = np.array([p.co for p in bm.verts])
        faces, uv, loc = [], [], []
        for f in bm.faces:
            i = max(range(3), key=lambda q: abs(f.normal[q]))
            a, b = [q for q in range(3) if q != i]
            off = (i * 2 + (f.normal[i] > 0)) * max(h) * 2.6
            faces.append([p.index for p in f.verts])
            uv.append([(p.co[a] + off, p.co[b]) for p in f.verts])
            loc.append([(0.5 + 0.5 * p.co.x / h[0], 0.5 + 0.5 * p.co.y / h[1]) for p in f.verts])
        bm.free()
        self.add(name, kind, v + np.array(c), faces, uv, loc, bone, mirror, 40, density)

    def patch(self, name, kind, surface, c, h, bone, lift=0.004, p=5.0, n=(8, 12), mirror=False, turn=0.0, density=1.0, bend=0.0):
        """Rounded rectangle laid on `surface(x, y) -> z`, with its rim sunk in. `bend` arches it."""
        nx, ny = n
        v, faces, uv, loc = [], [], [], []
        w = math.radians(turn)
        for j in range(ny + 1):
            for i in range(nx + 1):
                a, b = 2 * i / nx - 1, 2 * j / ny - 1
                m = max(abs(a), abs(b))
                s = m / (abs(a) ** p + abs(b) ** p) ** (1 / p) if m else 0
                a, b = a * s * h[0], b * s * h[1]
                x, y = c[0] + a * math.cos(w) - b * math.sin(w), c[1] + a * math.sin(w) + b * math.cos(w) + bend * (1 - (a / h[0]) ** 2)
                v.append((x, y, surface(x, y) + (lift if m < 0.999 else -lift)))
                loc.append((0.5 + 0.5 * a / h[0], 0.5 + 0.5 * b / h[1]))
        q = lambda i, j: j * (nx + 1) + i
        for j in range(ny):
            for i in range(nx):
                f = [q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)]
                faces.append(f)
                uv.append([(v[k][0], v[k][1]) for k in f])
        self.add(name, kind, np.array(v), faces, uv, [[loc[k] for k in f] for f in faces], bone, mirror, 60, density)

    def tube(self, name, kind, pts, bone, n=8, k=None, up=(0, 1, 0), mirror=False, caps=(True, True), density=1.0):
        """Hose along points (x, y, z, half width, half height). The width lies across the path and `up`."""
        p = spline(pts, k or 3 * len(pts))
        t = np.gradient(p[:, :3], axis=0)
        t /= np.linalg.norm(t, axis=1, keepdims=True)
        side = np.cross(np.broadcast_to(np.array(up, float), t.shape), t)
        side /= np.linalg.norm(side, axis=1, keepdims=True)
        top = np.cross(t, side)
        a = np.arange(n) / n * math.tau + math.pi
        self.loft(name, kind, [[q[:3] + s * q[3] * math.sin(x) + o * q[4] * math.cos(x) for x in a] for q, s, o in zip(p, side, top)], bone, caps, mirror=mirror, density=density)

    def add(self, name, kind, v, faces, uv, loc, bone, mirror, sharp, density):
        for m, side in ((self.m, ".L"), (FLIP @ self.m, ".R"))[:2 if mirror else 1]:
            mm = np.array(m)
            w = v @ mm[:3, :3].T + mm[:3, 3]
            flip = np.linalg.det(mm[:3, :3]) < 0
            fs, us, ls = ([list(reversed(f)) for f in q] for q in (faces, uv, loc)) if flip else (faces, uv, loc)
            me = bpy.data.meshes.new(name + (side if mirror else ""))
            me.from_pydata([(x, -z, y) for x, y, z in w], [], fs)
            # Every piece must face outwards, however its rings were wound.
            bm = bmesh.new()
            bm.from_mesh(me)
            layer = bm.loops.layers.uv.new("UVMap")
            info = bm.loops.layers.uv.new("loc")
            for f, u, l in zip(bm.faces, us, ls):
                for c, a, b in zip(f.loops, u, l):
                    c[layer].uv = [q * math.sqrt(density) for q in a]
                    c[info].uv = b
            if kind not in ("eye", "lash", "brow"):
                bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            bm.to_mesh(me)
            bm.free()
            at = me.attributes.new("local", "FLOAT_VECTOR", "POINT")
            at.data.foreach_set("vector", np.asarray(v, np.float32).ravel())
            k = me.attributes.new("kind", "FLOAT", "POINT")
            k.data.foreach_set("value", np.full(len(me.vertices), self.kinds.index(kind) / 64, np.float32))
            me.shade_smooth()
            me.set_sharp_from_angle(angle=math.radians(sharp))
            ob = bpy.data.objects.new(me.name, me)
            self.group.objects.link(ob)
            b = bone if side == ".L" else (twin(bone) if isinstance(bone, str) else [(twin(n), at_) for n, at_ in bone])
            self.weigh(ob, b, np.asarray(v))
            ob["kind"] = kind
            self.parts.append(ob)

    def weigh(self, ob, bone, local):
        """`bone` is a name, or a chain [(bone, local y where it hands over to the next, width)] from the top down."""
        if isinstance(bone, str):
            ob.vertex_groups.new(name=bone).add(range(len(local)), 1.0, "REPLACE")
            return
        y = local[:, 1]
        left = np.ones(len(y))
        for n, (at, wide) in bone:
            share = left if at is None else left * ease(at - wide, at + wide, y)
            left = left - share
            g = ob.vertex_groups.new(name=n)
            for i in np.nonzero(share > 0.001)[0]:
                g.add([int(i)], float(share[i]), "REPLACE")

    # -- one mesh and its textures --------------------------------------------
    def join(self, name):
        obs = []
        for i, p in enumerate(self.parts):
            o = p.copy()
            o.data = p.data.copy()
            count = len(o.data.loops)
            for key, value in (("piece", np.full(count, i)), ("corner", np.arange(count))):
                o.data.attributes.new(key, "INT", "CORNER").data.foreach_set("value", value.astype(np.int32))
            scene.collection.objects.link(o)
            obs.append(o)
        use(obs[0], *obs[1:])
        bpy.ops.object.join()
        ob = bpy.context.view_layer.objects.active
        ob.name = ob.data.name = name
        ob.data.uv_layers.active = ob.data.uv_layers["UVMap"]
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.select_all(action="SELECT")
        bpy.ops.uv.pack_islands(rotate=True, scale=True, margin=0.0025, shape_method="CONCAVE")
        bpy.ops.object.mode_set(mode="OBJECT")
        # The editable pieces get the same places in the texture.
        me = ob.data
        piece, corner = np.empty(len(me.loops), np.int32), np.empty(len(me.loops), np.int32)
        me.attributes["piece"].data.foreach_get("value", piece)
        me.attributes["corner"].data.foreach_get("value", corner)
        uv = np.empty(len(me.loops) * 2, np.float32)
        me.uv_layers["UVMap"].data.foreach_get("uv", uv)
        for i, p in enumerate(self.parts):
            s = piece == i
            own = np.empty((s.sum(), 2), np.float32)
            own[corner[s]] = uv.reshape(-1, 2)[s]
            p.data.uv_layers["UVMap"].data.foreach_set("uv", own.ravel())
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.quads_convert_to_tris(quad_method="BEAUTY", ngon_method="BEAUTY")
        bpy.ops.object.mode_set(mode="OBJECT")
        return ob


def bake_maps(ob, size, paint, kinds, samples=48):
    """Bakes places and occlusion, calls `paint(kind, p, n, local, loc, ao)` for the texels of each kind, writes the images."""
    start = time.time()
    scene.render.engine, scene.cycles.device = "CYCLES", "CPU"
    scene.render.bake.use_selected_to_active, scene.render.bake.margin = False, 0
    m = bpy.data.materials.new(NAME)
    m.use_nodes = True
    ob.data.materials.clear()
    ob.data.materials.append(m)
    nt = m.node_tree
    old = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    target, em = nt.nodes.new("ShaderNodeTexImage"), nt.nodes.new("ShaderNodeEmission")
    nt.nodes.active = target
    ob.data.uv_layers.active = ob.data.uv_layers["UVMap"]
    use(ob)

    def run(kind, source=None, samples=1, n=size):
        im = bpy.data.images.new("bake", n, n, float_buffer=True, alpha=True)
        im.colorspace_settings.name = "Non-Color"
        im.generated_color = (0, 0, 0, 0)
        target.image = im
        scene.cycles.samples = samples
        if source is not None:
            nt.links.new(source, em.inputs[0])
            nt.links.new(em.outputs[0], out.inputs[0])
        bpy.ops.object.bake(type=kind)
        px = np.empty(n * n * 4, np.float32)
        im.pixels.foreach_get(px)
        bpy.data.images.remove(im)
        return px.reshape(n, n, 4)

    def node(kind, **kw):
        n = nt.nodes.new(kind)
        for k, v in kw.items():
            setattr(n, k, v)
        return n
    geo = node("ShaderNodeNewGeometry")
    pos = run("EMIT", geo.outputs["Position"])
    on = pos[..., 3] > 0.5
    nor = run("EMIT", geo.outputs["Normal"])
    local = run("EMIT", node("ShaderNodeAttribute", attribute_name="local").outputs["Vector"])
    kind = run("EMIT", node("ShaderNodeAttribute", attribute_name="kind").outputs["Fac"])[..., 0]
    loc = run("EMIT", node("ShaderNodeUVMap", uv_map="loc").outputs["UV"])
    nt.links.new(old.outputs[0], out.inputs[0])
    scene.world = scene.world or bpy.data.worlds.new("bake")
    scene.world.light_settings.distance = 0.35
    scene.cycles.use_adaptive_sampling = False
    raw = run("AO", samples=samples, n=size // 2)
    ao, have = raw[..., 0], (raw[..., 3] > 0.5).astype(np.float32)
    # The grain of the samples is smoothed out inside the islands.
    for _ in range(3):
        total, count = ao * have, have.copy()
        for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)):
            total += np.roll(ao * have, d, ax)
            count += np.roll(have, d, ax)
        ao = np.where(count > 0, total / np.maximum(count, 1), 1)
        have = np.maximum(have, count > 0)
    ao = ao.repeat(2, 0).repeat(2, 1)
    P, N = game(pos[..., :3][on]), game(nor[..., :3][on])
    K = np.rint(kind[on] * 64).astype(int)
    L, UV, A = local[..., :3][on], loc[..., :2][on], ao[on]
    base, orm, glow, height = np.zeros((len(P), 3)), np.zeros((len(P), 3)), np.zeros((len(P), 3)), np.zeros(len(P))
    for i, name in enumerate(kinds):
        s = K == i
        if s.any():
            c, rough, metal, tint, light, h = paint(name, P[s], N[s], L[s], UV[s], A[s])
            base[s], glow[s], height[s] = c, light, h
            orm[s] = np.stack(np.broadcast_arrays(tint, rough, metal), 1)
    print("PAINT", len(P), "texels,", round(100 * on.mean()), "% used", round(time.time() - start), "s")

    def spread(px, rounds=10):
        """Grows the islands into the gaps, so that smaller sizes of the texture do not pick up black."""
        px, have = px.copy(), on.copy()
        for _ in range(rounds):
            total, count = np.zeros_like(px), np.zeros(have.shape, np.float32)
            for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)):
                h = np.roll(have, d, ax)
                total += np.roll(px, d, ax) * h[..., None]
                count += h
            new = ~have & (count > 0)
            px[new] = total[new] / count[new][:, None]
            have |= new
        px[~have] = px[on].mean(0)
        return px

    def image(k, values, srgb):
        px = np.zeros((size, size, values.shape[1]), np.float32)
        px[on] = values
        px = np.clip(spread(px), 0, 1)
        if srgb:
            px = np.where(px <= 0.0031308, px * 12.92, 1.055 * px ** (1 / 2.4) - 0.055)
        im = bpy.data.images.new(f"{NAME}_{k}", size, size, float_buffer=k == "height")
        im.colorspace_settings.name = "sRGB" if srgb else "Non-Color"
        im.pixels.foreach_set(np.dstack([np.broadcast_to(px, (size, size, 3)), np.ones((size, size), np.float32)]).astype(np.float32).ravel())
        if k != "height":
            im.filepath_raw, im.file_format = os.path.join(RAW, f"{NAME}_{k}.png"), "PNG"
            im.save()
        return im
    image("base", base, True), image("orm", orm, False), image("glow", glow, True)
    # Folds, seams and strands become a normal map. Heights are in metres.
    tex = node("ShaderNodeTexImage")
    tex.image = image("height", 0.5 + height[:, None] * 20, False)
    bump = node("ShaderNodeBump")
    bump.inputs["Distance"].default_value, bump.inputs["Strength"].default_value = 0.05, 1
    nt.links.new(tex.outputs[0], bump.inputs["Height"])
    nt.links.new(bump.outputs[0], old.inputs["Normal"])
    nt.nodes.active = target
    n = run("NORMAL")[..., :3]
    image("normal", n[on], False)
    nt.nodes.clear()
    b, o = node("ShaderNodeBsdfPrincipled"), node("ShaderNodeOutputMaterial")
    nt.links.new(b.outputs[0], o.inputs[0])
    finish_material(m, True)
    print("BAKE", NAME, size, round(time.time() - start), "s")
    return m


def sheet(out, views, size=(700, 800), samples=32, back=(0.055, 0.075, 0.13)):
    """Pictures of the finished character: `views` is a list of (name, camera, target, width of the view in metres)."""
    studio(out, [], size, samples)
    w = scene.world
    if not w.use_nodes or not any(l.name.startswith("studio") for l in bpy.data.lights):
        for p, e, s, c in (((2.2, 3.2, 3.2), 210, 2.2, (1, 0.97, 0.93)), ((-3, 1.8, 2.2), 90, 2.5, (0.65, 0.8, 1)), ((-1.2, 2.6, -3), 210, 1.4, (0.55, 0.78, 1)), ((2.4, 1.2, -2.4), 110, 1.4, (0.6, 0.7, 1))):
            l = bpy.data.lights.new("studio", "AREA")
            l.energy, l.size, l.color = e, s, c
            o = bpy.data.objects.new("studio", l)
            o.location = (p[0], -p[2], p[1])
            o.rotation_euler = (Vector((0, 0, 1.0)) - o.location).to_track_quat("-Z", "Y").to_euler()
            scene.collection.objects.link(o)
    w.use_nodes = True
    n = next((n for n in w.node_tree.nodes if n.type == "BACKGROUND"), None)
    if n is None:
        n = w.node_tree.nodes.new("ShaderNodeBackground")
        w.node_tree.links.new(n.outputs[0], w.node_tree.nodes.new("ShaderNodeOutputWorld").inputs[0])
    n.inputs[0].default_value = (*back, 1)
    n.inputs[1].default_value = 4
    if not scene.camera:
        scene.camera = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
        scene.collection.objects.link(scene.camera)
    scene.camera.data.type = "ORTHO"
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    for name, p, t, width in views:
        cam = scene.camera
        cam.location = (p[0], -p[2], p[1])
        cam.rotation_euler = Vector((t[0] - p[0], p[2] - t[2], t[1] - p[1])).to_track_quat("-Z", "Y").to_euler()
        cam.data.ortho_scale = width
        scene.render.filepath = f"{out}_{name}.png"
        bpy.ops.render.render(write_still=True)
