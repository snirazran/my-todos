'use client';

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { FriendFocusScene } from '@/components/ui/FriendFocusScene';
import { RoomScene } from '@/components/room/RoomScene';
import { PinnedSticker } from './PondSticker';
import { PlusFirefly } from './PlusFirefly';
import { cn } from '@/lib/utils';
import { DEFAULT_ROOM_LOOK } from '@/lib/room/catalog';
import { roomSafeTop, type roomBannerMetrics } from '@/lib/room/geometry';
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
  const { metrics, guest } = room;
  const safeTop = roomSafeTop(metrics);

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
        <div className="pointer-events-none absolute z-[6]" style={{
          left: guest.left, top: `calc(${safeTop} + ${guest.top}px)`,
          width: guest.width, height: guest.height,
        }}>
          {(landed || reduceMotion) && (
            <span className={cn('absolute left-[10%] h-[9%] w-[80%] bg-[radial-gradient(closest-side,rgba(20,45,45,.42),rgba(20,45,45,.26)_55%,transparent)] transition-opacity duration-200',
              visited || reduceMotion ? 'opacity-100' : 'opacity-0')} style={{ top: guest.floor - guest.height * 0.05 }} />
          )}
          {reduceMotion ? (
            <FrogSnapshot width={guest.width} height={guest.height} visualOffsetY={0} indices={myIndices} />
          ) : landed && (
            <Frog ref={myRef} width={guest.width} height={guest.height} visualOffsetY={0}
              indices={myIndices} paused={covered} arrive="hop" onArrived={() => setVisited(true)} />
          )}
        </div>
      )}
      <div ref={boxRef} className="pointer-events-none absolute z-[5]" style={{
        left: room.frogLeft, top: `calc(${safeTop} + ${metrics.frogTop}px)`,
        width: metrics.frogWidth, height: metrics.frogHeight,
      }}>
        {reduceMotion ? (
          <FrogSnapshot width={metrics.frogWidth} height={metrics.frogHeight} visualOffsetY={0} indices={entry.indices} />
        ) : entered && (
          <Frog ref={friendRef} width={metrics.frogWidth} height={metrics.frogHeight} visualOffsetY={0}
            indices={entry.indices} mouthOpen={mouthOpen} paused={covered} onDressed={onReady}
            mouthOffset="auto" arrive="drop" onArrived={() => setLanded(true)} />
        )}
        {entry.premium && landed && !reduceMotion && (
          <PlusFirefly frogRef={friendRef} width={metrics.frogWidth} roof={0.85} paused={covered}
            left={-room.frogLeft} right={metrics.frogWidth * 2} />
        )}
        <PinnedSticker pin={entry.stickerPin} size={62} />
      </div>
    </>
  );
}
