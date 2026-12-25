'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, Star, X } from 'lucide-react';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { playSuccess } from '@/lib/catchSounds';
import { hapticSelect, hapticSuccess } from '@/lib/haptics';
import { useAutoPopupHold } from '@/lib/popupGate';
import type { VoteReveal, VoteView } from '@/lib/prompts/voteTypes';
import { cn } from '@/lib/utils';
import { QuestionBackdrop, QuestionOptions, QuestionSparks } from './QuestionOptions';

const SUSPENSE_MS = 900;
const PRIMARY = 'flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[16px] bg-primary px-4 py-2 text-center text-[16.5px] font-black leading-tight text-primary-foreground shadow-[0_4px_0_hsl(var(--primary)/0.55)] transition-[transform,opacity] active:translate-y-[3px] active:shadow-none disabled:opacity-80';
const SECONDARY = 'flex min-h-11 w-full items-center justify-center rounded-[14px] px-4 text-[15px] font-black text-[#5b4413] hover:bg-black/5 dark:text-white/80 dark:hover:bg-white/10';
const FROG = { width: 170, height: 191 };

function verdict(view: VoteView, reveal: VoteReveal) {
  const picked = view.options.find((option) => option.id === reveal.theirs)?.label ?? '';
  const label = picked.includes(' ') ? `“${picked}”` : picked;
  const who = view.name || 'Your friend';
  if (view.viewer === 'self') return { title: `You picked ${label}`, note: 'Your friends see this after they vote.' };
  if (reveal.mine === reveal.theirs) return { title: `You both picked ${label}!`, note: `No wonder you and ${view.name || 'your friend'} get along.` };
  return { title: `${who} picked ${label}`, note: 'Time for a friendly argument.' };
}

