'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Lock, X } from 'lucide-react';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { FrogSpeechBubble } from '@/components/ui/FrogSpeechBubble';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useWideStage } from '@/hooks/useWideStage';
import { useLeapDialog } from './useLeapDialog';
import { SheetEnteredContext, useEntrance } from '@/lib/sheetEntered';
import { hapticCelebrate } from '@/lib/haptics';
import { playCelebrate } from '@/lib/catchSounds';
import { cn } from '@/lib/utils';
import type { LeapView } from '@/lib/leap/types';
import { LeagueShowcase } from './LeagueShowcase';
import { leagueArt } from './leapCopy';
import { LeapPondArt, usePreloadLeapPond } from './LeapPondArt';

const OnPondContext = createContext(false);

const SLOT_SHIFT = 70;
const SIDE_SCALE = 0.6;

const LOOP_RINGS = [0, 1.8];
const DROPS = [200, 225, 250, 290, 315, 340];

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
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 z-0 h-0 w-0"
      style={{ bottom: large ? 30 : 20 }}
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6, delay: 0.45, ease: 'easeOut' }}
    >
      <span
        className="absolute left-0 top-0 rounded-[50%] bg-[radial-gradient(closest-side,rgba(3,38,48,0.45),transparent)]"
        style={ring(170, 34)}
      />
      {LOOP_RINGS.map((delay) => (
        <span
          key={delay}
          className="leap-pad-ripple absolute left-0 top-0 rounded-[50%] border-[1.5px] border-white/45"
          style={{ ...ring(190, 44), animationDelay: `-${delay}s` }}
        />
      ))}
      {!reduceMotion &&
        burst > 0 &&
        [0, 1].map((index) => (
          <motion.span
            key={`${burst}-${index}`}
            className="absolute left-0 top-0 rounded-[50%] border-2 border-white/70"
            style={ring(190, 44)}
            initial={{ scale: 0.6, opacity: 0.8 }}
            animate={{ scale: 1.45, opacity: 0 }}
            transition={{ duration: 1.2, delay: index * 0.22, ease: [0.23, 1, 0.32, 1] }}
          />
        ))}
      {!reduceMotion &&
        burst > 0 &&
        DROPS.map((angle, index) => {
          const rad = (angle * Math.PI) / 180;
          const dx = Math.cos(rad) * 112 * k;
          const dy = Math.sin(rad) * 22 * k;
          return (
            <motion.span
              key={`${burst}-drop-${index}`}
              className="absolute -ml-[3px] -mt-[3px] h-1.5 w-1.5 rounded-full bg-white/90"
              initial={{ x: 0, y: 0, opacity: 0, scale: 0.6 }}
              animate={{ x: dx, y: [0, dy - 34 * k, dy + 6], opacity: [0, 1, 0], scale: [0.6, 1, 0.5] }}
              transition={{ duration: 0.75, ease: 'easeOut', times: [0, 0.4, 1] }}
            />
          );
        })}
    </motion.div>
  );
}

