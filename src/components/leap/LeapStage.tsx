'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Lock, X } from 'lucide-react';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { FrogSpeechBubble } from '@/components/ui/FrogSpeechBubble';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useWideStage } from '@/hooks/useWideStage';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { SheetEnteredContext, useEntrance } from '@/lib/sheetEntered';
import { hapticCelebrate } from '@/lib/haptics';
import { playCelebrate } from '@/lib/catchSounds';
import { cn } from '@/lib/utils';
import { leagueArt } from './leapCopy';
import { PondBackdrop } from '@/components/ui/PondBackdrop';
import { PondLife } from './PondLife';

const SLOT_SHIFT = 72;
const SIDE_SCALE = 0.5;

const RINGS = [
  { w: 250, h: 62, opacity: 0.9 },
  { w: 400, h: 100, opacity: 0.45 },
];

const LOOP_RINGS = [0, 1.5, 3];

function Ripples({ burst, large }: { burst: number; large: boolean }) {
  const reduceMotion = useReducedMotion();
  const k = large ? 1.35 : 1;
  const ring = (w: number, h: number) => ({
    width: w * k,
    height: h * k,
    marginLeft: (-w * k) / 2,
    marginTop: (-h * k) / 2,
  });
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 z-0 h-0 w-0"
      style={{ bottom: large ? 30 : 20 }}
    >
      <span
        className="absolute left-0 top-0 rounded-[50%] bg-[radial-gradient(closest-side,var(--leap-glow),transparent)]"
        style={ring(360, 150)}
      />
      {RINGS.map((entry) => (
        <span
          key={entry.w}
          className="absolute left-0 top-0 rounded-[50%] border-2 border-[color:var(--leap-ring)]"
          style={{ ...ring(entry.w, entry.h), opacity: entry.opacity }}
        />
      ))}
      {LOOP_RINGS.map((delay) => (
        <span
          key={delay}
          className="leap-ripple absolute left-0 top-0 rounded-[50%] border-2 border-[color:var(--leap-burst)]"
          style={{ ...ring(520, 132), animationDelay: `${delay}s` }}
        />
      ))}
      <span
        className="absolute left-0 top-0 rounded-[50%] bg-[rgba(6,38,48,0.3)] blur-[7px]"
        style={ring(150, 26)}
      />
      {!reduceMotion &&
        burst > 0 &&
        [0, 1, 2].map((index) => (
          <motion.span
            key={`${burst}-${index}`}
            className="absolute left-0 top-0 rounded-[50%] border-[3px] border-[color:var(--leap-burst)]"
            style={ring(300, 78)}
            initial={{ scale: 0.3, opacity: 0.95 }}
            animate={{ scale: 1.7, opacity: 0 }}
            transition={{ duration: 1.5, delay: index * 0.24, ease: [0.2, 0.7, 0.3, 1] }}
          />
        ))}
    </div>
  );
}

