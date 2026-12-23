'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useSWR from 'swr';
import { shareLink } from '@/lib/share';
import { SITE_URL } from '@/lib/seo';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { BookHeart, Check, HeartPulse, Lock, X } from 'lucide-react';
import { STAGE_BACKDROP, STAGE_WINDOW } from '@/components/ui/stageWindow';
import { cn } from '@/lib/utils';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { SheetEnteredContext, useEntrance } from '@/lib/sheetEntered';
import type { WardrobeSlot } from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { warmFrogStamps } from '@/lib/frogStampEngine';
import { riveDevicePixelRatio } from '@/lib/riveLoader';
import { useKeyboardInset } from '@/components/ui/quick-add/useKeyboardInset';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { CommunityQuestion, type PromptResults } from './CommunityQuestion';
import { nextQuestionInvite } from './questionInvites';
import { hapticSelect, hapticSuccess } from '@/lib/haptics';
import { playSuccess } from '@/lib/catchSounds';
import type {
  QuestPromptKind,
  QuestPromptOption,
} from '@/lib/quests/types';

export type FrogPromptBlock = {
  id: string;
  promptId?: string;
  promptKind?: QuestPromptKind;
  promptQuestion?: string;
  promptPlaceholder?: string;
  promptOptions?: QuestPromptOption[];
  promptAnswered?: boolean;
};

type FrogLook = Partial<Record<WardrobeSlot, number>>;

const TEXT_MAX = 1000;
const EASE = [0.22, 1, 0.36, 1] as const;


function isCommunity(kind?: QuestPromptKind) {
  return kind === 'poll' || kind === 'this_or_that';
}

function todayLabel() {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  }).format(new Date());
}

