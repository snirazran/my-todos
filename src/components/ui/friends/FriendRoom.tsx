'use client';

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { FriendFocusScene } from '@/components/ui/FriendFocusScene';
import { PremiumFrogAura } from '@/components/ui/PremiumFrogAura';
import { RoomScene } from '@/components/room/RoomScene';
import { PinnedSticker } from './PondSticker';
import { useRoomLampOn, useRoomNight } from '@/hooks/useRoom';
import { cn } from '@/lib/utils';
import { DEFAULT_ROOM_LOOK } from '@/lib/room/catalog';
import type { roomBannerMetrics } from '@/lib/room/geometry';
import type { FriendSummary } from '@/lib/friends/indices';

type FrogIndices = FriendSummary['indices'];

export function FriendRoom({ entry, room, myIndices, entered, covered, onReady }: {
  entry: FriendSummary;
  room: ReturnType<typeof roomBannerMetrics>;
  myIndices?: FrogIndices;
  entered: boolean;
  covered: boolean;
  onReady: () => void;
}) {
  const friendRef = useRef<FrogHandle | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const myRef = useRef<FrogHandle | null>(null);
  const [mouthOpen, setMouthOpen] = useState(false);
  const [landed, setLanded] = useState(false);
  const [visited, setVisited] = useState(false);
  const reduceMotion = useReducedMotion();
  const dark = !useRoomLampOn();
  const night = useRoomNight();
  const { metrics, guest, guestPad } = room;

  useEffect(() => {
    if (!visited) return;
    const timer = window.setTimeout(() => {
      friendRef.current?.fireEmote('love');
      myRef.current?.fireEmote('love');
    }, 250);
    return () => window.clearTimeout(timer);
  }, [visited]);

  return (
    <>
      <div className="absolute inset-0 z-0 overflow-hidden">
        <RoomScene metrics={metrics} centerX={room.centerX} look={entry.roomLook ?? DEFAULT_ROOM_LOOK} safeTop
          active={entered && !covered} className="absolute inset-0" />
      </div>
      {landed && !reduceMotion && (
        <FriendFocusScene frogRef={friendRef} frogBoxRef={boxRef}
          active={entered && !covered && !!entry.focusing} onGrabActive={setMouthOpen} />
      )}
      {myIndices && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/room/guest-pad.webp" alt="" draggable={false}
          className={cn('pointer-events-none absolute z-[4] max-w-none', night && dark && 'brightness-[.66]')}
          style={{
            left: guestPad.left, top: `calc(env(safe-area-inset-top) + ${guestPad.top}px)`,
            width: guestPad.width, height: guestPad.height,
          }} />
      )}
      {myIndices && (
        <div className="pointer-events-none absolute z-[6]" style={{
          left: guest.left, top: `calc(env(safe-area-inset-top) + ${guest.top}px)`,
          width: guest.width, height: guest.height,
        }}>
          {reduceMotion ? (
            <FrogSnapshot width={guest.width} height={guest.height} visualOffsetY={0} indices={myIndices} />
          ) : landed && (
            <Frog ref={myRef} width={guest.width} height={guest.height} visualOffsetY={0}
              indices={myIndices} paused={covered} arrive="hop" onArrived={() => setVisited(true)} />
          )}
        </div>
      )}
      <div ref={boxRef} className="pointer-events-none absolute z-[5]" style={{
        left: room.frogLeft, top: `calc(env(safe-area-inset-top) + ${metrics.frogTop}px)`,
        width: metrics.frogWidth, height: metrics.frogHeight,
      }}>
        {reduceMotion ? (
          <FrogSnapshot width={metrics.frogWidth} height={metrics.frogHeight} visualOffsetY={0} indices={entry.indices} />
        ) : entered && (
          <Frog ref={friendRef} width={metrics.frogWidth} height={metrics.frogHeight} visualOffsetY={0}
            indices={entry.indices} mouthOpen={mouthOpen} paused={covered} onDressed={onReady}
            arrive="drop" onArrived={() => setLanded(true)} />
        )}
        {landed && !reduceMotion && <PremiumFrogAura show={!!entry.premium} alwaysPlay />}
        <PinnedSticker pin={entry.stickerPin} size={62} />
      </div>
    </>
  );
}
