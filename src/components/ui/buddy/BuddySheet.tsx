'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronLeft, Heart, X } from 'lucide-react';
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
import type { FrogEmote } from '@/lib/frogEmotes';
import { canCue, POP } from '@/components/ui/friends/MailFx';
import { MiniEnvelope } from '@/components/ui/friends/StickerEnvelope';
import { playPop } from '@/lib/catchSounds';
import { hapticTick } from '@/lib/haptics';
import { useSheetEntered } from '@/lib/sheetEntered';
import { GoalArt } from './GoalArt';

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
  partner?: Partial<FrogIndices>;
  arrive?: boolean;
  letters?: number;
  cheers?: number;
};

const LETTERS: React.CSSProperties[] = [
  { left: '68%', top: '62%', rotate: '9deg' },
  { left: '15%', top: '61.5%', rotate: '-10deg' },
  { left: '26%', top: '64.5%', rotate: '6deg' },
];

const inviteBuddy: Partial<FrogIndices> = { skin: 2 };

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
  useBuddyPreview(props.partner ?? inviteBuddy, props.open);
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

function PondBuddy({ look, paused, arrive, onLand, cheers = 0, emote = 'celebrate' }: {
  look: Partial<FrogIndices>; paused?: boolean; arrive?: boolean; onLand?: () => void; cheers?: number; emote?: FrogEmote;
}) {
  const reduced = useReducedMotion();
  const entered = useSheetEntered();
  const frog = useRef<FrogHandle>(null);
  useEffect(() => {
    if (cheers) frog.current?.fireEmote(emote);
  }, [cheers, emote]);

  const src = starterImage(look);
  const frame = src ? <StarterFrogFrame src={src} /> : (
    <div className="absolute inset-0">
      <FrogSnapshot width="100%" height="100%" indices={look} visualOffsetY={0} />
    </div>
  );
  if (reduced && !arrive) return frame;
  return (
    <Frog ref={frog} width="100%" height="100%" indices={look} visualOffsetY={0} paused={paused} placeholder={frame}
      arrive={arrive ? 'drop' : undefined} holdArrival={!entered} greet={arrive ? 'love' : undefined} onArrived={onLand} />
  );
}

function Content({
  onBack, onClose, title, subtitle, step, children, footer, covered, busy, bindScroll, indices, partner, arrive, letters, cheers = 0,
}: Props & Pick<BaseSheetRenderProps, 'bindScroll'>) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const reduce = useReducedMotion();
  const [met, setMet] = useState(!arrive);
  const cheered = cheers > 0;
  const solo = letters !== undefined;

  function meet() {
    setMet(true);
    hapticTick();
    if (canCue()) playPop(2);
  }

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
      <div aria-hidden className="pointer-events-none relative aspect-[2.1] max-h-[29dvh] w-full shrink-0 overflow-hidden bg-[#70bbbc] [@media(max-height:620px)]:aspect-[2.65] [@media(max-height:480px)]:hidden">
        {/* Anchor the feet to the two middle lily pads, even when the top is cropped. */}
        <div className={cn('absolute bottom-0 left-1/2 aspect-[1170/2089] w-[83%] -translate-x-1/2', solo ? 'translate-y-[25%]' : 'translate-y-[41%]')}>
          <div className="absolute -left-[157.59%] -top-[0.88%] h-[102%] w-[414.66%] bg-[url('/pond/pond-wide.webp')] bg-[length:100%_auto] bg-no-repeat" />
          {(solo ? [indices] : [indices, partner ?? inviteBuddy]).map((look, i) => look && (
            <div key={i} className={cn('buddy-flow-frog absolute aspect-[8/9] w-[39%] -translate-x-1/2 -translate-y-full', solo ? 'left-1/2 top-[69%] w-[44%]' : i ? 'left-[78%] top-[56%] -scale-x-100' : 'left-[22.8%] top-[56%]')}
              style={{ '--frog-drop-start': '-120%' } as React.CSSProperties}>
              <div className={cn('absolute inset-x-[15%] bottom-[2%] h-[9%] rounded-[50%] bg-[#173b15]/35 blur-[3px] transition-opacity duration-150', i && !met && 'opacity-0')} />
              <PondBuddy key={[look.skin, look.hat, look.body, look.hand_item].join(':')} look={look} paused={covered}
                arrive={!!i && arrive} onLand={meet} cheers={cheers} />
            </div>
          ))}
          {solo ? (
            <AnimatePresence initial={false}>
              {LETTERS.slice(0, letters).map((spot, i) => (
                <motion.span key={i} className="absolute w-[17%]" style={spot} exit={reduce ? { scale: 0 } : { y: '-160%', scale: 0.3, rotate: 40, transition: { duration: 0.34, ease: 'easeIn' } }}>
                  <MiniEnvelope className="w-full drop-shadow-[0_3px_2px_rgba(23,59,21,.35)]" />
                </motion.span>
              ))}
            </AnimatePresence>
          ) : (
            <div className="absolute left-1/2 top-[42%] grid h-[8%] w-[8%] -translate-x-1/2 place-items-center">
              {met && (
                <motion.span className="size-full" initial={arrive && !reduce ? { scale: 0 } : false}
                  animate={{ scale: cheered ? 1.5 : 1 }} transition={POP}>
                  <Heart className="size-full fill-[#ff8187] text-white drop-shadow-sm" strokeWidth={2} />
                </motion.span>
              )}
            </div>
          )}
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

export function GoalSummary({ text, schedule }: { text: string; schedule?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-[#eff7e8] px-3.5 py-3.5 dark:bg-emerald-300/10">
      <GoalArt text={text} />
      <div className="min-w-0">
        <p dir="auto" className="break-words text-[16px] font-bold leading-snug text-[#234626] dark:text-foreground">{text}</p>
        {schedule && <p className="mt-0.5 text-[13px] font-semibold text-[#4f7047] dark:text-emerald-100/80">{schedule}</p>}
      </div>
    </div>
  );
}
