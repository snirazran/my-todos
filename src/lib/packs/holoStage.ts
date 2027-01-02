import { createHoloPainter, type PackImages, type PackPainter } from './packRenderer';

const REST_MS = 3000;

type HoloStage = { canvas: HTMLCanvasElement; painter: PackPainter; art: PackImages };

let stage: HoloStage | null = null;
let tenant: (() => void) | null = null;
let resting = 0;

function build(art: PackImages): HoloStage | null {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const painter = createHoloPainter(canvas, art);
  if (!painter) return null;
  const made = { canvas, painter, art };
  canvas.addEventListener('webglcontextlost', () => {
    if (stage !== made) return;
    stage = null;
    const out = tenant;
    tenant = null;
    out?.();
    canvas.remove();
  });
  return made;
}

export function takeHolo(art: PackImages, out: () => void) {
  window.clearTimeout(resting);
  if (tenant !== out) tenant?.();
  tenant = null;
  stage ??= build(art);
  if (!stage) return null;
  if (stage.art.body !== art.body) stage.painter.dress(art);
  stage.art = art;
  tenant = out;
  return stage;
}

export function leaveHolo(out: () => void) {
  if (tenant !== out) return;
  tenant = null;
  stage?.canvas.remove();
  window.clearTimeout(resting);
  resting = window.setTimeout(() => {
    const old = stage;
    stage = null;
    if (!old) return;
    old.painter.dispose();
    old.canvas.width = 0;
    old.canvas.height = 0;
  }, REST_MS);
}
