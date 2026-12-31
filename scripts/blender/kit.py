"""Small modelling kit for generated assets.

All coordinates are game coordinates: metres, Y up, the same numbers as in packages/shared/src/maps.
The conversion to Blender's Z-up happens once, in `Model.build`.
Every primitive writes its own normals: wide faces stay flat and only the narrow bevels are rounded.
"""
import bpy, math, random
from mathutils import Matrix, Vector

# Metres covered by one repeat of each tiling texture.
TILE = {"paint": 2.0, "metal": 1.5, "floor": 2.0, "tread": 0.6, "concrete": 3.0, "fluid": 2.08, "carpet": 2.0, "wood": 2.0}


class Model:
    def __init__(self, name, seed=1):
        self.name = name
        self.verts, self.normals, self.uvs, self.tints = [], [], [], []
        self.faces, self.mats, self.names = [], [], []
        self.m = Matrix.Identity(4)
        self.rnd = random.Random(seed)

    # -- plumbing ---------------------------------------------------------
    def at(self, x=0, y=0, z=0, yaw=0, pitch=0, roll=0, scale=1):
        """Local space for a `with` block."""
        model, old = self, self.m

        class Space:
            def __enter__(self):
                model.m = old @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, "Y") @ Matrix.Rotation(pitch, 4, "X") @ Matrix.Rotation(roll, 4, "Z") @ Matrix.Scale(scale, 4)

            def __exit__(self, *_):
                model.m = old
        return Space()

    def vert(self, p, n, uv, tint):
        self.verts.append(self.m @ Vector(p))
        self.normals.append((self.m.to_3x3() @ Vector(n)).normalized())
        self.uvs.append(uv)
        self.tints.append(tint)
        return len(self.verts) - 1

    def face(self, idx, mat):
        """Adds a face and turns it the way its vertex normals point."""
        p = [self.verts[i] for i in idx]
        n = (p[1] - p[0]).cross(p[2] - p[0])
        if n.length < 1e-10 and len(p) > 3:
            n = (p[2] - p[0]).cross(p[3] - p[0])
        want = sum((self.normals[i] for i in idx), Vector())
        self.faces.append(tuple(idx) if n.dot(want) >= 0 else tuple(reversed(idx)))
        if mat not in self.names:
            self.names.append(mat)
        self.mats.append(self.names.index(mat))

    # -- primitives -------------------------------------------------------
    def box(self, mat, x0, y0, z0, x1, y1, z1, tint=(1, 1, 1), bevel=0.008, skip="", turn=False):
        """Bevelled box. `skip` names hidden sides by axis: x X y Y z Z (small = low side)."""
        lo, hi = (min(x0, x1), min(y0, y1), min(z0, z1)), (max(x0, x1), max(y0, y1), max(z0, z1))
        b = min(bevel, *(0.45 * (hi[i] - lo[i]) for i in range(3)))
        k = 1 / TILE.get(mat, 1.0)
        ou, ov = self.rnd.random(), self.rnd.random()
        v = {}
        for a in range(3):
            for s in range(8):
                side = [(s >> i) & 1 for i in range(3)]
                if "xyz"[a] in skip and side[a] == 0 or "XYZ"[a] in skip and side[a] == 1:
                    continue
                p = [(hi[i] - (b if i != a else 0)) if side[i] else (lo[i] + (b if i != a else 0)) for i in range(3)]
                n = [0, 0, 0]
                n[a] = 1 if side[a] else -1
                q = (p[2], p[1]) if a == 0 else (p[0], p[2]) if a == 1 else (p[0], p[1])
                if turn:
                    q = (q[1], q[0])
                v[(s, a)] = self.vert(p, n, (q[0] * k + ou, q[1] * k + ov), tint)
        for a in range(3):
            i, j = [(1, 2), (0, 2), (0, 1)][a]
            for side in (0, 1):
                c = side << a
                q = [(c, a), (c | 1 << i, a), (c | 1 << i | 1 << j, a), (c | 1 << j, a)]
                if all(x in v for x in q):
                    self.face([v[x] for x in q], mat)
            # The edge running along axis `a` joins the sides of the two other axes.
            for si in (0, 1):
                for sj in (0, 1):
                    c = si << i | sj << j
                    q = [(c, i), (c | 1 << a, i), (c | 1 << a, j), (c, j)]
                    if b > 0 and all(x in v for x in q):
                        self.face([v[x] for x in q], mat)
        if b > 0:
            for s in range(8):
                q = [(s, a) for a in range(3)]
                if all(x in v for x in q):
                    self.face([v[x] for x in q], mat)

    def lathe(self, mat, profile, seg=16, tint=(1, 1, 1), a0=0.0, a1=math.tau, inside=False):
        """Turns a list of (radius, height) around the local Y axis. Corners sharper than 30 degrees stay sharp."""
        k = 1 / TILE.get(mat, 1.0)
        full = abs(a1 - a0 - math.tau) < 1e-6
        seg_n = []
        for (r0, h0), (r1, h1) in zip(profile, profile[1:]):
            l = math.hypot(r1 - r0, h1 - h0) or 1
            seg_n.append(((h1 - h0) / l, -(r1 - r0) / l))
        along = 0.0
        big = max(r for r, _ in profile)
        turns = 2 if mat == "fluid" else max(1, round(big * (a1 - a0) * k * 4)) / 4  # whole repeats around, so there is no seam
        for i, ((r0, h0), (r1, h1)) in enumerate(zip(profile, profile[1:])):
            def soft(j):
                if 0 <= j < len(seg_n) and seg_n[i][0] * seg_n[j][0] + seg_n[i][1] * seg_n[j][1] > 0.86:
                    x, y = seg_n[i][0] + seg_n[j][0], seg_n[i][1] + seg_n[j][1]
                    l = math.hypot(x, y)
                    return (x / l, y / l)
                return seg_n[i]
            l = math.hypot(r1 - r0, h1 - h0)
            rows = []
            for (r, h), (nr, ny), t in (((r0, h0), soft(i - 1), along), ((r1, h1), soft(i + 1), along + l)):
                row = []
                for s in range(seg + 1):
                    a = a0 + (a1 - a0) * s / seg
                    c, d = math.sin(a), math.cos(a)
                    sg = -1 if inside else 1
                    row.append(self.vert((c * r, h, d * r), (c * nr * sg, ny * sg, d * nr * sg), (s / seg * turns, t * k), tint))
                rows.append(row)
            along += l
            for s in range(seg):
                a, b, c, d = rows[0][s], rows[0][s + 1], rows[1][s + 1], rows[1][s]
                if r0 < 1e-6:
                    self.face([a, c, d], mat)
                elif r1 < 1e-6:
                    self.face([a, b, c], mat)
                else:
                    self.face([a, b, c, d], mat)
        return full

    def rod(self, mat, p, q, r, seg=8, tint=(1, 1, 1), caps=True, r2=None):
        """Straight cylinder between two points."""
        p, q = Vector(p), Vector(q)
        d = q - p
        l, old = d.length, self.m
        self.m = old @ Matrix.Translation(p) @ Vector((0, 1, 0)).rotation_difference(d).to_matrix().to_4x4()
        r2 = r if r2 is None else r2
        self.lathe(mat, ([(0, 0)] if caps else []) + [(r, 0), (r2, l)] + ([(0, l)] if caps else []), seg, tint)
        self.m = old

    def pipe(self, mat, pts, r, seg=8, tint=(1, 1, 1), bend=None, flange=0.0, steps=4):
        """Tube along a path with rounded corners. `flange` adds a collar at this spacing in metres."""
        pts = [Vector(p) for p in pts]
        bend = r * 2.5 if bend is None else bend
        path = [pts[0]]
        for a, b, c in zip(pts, pts[1:], pts[2:]):
            u, w = (a - b), (c - b)
            t = min(bend, u.length * 0.49, w.length * 0.49)
            s, e = b + u.normalized() * t, b + w.normalized() * t
            for i in range(steps + 1):
                f = i / steps
                path.append(s.lerp(b, f).lerp(b.lerp(e, f), f))
        path.append(pts[-1])
        dirs = [(path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized() for i in range(len(path))]
        side = dirs[0].orthogonal().normalized()
        k, along, last = 1 / TILE.get(mat, 1.0), 0.0, None
        turns = max(1, round(math.tau * r * k * 4)) / 4
        for i, p in enumerate(path):
            side = (side - dirs[i] * side.dot(dirs[i])).normalized()
            up = dirs[i].cross(side)
            if i:
                along += (p - path[i - 1]).length
            ring = []
            for s in range(seg + 1):
                a = math.tau * s / seg
                n = side * math.cos(a) + up * math.sin(a)
                ring.append(self.vert(p + n * r, n, (along * k, s / seg * turns), tint))
            if last:
                for s in range(seg):
                    self.face([last[s], last[s + 1], ring[s + 1], ring[s]], mat)
            last = ring
        if flange:
            for a, b in zip(pts, pts[1:]):
                d = b - a
                n = int((d.length - 0.3) // flange)
                for i in range(n):
                    c = a + d.normalized() * (d.length * (i + 1) / (n + 1))
                    self.rod(mat, c - d.normalized() * 0.03, c + d.normalized() * 0.03, r * 1.32, seg, tint)

    def prism(self, mat, poly, lo, hi, axis="z", tint=(1, 1, 1)):
        """Extrudes a convex polygon. For axis z the polygon is (x, y), for x it is (z, y), for y it is (x, z)."""
        lo, hi = min(lo, hi), max(lo, hi)

        def p3(u, w, t):
            return {"z": (u, w, t), "x": (t, w, u), "y": (u, t, w)}[axis]
        k = 1 / TILE.get(mat, 1.0)
        cu, cw = sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly)
        for t, s in ((lo, -1), (hi, 1)):
            self.face([self.vert(p3(u, w, t), p3(0, 0, s), (u * k, w * k), tint) for u, w in poly], mat)
        for (u0, w0), (u1, w1) in zip(poly, poly[1:] + poly[:1]):
            nu, nw = w1 - w0, u0 - u1
            if nu * ((u0 + u1) / 2 - cu) + nw * ((w0 + w1) / 2 - cw) < 0:
                nu, nw = -nu, -nw
            l = math.hypot(u1 - u0, w1 - w0)
            self.face([self.vert(p3(u, w, t), p3(nu, nw, 0), (a * k, t * k), tint) for u, w, t, a in ((u0, w0, lo, 0), (u1, w1, lo, l), (u1, w1, hi, l), (u0, w0, hi, 0))], mat)

    def card(self, mat, centre, right, up, uv=(0, 0, 1, 1), tint=(1, 1, 1)):
        """Flat rectangle; `right` and `up` are half sizes. `uv` is u0 v0 u1 v1, V up."""
        c, r, u = Vector(centre), Vector(right), Vector(up)
        n = r.cross(u)
        self.face([self.vert(c + r * a + u * b, n, (uv[0] if a < 0 else uv[2], uv[1] if b < 0 else uv[3]), tint) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], mat)

    # -- output -----------------------------------------------------------
    def build(self, collection, materials):
        me = bpy.data.meshes.new(self.name)
        me.from_pydata([(v.x, -v.z, v.y) for v in self.verts], [], self.faces)
        for n in self.names:
            me.materials.append(materials[n])
        me.polygons.foreach_set("material_index", self.mats)
        uv = me.uv_layers.new(name="UVMap")
        col = me.color_attributes.new("Tint", "FLOAT_COLOR", "POINT")
        for i, t in enumerate(self.tints):
            col.data[i].color = (*t, 1)
        for l in me.loops:
            uv.data[l.index].uv = self.uvs[l.vertex_index]
        me.normals_split_custom_set_from_vertices([(n.x, -n.z, n.y) for n in self.normals])
        ob = bpy.data.objects.new(self.name, me)
        collection.objects.link(ob)
        return ob
