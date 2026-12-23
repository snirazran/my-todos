'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { BuddyFrogFace } from '@/components/ui/BuddyBadge';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { STAGE_BACKDROP, STAGE_WINDOW } from '@/components/ui/stageWindow';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import type { FrogIndices } from '@/lib/friends/indices';
import type { FrogEmote } from '@/lib/frogEmotes';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { cn } from '@/lib/utils';
import { dialogKeys } from './GiftKit';
import styles from './Moment.module.css';
import { PondNeighbors } from './PondNeighbors';

const LEAVE_MS = 260;

export type FrogSpot = 'left' | 'center' | 'away';

type Stage = {
  cheer: (emote: FrogEmote) => void;
  close: () => void;
  setBusy: (busy: boolean) => void;
  setFrog: (spot: FrogSpot) => void;
  beforeLeave: RefObject<(() => void) | null>;
  leaving: boolean;
};

const StageContext = createContext<Stage | null>(null);

export function useMomentStage() {
  const stage = useContext(StageContext);
  if (!stage) throw new Error('useMomentStage needs a MomentStage.');
  return stage;
}

export const momentPrimary = 'flex min-h-[54px] w-full touch-manipulation items-center justify-center gap-2 rounded-2xl bg-[#a4dc5c] px-4 text-[17px] font-black text-[#1d3f18] shadow-[0_4px_0_#5f9a35] transition-transform duration-150 motion-safe:active:translate-y-[3px] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1d4a3c]';
export const momentQuiet = 'min-h-11 w-full touch-manipulation rounded-xl px-3 text-[15px] font-bold text-white/85 hover:text-white disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';

const FROG_SPOT: Record<FrogSpot, CSSProperties> = {
  left: { transform: 'translateX(calc(var(--frog) * -.36))' },
  center: { transform: 'none' },
  away: { transform: 'translateY(24px)', opacity: 0 },
};

