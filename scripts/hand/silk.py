"""The pictures of "Made to be yours": python silk.py <lit silk.png>

Writes art/silk-ivory.png (scripts/cloth in a warm ivory, graded here), art/hand-worn.png (the day hand with the ring
on it, for browsers that can't move it) and art/making-room.png (the room of making-ring.png, without the ring).
"""
import os
import sys

import cv2
import numpy as np

ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../art/")
rng = np.random.default_rng(0)


def write(name, picture):
    cv2.imwrite(f"{ART}{name}.png", (np.clip(picture, 0, 1) * 255 + rng.random(picture.shape)).clip(0, 255).astype(np.uint8))


silk = cv2.imread(sys.argv[1]).astype(np.float32) / 255
grey = silk.mean(-1, keepdims=True)
silk = grey * np.array([0.93, 0.985, 1.03]) + (silk - grey) * 0.45  # ivory, not yellow
silk = np.clip(silk * 0.99 + 0.03, 0, 1) ** 0.9
write("silk-ivory", cv2.resize(silk, (2400, 1500), interpolation=cv2.INTER_CUBIC))


def read(name, size=None):
    a = cv2.imread(f"{ART}{name}.png", -1).astype(np.float32) / 255
    if size:
        a = np.clip(cv2.resize(a, (size, size), interpolation=cv2.INTER_AREA), 0, 1)
    a[..., :3] *= a[..., 3:]
    return a


W, H = 2400, 3000
PLACE = (0.25 + 0.5 * 0.515) * W, (0.4 + 0.5 * 0.208) * H, 0.308 * 0.5 * W  # as .hand-ring in the CSS


def ring(name, mask=None):
    x, y, size = PLACE
    picture = read(name, 740)
    move = cv2.getRotationMatrix2D((370, 370), -23, size / 740)
    move[:, 2] += (x - 370, y - 370)
    out = np.clip(cv2.warpAffine(picture, move, (W, H), flags=cv2.INTER_AREA), 0, 1)
    if mask:
        part = cv2.resize(cv2.imread(f"{ART}{mask}.png", -1)[..., 3].astype(np.float32) / 255, (W // 2, H // 2))
        full = np.zeros((H, W), np.float32)
        full[int(0.4 * H) : int(0.4 * H) + H // 2, W // 4 : W // 4 + W // 2] = part
        out *= full[..., None]
    return out


hand = read("hand-day")
for layer in (ring("ring-worn", "finger-out"), ring("ring-shadow", "finger"), ring("ring-worn-front")):
    hand = layer + hand * (1 - layer[..., 3:])
hand[..., :3] /= np.maximum(hand[..., 3:], 1e-4)
write("hand-worn", hand)

# The same light as in scripts/ring/backdrop.py
w, h = 960, 1080
x, y = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, h))
beam = np.exp(-(((x * w + y * h * 0.38) / w - 0.42) / 0.20) ** 2)
lamp = np.exp(-(((x - 0.5) * w / h / 0.62) ** 2 + ((y - 0.30) / 0.42) ** 2))
ink, mist = np.array([38, 33, 29]) / 255 * 0.72, np.array([234, 231, 228]) / 255
room = ink + (mist - ink) * ((0.20 * beam + 0.26 * lamp) * (1 - 0.65 * y))[..., None]
write("making-room", room + (rng.random((h, w, 1)) - 0.5) * 0.012)
