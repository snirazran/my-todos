'use client';

import { useEffect, useRef, useState } from 'react';
import { preload } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, Gift, Loader2, X } from 'lucide-react';
import { CAMERA, GOAL_CARD, GoalFace, PondDuo, pondCamera, STAGE_BACKDROP, STAGE_CONTROL, StageHeader } from '@/components/ui/buddy/PondDuo';
import type { FrogHandle } from '@/components/ui/frog';
import { Burst, canCue, Glow } from '@/components/ui/friends/MailFx';
import moment from '@/components/ui/friends/Moment.module.css';
import { GiftRive } from '@/components/ui/gift-box/GiftBox';
import { equipReward } from '@/components/ui/gift-box/RewardCard';
import { ItemArt } from '@/components/ui/skins/ItemArt';
import { useBuddyBonusFlies } from '@/hooks/useBuddyState';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { playBoxPop, playBoxShake, playCelebrate, playEquip, playPop, playSuccess, playThwip } from '@/lib/catchSounds';
import type { FrogIndices } from '@/lib/friends/indices';
import { rarityEmote } from '@/lib/frogEmotes';
import { hapticImpact, hapticSuccess, hapticTick } from '@/lib/haptics';
import type { ItemDef, Rarity } from '@/lib/skins/catalog';
import { ITEM_ART } from '@/lib/skins/itemArt.generated';
import { cn } from '@/lib/utils';
import { BOX_COLOR, BOX_RATIO, BOX_W, BoxArt, Confetti, MY_PAD } from './InviteScene';
import styles from './Invite.module.css';
import { isBox } from './inviteTypes';
import { STAGE_PRIMARY, STAGE_SECONDARY, StageShell, useSize } from './StageShell';

const LAND_DELAY = '520ms';
const LID_OFF_MS = 640;
const LID_MISSED_MS = 1500;
const RISE_MS = 380;
const WEAR_MS = 460;
const RIM = 'polygon(-300% -300%, 400% -300%, 400% 64%, 100% 64%, 50% 71%, 0% 64%, -300% 64%)';

export type WelcomeGift = { gift: ItemDef; buddies: boolean };
export type JoinIssue = 'expired' | 'retry' | 'joined';
type Phase = 'wrapped' | 'opening' | 'rising' | 'out';

export function WelcomeInvite({ onClose, ...props }: {
  inviterName: string;
  inviterIndices?: FrogIndices;
  goal?: { text: string; schedule?: string };
  giftRarity?: Rarity;
  joined?: WelcomeGift;
  onJoin?: () => Promise<JoinIssue | void>;
  onClose: () => void;
}) {
  const [open, setOpen] = useState(true);
  const [busy, setBusy] = useState(false);
  const close = () => {
    setOpen(false);
    window.setTimeout(onClose, 380);
  };
  return (
    <StageShell open={open} label={'Invite from ' + props.inviterName} busy={busy} zIndex={1700} onClose={close}>
      <WelcomeSteps {...props} busy={busy} setBusy={setBusy} onClose={close} />
    </StageShell>
  );
}