function CheckinOptions({
  options,
  picked,
  disabled,
  onPick,
}: {
  options: QuestPromptOption[];
  picked: string | null;
  disabled: boolean;
  onPick: (id: string) => void;
}) {
  return (
    <div role="group" aria-labelledby="frog-prompt-question" className="grid gap-2.5 px-5 pb-2 narrow:px-3 short:gap-2">
      {options.map((option, index) => {
        const active = picked === option.id;
        return (
          <button
            key={option.id}
            type="button"
            disabled={disabled}
            onClick={() => onPick(option.id)}
            aria-pressed={active}
            className={cn(
              'flex min-h-14 items-center gap-3 rounded-[17px] border-2 py-1.5 pl-2 pr-4 text-left font-bold short:min-h-12 short:py-1',
              'motion-safe:transition-[transform,border-color,background-color] enabled:active:translate-y-0.5 focus-visible:ring-2 focus-visible:ring-primary',
              active
                ? 'border-primary bg-primary/10 text-primary shadow-[0_3px_0_hsl(var(--primary)/0.35)]'
                : 'border-border bg-card text-foreground enabled:hover:border-primary/55',
            )}
          >
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-[25px] leading-none short:size-9">
              {option.emoji || index + 1}
            </span>
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{option.label}</span>
            <span aria-hidden className={cn('grid size-6 shrink-0 place-items-center rounded-full',
              active ? 'bg-primary text-primary-foreground' : 'border-2 border-foreground/20')}>
              {active && <Check size={16} strokeWidth={3.5} />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function FrogPromptSheet({
  open,
  questId,
  block,
  frogName,
  timezone,
  onClose,
  onAnswered,
}: {
  open: boolean;
  questId: string | null;
  block: FrogPromptBlock | null;
  frogName?: string | null;
  timezone: string;
  onClose: () => void;
  onAnswered: (payload: { rewardSummary?: unknown }) => void | Promise<void>;
}) {
  const reduceMotion = useReducedMotion();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const [mounted, setMounted] = useState(false);
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<PromptResults | null>(null);
  const [shared, setShared] = useState(false);
  const [invitation, setInvitation] = useState<ReturnType<typeof nextQuestionInvite> | null>(null);
  const [typing, setTyping] = useState(false);
  const textRef = useRef<HTMLTextAreaElement | null>(null);
  const pendingReward = useRef<unknown>(null);
  const submitted = useRef(false);
  const { entered, markEntered } = useEntrance(open);
  const { indices, resolvedIndices } = useWardrobeIndices(open);
  const lookReady = !!resolvedIndices;
  const look = useMemo(
    () => ({ skin: indices.skin, hat: indices.hat, body: indices.body, hand_item: indices.hand_item, mood: 0 }) as FrogLook,
    [indices.skin, indices.hat, indices.body, indices.hand_item],
  );

  // The sheet is mounted alongside the quest list. Prepare the actual outfit
  // while it's closed so the first visible frame can use the cached stamp.
  useEffect(() => {
    if (!open && lookReady) return warmFrogStamps([look], Math.ceil(191 * riveDevicePixelRatio()));
  }, [open, lookReady, look]);

  useEffect(() => setMounted(true), []);
  useRegisterOpenSheet(open);

  const kind = block?.promptKind ?? 'journal';
  const options = block?.promptOptions ?? [];
  const answered = !!block?.promptAnswered;
  const { data: friend } = useSWR<{ code?: string }>(
    open && results && isCommunity(kind) ? '/api/friends/code' : null,
    (url: string) => fetch(url).then(res => res.ok ? res.json() : {}),
    { revalidateOnFocus: false },
  );
  const { inset } = useKeyboardInset(open && kind === 'journal' && typing && !isDesktop);

  useLayoutEffect(() => {
    if (!open) return;
    if (isCommunity(kind)) setInvitation(nextQuestionInvite());
    setText('');
    setPicked(null);
    setError(null);
    setResults(null);
    setShared(false);
    setTyping(false);
    pendingReward.current = null;
    submitted.current = false;
    if (answered && block?.promptId && kind !== 'journal') {
      const controller = new AbortController();
      void fetch(`/api/quests/prompt/results?promptId=${encodeURIComponent(block.promptId)}`, { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!data) throw new Error();
          if (!controller.signal.aborted) {
            if (isCommunity(kind)) setResults(data);
            else if (!data.mine) throw new Error();
            setPicked(data.mine ?? null);
          }
        })
        .catch(() => { if (!controller.signal.aborted) setError(kind === 'checkin'
          ? 'Couldn’t load your answer. Reopen this check-in to try again.'
          : 'Couldn’t load the votes. Reopen this question to try again.'); });
      return () => controller.abort();
    }
  }, [open, block?.promptId, answered, kind]);

  useEffect(() => {
    if (!open || kind !== 'journal' || answered) return;
    const timer = window.setTimeout(() => {
      textRef.current?.focus({ preventScroll: true });
    }, 420);
    return () => window.clearTimeout(timer);
  }, [open, kind, answered]);

  const finish = async () => {
    const reward = pendingReward.current;
    pendingReward.current = null;
    submitted.current = false;
    onClose();
    await onAnswered({ rewardSummary: reward ?? undefined });
  };

  const close = () => {
    if (submitted.current) {
      void finish();
      return;
    }
    onClose();
  };

  const submit = async () => {
    if (!block || !questId || saving) return;
    const optionId = kind === 'journal' ? undefined : picked ?? undefined;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/quests/prompt/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questId,
          objectiveId: block.id,
          timezone,
          text: kind === 'journal' ? text : undefined,
          optionId,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload?.error || 'Could not save your answer');
      hapticSuccess();
      playSuccess();
      pendingReward.current = payload.rewardSummary ?? null;
      submitted.current = true;
      if (payload.results) {
        setResults(payload.results);
        return;
      }
      await finish();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your answer');
    } finally {
      setSaving(false);
    }
  };

  const share = async () => {
    if (!block?.promptQuestion) return;
    const choice = options.find((option) => option.id === picked);
    const answer = choice ? `I picked ${choice.emoji ? `${choice.emoji} ` : ''}${choice.label}. ` : '';
    const choices = options.every(option => block.promptQuestion?.toLowerCase().includes(option.label.toLowerCase()))
      ? '' : `\n${options.map(option => option.label).join(' / ')}`;
    setError(null);
    const result = await shareLink({
      title: 'Join me on Frogress',
      text: `${block.promptQuestion}${choices}\n${answer}${invitation?.reply ?? 'What’s your pick?'}\n\nJoin me on Frogress 🐸 Let’s tackle a goal together and earn flies for our frogs.`,
      url: friend?.code ? `${SITE_URL}/?friend=${encodeURIComponent(friend.code)}` : SITE_URL,
      dialogTitle: 'Invite a friend',
      copyWithText: true,
    });
    setShared(result === 'copied');
    if (result === 'failed') setError('Couldn’t share the invite. Please try again.');
  };

  if (!mounted) return null;

  const askName = frogName?.trim() || 'Your frog';
  const question = block?.promptQuestion ?? '';
  const canSubmit = kind === 'journal' ? text.trim().length > 0 : !!picked;

  const pick = (id: string) => {
    hapticSelect();
    setPicked(id);
  };

  const errorLine = error && (
    <p role="alert" className="mt-3 text-center text-[13px] font-bold text-destructive">
      {error}
    </p>
  );

  const submitButton = answered ? null : (
    <button
      type="button"
      disabled={saving || !canSubmit}
      onClick={() => void submit()}
      className="h-[52px] w-full rounded-[16px] bg-primary text-[16.5px] font-black text-primary-foreground shadow-[0_4px_0_hsl(var(--primary)/0.55)] transition-[transform,opacity,box-shadow] active:translate-y-[3px] active:shadow-none disabled:bg-muted disabled:text-muted-foreground disabled:shadow-none"
    >
      {saving ? 'Saving…' : isCommunity(kind) ? 'Cast my vote' : kind === 'journal' ? 'Save entry' : 'Save check-in'}
    </button>
  );

  const roundClose = (
    <button
      type="button"
      onClick={close}
      aria-label="Close question"
      className="grid size-10 shrink-0 place-items-center rounded-full bg-muted/70 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:scale-95"
    >
      <X className="h-5 w-5" strokeWidth={2.75} />
    </button>
  );

  const privacyNote = (
    <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-muted-foreground">
      <Lock className="h-3 w-3" strokeWidth={2.75} />
      Only you can see this
    </span>
  );

  const compactJournal = inset > 0;
  const checkin = kind === 'checkin';
  const privatePromptBody = (
    <div className={cn('relative mx-auto flex min-h-0 w-full flex-col', checkin ? 'my-auto max-w-[32rem]' : 'max-w-[38rem] flex-1', compactJournal ? 'gap-2' : 'gap-5 short:gap-3')}>
      <div className="flex shrink-0 items-center justify-between">
        <span className="inline-flex items-center gap-2 pl-1 font-black tracking-tight text-[#315128] dark:text-emerald-100">
          {checkin
            ? <><HeartPulse aria-hidden size={22} strokeWidth={2.5} /> Daily check-in</>
            : <><BookHeart aria-hidden size={22} strokeWidth={2.5} /> My journal</>}
        </span>
        <div className="rounded-full bg-card">{roundClose}</div>
      </div>
      <div className={cn(!checkin && 'flex-1', 'flex min-h-0 flex-col overflow-y-auto overscroll-contain rounded-[24px] border border-black/5 bg-card shadow-[0_3px_0_#cdddc4,0_6px_0_#fff,0_8px_0_#42643733] dark:shadow-[0_4px_0_#101d14]')}>
        <div className={cn('relative shrink-0 px-6 narrow:px-4', compactJournal ? 'pt-3' : 'pt-5')}>
          <div dir="ltr" className="flex items-center gap-3">
            <div aria-hidden className={cn('relative shrink-0', compactJournal ? 'h-11 w-14' : '-ml-1 h-[68px] w-[88px]')}>
              <div className="absolute inset-x-2 bottom-[10%] h-[15%] rounded-[50%] bg-primary/15" />
              <FrogSnapshot indices={look} width={compactJournal ? 56 : 88} height={compactJournal ? 63 : 99}
                visualOffsetY={compactJournal ? -19 : -30} />
            </div>
            <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
              <span className="max-w-full truncate text-sm font-black text-primary">{askName} asks</span>
              <time dir="auto" className="text-[13px] font-bold text-muted-foreground">{todayLabel()}</time>
            </div>
          </div>
          <h2 id="frog-prompt-question" className={cn('text-balance font-black leading-[1.18] tracking-tight text-foreground',
            compactJournal ? 'my-2 text-lg' : 'mb-4 mt-3 text-[25px] narrow:text-[21px] lg:text-[30px]')}>
            {question}
          </h2>
        </div>
        {checkin ? (
          <CheckinOptions options={options} picked={picked} disabled={answered || saving} onPick={pick} />
        ) : (
          <div className="relative mx-5 flex min-h-24 flex-1 border-l-2 border-rose-200/70 pl-3 dark:border-rose-300/20 narrow:mx-4">
            <textarea
              aria-labelledby="frog-prompt-question"
              dir="auto"
              ref={textRef}
              value={text}
              disabled={answered}
              maxLength={TEXT_MAX}
              onChange={(event) => setText(event.target.value)}
              onFocus={() => setTyping(true)}
              onBlur={() => setTyping(false)}
              placeholder={answered ? 'Answered today' : block?.promptPlaceholder || 'Write anything…'}
              className="absolute inset-0 size-full resize-none bg-transparent bg-local px-3 text-[17px] font-medium leading-8 text-foreground caret-primary outline-none placeholder:text-muted-foreground/70 focus-visible:decoration-primary"
              style={{ backgroundImage: 'repeating-linear-gradient(transparent 0 31px, hsl(var(--primary) / 0.15) 31px 32px)' }}
            />
          </div>
        )}
        <div className="flex shrink-0 items-center justify-between gap-2 px-5 py-4">
          {privacyNote}
          {checkin ? (
            answered && !error && <span role="status" className="text-xs font-bold text-primary">{picked ? 'Saved' : 'Loading…'}</span>
          ) : <span className="text-xs font-bold tabular-nums text-muted-foreground">{text.length} / {TEXT_MAX}</span>}
        </div>
      </div>
      {errorLine}
      <div className="shrink-0 pt-1">
        {answered ? (
          <button type="button" onClick={close} className="h-[52px] w-full rounded-2xl bg-primary font-black text-primary-foreground">Done</button>
        ) : submitButton}
      </div>
    </div>
  );

  const doneButton = (
    <button
      type="button"
      onClick={() => void finish()}
      className="h-[52px] w-full rounded-[16px] bg-primary text-[16.5px] font-black text-primary-foreground shadow-[0_4px_0_hsl(var(--primary)/0.55)] transition-transform active:translate-y-[3px] active:shadow-none"
    >
      Done
    </button>
  );

  const phaseMotion = reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, y: 18 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: -12 },
      };

  const privatePrompt = (
    <motion.div
      key={kind}
      {...phaseMotion}
      transition={{ duration: 0.32, ease: EASE }}
      className={cn('relative flex min-h-0 flex-1 flex-col px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] narrow:px-3 lg:py-8',
        checkin ? 'bg-[#def3ed] dark:bg-[#14312d]' : 'bg-[#e9f2de] dark:bg-[#213224]')}
      style={{ paddingBottom: `calc(${inset}px + 1rem + ${inset ? '0px' : 'env(safe-area-inset-bottom)'})` }}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 text-[#65924a]/[0.065] dark:text-white/[0.03]"
        style={{ backgroundImage: 'linear-gradient(90deg,currentColor 50%,transparent 50%),linear-gradient(currentColor 50%,transparent 50%)', backgroundSize: '36px 36px' }} />
      {privatePromptBody}
    </motion.div>
  );

  return createPortal(
    <AnimatePresence>
      {open && block && (
        <motion.div
          key="frog-prompt"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: EASE }}
          onClick={(event) => { if (event.target === event.currentTarget && !saving && !text.trim()) close(); }}
          className={cn('fixed inset-0 z-[1300]', STAGE_BACKDROP)}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="frog-prompt-question"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 28 }}
            transition={{ duration: 0.28, ease: EASE }}
            onAnimationComplete={markEntered}
            className={cn(STAGE_WINDOW, 'absolute inset-0 flex flex-col overflow-hidden bg-[hsl(var(--board-list))] dark:bg-background framed:h-[min(46rem,calc(100dvh-2rem))] framed:w-[40rem]')}
          >
            <SheetEnteredContext.Provider value={entered}>
              {isCommunity(kind) ? (
                <CommunityQuestion question={question} options={options} look={lookReady ? look : undefined}
                  loading={answered && !results} invitation={invitation}
                  picked={picked} onPick={pick} results={results} disabled={answered || saving}
                  shared={shared} onShare={() => void share()} close={roundClose}
                  action={results || answered ? doneButton : submitButton} error={errorLine} />
              ) : privatePrompt}
            </SheetEnteredContext.Provider>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
