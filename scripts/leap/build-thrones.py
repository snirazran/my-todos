"""Splits the league throne drawings into the layers LeapLily.tsx stacks around the frog.

    pip install opencv-python-headless numpy pillow
    python3 scripts/leap/build-thrones.py <folder with throne-0.png .. throne-4.png>

Writes public/leap/throne/<league>.webp and, for leagues with a flower seat, <league>-front.webp.
"""

import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[2] / "public" / "leap" / "throne"
WIDTH = 1168
QUALITY = 86
SEATS = {
    2: {"line": 150, "hue": None, "grow": 1, "petals": [(1168, 1220), (930, 1200), (1406, 1200)]},
    3: {"line": 168, "hue": (12, 32), "grow": 1.36, "petals": [(1168, 1480), (1000, 1450), (1336, 1450)]},
    4: {"line": 150, "hue": (118, 140), "grow": 1.34, "petals": [(1168, 1480), (1000, 1450), (1336, 1450)]},
}


def regions(image, line):
    solid = (image[..., 3] > 200) & (image[..., :3].max(-1) >= line)
    count, labels, stats, centers = cv2.connectedComponentsWithStats(solid.astype(np.uint8), connectivity=4)
    return labels, stats, centers


def spread(mask, size):
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (size, size))
    return cv2.dilate(mask.astype(np.uint8), kernel)


def cut(image, mask):
    layer = image.copy()
    soft = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 1.2)
    layer[..., 3] = (image[..., 3] * np.clip(soft, 0, 1)).astype(np.uint8)
    return layer


def flower(image, seat):
    labels, stats, centers = regions(image, seat["line"])
    hue = cv2.cvtColor(image[..., :3], cv2.COLOR_RGB2HSV)
    low, high = seat["hue"]
    mask = np.zeros(labels.shape, bool)
    for label in range(1, len(stats)):
        x, y = centers[label]
        if stats[label][4] < 400 or abs(x - 1168) > 520 or y < 1060:
            continue
        tone = np.median(hue[labels == label], axis=0)
        disc = abs(x - 1168) < 230 and 1230 < y < 1480
        if low <= tone[0] <= high and tone[1] > 40 or disc:
            mask |= labels == label
    mask = cv2.morphologyEx(spread(mask, 21), cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8))
    return cut(image, mask)


def front(image, seat):
    labels, _, _ = regions(image, seat["line"])
    picked = np.isin(labels, [labels[y, x] for x, y in seat["petals"]])
    top = spread(picked, 21).astype(bool)
    return cut(image, np.maximum.accumulate(top, axis=0))


def scaled(layer, grow, pivot):
    matrix = np.float32([[grow, 0, pivot[0] * (1 - grow)], [0, grow, pivot[1] * (1 - grow)]])
    flat = layer.astype(np.float32)
    flat[..., :3] *= flat[..., 3:] / 255
    flat = cv2.warpAffine(flat, matrix, (layer.shape[1], layer.shape[0]), flags=cv2.INTER_CUBIC)
    flat[..., :3] /= np.maximum(flat[..., 3:], 1) / 255
    return np.clip(flat, 0, 255).astype(np.uint8)


def save(layer, name):
    height = round(WIDTH * layer.shape[0] / layer.shape[1])
    Image.fromarray(layer).resize((WIDTH, height), Image.LANCZOS).save(OUT / f"{name}.webp", quality=QUALITY, method=6)


def main():
    source = Path(sys.argv[1])
    OUT.mkdir(parents=True, exist_ok=True)
    for league in range(5):
        image = np.array(Image.open(source / f"throne-{league}.png").convert("RGBA"))
        seat = SEATS.get(league)
        if not seat:
            save(image, league)
            continue
        lotus = image
        pivot = (image.shape[1] / 2, np.flatnonzero((image[:, image.shape[1] // 2, 3] > 200))[-1])
        if seat["grow"] != 1:
            lotus = scaled(flower(image, seat), seat["grow"], pivot)
            behind = Image.fromarray(image)
            behind.alpha_composite(Image.fromarray(lotus))
            image = np.array(behind)
            petals = [((x - pivot[0]) * seat["grow"] + pivot[0], (y - pivot[1]) * seat["grow"] + pivot[1]) for x, y in seat["petals"]]
            seat = {**seat, "petals": [(int(x), int(y)) for x, y in petals]}
        save(image, league)
        save(front(lotus, seat), f"{league}-front")


if __name__ == "__main__":
    main()
