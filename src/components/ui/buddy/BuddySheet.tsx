'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronLeft, Heart, X } from 'lucide-react';
import { motion, useAnimationControls, useReducedMotion } from 'framer-motion';
import { BaseSheet, type BaseSheetRenderProps } from '@/components/ui/BaseSheet';
import { cn } from '@/lib/utils';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { StarterFrogFrame } from '@/components/ui/StarterFrogFrame';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { warmFrogStamps } from '@/lib/frogStampEngine';
import { riveDevicePixelRatio } from '@/lib/riveLoader';
import { STARTER_SKINS } from '@/lib/skins/starterSkins';
import type { FrogIndices } from '@/lib/friends/indices';
import { Burst, canCue, POP, RisingHearts } from '@/components/ui/friends/MailFx';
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
  cheers?: number;
};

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

const ARRIVE_S = 0.92;
const LAND_AT = 0.86;

function PondBuddy({ look, paused, arrive, onLand, cheers = 0, nudges = 0 }: {
  look: Partial<FrogIndices>; paused?: boolean; arrive?: boolean; onLand?: () => void; cheers?: number; nudges?: number;
}) {
  const reduced = useReducedMotion();
  const entered = useSheetEntered();
  const frog = useRef<FrogHandle>(null);
  const hop = useAnimationControls();
  const landed = useRef(onLand);
  landed.current = onLand;

  useEffect(() => {
    if (!arrive || !entered) return;
    if (reduced) {
      landed.current?.();
      return;
    }
    const times = [0, 0.2, 0.4, 0.48, 0.67, LAND_AT, 1];
    const arc = ['easeOut', 'easeIn', 'linear', 'easeOut', 'easeIn', 'easeOut'] as const;
    void hop.start({
      x: ['-150%', '-112%', '-74%', '-74%', '-37%', '0%', '0%'],
      y: ['0%', '-26%', '0%', '0%', '-34%', '0%', '0%'],
      scaleY: [1, 1.08, 0.84, 0.84, 1.1, 0.78, 1],
      transition: {
        x: { duration: ARRIVE_S, times, ease: 'linear' },
        default: { duration: ARRIVE_S, times, ease: [...arc] },
      },
    });
    const timer = window.setTimeout(() => landed.current?.(), ARRIVE_S * LAND_AT * 1000);
    return () => window.clearTimeout(timer);
  }, [arrive, entered, reduced, hop]);

  useEffect(() => {
    if (!nudges || reduced) return;
    void hop.start({ y: ['0%', '-10%', '0%'], scaleY: [0.94, 1.05, 1], transition: { duration: 0.34, ease: ['easeOut', 'easeIn'] } });
  }, [nudges, reduced, hop]);

  useEffect(() => {
    if (!cheers || reduced) return;
    frog.current?.fireEmote('celebrate');
    void hop.start({
      y: ['0%', '-24%', '0%', '-13%', '0%'], scaleY: [0.84, 1.08, 0.86, 1.04, 1], scaleX: [1.1, 0.95, 1.08, 0.98, 1],
      transition: { duration: 0.86, times: [0, 0.26, 0.52, 0.76, 1], ease: ['easeOut', 'easeIn', 'easeOut', 'easeIn'] },
    });
  }, [cheers, reduced, hop]);

  const src = starterImage(look);
  const frame = src ? <StarterFrogFrame src={src} /> : (
    <div className="absolute inset-0">
      <FrogSnapshot width="100%" height="100%" indices={look} visualOffsetY={0} />
    </div>
  );
  if (reduced) return frame;
  return (
    <motion.div className="relative size-full" initial={arrive ? { x: '-150%' } : false} animate={hop} style={{ transformOrigin: '50% 100%' }}>
      <Frog ref={frog} width="100%" height="100%" indices={look} visualOffsetY={0} paused={paused} placeholder={frame} />
    </motion.div>
  );
}

function Content({
  onBack, onClose, title, subtitle, step, children, footer, covered, busy, bindScroll, indices, partner, arrive, cheers = 0,
}: Props & Pick<BaseSheetRenderProps, 'bindScroll'>) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const reduce = useReducedMotion();
  const [met, setMet] = useState(!arrive);
  const cheered = cheers > 0;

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
        <div className="absolute bottom-0 left-1/2 aspect-[1170/2089] w-[83%] -translate-x-1/2 translate-y-[41%]">
          <div className="absolute -left-[157.59%] -top-[0.88%] h-[102%] w-[414.66%] bg-[url('/pond/pond-wide.webp')] bg-[length:100%_auto] bg-no-repeat" />
          {[indices, partner ?? inviteBuddy].map((look, i) => look && (
            <div key={i} className={cn('absolute top-[56%] aspect-[8/9] w-[39%] -translate-x-1/2 -translate-y-full', i ? 'left-[78%] -scale-x-100' : 'left-[22.8%]')}>
              <div className={cn('absolute inset-x-[15%] bottom-[2%] h-[9%] rounded-[50%] bg-[#173b15]/35 blur-[3px] transition-opacity duration-150', i && !met && 'opacity-0')} />
              {!!i && arrive && met && !reduce && (
                <motion.span className="absolute inset-x-[4%] bottom-[-3%] h-[17%] rounded-[50%] border-2 border-white" initial={{ scale: 0.5, opacity: 0.9 }}
                  animate={{ scale: 1.6, opacity: 0 }} transition={{ duration: 0.55, ease: 'easeOut' }} />
              )}
              <PondBuddy key={[look.skin, look.hat, look.body, look.hand_item].join(':')} look={look} paused={covered}
                arrive={!!i && arrive} onLand={meet} cheers={cheers} nudges={!i && arrive && met ? 1 : 0} />
            </div>
          ))}
          <div className="absolute left-1/2 top-[42%] grid h-[8%] w-[8%] -translate-x-1/2 place-items-center">
            {met && (
              <motion.span key={cheers} className="size-full" initial={reduce || (!arrive && !cheered) ? false : { scale: cheered ? 0.7 : 0 }}
                animate={{ scale: cheered ? 1.5 : 1 }} transition={{ ...POP, delay: cheered ? 0 : 0.08 }}>
                <Heart className="size-full fill-[#ff8187] text-white drop-shadow-sm" strokeWidth={2} />
              </motion.span>
            )}
            {cheered && <React.Fragment key={'cheer' + cheers}><Burst hearts /><RisingHearts /></React.Fragment>}
          </div>
        </div>
      </div>
      <div className="relative z-10 -mt-4 flex min-h-0 flex-col rounded-t-[24px] bg-card [@media(max-height:480px)]:mt-9">
        <div key={step} ref={bindScroll} data-buddy-scroll className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-3 pt-5 sm:px-6 [@media(max-height:620px)]:py-2">
          <motion.div
            initial={reduce ? false : cheered ? { opacity: 0.4, scale: 0.88 } : { opacity: 0.55, y: 6 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={cheered ? { ...POP, opacity: { duration: 0.15 } } : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            <h2 id={id} ref={heading} tabIndex={-1} className="text-balance break-words text-center text-[23px] font-bold leading-tight tracking-tight text-[#1d3929] outline-none dark:text-foreground">{title}</h2>
            {subtitle && <div className="mx-auto mt-1.5 max-w-[21rem] text-balance break-words text-center text-[14px] font-medium leading-snug text-foreground/70">{subtitle}</div>}
            <div className="mt-4 [@media(max-height:620px)]:mt-2">{children}</div>
          </motion.div>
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
