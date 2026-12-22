'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, Heart, X } from 'lucide-react';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { canCue, POP } from '@/components/ui/friends/MailFx';
import moment from '@/components/ui/friends/Moment.module.css';
import { SIGN_SRC } from '@/components/ui/friends/pondPads';
import { Confetti, FRIEND_PAD, FROG_FEET, FROG_W, FRONT_PAD_Y, Motes, MY_PAD, PAD_Y, SCENE_RATIO } from '@/components/ui/invite/InviteScene';
import styles from '@/components/ui/invite/Invite.module.css';
import { useSize } from '@/components/ui/invite/StageShell';
import { playCelebrate, playPop, playThwip } from '@/lib/catchSounds';
import type { FrogIndices } from '@/lib/friends/indices';
import { hapticImpact, hapticSuccess } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { GoalArt } from './GoalArt';
import { ENVELOPE_RATIO, GoalEnvelope, type EnvelopeState } from './GoalEnvelope';

const FROG_RATIO = 144 / 128;
const HAT_ROOM = 0.52;
const CAMERA = 'transition-transform duration-[720ms] ease-[cubic-bezier(0.6,0,0.2,1)] motion-reduce:transition-none';
const CARD_IN_MS = 640;
const TAKEOFF_AT = 1080;
const CHEER_AT = 1460;

type Goal = { text: string; schedule?: string };
type Partner = { key: string; indices?: Partial<FrogIndices> };

