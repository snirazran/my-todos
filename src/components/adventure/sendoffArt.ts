export const SENDOFF_ART = {
  view: '/lake/wide.webp',
  near: '/lake/cloud-1.webp',
  far: '/lake/cloud-3.webp',
};

let warmed: HTMLImageElement[] | null = null;

export function warmSendoffArt() {
  warmed ??= Object.values(SENDOFF_ART).map((src) => {
    const image = new Image();
    image.src = src;
    void image.decode?.().catch(() => undefined);
    return image;
  });
}
