"""Renders the ring for the site: python frames.py <out folder> <job> [size] [samples]

Jobs: motion (every frame of the turn), stills (the views where the page rests), golds,
or front (a mask of the half of the band that lies over the finger). `gems` then sets the stone into the pictures.
Every picture is a square of 28 mm around the ring, so one scale fits all of them.
"""
import math
import os
import sys
from multiprocessing import Pool

import bpy
import cv2
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gem  # noqa: E402
import light  # noqa: E402
import model as m  # noqa: E402
from mathutils import Matrix  # noqa: E402

CAMERA = gem.CAMERA  # degrees above the horizon; the ring turns, the camera and the lights stay
SPAN = gem.SPAN

# tilt: how far we look down on the table. turn: around the vertical. lean: around the finger.
# dark: the room, from bright (0) to dark (1). hand: the light on the hand, from none (0) to all of it (1).
HERO = dict(tilt=20, turn=26, lean=0, dark=0, hand=0)
STONE = dict(tilt=64, turn=0, lean=0, dark=1, hand=0)
SETTING = dict(tilt=8, turn=66, lean=0, dark=1, hand=0)
BAND = dict(tilt=17, turn=-27, lean=0, dark=1, hand=0)
WORN = dict(tilt=80, turn=0, lean=0, dark=0, hand=1)  # as it goes onto the finger
# The last number is the part of the full size: the ring is small once it reaches the hand.
PATH = [(HERO, STONE, 22, 1), (STONE, SETTING, 28, 1), (SETTING, BAND, 34, 1), (BAND, WORN, 24, 0.6)]


def between(a, b, t):
    return {k: a[k] + (b[k] - a[k]) * t for k in a}


def motion():
    poses = [(HERO, 1)]
    for a, b, n, size in PATH:
        poses += [(between(a, b, i / n), size) for i in range(1, n + 1)]
    return poses


def pose(rig, p):
    center = Matrix.Translation(gem.CENTER)
    spin = Matrix.Rotation(math.radians(p["tilt"] - CAMERA), 4, "X") @ Matrix.Rotation(math.radians(-p["turn"]), 4, "Z")
    rig.matrix_world = center @ spin @ Matrix.Rotation(math.radians(p["lean"]), 4, "Y") @ center.inverted()
    bpy.context.view_layer.update()


def views(job):
    return {
        "motion": motion(),
        "stills": [(p, 1) for p in [HERO, STONE, SETTING, BAND, WORN]],
        "golds": [(HERO, 1)],
        "front": [(WORN, 1)],
    }[job]


def main(out, job, size=1200, samples=72, only=None):
    os.makedirs(out, exist_ok=True)
    for gold in ["white", "rose"] if job == "golds" else ["yellow"]:
        rig = m.build(gold)
        dark = m.studio()
        if job == "front":
            m.front_only(rig)
        distance = gem.DISTANCE
        m.camera(gem.CENTER, distance, CAMERA, 0, lens=36 * distance / SPAN)
        for i, (p, scale) in enumerate(views(job)):
            path = f"{out}/{gold if job == 'golds' else job}-{i:03d}.png"
            if os.path.exists(path) or only not in (None, i):
                continue
            m.settings(round(size * scale), round(size * scale), samples)
            dark.default_value = p["dark"]
            pose(rig, p)
            bpy.context.scene.render.filepath = path
            bpy.ops.render.render(write_still=True)
            print(path, flush=True)


def on_hand(ring, amount):
    """Light on the hand: a brighter stone, gold that picks up the warmth of the skin, and ends that turn away into shade. It comes in by `amount`."""
    rgba = np.asarray(ring).astype(np.float32)
    rgb = rgba[..., :3] / 255
    before = rgb
    gold = np.clip(((rgb.max(-1) - rgb.min(-1)) / (rgb.max(-1) + 0.01) - 0.12) / 0.2, 0, 1)[..., None]
    rgb = np.minimum(rgb * 1.1, 1) * (1 - gold) + np.minimum(rgb * (1.04, 0.99, 0.91), 1) * gold
    x = np.abs(np.arange(ring.width) + 0.5 - ring.width / 2) * 28 / ring.width  # mm from the middle of the finger
    shade = np.clip((x - 7.2) / 2.8, 0, 1)[None, :, None] ** 1.3
    rgb = rgb * (1 - shade * np.array([0.50, 0.62, 0.76], np.float32))  # warm, as skin on both sides colors it
    rgba[..., :3] = (before + (rgb - before) * amount) * 255
    return Image.fromarray(rgba.astype(np.uint8))


def set_stone(task):
    """Puts the traced stone behind the metal of one picture, in linear light, then develops it."""
    source, target, p, gold = task
    metal = cv2.imread(source, cv2.IMREAD_UNCHANGED)[..., [2, 1, 0, 3]].astype(np.float32) / 65535
    metal[..., :3] *= 8  # model.settings stores the light in eighths
    room = {k: p[k] for k in ("tilt", "turn", "lean", "dark")}
    stone = gem.picture(len(metal), 2 if len(metal) > 1500 else 3, gold=np.array(m.GOLD[gold], np.float32), **room)
    a, b = metal[..., 3:], stone[..., 3:] * (1 - metal[..., 3:])
    cover = a + b
    color = light.film((metal[..., :3] * a + stone[..., :3] * b) / np.maximum(cover, 1e-6))
    picture = Image.fromarray((np.clip(np.dstack([color, cover]), 0, 1) * 255 + 0.5).astype(np.uint8))
    (on_hand(picture, p["hand"]) if p["hand"] else picture).save(target)


def gems(out, *jobs):
    os.makedirs(f"{out}/set", exist_ok=True)
    tasks = []
    for job in jobs:
        for i, (p, _) in enumerate(views(job)):
            for name in ["white", "rose"] if job == "golds" else [job]:
                tasks.append((f"{out}/{name}-{i:03d}.png", f"{out}/set/{name}-{i:03d}.png", p, name if job == "golds" else "yellow"))
    with Pool(4) as pool:
        pool.map(set_stone, [task for task in tasks if not os.path.exists(task[1])], chunksize=1)


if __name__ == "__main__":
    if sys.argv[2] == "gems":
        gems(sys.argv[1], *sys.argv[3:])
    else:
        main(sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6]))