function VoteShell({ close, centered, pinned, children, footer }: {
  close?: boolean;
  centered?: boolean;
  pinned?: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-full flex-col bg-[#fff3cb] text-[#263c23] dark:bg-[#26362b] dark:text-white">
      <QuestionBackdrop />
      {close && (
        <Link href="/" aria-label="Back to my frog"
          className="absolute right-3 top-[calc(env(safe-area-inset-top)+0.625rem)] z-20 grid size-11 place-items-center rounded-full bg-card text-muted-foreground hover:text-foreground">
          <X className="size-5" strokeWidth={2.75} />
        </Link>
      )}
      <div className={cn('relative mx-auto flex w-full max-w-[34rem] flex-1 flex-col px-3 pb-3 pt-[calc(env(safe-area-inset-top)+clamp(1.125rem,50dvh_-_22.5rem,8rem))]', centered && 'justify-center')}>
        {children}
      </div>
      {footer && (
        <div className={cn('z-20 pt-1', pinned ? 'sticky bottom-0 bg-gradient-to-t from-[#fff3cb] from-80% to-transparent pt-4 dark:from-[#26362b]' : 'relative')}>
          <div className="mx-auto w-full max-w-[34rem] px-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">{footer}</div>
        </div>
      )}
    </div>
  );
}

export function QuestionVote({ view }: { view: VoteView }) {
  const reduce = useReducedMotion();
  const frog = useRef<FrogHandle | null>(null);
  const [picked, setPicked] = useState<string | null>(view.reveal?.mine ?? null);
  const [reveal, setReveal] = useState<VoteReveal | null>(view.reveal);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [request, setRequest] = useState<'idle' | 'sending' | 'sent' | 'friends'>('idle');
  useAutoPopupHold('question-vote', true);

  const signedIn = view.viewer !== 'visitor';
  const name = view.name || 'Your friend';
  const { promptId, viewer } = view;

  useEffect(() => {
    trackAnalyticsEvent('question_vote_opened', { prompt_id: promptId, source: viewer });
  }, [promptId, viewer]);

  const vote = async (optionId: string) => {
    if (saving || reveal) return;
    hapticSelect();
    setPicked(optionId);
    setSaving(true);
    setError(null);
    try {
      const [res] = await Promise.all([
        fetch(`/api/vote/${view.code}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ optionId }),
        }),
        new Promise((resolve) => setTimeout(resolve, reduce ? 0 : SUSPENSE_MS)),
      ]);
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.reveal) throw new Error(payload.error || 'Could not save your vote. Please try again.');
      const result = payload.reveal as VoteReveal;
      setPicked(result.mine);
      setReveal(result);
      hapticSuccess();
      playSuccess();
      frog.current?.fireEmote(result.mine === result.theirs ? 'celebrate' : 'surprised');
      trackAnalyticsEvent('question_voted', { prompt_id: promptId, source: viewer });
    } catch (err) {
      setPicked(null);
      setError(err instanceof TypeError ? 'You seem to be offline. Please try again.'
        : err instanceof Error ? err.message : 'Could not save your vote. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const addFriend = async () => {
    setRequest('sending');
    setError(null);
    try {
      const res = await fetch('/api/friends/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: view.friendCode, source: 'link' }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error();
      hapticSuccess();
      frog.current?.fireEmote('love');
      setRequest(payload.autoAccepted || payload.alreadyFriends ? 'friends' : 'sent');
    } catch {
      setRequest('idle');
      setError('Could not send the friend request. Please try again.');
    }
  };

  const outcome = reveal && verdict(view, reveal);
  const status = saving ? 'Peeking at both picks…' : `${name} already picked. Tap yours to see it.`;

  const footer = !reveal ? (
    <p className="py-2 text-center text-[13px] font-bold text-[#6d5420] dark:text-white/70">
      {signedIn ? 'One vote each. No switching after.' : 'One vote each. No account needed.'}
    </p>
  ) : viewer === 'visitor' ? (
    <div className="grid gap-2">
      <a href={`/welcome?friend=${encodeURIComponent(view.friendCode)}`} className={PRIMARY}>Get my own frog</a>
      <p className="text-balance text-center text-[13px] font-bold text-[#6d5420] dark:text-white/70">
        It asks you fun questions and eats when you finish your to-dos. Free.
      </p>
    </div>
  ) : viewer === 'member' ? (
    <div className="grid gap-1.5">
      <button type="button" onClick={() => void addFriend()} disabled={request !== 'idle'} className={PRIMARY}>
        {(request === 'sent' || request === 'friends') && <Check size={19} strokeWidth={3.5} />}
        {request === 'sending' ? 'Sending…' : request === 'sent' ? 'Friend request sent'
          : request === 'friends' ? 'You’re friends now' : `Add ${view.name || 'them'} as a friend`}
      </button>
      <Link href="/" className={SECONDARY}>Back to my frog</Link>
    </div>
  ) : (
    <Link href="/" className={PRIMARY}>Back to my frog</Link>
  );

  return (
    <VoteShell close={signedIn} pinned={!!reveal} footer={footer}>
      <div className="flex items-center justify-center gap-1.5 px-12 text-center text-xs font-black uppercase tracking-widest text-[#79521b] dark:text-amber-200">
        <Star aria-hidden size={16} fill="#ffca39" strokeWidth={2.5} className="shrink-0" />
        {viewer === 'self' ? 'Your question' : <><span className="min-w-0 truncate">{name}</span> asks</>}
        <Star aria-hidden size={16} fill="#ffca39" strokeWidth={2.5} className="shrink-0" />
      </div>
      <h1 className="mx-auto mt-3 max-w-md text-balance px-5 text-center text-[28px] font-black leading-[1.16] tracking-tight narrow:text-[23px] [@media(max-height:700px)]:text-[22px]">
        {view.question}
      </h1>
      <div className="relative z-10 flex h-[144px] shrink-0 items-end justify-center [@media(max-height:700px)]:h-[100px]">
        <QuestionSparks />
        <div className="relative -mb-[39px] origin-[50%_79%] [@media(max-height:700px)]:scale-[0.72]">
          <motion.div initial={false} animate={{ y: !reduce && saving ? -5 : 0 }} transition={{ duration: reduce ? 0 : 0.18 }}>
            <Frog ref={frog} {...FROG} indices={view.indices} visualOffsetY={0} arrive="drop" ignoreIdlePause />
          </motion.div>
        </div>
      </div>
      <div className="relative rounded-[28px] bg-card p-5 text-foreground shadow-[0_4px_0_#82591d30,0_8px_30px_#75551a12] narrow:p-3.5 [@media(max-height:700px)]:p-3">
        <div aria-live="polite" className="mb-4 flex min-h-12 flex-col items-center justify-center text-center [@media(max-height:700px)]:mb-2">
          {outcome ? (
            <motion.div initial={reduce || view.reveal ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
              <p className="text-balance text-[21px] font-black leading-tight tracking-tight [overflow-wrap:anywhere] narrow:text-[18px]">{outcome.title}</p>
              <p className="mt-1 text-sm font-bold text-muted-foreground">{outcome.note}</p>
            </motion.div>
          ) : (
            <p className="text-balance text-sm font-bold text-muted-foreground">{status}</p>
          )}
        </div>
        <QuestionOptions options={view.options} picked={picked} disabled={saving} onPick={(id) => void vote(id)}
          results={reveal && { ...reveal, friends: [] }}
          marked={reveal && viewer !== 'self' ? { optionId: reveal.theirs, label: view.name ? `${view.name}’s pick` : 'Their pick' } : null} />
        {error && <p role="alert" className="mt-3 text-center text-[13px] font-bold text-destructive">{error}</p>}
      </div>
    </VoteShell>
  );
}

export function QuestionVoteMissing({ signedIn }: { signedIn: boolean }) {
  useAutoPopupHold('question-vote', true);
  return (
    <VoteShell centered>
      <div className="flex flex-col items-center gap-3 px-4 text-center">
        <Frog {...FROG} indices={{}} visualOffsetY={0} arrive="drop" ignoreIdlePause />
        <h1 className="text-balance text-[28px] font-black leading-[1.16] tracking-tight">This question hopped away</h1>
        <p className="max-w-sm text-balance text-[15px] font-bold text-[#6d5420] dark:text-white/70">
          The link may be missing a few letters. Ask your friend to send it again.
        </p>
        <div className="mt-3 w-full max-w-sm">
          {signedIn ? <Link href="/" className={PRIMARY}>Back to my frog</Link>
            : <a href="/welcome" className={PRIMARY}>Get my own frog</a>}
        </div>
      </div>
    </VoteShell>
  );
}
