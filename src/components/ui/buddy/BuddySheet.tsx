'use client';

import React, { useEffect, useId, useRef } from 'react';
import { ChevronLeft, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { BaseSheet, type BaseSheetRenderProps } from '@/components/ui/BaseSheet';
import { cn } from '@/lib/utils';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { StarterFrogFrame } from '@/components/ui/StarterFrogFrame';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { warmFrogStamps } from '@/lib/frogStampEngine';
import { riveDevicePixelRatio } from '@/lib/riveLoader';
import { STARTER_SKINS } from '@/lib/skins/starterSkins';
import type { FrogIndices } from '@/lib/friends/indices';
import { PondNeighbors } from '@/components/ui/friends/PondNeighbors';
import { FrogShade, LakeBackdrop, LakePads, WIDE_LAKE } from '@/components/ui/friends/Lake';
import { FRONT_PADS, MY_PAD } from '@/components/ui/friends/pondPads';
import { MiniEnvelope } from '@/components/ui/friends/StickerEnvelope';

type Props = {
  open: boolean;
  onClose: () => void;
  onBack?: () => void;
  title: string;
  subtitle?: React.ReactNode;
  step: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  busy?: boolean;
  covered?: boolean;
  zIndex?: number;
  indices?: Partial<FrogIndices>;
  letters: number;
  cheers?: number;
};

const NEAR_PADS = [...FRONT_PADS, MY_PAD];
const LETTERS: React.CSSProperties[] = [
  { left: '68%', top: '62%', rotate: '9deg' },
  { left: '15%', top: '61.5%', rotate: '-10deg' },
  { left: '26%', top: '64.5%', rotate: '6deg' },
];

function starterImage(look: Partial<FrogIndices>) {
  if (look.hat || look.body || look.hand_item) return;
  return STARTER_SKINS.find((skin) => skin.riveIndex === (look.skin ?? 0))?.image;
}

function useBuddyPreview(look: Partial<FrogIndices> | undefined, open: boolean) {
  const { skin, hat, body, hand_item } = look ?? {};
  const resolved = !!look;
  useEffect(() => {
    if (!resolved || open) return;
    const outfit = { skin, hat, body, hand_item };
    const src = starterImage(outfit);
    if (src) {
      const image = new Image();
      image.src = src;
      return;
    }
    // Render the equipped outfit before the sheet opens, while the launcher is visible.
    return warmFrogStamps([outfit], Math.ceil(192 * riveDevicePixelRatio()));
  }, [resolved, open, skin, hat, body, hand_item]);
}

export function BuddySheet(props: Props) {
  useBuddyPreview(props.indices, props.open);
  return (
    <BaseSheet
      open={props.open}
      onOpenChange={(next) => { if (!next && !props.busy) props.onClose(); }}
      hideHandle
      showClose={false}
      zIndex={props.zIndex ?? 1350}
      className="border-0 rounded-t-[30px] sm:max-w-[424px] sm:rounded-[30px]"
      backdropClassName="bg-[#06190f]/60"
    >
      {({ bindScroll }) => <Content {...props} bindScroll={bindScroll} />}
    </BaseSheet>
  );
}

function PondBuddy({ look, paused, cheers = 0 }: { look: Partial<FrogIndices>; paused?: boolean; cheers?: number }) {
  const reduced = useReducedMotion();
  const frog = useRef<FrogHandle>(null);
  useEffect(() => {
    if (cheers) frog.current?.fireEmote('celebrate');
  }, [cheers]);

  const src = starterImage(look);
  const frame = src ? <StarterFrogFrame src={src} /> : (
    <div className="absolute inset-0">
      <FrogSnapshot width="100%" height="100%" indices={look} visualOffsetY={0} />
    </div>
  );
  if (reduced) return frame;
  return (
    <Frog ref={frog} width="100%" height="100%" indices={look} visualOffsetY={0} paused={paused} placeholder={frame} />
  );
}

function Content({
  onBack, onClose, title, subtitle, step, children, footer, covered, busy, bindScroll, indices, letters, cheers,
}: Props & Pick<BaseSheetRenderProps, 'bindScroll'>) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const launcher = document.activeElement;
    return () => {
      if (launcher instanceof HTMLElement && launcher.isConnected) launcher.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (covered) return;
    heading.current?.focus({ preventScroll: true });
    const scroller = heading.current?.closest('[data-buddy-scroll]');
    if (scroller) scroller.scrollTop = 0;
  }, [step, covered]);

  useEffect(() => {
    if (covered) return;
    const keydown = (event: KeyboardEvent) => {
      if (!panel.current) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (!busy) onClose();
      }
      if (event.key !== 'Tab') return;
      const buttons = Array.from(panel.current.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
      const current = buttons.findIndex(button => button === document.activeElement);
      if (current < 0 || (event.shiftKey ? current === 0 : current === buttons.length - 1)) {
        event.preventDefault();
        (event.shiftKey ? buttons.at(-1) : buttons[0])?.focus();
      }
    };
    window.addEventListener('keydown', keydown, true);
    return () => window.removeEventListener('keydown', keydown, true);
  }, [onClose, covered, busy]);

  const control = 'absolute top-3 grid h-10 w-10 place-items-center rounded-full bg-white/95 text-[#214c39] shadow-[0_2px_8px_rgba(22,66,42,0.14)] transition-transform active:scale-95 hover:bg-white';
  return (
    <div
      ref={panel}
      role="dialog"
      aria-modal="true"
      aria-labelledby={id}
      aria-busy={busy}
      inert={covered}
      className="flex max-h-[min(92dvh,calc(100dvh-env(safe-area-inset-top)-10px))] flex-col sm:max-h-[calc(100dvh-48px)] [&_button:focus-visible]:outline [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-[-3px] [&_button:focus-visible]:outline-sky-500"
    >
      <div aria-hidden className="pointer-events-none relative aspect-[2.1] max-h-[29dvh] w-full shrink-0 overflow-hidden bg-[#46d0e3] [container-type:size] [@media(max-height:620px)]:aspect-[2.65] [@media(max-height:480px)]:hidden">
        <LakeBackdrop paused={covered} className={cn(WIDE_LAKE, '[--shore:25cqh]')} />
        <div className="absolute bottom-0 left-1/2 aspect-[1170/2089] w-[72%] -translate-x-1/2 translate-y-[25%]">
          <LakePads pads={NEAR_PADS} />
          <PondNeighbors pads={FRONT_PADS} />
          {indices && (
            <div className="absolute left-1/2 top-[69%] aspect-[8/9] w-[44%] -translate-x-1/2 -translate-y-full">
              <FrogShade />
              <PondBuddy key={[indices.skin, indices.hat, indices.body, indices.hand_item].join(':')} look={indices} paused={covered} cheers={cheers} />
            </div>
          )}
          <AnimatePresence initial={false}>
            {LETTERS.slice(0, letters).map((spot, i) => (
              <motion.span key={i} className="absolute w-[17%]" style={spot} exit={reduce ? { scale: 0 } : { y: '-160%', scale: 0.3, rotate: 40, transition: { duration: 0.34, ease: 'easeIn' } }}>
                <MiniEnvelope className="w-full drop-shadow-[0_3px_2px_rgba(23,59,21,.35)]" />
              </motion.span>
            ))}
          </AnimatePresence>
        </div>
      </div>
      <div className="relative z-10 -mt-4 flex min-h-0 flex-col rounded-t-[24px] bg-card [@media(max-height:480px)]:mt-9">
        <div key={step} ref={bindScroll} data-buddy-scroll className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-3 pt-5 sm:px-6 [@media(max-height:620px)]:py-2">
          <div className="roll-rise-in">
            <h2 id={id} ref={heading} tabIndex={-1} className="text-balance break-words text-center text-[23px] font-bold leading-tight tracking-tight text-[#1d3929] outline-none dark:text-foreground">{title}</h2>
            {subtitle && <div className="mx-auto mt-1.5 max-w-[21rem] text-balance break-words text-center text-[14px] font-medium leading-snug text-foreground/70">{subtitle}</div>}
            <div className="mt-4 [@media(max-height:620px)]:mt-2">{children}</div>
          </div>
        </div>
        <div className={cn('shrink-0 px-5 sm:px-6', footer ? 'pb-[calc(env(safe-area-inset-bottom)+1.4rem)] pt-1' : 'pb-[calc(env(safe-area-inset-bottom)+0.5rem)]')}>{footer}</div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 [&_button]:pointer-events-auto">
        {onBack && <button type="button" className={cn(control, 'left-3')} aria-label="Back" disabled={busy} onClick={onBack}><ChevronLeft strokeWidth={2.6} /></button>}
        <button type="button" className={cn(control, 'right-3')} aria-label="Close" disabled={busy} onClick={onClose}><X size={21} strokeWidth={2.6} /></button>
      </div>
    </div>
  );
}