export function LilyPodium({
  leagues,
  focus,
  nextNote,
  size = 'md',
  burst = 0,
  still = false,
  crouch = false,
}: {
  leagues: string[];
  focus: number;
  nextNote?: string | null;
  size?: 'md' | 'lg';
  burst?: number;
  still?: boolean;
  crouch?: boolean;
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
            <img src={leagueArt(focus)} alt="" draggable={false} className="h-[168px] w-full origin-bottom scale-[1.15] object-contain object-bottom drop-shadow-[0_8px_10px_rgba(3,38,48,0.3)] short-screen:h-[122px]" />
            <span className="mt-2 text-[19px] font-black leading-tight text-white">{current}</span>
          </div>
        )}
        {next && (
          <div className="absolute bottom-0 right-0 flex w-[33%] min-w-0 flex-col items-center text-center">
            <span className="relative block w-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={leagueArt(focus + 1)} alt="" draggable={false} className="h-[108px] w-full origin-bottom scale-110 object-contain object-bottom opacity-60 brightness-[1.3] contrast-[0.7] grayscale short-screen:h-[80px]" />
              <span aria-hidden className="absolute bottom-0 right-1 grid h-6 w-6 place-items-center rounded-full bg-white text-[#24505c] shadow-[0_2px_6px_rgba(3,38,48,0.3)]">
                <Lock className="h-3 w-3" strokeWidth={3} />
              </span>
            </span>
            <span className="mt-2 text-[13px] font-black leading-tight text-white/85">{next}<span className="sr-only">, next league, locked</span></span>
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
              x: `${offset * (large ? 55 : SLOT_SHIFT)}%`,
              scale: center ? 1 : SIDE_SCALE,
              opacity: shown ? 1 : 0,
            }}
            transition={
              reduceMotion
                ? { duration: 0 }
                : {
                    x: { type: 'spring', stiffness: 120, damping: 18, mass: 1 },
                    scale: { type: 'spring', stiffness: 220, damping: 13, mass: 0.9 },
                    opacity: { duration: 0.25, ease: 'easeOut' },
                  }
            }
            style={{ transformOrigin: '50% 100%', zIndex: center ? 2 : 1 }}
          >
            <motion.div
              className="h-full w-full"
              style={{ transformOrigin: '50% 88%' }}
              initial={false}
              animate={
                reduceMotion
                  ? { scaleX: 1, scaleY: 1, y: 0 }
                  : center && burst > 0
                    ? { scaleX: [1, 1.1, 0.96, 1.02, 1], scaleY: [1, 0.86, 1.06, 0.99, 1], y: [0, 4, -6, 0, 0] }
                    : center && crouch
                      ? { scaleX: 1.05, scaleY: 0.9, y: 5 }
                      : { scaleX: 1, scaleY: 1, y: 0 }
              }
              transition={
                center && burst > 0
                  ? { duration: 0.7, times: [0, 0.16, 0.42, 0.7, 1], ease: 'easeOut' }
                  : { type: 'spring', stiffness: 320, damping: 18 }
              }
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={leagueArt(index)}
                alt=""
                draggable={false}
                className={cn(
                  'h-full w-full select-none object-contain object-bottom',
                  center && 'leap-pond-bob',
                )}
              />
            </motion.div>
            <motion.span
              className={cn(
                'absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap text-center font-black leading-[1.15] text-[color:var(--leap-ink-muted)] [text-shadow:0_1px_0_rgba(25,83,43,0.55),0_2px_10px_rgba(0,0,0,0.35)]',
                large ? 'text-[23px]' : 'text-[20px]',
              )}
              initial={false}
              animate={{ opacity: center || !shown ? 0 : 1 }}
              transition={{ duration: center || !shown ? 0.12 : 0.3, delay: center || !shown ? 0 : 0.35 }}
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
  disabled = false,
}: {
  children: ReactNode;
  onClick: () => void;
  onGreen?: boolean;
  disabled?: boolean;
}) {
  const onPond = useContext(OnPondContext) || onGreen;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn('flex h-14 disabled:opacity-60 w-full items-center justify-center gap-1.5 rounded-2xl text-[17px] font-black tracking-tight transition-[transform,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 active:translate-y-[3px] active:shadow-none short-screen:h-[52px]', onPond ? 'bg-white text-[#24505c] shadow-[0_4px_0_0_#1b4450] focus-visible:ring-white' : 'bg-primary text-primary-foreground shadow-[0_4px_0_0_#34631f] focus-visible:ring-primary/50')}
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
  showImmediately?: boolean;
  progressView?: LeapView;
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
  showImmediately = false,
  progressView,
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
  usePreloadLeapPond();
  const reduceMotion = useReducedMotion();
  const frogRef = useRef<FrogHandle>(null);
  const { indices } = useWardrobeIndices(active);
  const shortScreen = useMediaQuery('(max-height: 800px)');
  const tinyScreen = useMediaQuery('(max-height: 620px)');
  const frogHeight = wide ? 204 : tinyScreen ? 140 : shortScreen ? 168 : 184;
  const frogWidth = Math.round((frogHeight * 128) / 144);
  const [focus, setFocus] = useState(from);
  const [landed, setLanded] = useState(false);
  const [crouch, setCrouch] = useState(false);
  const moves = from !== to;
  const fullPond = greenBackground || !wide || !!progressView;

  useEffect(() => {
    if (!active) return;
    setFocus(from);
    setLanded(false);
    setCrouch(false);
    const crouchTimer = moves && !reduceMotion ? window.setTimeout(() => setCrouch(true), 160) : 0;
    const moveTimer = window.setTimeout(() => {
      setCrouch(false);
      setFocus(to);
    }, moves && !reduceMotion ? 300 : 0);
    const landTimer = window.setTimeout(
      () => {
        setLanded(true);
        if (!celebrate || quiet) return;
        hapticCelebrate();
        playCelebrate();
        if (!reduceMotion) {
          const burst = { particleCount: 22, spread: 48, startVelocity: 42, ticks: 100, zIndex: 99999, colors: ['#fbbf24', '#fde68a', '#93df6e', '#4f9a45', '#ffffff'], disableForReducedMotion: true };
          void confetti({ ...burst, angle: 65, origin: { x: 0.05, y: 1.02 } });
          void confetti({ ...burst, angle: 115, origin: { x: 0.95, y: 1.02 } });
        }
      },
      reduceMotion ? 0 : moves ? 750 : 300,
    );
    return () => {
      window.clearTimeout(crouchTimer);
      window.clearTimeout(moveTimer);
      window.clearTimeout(landTimer);
    };
  }, [active, from, to, moves, celebrate, quiet, reduceMotion]);

  const reveal = (delay: number) =>
    reduceMotion || showImmediately
      ? { initial: false as const, animate: { opacity: 1, y: 0 } }
      : {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: { delay: delay / 2, duration: 0.25, ease: [0.23, 1, 0.32, 1] as const },
        };

  const scene = progressView ? (
    <div className="relative z-10 shrink-0 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
      <LeagueShowcase key={progressView.league} view={progressView} />
    </div>
  ) : (
    <div
      className={cn(
        'leap-scene relative shrink-0 overflow-hidden',
        wide
          ? cn('h-[460px] rounded-[40px]', !greenBackground && 'shadow-[0_18px_40px_-22px_rgba(8,40,50,0.7)]')
          : greenBackground
            ? 'h-[calc(env(safe-area-inset-top)+clamp(15rem,31dvh,17rem))] short-screen:h-[calc(env(safe-area-inset-top)+13rem)]'
            : showImmediately
              ? 'h-[calc(env(safe-area-inset-top)+10rem)] short-screen:h-[calc(env(safe-area-inset-top)+8.5rem)]'
              : 'h-[calc(env(safe-area-inset-top)+clamp(11rem,26dvh,13.5rem))] short-screen:h-[calc(env(safe-area-inset-top)+10rem)]',
      )}
    >
      {!fullPond && <LeapPondArt shade="bottom" />}
      <div className={cn('absolute inset-x-0', wide ? 'top-1/2 -translate-y-[68%]' : greenBackground ? 'bottom-4' : 'bottom-9')}>
        <LilyPodium
          leagues={leagues}
          focus={focus}
          nextNote={nextNote}
          size={wide ? 'lg' : 'md'}
          burst={landed ? 1 : 0}
          crouch={crouch}
          still={greenBackground}
        />
      </div>
    </div>
  );

  const heading = progressView ? null : (
    <div className={cn('flex w-full flex-col', wide ? 'items-start text-left' : 'items-center text-center', fullPond && 'leap-on-pond')}>
      <motion.h2
        {...reveal(0)}
        className={cn(
          'text-balance font-black tracking-tight',
          greenBackground ? 'text-white' : 'text-[color:var(--leap-ink)]',
          wide ? 'text-[34px] leading-[1.1]' : 'text-[26px] leading-[1.15] short-screen:text-[23px]',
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
            wide ? 'mt-2 max-w-[34ch] text-base' : 'mt-1.5 max-w-[34ch] text-[14px] text-balance',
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
        wide ? 'mt-[124px]' : tinyScreen ? 'mt-[74px]' : 'mt-[104px] short-screen:mt-[92px]',
      )}
    >
      <div
        className="pointer-events-none absolute bottom-[calc(100%-7px)] left-[-18px] z-20"
        style={{ width: frogWidth, height: frogHeight }}
      >
        <Frog
          ref={frogRef}
          width={frogWidth}
          height={frogHeight}
          indices={indices}
          placeholder
          arrive={reduceMotion ? undefined : 'hop'}
          arriveDelay={180}
          holdArrival={!landed}
          greet={quiet || reduceMotion ? null : celebrate ? (moves ? 'tada' : 'celebrate') : 'loveHeartbeat'}
        />
      </div>
      {landed && frogLine && (
        <FrogSpeechBubble
          side
          rate={0}
          done={0}
          total={0}
          fixedMessage={frogLine}
          messageClassName="!text-[13px] !leading-snug"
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

  const actionBlock = (
    <OnPondContext.Provider value={fullPond}>
      <div className={cn('flex w-full flex-col items-center gap-3', fullPond && 'leap-on-pond')}>{actions}</div>
    </OnPondContext.Provider>
  );

  return (
    <div className={cn('leap-stage relative flex min-h-0 flex-auto flex-col', fullPond ? 'isolate bg-[#13584b]' : 'bg-background')}>
      {fullPond && <LeapPondArt shade="deep" className="-z-10" />}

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
          {onDismiss && (
            <button type="button" aria-label="Close" onClick={onDismiss}
              className="absolute right-2 top-[calc(env(safe-area-inset-top)+0.5rem)] z-30 grid size-11 place-items-center rounded-full bg-[#062f2c]/70 text-white active:scale-95">
              <X className="size-5" strokeWidth={2.75} />
            </button>
          )}
          <div className="no-scrollbar relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-contain pb-2">
            {scene}
            <div className={cn('relative z-10 px-5 narrow:px-3', showImmediately ? 'pt-2' : greenBackground ? 'pt-1 short-screen:pt-5' : 'pt-5')}>
              <div className="mx-auto flex w-full max-w-sm flex-col items-center">
                {heading}
                {frogPanel}
                {prize}
              </div>
            </div>
          </div>
          <motion.div
            {...reveal(0.3)}
            className="relative shrink-0 px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4 short-screen:pb-[calc(1rem+env(safe-area-inset-bottom))] short-screen:pt-3 narrow:px-3"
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
  const dialog = useLeapDialog(open, onClose);
  const wide = useWideStage();
  const reduce = useReducedMotion();
  const { entered, markEntered } = useEntrance(open);

  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="leap-stage"
          ref={dialog}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={label}
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.2, ease: [0.23, 1, 0.32, 1] }}
          onAnimationComplete={markEntered}
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
          className="pointer-events-auto fixed inset-0 z-[1400] flex select-none items-end justify-center overflow-hidden bg-black/55 outline-none sm:items-center sm:p-5"
        >
          <SheetEnteredContext.Provider value={entered}>
            <motion.div
              initial={reduce ? false : { y: wide ? 12 : 44 }}
              animate={{ y: 0 }}
              exit={{ y: reduce ? 0 : 16 }}
              transition={{ duration: reduce ? 0 : 0.25, ease: [0.23, 1, 0.32, 1] }}
              className={cn('flex w-full flex-col overflow-hidden rounded-t-[30px] shadow-2xl sm:rounded-[32px]',
                wide ? 'max-h-[92dvh] max-w-[64rem]' : 'max-h-[96dvh] max-w-[480px]')}>
              <LeapStageBody {...props} active={open} wide={wide} onDismiss={onClose} />
            </motion.div>
          </SheetEnteredContext.Provider>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
