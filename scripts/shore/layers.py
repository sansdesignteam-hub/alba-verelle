"""Puts the stones into a foggy valley and splits the picture for the page: python layers.py <with ring.png> <alone.png>

Run it from the repo root, after `render.py with.png` and `render.py alone.png 1 24 alone`. It writes art/hero-plate.png,
its crop for phones, art/hero-mirror.png (the shadow and the reflection of the ring) and art/hero-fog.png.
"""
import sys

import cv2
import numpy as np

W, H, EXTRA = 2752, 1760, 224  # EXTRA: lines above the desktop plate, for phones
MIST = np.array([234, 231, 228], np.float32) / 255  # blue, green, red
INK = np.array([38, 33, 29], np.float32) / 255
y, x = np.mgrid[0:H, 0:W].astype(np.float32)


def soft(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def blur(image, size):
    return cv2.GaussianBlur(image, (0, 0), size)


def read(path):
    return cv2.imread(path, cv2.IMREAD_UNCHANGED).astype(np.float32) / 65535


def skyline(seed):
    rng = np.random.default_rng(seed)
    t = np.linspace(0, 1, W)
    line = sum(0.56**k * np.interp(t * 2**k, np.arange(2**k + 3), rng.random(2**k + 3)) for k in range(1, 9))
    return (line - line.min()) / (line.max() - line.min())


def valley(picture):
    """Mountains, paler with distance, with their feet in the fog, and morning light from the upper left."""
    far = soft((820 - y) / 420)[..., None]
    picture = picture * (1 - far) + MIST * far
    u = np.linspace(-1, 1, W)
    ranges = [
        (3, 250, 330, 0.10, 0.35 + 0.65 * np.abs(u + 0.15) ** 0.8),
        (8, 400, 300, 0.16, np.clip(np.abs(u - 0.1) * 1.25 - 0.15, 0, 1.1)),
        (21, 560, 230, 0.24, np.clip(np.abs(u) * 1.7 - 0.75, 0, 1)),
    ]
    for seed, top, high, dark, shape in ranges:  # the shape leaves the middle open
        ridge = top + high * 0.55 * (1 - skyline(seed)) + high * 1.1 * (1.1 - shape)
        ridge = blur(ridge.astype(np.float32)[None], 2.2)
        solid = np.clip((y - ridge) / 5 + 0.5, 0, 1) * np.clip((840 - ridge) / 160, 0, 1)
        foot = np.clip((900 - y) / np.maximum(900 - ridge, 60), 0, 1) ** 1.35
        drift = cv2.resize(np.random.default_rng(seed).random((12, 14)).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC)
        shade = (solid * foot * dark * (0.55 + 0.8 * drift))[..., None]
        picture = picture * (1 - shade) + INK * 1.6 * shade
    beam = 0.42 * np.exp(-(((x - (y * 1.05 - 100)) * 0.69 / (260 + y * 0.22)) ** 2)) * np.clip(1 - y / 1250, 0, 1)
    return 1 - (1 - picture) * (1 - beam[..., None])


def save(name, picture, alpha=None):
    grain = (np.random.default_rng(0).random((*picture.shape[:2], 1)) - 0.5) * 0.008  # hides the steps in the fog
    picture = np.clip(picture + grain, 0, 1)
    if alpha is not None:
        picture = np.dstack([picture, np.clip(alpha, 0, 1)])
    cv2.imwrite(f"art/{name}.png", (picture * 255 + 0.5).astype(np.uint8))


ring, alone = read(sys.argv[1]), read(sys.argv[2])
window = np.zeros((H, W), np.float32)  # the part that was drawn without the ring
window[int(H * 0.54) + 40 :, int(W * 0.3) + 40 : int(W * 0.7) - 40] = 1
window = np.pad(blur(np.pad(window, ((0, 80), (0, 0)), mode="edge"), 12)[:H], 0)[..., None]
bare = ring * (1 - window) + alone * window
changed = cv2.dilate(np.abs(ring - bare).max(-1), np.ones((9, 9)))
changed = soft((blur(changed, 5) - 0.006) / 0.03)
ring, bare = valley(ring), valley(bare)

save("hero-plate", bare[EXTRA:])
save("hero-plate-phone", bare[:, (W - 1750) // 2 : (W + 1750) // 2])
box = slice(1160, H), slice(1000, 1720)
edge = np.minimum(np.minimum(x - 1000, 1719 - x), y - 1160)[box]
save("hero-mirror", ring[box], changed[box] * np.clip(edge / 30, 0, 1))

# Drifting fog that repeats every 1600 px
fog = np.zeros((400, 1600), np.float32)
rng = np.random.default_rng(4)
for k in range(5):
    cells = rng.random((2 ** (k + 1) + 1, 3 * 2**k)).astype(np.float32)
    tiled = np.hstack([cells, cells, cells])
    fog += 0.55**k * cv2.resize(tiled, (4800, 400), interpolation=cv2.INTER_CUBIC)[:, 1600:3200]
fog = soft((fog - np.percentile(fog, 22)) / np.ptp(fog) * 2.3) * np.sin(np.linspace(0, np.pi, 400))[:, None] ** 1.5
cv2.imwrite("art/hero-fog.png", np.dstack([np.full((400, 1600, 3), 246, np.uint8), (fog * 255).astype(np.uint8)]))
