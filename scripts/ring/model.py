"""The Alba Verelle ring as a 3D model. Units are millimetres.

The finger runs along Y. The stone sits on top and its table faces +Z, away from the finger.
"""
import math

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

INNER = 8.35  # inner radius of the band
SEAT = 11.35  # height of the girdle above the center of the finger
STONE = (6.6, 9.0)  # width across the finger, length along it

GOLD = {
    "yellow": (0.96, 0.69, 0.36),
    "white": (0.80, 0.79, 0.77),
    "rose": (0.93, 0.56, 0.42),
}


def mesh_object(name, verts, faces, smooth=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(map(int, f)) for f in faces])
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    mesh.polygons.foreach_set("use_smooth", [smooth] * len(mesh.polygons))
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def sweep(name, centers, normals, sides, half_heights, half_widths, power=2.4, closed=False, steps=48):
    """A tube with a rounded cross-section along a path. normals and sides span the section."""
    verts, faces = [], []
    n = len(centers)
    for c, a, b, h, w in zip(centers, normals, sides, half_heights, half_widths):
        for k in range(steps):
            t = 2 * math.pi * k / steps
            x, y = math.cos(t), math.sin(t)
            x = math.copysign(abs(x) ** (2 / power), x) * h
            y = math.copysign(abs(y) ** (2 / power), y) * w
            verts.append(np.array(c) + np.array(a) * x + np.array(b) * y)
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        for k in range(steps):
            m = (k + 1) % steps
            faces.append((i * steps + k, i * steps + m, j * steps + m, j * steps + k))
    if not closed:
        faces.append(range(steps))
        faces.append(range((n - 1) * steps, n * steps))
    return mesh_object(name, verts, faces)


