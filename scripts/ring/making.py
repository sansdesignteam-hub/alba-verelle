"""The ring being made, for the statement: python making.py metal, then python making.py stone set (or finished).

Writes WORK/band.png, set.png and finished.png, cut out, at the size named in VIEWS. backdrop.py puts them in the dark.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402  (before model, which needs its modules)
import cv2  # noqa: E402
import numpy as np  # noqa: E402

import frames  # noqa: E402
import gem  # noqa: E402
import light  # noqa: E402
import model  # noqa: E402

WORK = os.environ.get("WORK", "/tmp/mk/")
SCALE = float(os.environ.get("SCALE", 1))
AWAY = 400  # lifts a part out of the picture
# pose, how far the setting and the stone are lifted, pixels per 28 mm, width of the picture in mm
VIEWS = {
    "band": (dict(tilt=30, turn=28, lean=0, dark=1), AWAY, AWAY, 3000, 28),
    "set": (dict(tilt=34, turn=30, lean=0, dark=1), 0, 3.6, 3000, 34),
    "finished": (dict(tilt=34, turn=30, lean=0, dark=1), 0, 0, 3000, 30),
}


def tweezers(lift):
    """Two tapered steel arms that hold the stone by its long sides."""
    steel = bpy.data.materials.new("steel")
    steel.use_nodes = True
    shader = steel.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (0.42, 0.44, 0.47, 1)
    shader.inputs["Metallic"].default_value = 1
    shader.inputs["Roughness"].default_value = 0.32
    arms = []
    for side in (-1, 1):
        tip = np.array([side * (gem_half() + 0.22), 0, gem.SEAT + lift])
        end = np.array([side * 5.5 + 16, 26, gem.SEAT + lift + 46])
        axis = (end - tip) / np.linalg.norm(end - tip)
        wide = np.cross(axis, [1, 0, 0])
        wide /= np.linalg.norm(wide)
        thick = np.cross(axis, wide)
        verts = []
        for at, w, t in [(tip - axis * 0.9, 0.42, 0.2), (tip + axis * 9, 0.95, 0.4), (end, 2.6, 0.7)]:
            verts += [at + wide * w * a + thick * t * b for a, b in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
        faces = [[0, 1, 2, 3], [8, 11, 10, 9]]
        faces += [[k + i, k + 4 + i, k + 4 + (i + 1) % 4, k + (i + 1) % 4] for k in (0, 4) for i in range(4)]
        arm = model.mesh_object(f"arm{side}", verts, faces, smooth=False)
        arm.data.materials.append(steel)
        edge = arm.modifiers.new("edge", "BEVEL")
        edge.width, edge.segments = 0.12, 3
        arms.append(arm)
    return arms


def gem_half():
    return max(abs(p[0]) for p in np.array([v.co for v in bpy.data.objects["stone"].data.vertices]))


def metal():
    rig = model.build("yellow")
    model.studio().default_value = 1
    cam = model.camera(gem.CENTER, gem.DISTANCE, gem.CAMERA, 0, lens=100)
    parts = {part.name: part for part in rig.children}
    hole = parts["stone"]
    band = next(part for name, part in parts.items() if name.startswith("band"))
    setting = next(part for part in rig.children if part not in (hole, band))
    arms = tweezers(VIEWS["set"][2])
    for arm in arms:
        arm.parent = rig
    for name, (pose, setting_up, stone_up, scale, mm) in VIEWS.items():
        size = round(scale * SCALE * mm / 28)
        model.settings(size, size, 40)
        cam.data.lens = 36 * gem.DISTANCE / mm
        setting.location = (0, 0, setting_up)
        hole.location = (0, 0, gem.SEAT + stone_up)
        for arm in arms:
            arm.hide_render = name != "set"
        frames.pose(rig, pose)
        bpy.context.scene.render.filepath = f"{WORK}{name}-metal.png"
        bpy.ops.render.render(write_still=True)


def stone(name):
    pose, _, up, scale, mm = VIEWS[name]
    scale *= SCALE
    layer = cv2.imread(f"{WORK}{name}-metal.png", -1)[..., [2, 1, 0, 3]].astype(np.float32) / 65535
    layer[..., :3] *= 8
    cover = layer[..., 3:]
    if up >= AWAY:
        color = light.film(layer[..., :3])
    else:
        picture = gem.picture(round(scale), 2, gold=np.array(model.GOLD["yellow"], np.float32), **pose)
        turned = gem.rotation("X", pose["tilt"] - gem.CAMERA) @ gem.rotation("Z", -pose["turn"])
        e = math.radians(gem.CAMERA)
        toward, over = np.array([0, -math.cos(e), math.sin(e)]), np.array([0, math.sin(e), math.cos(e)])

        def place(q):
            return np.array([q[0], -(over @ q)]) * gem.DISTANCE / (gem.DISTANCE - toward @ q) * scale / 28

        seat = turned @ (np.array([0, 0, gem.SEAT]) - gem.CENTER)
        lifted = seat + turned @ np.array([0, 0, up])
        zoom = (gem.DISTANCE - toward @ seat) / (gem.DISTANCE - toward @ lifted)
        start, goal = place(seat) + picture.shape[0] / 2, place(lifted) + layer.shape[0] / 2
        move = np.float32([[zoom, 0, goal[0] - zoom * start[0]], [0, zoom, goal[1] - zoom * start[1]]])
        picture[..., :3] *= picture[..., 3:]
        picture = cv2.warpAffine(picture, move, layer.shape[1::-1], flags=cv2.INTER_CUBIC)
        behind = np.clip(picture[..., 3:], 0, 1)
        whole = cover + behind * (1 - cover)
        color = light.film((layer[..., :3] * cover + picture[..., :3] * (1 - cover)) / np.maximum(whole, 1e-6))
        cover = whole
    out = (np.clip(np.dstack([color, cover]), 0, 1) * 255 + 0.5).astype(np.uint8)
    cv2.imwrite(f"{WORK}{name}.png", out[..., [2, 1, 0, 3]])


if __name__ == "__main__":
    if sys.argv[1] == "metal":
        metal()
    else:
        for each in sys.argv[2:]:
            stone(each)
