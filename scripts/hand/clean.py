"""Mends the skin beside the ring for the close-up in "Made to be yours": python clean.py <folder with the untouched hand-day.png and hand-night.png>

The hand is turned so that the ring finger lies flat, mended there, and only the mended pixels are put back.
"""
import os
import sys

import cv2
import numpy as np

ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../art")
SIZE, AT, TURN = (1300, 1000), (700, 500), -64
BASE = (1218, 1512)  # the ring, in the photo

to_flat = cv2.getRotationMatrix2D(BASE, TURN, 1)
to_flat[:, 2] += np.array(AT) - BASE
yy, xx = np.mgrid[0 : SIZE[1], 0 : SIZE[0]].astype(np.float32)


def box(x0, y0, x1, y1, soft):
    m = np.zeros(SIZE[::-1], np.float32)
    m[y0:y1, x0:x1] = 1
    return cv2.GaussianBlur(m, (0, 0), soft)


def crease(x0, x1, y0, y1, width):
    """A fold between two fingers: thin at both ends, deepest in its middle."""
    t = np.clip((xx - x0) / (x1 - x0), 0, 1)
    middle = y0 + (y1 - y0) * t
    size = width * (0.35 + np.clip(np.sin(np.pi * t), 0, 1) ** 0.7)
    inside = np.clip((xx - x0) / 25 + 1, 0, 1) * np.clip((x1 - xx) / 60 + 0.4, 0, 1)
    return np.exp(-(((yy - middle) / size) ** 2)) * inside


def grain(skin, source, target):
    """Fine lines of real skin next to the mended part, without its color."""
    x0, y0, x1, y1 = source
    piece = skin[y0:y1, x0:x1]
    fine = piece - cv2.GaussianBlur(piece, (0, 0), 6)
    out = np.zeros_like(skin)
    tx, ty = target
    out[ty : ty + y1 - y0, tx : tx + x1 - x0] = fine
    return out


for name in ("hand-day", "hand-night"):
    photo = cv2.imread(f"{sys.argv[1]}/{name}.png", -1)
    flat = cv2.warpAffine(photo, to_flat, SIZE, flags=cv2.INTER_CUBIC)
    skin, alpha = flat[..., :3].copy(), flat[..., 3]
    before = skin.astype(np.float32)
    hole = np.zeros(SIZE[::-1], np.uint8)
    hole[352:414, 566:742] = 255  # the square patch and the broken gap over the ring
    hole[alpha < 250] = 0
    filled = cv2.inpaint(skin, hole, 9, cv2.INPAINT_TELEA).astype(np.float32)
    filled = cv2.GaussianBlur(filled, (0, 0), 3)
    filled += grain(before, (560, 440, 750, 505), (560, 350)) * 0.3
    m = box(574, 358, 734, 408, 4)[..., None]
    out = before * (1 - m) + filled * m
    # Folds where the fingers meet, in the dark warm red of the fold that is already there
    dark = np.array([0.36, 0.42, 0.62], np.float32)  # blue, green, red
    shade = 0.85 * crease(566, 800, 383, 376, 9) + 0.30 * crease(540, 830, 384, 374, 26)
    shade += 0.85 * np.exp(-(((xx - 768) / 44) ** 2 + ((yy - 637) / 17) ** 2))
    shade = np.clip(shade, 0, 1)[..., None]
    out = out * (1 - shade * (1 - dark))
    out = np.clip(out, 0, 255)
    change = cv2.GaussianBlur((np.abs(out - before).max(-1) > 0.6).astype(np.float32), (0, 0), 2)
    back = lambda a: cv2.warpAffine(a, to_flat, photo.shape[1::-1], flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP)  # noqa: E731
    k = np.clip(back(change), 0, 1)[..., None]
    # The end of the lower gap sinks into the fold instead of stopping at a hard round edge
    t = np.clip((xx - 672) / 78, 0, 1)
    gap = (1 - alpha.astype(np.float32) / 255) * (t * t * (3 - 2 * t)) * (xx > 660) * (xx < 800) * (yy > 600) * (yy < 690)
    fold = np.clip(back(cv2.GaussianBlur(gap, (0, 0), 1.5)), 0, 1)
    photo[..., :3] = np.clip(photo[..., :3] * (1 - k) + back(out) * k + 0.5, 0, 255).astype(np.uint8)
    a = photo[..., 3:].astype(np.float32) / 255
    whole = a + fold[..., None] * (1 - a)
    ink = np.array([36, 54, 104] if name == "hand-day" else [20, 29, 58], np.float32)
    mended = (photo[..., :3] * a + ink * (whole - a)) / np.maximum(whole, 1e-4)
    touched = fold > 0.01
    photo[touched] = np.concatenate([mended, whole * 255], -1)[touched].astype(np.uint8)
    cv2.imwrite(f"{ART}/{name}.png", photo)
