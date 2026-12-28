"""Turns the renders into the masters in art/: python compose.py <renders folder>"""
import sys

import numpy as np
from PIL import Image, ImageFilter

RENDERS = sys.argv[1]
ART = "art/"


def alpha_only(image, color, strength):
    layer = Image.new("RGBA", image.size, (*color, 0))
    layer.putalpha(image.getchannel("A").point(lambda a: int(a * strength)))
    return layer


def gold(name, file):
    """The ring on a table: a soft shadow under it and its reflection below."""
    ring = Image.open(f"{RENDERS}/{file}").convert("RGBA")
    ring = ring.crop(ring.getbbox())
    width = 838
    ring = ring.resize((width, round(ring.height * width / ring.width)), Image.LANCZOS)
    canvas = Image.new("RGBA", (1077, 1412), (0, 0, 0, 0))
    left, floor = (1077 - width) // 2, 1062
    mirror = ring.transpose(Image.FLIP_TOP_BOTTOM)
    fade = np.linspace(0.42, 0, 176)
    cut = np.asarray(mirror.crop((0, 0, width, 176))).astype(np.float32)
    cut[..., 3] *= fade[:, None]
    canvas.alpha_composite(Image.fromarray(cut.astype(np.uint8)).filter(ImageFilter.GaussianBlur(2)), (left, floor - 4))
    bottom = np.asarray(ring.getchannel("A"))[-60:].any(0).nonzero()[0]
    x = np.arange(1077)[None, :] - left - (bottom[0] + bottom[-1]) / 2
    y = np.arange(1412)[:, None] - floor
    shade = 0.62 * np.exp(-((x / 150) ** 2) - (y / 13) ** 2) + 0.22 * np.exp(-((x / 260) ** 2) - (y / 30) ** 2)
    shadow = np.zeros((1412, 1077, 4), np.uint8)
    shadow[..., :3] = (29, 33, 38)
    shadow[..., 3] = (np.clip(shade, 0, 1) * 255).astype(np.uint8)
    canvas.alpha_composite(Image.fromarray(shadow))
    canvas.alpha_composite(ring, (left, floor - ring.height))
    canvas.save(f"{ART}gold-{name}.png")


def worn():
    """The ring on the finger, in the parts that lie behind it, on it, and in front of it."""
    ring = Image.open(f"{RENDERS}/worn.png").convert("RGBA").resize((1200, 1200), Image.LANCZOS)
    front = Image.open(f"{RENDERS}/front-000.png").convert("RGBA").resize(ring.size, Image.LANCZOS)
    # So small, the stone needs more light to read as a diamond: lift everything that is not gold.
    rgb = np.asarray(ring).astype(np.float32)
    grey = 1 - np.clip((rgb[..., :3].max(-1) - rgb[..., :3].min(-1)) / (rgb[..., :3].max(-1) + 1) / 0.3, 0, 1)
    lifted = 255 * (rgb[..., :3] / 255) ** 0.6
    rgb[..., :3] += (lifted - rgb[..., :3]) * grey[..., None]
    ring = Image.fromarray(rgb.astype(np.uint8))
    ring.save(f"{ART}ring-worn.png")  # goes behind the finger
    half = np.asarray(ring).copy()
    half[..., 3] = (half[..., 3] * (np.asarray(front)[..., 0] / 255.0)).astype(np.uint8)
    half = Image.fromarray(half)
    half.save(f"{ART}ring-worn-front.png")
    skin = Image.new("RGBA", ring.size, (62, 30, 16, 0))
    for blur, dx, dy, strength in [(9, 3, 16, 0.6), (34, 8, 40, 0.42)]:
        shadow = alpha_only(half, (62, 30, 16), strength).filter(ImageFilter.GaussianBlur(blur))
        skin.alpha_composite(shadow.transform(ring.size, Image.AFFINE, (1, 0, -dx, 0, 1, -dy)))
    skin.save(f"{ART}ring-shadow.png")


for name, still in [("hero", 0), ("stone", 1), ("setting", 2), ("band", 3)]:
    Image.open(f"{RENDERS}/stills-{still:03d}.png").save(f"{ART}ring-{name}.png")
worn()
gold("yellow", "stills-000.png")
gold("white", "white-000.png")
gold("rose", "rose-000.png")
