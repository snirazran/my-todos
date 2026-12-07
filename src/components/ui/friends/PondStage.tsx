import React from 'react';

export const SCENE_SRC = '/pond/pond-scene.webp';
export const SCENE_RATIO = 2089 / 1170;
export const GRASS = '#386830';
const WIDE_SRC = '/pond/pond-wide.webp';
const WIDE = { width: 3168, sceneLeft: 1204, sceneTop: 12, sceneWidth: 764 };

export const POND_OVERLAY_BOTTOM =
  'absolute inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom)+14px)] z-30 mx-auto flex w-full max-w-[440px] flex-col items-center gap-3.5 px-4 md:bottom-7';

export function PondStage({ boxRef, scene, children }: {
  boxRef?: React.Ref<HTMLDivElement>;
  scene?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div
      className="pond-scene relative h-full w-full overflow-hidden [--pw:100vw] md:[--pw:min(520px,calc((100dvh_-_var(--ui))_/_0.87))] [--top-max:0px] [--ui:268px] md:[--top-max:64px] md:[--ui:200px]"
      style={{ background: GRASS }}
    >
      <div
        ref={boxRef}
        className="absolute left-1/2 w-[var(--pw)] -translate-x-1/2"
        style={{
          height: `calc(var(--pw) * ${SCENE_RATIO})`,
          top: `clamp(calc(var(--pw) * -0.5), calc(100dvh - var(--pw) * 1.27 - var(--ui)), var(--top-max))`,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          aria-hidden
          alt=""
          src={WIDE_SRC}
          loading="lazy"
          draggable={false}
          className="pointer-events-none absolute hidden h-auto max-w-none select-none md:block"
          style={{
            left: `${(-WIDE.sceneLeft / WIDE.sceneWidth) * 100}%`,
            top: `calc(var(--pw) * ${-WIDE.sceneTop / WIDE.sceneWidth})`,
            width: `${(WIDE.width / WIDE.sceneWidth) * 100}%`,
          }}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={SCENE_SRC}
          alt=""
          aria-hidden
          draggable={false}
          fetchPriority="high"
          className="pointer-events-none absolute inset-0 h-full w-full select-none [mask-image:linear-gradient(to_bottom,#000_96%,transparent_100%)] md:[mask-image:linear-gradient(to_right,transparent,#000_7%,#000_93%,transparent)]"
        />
        {scene}
      </div>
      {children}
    </div>
  );
}
