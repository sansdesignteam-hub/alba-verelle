"""Traces light through the emerald-cut stone: python gem.py <out.png> <size> tilt turn lean

Cycles needs thousands of samples to draw a clean diamond. The stone has flat facets, so its light can be
followed exactly instead: every ray is refracted in, mirrored from facet to facet, and leaves toward the studio.
"""
import math
import sys

import numpy as np
from scipy.spatial import ConvexHull

SEAT = 11.35  # height of the girdle above the center of the finger
W, L = 6.6, 9.0  # width across the finger, length along it
CAMERA, DISTANCE, SPAN = 12, 130, 28.0  # degrees above the horizon, mm, mm across the picture
CENTER = np.array([0, 0, 1.6])
# The steps from the table to the pavilion: (inset from the girdle, height above it)
ROWS = [(1.22, 0.98), (0.80, 0.80), (0.38, 0.48), (0.0, 0.08), (0.0, -0.08), (0.70, -1.02), (1.50, -1.92), (2.30, -2.66)]


def corners():
    points = []
    for inset, z in ROWS:
        c = max(0.95 - inset * 0.4, 0.1)
        x, y = W / 2 - inset, L / 2 - inset
        points += [(sx * a, sy * b, z) for sx in (-1, 1) for sy in (-1, 1) for a, b in [(x - c, y), (x, y - c)]]
    keel = L / 2 - W / 2 - 0.05
    return np.array(points + [(0, keel, -3.42), (0, -keel, -3.42)])


def facets():
    planes = ConvexHull(corners()).equations
    _, first = np.unique(np.round(planes, 4), axis=0, return_index=True)
    return planes[first].astype(np.float32)  # outward normal, offset: inside is n.p + d < 0


