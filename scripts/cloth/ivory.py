"""render.py for the ivory silk of "Made to be yours": a warm lamp and softer folds. python ivory.py <heights.npy> <silk.png>

The heights come from folds.py with its three waves set to (1.4, 0.34, 0.75, 3), (2.3, 0.17, 1.4, 4), (4.1, 0.06, 0.6, 5).
"""
import sys

import bpy
import numpy as np
from mathutils import Vector

heights = np.load(sys.argv[1])
ROWS, COLS = heights.shape
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

y, x = np.mgrid[0:ROWS, 0:COLS].astype(np.float32)
points = np.stack([(x / COLS - 0.5) * 4.2, (0.5 - y / ROWS) * 2.7, heights], -1).reshape(-1, 3)
at = np.arange(ROWS * COLS).reshape(ROWS, COLS)
faces = np.stack([at[1:, :-1], at[1:, 1:], at[:-1, 1:], at[:-1, :-1]], -1).reshape(-1, 4)
mesh = bpy.data.meshes.new("silk")
mesh.vertices.add(len(points))
mesh.vertices.foreach_set("co", points.ravel())
mesh.loops.add(faces.size)
mesh.loops.foreach_set("vertex_index", faces.ravel())
mesh.polygons.add(len(faces))
mesh.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4))
mesh.polygons.foreach_set("loop_total", np.full(len(faces), 4))
mesh.update()
mesh.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
scene.collection.objects.link(bpy.data.objects.new("silk", mesh))

# Satin with a fine twill: two crossed waves as a bump
silk = bpy.data.materials.new("silk")
silk.use_nodes = True
nodes, links = silk.node_tree.nodes, silk.node_tree.links
surface = nodes["Principled BSDF"].inputs
surface["Base Color"].default_value = (0.80, 0.715, 0.60, 1)
surface["Roughness"].default_value = 0.27
surface["Sheen Weight"].default_value = 0.25; surface["Anisotropic"].default_value=.6
turned = nodes.new("ShaderNodeMapping")
turned.inputs["Rotation"].default_value = (0, 0, 0.62)
links.new(nodes.new("ShaderNodeNewGeometry").outputs["Position"], turned.inputs["Vector"])
weave = nodes.new("ShaderNodeMath")
weave.operation = "MULTIPLY"
for i, direction in enumerate("XY"):
    thread = nodes.new("ShaderNodeTexWave")
    thread.bands_direction = direction
    thread.inputs["Scale"].default_value = 41
    thread.inputs["Distortion"].default_value = 0.9
    thread.inputs["Detail Scale"].default_value = 3
    links.new(turned.outputs[0], thread.inputs[0])
    links.new(thread.outputs[1], weave.inputs[i])
bump = nodes.new("ShaderNodeBump")
bump.inputs["Strength"].default_value = 0.05
bump.inputs["Distance"].default_value = 0.0018
links.new(weave.outputs[0], bump.inputs["Height"])
links.new(bump.outputs[0], surface["Normal"])
mesh.materials.append(silk)


def aim(thing, position, target):
    thing.location = position
    thing.rotation_euler = (Vector(target) - thing.location).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(thing)


for position, size, energy in [((-3.6, 2.6, 1.9), 1.0, 520), ((2.5, -2, 4), 4, 70)]:
    lamp = bpy.data.lights.new("lamp", "AREA")
    lamp.size, lamp.energy = size, energy*1.0; lamp.color=(1,.90,.76)
    aim(bpy.data.objects.new("lamp", lamp), position, (0, 0, 0))
scene.world = bpy.data.worlds.new("world")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.9

lens = bpy.data.cameras.new("camera")
camera = bpy.data.objects.new("camera", lens)
aim(camera, (0.1, -1.9, 3.0), (0, -0.05, 0))
lens.lens = 62
lens.dof.use_dof = False
lens.dof.focus_distance = (camera.location - Vector((0.7, -0.55, 0.1))).length
lens.dof.aperture_fstop = 0.55
scene.camera = camera

scene.render.engine = "CYCLES"
scene.cycles.samples = 16
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 2
scene.render.resolution_x, scene.render.resolution_y = 1600, 1000
scene.view_settings.view_transform = "Standard"
scene.render.image_settings.color_mode = "RGB"
scene.render.image_settings.color_depth = "16"
scene.render.filepath = sys.argv[2]
bpy.ops.render.render(write_still=True)
