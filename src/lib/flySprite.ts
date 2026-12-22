import { attachFlyCanvas } from '@/lib/flyEngine';
import { riveDevicePixelRatio } from '@/lib/riveLoader';

const DENSITY = 2;
const MAX_PIXELS = 288;

export const FLY_ART_RATIO = 0.6;

export type FlySprite = {
  node: HTMLCanvasElement;
  drawFor: (size: number) => void;
  destroy: () => void;
};

export function createFlySprite(size: number): FlySprite {
  const node = document.createElement('canvas');
  node.style.cssText = `display:block;width:${size}px;height:${size}px;background:url(/widgets/Fly.svg) center/${FLY_ART_RATIO * 100}% no-repeat`;
  const resolution = (target: number) =>
    Math.min(MAX_PIXELS, Math.max(1, Math.round(target * riveDevicePixelRatio(3) * DENSITY)));
  node.width = resolution(size);
  node.height = node.width;
  const handle = attachFlyCanvas(node, {
    ignoreInteractionPause: true,
    ignoreIdlePause: true,
    onFirstFrame: () => {
      node.style.background = 'none';
    },
  });
  handle?.setPlaying(true);
  return {
    node,
    drawFor(target) {
      const pixels = resolution(target);
      if (node.width === pixels) return;
      node.width = pixels;
      node.height = pixels;
      handle?.redraw();
    },
    destroy() {
      handle?.detach();
      node.remove();
    },
  };
}
