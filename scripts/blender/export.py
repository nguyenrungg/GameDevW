"""Last part of every room script: turns the baked arrays into images and writes the raw GLB. Runs in the namespace of the room."""
import tempfile


def denoise(light):
    """Open Image Denoise through the compositor. Allows a clean light map from few samples."""
    n = light.shape[0]
    tmp = tempfile.mkdtemp()
    im = bpy.data.images.new("noisy", n, n, float_buffer=True)
    im.colorspace_settings.name = "Non-Color"
    im.pixels.foreach_set(np.dstack([light, np.ones((n, n), np.float32)]).astype(np.float32).ravel())
    im.filepath_raw, im.file_format = os.path.join(tmp, "in.exr"), "OPEN_EXR"
    im.save()
    im = bpy.data.images.load(im.filepath_raw)
    im.colorspace_settings.name = "Linear Rec.709"
    s = bpy.data.scenes.new("Denoise")
    tree = bpy.data.node_groups.new("Denoise", "CompositorNodeTree")
    s.compositing_node_group = tree
    tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    a, b, c = tree.nodes.new("CompositorNodeImage"), tree.nodes.new("CompositorNodeDenoise"), tree.nodes.new("NodeGroupOutput")
    a.image = im
    tree.links.new(a.outputs[0], b.inputs[0])
    tree.links.new(b.outputs[0], c.inputs[0])
    s.camera = bpy.data.objects.new("DenoiseCamera", bpy.data.cameras.new("DenoiseCamera"))
    s.collection.objects.link(s.camera)
    s.render.engine, s.cycles.samples = "CYCLES", 1
    s.render.resolution_x = s.render.resolution_y = n
    s.render.image_settings.file_format = "OPEN_EXR"
    s.render.filepath = os.path.join(tmp, "out.exr")
    bpy.ops.render.render(write_still=True, scene=s.name)
    out = bpy.data.images.load(s.render.filepath)
    px = np.empty(n * n * 4, np.float32)
    out.pixels.foreach_get(px)
    bpy.data.scenes.remove(s)
    return px.reshape(n, n, 4)[..., :3]


RANGE = {"on": 4.0, "off": 1.0}  # light value stored as white
for name in ("on", "off"):
    light = np.load(os.path.join(RAW, f"{ROOM}_light_{name}.npy")).astype(np.float32)
    light = denoise(light)
    s = light.shape[0]
    x = np.clip(light / RANGE[name], 0, 1)
    x = np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055)
    im = bpy.data.images.new("out_" + name, s, s)
    im.pixels.foreach_set(np.dstack([x, np.ones((s, s), np.float32)]).astype(np.float32).ravel())
    im.filepath_raw, im.file_format = os.path.join(RAW, f"{ROOM}_light_{name}.png"), "PNG"
    im.save()
    meta["lightmap"][name] = RANGE[name]

if os.path.exists(os.path.join(RAW, ROOM + "_env.exr")):  # absent when nothing was baked
    env = bpy.data.images.load(os.path.join(RAW, ROOM + "_env.exr"))
    env.colorspace_settings.name = "Non-Color"
    w, h = env.size
    px = np.empty(w * h * 4, np.float32)
    env.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)
    weight = np.cos((np.arange(h) + 0.5) / h * math.pi - math.pi / 2)[:, None]
    lum = px[..., :3] @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    px[..., :3] = np.minimum(px[..., :3] / ((np.minimum(lum, 4) * weight).sum() / (weight.sum() * w)), 30)
    hdr = bpy.data.images.new("env", w, h, float_buffer=True)
    hdr.colorspace_settings.name = "Non-Color"
    hdr.pixels.foreach_set(px.ravel())
    hdr.filepath_raw, hdr.file_format = os.path.join(RAW, ROOM + "_env.hdr"), "HDR"
    hdr.save()

json.dump(meta, open(meta_file, "w"))
for c in ("Lights: power on", "Lights: power off"):
    for o in list(bpy.data.collections[c].objects):
        bpy.data.objects.remove(o)
bpy.data.meshes["GEO_" + ROOM].uv_layers.active = bpy.data.meshes["GEO_" + ROOM].uv_layers["UVMap"]
bpy.data.meshes["GEO_" + ROOM].uv_layers["UVMap"].active_render = True
bpy.ops.export_scene.gltf(filepath=os.path.join(RAW, ROOM + ".glb"), export_format="GLB", export_yup=True, export_apply=True, export_extras=True,
                          export_cameras=False, export_lights=False, export_animations=False, export_vertex_color="ACTIVE", export_all_vertex_colors=False,
                          export_image_format="NONE", export_tangents=False)
print("EXPORT OK", os.path.getsize(os.path.join(RAW, ROOM + ".glb")))
