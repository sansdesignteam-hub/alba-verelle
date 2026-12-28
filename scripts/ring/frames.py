"""Renders the ring for the site: python frames.py <out folder> <job> [size] [samples]

Jobs: motion (every frame of the turn), stills (the views where the page rests), golds, or test.
Every picture is a square of 28 mm around the ring, so one scale fits all of them.
"""
import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import model as m  # noqa: E402
from mathutils import Matrix  # noqa: E402

CAMERA = 12  # degrees above the horizon; the ring turns, the camera and the lights stay
SPAN = 28.0

# tilt: how far we look down on the table. turn: around the vertical. lean: around the finger.
# slide: how far the fingertip has come through the ring, in mm.
HERO = dict(tilt=20, turn=26, lean=0, slide=-20)
STONE = dict(tilt=58, turn=22, lean=0, slide=-20)
SETTING = dict(tilt=8, turn=66, lean=0, slide=-20)
BAND = dict(tilt=17, turn=333, lean=0, slide=-20)
READY = dict(tilt=66, turn=360, lean=-9, slide=-6)
WORN = dict(tilt=66, turn=360, lean=-9, slide=54)
PATH = [(HERO, STONE, 14), (STONE, SETTING, 14), (SETTING, BAND, 30), (BAND, READY, 14), (READY, WORN, 18)]


def between(a, b, t):
    return {k: a[k] + (b[k] - a[k]) * t for k in a}


def motion():
    poses = [HERO]
    for a, b, n in PATH:
        for i in range(1, n + 1):
            t = i / n
            if b is WORN:
                t = t**1.6  # most of the change happens while the fingertip passes the band
            poses.append(between(a, b, t))
    return poses


def pose(rig, finger, p):
    center = Matrix.Translation((0, 0, 1.6))
    spin = Matrix.Rotation(math.radians(p["tilt"] - CAMERA), 4, "X") @ Matrix.Rotation(math.radians(-p["turn"]), 4, "Z")
    rig.matrix_world = center @ spin @ Matrix.Rotation(math.radians(p["lean"]), 4, "Y") @ center.inverted()
    finger.location = (0, -p["slide"], 0)
    finger.hide_render = p["slide"] <= -19
    bpy.context.view_layer.update()


def main(out, job, size=1200, samples=72):
    os.makedirs(out, exist_ok=True)
    poses = {
        "motion": motion(),
        "stills": [HERO, STONE, SETTING, BAND, WORN],
        "golds": [HERO],
        "test": [HERO, STONE, SETTING, BAND, READY, between(READY, WORN, 0.25), WORN],
    }[job]
    for gold in ["white", "rose"] if job == "golds" else ["yellow"]:
        rig = m.build(gold)
        m.studio()
        finger = m.finger(rig)
        m.settings(size, size, samples)
        distance = 130
        m.camera((0, 0, 1.6), distance, CAMERA, 0, lens=36 * distance / SPAN)
        for i, p in enumerate(poses):
            path = f"{out}/{gold if job == 'golds' else job}-{i:03d}.png"
            if os.path.exists(path):
                continue
            pose(rig, finger, p)
            bpy.context.scene.render.filepath = path
            bpy.ops.render.render(write_still=True)
            print(path, flush=True)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], *map(int, sys.argv[3:5]))
