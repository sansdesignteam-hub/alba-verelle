"""The shape of the silk, as a height map: python folds.py <heights.npy>, then render.py, then layers.py"""
import sys

import cv2
import numpy as np

W, H = 1400, 900
SLOPE = np.deg2rad(32)
FOLDS = [(1.5, 0.19, 0.3, 3), (2.6, 0.10, 1.9, 4), (4.7, 0.035, 0.6, 5)]  # how many, how high, where, seed


def noise(across, down, seed):
    grid = np.random.default_rng(seed).standard_normal((down + 3, across + 3)).astype(np.float32)
    size = int(W * (across + 3) / across), int(H * (down + 3) / down)
    return cv2.resize(grid, size, interpolation=cv2.INTER_CUBIC)[60 : 60 + H, 60 : 60 + W]


y, x = np.mgrid[0:H, 0:W].astype(np.float32)
x, y = x / W * 1.55, y / H
along, across = x * np.cos(SLOPE) - y * np.sin(SLOPE), x * np.sin(SLOPE) + y * np.cos(SLOPE)
bent = across + 0.06 * noise(3, 2, 1) + 0.02 * noise(5, 3, 2) + 0.09 * along**2
height = np.zeros((H, W), np.float32)
for count, high, start, seed in FOLDS:
    ridge = np.abs(np.sin(np.pi * (count * bent + start + 0.16 * noise(3, 2, seed + 9))))  # round valleys, crisp ridges
    height += high * (0.7 + 0.5 * noise(2, 2, seed)) * (1 - ridge**1.25)
np.save(sys.argv[1], cv2.GaussianBlur(height, (0, 0), 7))
