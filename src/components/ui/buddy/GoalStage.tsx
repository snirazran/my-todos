'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useReducedMotion } from 'framer-motion';
import { ChevronLeft, X } from 'lucide-react';
import type { FrogHandle } from '@/components/ui/frog';
import { canCue } from '@/components/ui/friends/MailFx';
import { Confetti } from '@/components/ui/invite/InviteScene';
import styles from '@/components/ui/invite/Invite.module.css';
import { useSize } from '@/components/ui/invite/StageShell';
import { playCelebrate, playPop, playThwip } from '@/lib/catchSounds';
import type { FrogIndices } from '@/lib/friends/indices';
import { hapticImpact, hapticSuccess } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { ENVELOPE_RATIO, GoalEnvelope, type EnvelopeState } from './GoalEnvelope';
import { CAMERA, GOAL_CARD, GoalFace, PondDuo, pondCamera, STAGE_BACKDROP, STAGE_CONTROL, StageHeader, type DuoPartner } from './PondDuo';

const CARD_IN_MS = 640;
const TAKEOFF_AT = 1080;
const CHEER_AT = 1460;

type Goal = { text: string; schedule?: string };

export function GoalStage({
  step, title, subtitle, goal, goalFrom, indices, partner, mail, sent, panel, actions, busy, covered, onBack, onClose,
}: {
  step: string;
  title: string;
  subtitle?: ReactNode;
  goal?: Goal;
  goalFrom?: DOMRect;
  indices?: Partial<FrogIndices>;
  partner?: DuoPartner;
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

  const { width, highestFeet, shift, padY } = pondCamera({
    stage, head: head.height, foot: panel ? panelSize.height : actionsSize.height, frontPad: mail,
  });
  const envelopeWidth = Math.min(width * 0.36, 176);
  const envelopeHeight = envelopeWidth * ENVELOPE_RATIO;

  return (
    <div ref={stageRef} className={STAGE_BACKDROP}>
      {stage.width > 0 && (
        <PondDuo width={width} shift={shift} me={me} friend={friend} indices={indices} partner={partner} sign
          friendDelay={settled ? 120 : 340} met={met} cheering={cheering} paused={covered} reduce={reduce} onMeet={meet} />
      )}

      {mail && stage.width > 0 && (['back', 'front'] as const).map((layer) => (
        <div key={layer} aria-hidden className={cn('pointer-events-none absolute left-1/2 top-0', layer === 'back' ? 'z-[6]' : 'z-[14]', CAMERA)}
          style={{ transform: `translateY(${padY}px)` }}>
          <GoalEnvelope layer={layer} state={envelope} width={envelopeWidth} />
        </div>
      ))}
      {cheering && <Confetti />}

      <StageHeader ref={headRef} height={head.height} step={step} title={title} subtitle={subtitle} heading={heading}>
        {goal && <GoalCard goal={goal} from={goalFrom} sent={sent} landY={padY - envelopeHeight * 0.3} landWidth={envelopeWidth * 0.8} reduce={reduce} />}
      </StageHeader>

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

      {onBack && <button type="button" aria-label="Back" disabled={busy} onClick={onBack} className={cn(STAGE_CONTROL, 'left-3')}><ChevronLeft size={24} strokeWidth={2.8} /></button>}
      <button type="button" aria-label="Close" disabled={busy} onClick={onClose} className={cn(STAGE_CONTROL, 'right-3')}><X size={21} strokeWidth={2.8} /></button>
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
    <div ref={card} aria-hidden={sent} className={GOAL_CARD}>
      <GoalFace text={goal.text} schedule={goal.schedule} />
    </div>
  );
}