def smoothstep(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def band():
    """A full circle, slim below and gathered toward the stone, open under the basket."""
    n = 360
    centers, normals, half_h, half_w = [], [], [], []
    for i in range(n):
        t = 2 * math.pi * i / n
        d = np.array([math.sin(t), 0, math.cos(t)])
        near_top = smoothstep((math.cos(t) + 0.15) / 1.15)
        h = 0.86 - 0.12 * near_top
        w = 1.28 - 0.42 * near_top
        centers.append(d * (INNER + h))
        normals.append(d)
        half_h.append(h)
        half_w.append(w)
    return sweep("band", centers, normals, [np.array([0, 1, 0])] * n, half_h, half_w, 2.2, closed=True)


def shoulder(side):
    """The arm that leaves the band and rises to hold the stone (cathedral shoulders)."""
    n = 90
    start = math.radians(80)
    pts, h, w = [], [], []
    top = np.array([STONE[0] / 2 - 0.55, 0, SEAT - 1.0])
    a0 = np.array([math.sin(start), 0, math.cos(start)]) * (INNER + 0.82)
    tangent = np.array([-math.cos(start), 0, math.sin(start)])
    p1 = a0 + tangent * 6.2
    p2 = top + np.array([1.5, 0, -1.5])
    for i in range(n):
        t = i / (n - 1)
        pts.append((1 - t) ** 3 * a0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t**3 * top)
        h.append(0.60 - 0.12 * smoothstep(t))
        w.append(1.12 - 0.34 * smoothstep(t))
    pts = np.array(pts)
    d = np.gradient(pts, axis=0)
    d /= np.linalg.norm(d, axis=1)[:, None]
    normals = np.stack([d[:, 2], 0 * d[:, 0], -d[:, 0]], 1)
    flip = np.array([side, 1, 1])
    return sweep(f"shoulder{side}", pts * flip, normals * flip, [np.array([0, 1, 0])] * n, h, w, 2.2)


def outline(width, length, corner, z):
    x, y, c = width / 2, length / 2, corner
    return [(x - c, y, z), (-x + c, y, z), (-x, y - c, z), (-x, -y + c, z), (-x + c, -y, z), (x - c, -y, z), (x, -y + c, z), (x, y - c, z)]


def stone():
    """Emerald cut: a rectangle with cut corners, three steps above the girdle and four below."""
    W, L = STONE
    c = 1.15
    rows = []
    # (inset from the girdle, height above it)
    for inset, z in [(1.36, 1.02), (0.92, 0.84), (0.44, 0.53), (0.0, 0.10), (0.0, -0.08), (0.62, -0.95), (1.30, -1.80), (2.08, -2.62)]:
        rows.append(outline(W - 2 * inset, L - 2 * inset, max(c - inset * 0.52, 0.12), z))
    verts = [v for row in rows for v in row]
    faces = [tuple(range(8))]
    for r in range(len(rows) - 1):
        for k in range(8):
            m = (k + 1) % 8
            faces.append((r * 8 + k, r * 8 + m, (r + 1) * 8 + m, (r + 1) * 8 + k))
    # the pavilion closes in a keel, a line along the length
    base = (len(rows) - 1) * 8
    keel = L / 2 - W / 2 - 0.1
    verts += [(0, keel, -3.55), (0, -keel, -3.55)]
    a, b = len(verts) - 2, len(verts) - 1
    faces += [
        (base + 0, base + 1, a), (base + 1, base + 2, a), (base + 2, base + 3, b, a), (base + 3, base + 4, b),
        (base + 4, base + 5, b), (base + 5, base + 6, b), (base + 6, base + 7, a, b), (base + 7, base + 0, a),
    ]
    obj = mesh_object("stone", verts, faces, smooth=False)
    obj.location = (0, 0, SEAT)
    return obj


def basket():
    """Four round prongs and two rails."""
    parts = []
    W, L = STONE
    up = np.array([0, 0, 1.0])
    for sx in (-1, 1):
        for sy in (-1, 1):
            foot = np.array([sx * 1.25, sy * 1.75, INNER + 0.55])
            hip = np.array([sx * (W / 2 - 0.62), sy * (L / 2 - 0.62), SEAT - 0.9])
            tip = np.array([sx * (W / 2 - 0.30), sy * (L / 2 - 0.30), SEAT + 0.55])
            path = [foot + (hip - foot) * t for t in np.linspace(0, 1, 24)] + [hip + (tip - hip) * t for t in np.linspace(0, 1, 14)[1:]]
            path = np.array(path)
            for _ in range(6):
                path[1:-1] = (path[:-2] + 2 * path[1:-1] + path[2:]) / 4
            d = np.gradient(path, axis=0)
            d /= np.linalg.norm(d, axis=1)[:, None]
            a = np.cross(d, up)
            a /= np.linalg.norm(a, axis=1)[:, None]
            b = np.cross(d, a)
            r = np.linspace(0.44, 0.50, len(path))
            parts.append(sweep("prong", path, a, b, r, r, 2, steps=32))
            bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=0.64, location=tip + np.array([-sx * 0.12, -sy * 0.12, 0.32]))
            ball = bpy.context.object
            ball.scale = (1, 1, 0.84)
            bpy.ops.object.shade_smooth()
            parts.append(ball)
    for z, k in [(SEAT - 1.35, 0.76), (INNER + 1.35, 0.50)]:
        w, l = W * k / 2, L * k / 2
        c = 0.9 * k
        pts, normals = [], []
        for t in np.linspace(0, 2 * math.pi, 160, endpoint=False):
            x, y = math.cos(t), math.sin(t)
            p = 5
            pts.append((math.copysign(abs(x) ** (2 / p), x) * w, math.copysign(abs(y) ** (2 / p), y) * l, z))
        pts = np.array(pts)
        d = np.roll(pts, -1, 0) - np.roll(pts, 1, 0)
        d /= np.linalg.norm(d, axis=1)[:, None]
        normals = np.stack([d[:, 1], -d[:, 0], 0 * d[:, 0]], 1)
        parts.append(sweep("rail", pts, normals, [up] * len(pts), [0.34] * len(pts), [0.36] * len(pts), 2.4, closed=True, steps=28))
    return parts


def gold_material(color):
    mat = bpy.data.materials.new("gold")
    mat.use_nodes = True
    node = mat.node_tree.nodes["Principled BSDF"]
    node.inputs["Base Color"].default_value = (*color, 1)
    node.inputs["Metallic"].default_value = 1
    node.inputs["Roughness"].default_value = 0.075
    # Seen through the stone the metal turns pale, so the diamond stays clear instead of picking up its color.
    tree = mat.node_tree
    path = tree.nodes.new("ShaderNodeLightPath")
    mix = tree.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs["A"].default_value = (*color, 1)
    mix.inputs["B"].default_value = (*[0.86 * 0.75 + c * 0.25 for c in color], 1)
    tree.links.new(path.outputs["Is Transmission Ray"], mix.inputs["Factor"])
    tree.links.new(mix.outputs["Result"], node.inputs["Base Color"])
    return mat


