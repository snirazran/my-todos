'use client';

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { BuddyFrogFace } from '@/components/ui/BuddyBadge';
import Frog from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { Burst, canCue, Glow } from '@/components/ui/friends/MailFx';
import moment from '@/components/ui/friends/Moment.module.css';
import {
  MomentArt, MomentCopy, MomentFooter, momentLine, momentPrimary, momentQuiet, MomentStage, useMomentStage,
} from '@/components/ui/friends/MomentStage';
import { playCelebrate, playPop } from '@/lib/catchSounds';
import type { FriendSummary } from '@/lib/friends/indices';
import { wearMemory } from '@/lib/friends/memoryAlbum';
import { keepsakeName, type Keepsake, type KeepsakeId } from '@/lib/friends/social';
import { hapticSuccess, hapticTick } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { memoryAction, type MemoryAction } from './MemoryAlbum';
import { MemoryArt } from './MemoryArt';
import styles from './Memories.module.css';

export type MemoryView = Pick<Keepsake, 'id' | 'earnedAt' | 'partnerName'> & Partial<Keepsake>;

type Props = {
  memory: MemoryView;
  partner?: FriendSummary;
  worn?: boolean;
  fresh?: boolean;
  more?: number;
  onAlbum?: () => void;
  onWorn?: (id: KeepsakeId | null) => void;
  onAction?: (action: MemoryAction) => void;
  onClose: () => void;
};

const dateLabel = (date: string) =>
  new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export function MemoryMoment(props: Props) {
  const { memory, partner, onClose } = props;
  const together = !!memory.earnedAt && !!partner;
  return (
    <MomentStage label={keepsakeName(memory.id)} zoom={1.14} frogSize={together ? 0.8 : 1} frogAt={together ? 'left' : 'center'} without={together ? partner.userId : undefined} onClose={onClose}>
      <MemorySteps {...props} />
    </MomentStage>
  );
}

function MemorySteps({ memory, partner, worn, fresh, more = 0, onAlbum, onWorn, onAction }: Props) {
  const { cheer, close, setBusy, leaving } = useMomentStage();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const owned = !!memory.earnedAt;
  const name = keepsakeName(memory.id);
  const action = memory.kind && onAction ? memoryAction({ kind: memory.kind, progress: memory.progress ?? 0 }) : null;

  useEffect(() => {
    if (!fresh) return;
    const timer = window.setTimeout(() => {
      hapticSuccess();
      if (canCue()) playCelebrate();
      cheer('celebrate');
    }, 260);
    return () => window.clearTimeout(timer);
  }, [fresh, cheer]);

  async function wear(id: KeepsakeId | null) {
    if (saving) return;
    hapticTick();
    setSaving(true);
    setBusy(true);
    setError('');
    try {
      await wearMemory(id);
      if (id) playPop(2);
      onWorn?.(id);
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save this. Try again.');
    } finally {
      setSaving(false);
      setBusy(false);
    }
  }

  return (
    <>
      <MomentCopy title={fresh ? 'A new memory!' : name}>
        {fresh && <p className="mt-1 text-[21px] font-black leading-tight text-[#cdf49a]">{name}</p>}
        {!owned && memory.description && <p className={momentLine}>{memory.description}</p>}
        {owned && (
          <div className={cn(momentLine, 'flex-wrap')}>
            {partner && <BuddyFrogFace indices={partner.indices} size={26} className="bg-[#d9efcf]" />}
            {memory.partnerName ? <span>With <bdi>{memory.partnerName}</bdi></span> : <span>With your friends</span>}
            <span aria-hidden>·</span>
            <time dateTime={memory.earnedAt!}>{dateLabel(memory.earnedAt!)}</time>
          </div>
        )}
      </MomentCopy>
      <MomentArt>
        {owned && <Glow />}
        <span className={cn(fresh ? moment.deliver : moment.pop, 'block size-[calc(var(--u)*.86)]')}>
          <span className={cn('block size-full', owned && moment.float)}>
            <MemoryArt id={memory.id} faded={!owned} className={cn('size-full', !owned && 'opacity-80')} />
          </span>
        </span>
        {fresh && <Burst />}
      </MomentArt>
      {owned && partner && (
        <div aria-hidden className={styles.pal}>
          <span className="absolute inset-x-[17%] top-[74%] h-[9%] rounded-[50%] bg-[#173b15]/40 blur-[3px]" />
          <Frog width="100%" height="100%" indices={partner.indices} visualOffsetY={0} paused={leaving}
            placeholder={<div className="absolute inset-0"><FrogSnapshot width="100%" height="100%" indices={partner.indices} visualOffsetY={0} /></div>} />
        </div>
      )}
      <MomentFooter error={error}>
        {owned ? <>
          <button type="button" disabled={saving} className={momentPrimary} onClick={() => void wear(worn ? null : memory.id)}>
            {saving && <Loader2 size={20} className="animate-spin" aria-hidden />}
            {worn ? 'Take it off my lily pad' : 'Put it on my lily pad'}
          </button>
          <button type="button" disabled={saving} className={momentQuiet} onClick={() => { if (more) onAlbum?.(); close(); }}>
            {more ? `See all ${more + 1} new memories` : fresh ? 'Keep it in my album' : 'Done'}
          </button>
        </> : <>
          {memory.required && (
            <div className="mb-3 flex items-center gap-3">
              <span aria-hidden className="h-3 flex-1 overflow-hidden rounded-full bg-black/30">
                <span className="block h-full rounded-full bg-[#a4dc5c]" style={{ width: `${Math.max(3, ((memory.progress ?? 0) / memory.required) * 100)}%` }} />
              </span>
              <span className="text-[17px] font-black tabular-nums">{memory.progress ?? 0}/{memory.required}</span>
            </div>
          )}
          <button type="button" className={momentPrimary} onClick={() => { hapticTick(); if (action) onAction?.(action.to); else close(); }}>
            {action?.label ?? 'Got it'}
          </button>
        </>}
      </MomentFooter>
    </>
  );
}
