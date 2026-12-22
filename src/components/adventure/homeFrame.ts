export type HomeFrame = {
  frog: HTMLCanvasElement;
  frogBox: DOMRect;
  room: HTMLCanvasElement | null;
  roomBox: DOMRect | null;
};

function copyCanvas(source: HTMLCanvasElement | null) {
  if (!source || !source.width || !source.height) return null;
  const copy = document.createElement('canvas');
  copy.width = source.width;
  copy.height = source.height;
  copy.getContext('2d')?.drawImage(source, 0, 0);
  copy.style.cssText = 'display:block;width:100%;height:100%';
  return copy;
}

export function captureHomeFrame(): HomeFrame | null {
  const frogBox = document.querySelector('[data-fly-hero-frog][data-room-frog]');
  const frog = copyCanvas(frogBox?.querySelector('canvas') ?? null);
  if (!frogBox || !frog) return null;
  const roomCanvas = document.querySelector<HTMLCanvasElement>('[data-fly-page-bg] > canvas');
  return {
    frog,
    frogBox: frogBox.getBoundingClientRect(),
    room: copyCanvas(roomCanvas),
    roomBox: roomCanvas?.getBoundingClientRect() ?? null,
  };
}
