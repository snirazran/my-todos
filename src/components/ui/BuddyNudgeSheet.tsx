'use client';

import { Icon } from '@/components/ui/Icon';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useNudge } from '@/hooks/useNudge';
import { useBuddyBonusFlies, useHasBuddy } from '@/hooks/useBuddyState';
import { BaseSheet } from '@/components/ui/BaseSheet';
import { BuddyStartFlow } from '@/components/ui/BuddyStartFlow';
import Frog from '@/components/ui/frog';
import Fly from '@/components/ui/fly';
import type { FriendSummary } from '@/lib/friends/indices';

const BUDDY = '#447d3f';

type WardrobeIndices = Partial<
  Record<'skin' | 'hat' | 'body' | 'hand_item', number>
>;

export function BuddyNudgeSheet({
  friends,
  indices,
  ready,
}: {
  friends: FriendSummary[];
  indices?: WardrobeIndices;
  ready: boolean;
}) {
  const hasBuddy = useHasBuddy();
  const { show, dismiss, engage } = useNudge('friends_buddy', {
    enabled: ready && friends.length > 0 && hasBuddy === false,
    delayMs: 600,
  });
  const [open, setOpen] = useState(false);
  const [flowOpen, setFlowOpen] = useState(false);
  const bonusFlies = useBuddyBonusFlies();

  useEffect(() => {
    if (show) setOpen(true);
  }, [show]);

  const closeSheet = (dismissed: boolean) => {
    setOpen(false);
    if (dismissed) dismiss();
    else engage();
  };

  return (
    <>
      <BaseSheet
        open={open && !flowOpen}
        onOpenChange={(v) => !v && closeSheet(true)}
        closeAriaLabel="Not now"
        className="sm:max-w-md"
      >
        {({ entered, bindScroll }) => (
          <div
            ref={bindScroll}
            className="flex max-h-[calc(100dvh-env(safe-area-inset-top)-0.5rem)] flex-col overflow-y-auto overscroll-contain px-6 pb-[calc(env(safe-area-inset-bottom)+1.75rem)] pt-9 text-center sm:max-h-[calc(100dvh-3rem)]"
          >
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 h-36"
              style={{
                background: `radial-gradient(120% 90% at 50% 0%, ${BUDDY}26 0%, transparent 70%)`,
              }}
            />
            <div className="relative mx-auto mb-3 h-24 w-40">
              {entered && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.25 }}
                  className="relative flex h-full w-full items-end justify-center"
                >
                  <div className="relative z-10 translate-x-4">
                    <Frog width={132} height={118} indices={indices} paused arrive="pop" />
                  </div>
                  <div className="relative z-0 -ml-10 -translate-x-2 scale-90">
                    <Frog width={132} height={118} paused arrive="pop" arriveDelay={140} />
                  </div>
                  <span className="absolute -top-1 left-1/2 -translate-x-1/2">
                    <Fly size={30} y={-3} paused />
                  </span>
                </motion.div>
              )}
            </div>

            <h2 className="text-2xl font-black tracking-tight text-foreground">
              Share a goal with a friend
            </h2>
            <p className="mx-auto mt-1.5 max-w-xs text-[15px] font-medium text-muted-foreground">
              Pick one thing you both repeat. Every day you both finish it,
              you each catch {bonusFlies} bonus flies — and your shared streak
              grows.
            </p>

            <button
              type="button"
              onClick={() => setFlowOpen(true)}
              className="mt-6 flex h-14 w-full items-center justify-center rounded-2xl bg-[#447d3f] text-lg font-black tracking-tight text-white shadow-[0_5px_0_#2c511a] transition-all active:translate-y-0.5 active:shadow-none"
            >
              <Icon name="buddyUp" className="mr-2 h-7 w-8 shrink-0" />
              Find a buddy
            </button>
            <button
              type="button"
              onClick={() => closeSheet(true)}
              className="mt-2 h-11 w-full rounded-2xl text-base font-black tracking-tight text-muted-foreground transition-colors hover:text-foreground"
            >
              Not now
            </button>
          </div>
        )}
      </BaseSheet>

      <BuddyStartFlow
        open={flowOpen}
        onClose={() => {
          setFlowOpen(false);
          closeSheet(false);
        }}
        friends={friends}
        indices={indices}
        source="friends_sheet"
      />
    </>
  );
}
