import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const RIV = join(ROOT, 'public/frog_idle.riv');
const MAP = join(ROOT, 'src/lib/skins/frogArtMap.json');
const SLOTS = { skin: 'skin', hat: 'hat', body: 'body', hand_item: 'handItem' };
const EMPTY_RUN = 15;
const MIN_PIXELS = 30;

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const riveDir = dirname(require.resolve('@rive-app/canvas-lite/package.json'));

const riv = await readFile(RIV);
const files = {
  '/': ['text/html', '<!doctype html><script src="/rive.js"></script><canvas width="512" height="512" style="width:512px;height:512px"></canvas>'],
  '/rive.js': ['text/javascript', await readFile(join(riveDir, 'rive.js'))],
  '/rive.wasm': ['application/wasm', await readFile(join(riveDir, 'rive.wasm'))],
  '/frog.riv': ['application/octet-stream', riv],
};
const server = createServer((request, response) => {
  const [type, body] = files[request.url] ?? [];
  if (!body) return response.writeHead(404).end();
  return response.writeHead(200, { 'Content-Type': type }).end(body);
});
await new Promise((resolve) => server.listen(0, resolve));

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`http://localhost:${server.address().port}/`);

const { assets, wear } = await page.evaluate(
  async ({ slots, emptyRun, minPixels }) => {
    const { rive } = window;
    rive.RuntimeLoader.setWasmUrl('/rive.wasm');
    const canvas = document.querySelector('canvas');
    const found = [];
    const file = new rive.RiveFile({
      src: '/frog.riv',
      assetLoader: (asset, bytes) => {
        found.push({ asset, bytes: bytes.slice() });
        return true;
      },
    });
    await file.init();
    file.getInstance();

    const shade = (step) => step * 32 + 15;
    for (const [i, { asset, bytes }] of found.entries()) {
      const bitmap = await createImageBitmap(new Blob([bytes]));
      const flat = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = flat.getContext('2d');
      context.fillStyle = `rgb(${shade(i % 8)}, ${shade((i >> 3) % 8)}, ${shade((i >> 6) % 8)})`;
      context.fillRect(0, 0, flat.width, flat.height);
      bitmap.close();
      const png = new Uint8Array(await (await flat.convertToBlob()).arrayBuffer());
      const image = await rive.decodeImage(png);
      asset.setRenderImage(image);
      image.unref();
    }

    const drawn = async (slot, index) => {
      let instance;
      await new Promise((resolve, reject) => {
        instance = new rive.Rive({
          riveFile: file,
          canvas,
          artboard: 'main',
          stateMachines: 'State Machine 1',
          autoplay: false,
          autoBind: true,
          layout: new rive.Layout({ fit: rive.Fit.Contain, alignment: rive.Alignment.Center }),
          onLoad: resolve,
          onLoadError: reject,
        });
      });
      for (const [name, binding] of Object.entries(slots)) {
        const value = instance.viewModelInstance.number(binding);
        if (value) value.value = name === slot ? index : 0;
      }
      let frames = 0;
      instance.play();
      await new Promise((resolve) => {
        instance.on(rive.EventType.Advance, () => {
          frames += 1;
          if (frames >= 3) resolve();
        });
      });
      await new Promise(requestAnimationFrame);
      const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
      const seen = new Map();
      for (let i = 0; i < data.length; i += 4) {
        const steps = [data[i], data[i + 1], data[i + 2]].map((channel) => (channel - 15) / 32);
        if (data[i + 3] < 255 || steps.some((step) => step < 0 || !Number.isInteger(step))) continue;
        const asset = steps[0] + steps[1] * 8 + steps[2] * 64;
        seen.set(asset, (seen.get(asset) ?? 0) + 1);
      }
      await new Promise((resolve) => setTimeout(resolve, 0));
      instance.cleanup();
      return [...seen].filter(([asset, count]) => asset < found.length && count > minPixels).map(([asset]) => asset);
    };

    const always = new Set(await drawn(null, 0));
    const wear = {};
    for (const slot of Object.keys(slots)) {
      const taken = new Set();
      let empty = 0;
      for (let index = 1; empty < emptyRun; index += 1) {
        const worn = (await drawn(slot, index)).filter((asset) => !always.has(asset) && !taken.has(asset));
        worn.forEach((asset) => taken.add(asset));
        empty = worn.length ? 0 : empty + 1;
        if (worn.length) wear[`${slot}:${index}`] = worn.sort((a, b) => a - b);
      }
    }
    return { assets: found.map(({ asset }) => asset.name), wear };
  },
  { slots: SLOTS, emptyRun: EMPTY_RUN, minPixels: MIN_PIXELS },
);
await browser.close();
server.close();

if (assets.length > 512) throw new Error('Too many images for the colour code; widen it first.');

const owners = new Map();
for (const [item, list] of Object.entries(wear)) {
  for (const asset of list) owners.set(asset, [...(owners.get(asset) ?? []), item]);
}
for (const [asset, items] of owners) {
  if (items.length < 2) continue;
  for (const item of items) wear[item] = wear[item].filter((entry) => entry !== asset);
}

const lines = Object.entries(wear)
  .filter(([, list]) => list.length)
  .map(([item, list]) => `    ${JSON.stringify(item)}: ${JSON.stringify(list)}`);
await writeFile(
  MAP,
  `{\n  "riv": "${createHash('sha1').update(riv).digest('hex')}",\n  "images": ${assets.length},\n  "wear": {\n${lines.join(',\n')}\n  }\n}\n`,
);
const always = assets.filter((_, i) => !owners.has(i) || owners.get(i).length > 1);
console.log(`Mapped ${lines.length} outfits. Loaded with the frog every time: ${always.join(', ') || 'nothing'}`);
