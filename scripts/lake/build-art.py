from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

LAKE = Path(__file__).resolve().parents[2] / 'public/lake'
SHORE = 0.3126
WATER = np.array([70, 208, 227], np.float32)
PADS = [(22.86, 50.67, 34.79), (78.21, 50.67, 34.53), (49.79, 64.46, 59.57)]


def rgb(image):
    return np.asarray(image.convert('RGB')).astype(np.float32)


def picture(array):
    return Image.fromarray(array.clip(0, 255).round().astype(np.uint8))


def ramp(position, stops):
    keys = [stop[0] for stop in stops]
    return np.stack([np.interp(position, keys, [stop[1][i] for stop in stops]) for i in range(3)], -1)


def pad(name, width):
    image = Image.open(LAKE / (name + '.webp')).convert('RGBA')
    return image.resize((round(width), round(width * image.height / image.width)), Image.LANCZOS)


def night():
    day = rgb(Image.open(LAKE / 'scene.webp'))
    height, width, _ = day.shape
    down = np.arange(height, dtype=np.float32) / height
    across = (np.arange(width, dtype=np.float32) / width - 0.5)[None, :]
    light = (day @ np.array([0.3, 0.59, 0.11], np.float32))[..., None] / 255
    red, green, blue = day[..., 0], day[..., 1], day[..., 2]

    sky_colour = ramp(down, [(0, (20, 18, 70)), (0.16, (52, 40, 128)), (SHORE, (98, 74, 168))])[:, None]
    open_rows = slice(0, round(height * 0.12))
    tone = np.median(day[open_rows], axis=1)
    fit = [np.polyfit(down[open_rows], tone[:, i], 1) for i in range(3)]
    expected = np.stack([np.polyval(line, down) for line in fit], -1)[:, None]
    flat_sky = np.clip(1.6 - np.abs(day - expected).sum(-1) / 30, 0, 1) * (down < 0.24)[:, None]
    flat_sky = np.asarray(Image.fromarray((flat_sky * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)))[..., None] / 255
    land = day * np.array([0.34, 0.44, 0.66]) * (0.55 + 0.5 * light) + np.array([10, 12, 44])
    land = land * (1 - flat_sky) + sky_colour * flat_sky

    water = ramp(down, [(SHORE, (46, 116, 196)), (0.45, (30, 92, 172)), (0.75, (20, 62, 136)), (1, (14, 42, 104))])[:, None]
    glint = np.clip((red - WATER[0] - 6) / 90, 0, 1)[..., None]
    lake = water + glint * np.array([70, 92, 74])
    glow = np.exp(-((across / 0.27) ** 2) - ((down[:, None] - 0.335) / 0.055) ** 2)[..., None]
    lake = lake + glow * np.array([58, 96, 62])

    wet = (np.abs(day - WATER).sum(-1) < 60) | (glint[..., 0] > 0.05) & (blue > red)
    wet &= down[:, None] > SHORE - 0.004
    wet[round(height * 0.345):] = True
    wet = np.asarray(Image.fromarray((wet * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1)))[..., None] / 255
    scene = picture(land * (1 - wet) + lake * wet)

    sharp = 4
    stars = Image.new('L', (width * sharp, height // 4 * sharp), 0)
    draw = ImageDraw.Draw(stars)
    dice = np.random.default_rng(7)
    for _ in range(90):
        x, y, size = dice.uniform(0, width) * sharp, dice.uniform(0, height * 0.2) * sharp, dice.choice([1.2, 1.6, 2.4]) * sharp
        draw.ellipse((x - size, y - size, x + size, y + size), fill=int(dice.uniform(120, 255)))
    heavens = Image.new('L', (width, height), 0)
    heavens.paste(stars.resize((width, height // 4), Image.LANCZOS))
    stars = Image.fromarray((np.asarray(heavens) * flat_sky[..., 0]).astype(np.uint8))
    scene.paste((236, 238, 255), mask=stars)

    for x, y, share in PADS:
        leaf = pad('pad-green', width * share / 100)
        centre = (width * x / 100, height * y / 100)
        ripples = Image.new('RGBA', (width * 2, height * 2), (0, 0, 0, 0))
        ink = ImageDraw.Draw(ripples)
        for grow, alpha in [(1.09, 70), (1.2, 36)]:
            wide, tall = leaf.width * grow, leaf.height * grow
            ink.ellipse((2 * centre[0] - wide, 2 * centre[1] - tall, 2 * centre[0] + wide, 2 * centre[1] + tall), outline=(150, 206, 255, alpha), width=5)
        scene.paste(ripples.resize((width, height), Image.LANCZOS), (0, 0), ripples.resize((width, height), Image.LANCZOS))
        colours = rgb(leaf) * np.array([0.52, 0.72, 0.56]) + np.array([0, 4, 14])
        corner = (round(centre[0] - leaf.width / 2), round(centre[1] - leaf.height / 2))
        scene.paste(picture(colours), corner, leaf.getchannel('A'))
    scene.save(LAKE / 'night.webp', quality=86, method=6)


def snow(name, size=None):
    day = rgb(Image.open(LAKE / (name + '.webp')))
    height, width, _ = day.shape
    red, green, blue = day[..., 0], day[..., 1], day[..., 2]
    light = (day @ np.array([0.3, 0.59, 0.11], np.float32)) / 255
    frost = (np.clip((green - blue + 8) / 18, 0, 1) * np.clip((green - red - 2) / 16, 0, 1))[..., None]
    bright = np.clip((light - 0.22) / 0.5, 0, 1)[..., None]
    white = np.array([122, 160, 188]) * (1 - bright) + np.array([244, 250, 255]) * bright
    out = day * (1 - frost) + white * frost
    wet = np.clip(1 - (np.abs(day - WATER).sum(-1) - 40) / 60, 0, 1)
    wet = np.maximum(wet, ((np.arange(height) / height) > size)[:, None] * 1.0)[..., None] if size else wet[..., None]
    ice = day * 0.35 + np.array([206, 232, 246]) * 0.65
    out = out * (1 - wet) + ice * wet
    picture(out).save(LAKE / (name + '-winter.webp'), quality=86, method=6)


def frosted_pad():
    leaf = Image.open(LAKE / 'pad-green.webp').convert('RGBA')
    light = rgb(leaf) @ np.array([0.3, 0.59, 0.11], np.float32)
    level = np.clip((light - 90) / 105, 0, 1)[..., None]
    out = picture(np.array([128, 168, 200]) * (1 - level) + np.array([240, 248, 255]) * level).convert('RGBA')
    out.putalpha(leaf.getchannel('A'))
    out.save(LAKE / 'pad-winter.webp', quality=88, method=6)


night()
snow('scene', 0.345)
snow('wide', 0.66)
frosted_pad()
