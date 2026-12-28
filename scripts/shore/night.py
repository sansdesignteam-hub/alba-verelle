"""Night over the hero's mountains, for the statement: python night.py (reads art/hero-plate.png, writes art/night.png)

The same picture with its fog sharpened, its light turned down, and a moon left behind the ridge.
"""
import os

import cv2
import numpy as np

ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../art")
INK, MOON = np.array([31, 26, 22]) / 255, np.array([238, 229, 222]) / 255  # blue, green, red
LEFT, RIGHT = 640, 2320  # the part beside the words

day = cv2.imread(f"{ART}/hero-plate.png").mean(-1).astype(np.float32) / 255
day = np.clip(day + (day - cv2.GaussianBlur(day, (0, 0), 110)) * 1.1, 0, 1)
h, w = day.shape
x, y = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, h))
moon = np.exp(-(((x - 0.42) / 0.30) ** 2 + ((y - 0.36) / 0.30) ** 2))
light = np.clip((day - 0.15) / 0.78, 0, 1) ** 2.1 * (0.20 + 0.62 * moon)
night = INK + (MOON - INK) * light[..., None]
night += (np.random.default_rng(0).random((h, w, 1)) - 0.5) * 0.008  # hides the steps in the fog
cv2.imwrite(f"{ART}/night.png", (np.clip(night, 0, 1) * 255 + 0.5).astype(np.uint8)[:, LEFT:RIGHT])
