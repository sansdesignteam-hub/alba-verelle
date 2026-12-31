"""The camera flies from the finished ring to its stone: python dive.py <out> metal|stone|facets [wide|tall] [size]

Starts where the ring stands at the end of the statement (making.py, "finished") and ends over the table of the stone.
Writes <out>/<cut>-000.png ..., and lib/dive.json with the window (mm) of every frame and the table as four corners.
"""
import json
import math
import os
import sys
from multiprocessing import Pool

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import cv2  # noqa: E402
import numpy as np  # noqa: E402

import frames  # noqa: E402
import gem  # noqa: E402
import light  # noqa: E402
import model  # noqa: E402

COUNT = 26
FROM = dict(tilt=34, turn=30, lean=0, dark=1)
TO = dict(tilt=50, turn=14, lean=0, dark=1)
# width and height of the picture, and the millimetres across it at the start and at the end
CUTS = {"wide": (1920, 1200, 46, 12), "tall": (780, 1688, 27, 10)}


def project(p, points):
    """Places points of the ring (mm) on the picture plane, x to the right and y up."""
    turned = gem.rotation("X", p["tilt"] - gem.CAMERA) @ gem.rotation("Z", -p["turn"])
    e = math.radians(gem.CAMERA)
    toward, over = np.array([0, -math.cos(e), math.sin(e)]), np.array([0, math.sin(e), math.cos(e)])
    q = (np.asarray(points, float) - gem.CENTER) @ turned.T
    k = gem.DISTANCE / (gem.DISTANCE - q @ toward)
    return np.stack([q[:, 0] * k, q @ over * k], 1)


def table():
    """The four sides of the table meet in these corners; the stone itself cuts them off."""
    v = np.array([v.co for v in bpy.data.objects["stone"].data.vertices])
    top = v[v[:, 2] > v[:, 2].max() - 1e-3]
    x, y, z = abs(top[:, 0]).max(), abs(top[:, 1]).max(), gem.SEAT + top[0, 2]
    return np.array([[-x, y, z], [x, y, z], [x, -y, z], [-x, -y, z]])


def path(cut, goal):
    w, h, first, last = CUTS[cut]
    for i in range(COUNT):
        t = i / (COUNT - 1)
        span = first * (last / first) ** t
        far = (span - last) / (first - last)
        turn = t * t * (3 - 2 * t)
        yield frames.between(FROM, TO, turn), w, h, float(goal[0] * (1 - far)), float(goal[1] * (1 - far)), span


def strip(task):
    p, w, h, cx, cy, span, y0, y1, over = task
    color, cover, _ = gem.trace(w * over, gold=np.array(model.GOLD["yellow"], np.float32), window=(w * over, h * over, y0 * over, y1 * over, cx, cy, span), **p)
    cover = cover[..., None]
    fold = lambda a: a.reshape(y1 - y0, over, w, over, -1).mean((1, 3))  # noqa: E731
    return fold(np.minimum(color, 4) * cover), fold(cover)


def calm(color):
    """Keeps the fire of the stone, but no facet turns fully green, red or blue. Gold stays as it is."""
    color = np.clip(color, 0, 1)
    most, least = color.max(-1), color.min(-1)
    vivid = np.clip(((most - least) / (most + 0.05) - 0.22) / 0.2, 0, 1)
    r, g, b = color[..., 0], color[..., 1], color[..., 2]
    gold = np.clip((r - g + 0.02) / 0.04, 0, 1) * np.clip((g - b + 0.02) / 0.04, 0, 1) * np.clip((0.75 - (r - g) / (r - b + 1e-3)) / 0.15, 0, 1)
    grey = (color @ np.array([0.21, 0.72, 0.07], np.float32))[..., None]
    k = (0.7 * vivid * (1 - gold))[..., None]
    return color + (grey - color) * k


def main(out, job, cuts, only):
    os.makedirs(f"{out}/set", exist_ok=True)
    rig = model.build("yellow")
    corners = table()
    goal = project(TO, corners).mean(0)
    if job == "facets":
        found = {"count": COUNT, "table": project(TO, corners).round(3).tolist()}
        for cut in CUTS:
            found[cut] = [[round(c, 3) for c in step[3:]] for step in path(cut, goal)]
        with open(os.path.join(os.path.dirname(__file__), "../../lib/dive-path.json"), "w") as file:
            json.dump(found, file)
    if job == "metal":
        model.studio().default_value = 1
        cam = model.camera(gem.CENTER, gem.DISTANCE, gem.CAMERA, 0, lens=100)
        cam.data.sensor_fit = "HORIZONTAL"
        for cut in cuts:
            for i, (p, w, h, cx, cy, span) in enumerate(path(cut, goal)):
                target = f"{out}/{cut}-{i:03d}.png"
                if os.path.exists(target) or (only and i not in only):
                    continue
                model.settings(w, h, 48)
                cam.data.lens, cam.data.shift_x, cam.data.shift_y = 36 * gem.DISTANCE / span, cx / span, cy / span
                frames.pose(rig, p)
                bpy.context.scene.render.filepath = target
                bpy.ops.render.render(write_still=True)
                print("done", target, flush=True)
    if job == "stone":
        with Pool(4) as pool:
            for cut in cuts:
                for i, (p, w, h, cx, cy, span) in enumerate(path(cut, goal)):
                    source, target = f"{out}/{cut}-{i:03d}.png", f"{out}/set/{cut}-{i:03d}.png"
                    if os.path.exists(target) or (only and i not in only):
                        continue
                    edges = [h * k // 24 for k in range(25)]
                    parts = pool.map(strip, [(p, w, h, cx, cy, span, a, b, 2) for a, b in zip(edges, edges[1:])], chunksize=1)
                    color, behind = (np.vstack([part[k] for part in parts]) for k in (0, 1))
                    metal = cv2.imread(source, -1)[..., [2, 1, 0, 3]].astype(np.float32) / 65535
                    metal[..., :3] *= 8
                    a = metal[..., 3:]
                    cover = a + behind * (1 - a)
                    shade = light.film((metal[..., :3] * a + color * (1 - a)) / np.maximum(cover, 1e-6))
                    shade = calm(shade)
                    picture = (np.clip(np.dstack([shade, cover]), 0, 1) * 255 + 0.5).astype(np.uint8)
                    cv2.imwrite(target, picture[..., [2, 1, 0, 3]])
                    print("done", target, flush=True)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], [sys.argv[3]] if len(sys.argv) > 3 else list(CUTS), [int(i) for i in sys.argv[4:]])
