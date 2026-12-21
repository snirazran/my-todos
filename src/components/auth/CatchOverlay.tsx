import { TONGUE_STROKE, type useFrogTongue } from '@/hooks/useFrogTongue';

export function CatchOverlay({ catchState, flySize = 40 }: { catchState: ReturnType<typeof useFrogTongue>; flySize?: number }) {
  const { grab, vp, worldGroupEl, tonguePathEl, fxGroupEl, tipGroupEl } = catchState;
  if (!grab) return null;
  return (
    <svg
      key={grab.startAt}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-50"
      width={vp.w}
      height={vp.h}
      viewBox={`0 0 ${vp.w} ${vp.h}`}
      preserveAspectRatio="none"
      style={{ width: vp.w, height: vp.h }}
    >
      <defs>
        <linearGradient
          id="welcome-tongue-grad"
          x1="0"
          y1="0"
          x2="0"
          y2="1"
        >
          <stop stopColor="#ff6b6b" />
          <stop offset="1" stopColor="#f43f5e" />
        </linearGradient>
      </defs>
      <g ref={worldGroupEl}>
        <path
          ref={tonguePathEl}
          d="M0 0 L0 0"
          fill="none"
          stroke="url(#welcome-tongue-grad)"
          strokeWidth={TONGUE_STROKE}
          strokeLinecap="round"
        />
        <g ref={fxGroupEl} />
        <g ref={tipGroupEl} style={{ visibility: 'hidden' }}>
          <circle r={10} fill="transparent" />
          <image
            href="/fly.svg"
            x={-flySize / 2}
            y={-flySize / 2}
            width={flySize}
            height={flySize}
          />
        </g>
      </g>
    </svg>
  );
}
