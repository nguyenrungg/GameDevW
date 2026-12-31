"""Skeleton, clips, skin and export for a sculpted character. Runs in the namespace of a character script, after sculpt.py.

Angles in clips are degrees around the game axes: +X tips an upright part forward and swings a hanging one back, +Y turns to
the character's left, +Z tips towards its right.
"""
import json

FPS = 30
TO_BLENDER = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))


def euler(a):
    x, y, z = (math.radians(v) for v in a)
    return Matrix.Rotation(y, 3, "Y") @ Matrix.Rotation(x, 3, "X") @ Matrix.Rotation(z, 3, "Z")


class Rig:
    def __init__(self, bones, lower, legs):
        """`lower` turns the left arm from the rest pose to hanging, in degrees around Z."""
        self.bones, self.legs, self.metres, self.once, self.only = bones, legs, {}, [], {}
        self.lower = lower
        self.mover = "hips" if "hips" in bones else next(iter(bones))  # the bone that carries the body up and down
        arm = bpy.data.armatures.new(NAME + "_rig")
        self.ob = bpy.data.objects.new("RIG_" + NAME, arm)
        scene.collection.objects.link(self.ob)
        scene.render.fps = FPS
        use(self.ob)
        bpy.ops.object.mode_set(mode="EDIT")
        for name, (parent, a, b) in bones.items():
            e = arm.edit_bones.new(name)
            e.head, e.tail = (a[0], -a[2], a[1]), (b[0], -b[2], b[1])
            if parent:
                e.parent = arm.edit_bones[parent]
        bpy.ops.object.mode_set(mode="OBJECT")
        self.rest = {n: arm.bones[n].matrix_local.to_3x3() for n in bones}
        self.zero = {}
        for n in bones:
            side = -1 if n.endswith(".R") else 1
            self.zero[n] = euler((0, 0, lower * side)) if n.startswith(("upperarm", "forearm", "hand", "claw")) else None
        for b in self.ob.pose.bones:
            b.rotation_mode = "QUATERNION"

    def leg(self, side, hip_y, hip_z, foot_y, foot_z, pitch, splay=0):
        """Hip, knee and ankle angles that put the foot at a place relative to its rest position. `pitch` lifts the heel."""
        g = self.legs
        a, b = g["thigh"], g["shin"]
        dy, dz = foot_y + g["ankle"] - (g["hip"][0] + hip_y), foot_z - hip_z
        d = min(max(math.hypot(dy, dz), abs(a - b) + 0.01), (a + b) * 0.999)
        aim = math.atan2(-dz, -dy)
        t1 = aim - math.acos((a * a + d * d - b * b) / (2 * a * d))
        t2 = aim + math.acos((b * b + d * d - a * a) / (2 * b * d))
        r = math.degrees
        return {"thigh" + side: (r(t1), 0, splay), "shin" + side: (r(t2 - t1), 0, 0), "foot" + side: (pitch - r(t2), 0, 0)}

    def apply(self, pose, only, frame):
        for n in only:
            b = self.ob.pose.bones[n]
            r = euler(pose.get(n, (0, 0, 0)))
            z = self.zero[n]
            if z is not None:
                r = r @ z if n.startswith("upperarm") else z.inverted() @ r @ z
            local = self.rest[n].inverted() @ (TO_BLENDER @ r @ TO_BLENDER.inverted()) @ self.rest[n]
            q = local.to_quaternion()
            if q.dot(b.rotation_quaternion) < 0:
                q.negate()
            b.rotation_quaternion = q
            b.keyframe_insert("rotation_quaternion", frame=frame)
            if n == self.mover:
                x, y, zz = pose.get("loc", (0, 0, 0))
                b.location = self.rest[n].inverted() @ Vector((x, -zz, y))
                b.keyframe_insert("location", frame=frame)

    def action(self, name):
        a = bpy.data.actions.new(name)
        self.ob.animation_data_create()
        self.ob.animation_data.action = a
        return a

    def close(self, a, linear):
        for bag in (b for l in a.layers for st in l.strips for b in st.channelbags):
            for c in bag.fcurves:
                for k in c.keyframe_points:
                    k.interpolation = "LINEAR" if linear else "BEZIER"
        track = self.ob.animation_data.nla_tracks.new()
        track.name = a.name
        track.strips.new(a.name, 0, a)
        track.mute = True
        self.ob.animation_data.action = None

    def clip(self, name, frames, pose, metres=0, only=None):
        """Loop from a function of 0 to 1. `metres` is the way covered by one cycle."""
        a = self.action(name)
        for f in [*range(0, frames, 2 if frames < 40 else 6), frames]:
            self.apply(pose(f / frames), only or self.bones, f)
        if metres:
            self.metres[name] = metres
        if only:
            self.only[name] = only
        self.close(a, frames < 40)

    def keys(self, name, frames, poses, only=None):
        """Clip that plays once, from single poses."""
        a = self.action(name)
        for f, pose in poses:
            self.apply(pose, only or self.bones, f)
        self.once.append(name)
        if only:
            self.only[name] = only
        self.close(a, False)

    def finish(self, s, relief, faces, far, texture, grip, views, glows=False, reach=0.02):
        for b in self.ob.pose.bones:
            b.rotation_quaternion, b.location = (1, 0, 0, 0), (0, 0, 0)
        fine = high(s, relief)
        near = low(fine, faces, "GEO_" + NAME)
        unwrap(near)
        if "--no-bake" in ARGS:
            m = bpy.data.materials.new(NAME)
            m.use_nodes = True
            near.data.materials.clear()
            near.data.materials.append(m)
            for k in ("base", "orm", "normal", "glow")[:4 if glows else 3]:
                im = bpy.data.images.load(os.path.join(RAW, f"{NAME}_{k}.png"))
                im.name = f"{NAME}_{k}"
                im.colorspace_settings.name = "sRGB" if k in ("base", "glow") else "Non-Color"
            finish_material(m, glows)
        else:
            bake(fine, near, texture // 2 if "--draft" in ARGS else texture, reach, glows)
        bpy.data.objects.remove(fine)
        # From far away a lighter copy is drawn, with the same textures.
        light = near.copy()
        light.data = near.data.copy()
        light.name = light.data.name = f"GEO_{NAME}_LOD1"
        scene.collection.objects.link(light)
        use(light)
        d = light.modifiers.new("Decimate", "DECIMATE")
        d.ratio = far / len(light.data.polygons)
        bpy.ops.object.modifier_apply(modifier=d.name)
        parents = {n: p for n, (p, _, _) in self.bones.items()}
        for ob in (near, light):
            ob.data.validate()
            w = s.weights(game(read(ob.data, "vertices", "co", 3)), parents)
            groups = [ob.vertex_groups.new(name=n) for n in parents]
            for i, j in zip(*np.nonzero(w)):
                groups[j].add([int(i)], float(w[i, j]), "REPLACE")
            ob.parent = self.ob
            ob.modifiers.new("Armature", "ARMATURE").object = self.ob
            print("TRIANGLES", ob.name, len(ob.data.polygons), "vertices", len(ob.data.vertices))
        self.ob["character"] = json.dumps({"metres": self.metres, "once": self.once, "only": self.only, "grip": grip, "lower": self.lower})
        if "--poses" in ARGS:
            self.pictures(ARGS[ARGS.index("--poses") + 1], views, light)
        os.makedirs(SCENES, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SCENES, NAME + ".blend"), compress=True)
        for t in self.ob.animation_data.nla_tracks:
            t.mute = False
        path = os.path.join(RAW, NAME + ".glb")
        bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_yup=True, export_apply=False, export_extras=True, export_cameras=False, export_lights=False,
                                  export_animations=True, export_animation_mode="NLA_TRACKS", export_force_sampling=True, export_optimize_animation_size=False, export_vertex_color="NONE",
                                  export_image_format="AUTO", export_tangents=False)
        print("EXPORT OK", os.path.getsize(path))

    def pictures(self, out, views, light):
        light.hide_render = True
        size = max(b[2][1] for b in self.bones.values())
        nt = bpy.data.materials[NAME].node_tree
        tracks = self.ob.animation_data.nla_tracks
        for i, (name, frame) in enumerate(views):
            for t in tracks:
                t.mute = t.name not in ("idle", name)  # clips of the upper body need legs to stand on
            scene.frame_set(frame)
            studio(out, [(f"{i:02d}", (2.6 * size, 1.1 * size, 1.9 * size), (0, 0.5 * size, 0), 1.3 * size)], (420, 460), 12)
        for t in tracks:
            t.mute = True
        light.hide_render = False