def rotation(axis, degrees):
    c, s = math.cos(math.radians(degrees)), math.sin(math.radians(degrees))
    return np.array({"X": [[1, 0, 0], [0, c, -s], [0, s, c]], "Y": [[c, 0, s], [0, 1, 0], [-s, 0, c]], "Z": [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[axis])


def step(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def studio(right, up, toward):
    """Brightness of the room by direction: a large white tent with black flags, darker where the camera stands."""
    a = np.degrees(np.arctan2(right, toward))
    e = np.degrees(np.arcsin(np.clip(up, -1, 1)))
    v = 0.42 + 0.5 * step(e, -40, 60)
    bar = lambda x, lo, hi, soft=2.5: step(x, lo - soft, lo + soft) * (1 - step(x, hi - soft, hi + soft))
    for lo, hi, k in [(-88, -66, 0.9), (-45, -32, 0.88), (-23, -13, 0.85), (-4, 1, 0.7), (7, 17, 0.9), (31, 39, 0.8), (52, 70, 0.9), (100, 125, 0.85), (-140, -112, 0.85)]:
        v = v * (1 - k * bar(a, lo, hi))
    for lo, hi, k in [(-36, -20, 0.75), (-3, 4, 0.5), (22, 33, 0.72), (54, 64, 0.65)]:
        v = v * (1 - k * bar(e, lo, hi))
    v = v + 1.6 * bar(a, -64, -48) * bar(e, -10, 50, 6) + 1.8 * bar(a, 18, 30) * bar(e, 0, 60, 6) + 1.3 * bar(a, -12, 3) * bar(e, 34, 70, 6)
    return (1.04 * v**1.4).astype(np.float32)


def trace(size, tilt, turn, lean, bounces=9):
    """Returns the color (linear) and the coverage of the stone, size x size."""
    planes = facets()
    N, D = planes[:, :3], planes[:, 3]
    turned = rotation("X", tilt - CAMERA) @ rotation("Z", -turn) @ rotation("Y", lean)
    e = math.radians(CAMERA)
    toward, right, up = np.array([0, -math.cos(e), math.sin(e)]), np.array([1.0, 0, 0]), np.array([0, math.sin(e), math.cos(e)])
    to_stone = lambda v: turned.T @ v
    eye = to_stone(toward * DISTANCE) + CENTER - np.array([0, 0, SEAT])
    basis = np.stack([to_stone(right), to_stone(up), to_stone(toward)]).astype(np.float32)  # rows: camera axes in the stone's space
    # only the part of the picture that the stone covers
    pts = (corners() - eye) @ basis.T
    px = pts[:, 0] / -pts[:, 2] * DISTANCE / SPAN * size + size / 2
    py = size / 2 - pts[:, 1] / -pts[:, 2] * DISTANCE / SPAN * size
    x0, x1, y0, y1 = [int(v) for v in (px.min() - 1, px.max() + 2, py.min() - 1, py.max() + 2)]
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    def follow(x, y):
        rays = np.stack([x, y, np.full_like(x, -DISTANCE)], -1)
        rays = (rays / np.linalg.norm(rays, axis=1)[:, None]) @ basis
        rays = rays.astype(np.float32)
        o = eye.astype(np.float32)
        dn, dist = rays @ N.T, N @ o + D
        t = -dist / np.where(np.abs(dn) < 1e-9, 1e-9, dn)
        enter = np.where(dn < 0, t, -np.inf)
        leave = np.where(dn > 0, t, np.inf).min(1)
        face, near = enter.argmax(1), enter.max(1)
        hit = near < leave
        color = np.zeros((len(rays), 3), np.float32)
        d0, n0 = rays[hit], N[face[hit]]
        p0 = o + d0 * near[hit][:, None]
        cos = -(d0 * n0).sum(1)
        look = lambda d: studio(*(d @ basis.T).T)

        def fresnel(ci, n1, n2):
            s2 = (n1 / n2) ** 2 * (1 - ci * ci)
            ct = np.sqrt(np.maximum(1 - s2, 0))
            rs, rp = (n1 * ci - n2 * ct) / (n1 * ci + n2 * ct), (n1 * ct - n2 * ci) / (n1 * ct + n2 * ci)
            return np.where(s2 >= 1, 1, (rs * rs + rp * rp) / 2), ct

        mirror = look(d0 + 2 * cos[:, None] * n0)
        for channel, ior in enumerate((2.408, 2.418, 2.432)):
            r, ct = fresnel(cos, 1.0, ior)
            d = d0 / ior + (cos / ior - ct)[:, None] * n0
            p, last = p0.copy(), face[hit].copy()
            weight, light = 1 - r, 0.55 * r * mirror
            alive = np.arange(len(d))
            for bounce in range(bounces):
                dn = d @ N.T
                t = np.where(dn > 1e-6, -(p @ N.T + D) / np.maximum(dn, 1e-6), np.inf)
                t[np.arange(len(t)), last] = np.inf
                last = t.argmin(1)
                p = p + d * np.maximum(t.min(1), 0)[:, None]
                n = N[last]
                ci = (d * n).sum(1)
                r, ct = fresnel(ci, ior, 1.0)
                out = d * ior + (ct - ior * ci)[:, None] * n
                gone = r < 1
                if bounce == bounces - 1:
                    light[alive] += weight * 0.5
                    break
                light[alive[gone]] += (weight * (1 - r))[gone] * look(out[gone])
                weight = weight * r * 0.985
                d = d - 2 * ci[:, None] * n
                keep = weight > 0.02
                alive, p, d, last, weight = alive[keep], p[keep], d[keep], last[keep], weight[keep]
            color[hit, channel] = light
        return color, hit

    x, y = (xx.ravel() + 0.5 - size / 2) * SPAN / size, (size / 2 - yy.ravel() - 0.5) * SPAN / size
    parts = [follow(x[i : i + 60000], y[i : i + 60000]) for i in range(0, len(x), 60000)]
    color, hit = (np.concatenate(part) for part in zip(*parts))
    color = color * np.array([0.965, 0.99, 1.03], np.float32)  # a cool white
    shape = (y1 - y0, x1 - x0)
    return color.reshape(*shape, 3), hit.reshape(shape).astype(np.float32), (x0, y0)


def srgb(v):
    v = np.clip(v, 0, 1)
    return np.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055)


def picture(size, over, **p):
    """The stone alone as RGBA, smoothed from `over` rays per pixel side."""
    from PIL import Image

    color, cover, (x0, y0) = trace(size * over, **p)
    full = np.zeros((size * over, size * over, 4), np.float32)
    h, w = cover.shape
    full[y0 : y0 + h, x0 : x0 + w, :3] = np.minimum(color, 1.6) * cover[..., None]
    full[y0 : y0 + h, x0 : x0 + w, 3] = cover
    small = full.reshape(size, over, size, over, 4).mean((1, 3))
    small[..., :3] = srgb(small[..., :3] / np.maximum(small[..., 3:], 1e-6))
    return Image.fromarray((np.clip(small, 0, 1) * 255 + 0.5).astype(np.uint8))


if __name__ == "__main__":
    tilt, turn, lean = map(float, sys.argv[3:6])
    picture(int(sys.argv[2]), 2, tilt=tilt, turn=turn, lean=lean).save(sys.argv[1])