export function LilyPodium({
  leagues,
  focus,
  nextNote,
  size = 'md',
  burst = 0,
  still = false,
}: {
  leagues: string[];
  focus: number;
  nextNote?: string | null;
  size?: 'md' | 'lg';
  burst?: number;
  still?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const large = size === 'lg';
  if (still) {
    const current = leagues[focus];
    const next = leagues[focus + 1];
    return (
      <div className="relative mx-auto h-[242px] w-full max-w-sm short-screen:h-[190px]">
        {current && (
          <div className="absolute bottom-0 left-1/2 flex w-[68%] -translate-x-1/2 flex-col items-center text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={leagueArt(focus)} alt="" draggable={false} className="h-[168px] w-full origin-bottom scale-[1.15] object-contain object-bottom drop-shadow-[0_8px_10px_rgba(25,50,20,0.25)] short-screen:h-[122px]" />
            <span className="mt-2 text-[19px] font-black leading-tight text-white">{current}</span>
            <span className="mt-1 rounded-full bg-[#486a43] px-2 py-0.5 text-[11px] font-bold leading-tight text-white dark:bg-black/25">Your league</span>
          </div>
        )}
        {next && (
          <div className="absolute bottom-0 right-0 flex w-[33%] min-w-0 flex-col items-center text-center">
            <span className="relative block w-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={leagueArt(focus + 1)} alt="" draggable={false} className="h-[108px] w-full origin-bottom scale-110 object-contain object-bottom brightness-[0.7] short-screen:h-[80px]" />
              <span aria-hidden className="absolute bottom-0 right-1 grid h-6 w-6 place-items-center rounded-full bg-[#ffdc7b] text-[#604312] ring-2 ring-[#63875c] dark:ring-[#385a37]">
                <Lock className="h-3 w-3" strokeWidth={3} />
              </span>
            </span>
            <span className="mt-2 rounded-xl bg-[#486a43] px-2 py-1 text-white dark:bg-black/25">
              <span className="block text-[12px] font-black leading-tight">{next}<span className="sr-only">, locked</span></span>
              <span className="mt-0.5 block text-[11px] font-bold leading-tight">Next league</span>
            </span>
          </div>
        )}
      </div>
    );
  }
  return (
    <div
      className={cn(
        'relative w-full',
        large ? 'h-[196px]' : 'h-[138px] short-screen:h-[108px]',
      )}
      aria-hidden
    >
      <Ripples burst={burst} large={large} />
      {leagues.map((label, index) => {
        const offset = index - focus;
        const center = offset === 0;
        const shown = Math.abs(offset) <= 1;
        const note = offset === 1 ? nextNote : null;
        return (
          <motion.div
            key={label}
            className={cn(
              'absolute bottom-0 left-1/2 h-full',
              large
                ? '-ml-[142px] w-[284px]'
                : '-ml-[101px] w-[202px] short-screen:-ml-[80px] short-screen:w-[160px]',
            )}
            initial={false}
            animate={{
              x: `${offset * SLOT_SHIFT}%`,
              scale: center ? 1 : SIDE_SCALE,
              opacity: shown ? 1 : 0,
            }}
            transition={
              reduceMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 170, damping: 20, mass: 0.9 }
            }
            style={{ transformOrigin: '50% 100%', zIndex: center ? 2 : 1 }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={leagueArt(index)}
              alt=""
              draggable={false}
              className={cn(
                'h-full w-full select-none object-contain object-bottom',
                center && 'drop-shadow-[0_10px_14px_rgba(6,38,48,0.25)]',
                center && 'leap-pond-bob',
              )}
            />
            <motion.span
              className={cn(
                'absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap text-center font-black leading-[1.15] text-[color:var(--leap-ink-muted)] [text-shadow:0_1px_0_rgba(25,83,43,0.55),0_2px_10px_rgba(0,0,0,0.35)]',
                large ? 'text-[26px]' : 'text-[22px]',
              )}
              initial={false}
              animate={{ opacity: center || !shown ? 0 : 1 }}
            >
              {label}
              {note ? <span className="block text-[color:var(--leap-note)]">{note}</span> : null}
            </motion.span>
          </motion.div>
        );
      })}
    </div>
  );
}

export function LeapStagePanel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'relative z-10 w-full rounded-[24px] border border-[color:var(--leap-card-line)] bg-[color:var(--leap-card)] p-4 text-[color:var(--leap-ink)] shadow-[0_3px_0_0_var(--leap-card-shadow)] short-screen:p-3',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function LeapStageButton({
  children,
  onClick,
  onGreen = false,
}: {
  children: ReactNode;
  onClick: () => void;
  onGreen?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn('flex h-14 w-full items-center justify-center gap-1.5 rounded-2xl text-[17px] font-black tracking-tight transition-[transform,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 active:translate-y-[3px] active:shadow-none short-screen:h-[52px]', onGreen ? 'bg-white text-[#365633] shadow-[0_4px_0_0_#365633] focus-visible:ring-white' : 'bg-primary text-primary-foreground shadow-[0_4px_0_0_#34631f] focus-visible:ring-primary/50')}
    >
      {children}
    </button>
  );
}

export type LeapStageProps = {
  leagues: string[];
  from: number;
  to: number;
  nextNote?: string | null;
  eyebrow?: string;
  title: string;
  body?: string;
  frogLine: string;
  celebrate: boolean;
  panel: ReactNode;
  actions: ReactNode;
  prize?: ReactNode;
  greenBackground?: boolean;
};

