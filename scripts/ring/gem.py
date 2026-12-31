"""Traces light through the emerald-cut stone: python gem.py <out.png> <size> tilt turn lean

Cycles needs thousands of samples to draw a clean diamond. The stone has flat facets, so its light can be
followed exactly instead: every ray is refracted in, mirrored from facet to facet, and leaves toward the studio.
"""
import math
import sys

import numpy as np
from scipy.spatial import ConvexHull

import light as studio_light

INNER = 8.35  # inner radius of the band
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


def studio(right, up, toward, dark):
    """The room of light.py as the stone sees it. The camera and the photographer leave a dark spot in front."""
    a = np.degrees(np.arctan2(right, toward))
    e = np.degrees(np.arcsin(np.clip(up, -1, 1)))
    front = np.degrees(np.arccos(np.clip(toward, -1, 1)))
    return (studio_light.room(a, e, dark) * (1 - 0.9 * (1 - studio_light.step(front, 13, 24)))).astype(np.float32)


def metal_parts():
    """The prongs, rails, arms and band as rounded rods (from, to, radius), for what the stone sees of its setting."""
    rods = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            foot, hip = (sx * 1.25, sy * 1.75, INNER + 0.55), (sx * (W / 2 - 0.62), sy * (L / 2 - 0.62), SEAT - 0.9)
            ball = (sx * (W / 2 - 0.42), sy * (L / 2 - 0.42), SEAT + 0.87)
            rods += [(foot, hip, 0.45), (hip, (ball[0], ball[1], SEAT + 0.4), 0.49), (ball, ball, 0.70)]
        rods.append(((sx * 2.75, 0, SEAT - 1.0), (sx * 6.2, 0, 8.2), 0.75))
    for z, k in [(SEAT - 1.35, 0.76), (INNER + 1.35, 0.50)]:
        x, y = W * k / 2, L * k / 2
        ring = [(x, -y, z), (x, y, z), (-x, y, z), (-x, -y, z)]
        rods += [(ring[i], ring[(i + 1) % 4], 0.35) for i in range(4)]
    arc = [(math.sin(t) * (INNER + 0.75), 0, math.cos(t) * (INNER + 0.75)) for t in np.radians(np.arange(-90, 91, 20))]
    rods += [(p, q, 0.85) for p, q in zip(arc, arc[1:])]
    lift = np.array([0, 0, SEAT])
    return [(np.array(p, np.float32) - lift, np.array(q, np.float32) - lift, r) for p, q, r in rods]


GOLD = np.array([0.965, 0.70, 0.38], np.float32)


def surroundings(p, d, look, rods, tint):
    """Light that reaches the stone at p from direction d: the studio, or its reflection in the setting."""
    dot = lambda u, v: u[0] * v[0] + u[1] * v[1] + u[2] * v[2]
    P, Q = p.T.copy(), d.T.copy()
    near = np.full(len(p), np.inf, np.float32)
    normal = np.zeros_like(p)

    def meet(half, c, qa=1.0):
        """The first point of a ray on a round body: qa t² + 2 half t + c = 0."""
        disc = half * half - qa * c
        t = (-half - np.sqrt(np.maximum(disc, 0))) / np.maximum(qa, 1e-9)
        return t, (disc > 0) & (t > 1e-3) & (t < near)

    # the closest rod surface: a cylinder between two balls
    for a, b, r in rods:
        length = float(np.linalg.norm(b - a))
        for end in (a, b) if length else (a,):
            M = P - end[:, None]
            t, hit = meet(dot(Q, M), dot(M, M) - r * r)
            hit = np.flatnonzero(hit)
            near[hit] = t[hit]
            normal[hit] = (M[:, hit] + t[hit] * Q[:, hit]).T / r
        if length:
            axis = (b - a) / length  # M still starts at b
            along, speed = dot(M, axis), dot(Q, axis)
            t, hit = meet(dot(Q, M) - along * speed, dot(M, M) - along * along - r * r, 1 - speed * speed)
            s = along + t * speed
            hit = np.flatnonzero(hit & (s < 0) & (s > -length))
            near[hit] = t[hit]
            normal[hit] = (M[:, hit] + t[hit] * Q[:, hit] - s[hit] * axis[:, None]).T / r
    seen = np.isfinite(near)
    out = np.empty(len(p), np.float32)
    out[~seen] = look(d[~seen])
    n = normal[seen]
    bounce = d[seen] - 2 * (d[seen] * n).sum(1)[:, None] * n
    out[seen] = tint * (0.75 * look(bounce) + 0.06)
    return out


def trace(size, tilt, turn, lean, dark=0, gold=GOLD, bounces=11, window=None):
    """Returns the color (linear) and the coverage of the stone, size x size.

    With `window` (width, height, first row, last row, middle x, middle y, mm across), only those rows of that close-up.
    """
    planes, rods = facets(), metal_parts()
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
    if window:
        width, height, y0, y1, cx, cy, across = window
        x0, x1 = 0, width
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
        flags = 0.5 + 0.5 * dark  # black cards close to the stone keep its facets apart in the bright room too
        look = lambda d: studio(*(d @ basis.T).T, flags)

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
            weight, light = 1 - r, r * mirror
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
                light[alive[gone]] += (weight * (1 - r))[gone] * surroundings(p[gone], out[gone], look, rods, gold[channel])
                weight = weight * r * 0.985
                d = d - 2 * ci[:, None] * n
                keep = weight > 0.02
                alive, p, d, last, weight = alive[keep], p[keep], d[keep], last[keep], weight[keep]
            color[hit, channel] = light
        return color, hit

    x, y = (xx.ravel() + 0.5 - size / 2) * SPAN / size, (size / 2 - yy.ravel() - 0.5) * SPAN / size
    if window:
        x, y = (xx.ravel() + 0.5 - width / 2) * across / width + cx, (height / 2 - yy.ravel() - 0.5) * across / width + cy
    parts = [follow(x[i : i + 60000], y[i : i + 60000]) for i in range(0, len(x), 60000)]
    color, hit = (np.concatenate(part) for part in zip(*parts))
    color = color * np.array([1.13, 1.14, 1.15], np.float32)  # colorless, exposed a little brighter than the metal
    shape = (y1 - y0, x1 - x0)
    return color.reshape(*shape, 3), hit.reshape(shape).astype(np.float32), (x0, y0)


def picture(size, over, **p):
    """The stone alone as linear light and coverage, smoothed from `over` rays per pixel side."""
    color, cover, (x0, y0) = trace(size * over, **p)
    full = np.zeros((size * over, size * over, 4), np.float32)
    h, w = cover.shape
    full[y0 : y0 + h, x0 : x0 + w, :3] = np.minimum(color, 4) * cover[..., None]
    full[y0 : y0 + h, x0 : x0 + w, 3] = cover
    small = full.reshape(size, over, size, over, 4).mean((1, 3))
    small[..., :3] /= np.maximum(small[..., 3:], 1e-6)
    return small
