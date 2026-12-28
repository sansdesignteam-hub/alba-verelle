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
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gem  # noqa: E402
import model as m  # noqa: E402
from mathutils import Matrix  # noqa: E402

CAMERA = gem.CAMERA  # degrees above the horizon; the ring turns, the camera and the lights stay
SPAN = gem.SPAN

# tilt: how far we look down on the table. turn: around the vertical. lean: around the finger.
# dark: the room, from bright (0) to dark (1).
HERO = dict(tilt=20, turn=26, lean=0, dark=0)
STONE = dict(tilt=64, turn=0, lean=0, dark=1)
SETTING = dict(tilt=8, turn=66, lean=0, dark=1)
BAND = dict(tilt=17, turn=-27, lean=0, dark=1)
WORN = dict(tilt=66, turn=0, lean=-9, dark=0.4)  # as it goes onto the finger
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


def main(out, job, size=1200, samples=72):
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
            if os.path.exists(path):
                continue
            m.settings(round(size * scale), round(size * scale), samples)
            dark.default_value = p["dark"]
            pose(rig, p)
            bpy.context.scene.render.filepath = path
            bpy.ops.render.render(write_still=True)
            print(path, flush=True)


def set_stone(task):
    """Puts the traced stone behind the metal of one picture."""
    source, target, p = task
    metal = Image.open(source).convert("RGBA")
    stone = gem.picture(metal.width, 2, tilt=p["tilt"], turn=p["turn"], lean=p["lean"])
    stone.alpha_composite(metal)
    stone.save(target)


def gems(out, *jobs):
    os.makedirs(f"{out}/set", exist_ok=True)
    tasks = []
    for job in jobs:
        for i, (p, _) in enumerate(views(job)):
            for name in ["white", "rose"] if job == "golds" else [job]:
                tasks.append((f"{out}/{name}-{i:03d}.png", f"{out}/set/{name}-{i:03d}.png", p))
    with Pool(4) as pool:
        pool.map(set_stone, [task for task in tasks if not os.path.exists(task[1])], chunksize=1)


if __name__ == "__main__":
    if sys.argv[2] == "gems":
        gems(sys.argv[1], *sys.argv[3:])
    else:
        main(sys.argv[1], sys.argv[2], *map(int, sys.argv[3:5]))
