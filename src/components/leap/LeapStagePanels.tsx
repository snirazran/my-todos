'use client';

import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { FlyAmount } from '@/components/ui/FlyAmount';
import { GiftRive } from '@/components/ui/gift-box/GiftBox';
import { tasksWord, leagueArt } from './leapCopy';

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

function StageBar({ ratio }: { ratio: number }) {
  const reduceMotion = useReducedMotion();
  return (
    <div className="mt-2.5 h-3 overflow-hidden rounded-full bg-[color:var(--leap-track)]">
      <motion.div
        initial={reduceMotion ? false : { scaleX: 0 }}
        animate={{ scaleX: clamp01(ratio) }}
        transition={{ duration: reduceMotion ? 0 : 0.4, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
        className="h-full origin-left rounded-full bg-[#ffcf4c] shadow-[inset_0_-3px_0_#df9329]"
      />
    </div>
  );
}

function PanelEyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-[11.5px] font-black uppercase tracking-[0.12em] text-[color:var(--leap-eyebrow)]">{children}</p>
  );
}

function ReceiptRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex min-h-7 items-center justify-between gap-3">
      <span className="text-[14px] font-bold text-[color:var(--leap-ink-muted)]">{label}</span>
      <span className="inline-flex items-center gap-1 text-[15px] font-black tabular-nums text-[color:var(--leap-ink)]">
        {value}
      </span>
    </div>
  );
}

function GiftCount({ count, color, paused }: { count: number; color: number; paused: boolean }) {
  return (
    <>
      <span aria-hidden="true" className="-my-3 aspect-[282/381] h-10 w-auto shrink-0 -translate-y-[6px]">
        <GiftRive className="h-full w-full" color={color} paused={paused} ambient="jump" />
      </span>
      {count}
    </>
  );
}

export function LeapWeekGoal({
  done,
  target,
  goal,
  goalIndex,
  caption,
}: {
  done: number;
  target: number;
  goal: string;
  goalIndex: number;
  caption?: string;
}) {
  return (
    <div>
      <PanelEyebrow>This week</PanelEyebrow>
      <div className="mt-1.5 flex items-center justify-between gap-3">
        <span className="text-[16px] font-black tabular-nums">
          {target > 0 && done <= target ? `${done} of ${target} tasks` : tasksWord(done)}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-black text-[color:var(--leap-ink-muted)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={leagueArt(goalIndex)} alt="" aria-hidden="true" className="h-5 w-8 object-contain" />
          {goal}
        </span>
      </div>
      {target > 0 && <StageBar ratio={done / target} />}
      {caption && <p className="mt-2 text-[12.5px] font-bold text-[color:var(--leap-ink-muted)]">{caption}</p>}
    </div>
  );
}

export function LeapWeekReceipt({
  hops,
  lineAt,
  lineLabel,
  flies,
  gifts,
  giftColor,
  paused,
}: {
  hops: number;
  lineAt: number;
  lineLabel: string;
  flies: number;
  gifts: number;
  giftColor: number;
  paused: boolean;
}) {
  const rewards = flies > 0 || gifts > 0;
  return (
    <div>
      <PanelEyebrow>Last week</PanelEyebrow>
      <div className="mt-1.5">
        <ReceiptRow
          label="Tasks finished"
          value={hops}
        />
      </div>
      {lineAt > 0 && (
        <>
          <StageBar ratio={hops / lineAt} />
          <p className="mt-1.5 text-right text-xs font-semibold text-[color:var(--leap-ink-muted)]">{lineLabel}</p>
        </>
      )}
      {rewards && (
        <div className="mt-3 space-y-1.5 border-t border-[color:var(--leap-divider)] pt-3">
          {flies > 0 && <ReceiptRow label="Flies won" value={<FlyAmount amount={flies} size={15} />} />}
          {gifts > 0 && (
            <ReceiptRow
              label={gifts === 1 ? 'Gift won' : 'Gifts won'}
              value={<GiftCount count={gifts} color={giftColor} paused={paused} />}
            />
          )}
        </div>
      )}
    </div>
  );
}