export function MomentStage({ label, zoom = 1, frogSize = 1, frogAt = 'center', without, onClose, children }: {
  label: string; zoom?: number; frogSize?: number; frogAt?: FrogSpot; without?: string; onClose: () => void; children: ReactNode;
}) {
  const { resolvedIndices } = useWardrobeIndices(true);
  const frog = useRef<FrogHandle>(null);
  const beforeLeave = useRef<(() => void) | null>(null);
  const [busy, setBusy] = useState(false);
  const [spot, setFrog] = useState(frogAt);
  const [leaving, setLeaving] = useState(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useRegisterOpenSheet(!leaving);

  useEffect(() => {
    const trigger = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => onCloseRef.current(), LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  const cheer = useCallback((emote: FrogEmote) => void frog.current?.fireEmote(emote), []);
  const close = useCallback(() => {
    beforeLeave.current?.();
    beforeLeave.current = null;
    setLeaving(true);
  }, []);
  const stage = useMemo(() => ({ cheer, close, setBusy, setFrog, beforeLeave, leaving }), [cheer, close, leaving]);

  return createPortal(
    <StageContext.Provider value={stage}>
      <div className={cn(styles.enter, leaving && styles.leave, STAGE_BACKDROP, 'fixed inset-0 z-[1700]', leaving && 'pointer-events-none')}
        onClick={event => { if (event.target === event.currentTarget && !busy) close(); }}>
        <div role="dialog" aria-modal="true" aria-label={label} aria-busy={busy}
          onKeyDown={event => dialogKeys(event, !!busy, close)}
          style={{ '--zoom': zoom, '--frog-size': frogSize } as CSSProperties}
          className={cn(styles.stage, STAGE_WINDOW, 'absolute inset-0 select-none overflow-hidden bg-[#1c5a52] text-white')}>
          <div aria-hidden className={styles.scene}>
            <div className="absolute -left-[157.59%] -top-[0.88%] h-[102%] w-[414.66%] bg-[url('/pond/pond-wide.webp')] bg-[length:100%_auto] bg-no-repeat" />
            <PondNeighbors without={without} />
          </div>
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(130%_62%_at_50%_52%,rgba(6,48,42,.18)_0%,rgba(5,38,36,.62)_62%,rgba(4,30,30,.82)_100%)]" />
          <div aria-hidden className={cn('absolute left-1/2 z-[16] aspect-[8/9] ease-[cubic-bezier(.3,.7,.3,1)] motion-safe:transition-[opacity,transform]', spot === 'away' ? 'pointer-events-none duration-200' : 'duration-500')}
            style={{ ...FROG_SPOT[spot], height: 'var(--frog)', top: 'calc(var(--pad) - var(--frog) * .79)', marginLeft: 'calc(var(--frog) * -.4444)' }}>
            <span className="absolute inset-x-[17%] top-[74%] h-[9%] rounded-[50%] bg-[#173b15]/40 blur-[3px]" />
            <Frog ref={frog} width="100%" height="100%" indices={resolvedIndices} visualOffsetY={0} paused={spot === 'away' || leaving}
              placeholder={<div className="absolute inset-0"><FrogSnapshot width="100%" height="100%" indices={resolvedIndices} visualOffsetY={0} /></div>} />
          </div>
          {children}
          <button type="button" aria-label="Close" disabled={busy} onClick={close}
            className="absolute right-4 top-[calc(env(safe-area-inset-top)+14px)] z-40 grid size-11 touch-manipulation place-items-center rounded-full bg-black/25 text-white transition-transform hover:bg-black/35 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
            <X size={22} strokeWidth={2.8} />
          </button>
        </div>
      </div>
    </StageContext.Provider>,
    document.body,
  );
}

const focusHeading = (heading: HTMLHeadingElement | null) => heading?.focus({ preventScroll: true });

export function MomentCopy({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div key={title} className={cn(styles.rise, 'absolute inset-x-0 top-0 z-20 mx-auto flex max-w-[440px] flex-col items-center px-6 pt-[calc(env(safe-area-inset-top)+clamp(56px,8.4cqh,84px))] text-center')}>
      <h2 tabIndex={-1} ref={focusHeading} className="line-clamp-2 text-balance break-words text-[28px] font-black leading-[1.1] tracking-tight outline-none [text-shadow:0_2px_12px_rgba(3,28,26,.55)] short:text-[24px] narrow:text-[24px]">{title}</h2>
      {children}
    </div>
  );
}

export const momentLine = 'mt-1.5 flex items-center justify-center gap-1.5 text-balance text-[16px] font-bold leading-snug text-white/90 [text-shadow:0_1px_8px_rgba(3,28,26,.6)] short:text-[14px]';

export function FriendNote({ from, indices, note }: { from: string; indices?: FrogIndices; note?: string }) {
  if (!note) return <p className={momentLine}>From {from}</p>;
  return (
    <div className="mt-3 flex max-w-full items-center gap-2 short:mt-2">
      {indices && <BuddyFrogFace indices={indices} size={44} className="shrink-0 bg-[#d9efcf] ring-2 ring-white" />}
      <p className="relative min-w-0 rounded-2xl rounded-bl-md bg-white px-3.5 py-2 text-left text-[15px] font-black leading-tight text-[#24452a] shadow-[0_3px_0_rgba(3,28,26,.25)]">
        {note}
        <span className="block text-[12px] font-bold text-[#24452a]/65">{from}</span>
      </p>
    </div>
  );
}

export function MomentArt({ children }: { children: ReactNode }) {
  return <div className={cn(styles.art, 'z-[15]')}><div className="relative isolate grid size-full place-items-center">{children}</div></div>;
}

export function MomentFooter({ error, children }: { error?: string; children: ReactNode }) {
  return (
    <div className="absolute inset-x-0 bottom-0 z-30 mx-auto flex min-h-[calc(env(safe-area-inset-bottom)+119px)] max-w-[400px] flex-col gap-1 px-5 pb-[calc(env(safe-area-inset-bottom)+16px)]">
      {error && <p role="alert" className="mb-2 rounded-xl bg-white px-3 py-2 text-center text-sm font-bold text-[#b3261e]">{error}</p>}
      {children}
    </div>
  );
}
