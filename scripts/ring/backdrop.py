"""Puts the ring being made in the dark: python backdrop.py (reads WORK, writes art/making-*.png)

The two pictures behind the words are black and white; the finished ring beside them is the first in gold.
"""
import os

import cv2
import numpy as np

ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../art")
WORK = os.environ.get("WORK", "/tmp/mk/")
INK, MIST = np.array([38, 33, 29]) / 255, np.array([234, 231, 228]) / 255  # blue, green, red
# name, cut-out, width, height, the ring's middle, its size, how much of its foot is lost in the dark, in color
PICTURES = [
    ("band", "band", 2880, 1620, (0.60, 0.70), 0.86, 0.6, False),
    ("set", "set", 2880, 1620, (0.62, 0.92), 0.92, 0.6, False),
    ("ring", "finished", 1920, 2160, (0.50, 0.57), 0.70, 0.25, True),
]


for name, source, w, h, middle, size, fade, color in PICTURES:
    x, y = np.meshgrid(np.linspace(0, 1, w, dtype=np.float32), np.linspace(0, 1, h, dtype=np.float32))
    beam = np.exp(-(((x * w + y * h * 0.38) / w - (0.30 if not color else 0.42)) / 0.20) ** 2)
    lamp = np.exp(-(((x - middle[0]) * w / h / 0.62) ** 2 + ((y - 0.30) / 0.42) ** 2))
    glow = 0.20 * beam + 0.26 * lamp
    room = INK * 0.72 + (MIST - INK * 0.72) * (glow * (1 - 0.65 * y))[..., None]

    ring = cv2.imread(f"{WORK}{source}.png", -1).astype(np.float32) / 255
    ring[..., :3] *= ring[..., 3:]
    move = np.float32([[size, 0, middle[0] * w - size * ring.shape[1] / 2], [0, size, middle[1] * h - size * ring.shape[0] / 2]])
    ring = np.clip(cv2.warpAffine(ring, move, (w, h), flags=cv2.INTER_AREA if size < 0.6 else cv2.INTER_CUBIC), 0, 1)
    # The low end of the band sinks into the dark, so the words and the stone keep the light.
    ring[..., :3] *= (1 - fade * np.clip((y - 0.45) / 0.55, 0, 1) ** 1.5)[..., None]

    picture = ring[..., :3]
    if not color:
        grey = picture @ np.array([0.16, 0.54, 0.30], np.float32)
        picture = grey[..., None] * (MIST / MIST.mean())
    picture = picture + room * (1 - ring[..., 3:])
    picture += (np.random.default_rng(0).random((h, w, 1)) - 0.5) * 0.012  # film grain, which also hides steps
    cv2.imwrite(f"{ART}/making-{name}.png", (np.clip(picture, 0, 1) * 255 + 0.5).astype(np.uint8))