function WelcomeSteps({ inviterName, inviterIndices, goal, giftRarity, joined, onJoin, busy, setBusy, onClose }: Omit<Parameters<typeof WelcomeInvite>[0], 'onClose'> & {
  busy: boolean;
  setBusy: (busy: boolean) => void;
  onClose: () => void;
}) {
  const reduce = !!useReducedMotion();
  const bonus = useBuddyBonusFlies();
  const { resolvedIndices } = useWardrobeIndices(true);
  const [stageRef, stage] = useSize<HTMLDivElement>();
  const [headRef, head] = useSize<HTMLDivElement>();
  const [footRef, foot] = useSize<HTMLDivElement>();
  const heading = useRef<HTMLHeadingElement>(null);
  const me = useRef<FrogHandle>(null);
  const friend = useRef<FrogHandle>(null);
  const [met, setMet] = useState(false);
  const [issue, setIssue] = useState<JoinIssue>();
  const [phase, setPhase] = useState<Phase>('wrapped');
  const [boxReady, setBoxReady] = useState(false);
  const [lidMoving, setLidMoving] = useState(false);
  const [wear, setWear] = useState<'no' | 'flying' | 'on'>('no');
  const name = inviterName.trim().split(/\s+/)[0];
  const gift = joined?.gift;
  const out = phase === 'out';
  const step = !joined ? 'ask' : out ? 'gift' : 'joined';
  const wearable = !!gift && !isBox(gift);
  const worn = wear === 'on';
  const look = resolvedIndices && gift && wearable && worn ? { ...resolvedIndices, [gift.slot]: gift.riveIndex } : resolvedIndices;

  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [step]);

  useEffect(() => {
    const art = gift && ITEM_ART[`${gift.slot}:${gift.riveIndex}`];
    if (art) preload(art, { as: 'image' });
  }, [gift]);

  useEffect(() => {
    if (phase === 'opening') {
      const timer = window.setTimeout(() => {
        if (!reduce) playThwip({ duration: 0.3, reach: 0.9 });
        setPhase(reduce ? 'out' : 'rising');
      }, reduce ? 0 : lidMoving ? LID_OFF_MS : LID_MISSED_MS);
      return () => window.clearTimeout(timer);
    }
    if (phase === 'rising') {
      const timer = window.setTimeout(() => setPhase('out'), RISE_MS);
      return () => window.clearTimeout(timer);
    }
    if (phase === 'out') {
      setBusy(false);
      hapticSuccess();
      playCelebrate();
      me.current?.fireEmote('celebrate');
      friend.current?.fireEmote('celebrate');
    }
  }, [phase, lidMoving, reduce, setBusy]);

  useEffect(() => {
    if (wear === 'flying') {
      const timer = window.setTimeout(() => setWear('on'), reduce ? 0 : WEAR_MS);
      return () => window.clearTimeout(timer);
    }
    if (wear === 'on' && gift) {
      hapticSuccess();
      playEquip();
      me.current?.fireEmote(rarityEmote(gift.rarity));
    }
  }, [wear, reduce, gift]);

  const meet = () => {
    setMet(true);
    hapticImpact();
    if (canCue()) playPop(2);
    me.current?.fireEmote('love');
  };

  const join = async () => {
    if (!onJoin || busy) return;
    hapticTick();
    setBusy(true);
    setIssue(undefined);
    const problem = await onJoin();
    setBusy(false);
    if (problem) {
      setIssue(problem);
      return;
    }
    hapticSuccess();
    playSuccess();
    me.current?.fireEmote('love');
    friend.current?.fireEmote('love');
  };

  const unwrap = () => {
    if (!gift || phase !== 'wrapped') return;
    setBusy(true);
    setPhase('opening');
    hapticImpact();
    playBoxShake();
  };

  const wearIt = () => {
    if (!gift) return;
    hapticTick();
    setWear('flying');
    void equipReward(gift);
  };

  const { width, shift, padY, hatsY, faceY } = pondCamera({ stage, head: head.height, foot: foot.height, frontPad: true });
  const boxWidth = width * BOX_W;
  const boxHeight = boxWidth * BOX_RATIO;
  const boxTop = padY - boxHeight * 0.88;
  const room = hatsY - head.height;
  const itemSize = Math.max(96, Math.min(room * 0.92, width * 0.5, 230));
  const boxMiddle = boxTop + boxHeight / 2;
  const itemAt = wear === 'no'
    ? { x: 0, y: head.height + room / 2 - boxMiddle, scale: 1, rotate: 0 }
    : { x: width * (MY_PAD / 100 - 0.5), y: faceY - boxMiddle, scale: 0.4, rotate: -10 };

  const title = step === 'ask' ? name + ' wants to team up'
    : step === 'gift' ? gift?.name ?? ''
    : joined?.buddies ? 'You’re Goal Buddies!' : `You and ${name} are friends!`;
  const subtitle = step === 'ask' ? `Finish it together and you each get ${bonus} ${bonus === 1 ? 'fly' : 'flies'}.`
    : step === 'gift' ? <span className="inline-flex items-center gap-1.5 text-[#cdf49a]"><Check size={17} strokeWidth={4} aria-hidden />{worn ? 'You’re wearing it' : 'Added to your closet'}</span>
    : joined?.buddies ? `${name} will see when you finish it. There’s a gift for you, too.` : `${name} picked a gift for you.`;

  return (
    <div ref={stageRef} className={STAGE_BACKDROP}>
      {stage.width > 0 && (
        <PondDuo width={width} shift={shift} me={me} friend={friend} indices={look}
          partner={{ key: 'inviter', indices: inviterIndices ?? { skin: 0, hat: 0, body: 0, hand_item: 0 } }}
          friendDelay={340} met={met && !out} cheering={step !== 'ask'} paused={false} reduce={reduce} onMeet={meet} />
      )}

      {stage.width > 0 && (
        <div className={cn('absolute left-1/2 top-0 z-[6]', CAMERA)} style={{ transform: `translateY(${boxTop}px)` }}>
          {!(reduce && out) && <span aria-hidden className={cn(styles.shadow, 'absolute rounded-[50%] bg-[#173a12]/45 blur-[4px]')}
            style={{ animationDelay: LAND_DELAY, width: boxWidth * 0.9, height: boxWidth * 0.16, left: -boxWidth * 0.45, top: boxHeight * 0.8 }} />}
          <div className={cn(styles.box, 'absolute top-0')} style={{ animationDelay: LAND_DELAY, width: boxWidth, height: boxHeight, left: -boxWidth / 2 }}>
            {reduce || !boxReady ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/gift1.webp" alt="" className={cn('absolute bottom-[4.3%] left-[17%] w-[66%] object-contain', out && 'opacity-0')} />
            ) : null}
            {!reduce && (
              <div className={cn('pointer-events-none absolute inset-0', !boxReady && 'opacity-0')}>
                <GiftRive className="size-full" color={BOX_COLOR[gift?.rarity ?? giftRarity ?? 'common']} ambient="jump"
                  triggerOpen={phase !== 'wrapped'} onReady={() => setBoxReady(true)}
                  onOpenStart={() => { setLidMoving(true); playBoxPop(); }} />
              </div>
            )}
            {gift && !worn && (phase === 'rising' || out) && (
              <div className="pointer-events-none absolute inset-0 grid place-items-center" style={out ? undefined : { clipPath: RIM }}>
                <motion.div role="img" aria-label={gift.name} className="relative isolate grid shrink-0 place-items-center"
                  style={{ width: itemSize, height: itemSize, '--u': `${itemSize}px` } as React.CSSProperties}
                  initial={reduce ? false : { y: boxHeight * 0.24, scale: 0.24, rotate: -8 }}
                  animate={out ? itemAt : { y: boxHeight * -0.3, scale: 0.44, rotate: 6 }}
                  transition={reduce ? { duration: 0 } : wear === 'flying' ? { duration: WEAR_MS / 1000, ease: [0.5, 0, 0.7, 0.4] } : out ? { type: 'spring', duration: 0.75, bounce: 0.36 } : { duration: RISE_MS / 1000, ease: [0.2, 0.8, 0.3, 1] }}>
                  {out && wear === 'no' && <Glow />}
                  <div className={cn('relative size-full drop-shadow-[0_10px_10px_rgba(3,28,26,.35)]', out && wear === 'no' && moment.float)}>
                    {isBox(gift) ? <span className="absolute inset-[18%]"><BoxArt item={gift} /></span> : <ItemArt item={gift} />}
                  </div>
                  {out && <Burst />}
                </motion.div>
              </div>
            )}
          </div>
          {step === 'joined' && (
            <button type="button" tabIndex={-1} aria-hidden disabled={busy} onClick={unwrap}
              className="absolute top-0 cursor-pointer touch-manipulation outline-none" style={{ width: boxWidth, height: boxHeight, left: -boxWidth / 2 }} />
          )}
        </div>
      )}
      {out && <Confetti />}

      <StageHeader ref={headRef} height={head.height} step={step} title={title} subtitle={subtitle} heading={heading}>
        {goal && step !== 'gift' && (step === 'ask' || joined?.buddies) && (
          <div className={GOAL_CARD}><GoalFace text={goal.text} schedule={goal.schedule} /></div>
        )}
      </StageHeader>

      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[4] h-56 bg-[linear-gradient(transparent,rgba(8,48,44,.72))]" />
      <div ref={footRef} className="absolute inset-x-0 bottom-0 z-20 mx-auto max-w-[26rem]">
        <div key={step} className={cn(styles.rise, 'flex flex-col gap-2.5 px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] text-white')}>
          {issue && (
            <p role="alert" className="rounded-2xl bg-white px-3 py-2 text-center text-[14px] font-bold text-[#b3261e]">
              {issue === 'expired' ? 'This invite is no longer available.' : issue === 'joined' ? 'You already joined. Your gift is in your closet.' : 'Couldn’t join. Check your connection and try again.'}
            </p>
          )}
          {step === 'ask' ? (issue === 'expired' || issue === 'joined' ? (
            <button type="button" className={STAGE_PRIMARY} onClick={onClose}>Close</button>
          ) : (
            <>
              {!issue && <p className="text-balance pb-1 text-center text-[13px] font-bold leading-snug text-white/90 [text-shadow:0_1px_6px_rgba(3,28,26,.6)]">You’ll become friends, and {name}’s gift is yours.</p>}
              <button type="button" className={STAGE_PRIMARY} disabled={busy} onClick={() => void join()}>
                {busy && <Loader2 className="size-5 shrink-0 animate-spin" />}
                <span className="truncate">{busy ? 'Joining…' : 'Join ' + name}</span>
              </button>
              <button type="button" className={STAGE_SECONDARY} disabled={busy} onClick={onClose}>Not now</button>
            </>
          )) : step === 'joined' ? (
            <button type="button" className={STAGE_PRIMARY} disabled={busy} onClick={unwrap}>
              <Gift className="size-5" strokeWidth={2.8} /> Open your gift
            </button>
          ) : wearable && wear === 'no' ? (
            <>
              <button type="button" className={STAGE_PRIMARY} onClick={wearIt}>Put it on</button>
              <button type="button" className={STAGE_SECONDARY} onClick={onClose}>Keep it for later</button>
            </>
          ) : (
            <button type="button" className={STAGE_PRIMARY} onClick={onClose}><Check className="size-5" strokeWidth={3} /> Done</button>
          )}
        </div>
      </div>

      <button type="button" aria-label="Close" disabled={busy} onClick={onClose} className={cn(STAGE_CONTROL, 'right-3')}><X size={21} strokeWidth={2.8} /></button>
    </div>
  );
}
