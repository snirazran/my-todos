"""Paints the Weekly Leap skies from the pond art in public/pond.

    pip install opencv-python-headless numpy
    python3 scripts/leap/build-scenes.py [preview.jpg]
"""

import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2] / "public"
OUT = ROOT / "leap" / "scene"

SCENES = {
    "tall": {
        "source": "pond/pond-scene.webp",
        "unit": 560,
        "crop": (0.0, 1.0),
        "waterline": 0.345,
        "treeline": 0.33,
        "fade": (0.64, 0.775),
        "orb_y": 0.64,
        "clean": (0.742, 0.775, 0.36, 0.64),
        "pads": [(139, 411, 78, 30), (427, 411, 78, 30), (128, 508, 128, 48), (438, 508, 128, 48), (278, 650, 232, 92)],
        "width": 1000,
        "quality": 80,
    },
    "wide": {
        "source": "pond/pond-wide.webp",
        "unit": 1900,
        "crop": (0.115, 0.885),
        "waterline": 0.37,
        "treeline": 0.36,
        "fade": (0.64, 0.80),
        "clean": (0.755, 0.80, 0.44, 0.56),
        "pads": [(839, 346, 58, 24), (1064, 346, 58, 24), (831, 426, 100, 40), (1074, 426, 100, 40), (949, 538, 172, 70)],
        "width": 1800,
        "quality": 78,
    },
}

MOODS = {
    "morning": {
        "deep": "#2c7a70",
        "sky": [(0, "#8fd0ee"), (0.6, "#cfeaea"), (1, "#fff0c4")], "cloud": "#fffaf0",
        "land": (1.05, 1.03, 1.02), "lift": 0.10, "haze": ("#fff3cf", 0.34),
        "water": (0.98, 1.06, 1.05), "shine": ("#fff2c6", 0.5),
        "orb": (0.5, 0.74, 0.04, "#fffdf0", "#fff3c0", 0.9),
    },
    "noon": {
        "deep": "#1f6d76",
        "sky": None, "cloud": "#ffffff",
        "land": (1, 1, 1), "lift": 0, "haze": ("#d9f3ff", 0),
        "water": (0.86, 0.98, 1.1), "shine": ("#e6fff0", 0.12),
    },
    "golden": {
        "deep": "#2c6470",
        "sky": [(0, "#f58f5b"), (0.5, "#ffb765"), (1, "#ffe39a")], "cloud": "#ffe9c9",
        "land": (1.22, 0.86, 0.62), "lift": 0.02, "haze": ("#ffce7d", 0.34),
        "water": (1.5, 0.88, 0.78), "shine": ("#ffd07a", 0.74),
        "orb": (0.5, 0.66, 0.045, "#fff6cf", "#ffe08a", 0.9),
    },
    "dusk": {
        "deep": "#33337c",
        "sky": [(0, "#4b3c9c"), (0.5, "#a35bb5"), (0.8, "#f07fa0"), (1, "#ffb184")], "cloud": "#f79cbc",
        "land": (0.62, 0.52, 0.98), "lift": 0, "haze": ("#d77fb4", 0.34),
        "water": (0.72, 0.56, 1.12), "shine": ("#ff9fb0", 0.5),
    },
    "night": {
        "deep": "#0c2a50",
        "sky": [(0, "#0d1b4c"), (0.6, "#1d3f7d"), (1, "#3f7fa8")], "cloud": "#48689f",
        "land": (0.30, 0.44, 0.74), "lift": 0, "haze": ("#3f7da6", 0.30),
        "water": (0.26, 0.44, 0.78), "shine": ("#9fd8ff", 0.42),
        "orb": (0.5, 0.34, 0.036, "#fbf6dc", "#8fc4f2", 0.55),
    },
}


def rgb(value):
    return np.array([int(value[i:i + 2], 16) for i in (1, 3, 5)], np.float32)


