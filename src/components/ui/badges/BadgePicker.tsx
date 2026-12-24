'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform, type MotionValue, type PanInfo } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import useSWR, { mutate } from 'swr';
import { AchievementBadge, badgeGrade } from '@/components/quests/AchievementBadge';
import { GUIDES, levelGoal } from '@/components/quests/MilestonesCard';
import {
  MomentArt, MomentCopy, MomentFooter, momentLine, momentPrimary, momentQuiet, MomentStage, useMomentStage,
} from '@/components/ui/friends/MomentStage';
import { focusTrackKey } from '@/components/ui/focus/useFocusTrack';
import { mutateFriendsCaches } from '@/hooks/useFriendsSync';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import { playTick } from '@/lib/catchSounds';
import type { ShownBadge } from '@/lib/friends/badge';
import type { FriendSummary } from '@/lib/friends/indices';
import { launchSticker } from '@/lib/friends/stickerFlight';
import { hapticTick } from '@/lib/haptics';
import { MILESTONE_METRICS, type MilestoneRowView } from '@/lib/quests/milestones';
import { useUIStore } from '@/lib/uiStore';
import { cn } from '@/lib/utils';
import { badgeFlightId } from './BadgeSpot';
import styles from './Badges.module.css';

export type BadgeRow = Pick<MilestoneRowView,
  'trackId' | 'name' | 'metric' | 'claimedLevel' | 'readyLevels' | 'progress' | 'target' | 'targets' | 'repeatEvery'
>;

const SPIN = { type: 'spring', duration: 0.55, bounce: 0.18 } as const;
const DRAG_STEP = 118;

const wrap = (value: number, count: number) => ((value % count) + count) % count;

export function useBadges(active: boolean) {
  const { data, error } = useSWR<{ achievements?: BadgeRow[] | null }>(active ? focusTrackKey() : null, bootstrapFetcher, { revalidateOnFocus: false });
  return { badges: data ? data.achievements ?? null : error ? null : undefined };
}

async function showBadge(badge: ShownBadge | null) {
  const response = await fetch('/api/friends/pond', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ badgeId: badge?.trackId ?? null }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Could not save this. Try again.');
  await mutate<{ me: FriendSummary | null }>(
    (key) => typeof key === 'string' && key.startsWith('/api/friends?'),
    (current) => (current?.me ? { ...current, me: { ...current.me, badge } } : current),
    { revalidate: false },
  );
  mutateFriendsCaches();
}

type Props = {
  badges?: BadgeRow[] | null;
  shownId?: string | null;
  onShown?: (trackId: string | null) => void;
  onClose: () => void;
};

export function BadgePicker(props: Props) {
  return (
    <MomentStage label="Choose the badge friends see" zoom={1.14} onClose={props.onClose}>
      {props.badges?.length ? <BadgeRing {...props} badges={props.badges} /> : <BadgesWaiting failed={props.badges !== undefined} />}
    </MomentStage>
  );
}

function BadgesWaiting({ failed }: { failed: boolean }) {
  const { close } = useMomentStage();
  if (!failed) return <MomentArt><Loader2 role="status" aria-label="Loading your badges" className="size-9 animate-spin text-white/80" /></MomentArt>;
  return <>
    <MomentCopy title="Your badges did not load"><p className={momentLine}>Check your connection and try again.</p></MomentCopy>
    <MomentFooter><button type="button" className={momentPrimary} onClick={close}>Got it</button></MomentFooter>
  </>;
}

function RingBadge({ row, index, count, turn, spread, front, onPick }: {
  row: BadgeRow; index: number; count: number; turn: MotionValue<number>; spread: MotionValue<number>; front: boolean; onPick: () => void;
}) {
  const angle = useTransform(turn, (value) => ((index - value) / count) * Math.PI * 2);
  const depth = useTransform(angle, (value) => (Math.cos(value) + 1) / 2);
  const transform = useTransform(() => {
    const near = depth.get();
    const open = spread.get();
    const x = Math.sin(angle.get()) * 0.47 * open;
    const y = (0.11 - (1 - near) * 0.44) * open;
    return `translate(calc(var(--u) * ${x.toFixed(4)}), calc(var(--u) * ${y.toFixed(4)})) scale(${((0.32 + 0.68 * near ** 1.25) * (0.3 + 0.7 * open)).toFixed(4)})`;
  });
  const zIndex = useTransform(depth, (value) => Math.round(value * 100));
  const opacity = useTransform(() => Math.min(1, spread.get() * 2) * (0.62 + 0.38 * depth.get()));
  return (
    <motion.button type="button" aria-pressed={front} data-badge={row.trackId}
      aria-label={`${row.name}, ${row.claimedLevel ? 'level ' + row.claimedLevel : 'not collected yet'}`}
      onClick={onPick} style={{ transform, zIndex, opacity }}
      className={cn(styles.badge, 'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/80')}>
      <AchievementBadge metric={row.metric} level={row.claimedLevel || 1} className={cn('size-full', !row.claimedLevel && styles.locked)} />
    </motion.button>
  );
}

