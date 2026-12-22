"""Cuts the five Weekly Leap lilies from public/pond/first-lily.webp.

    pip install opencv-python-headless numpy
    python3 scripts/leap/build-lilies.py [preview.jpg]
"""

import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2] / "public"
OUT = ROOT / "leap" / "lily"
SIZE = (1200, 680)
LIFT = 120

LEAF = [
    (146, 530), (150, 502), (168, 474), (206, 449), (252, 431), (312, 414), (380, 401), (460, 396), (560, 395),
    (580, 388), (660, 385), (740, 391), (800, 403), (860, 417), (920, 423), (970, 441), (1006, 467), (1018, 490),
    (1013, 505), (980, 512), (876, 516), (950, 522), (1007, 534), (1012, 546), (992, 562), (940, 577), (880, 594),
    (820, 608), (760, 621), (700, 627), (620, 630), (520, 626), (440, 626), (360, 615), (280, 598), (210, 578),
    (170, 560), (152, 546),
]

LILIES = {
    1: [],
    2: [("bud", 0, 0, 1)],
    3: [("bud", 0, 0, 1), ("pink", 0, 0, 1)],
    4: [("bud", 34, 0, 0.92), ("yellow", 716, -34, 0.84), ("pink", 0, 0, 1)],
    5: [("bud", 46, -12, 0.96), ("purple", 262, -52, 0.74), ("yellow", 712, -34, 0.88), ("pink", 0, 6, 1.04)],
}


def layer(image, alpha):
    return np.dstack([image[..., :3], np.clip(alpha, 0, 255)]).astype(np.float32)


def over(base, top):
    a = top[..., 3:] / 255
    b = base[..., 3:] / 255
    out = a + b * (1 - a)
    colour = (top[..., :3] * a + base[..., :3] * b * (1 - a)) / np.maximum(out, 1e-4)
    return np.dstack([colour, out * 255])


def soft(mask, sigma=0.8):
    return cv2.GaussianBlur(mask.astype(np.float32) * 255, (0, 0), sigma)


def largest(mask):
    _, labels, stats, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8))
    return labels == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])


def dye(flower, hue, saturation=1.0, value=1.0):
    hsv = cv2.cvtColor(flower[..., :3].astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32)
    petal = ((hsv[..., 0] > 150) | (hsv[..., 0] < 14)).astype(np.float32)
    petal = cv2.GaussianBlur(petal, (0, 0), 1.2)[..., None]
    tinted = hsv.copy()
    tinted[..., 0] = hue
    tinted[..., 1] = np.clip(hsv[..., 1] * saturation, 0, 255)
    tinted[..., 2] = np.clip(hsv[..., 2] * value, 0, 255)
    colour = cv2.cvtColor(tinted.astype(np.uint8), cv2.COLOR_HSV2BGR).astype(np.float32)
    return np.dstack([flower[..., :3] * (1 - petal) + colour * petal, flower[..., 3]])


def place(part, dx, dy, scale):
    ys, xs = np.nonzero(part[..., 3] > 8)
    left, bottom = xs.min(), ys.max()
    matrix = np.float32([[scale, 0, left * (1 - scale) + dx], [0, scale, bottom * (1 - scale) + dy]])
    alpha = part[..., 3:] / 255
    moved = cv2.warpAffine(np.dstack([part[..., :3] * alpha, part[..., 3]]), matrix, part.shape[1::-1], flags=cv2.INTER_AREA)
    moved[..., :3] /= np.maximum(moved[..., 3:] / 255, 1e-3)
    return moved