def diamond_material():
    """Three glass lobes with slightly different refraction give the fire of a diamond.

    The mirror image on the outer faces is turned down, so the table shows the cut and not a white softbox.
    """
    mat = bpy.data.materials.new("diamond")
    mat.use_nodes = True
    tree = mat.node_tree
    tree.nodes.clear()
    add_node, link = tree.nodes.new, tree.links.new

    def total(shaders):
        last = shaders[0]
        for shader in shaders[1:]:
            add = add_node("ShaderNodeAddShader")
            link(last.outputs[0], add.inputs[0])
            link(shader.outputs[0], add.inputs[1])
            last = add
        return last

    def lobes(kind):
        nodes = []
        for color, ior in [((1, 0, 0, 1), 2.402), ((0, 1, 0, 1), 2.418), ((0, 0, 1, 1), 2.442)]:
            node = add_node(kind)
            node.inputs["Color"].default_value = color
            node.inputs["IOR"].default_value = ior
            node.inputs["Roughness"].default_value = 0
            nodes.append(node)
        return total(nodes)

    fresnel = add_node("ShaderNodeFresnel")
    fresnel.inputs["IOR"].default_value = 2.418
    soften = add_node("ShaderNodeMath")
    soften.operation = "MULTIPLY"
    soften.inputs[1].default_value = 0.4
    link(fresnel.outputs[0], soften.inputs[0])
    mirror = add_node("ShaderNodeBsdfAnisotropic")
    mirror.inputs["Roughness"].default_value = 0
    outside = add_node("ShaderNodeMixShader")
    link(soften.outputs[0], outside.inputs[0])
    link(lobes("ShaderNodeBsdfRefraction").outputs[0], outside.inputs[1])
    link(mirror.outputs[0], outside.inputs[2])
    geometry = add_node("ShaderNodeNewGeometry")
    side = add_node("ShaderNodeMixShader")
    link(geometry.outputs["Backfacing"], side.inputs[0])
    link(outside.outputs[0], side.inputs[1])
    link(lobes("ShaderNodeBsdfGlass").outputs[0], side.inputs[2])
    link(side.outputs[0], add_node("ShaderNodeOutputMaterial").inputs["Surface"])
    return mat


def studio(dark=False):
    """Soft boxes painted on a sphere around the ring. Bright panels and dark gaps draw the metal and the facets."""
    h, w = 512, 1024
    el = np.linspace(-90, 90, h)[:, None] * np.ones((1, w))
    az = np.ones((h, 1)) * np.linspace(-180, 180, w)[None, :]

    def panel(a0, a1, e0, e1, soft):
        s = lambda x, lo, hi: smoothstep((x - lo) / soft + 0.5) * smoothstep((hi - x) / soft + 0.5)
        return s(az, a0, a1) * s(el, e0, e1)

    base = 0.05 if dark else 0.30
    sky = np.full((h, w), base) + (0.02 if dark else 0.22) * smoothstep((el + 20) / 90)
    k = 1.0
    sky += k * 5.0 * panel(-160, -95, 8, 66, 10)
    sky += k * 3.4 * panel(60, 112, 4, 58, 10)
    sky += k * 4.2 * panel(-32, 22, 56, 82, 8)
    sky += k * 2.2 * panel(-66, -44, 5, 50, 6)
    sky += k * 1.6 * panel(138, 170, 10, 40, 8)
    sky += (0.25 if dark else 0.9) * smoothstep((-el - 25) / 50)  # light returned by the table
    for a0, a1, e0, e1 in [(-90, -72, -10, 90), (24, 44, 0, 90), (116, 130, -5, 80)]:
        sky *= 1 - (0.6 if dark else 0.93) * panel(a0, a1, e0, e1, 6)
    # What the stone sees: a bright room with crisp dark bars, which become the long steps of an emerald cut.
    room = np.where(el > -8, 1.9 + 1.2 * smoothstep((el - 10) / 60), 1.2)
    for a0, a1 in [(-172, -150), (-118, -98), (-62, -40), (-8, 12), (48, 66), (104, 128)]:
        room = room * (1 - 0.82 * smoothstep((az - a0) / 2 + 0.5) * smoothstep((a1 - az) / 2 + 0.5) * (el < 72))
    for e0, e1 in [(20, 27), (47, 53)]:
        room = room * (1 - 0.72 * smoothstep((el - e0) / 1.5 + 0.5) * smoothstep((e1 - el) / 1.5 + 0.5))
    room += 5 * panel(-150, -128, 30, 60, 3) + 4 * panel(20, 42, 50, 74, 3) + 5 * panel(74, 92, 26, 44, 3)

    world = bpy.data.worlds.new("studio")
    bpy.context.scene.world = world
    world.use_nodes = True
    tree = world.node_tree

    def environment(name, values):
        rgba = np.dstack([values, values, values * 1.015, np.ones_like(values)]).astype(np.float32)
        img = bpy.data.images.new(name, w, h, float_buffer=True)
        img.pixels.foreach_set(rgba.ravel())
        node = tree.nodes.new("ShaderNodeTexEnvironment")
        node.image = img
        return node

    mix = tree.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    path = tree.nodes.new("ShaderNodeLightPath")
    tree.links.new(path.outputs["Is Transmission Ray"], mix.inputs["Factor"])
    tree.links.new(environment("studio", sky).outputs["Color"], mix.inputs["A"])
    tree.links.new(environment("room", room).outputs["Color"], mix.inputs["B"])
    tree.links.new(mix.outputs["Result"], tree.nodes["Background"].inputs["Color"])