export function LeapStageBody({
  leagues,
  from,
  to,
  nextNote,
  title,
  body,
  frogLine,
  celebrate,
  panel,
  actions,
  prize,
  greenBackground = false,
  active,
  quiet = false,
  wide = false,
  onDismiss,
}: LeapStageProps & {
  active: boolean;
  quiet?: boolean;
  wide?: boolean;
  onDismiss?: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const frogRef = useRef<FrogHandle>(null);
  const { indices } = useWardrobeIndices(active);
  const shortScreen = useMediaQuery('(max-height: 800px)');
  const frogHeight = wide ? 204 : shortScreen ? 168 : 184;
  const frogWidth = Math.round((frogHeight * 128) / 144);
  const [focus, setFocus] = useState(from);
  const [landed, setLanded] = useState(false);
  const moves = from !== to;

  useEffect(() => {
    if (!active) return;
    setFocus(from);
    setLanded(false);
    const moveTimer = window.setTimeout(() => setFocus(to), moves ? 700 : 0);
    const landTimer = window.setTimeout(
      () => {
        setLanded(true);
        if (!celebrate || quiet) return;
        hapticCelebrate();
        playCelebrate();
        if (!reduceMotion) {
          void confetti({
            particleCount: 90,
            spread: 80,
            startVelocity: 38,
            origin: { y: 0.3 },
            zIndex: 99999,
            colors: ['#fbbf24', '#fde68a', '#93df6e', '#4f9a45', '#ffffff'],
            disableForReducedMotion: true,
          });
        }
      },
      moves ? 1250 : 650,
    );
    return () => {
      window.clearTimeout(moveTimer);
      window.clearTimeout(landTimer);
    };
  }, [active, from, to, moves, celebrate, quiet, reduceMotion]);

  const reveal = (delay: number) =>
    reduceMotion
      ? { initial: false as const, animate: { opacity: 1, y: 0 } }
      : {
          initial: { opacity: 0, y: 12 },
          animate: landed ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 },
          transition: { delay, type: 'spring' as const, stiffness: 260, damping: 24 },
        };

  const scene = (
    <div
      className={cn(
        'leap-scene relative shrink-0 overflow-hidden',
        wide
          ? cn('h-[460px] rounded-[40px]', !greenBackground && 'shadow-[0_18px_40px_-22px_rgba(8,40,50,0.7)]')
          : greenBackground ? 'h-[calc(env(safe-area-inset-top)+clamp(17rem,38dvh,20rem))] short-screen:h-[calc(env(safe-area-inset-top)+14rem)]' : 'h-[calc(env(safe-area-inset-top)+clamp(12.5rem,33dvh,17rem))] short-screen:h-[calc(env(safe-area-inset-top)+11rem)]',
      )}
    >
      {!greenBackground && <>
        <PondBackdrop className="absolute inset-0 h-full w-full" />
        <div className="absolute inset-0 dark:bg-black/25" />
        <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[rgba(12,74,84,0.42)] to-transparent" />
        <PondLife scene />
      </>}
      <div className={cn('absolute inset-x-0', wide ? 'bottom-10' : greenBackground ? 'bottom-4' : 'bottom-9')}>
        <LilyPodium
          leagues={leagues}
          focus={focus}
          nextNote={nextNote}
          size={wide ? 'lg' : 'md'}
          burst={landed ? 1 : 0}
          still={greenBackground}
        />
      </div>
    </div>
  );

  const heading = (
    <div className={cn('flex w-full flex-col', wide ? 'items-start text-left' : 'items-center text-center')}>
      <motion.h2
        {...reveal(0)}
        className={cn(
          'text-balance font-black tracking-tight',
          greenBackground ? 'text-white' : 'text-[color:var(--leap-ink)]',
          wide ? 'text-[40px] leading-[1.04]' : 'text-[26px] leading-[1.1] short-screen:text-[23px]',
        )}
      >
        {title}
      </motion.h2>
      {body && (
        <motion.p
          {...reveal(0.08)}
          className={cn(
            'text-pretty leading-snug',
            greenBackground ? 'font-semibold' : 'font-bold',
            greenBackground ? 'text-white' : 'text-[color:var(--leap-ink-muted)]',
            wide ? cn('mt-3 max-w-[34ch]', greenBackground ? 'text-[18px]' : 'text-[19px]') : greenBackground ? 'mt-2 max-w-[30ch] text-[18px]' : 'mt-1.5 max-w-[30ch] text-[14px]',
          )}
        >
          {body}
        </motion.p>
      )}
    </div>
  );

  const frogPanel = greenBackground && !panel ? null : greenBackground ? (
    <motion.div {...reveal(0.18)} className="mt-5 w-full">
      <LeapStagePanel>{panel}</LeapStagePanel>
    </motion.div>
  ) : (
    <motion.div
      {...reveal(0.18)}
      className={cn(
        'relative w-full text-left [container-type:inline-size]',
        wide ? 'mt-[124px]' : 'mt-[104px] short-screen:mt-[92px]',
      )}
    >
      <div
        className="pointer-events-none absolute bottom-[calc(100%-10px)] left-[-18px] z-20"
        style={{ width: frogWidth, height: frogHeight }}
      >
        <Frog
          ref={frogRef}
          width={frogWidth}
          height={frogHeight}
          indices={indices}
          placeholder
          arrive="hop"
          arriveDelay={180}
          holdArrival={!landed}
          greet={quiet ? null : celebrate ? (moves ? 'tada' : 'celebrate') : 'loveHeartbeat'}
        />
      </div>
      {landed && (
        <FrogSpeechBubble
          side
          rate={0}
          done={0}
          total={0}
          fixedMessage={frogLine}
          messageClassName="!text-[14px]"
          className={cn(
            '!z-0 [--bubble-max:min(calc(100cqw-9.5rem),14.5rem)]',
            wide
              ? '!left-[142px] !top-[-58px]'
              : shortScreen
                ? '!left-[118px] !top-[-48px]'
                : '!left-[128px] !top-[-52px]',
          )}
        />
      )}
      <LeapStagePanel>{panel}</LeapStagePanel>
    </motion.div>
  );

  const actionBlock = <div className="flex w-full flex-col items-center gap-3">{actions}</div>;

  return (
    <div className={cn('leap-stage relative flex h-full min-h-0 flex-1 flex-col', greenBackground ? 'bg-[#63875c] dark:bg-[#385a37]' : 'bg-background')}>

      {wide ? (
        <div className="no-scrollbar relative flex min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-12 py-10">
          <div className="m-auto grid w-full max-w-[64rem] grid-cols-[1.1fr_1fr] items-center gap-16">
            {scene}
            <div className="w-full max-w-[26rem] justify-self-center">
              {heading}
              {frogPanel}
              {prize}
              <motion.div {...reveal(0.3)} className="mt-6">
                {actionBlock}
              </motion.div>
            </div>
          </div>
          {onDismiss && (
            <button
              type="button"
              aria-label="Close"
              onClick={onDismiss}
              className="absolute right-6 top-6 grid h-11 w-11 place-items-center rounded-full bg-[color:var(--leap-chip)] text-[color:var(--leap-ink-muted)] transition-[color,transform] duration-150 hover:text-[color:var(--leap-ink)] active:scale-95"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="no-scrollbar relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-contain pb-2">
            {scene}
            <div className={cn('relative z-10 flex-1 px-6 short-screen:pt-5', greenBackground ? 'pt-1' : '-mt-7 rounded-t-[28px] bg-background pt-6 shadow-[0_-10px_24px_-16px_rgba(15,23,42,0.4)] dark:shadow-[0_-10px_24px_-14px_rgba(0,0,0,0.8)]')}>
              <div className="mx-auto flex w-full max-w-sm flex-col items-center">
                {greenBackground && <div aria-hidden className="mb-5 h-px w-16 rounded-full bg-white/40" />}
                {heading}
                {frogPanel}
                {prize}
              </div>
            </div>
          </div>
          <motion.div
            {...reveal(0.3)}
            className="relative shrink-0 px-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 short-screen:pb-[calc(0.75rem+env(safe-area-inset-bottom))] short-screen:pt-3"
          >
            <div className="mx-auto w-full max-w-sm">{actionBlock}</div>
          </motion.div>
        </>
      )}
    </div>
  );
}

export function LeapStage({
  open,
  onClose,
  label,
  ...props
}: LeapStageProps & { open: boolean; onClose: () => void; label: string }) {
  useRegisterOpenSheet(open);
  const wide = useWideStage();
  const { entered, markEntered } = useEntrance(open);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      closeRef.current();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="leap-stage"
          role="dialog"
          aria-modal="true"
          aria-label={label}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.2, ease: 'easeOut' } }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          onAnimationComplete={markEntered}
          className="pointer-events-auto fixed inset-0 z-[1400] flex select-none flex-col overflow-hidden bg-background"
        >
          <SheetEnteredContext.Provider value={entered}>
            <LeapStageBody {...props} active={open} wide={wide} onDismiss={onClose} />
          </SheetEnteredContext.Provider>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
