import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

SOURCE = Path(sys.argv[1])
OUT = Path(__file__).resolve().parents[2] / 'public/thorn-hop'
SKIES = ['morning', 'golden', 'sunset', 'night', 'dawn']
THORN = (85, 637, 791, 1044)


def art(name):
    return Image.open(SOURCE / (name + '.png')).convert('RGBA')


def trim(image, margin=6):
    solid = np.asarray(image.getchannel('A')) > 24
    rows, columns = np.where(solid.any(1))[0], np.where(solid.any(0))[0]
    return image.crop((
        max(0, columns[0] - margin), max(0, rows[0] - margin),
        min(image.width, columns[-1] + margin), min(image.height, rows[-1] + margin),
    ))


def save(image, name, size, quality=88):
    image.resize(size, Image.LANCZOS).save(OUT / (name + '.webp'), quality=quality, method=6)
    print(name, size, (OUT / (name + '.webp')).stat().st_size // 1024, 'KB')


for sky in SKIES:
    save(Image.open(SOURCE / (sky + '.png')).convert('RGB'), sky, (1080, 1920), 80)

save(art('trunk').crop((280, 0, 1760, 8192)), 'trunk', (434, 2400), 84)
thorn = art('thorns').crop(THORN)
save(thorn, 'thorn', (280, round(280 * thorn.height / thorn.width)))
vine = art('vine').crop((0, 240, 4096, 812))
loop = Image.new('RGBA', (vine.width * 2, vine.height))
loop.paste(vine, (0, 0))
loop.paste(vine.transpose(Image.FLIP_LEFT_RIGHT), (vine.width, 0))
save(loop, 'vine', (1720, 120))
for name, width in [('wing', 480), ('shell', 480), ('logo', 1000), ('pad', 480), ('lotus', 240), ('heart', 160)]:
    image = trim(art(name))
    save(image, name, (width, round(width * image.height / image.width)))

water = Image.open(SOURCE / 'pond-water.png').convert('RGB').crop((600, 0, 3500, 868)).resize((1200, 359), Image.LANCZOS)
water = ImageEnhance.Color(water.filter(ImageFilter.GaussianBlur(7))).enhance(1.25)
save(water, 'pond-day', water.size, 82)
light = np.asarray(water.convert('L')).astype(np.float32)[..., None]
light = (light - light.min()) / (light.max() - light.min())
night = np.array([22, 66, 74]) * (1 - light) + np.array([62, 128, 122]) * light
save(Image.fromarray(night.round().astype(np.uint8)), 'pond-night', water.size, 82)
