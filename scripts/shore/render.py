"""Builds the stones in still water that the ring stands on: python render.py <out.png> [size 0-1] [samples] [alone]

The camera is the one of scripts/ring, so the ring's picture fits on the stone. With the ring in the scene the water
mirrors it and the stone takes its shadow. `alone` draws only that part of the picture again, without the ring.
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../ring"))
import frames  # noqa: E402
import gem  # noqa: E402
import model  # noqa: E402

OUT = sys.argv[1]
SIZE = float(sys.argv[2]) if len(sys.argv) > 2 else 1
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 24
ALONE = "alone" in sys.argv
MIST = (0.775, 0.80, 0.825)
WIDTH, HEIGHT = 2752, 1760  # the desktop plate is the lower 1536 lines
FOOT = Vector((0, 1.62, -9.98))  # where the ring touches the stone
WATER = -14.6


def value_noise(points, seed):
    grid = np.random.default_rng(seed).random((64, 64, 64)).astype(np.float32)
    low = np.floor(points).astype(int)
    t = points - low
    t = t * t * t * (t * (t * 6 - 15) + 10)
    low &= 63
    high = (low + 1) & 63
    total = 0
    for corner in np.ndindex(2, 2, 2):
        weight = np.prod([t[:, k] if side else 1 - t[:, k] for k, side in enumerate(corner)], axis=0)
        total = total + weight * grid[tuple((high if side else low)[:, k] for k, side in enumerate(corner))]
    return total * 2 - 1


def noise(points, seed, octaves, gain=0.5):
    return sum(gain**k * value_noise(points * 2**k + k * 7.3, seed + k) for k in range(octaves))


def rock(at, size, seed, turn=0, tilt=(0, 0), cuts=13, flat=None):
    """A boulder: a ball cut by random planes, then worn, cracked and layered."""
    n = 560
    around, down = np.meshgrid(np.linspace(0, 2 * np.pi, n * 2, endpoint=False), np.linspace(0.0015, np.pi - 0.0015, n))
    out = np.stack([np.sin(down) * np.cos(around), np.sin(down) * np.sin(around), np.cos(down)], -1).reshape(-1, 3).astype(np.float32)
    rng = np.random.default_rng(seed)
    planes = rng.normal(size=(cuts, 3))
    planes /= np.linalg.norm(planes, axis=1)[:, None]
    depths = rng.uniform(0.72, 1.0, cuts)
    if flat:
        planes, depths = np.vstack([planes, [0.03, -0.05, 1]]), np.append(depths, flat)
    reach = np.maximum(out @ planes.T, 1e-3) / depths
    p = out / (((reach**26).sum(1) + 1) ** (1 / 26))[:, None]
    p = p + out * (0.07 * noise(p * 1.5 + seed, seed, 3))[:, None]
    p = p + out * (0.03 * (0.4 - np.abs(noise(p * 2.6 + 3 + seed, seed + 20, 4))))[:, None]
    layers = np.sin((p[:, 2] + 0.25 * p[:, 0] + 0.12 * noise(p * 2, seed + 3, 3)) * 26)
    p = p + out * (0.007 * layers * (1 - np.abs(out[:, 2])))[:, None]
    p = p + out * (0.011 * noise(p * 8, seed + 40, 6, 0.62))[:, None]
    p = p * np.array(size, np.float32)
    for (a, b), degrees in zip([(1, 2), (2, 0), (0, 1)], [*tilt, turn]):
        c, s = math.cos(math.radians(degrees)), math.sin(math.radians(degrees))
        spin = np.eye(3, dtype=np.float32)
        spin[a, a], spin[b, b], spin[a, b], spin[b, a] = c, c, -s, s
        p = p @ spin.T
    p = (p + np.array(at, np.float32)).astype(np.float32)

    index = np.arange(n * 2 * n).reshape(n, n * 2)
    beside = np.roll(index, -1, 1)
    faces = np.stack([index[1:], beside[1:], beside[:-1], index[:-1]], -1).reshape(-1, 4)
    mesh = bpy.data.meshes.new("rock")
    mesh.vertices.add(len(p))
    mesh.vertices.foreach_set("co", p.ravel())
    mesh.loops.add(faces.size)
    mesh.loops.foreach_set("vertex_index", faces.ravel())
    mesh.polygons.add(len(faces))
    mesh.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4))
    mesh.polygons.foreach_set("loop_total", np.full(len(faces), 4))
    mesh.update()
    mesh.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    mesh.materials.append(STONE)
    obj = bpy.data.objects.new("rock", mesh)
    scene.collection.objects.link(obj)
    return obj, BVHTree.FromPolygons(p.tolist(), faces.tolist()) if flat else None


def material(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    return mat, mat.node_tree.nodes, mat.node_tree.links


def fog(nodes, links, start, thickness):
    """Fades the surface into the mist with its distance from the camera. Reflections stay clear."""

    def math_node(operation, a, b=None, clamp=False):
        node = nodes.new("ShaderNodeMath")
        node.operation, node.use_clamp = operation, clamp
        for slot, value in enumerate((a, b)):
            if isinstance(value, (int, float)):
                node.inputs[slot].default_value = value
            elif value is not None:
                links.new(value, node.inputs[slot])
        return node.outputs[0]

    distance = nodes.new("ShaderNodeCameraData").outputs["View Distance"]
    clear = math_node("EXPONENT", math_node("DIVIDE", math_node("SUBTRACT", distance, start), -thickness))
    amount = math_node("MULTIPLY", math_node("SUBTRACT", 1, clear, True), nodes.new("ShaderNodeLightPath").outputs["Is Camera Ray"])
    mist, mix = nodes.new("ShaderNodeEmission"), nodes.new("ShaderNodeMixShader")
    mist.inputs[0].default_value = (*MIST, 1)
    links.new(amount, mix.inputs[0])
    links.new(nodes["Principled BSDF"].outputs[0], mix.inputs[1])
    links.new(mist.outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], nodes["Material Output"].inputs[0])


def bump(nodes, links, height, strength, distance):
    node = nodes.new("ShaderNodeBump")
    node.inputs["Strength"].default_value, node.inputs["Distance"].default_value = strength, distance
    links.new(height, node.inputs["Height"])
    links.new(node.outputs[0], nodes["Principled BSDF"].inputs["Normal"])


def stone_material():
    mat, nodes, links = material("stone")
    place = nodes.new("ShaderNodeNewGeometry").outputs["Position"]

    def grain(scale, detail, roughness=0.6):
        node = nodes.new("ShaderNodeTexNoise")
        for key, value in {"Scale": scale, "Detail": detail, "Roughness": roughness}.items():
            node.inputs[key].default_value = value
        links.new(place, node.inputs["Vector"])
        return node.outputs[0]

    def ramp(source, stops, target):
        node = nodes.new("ShaderNodeValToRGB")
        marks = node.color_ramp.elements
        while len(marks) < len(stops):
            marks.new(0.5)
        for mark, (position, color) in zip(marks, stops):
            mark.position, mark.color = position, (*color, 1)
        links.new(source, node.inputs[0])
        links.new(node.outputs[0], nodes["Principled BSDF"].inputs[target])

    ramp(grain(0.35, 9, 0.66), [(0.36, (0.012, 0.014, 0.017)), (0.52, (0.028, 0.032, 0.037)), (0.68, (0.085, 0.093, 0.102))], "Base Color")
    ramp(grain(0.8, 6), [(0.35, (0.55,) * 3), (0.65, (0.8,) * 3)], "Roughness")
    bump(nodes, links, grain(5, 10, 0.72), 0.4, 0.09)
    fog(nodes, links, 140, 95)
    return mat


def water():
    bpy.ops.mesh.primitive_plane_add(size=6000, location=(0, 2000, WATER))
    mat, nodes, links = material("water")
    surface = nodes["Principled BSDF"].inputs
    surface["Base Color"].default_value = (0.02, 0.024, 0.03, 1)
    surface["Roughness"].default_value = 0.045
    surface["IOR"].default_value = 5.5  # more of a mirror than real water
    stretch, ripple = nodes.new("ShaderNodeMapping"), nodes.new("ShaderNodeTexNoise")
    stretch.inputs["Scale"].default_value = (0.09, 0.24, 0.2)
    for key, value in {"Scale": 1, "Detail": 3, "Roughness": 0.45}.items():
        ripple.inputs[key].default_value = value
    links.new(nodes.new("ShaderNodeNewGeometry").outputs["Position"], stretch.inputs[0])
    links.new(stretch.outputs[0], ripple.inputs["Vector"])
    bump(nodes, links, ripple.outputs[0], 0.22, 0.4)
    fog(nodes, links, 122, 80)
    bpy.context.object.data.materials.append(mat)


def light():
    """Bright fog all around, and a soft sun behind the stones on the left."""
    scene.world = bpy.data.worlds.new("fog")
    scene.world.use_nodes = True
    nodes, links = scene.world.node_tree.nodes, scene.world.node_tree.links
    split, ramp = nodes.new("ShaderNodeSeparateXYZ"), nodes.new("ShaderNodeValToRGB")
    links.new(nodes.new("ShaderNodeTexCoord").outputs["Generated"], split.inputs[0])
    links.new(split.outputs[2], ramp.inputs[0])
    links.new(ramp.outputs[0], nodes["Background"].inputs[0])
    low, high = ramp.color_ramp.elements
    low.position, low.color = 0, (*[c * 0.95 for c in MIST], 1)
    high.position, high.color = 0.9, (0.62, 0.65, 0.69, 1)
    lamp = bpy.data.lights.new("sun", "AREA")
    lamp.size, lamp.energy = 26, 430000
    sun = bpy.data.objects.new("sun", lamp)
    sun.location = (-70, 60, 75)
    sun.rotation_euler = (Vector((0, 0, -14)) - sun.location).to_track_quat("-Z", "Y").to_euler()
    sun.visible_camera = False
    scene.collection.objects.link(sun)


ring = model.build("yellow")
scene = bpy.context.scene
frames.pose(ring, frames.HERO)
for part in scene.objects:
    part.visible_camera = False
    part.hide_render = ALONE

STONE = stone_material()
slab, surface_of = rock((0.6, 2.6, -14), (17.5, 9.5, 5.6), 14, turn=7, flat=0.66, cuts=16)
under = [surface_of.ray_cast(FOOT + Vector((x, y, 40)), Vector((0, 0, -1)))[0].z for x in (-0.4, 0, 0.4) for y in (-0.8, 0, 0.8)]
slab.location.z = FOOT.z - max(under) + 0.12
rock((17.5, 14, -14.2), (9.5, 7, 5.6), 29, turn=32, tilt=(4, -12), cuts=11)
rock((-19.5, -3.5, -15.1), (4.6, 3.4, 2.0), 37, turn=24, tilt=(-4, 7))
rock((-25.5, 1.5, -14.9), (2.0, 1.6, 0.9), 53, turn=40)
water()
light()

# The ring's square is 30.5 % of the picture wide, and its middle is at 48.5 % and 50.03 % of the desktop plate.
model.camera(gem.CENTER, gem.DISTANCE, gem.CAMERA, 0, lens=36 * gem.DISTANCE / (gem.SPAN / 0.305))
scene.camera.data.shift_x = 0.5 - 0.485
scene.camera.data.shift_y = (224 + 1536 * 0.5003 - HEIGHT / 2) / WIDTH

render = scene.render
render.engine = "CYCLES"
scene.cycles.samples, scene.cycles.max_bounces = SAMPLES, 4
scene.cycles.use_denoising, scene.cycles.denoiser = True, "OPENIMAGEDENOISE"
render.resolution_x, render.resolution_y, render.resolution_percentage = WIDTH, HEIGHT, int(100 * SIZE)
if ALONE:
    render.use_border = True
    render.border_min_x, render.border_max_x, render.border_min_y, render.border_max_y = 0.3, 0.7, 0, 0.46
scene.view_settings.view_transform = "Standard"
render.image_settings.color_mode, render.image_settings.color_depth = "RGB", "16"
render.filepath = OUT
bpy.ops.render.render(write_still=True)
