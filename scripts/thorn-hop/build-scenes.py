from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2] / 'public'
W, H = 1920, 1440
HORIZON = 1180

pond = Image.open(ROOT / 'pond/pond-scene.webp').convert('RGB')
sky = pond.crop((0, 0, 1170, 700)).resize((W, HORIZON), Image.LANCZOS)
water = pond.crop((410, 700, 760, 940)).resize((W, H - HORIZON + 40), Image.LANCZOS)
base = Image.new('RGB', (W, H))
base.paste(water, (0, HORIZON - 40))
seam = Image.linear_gradient('L').resize((W, 34)).transpose(Image.FLIP_TOP_BOTTOM)
mask = Image.new('L', (W, HORIZON), 255)
mask.paste(seam, (0, HORIZON - 34))
base.paste(sky, (0, 0), mask)
base = base.filter(ImageFilter.GaussianBlur(2.2))
day = np.asarray(base).astype(np.float32) / 255

SCENES = {
    'morning': dict(sky=None, land=(1, 1, 1), water=(1, 1, 1), wash=(1, 1, .93), lift=.10),
    'golden': dict(sky=((1, .72, .36), (1, .93, .66)), land=(1.08, .88, .56), water=(1.12, .92, .62), wash=(1, .84, .48), lift=.24),
    'sunset': dict(sky=((.44, .26, .60), (1, .56, .42)), land=(.72, .48, .62), water=(1.05, .58, .66), wash=(1, .5, .46), lift=.24),
    'night': dict(sky=((.05, .09, .25), (.15, .30, .54)), land=(.20, .34, .52), water=(.24, .40, .60), wash=(.18, .36, .62), lift=.2),
    'dawn': dict(sky=((.52, .56, .90), (1, .80, .84)), land=(.86, .82, .96), water=(1.0, .86, 1.12), wash=(1, .80, .88), lift=.3),
}

r, g, b = day[..., 0], day[..., 1], day[..., 2]
blue = np.clip((b - g) * 5.2, 0, 1) * np.clip((b - r) * 3, 0, 1)
blue[int(H * .72):] = 0
rows = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
over = np.clip((rows - HORIZON / H + .02) / .03, 0, 1)


def grade(sky, land, water, wash, lift):
    tint = np.array(land, np.float32) * (1 - over) + np.array(water, np.float32) * over
    out = day * tint
    if sky:
        ramp = np.clip(rows / .62, 0, 1) ** 1.15
        paint = np.array(sky[0], np.float32) * (1 - ramp) + np.array(sky[1], np.float32) * ramp
        out = out * (1 - blue[..., None]) + paint * blue[..., None]
    haze = np.exp(-((rows - .74) / .16) ** 2) * lift
    out = out * (1 - haze) + np.array(wash, np.float32) * haze
    return Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))


behind = Image.fromarray((blue * 255).astype(np.uint8))


def glow(image, x, y, radius, color, alpha):
    small = Image.new('L', (W // 4, H // 4), 0)
    r = radius / 4
    ImageDraw.Draw(small).ellipse((x / 4 - r, y / 4 - r, x / 4 + r, y / 4 + r), fill=alpha)
    halo = small.filter(ImageFilter.GaussianBlur(r * .55)).resize((W, H), Image.BILINEAR)
    image.paste(Image.new('RGB', (W, H), color), (0, 0), halo)


def disc(image, x, y, radius, color):
    mask = Image.new('L', (radius * 8, radius * 8), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, radius * 8 - 1, radius * 8 - 1), fill=255)
    mask = mask.resize((radius * 2, radius * 2), Image.LANCZOS)
    image.paste(color, (x - radius, y - radius, x + radius, y + radius), mask)


for name, spec in SCENES.items():
    scene = grade(**spec)
    lit = scene.copy()
    if name == 'golden':
        glow(lit, 960, 640, 300, (255, 248, 200), 230)
        disc(lit, 960, 640, 64, (255, 252, 226))
    if name == 'sunset':
        glow(lit, 960, 690, 330, (255, 190, 120), 230)
        disc(lit, 960, 690, 84, (255, 226, 160))
    if name == 'night':
        random = np.random.default_rng(7)
        draw = ImageDraw.Draw(lit)
        for _ in range(280):
            x, y = random.integers(0, W), int(random.random() ** 1.4 * 760)
            size = random.choice([1, 1, 2, 3])
            draw.ellipse((x - size, y - size, x + size, y + size), fill=(214, 230, 255) if size < 3 else (255, 250, 214))
        glow(lit, 1090, 300, 190, (190, 214, 255), 150)
        disc(lit, 1090, 300, 66, (252, 248, 222))
        disc(lit, 1068, 284, 12, (232, 226, 196))
        disc(lit, 1110, 322, 9, (232, 226, 196))
    scene.paste(lit, (0, 0), behind)
    scene.save(ROOT / 'thorn-hop' / f'{name}.webp', quality=80, method=6)
