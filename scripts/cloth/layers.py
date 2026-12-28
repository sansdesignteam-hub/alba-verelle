"""Splits the light on the silk into see-through layers for the two rooms: python layers.py <silk.png>, from the repo root

White where the silk is lighter than the wall, ink where it is darker. The color of the wall stays in the CSS.
"""
import sys

import cv2
import numpy as np

INK = np.array([38, 33, 29], np.float32)  # blue, green, red
ROOMS = {"day": (0.62, 0.15), "night": (0.15, 0.45)}  # strength of the light and of the shade

light = cv2.GaussianBlur(cv2.imread(sys.argv[1], cv2.IMREAD_UNCHANGED).astype(np.float32) / 65535, (0, 0), 0.7)
light = np.log(np.maximum(light, 0.01) / np.median(light))
light = np.tanh(light / np.percentile(np.abs(light), 97) * 1.1)
grain = np.random.default_rng(1).random(light.shape)  # hides the steps in long soft fades
for room, (lit, shaded) in ROOMS.items():
    white, ink = lit * np.clip(light, 0, None), shaded * np.clip(-light, 0, None)
    alpha = white + ink
    color = (white[..., None] * 255 + ink[..., None] * INK) / np.maximum(alpha, 1e-4)[..., None]
    layer = np.dstack([color, alpha * 255 + grain]).clip(0, 255).astype(np.uint8)
    cv2.imwrite(f"art/cloth-{room}.png", layer)
