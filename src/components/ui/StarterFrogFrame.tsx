import { STARTER_SKINS } from '@/lib/skins/starterSkins';

export const FROG_ARTBOARD = { width: 128, height: 144 } as const;

/** Position the cropped starter art at the same scale and anchor as Rive's idle pose. */
export function StarterFrogFrame({ src = STARTER_SKINS[0].image }: { src?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      aria-hidden
      draggable={false}
      style={{
        position: 'absolute',
        left: `${100 * 17.1 / FROG_ARTBOARD.width}%`,
        top: `${100 * 50.1 / FROG_ARTBOARD.height}%`,
        width: `${100 * 94.6 / FROG_ARTBOARD.width}%`,
        height: 'auto',
        pointerEvents: 'none',
      }}
    />
  );
}