def ramp(y, low, high):
    t = np.clip((y - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def membrane(image, hole):
    if min(hole.shape) < 24:
        known = ~hole
        filled = image.copy()
        filled[hole] = image[known].mean(axis=0)
    else:
        size = (hole.shape[1] // 2, hole.shape[0] // 2)
        weight = (~hole).astype(np.float32)
        small_weight = cv2.resize(weight, size, interpolation=cv2.INTER_AREA)
        small = cv2.resize(image * weight[..., None], size, interpolation=cv2.INTER_AREA)
        small /= np.maximum(small_weight, 1e-3)[..., None]
        coarse = membrane(small, small_weight < 0.05)
        filled = image.copy()
        filled[hole] = cv2.resize(coarse, hole.shape[::-1], interpolation=cv2.INTER_LINEAR)[hole]
    for _ in range(60):
        filled[hole] = cv2.blur(filled, (5, 3))[hole]
    return filled


def clean_plate(image, scene):
    height, width = image.shape[:2]
    k = width / scene["unit"]
    mask = np.zeros((height, width), np.uint8)
    for x, y, rx, ry in scene["pads"]:
        cv2.ellipse(mask, (int(x * k), int(y * k)), (int(rx * k), int(ry * k)), 0, 0, 360, 255, -1)
    size = (width // 4, height // 4)
    small = cv2.resize(image, size, interpolation=cv2.INTER_AREA)
    hole = cv2.dilate(cv2.resize(mask, size, interpolation=cv2.INTER_NEAREST), np.ones((3, 3))) > 0
    water = cv2.resize(membrane(small, hole), (width, height), interpolation=cv2.INTER_CUBIC)

    detail = image - cv2.GaussianBlur(image, (0, 0), 16)
    top, bottom, left, right = (int(edge * side) for edge, side in zip(scene["clean"], (height, height, width, width)))
    tile = detail[top:bottom, left:right]
    tile = np.vstack([tile, tile[::-1]])
    tile = np.hstack([tile, tile[:, ::-1]])
    rows, columns = height // tile.shape[0] + 1, width // tile.shape[1] + 1
    texture = np.tile(tile, (rows, columns, 1))[:height, :width]

    alpha = np.clip(cv2.GaussianBlur(mask, (0, 0), 7 * k / 2).astype(np.float32) / 255 * 1.5, 0, 1)[..., None]
    return image * (1 - alpha) + (water + texture * 0.45) * alpha


def sky_parts(image, scene):
    height = image.shape[0]
    y = np.arange(height, dtype=np.float32)[:, None] / height
    red, green, blue = image[..., 0], image[..., 1], image[..., 2]
    area = np.maximum(ramp(blue - green, -14, 6), ramp(np.minimum(blue, red), 165, 195))
    area *= 1 - ramp(y, scene["treeline"] - 0.09, scene["treeline"] - 0.045)
    cloud = 1 - ramp(blue - red, 62, 150)
    return area[..., None], cloud[..., None]


def gradient(stops, y):
    points = [stop for stop, _ in stops]
    colours = np.array([rgb(colour) for _, colour in stops])
    return np.stack([np.interp(y, points, colours[:, c]) for c in range(3)], -1).astype(np.float32)


def paint(plate, scene, mood):
    height, width = plate.shape[:2]
    y = np.arange(height, dtype=np.float32) / height
    x = np.arange(width, dtype=np.float32) / width
    line = scene["waterline"]
    sky, cloud = sky_parts(plate, scene)
    water = ramp(y, line - 0.012, line + 0.03)[:, None, None]

    tint = np.array(mood["land"], np.float32) * (1 - water) + np.array(mood["water"], np.float32) * water
    ground = plate * tint
    ground += (255 - ground) * mood["lift"] * (1 - water)
    haze, strength = mood["haze"]
    band = np.exp(-((y - line + 0.055) / 0.06) ** 2)[:, None, None]
    ground += (rgb(haze) - ground) * band * strength
    shine, glow = mood["shine"]
    pool = np.exp(-((x - 0.5) / 0.3) ** 2)[None, :, None] * np.exp(-((y - line - 0.02) / 0.13) ** 2)[:, None, None]
    ground += (rgb(shine) - ground) * pool * water * glow

    depth = ramp(y, line + 0.10, scene["fade"][1])[:, None, None]
    ground += (rgb(mood["deep"]) - ground) * depth * 0.72

    if mood["sky"]:
        backdrop = np.repeat(gradient(mood["sky"], np.clip(y / (line - 0.03), 0, 1))[:, None, :], width, 1)
        if "orb" in mood:
            cx, cy, radius, core, glow_colour, power = mood["orb"]
            cy = scene.get("orb_y", cy)
            scale = line * height / 0.62
            distance = np.hypot((x[None, :] - cx) * width, (y[:, None] - cy * line) * height)[..., None] / scale
            backdrop += (rgb(glow_colour) - backdrop) * np.exp(-(distance / (radius * 4.2)) ** 2) * power * 0.75
            backdrop += (rgb(core) - backdrop) * (1 - ramp(distance, radius * 0.94, radius * 1.03))
        shade = np.clip(plate.mean(axis=2, keepdims=True) / 235, 0.72, 1.04)
        heavens = backdrop * (1 - cloud * 0.92) + rgb(mood["cloud"]) * shade * cloud * 0.92
    else:
        heavens = plate
    painted = np.clip(ground * (1 - sky) + heavens * sky, 0, 255)

    start, end = scene["fade"]
    alpha = 1 - ramp(y, start, end)
    alpha = np.repeat((alpha * 255)[:, None], width, 1)
    return np.dstack([painted, alpha]).astype(np.uint8)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    preview = []
    for shape, scene in SCENES.items():
        source = cv2.cvtColor(cv2.imread(str(ROOT / scene["source"])), cv2.COLOR_BGR2RGB).astype(np.float32)
        plate = clean_plate(source, scene)
        width = plate.shape[1]
        plate = plate[:, int(scene["crop"][0] * width):int(scene["crop"][1] * width)]
        for name, mood in MOODS.items():
            image = paint(plate, scene, mood)
            image = image[: int(scene["fade"][1] * image.shape[0]) + 1]
            size = (scene["width"], round(image.shape[0] * scene["width"] / image.shape[1]))
            image = cv2.resize(image, size, interpolation=cv2.INTER_AREA)
            path = OUT / f"{name}-{shape}.webp"
            cv2.imwrite(str(path), cv2.cvtColor(image, cv2.COLOR_RGBA2BGRA), [cv2.IMWRITE_WEBP_QUALITY, scene["quality"]])
            top, low = image[2, :, :3].mean(axis=0), image[int(size[1] * 0.86), :, :3].mean(axis=0)
            print(path.name, size, f"{path.stat().st_size // 1024}KB",
                  "#%02x%02x%02x" % tuple(int(v) for v in top), "#%02x%02x%02x" % tuple(int(v) for v in low))
            preview.append((shape, image))
    if len(sys.argv) > 1:
        flat = []
        for shape in SCENES:
            row = []
            for kind, image in preview:
                if kind != shape:
                    continue
                alpha = image[..., 3:].astype(np.float32) / 255
                row.append(cv2.resize((image[..., :3] * alpha).astype(np.uint8), (400, round(400 * image.shape[0] / image.shape[1]))))
            flat.append(np.hstack(row))
        cv2.imwrite(sys.argv[1], cv2.cvtColor(np.vstack(flat), cv2.COLOR_RGB2BGR))


main()
