"""The Alba Verelle ring as a 3D model. Units are millimetres.

The finger runs along Y. The stone sits on top and its table faces +Z, away from the finger.
"""
import math

import bmesh
import bpy
import numpy as np
from mathutils import Vector

import gem
import light

INNER = 8.35  # inner radius of the band
SEAT = gem.SEAT  # height of the girdle above the center of the finger
STONE = (gem.W, gem.L)  # width across the finger, length along it

GOLD = {  # how much red, green and blue the polished metal returns
    "yellow": (0.965, 0.70, 0.38),
    "white": (0.80, 0.785, 0.755),
    "rose": (0.93, 0.61, 0.475),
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


def stone():
    """Only a cut-out in the metal: gem.py draws the stone itself, with the same corners."""
    bm = bmesh.new()
    for corner in gem.corners():
        bm.verts.new(corner)
    bmesh.ops.convex_hull(bm, input=bm.verts)
    mesh = bpy.data.meshes.new("stone")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("stone", mesh)
    bpy.context.scene.collection.objects.link(obj)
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
            bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=0.74, location=tip + np.array([-sx * 0.12, -sy * 0.12, 0.32]))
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
    """Hand-polished gold: a soft mirror whose polish varies a little, with the faintest waviness left by the wheel."""
    mat = bpy.data.materials.new("gold")
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    metal = nodes["Principled BSDF"].inputs
    metal["Base Color"].default_value = (*color, 1)
    metal["Metallic"].default_value = 1
    place = nodes.new("ShaderNodeTexCoord").outputs["Object"]

    def noise(scale, detail):
        node = nodes.new("ShaderNodeTexNoise")
        node.inputs["Scale"].default_value, node.inputs["Detail"].default_value = scale, detail
        links.new(place, node.inputs["Vector"])
        return node.outputs[0]

    polish = nodes.new("ShaderNodeMapRange")
    polish.inputs["From Min"].default_value, polish.inputs["From Max"].default_value = 0.35, 0.65
    polish.inputs["To Min"].default_value, polish.inputs["To Max"].default_value = 0.12, 0.165
    links.new(noise(0.9, 5), polish.inputs["Value"])
    links.new(polish.outputs[0], metal["Roughness"])
    wave = nodes.new("ShaderNodeBump")
    wave.inputs["Strength"].default_value, wave.inputs["Distance"].default_value = 0.06, 0.08
    links.new(noise(0.55, 1), wave.inputs["Height"])
    links.new(wave.outputs[0], metal["Normal"])
    return mat


def cutout_material():
    """Leaves a hole in the picture, and a pale stone in the reflections of the prongs."""
    mat = bpy.data.materials.new("cutout")
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    path, mix = nodes.new("ShaderNodeLightPath"), nodes.new("ShaderNodeMixShader")
    glow = nodes.new("ShaderNodeEmission")
    glow.inputs["Color"].default_value = (0.30, 0.31, 0.32, 1)
    facets, both = nodes.new("ShaderNodeBsdfGlossy"), nodes.new("ShaderNodeMixShader")
    facets.inputs["Color"].default_value = (0.75, 0.76, 0.78, 1)
    facets.inputs["Roughness"].default_value = 0
    links.new(glow.outputs[0], both.inputs[1])
    links.new(facets.outputs[0], both.inputs[2])
    links.new(path.outputs["Is Camera Ray"], mix.inputs[0])
    links.new(both.outputs[0], mix.inputs[1])
    links.new(nodes.new("ShaderNodeHoldout").outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], nodes.new("ShaderNodeOutputMaterial").inputs["Surface"])
    return mat


def studio():
    """Hangs light.py on a sphere around the ring. Returns the switch from the bright room (0) to the dark one (1)."""
    h, w = 1024, 2048
    e = (np.arange(h) + 0.5)[:, None] / h * 180 - 90
    a = 90 - ((np.arange(w) + 0.5)[None, :] / w * 360 - 180)  # Blender puts +X in the middle, the camera is at -Y
    world = bpy.data.worlds.new("studio")
    bpy.context.scene.world = world
    world.use_nodes = True
    tree = world.node_tree
    mix = tree.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    for name, dark in [("A", 0), ("B", 1)]:
        values = light.room(a, e, dark) * np.ones((h, w))
        rgba = np.dstack([values, values, values * 1.015, np.ones_like(values)]).astype(np.float32)
        img = bpy.data.images.new(name, w, h, float_buffer=True)
        img.pixels.foreach_set(rgba.ravel())
        node = tree.nodes.new("ShaderNodeTexEnvironment")
        node.image = img
        tree.links.new(node.outputs["Color"], mix.inputs[name])
    tree.links.new(mix.outputs["Result"], tree.nodes["Background"].inputs["Color"])
    return mix.inputs["Factor"]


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


def front_only(rig):
    """Turns the ring into a mask: white above the middle of the finger, black below it."""
    mat = bpy.data.materials.new("front")
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    place = nodes.new("ShaderNodeTexCoord")
    place.object = rig
    axes = nodes.new("ShaderNodeSeparateXYZ")
    above = nodes.new("ShaderNodeMath")
    above.operation = "GREATER_THAN"
    above.inputs[1].default_value = 0
    glow = nodes.new("ShaderNodeEmission")
    glow.inputs["Strength"].default_value = 8  # settings() stores the light in eighths
    out = nodes.new("ShaderNodeOutputMaterial")
    links.new(place.outputs["Object"], axes.inputs[0])
    links.new(axes.outputs["Z"], above.inputs[0])
    links.new(above.outputs[0], glow.inputs["Color"])
    links.new(glow.outputs[0], out.inputs["Surface"])
    for part in rig.children:
        part.data.materials.clear()
        part.data.materials.append(mat)


def build(gold="yellow"):
    """Builds the ring and returns an empty that moves all of it."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    rig = bpy.data.objects.new("ring", None)
    bpy.context.scene.collection.objects.link(rig)
    metal = gold_material(GOLD[gold])
    for part in [fuse([band(), shoulder(1), shoulder(-1)], 0.045, 320), fuse(basket(), 0.025, 41)]:
        part.data.materials.append(metal)
        part.parent = rig
    hole = stone()
    hole.data.materials.append(cutout_material())
    hole.parent = rig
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
    c.denoising_quality = "BALANCED"
    c.denoising_prefilter = "FAST"
    c.max_bounces = 8
    c.transmission_bounces = 8
    c.glossy_bounces = 8
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 6
    scene.render.film_transparent = True
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "16"
    scene.render.use_persistent_data = True
    scene.view_settings.view_transform = "Raw"  # the light itself, in eighths; light.film develops it
    scene.view_settings.exposure = -3
