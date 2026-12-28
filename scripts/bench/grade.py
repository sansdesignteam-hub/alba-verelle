"""Turns the two stock photos of a goldsmith at work into the pictures behind the statement.

python grade.py FOLDER (holds hammer.jpg and vise.jpg; the originals are licensed stock and stay out of the repo)
Writes art/making-hammer.png and art/making-vise.png: black and white in the site's two colors, with dark edges.
"""
import os
import sys

import cv2
import numpy as np

ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../art")
INK, MIST = np.array([38, 33, 29]) / 255, np.array([234, 231, 228]) / 255  # blue, green, red
W, H = 2880, 1620
# name, which part of the spare height to keep (0 = top), contrast curve, middle of the light, its reach
PICTURES = [("hammer", 0.5, 1.7, (0.58, 0.46), 0.62), ("vise", 0.5, 1.25, (0.56, 0.5), 0.7)]

for name, top, curve, light, reach in PICTURES:
    photo = cv2.imread(os.path.join(sys.argv[1], f"{name}.jpg"))
    h, w = photo.shape[:2]
    keep = round(w * H / W)
    start = round((h - keep) * top)
    photo = photo[start : start + keep]
    photo = cv2.resize(photo, (W, H), interpolation=cv2.INTER_AREA if w > W else cv2.INTER_CUBIC).astype(np.float32) / 255
    grey = photo @ np.array([0.2, 0.5, 0.3], np.float32)
    low, high = np.percentile(grey, [1, 99.7])
    grey = np.clip((grey - low) / (high - low), 0, 1) ** curve
    x, y = np.meshgrid(np.linspace(0, 1, W, dtype=np.float32), np.linspace(0, 1, H, dtype=np.float32))
    far = np.hypot((x - light[0]) * W / H * 0.62, y - light[1]) / reach
    grey *= 0.34 + 0.66 * np.exp(-(far**2.4))
    picture = INK * 0.72 + (MIST - INK * 0.72) * grey[..., None]
    picture += (np.random.default_rng(0).random((H, W, 1)) - 0.5) * 0.01  # hides steps in the dark parts
    cv2.imwrite(f"{ART}/making-{name}.png", (np.clip(picture, 0, 1) * 255 + 0.5).astype(np.uint8))
