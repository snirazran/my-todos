import { STARTER_SKINS } from '@/lib/skins/starterSkins';

export const FROG_ARTBOARD = { width: 128, height: 144 } as const;

const GREEN_ART = { left: 17.1, top: 49.7, width: 94.7 };
const TINTED_ART = { left: 16.2, top: 47.9, width: 95.7 };

/** Position the cropped starter art at the same scale and anchor as Rive's idle pose. */
export function StarterFrogFrame({ src = STARTER_SKINS[0].image }: { src?: string }) {
  const art = src === STARTER_SKINS[0].image ? GREEN_ART : TINTED_ART;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      aria-hidden
      draggable={false}
      style={{
        position: 'absolute',
        left: `${100 * art.left / FROG_ARTBOARD.width}%`,
        top: `${100 * art.top / FROG_ARTBOARD.height}%`,
        width: `${100 * art.width / FROG_ARTBOARD.width}%`,
        height: 'auto',
        pointerEvents: 'none',
      }}
    />
  );
}