export function GoalStage({
  step, title, subtitle, goal, goalFrom, indices, partner, mail, sent, panel, actions, busy, covered, onBack, onClose,
}: {
  step: string;
  title: string;
  subtitle?: ReactNode;
  goal?: Goal;
  goalFrom?: DOMRect;
  indices?: Partial<FrogIndices>;
  partner?: Partner;
  mail: boolean;
  sent: boolean;
  panel?: ReactNode;
  actions?: ReactNode;
  busy: boolean;
  covered: boolean;
  onBack?: () => void;
  onClose: () => void;
}) {
  const reduce = !!useReducedMotion();
  const [stageRef, stage] = useSize<HTMLDivElement>();
  const [headRef, head] = useSize<HTMLDivElement>();
  const [panelRef, panelSize] = useSize<HTMLDivElement>();
  const [actionsRef, actionsSize] = useSize<HTMLDivElement>();
  const heading = useRef<HTMLHeadingElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const me = useRef<FrogHandle>(null);
  const friend = useRef<FrogHandle>(null);
  const shownPanel = useRef<{ step: string; content: ReactNode }>({ step, content: panel });
  const [settled, setSettled] = useState(false);
  const [metKey, setMetKey] = useState<string>();
  const [envelope, setEnvelope] = useState<EnvelopeState>('open');
  const [cheering, setCheering] = useState(false);
  if (panel) shownPanel.current = { step, content: panel };
  const met = !!partner && metKey === partner.key;

  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(true), 400);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (covered) return;
    heading.current?.focus({ preventScroll: true });
    if (scroller.current) scroller.current.scrollTop = 0;
  }, [step, covered]);

  useEffect(() => {
    if (!sent) return;
    const cheer = () => {
      setCheering(true);
      hapticSuccess();
      playCelebrate();
      me.current?.fireEmote('celebrate');
      friend.current?.fireEmote('celebrate');
    };
    if (reduce) {
      setEnvelope('gone');
      cheer();
      return;
    }
    const timers = [
      window.setTimeout(() => { setEnvelope('sealed'); hapticImpact(); }, CARD_IN_MS),
      window.setTimeout(() => { setEnvelope('gone'); playThwip(); }, TAKEOFF_AT),
      window.setTimeout(cheer, CHEER_AT),
    ];
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [sent, reduce]);

  const meet = (key: string) => {
    setMetKey(key);
    if (step === 'sent') return;
    hapticImpact();
    if (canCue()) playPop(2);
    me.current?.fireEmote('love');
  };

  const width = Math.max(stage.width * 1.06, stage.height * 0.52);
  const height = width * SCENE_RATIO;
  const feet = height * PAD_Y / 100;
  const highestFeet = head.height + 12 + width * FROG_W * FROG_RATIO * HAT_ROOM;
  const panelTop = stage.height - (panel ? panelSize.height : actionsSize.height);
  const lowest = mail ? height * (FRONT_PAD_Y + 4.4) / 100 : feet + 30;
  const shift = Math.max(highestFeet - feet, Math.min(44, panelTop - lowest));
  const padY = shift + height * FRONT_PAD_Y / 100;
  const envelopeWidth = Math.min(width * 0.36, 176);
  const envelopeHeight = envelopeWidth * ENVELOPE_RATIO;
  const control = 'absolute top-[calc(env(safe-area-inset-top)+0.625rem)] z-40 grid size-11 touch-manipulation place-items-center rounded-full bg-black/30 text-white transition-transform hover:bg-black/40 active:scale-95 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';

  return (
    <div ref={stageRef} className="absolute inset-0 select-none overflow-hidden bg-[linear-gradient(#33a2f7_12%,#2f7a6a_55%,#376932_80%)]">
      {stage.width > 0 && (
        <div aria-hidden className={styles.scene} style={{ width, marginLeft: -width / 2, transform: `translateY(${shift}px)` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/pond/pond-scene.webp" alt="" draggable={false} className="absolute inset-0 size-full max-w-none object-cover" />
          <Motes />
          <PondFrog frogRef={me} x={MY_PAD} indices={indices} delay={160} paused={covered} reduce={reduce} />
          <AnimatePresence initial={false}>
            {!partner && (
              <motion.img key="sign" src={SIGN_SRC} alt="" draggable={false}
                className="absolute z-[2] w-[21%] origin-bottom"
                style={{ left: `${FRIEND_PAD}%`, top: `${PAD_Y + 0.6}%`, x: '-50%', y: '-96%' }}
                initial={reduce ? { opacity: 0 } : { scale: 0 }} animate={{ scale: 1, opacity: 1 }}
                exit={reduce ? { opacity: 0 } : { scale: 0, transition: { duration: 0.18, ease: 'easeIn' } }} transition={POP} />
            )}
          </AnimatePresence>
          {partner && (
            <PondFrog key={partner.key} frogRef={friend} x={FRIEND_PAD} indices={partner.indices} delay={settled ? 120 : 340}
              paused={covered} reduce={reduce} mirrored onArrived={() => meet(partner.key)} />
          )}
          {met && (
            <span className="absolute left-1/2 z-[3] w-[11%] -translate-x-1/2" style={{ top: `${PAD_Y - 13}%` }}>
              <motion.span className="block" initial={reduce ? false : { scale: 0 }} animate={{ scale: cheering ? 1.5 : 1 }} transition={POP}>
                <Heart className={cn(moment.float, 'size-full fill-[#ff7d86] text-white drop-shadow-[0_4px_6px_rgba(3,28,26,.35)]')} strokeWidth={2} />
              </motion.span>
            </span>
          )}
        </div>
      )}

      {mail && stage.width > 0 && (['back', 'front'] as const).map((layer) => (
        <div key={layer} aria-hidden className={cn('pointer-events-none absolute left-1/2 top-0', layer === 'back' ? 'z-[6]' : 'z-[14]', CAMERA)}
          style={{ transform: `translateY(${padY}px)` }}>
          <GoalEnvelope layer={layer} state={envelope} width={envelopeWidth} />
        </div>
      ))}
      {cheering && <Confetti />}

      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-[5] bg-[linear-gradient(rgba(8,52,74,.74),rgba(8,52,74,.5)_66%,transparent)]" style={{ height: head.height + 56 }} />
      <div ref={headRef} className="pointer-events-none absolute inset-x-0 top-0 z-10 px-6 pt-[calc(env(safe-area-inset-top)+3.75rem)] text-center text-white narrow:px-4 short:pt-[calc(env(safe-area-inset-top)+1rem)]">
        <div key={step} className={styles.rise} aria-live="polite">
          <h2 ref={heading} tabIndex={-1} className="mx-auto line-clamp-2 max-w-[20rem] text-balance break-words text-[27px] font-black leading-[1.1] tracking-tight outline-none [text-shadow:0_2px_10px_rgba(3,28,46,.5)] short:max-w-[15rem] short:text-[22px]">{title}</h2>
          {subtitle && <p className="mx-auto mt-2 max-w-[20rem] text-balance text-[15px] font-bold leading-snug [text-shadow:0_1px_6px_rgba(3,28,46,.55)] short:mt-1 short:max-w-[13.5rem] short:text-[13.5px]">{subtitle}</p>}
        </div>
        {goal && <GoalCard goal={goal} from={goalFrom} sent={sent} landY={padY - envelopeHeight * 0.3} landWidth={envelopeWidth * 0.8} reduce={reduce} />}
      </div>

      <div inert={!panel}
        style={{ height: panelSize.height || undefined, transform: panel ? 'none' : 'translateY(105%)' }}
        className={cn('absolute inset-x-0 bottom-0 z-20 overflow-hidden rounded-t-[28px] bg-[hsl(var(--board-list))] shadow-[0_-10px_24px_-12px_rgba(8,40,30,.5)] dark:bg-background',
          settled && 'transition-[height,transform] duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none')}>
        <div ref={panelRef}>
          <div ref={scroller} className="overflow-y-auto overscroll-contain px-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-4"
            style={{ maxHeight: stage.height ? Math.max(180, stage.height - highestFeet - 30) : undefined } as CSSProperties}>
            <div key={shownPanel.current.step} className={styles.rise}>{shownPanel.current.content}</div>
          </div>
        </div>
      </div>

      {!panel && <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[4] h-56 bg-[linear-gradient(transparent,rgba(8,48,44,.72))]" />}
      <div ref={actionsRef} className={cn('absolute inset-x-0 bottom-0 z-20 mx-auto max-w-[26rem]', panel && 'pointer-events-none')}>
        {!panel && (
          <div key={step} className={cn(styles.rise, 'flex flex-col gap-2.5 px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] text-white')}>{actions}</div>
        )}
      </div>

      {onBack && <button type="button" aria-label="Back" disabled={busy} onClick={onBack} className={cn(control, 'left-3')}><ChevronLeft size={24} strokeWidth={2.8} /></button>}
      <button type="button" aria-label="Close" disabled={busy} onClick={onClose} className={cn(control, 'right-3')}><X size={21} strokeWidth={2.8} /></button>
    </div>
  );
}

function PondFrog({ x, indices, delay, paused, reduce, mirrored = false, onArrived, frogRef }: {
  x: number;
  indices?: Partial<FrogIndices>;
  delay: number;
  paused: boolean;
  reduce: boolean;
  mirrored?: boolean;
  onArrived?: () => void;
  frogRef: React.RefObject<FrogHandle | null>;
}) {
  const [landed, setLanded] = useState(reduce);
  const arrived = useRef(onArrived);
  arrived.current = onArrived;
  useEffect(() => { if (reduce) arrived.current?.(); }, [reduce]);
  return (
    <div className={cn('buddy-flow-frog pointer-events-none absolute z-[2]', mirrored && '-scale-x-100')}
      style={{ left: `${x - FROG_W * 50}%`, top: `${PAD_Y - FROG_W * FROG_RATIO * FROG_FEET * 100 / SCENE_RATIO}%`, width: `${FROG_W * 100}%`, aspectRatio: '128 / 144' }}>
      {landed && <span className={cn(moment.enter, 'absolute inset-x-[16%] top-[76%] h-[8%] rounded-[50%] bg-[#173a12]/35 blur-[3px]')} />}
      {!indices ? null : reduce ? <FrogSnapshot width="100%" height="100%" indices={indices} visualOffsetY={0} /> : (
        <Frog ref={frogRef} width="100%" height="100%" indices={indices} visualOffsetY={0} paused={paused} arrive="drop" arriveDelay={delay} fidget
          onArrived={() => { setLanded(true); arrived.current?.(); }} />
      )}
    </div>
  );
}

function GoalCard({ goal, from, sent, landY, landWidth, reduce }: {
  goal: Goal;
  from?: DOMRect;
  sent: boolean;
  landY: number;
  landWidth: number;
  reduce: boolean;
}) {
  const card = useRef<HTMLDivElement>(null);
  const rest = useRef<DOMRect | null>(null);
  const origin = useRef(from);
  const target = useRef({ landY, landWidth });
  target.current = { landY, landWidth };

  useLayoutEffect(() => {
    const node = card.current;
    const start = origin.current;
    if (!node || reduce) return;
    const box = node.getBoundingClientRect();
    const flight = start ? node.animate([
      { transform: `translate(${start.left + start.width / 2 - box.left - box.width / 2}px, ${start.top + start.height / 2 - box.top - box.height / 2}px)`, easing: 'cubic-bezier(.3,.7,.2,1)' },
      { transform: 'translateY(-5px) scale(1.03)', offset: 0.78, easing: 'ease-in-out' },
      { transform: 'none' },
    ], { duration: 520, fill: 'backwards' }) : node.animate([{ opacity: 0, transform: 'scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
    return () => flight.cancel();
  }, [reduce]);

  useLayoutEffect(() => {
    if (!sent && card.current) rest.current = card.current.getBoundingClientRect();
  });

  useLayoutEffect(() => {
    const node = card.current;
    const stage = node?.offsetParent?.parentElement;
    if (!sent || !node || !stage) return;
    const now = node.getBoundingClientRect();
    const lift = (rest.current?.top ?? now.top) - now.top;
    const drop = stage.getBoundingClientRect().top + target.current.landY - (now.top + now.height / 2);
    const scale = target.current.landWidth / now.width;
    const run = node.animate(reduce ? [{ opacity: 1 }, { opacity: 0 }] : [
      { transform: `translateY(${lift}px)`, easing: 'cubic-bezier(.3,0,.4,1)' },
      { transform: `translateY(${drop - 104}px) scale(${scale * 1.12}) rotate(-3deg)`, offset: 0.58, easing: 'cubic-bezier(.5,0,.9,.6)' },
      { transform: `translateY(${drop}px) scale(${scale})`, opacity: 1, offset: 0.99 },
      { transform: `translateY(${drop}px) scale(${scale})`, opacity: 0 },
    ], { duration: reduce ? 160 : CARD_IN_MS + 60, fill: 'forwards' });
    return () => run.cancel();
  }, [sent, reduce]);

  return (
    <div ref={card} aria-hidden={sent} className="mx-auto mt-4 flex w-fit max-w-full items-center gap-3 rounded-2xl bg-white py-2.5 pl-2.5 pr-5 text-left shadow-[0_4px_0_rgba(3,28,26,.25)] short:mt-2.5 short:py-1.5">
      <GoalArt text={goal.text} />
      <div className="min-w-0">
        <p dir="auto" className="line-clamp-2 break-words text-[17px] font-black leading-tight text-[#234626]">{goal.text}</p>
        {goal.schedule && <p className="mt-0.5 text-[13px] font-bold text-[#4f7047]">{goal.schedule}</p>}
      </div>
    </div>
  );
}
