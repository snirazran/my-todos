"""Paints the five Weekly Leap waters from public/leap/leap-pond-bg-web.webp.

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
    "tall": {"source": "leap/leap-pond-bg-web.webp", "size": (1000, 1900), "at": (0.52, 0.5), "zoom": 1},
    "wide": {"source": "leap/leap-pond-bg-web.webp", "size": (1800, 1100), "at": (0.75, 0), "zoom": 1.2},
}

MOODS = {
    "morning": {"tones": ["#0b4a4c", "#1f8478", "#6cc28a", "#f0f6c0"], "keep": 0.45, "edge": "#0d5552", "glow": "#fff0b0"},
    "noon": {"tones": ["#08466a", "#1487a0", "#4cc7bf", "#dcfff0"], "keep": 0.35, "edge": "#0a5377", "glow": "#d8fff6"},
    "golden": {"tones": ["#6f3a66", "#d56f62", "#fbbb68", "#fff2bd"], "keep": 0.04, "edge": "#a23c62", "glow": "#ffe39a"},
    "dusk": {"tones": ["#2a1f63", "#6242a0", "#c46cb4", "#ffd0c4"], "keep": 0.12, "edge": "#37287a", "glow": "#ff9fc0"},
    "night": {"tones": ["#07153a", "#123a6c", "#2f7a9c", "#b8f0f4"], "keep": 0.1, "edge": "#081a45", "glow": "#7fd0f0"},
}


def rgb(value):
    return np.array([int(value[i:i + 2], 16) for i in (1, 3, 5)], np.float32)


def ramp(y, low, high):
    t = np.clip((y - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def cover(image, size, at, zoom):
    height, width = image.shape[:2]
    scale = max(size[0] / width, size[1] / height) * zoom
    w, h = size[0] / scale, size[1] / scale
    left, top = (width - w) * at[0], (height - h) * at[1]
    matrix = np.float32([[scale, 0, -left * scale], [0, scale, -top * scale]])
    return cv2.warpAffine(image, matrix, size, flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


def paint(plate, mood):
    height, width = plate.shape[:2]
    y = (np.arange(height, dtype=np.float32) / height)[:, None, None]
    x = (np.arange(width, dtype=np.float32) / width)[None, :, None]
    light = plate @ np.array([0.299, 0.587, 0.114], np.float32)
    low, high = np.percentile(light, (1, 99.6))
    light = np.clip((light - low) / (high - low), 0, 1)
    tones = np.stack([rgb(tone) for tone in mood["tones"]])
    water = np.stack([np.interp(light, (0, 0.38, 0.74, 1), tones[:, c]) for c in range(3)], -1).astype(np.float32)
    water += (plate - water) * mood["keep"]
    pool = np.exp(-((x - 0.5) / 0.42) ** 2 - ((y - 0.45) / 0.17) ** 2)
    water += (rgb(mood["glow"]) - water) * pool * 0.3
    edge = np.maximum((1 - ramp(y, 0.18, 0.42)) * 1.22, ramp(y, 0.62, 0.98) * 0.9)
    water += (rgb(mood["edge"]) - water) * edge * 0.72
    return np.clip(water, 0, 255).astype(np.uint8)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    rows = []
    for shape, scene in SCENES.items():
        source = cv2.cvtColor(cv2.imread(str(ROOT / scene["source"])), cv2.COLOR_BGR2RGB).astype(np.float32)
        plate = cover(source, scene["size"], scene["at"], scene["zoom"])
        row = []
        for name, mood in MOODS.items():
            image = paint(plate, mood)
            path = OUT / f"{name}-{shape}.webp"
            cv2.imwrite(str(path), cv2.cvtColor(image, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_WEBP_QUALITY, 80])
            print(path.name, f"{path.stat().st_size // 1024}KB")
            row.append(cv2.resize(image, (400, round(400 * image.shape[0] / image.shape[1])), interpolation=cv2.INTER_AREA))
        rows.append(np.hstack(row))
    if len(sys.argv) > 1:
        cv2.imwrite(sys.argv[1], cv2.cvtColor(np.vstack(rows), cv2.COLOR_RGB2BGR))


main()
