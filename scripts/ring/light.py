"""The photo studio around the ring, for both the metal (model.py) and the stone (gem.py), and the film it is shot on.

Directions are seen from the ring: `a` degrees to the right of the camera, `e` degrees above the horizon.
"""
import numpy as np


def step(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def card(a, e, a0, a1, e0, e1, soft):
    """A panel with soft edges, from a0 to a1 and from e0 to e1."""
    half, middle = (a1 - a0) / 2, (a1 + a0) / 2
    away = np.abs((a - middle + 180) % 360 - 180)
    side = 1 - step(away, half - soft, half + soft)
    return side * step(e, e0 - soft, e0 + soft) * (1 - step(e, e1 - soft, e1 + soft))


def room(a, e, dark):
    """Brightness of the studio. dark: from the white tent (0) to the black room (1)."""
    # The walls: a white tent that falls off toward the floor, or black velvet
    white = 0.20 + 0.62 * step(e, -5, 70) + 0.62 * step(-e, 18, 75)
    black = 0.03 + 0.05 * step(e, 0, 90) + 0.05 * step(-e, 30, 90)
    light = white * (1 - dark) + black * dark
    # Black cards first, so that the lamps stand in front of them
    for a0, a1, e0, e1, soft, k in [(-20, 14, -30, 34, 9, 0.93), (74, 98, -40, 60, 7, 0.92), (-112, -92, -30, 70, 7, 0.9), (168, 196, -10, 40, 9, 0.8)]:
        light = light * (1 - k * card(a, e, a0, a1, e0, e1, soft))
    # The main soft box, upper left, brightest in its middle
    core = np.exp(-(((a + 52) / 30) ** 2) - ((e - 40) / 26) ** 2)
    light = light + (1.7 + 2.2 * core) * card(a, e, -86, -20, 10, 72, 8)
    # A silk screen on the right, bright at its heart, gives the broad sides a slow gradient
    light = light + (2.3 - 1.3 * dark) * np.exp(-(((a - 50) / 25) ** 2) - ((e - 6) / 21) ** 2)
    light = light + 1.5 * card(a, e, 22, 60, 52, 84, 10)  # overhead fill
    light = light + 2.6 * card(a, e, 60, 68, -30, 58, 3.5)  # strip on the right
    light = light + (2.2 + 0.8 * dark) * card(a, e, 128, 150, -20, 55, 7)  # rims from behind
    light = light + (1.8 + 0.8 * dark) * card(a, e, -152, -134, -30, 48, 7)
    light = light + dark * 1.5 * card(a, e, -58, -46, -62, -10, 5)  # low strips draw the band in the black room
    light = light + dark * 1.2 * card(a, e, 118, 130, -70, -24, 6)
    return light


def film(v):
    """Linear light to a picture: soft highlights that keep their detail, then sRGB."""
    v = np.maximum(v * 1.02, 0)
    knee = 0.55
    v = np.where(v < knee, v, knee + (1 - knee) * (1 - np.exp(-(v - knee) / (1 - knee))))
    return np.where(v <= 0.0031308, v * 12.92, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - 0.055)