def shade(mask, dy, sigma, power, colour=(52, 44, 6)):
    moved = np.roll(mask.astype(np.float32), dy, axis=0)
    out = np.zeros((*mask.shape, 4), np.float32)
    out[..., :3] = colour
    out[..., 3] = cv2.GaussianBlur(moved, (0, 0), sigma) * 255 * power
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    art = cv2.imread(str(ROOT / "pond" / "first-lily.webp"), cv2.IMREAD_UNCHANGED)
    height, width = art.shape[:2]
    alpha = art[..., 3]
    hue, saturation, _ = cv2.split(cv2.cvtColor(art[..., :3], cv2.COLOR_BGR2HSV))
    green = (hue >= 20) & (hue <= 64) & (saturation > 80) & (alpha > 200)
    pink = ((hue >= 158) | (hue <= 26)) & (saturation > 40) & (alpha > 100)

    outline = np.zeros((height, width), np.uint8)
    cv2.fillPoly(outline, [np.array(LEAF)], 1)
    leaf = cv2.morphologyEx((green & (outline > 0)).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9)))
    leaf = largest(leaf)
    leaf_layer = layer(art, soft(leaf))

    yy, xx = np.mgrid[:height, :width]
    beyond = ~cv2.dilate(outline, np.ones((5, 5))).astype(bool)
    left = largest(cv2.morphologyEx(((green | pink) & (xx < 380) & (yy < 466) & beyond).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5))))
    pink_layer = layer(art, np.minimum(soft(left), alpha))
    right = cv2.morphologyEx(((green | pink) & (xx > 812) & (yy < 482) & beyond).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5)))
    _, labels, stats, _ = cv2.connectedComponentsWithStats(right)
    right = np.isin(labels, [i for i in range(1, len(stats)) if stats[i, cv2.CC_STAT_AREA] > 500])
    bud_layer = layer(art, np.minimum(soft(right), alpha))

    parts = {
        "pink": pink_layer,
        "bud": bud_layer,
        "yellow": dye(pink_layer, 24, 1.75, 1.03),
        "purple": dye(pink_layer, 134, 1.15, 0.98),
    }

    ripples = np.zeros((height, width, 4), np.float32)
    ripples[..., :3] = (238, 255, 236)
    for i, (grow, power) in enumerate([(30, 0.42), (64, 0.26)]):
        ring = np.zeros((height, width), np.float32)
        cv2.ellipse(ring, (582, 536 + i * 6), (430 + grow, 104 + grow // 2), 0, 12, 82 - i * 12, 1, 5 - i, cv2.LINE_AA)
        cv2.ellipse(ring, (582, 536 + i * 6), (430 + grow, 104 + grow // 2), 0, 100 + i * 8, 172, 1, 5 - i, cv2.LINE_AA)
        fade = 0.35 + 0.65 * np.clip(np.sin(xx / 71 + i) * 0.5 + 0.6, 0, 1)
        ripples[..., 3] = np.maximum(ripples[..., 3], cv2.GaussianBlur(ring, (0, 0), 1.6) * fade * power * 255)

    preview = []
    for index, flowers in LILIES.items():
        canvas = np.zeros((height, width, 4), np.float32)
        canvas = over(canvas, shade(leaf, 34, 16, 0.5))
        canvas = over(canvas, shade(leaf, 12, 5, 0.5))
        canvas = over(canvas, ripples)
        for name, dx, dy, scale in flowers:
            part = place(parts[name], dx, dy, scale)
            canvas = over(canvas, shade(part[..., 3] / 255 * (yy > 385 + dy), 9, 5, 0.42))
            canvas = over(canvas, part)
        canvas = over(canvas, leaf_layer)
        image = np.clip(canvas, 0, 255).astype(np.uint8)[LIFT:LIFT + SIZE[1]]
        image = cv2.resize(image, (900, 510), interpolation=cv2.INTER_AREA)
        path = OUT / f"lily-{index}.webp"
        cv2.imwrite(str(path), image, [cv2.IMWRITE_WEBP_QUALITY, 84])
        print(path.name, f"{path.stat().st_size // 1024}KB")
        preview.append(image)
    if len(sys.argv) > 1:
        rows = []
        for colour in [(120, 132, 44), (110, 60, 40)]:
            rows.append(np.hstack([
                (im[..., :3] * (im[..., 3:] / 255.0) + np.array(colour) * (1 - im[..., 3:] / 255.0)).astype(np.uint8)
                for im in preview[:: 1]]))
        cv2.imwrite(sys.argv[1], cv2.resize(np.vstack(rows), None, fx=0.44, fy=0.44, interpolation=cv2.INTER_AREA))


main()
