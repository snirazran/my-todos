'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Heart } from 'lucide-react';
import { GoalArt } from '@/components/ui/buddy/GoalArt';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { useBuddyBonusFlies } from '@/hooks/useBuddyState';
import type { InviteMail } from '@/hooks/useFriendMail';
import { answerBuddyInvite, answerFriendRequest, type InviteAnswer } from '@/lib/friends/respond';
import { playCelebrate, playPop, playTick } from '@/lib/catchSounds';
import { hapticImpact, hapticSuccess, hapticTick } from '@/lib/haptics';
import { Burst, canCue, Glow, POP } from './MailFx';
import styles from './Moment.module.css';
import { MomentArt, MomentCopy, MomentFooter, momentLine, momentPrimary, momentQuiet, MomentStage, useMomentStage } from './MomentStage';

function copyFor(mail: InviteMail, bonus: number) {
  if (mail.kind === 'friend') {
    const name = mail.request.name || mail.request.frogName || 'Someone';
    return {
      title: `${name} wants to be friends`,
      subtitle: 'Friends send each other flies, stickers and gifts.',
      accept: 'Accept',
      doneTitle: `You and ${name} are friends!`,
      doneSubtitle: 'When they finish tasks, flies land in your pond.',
    };
  }
  const name = mail.invite.withName;
  return {
    title: `${name} wants to team up`,
    subtitle: `Finish it together and you each get ${bonus} ${bonus === 1 ? 'fly' : 'flies'}.`,
    accept: 'Join',
    doneTitle: 'You’re Goal Buddies!',
    doneSubtitle: `It’s on your list now. ${name} will see when you finish.`,
  };
}

export function InvitePopup({ mail, onClose }: { mail: InviteMail; onClose: () => void }) {
  return (
    <MomentStage label={mail.kind === 'friend' ? 'Friend request' : 'Goal Buddy invite'} zoom={1.2} frogAt="left"
      without={mail.kind === 'friend' ? mail.request.fromUserId : mail.invite.withUserId} onClose={onClose}>
      <InviteSteps mail={mail} />
    </MomentStage>
  );
}

function InviteSteps({ mail }: { mail: InviteMail }) {
  const { cheer, close, setBusy: setStageBusy, leaving } = useMomentStage();
  const reduce = !!useReducedMotion();
  const bonus = useBuddyBonusFlies();
  const partner = useRef<FrogHandle>(null);
  const [met, setMet] = useState(false);
  const [busy, setBusy] = useState<InviteAnswer>();
  const [error, setError] = useState('');
  const [accepted, setAccepted] = useState(false);
  const copy = copyFor(mail, bonus);
  const indices = mail.kind === 'friend' ? mail.request.indices : mail.invite.withIndices;

  useEffect(() => { setStageBusy(!!busy); }, [busy, setStageBusy]);

  function meet() {
    setMet(true);
    hapticImpact();
    if (canCue()) playPop(2);
    cheer('love');
  }

  async function answer(action: InviteAnswer) {
    if (busy) return;
    hapticTick();
    playTick();
    setBusy(action);
    setError('');
    try {
      if (mail.kind === 'friend') await answerFriendRequest(mail.request.id, action);
      else await answerBuddyInvite(mail.invite.bondId, action);
      if (action === 'accept') {
        hapticSuccess();
        playCelebrate();
        setAccepted(true);
        cheer('celebrate');
        partner.current?.fireEmote('celebrate');
      } else close();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Try again.');
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <>
      <MomentCopy title={accepted ? copy.doneTitle : copy.title}>
        <p className={momentLine}>{accepted ? copy.doneSubtitle : copy.subtitle}</p>
        {mail.kind === 'buddy' && (
          <div className="mt-4 flex max-w-full items-center gap-3 rounded-2xl bg-white py-3 pl-3 pr-5 text-left shadow-[0_4px_0_rgba(3,28,26,.25)] short:mt-2.5 short:py-2">
            <GoalArt text={mail.invite.text} />
            <div className="min-w-0">
              <p dir="auto" className="line-clamp-2 break-words text-[17px] font-black leading-tight text-[#234626]">{mail.invite.text}</p>
              {mail.invite.scheduleLabel && <p className="mt-0.5 text-[13px] font-bold text-[#4f7047]">{mail.invite.scheduleLabel}</p>}
            </div>
          </div>
        )}
      </MomentCopy>
      <MomentArt>
        <div className="absolute inset-x-0 bottom-0 grid h-[calc(var(--frog)*.42)] place-items-center">
          {accepted && <><Glow /><Burst /></>}
          {met && (
            <motion.span aria-hidden initial={reduce ? false : { scale: 0 }} animate={{ scale: accepted ? 1.45 : 1 }} transition={POP}>
              <Heart className={'size-[calc(var(--frog)*.24)] fill-[#ff7d86] text-white drop-shadow-[0_4px_6px_rgba(3,28,26,.35)] ' + styles.float} strokeWidth={2} />
            </motion.span>
          )}
        </div>
      </MomentArt>
      <div aria-hidden className="buddy-flow-frog absolute left-1/2 z-[16] aspect-[8/9] -scale-x-100"
        style={{ height: 'var(--frog)', top: 'calc(var(--pad) - var(--frog) * .79)', marginLeft: 'calc(var(--frog) * (.36 - .4444))' }}>
        {met && <span className={styles.enter + ' absolute inset-x-[17%] top-[74%] h-[9%] rounded-[50%] bg-[#173b15]/40 blur-[3px]'} />}
        <Frog ref={partner} width="100%" height="100%" indices={indices} visualOffsetY={0} paused={leaving} arrive="drop" greet="love" onArrived={meet}
          placeholder={<div className="absolute inset-0"><FrogSnapshot width="100%" height="100%" indices={indices} visualOffsetY={0} /></div>} />
      </div>
      <MomentFooter error={error}>
        {accepted ? <button type="button" className={momentPrimary} onClick={close}>Done</button> : <>
          <button type="button" className={momentPrimary} disabled={!!busy} onClick={() => void answer('accept')}>
            {busy === 'accept' ? 'One moment…' : copy.accept}
          </button>
          <button type="button" className={momentQuiet} disabled={!!busy} onClick={() => void answer('decline')}>Decline</button>
        </>}
      </MomentFooter>
    </>
  );
}