def fuse(parts, voxel, iterations):
    """Melts parts into one body with soft joints."""
    bpy.ops.object.select_all(action="DESELECT")
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    body = bpy.context.object
    remesh = body.modifiers.new("remesh", "REMESH")
    remesh.mode = "VOXEL"
    remesh.voxel_size = voxel
    remesh.use_smooth_shade = True
    smooth = body.modifiers.new("smooth", "SMOOTH")
    smooth.factor = 0.5
    smooth.iterations = iterations
    return body


def finger(rig):
    """An invisible finger. It hides the far side of the band as the ring slides on. Its tip is at the origin, pointing to -Y."""
    radii = [(0.0, 0.02), (0.6, 2.6), (2.0, 4.6), (4.5, 6.1), (8.0, 7.0), (24.0, 7.9), (60.0, 8.15)]
    verts, faces, steps = [], [], 64
    ys = np.concatenate([np.linspace(0, 8, 30) ** 1.0, np.linspace(9, 60, 20)])
    r = np.interp(ys, [a for a, _ in radii], [b for _, b in radii])
    for y, k in zip(ys, r):
        for i in range(steps):
            t = 2 * math.pi * i / steps
            verts.append((k * math.cos(t), y, k * 0.92 * math.sin(t)))
    for j in range(len(ys) - 1):
        for i in range(steps):
            m = (i + 1) % steps
            faces.append((j * steps + i, j * steps + m, (j + 1) * steps + m, (j + 1) * steps + i))
    obj = mesh_object("finger", verts, faces)
    obj.is_holdout = True
    for ray in ("diffuse", "glossy", "transmission", "volume_scatter", "shadow"):
        setattr(obj, f"visible_{ray}", False)
    obj.parent = rig
    return obj


def build(gold="yellow"):
    """Builds the ring and returns an empty that moves all of it."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rig = bpy.data.objects.new("ring", None)
    bpy.context.scene.collection.objects.link(rig)
    metal = gold_material(GOLD[gold])
    for part in [fuse([band(), shoulder(1), shoulder(-1)], 0.065, 90), fuse(basket(), 0.05, 10)]:
        part.data.materials.append(metal)
        part.parent = rig
    gem = stone()
    gem.data.materials.append(diamond_material())
    gem.parent = rig
    return rig


def camera(target, distance, elevation, azimuth, lens=100, ortho=None):
    data = bpy.data.cameras.new("camera")
    data.lens = lens
    cam = bpy.data.objects.new("camera", data)
    bpy.context.scene.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    e, a = math.radians(elevation), math.radians(azimuth)
    direction = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    cam.location = Vector(target) + direction * distance
    cam.rotation_euler = (-direction).to_track_quat("-Z", "Y").to_euler()
    data.clip_end = 2000
    return cam


def settings(width, height, samples):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    c = scene.cycles
    c.device = "CPU"
    c.samples = samples
    c.use_denoising = True
    c.denoiser = "OPENIMAGEDENOISE"
    c.max_bounces = 18
    c.transmission_bounces = 16
    c.glossy_bounces = 8
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 6
    scene.render.film_transparent = True
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.use_persistent_data = True
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = -0.25