function BadgeRing({ badges, shownId, onShown }: Omit<Props, 'badges'> & { badges: BadgeRow[] }) {
  const { close, setBusy } = useMomentStage();
  const reduceMotion = useReducedMotion();
  const router = useRouter();
  const startGuide = useUIStore((state) => state.startHintGuide);
  const ring = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const rows = useMemo(() => [...badges].sort((a, b) => b.claimedLevel - a.claimedLevel), [badges]);
  const count = rows.length;
  const start = Math.max(0, rows.findIndex((row) => row.trackId === shownId));
  const turn = useMotionValue(reduceMotion ? start : start - count * 0.75);
  const spread = useMotionValue(reduceMotion ? 1 : 0);
  const [front, setFront] = useState(start);
  const settled = useRef(!!reduceMotion);
  const home = useRef(start);

  useEffect(() => {
    if (reduceMotion) return;
    const opening = [
      animate(spread, 1, { duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }),
      animate(turn, home.current, { duration: 0.95, ease: [0.16, 0.9, 0.24, 1], onComplete: () => { settled.current = true; } }),
    ];
    return () => opening.forEach((run) => run.stop());
  }, [reduceMotion, spread, turn]);

  useMotionValueEvent(turn, 'change', (value) => {
    const next = wrap(Math.round(value), count);
    if (!settled.current || next === front) return;
    setFront(next);
    setError('');
    hapticTick();
    playTick();
  });

  const spinTo = useCallback((target: number) => {
    settled.current = true;
    if (reduceMotion) turn.set(target);
    else animate(turn, target, SPIN);
  }, [reduceMotion, turn]);

  const pick = (index: number) => {
    if (dragged.current || saving) return;
    const now = Math.round(turn.get());
    const away = wrap(index - now, count);
    spinTo(now + (away > count / 2 ? away - count : away));
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (saving || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
      event.preventDefault();
      spinTo(Math.round(turn.get()) + (event.key === 'ArrowRight' ? 1 : -1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [saving, spinTo, turn]);

  const onPan = (_: PointerEvent, info: PanInfo) => {
    if (saving || count < 2) return;
    turn.set(turn.get() - info.delta.x / DRAG_STEP);
  };
  const onPanEnd = (_: PointerEvent, info: PanInfo) => {
    window.setTimeout(() => { dragged.current = false; }, 0);
    if (saving || count < 2) return;
    const throwBy = Math.max(-1, Math.min(1, (info.velocity.x * 0.16) / DRAG_STEP));
    spinTo(Math.round(turn.get() - throwBy));
  };

  const row = rows[Math.min(front, count - 1)];
  const owned = row.claimedLevel > 0;
  const shown = row.trackId === shownId;
  const grade = badgeGrade(row.claimedLevel || 1);
  const { unit } = MILESTONE_METRICS[row.metric];
  const amount = `${row.progress.toLocaleString('en-US')} ${row.progress === 1 ? unit.replace(/s$/, '') : unit}`;

  async function save(next: BadgeRow | null) {
    if (saving) return;
    hapticTick();
    setSaving(true);
    setBusy(true);
    setError('');
    try {
      await showBadge(next && { trackId: next.trackId, name: next.name, metric: next.metric, level: next.claimedLevel });
      onShown?.(next?.trackId ?? null);
      const art = next && ring.current?.querySelector<HTMLElement>(`[data-badge="${CSS.escape(next.trackId)}"]`);
      if (art && !reduceMotion) {
        launchSticker(badgeFlightId(next.trackId), art.getBoundingClientRect());
        art.style.visibility = 'hidden';
      }
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save this. Try again.');
      setSaving(false);
    } finally {
      setBusy(false);
    }
  }

  return <>
    <MomentCopy title={row.name}>
      <p className={momentLine}>{owned ? `${grade.name} · Level ${row.claimedLevel} · ${amount}` : row.readyLevels ? 'Ready to collect' : levelGoal(row, 1)}</p>
    </MomentCopy>
    <MomentArt>
      <span aria-hidden className={cn(styles.halo, '-z-10')} style={{ color: grade.face, opacity: owned ? 1 : 0 }}>
        <svg viewBox="-100 -100 200 200" className={styles.rays}>
          {Array.from({ length: 12 }, (_, i) => <path key={i} d="M0 0L-13-100H13Z" transform={`rotate(${i * 30})`} />)}
        </svg>
      </span>
      <motion.div ref={ring} role="group" aria-label="Your badges" className={styles.ring}
        onPanStart={() => { dragged.current = true; settled.current = true; turn.stop(); }} onPan={onPan} onPanEnd={onPanEnd}>
        {rows.map((item, index) => (
          <RingBadge key={item.trackId} row={item} index={index} count={count} turn={turn} spread={spread}
            front={index === front} onPick={() => pick(index)} />
        ))}
      </motion.div>
    </MomentArt>
    <MomentFooter error={error}>
      {owned ? <>
        <button type="button" disabled={saving} className={momentPrimary} onClick={() => { if (shown) close(); else void save(row); }}>
          {saving && <Loader2 size={20} className="animate-spin" aria-hidden />}
          {shown ? 'Keep this one' : 'Show it on my lily pad'}
        </button>
        <button type="button" disabled={saving} className={momentQuiet} onClick={() => { if (shown) void save(null); else close(); }}>
          {shown ? 'Take it off my lily pad' : 'Not now'}
        </button>
      </> : <>
        {!row.readyLevels && (
          <div className="mb-3 flex items-center gap-3">
            <span aria-hidden className="h-3 flex-1 overflow-hidden rounded-full bg-black/30">
              <span className="block h-full rounded-full bg-[#a4dc5c]" style={{ width: `${Math.max(3, Math.min(100, (row.progress / Math.max(1, row.target)) * 100))}%` }} />
            </span>
            <span className="text-[17px] font-black tabular-nums">{row.progress}/{row.target}</span>
          </div>
        )}
        <button type="button" className={momentPrimary} onClick={() => {
          hapticTick();
          close();
          if (row.readyLevels) router.push('/quests#achievements');
          else startGuide(GUIDES[row.metric]);
        }}>
          {row.readyLevels ? 'Collect it' : 'Show me how'}
        </button>
      </>}
    </MomentFooter>
  </>;
}
