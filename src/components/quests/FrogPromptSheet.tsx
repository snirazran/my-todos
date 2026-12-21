'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useSWR from 'swr';
import { shareLink } from '@/lib/share';
import { SITE_URL } from '@/lib/seo';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { BookHeart, Lock, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { SheetEnteredContext, useEntrance } from '@/lib/sheetEntered';
import Frog, { type WardrobeSlot } from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { warmFrogStamps } from '@/lib/frogStampEngine';
import { riveDevicePixelRatio } from '@/lib/riveLoader';
import { useKeyboardInset } from '@/components/ui/quick-add/useKeyboardInset';
import { useWardrobeIndices } from '@/hooks/useWardrobeIndices';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { readCachedBackground } from '@/hooks/useBackgrounds';
import { DEFAULT_BACKGROUND_IMAGES } from '@/lib/backgrounds/constants';
import { CommunityQuestion, type PromptResults } from './CommunityQuestion';
import { nextQuestionInvite } from './questionInvites';
import { hapticSelect, hapticSuccess } from '@/lib/haptics';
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

function PondScene({
  look,
  frogWidth,
  seat,
  image,
  className,
  children,
  showFrog = true,
}: {
  look: FrogLook;
  frogWidth: number;
  seat: string;
  image: 'mobile' | 'tablet';
  className?: string;
  children?: React.ReactNode;
  showFrog?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const src = useMemo(() => {
    const cached = readCachedBackground()?.images;
    return cached?.[image] || cached?.mobile || DEFAULT_BACKGROUND_IMAGES[image];
  }, [image]);
  const frogHeight = Math.round(frogWidth * 1.125);
  return (
    <div className={cn('relative overflow-hidden', className)}>
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-sky-300 via-emerald-200 to-emerald-300 dark:from-sky-950 dark:via-emerald-950 dark:to-emerald-900"
      >
        {!failed && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt=""
            draggable={false}
            onError={() => setFailed(true)}
            className="h-full w-full object-cover object-bottom"
          />
        )}
        <div className="absolute inset-0 dark:bg-black/25" />
      </div>
      {children}
      {showFrog && (
      <div
        className="pointer-events-none absolute inset-x-0 flex justify-center"
        style={{ bottom: seat }}
      >
        <span
          aria-hidden="true"
          className="absolute bottom-0 left-1/2 h-3.5 w-[46%] max-w-[9rem] -translate-x-1/2 rounded-[50%] bg-black/20 blur-[6px]"
        />
        <div style={{ marginBottom: -Math.round(frogHeight * 0.045) }}>
          <Frog
            width={frogWidth}
            height={frogHeight}
            indices={look}
            arrive="rise"
            greet="hop"
          />
        </div>
      </div>
      )}
    </div>
  );
}

function AskEyebrow({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-[12px] font-black uppercase tracking-[0.1em] text-primary dark:bg-primary/20">
      {name} asks
    </span>
  );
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
    <div className="grid grid-cols-5 gap-2">
      {options.map((option) => {
        const active = picked === option.id;
        return (
          <button
            key={option.id}
            type="button"
            disabled={disabled}
            onClick={() => onPick(option.id)}
            aria-pressed={active}
            className={cn(
              'flex flex-col items-center gap-1.5 rounded-[18px] border-2 px-1 pb-2.5 pt-3 transition-[transform,border-color,background-color] duration-150 active:scale-95',
              active
                ? 'border-primary bg-primary/10'
                : 'border-border/70 bg-card hover:border-primary/30',
            )}
          >
            <span
              className={cn(
                'text-[30px] leading-none transition-transform duration-200',
                active ? 'scale-[1.18]' : picked ? 'opacity-55 grayscale-[0.4]' : '',
              )}
            >
              {option.emoji}
            </span>
            <span
              className={cn(
                'text-[12px] font-black',
                active ? 'text-primary' : 'text-foreground/75',
              )}
            >
              {option.label}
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
    if (answered && block?.promptId && isCommunity(block.promptKind)) {
      const controller = new AbortController();
      void fetch(`/api/quests/prompt/results?promptId=${encodeURIComponent(block.promptId)}`, { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!data) throw new Error();
          if (!controller.signal.aborted) {
            setResults(data);
            setPicked(data.mine ?? null);
          }
        })
        .catch(() => { if (!controller.signal.aborted) setError("Couldn’t load the votes. Reopen this question to try again."); });
      return () => controller.abort();
    }
  }, [open, block?.promptId]);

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
      {saving ? 'Saving…' : isCommunity(kind) ? 'Cast my vote' : kind === 'journal' ? 'Save entry' : 'Done'}
    </button>
  );

  const roundClose = (tone: 'light' | 'dark') => (
    <button
      type="button"
      onClick={close}
      aria-label="Close question"
      className={cn(
        'grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors active:scale-95',
        tone === 'light'
          ? 'bg-white/20 text-white hover:bg-white/30'
          : 'bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground',
      )}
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
  const journalBody = (
    <div className={cn('relative mx-auto flex min-h-0 w-full max-w-[38rem] flex-1 flex-col', compactJournal ? 'gap-2' : 'gap-5 short:gap-3')}>
      <div className="flex shrink-0 items-center justify-between">
        <span className="inline-flex items-center gap-2 pl-1 font-black tracking-tight text-[#315128] dark:text-emerald-100">
          <BookHeart aria-hidden size={22} strokeWidth={2.5} /> My journal
        </span>
        <div className="rounded-full bg-card">{roundClose('dark')}</div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-[24px] border border-black/5 bg-card shadow-[0_3px_0_#cdddc4,0_6px_0_#fff,0_8px_0_#42643733] dark:shadow-[0_4px_0_#101d14]">
        <div className={cn('relative shrink-0 px-6 narrow:px-4', compactJournal ? 'pt-3' : 'pt-5')}>
          <div className={cn('flex items-center gap-2', !compactJournal && 'min-h-[70px]')}>
            <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
              <span className="max-w-full truncate text-sm font-black text-primary">{askName} asks</span>
              <time dir="auto" className="text-[13px] font-bold text-muted-foreground">{todayLabel()}</time>
            </div>
            {!compactJournal && (
              <div className="relative -my-3 h-[88px] w-[106px] shrink-0">
                <div aria-hidden className="absolute inset-x-3 bottom-0 h-3 rounded-[50%] bg-primary/15" />
                <FrogSnapshot indices={look} width={114} height={128} visualOffsetY={0} className="absolute -top-[19px]" />
              </div>
            )}
          </div>
          <h2 id="frog-prompt-question" className={cn('text-balance font-black leading-[1.18] tracking-tight text-foreground',
            compactJournal ? 'my-2 text-lg' : 'mb-4 mt-3 text-[25px] narrow:text-[21px] lg:text-[30px]')}>
            {question}
          </h2>
        </div>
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
        <div className="flex shrink-0 items-center justify-between px-5 py-3">
          {privacyNote}
          <span className="text-xs font-bold tabular-nums text-muted-foreground">{text.length} / {TEXT_MAX}</span>
        </div>
      </div>
      {errorLine}
      <div className="shrink-0 pt-1">{submitButton}</div>
    </div>
  );

  const choiceOptions = (
    <>
      <CheckinOptions
          options={options}
          picked={picked}
          disabled={answered || saving}
          onPick={pick}
        />
      {kind === 'checkin' && <div className="mt-3 flex justify-center">{privacyNote}</div>}
      {errorLine}
    </>
  );

  const choiceBody = (
    <>
      <div className="flex flex-col items-center text-center">
        <AskEyebrow name={askName} />
        <h2
          id="frog-prompt-question"
          className="mt-3 max-w-[24rem] text-balance text-[23px] font-black leading-[1.18] text-foreground lg:text-[30px]"
        >
          {question}
        </h2>
      </div>
      <div className="mt-5">{choiceOptions}</div>
    </>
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

  const journal = (
    <motion.div
      key="journal"
      {...phaseMotion}
      transition={{ duration: 0.32, ease: EASE }}
      className="relative flex min-h-0 flex-1 flex-col bg-[#e9f2de] px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] dark:bg-[#213224] narrow:px-3 lg:py-8"
      style={{ paddingBottom: `calc(${inset}px + 1rem + ${inset ? '0px' : 'env(safe-area-inset-bottom)'})` }}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 text-[#65924a]/[0.065] dark:text-white/[0.03]"
        style={{ backgroundImage: 'linear-gradient(90deg,currentColor 50%,transparent 50%),linear-gradient(currentColor 50%,transparent 50%)', backgroundSize: '36px 36px' }} />
      {journalBody}
    </motion.div>
  );

  const mobileChoice = (
    <motion.div
      key="ask"
      {...phaseMotion}
      transition={{ duration: 0.32, ease: EASE }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <PondScene
        look={look}
        frogWidth={200}
        image="mobile"
        seat="0px"
        showFrog={false}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="absolute right-4 top-[calc(0.75rem+env(safe-area-inset-top))] z-20">
          {roundClose('light')}
        </div>
        <div className="flex min-h-0 flex-1 flex-col px-3 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-[calc(env(safe-area-inset-top)+4rem)] [justify-content:safe_center]">
          <div className="relative z-20 mx-auto w-full max-w-[22rem] shrink-0 px-2">
            <div className="rounded-[26px] bg-white px-5 py-4 shadow-[0_12px_28px_-14px_rgba(0,0,0,0.45)] dark:bg-card">
              <h2
                id="frog-prompt-question"
                className="text-balance text-center text-[21px] font-black leading-[1.2] text-foreground"
              >
                {question}
              </h2>
            </div>
            <svg
              aria-hidden="true"
              viewBox="0 0 44 30"
              className="absolute -bottom-[22px] left-1/2 h-6 w-9 -translate-x-1/2 fill-white dark:fill-card"
            >
              <path d="M2 0 H42 C32 5 26 14 22 30 C18 14 12 5 2 0 Z" />
            </svg>
          </div>
          <div className="pointer-events-none relative z-10 flex shrink-0 justify-center" style={{ marginTop: -109 }}>
            <Frog width={196} height={221} indices={look} arrive="rise" greet="hop" />
          </div>
          <div className="relative flex min-h-0 shrink flex-col rounded-[30px] bg-[hsl(var(--board-list))] shadow-[0_14px_34px_-14px_rgba(0,0,0,0.45)] dark:bg-background" style={{ marginTop: -10 }}>
            <div className="no-scrollbar min-h-0 overflow-y-auto px-5 pb-2 pt-6">{choiceOptions}</div>
            {submitButton && <div className="shrink-0 px-5 pb-5 pt-3">{submitButton}</div>}
            {!submitButton && <div className="h-5 shrink-0" />}
          </div>
        </div>
      </PondScene>
    </motion.div>
  );

  const desktopContent = (
    <div className="flex w-full flex-col">
      {choiceBody}
      {submitButton && <div className="mt-6">{submitButton}</div>}
    </div>
  );

  return createPortal(
    <AnimatePresence>
      {open && block && (
        <motion.div
          key="frog-prompt"
          role="dialog"
          aria-modal="true"
          aria-labelledby="frog-prompt-question"
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 28 }}
          transition={{ duration: 0.28, ease: EASE }}
          onAnimationComplete={markEntered}
          className="fixed inset-0 z-[1300] flex flex-col overflow-hidden bg-[hsl(var(--board-list))] dark:bg-background"
        >
          <SheetEnteredContext.Provider value={entered}>
            {isCommunity(kind) ? (
              <CommunityQuestion question={question} options={options} look={lookReady ? look : undefined}
                loading={answered && !results} invitation={invitation}
                picked={picked} onPick={pick} results={results} disabled={answered || saving}
                shared={shared} onShare={() => void share()} close={roundClose('dark')}
                action={results || answered ? doneButton : submitButton} error={errorLine} />
            ) : kind === 'journal' ? journal : isDesktop ? (
              <div className="flex min-h-0 flex-1">
                <PondScene
                  look={look}
                  frogWidth={300}
                  image="tablet"
                  seat="2.5rem"
                  className="m-5 w-[44%] max-w-[38rem] rounded-[36px]"
                />
                <div className="relative flex min-h-0 flex-1 flex-col">
                  <div className="absolute right-6 top-6 z-10">{roundClose('dark')}</div>
                  <div className="no-scrollbar flex min-h-0 flex-1 overflow-y-auto px-10 py-16">
                    <div className="m-auto flex w-full max-w-[30rem]">{desktopContent}</div>
                  </div>
                </div>
              </div>
            ) : (
              <AnimatePresence mode="wait" initial={false}>
                {mobileChoice}
              </AnimatePresence>
            )}
          </SheetEnteredContext.Provider>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
