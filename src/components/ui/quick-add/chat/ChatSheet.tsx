'use client';

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import {
  ArrowUp,
  History,
  ChevronDown,
  Check,
  Maximize2,
  Minimize2,
  Pencil,
  Trash2,
  MessageCircleQuestion,
  ArrowDown,
  CircleCheck,
  CalendarDays,
  Bell,
  Clock3,
  Sun,
  Moon,
  Ellipsis,
  Lightbulb,
  Link2,
  Plus,
  Repeat2,
  Undo2,
  X,
} from 'lucide-react';
import { reminderKey, reminderLabels } from '@/lib/chatReminder';
import { editTarget, needsModel, leadTime } from './natural';
import { boardReply, firstTaskDate } from './useBoardChat';
import { Icon as AppIcon } from '@/components/ui/Icon';
import { FocusAreaSheet } from './FocusAreaSheet';
import { GoalArt } from '@/components/ui/buddy/GoalArt';
import { VoiceInput } from './VoiceInput';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { ymdLocal } from '@/components/ui/quick-add/utils';
import { useKeyboardInset } from '@/components/ui/quick-add/useKeyboardInset';
import {
  accept,
  adopt,
  agrees,
  deviceWeekend,
  ideas,
  isCurrent,
  preview,
  repeatText,
  respond,
  review,
  unsureTurn,
  sourceIndex,
  wantsUndo,
  weekdays,
  type ChatFriend,
  type Goal,
  type Turn,
  type Suggestion,
} from './conversation';
import { GoalEditor, dateLabel, type EditorView } from './GoalEditor';
import {
  adoptAnswer,
  advance,
  answerCommand,
  chooseTask,
  commandExample,
  detectCommand,
  fillCommand,
  reask,
  setScope,
  soundsLikeCommand,
  startCommand,
  type BoardTask,
  type Command,
  type CommandReply,
} from './commands';
import {
  afterChange,
  askAboutBoard,
  commandAction,
  CommandError,
  fetchBoardTasks,
  revertAction,
  settled,
} from './commandActions';
import { draftOf, type Draft } from './draft';
import { CommandBar, CommandCards } from './CommandCards';
import {
  hapticError,
  hapticSelect,
  hapticSuccess,
  hapticTick,
} from '@/lib/haptics';
import { playMiss, playTaskAdd, TASK_ADD_LEAD_MS } from '@/lib/catchSounds';
import { useChatSheet, reduceMotion } from './useChatSheet';
import { useSteadyKeyboard } from './useSteadyKeyboard';
import s from './chat.module.css';

import { createPortal } from 'react-dom';
import useSWR, { mutate } from 'swr';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import { TOAST_SURFACE_STYLE } from '@/components/providers/NotificationProvider';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import { autoTag } from '@/lib/tags/autoTagClient';
import type { QuickAddSheetProps, SavedTag } from '../types';
import {
  askFrog,
  ChatRateLimit,
  cancelInvite,
  createAction,
  editGoal,
  frogThinks,
  sendInvite,
  undoBatch,
  withTags,
  type ChatContext,
} from './taskActions';
import { BuddyTaskInvite } from '@/components/ui/buddy/BuddyTaskInvite';
import { useBuddyBonusFlies } from '@/hooks/useBuddyState';
import { mutateFriendsCaches } from '@/hooks/useFriendsSync';
import { trackAnalyticsEvent } from '@/lib/analytics/client';

type Filed = { batchId?: string; tags: SavedTag[]; fresh: boolean };

function SaveNotice({ turn, filed, busy, undo, dismiss }: {
  turn: Turn;
  filed: Filed | null;
  busy: boolean;
  undo: () => void;
  dismiss: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const expire = useEffectEvent(dismiss);
  useEffect(() => {
    const node = ref.current;
    if (!node || busy) return;
    let timer: number;
    let exit: Animation | undefined;
    const pause = () => {
      window.clearTimeout(timer);
      if (exit) {
        exit.onfinish = null;
        exit.cancel();
      }
    };
    const start = () => {
      pause();
      timer = window.setTimeout(() => {
        if (node.contains(document.activeElement)) return;
        if (reduceMotion() || !node.animate) return expire();
        // Retain the final frame until React unmounts the notice.
        exit = node.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(4px)' }],
          { duration: 150, easing: 'ease-out', fill: 'forwards' });
        exit.onfinish = () => expire();
      }, 4200);
    };
    start();
    node.addEventListener('focusin', pause);
    node.addEventListener('focusout', start);
    node.addEventListener('pointerdown', pause);
    node.addEventListener('pointerleave', start);
    return () => {
      pause();
      node.removeEventListener('focusin', pause);
      node.removeEventListener('focusout', start);
      node.removeEventListener('pointerdown', pause);
      node.removeEventListener('pointerleave', start);
    };
  }, [busy, filed]);
  const [tag] = filed?.tags ?? [];
  const more = (filed?.tags.length ?? 0) - 1;
  const summary = turn.command?.done ?? (filed?.fresh && !more ? 'New tag' : turn.updated ? 'Goal updated'
    : turn.goals.length > 1 ? turn.goals.length + ' goals added' : 'Goal added');
  const undoable = !turn.command || !!turn.command.undo?.length;
  return (
    <div ref={ref} className={s.saveNotice} style={TOAST_SURFACE_STYLE} dir="ltr">
      <span role="status">
        {!busy && <Check className="size-6 rounded-full bg-[#dcf6ad] p-1 text-[#27542c]" strokeWidth={4} aria-hidden />}
        {busy ? 'Undoing…' : summary}
        {!busy && tag && (
          <span className={s.filed} style={{ '--tag-color': tag.color } as CSSProperties}>
            <i aria-hidden />
            <bdi>{tag.name}</bdi>
            {more > 0 && <small>+{more}</small>}
          </span>
        )}
      </span>
      {undoable ? <button type="button" disabled={busy} onClick={undo}
        className="h-11 rounded-[14px] bg-primary/10 px-3.5 text-sm font-bold text-primary transition-colors hover:bg-primary/15 active:bg-primary/20 disabled:opacity-50">
        Undo
      </button> : <span className="h-11 w-2" aria-hidden />}
    </div>
  );
}

function TimeChoices({ title, time, onChoose, selected, disabled }: {
  title: string;
  time: string;
  onChoose: (time: string, pm: boolean) => void;
  selected?: boolean;
  disabled?: boolean;
}) {
  const [hour, minute] = time.split(':').map(Number);
  return (
    <div role="group" aria-label={'Time for ' + title} className={s.timeChoices}>
      {[false, true].map(pm => {
        const clock = String(hour % 12 + (pm ? 12 : 0)).padStart(2, '0') + time.slice(2);
        const label = (hour % 12 || 12) + (minute ? time.slice(2) : '') + (pm ? ' PM' : ' AM');
        const Icon = pm ? Moon : Sun;
        return (
          <button key={clock} type="button" disabled={disabled}
            aria-label={label + ' · ' + title}
            aria-pressed={selected ? time === clock : undefined}
            onClick={() => onChoose(clock, pm)}>
            <Icon size={17} aria-hidden />{label}
          </button>
        );
      })}
    </div>
  );
}

function GoalCard({
  goal,
  edit,
  picked,
  toggle,
  chooseTime,
}: {
  goal: Goal;
  edit: () => void;
  picked?: boolean;
  toggle?: () => void;
  chooseTime?: (time: string) => void;
}) {
  const days = repeatText(goal);
  const alert = reminderKey(goal.reminder);
  const body = (
    <>
      <span className={s.icon} aria-hidden>
        {goal.emoji}
      </span>
      <span className={s.details} dir="auto">
        <b className={goal.done ? s.done : ''}>
          {goal.title}
        </b>
        <span className={s.meta}>
          <span dir="ltr">
            {days ? <Repeat2 /> : <CalendarDays />}
            {days || dateLabel(goal.date)}
          </span>
          {goal.time && !chooseTime && (
            <span dir="ltr">
              <Clock3 />
              {goal.time}
            </span>
          )}
          {alert && <span dir="ltr" className={s.alertTime}><Bell />{reminderLabels[alert]}</span>}
          {goal.tag && <span dir="auto">{goal.tag}</span>}
        </span>
      </span>
    </>
  );
  if (toggle)
    return (
      <div className={s.card + ' ' + s.option} data-picked={picked || undefined}>
        <button
          className={s.choose}
          role="checkbox"
          aria-checked={!!picked}
          onClick={toggle}
        >
          <span className={s.tick} aria-hidden>
            <Check size={15} strokeWidth={3.2} />
          </span>
          {body}
        </button>
        {chooseTime && <TimeChoices title={goal.title} time={goal.time}
          selected disabled={!picked} onChoose={chooseTime} />}
        <button
          className={s.tweak}
          onClick={edit}
          aria-label={'Edit ' + goal.title}
        >
          <Pencil className={s.pencil} size={16} />
        </button>
      </div>
    );
  return (
    <button className={s.card} onClick={edit} aria-label={['Edit ' + goal.title, goal.time, alert && reminderLabels[alert]].filter(Boolean).join(', ')}>
      {body}
      {goal.done ? (
        <CircleCheck size={19} />
      ) : (
        <Pencil className={s.pencil} size={16} />
      )}
    </button>
  );
}

type Props = QuickAddSheetProps & {
  chat: ChatContext;
};
type Job = {
  label: string;
  run: () => Promise<Turn[]>;
  created?: boolean;
  undo?: boolean;
  edited?: Goal;
  status: string;
};
type Stored = { history: Turn[] };
const ANSWERS: Record<NonNullable<Command['ask']>, string> = {
  which: 'Or say its name…',
  same: 'Yes or no…',
  date: 'Or say a day…',
  time: 'Or say a time…',
  reminder: 'Or say how early…',
  note: 'Write the note…',
  steps: 'Milk, eggs, bread…',
  scope: 'Once or every time…',
  confirm: 'Yes or no…',
};
const STARTERS = ['Give me an idea', 'I want to read more', 'What should I do first?'];
function mirror(items: Turn[], goal: Goal) {
  return items.map((item) =>
    item.goals.length > 1 &&
    !item.proposal &&
    item.goals.some((g) => g.id === goal.id)
      ? { ...item, goals: item.goals.map((g) => (g.id === goal.id ? goal : g)) }
      : item,
  );
}
const sameTurn = (a?: Turn | null, b?: Turn | null) =>
  !!a && !!b && a.at === b.at && a.batchId === b.batchId;
const withinMinutes = (turn: Turn | undefined, minutes: number) =>
  !!turn && Date.now() - turn.at < minutes * 60 * 1000;
const FRESH_AFTER = 60 * 60 * 1000;
function stale(items: Turn[]) {
  if (!items.length) return false;
  const newest = Math.max(...items.map((turn) => turn.at || 0));
  return Date.now() - newest > FRESH_AFTER;
}
// Keep the transcript in history, but a dismissed question cannot interpret
// the next new goal as a reply or restore its action buttons.
function endQuestion(history: Turn[]): Turn[] {
  const last = history[history.length - 1];
  if (!last || last.batchId || last.invite?.bondId ||
      !(last.command?.ask || last.clarification || last.pending || last.askingAbout || last.offsetChoice || last.reviewSchedule))
    return history;
  return [...history.slice(0, -1), { at: last.at, text: last.text, reply: last.reply, goals: [] }];
}

function loadThread(key: string): Stored {
  const fallback = { history: [] };
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null');
    return Array.isArray(data?.history) &&
      data.history.every((t: Turn) => Array.isArray(t?.goals)) &&
      !stale(data.history)
      ? { history: endQuestion(data.history) }
      : fallback;
  } catch {
    return fallback;
  }
}

const PICK_MS = 360;
const TYPING_PAUSE_MS = 900;
const SLOW_SAVE_MS = 1200;

export default function ChatSheet({
  chat,
  open,
  initialText = '',
  defaultDateKey,
  defaultSectionId,
  daysOrder,
  onOpenChange,
}: Props) {
  const key = 'frogress.chat.v1.' + chat.accountId;
  const [{ history }, setThread] = useState<Stored>(() => chat.practice ? { history: [] } : loadThread(key));
  const [job, setJob] = useState<Job | null>(null);
  const [failed, setFailed] = useState(false);
  const [menu, setMenu] = useState<false | 'options' | 'help' | 'clear'>(false);
  const [away, setAway] = useState(false);
  const pinned = useRef(true);
  const options = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLDialogElement>(null);
  const editTrigger = useRef<HTMLButtonElement | null>(null);

  const [thread, setExpandedThread] = useState(false);
  const inline = !!chat.board && !thread;
  const [undone, setUndone] = useState(false);
  const [notice, setNotice] = useState<Turn | null>(null);
  const [filed, setFiled] = useState<Filed | null>(null);
  const firstBoardGoal = useRef<Turn | null>(null);
  const arrival = useRef<Promise<void> | undefined>(undefined);
  const [quiet, setQuiet] = useState(open);
  const [full, setFull] = useState(false);
  const [touch] = useState(() => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches);
  const [browse, setBrowse] = useState(false);
  const [changing, setChanging] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const focusAreas = (chat.focus?.areas ?? []).filter((area) => chat.focus?.selected.includes(area.id));
  const areaIdeas = focusAreas.flatMap((area) => area.ideas);
  const [edit, setEdit] = useState<[number, number] | null>(null);
  const [picker, setPicker] = useState<EditorView>(null);
  const leaving = useRef(false);
  const pressed = useRef(false);
  const startedOutside = useRef(false);
  const [hasDraft, setHasDraft] = useState(!!initialText.trim());
  const [temporary, setTemporary] = useState(false);
  const [warning, setWarning] = useState('');
  const [recording, setRecording] = useState(false);
  const voiceDraft = useRef(false);
  const typingTime = useRef({ input: 0, glance: 0 });
  const [look, setLook] = useState(0);
  function followTyping(value: string) {
    if (!inline || !value.trim() || reduceMotion()) return;
    const now = performance.now();
    const elapsed = now - typingTime.current.glance;
    const resumed = now - typingTime.current.input > 850;
    typingTime.current.input = now;
    // React to phrases and pauses, including continuous input without spaces.
    if (!hasDraft || (elapsed > 1400 && resumed) || (elapsed > 2100 && /[\s.!?,…]$/.test(value)) || elapsed > 3700) {
      typingTime.current.glance = now;
      // Pick a nonzero offset so consecutive reactions never match.
      const step = 1 + Math.floor(Math.random() * (look ? 3 : 4));
      setLook(look ? ((look - 1 + step) % 4) + 1 : step);
    }
  }
  const [thinking, setThinking] = useState('');
  const [localOnly, setLocalOnly] = useState(!frogThinks);
  const [peek, setPeek] = useState<ReturnType<typeof preview>>(() =>
    preview(initialText, defaultDateKey, deviceWeekend()),
  );
  const [draft, setDraft] = useState<Draft | null>(null);
  const settling = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(settling.current), [open]);
  const [picked, setPicked] = useState<{ text: string; ideas: Suggestion[] } | null>(null);
  const picking = useRef<typeof picked>(null);
  const busy = useRef(false);
  const interpretation = useRef<symbol | null>(null);
  useLayoutEffect(() => {
    if (!open) return;
    return () => {
      if (interpretation.current) busy.current = false;
      interpretation.current = null;
    };
  }, [open]);
  const retryAfter = useRef(0);
  const nextReaction = useRef<'hop' | 'love' | 'loveShy' | 'question' | null>(
    null,
  );
  const input = useRef<HTMLTextAreaElement>(null);
  const frog = useRef<FrogHandle>(null);
  const log = useRef<HTMLDivElement>(null);
  const { dialog, sheet, handle, resize, close } = useChatSheet(
    open,
    full,
    setFull,
    () => onOpenChange(false),
    inline,
    touch,
  );
  const refocus = () => {
    if (!touch) input.current?.focus({ preventScroll: true });
  };
  const onRecording = useCallback((active: boolean) => {
    setRecording(active);
    if (active) setBrowse(false);
  }, []);
  const viewport = useKeyboardInset(open);
  useSteadyKeyboard(open && inline, input);
  // Keep the last task reachable above the dock, including a visual viewport
  // reduced by the software keyboard. The sheet itself never scrolls the page.
  useLayoutEffect(() => {
    if (!open || !inline) return;
    const panel = sheet.current;
    const main = document.getElementById('main-scroll');
    if (!main || !panel) return;
    const measure = () => {
      const height = main.getBoundingClientRect().bottom - panel.getBoundingClientRect().top;
      main.style.setProperty('--composer-space', Math.ceil(Math.max(0, height) + 64) + 'px');
    };
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    measure();
    return () => {
      observer.disconnect();
      main.style.removeProperty('--composer-space');
    };
  }, [open, inline, sheet, viewport.height, viewport.offsetTop, viewport.inset]);

  useLayoutEffect(() => {
    const main = document.getElementById('main-scroll');
    if (!open || !inline || !main) return;
    arrival.current = undefined;
    const from = main.scrollTop;
    if (from < 2) return;
    const behavior = reduceMotion() ? 'instant' : 'smooth';
    main.scrollTo({ top: 0, behavior });
    return () => {
      if (!arrival.current) main.scrollTo({ top: from, behavior });
    };
  }, [open, inline]);

  // Anchor the tint to the actual list edge, independent of the Rive layout.
  useLayoutEffect(() => {
    if (!open || !inline) return;
    const root = dialog.current;
    const main = document.getElementById('main-scroll');
    const list = main?.querySelector<HTMLElement>('[data-fly-sheet]');
    if (!root || !main || !list) return;
    const track = () => {
      const top = list.getBoundingClientRect().top - root.getBoundingClientRect().top;
      root.style.setProperty('--list-top', Math.max(-32, top) + 'px');
    };
    const observer = new ResizeObserver(track);
    observer.observe(root);
    observer.observe(main);
    observer.observe(list);
    if (list.parentElement) observer.observe(list.parentElement);
    main.addEventListener('scroll', track, { passive: true });
    track();
    return () => {
      main.removeEventListener('scroll', track);
      observer.disconnect();
    };
  }, [open, inline, dialog, viewport.offsetTop]);
  const last = history.length - 1;
  const { data: profile } = useSWR<{ frogName?: string }>(
    open ? '/api/user' : null,
    bootstrapFetcher,
    { revalidateOnFocus: false },
  );
  const name = profile?.frogName?.trim() || 'Your frog';
  const { data: circle } = useSWR<{ friends?: ChatFriend[] }>(
    open ? '/api/friends/names' : null,
    bootstrapFetcher,
    { revalidateOnFocus: false },
  );
  const bonus = useBuddyBonusFlies(open);
  const [link, setLink] = useState<{
    taskId: string;
    title: string;
    open: boolean;
  } | null>(null);
  useRegisterOpenSheet(open && (!inline || !!edit));
  const recent = history[last];
  const { data: boardTasks, mutate: refreshTasks } = useSWR<BoardTask[]>(
    open && chat.board ? 'chat-board-tasks:' + chat.accountId : null,
    fetchBoardTasks,
    { revalidateOnFocus: false },
  );
  const asked = quiet ? undefined : recent?.command?.ask;
  const speaker = chat.board?.speak;
  const keyboard = viewport.inset + viewport.offsetTop > 80;
  const cramped = keyboard && (viewport.height ?? 0) < 440;
  const hasGoals = !!chat.board && (!!boardTasks?.length || chat.tasks.some((task) => !task.completed));
  const awaitingChoice = recent && (recent.proposal || !!recent.command?.ask || recent.invite?.step === 'ask' ||
    recent.invite?.step === 'who' || recent.invite?.step === 'link' || (!recent.batchId && (
      recent.askingAbout || recent.clarification || recent.pending || recent.choices?.length)));
  const continuing = recent && !quiet;
  const clear = (!!job && !failed && !picked) || !!notice || undone;
  const adding = inline && !!job?.created && !failed && !picked;
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!adding) return;
    const timer = window.setTimeout(() => setSlow(true), SLOW_SAVE_MS);
    return () => {
      window.clearTimeout(timer);
      setSlow(false);
    };
  }, [adding]);
  const starting = inline && !clear && (browse || !continuing || !!picked);
  const canChange = starting && hasGoals && changing && !hasDraft;
  const showAnswer = !!continuing && !undone && !hasDraft && !recording && !job && !thinking && !browse;
  useLayoutEffect(() => {
    if (!inline || !speaker) return;
    if (!open) {
      // Leave a successful reply readable while the input gives way to Undo.
      if (!notice || !sameTurn(notice, recent) || job) return;
      const firstGoal = sameTurn(notice, firstBoardGoal.current);
      speaker(firstGoal ? 'When you’re done, tap the fly. I’ll catch it!' : boardReply(notice));
      const timer = window.setTimeout(() => speaker(null), firstGoal ? 3500 : 1800);
      return () => {
        window.clearTimeout(timer);
        speaker(null);
      };
    }
    const example = commandExample(boardTasks ?? []);
    const reply = recording ? (example ? 'I’m listening… Try “' + example + '”.' : 'I’m listening…')
      : undone ? 'Poof. Undone.'
      : thinking ? (cramped ? '' : 'Hmm, let me think…')
      : adding ? (slow ? 'One sec, adding it…' : '')
      : continuing ? boardReply(recent)
      : cramped ? ''
      : hasDraft ? (touch ? 'Tap the arrow when you’re ready.' : 'Press Enter when you’re ready.')
      : canChange ? 'What should I change?'
      : 'What’s next? Type it, say it or tap an idea.';
    speaker(reply);
    return () => speaker(null);
  }, [speaker, continuing, recent, undone, recording, inline, open, canChange, hasDraft, cramped, touch, quiet, notice, job, thinking, adding, slow, boardTasks]);

  // A confirmed creation hands off to the board immediately. Keep a new
  // draft or an unanswered prompt intact if it arrived during the request.
  const finishSave = useEffectEvent(() => {
    if (!input.current?.value.trim() && !voiceDraft.current) close();
  });
  useLayoutEffect(() => {
    if (!open || !inline || edit || browse || job || thinking || recording || hasDraft ||
        warning || awaitingChoice || quiet || (!undone && !notice)) return;
    if (notice && !notice.updated && !notice.command && !undone) {
      if (!input.current?.value.trim() && !voiceDraft.current) close(true);
      return;
    }
    let active = true;
    const timer = window.setTimeout(async () => {
      // A slow refresh or a long scroll must not cut off the landing.
      if (!undone) await arrival.current;
      if (active) finishSave();
    }, undone ? 1150 : 1750);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, inline, edit, browse, job, thinking, recording, hasDraft, warning, awaitingChoice, quiet, undone, notice]);

  function persist(items: Turn[]) {
    setNotice(null);
    setUndone(false);
    setQuiet(false);
    const data = { history: items.slice(-150) };
    setThread(data);
    if (chat.practice) return;
    try {
      localStorage.setItem(key, JSON.stringify({ history: endQuestion(data.history) }));
    } catch {
      setTemporary(true);
    }
  }
  // Committed writes can finish in the background. Clarifications and
  // unconfirmed time choices belong only to this opening.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (!open) {
      const archived = endQuestion(history);
      if (archived !== history) setThread({ history: archived });
      if (thinking) setThinking('');
    }
  }
  if (notice && (hasDraft || browse || recording || thread || warning || awaitingChoice || thinking)) {
    setNotice(null);
  }
  if (open && !wasOpen) {
    setNotice(null);
    setHasDraft(!!initialText.trim());
    setPeek(preview(initialText, defaultDateKey, deviceWeekend()));
    setDraft(sketch(initialText));
    setAway(false);
    setFull(false);
    setExpandedThread(false);
    setUndone(false);
    setQuiet(!job && !thinking);
    setBrowse(false);
    setChanging(false);
    setMenu(false);
    setChoosing(false);
    setEdit(null);
    setPicker(null);
    setWarning('');
    if (!job && !thinking && stale(history)) setThread({ history: [] });
  }
  function sketch(value: string) {
    if (!inline) return null;
    return draftOf(value, defaultDateKey, {
      tasks: chat.tasks, weekend: deviceWeekend(), friends: circle?.friends, areaIdeas,
    }, chat.board && { tasks: boardTasks ?? [], weekend: deviceWeekend(), viewed: defaultDateKey });
  }
  function readLater(value: string) {
    window.clearTimeout(settling.current);
    if (!inline) return;
    if (!value.trim()) {
      setDraft(null);
      return;
    }
    settling.current = window.setTimeout(() => {
      const read = sketch(value);
      setDraft((shown) => (JSON.stringify(read) === JSON.stringify(shown) ? shown : read));
    }, TYPING_PAUSE_MS);
  }
  function fill(value: string) {
    const field = input.current;
    if (!field) return;
    window.clearTimeout(settling.current);
    field.value = value;
    voiceDraft.current = false;
    setHasDraft(!!value.trim());
    setPeek(preview(value, defaultDateKey, deviceWeekend()));
    setDraft(sketch(value));
    setMenu(false);
    setBrowse(false);
    setWarning('');
    refocus();
  }
  function latest() {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
    pinned.current = true;
    setAway(false);
  }
  useLayoutEffect(() => {
    const el = log.current;
    if (!open || inline || !el) return;
    pinned.current = true;
    const follow = () => {
      if (el.clientHeight && pinned.current) el.scrollTop = el.scrollHeight;
    };
    follow();
    // The keyboard and auto-growing composer can resize the conversation
    // after the first paint without any change to the message array.
    const observer = new ResizeObserver(follow);
    observer.observe(el);
    return () => observer.disconnect();
  }, [open, inline]);
  useLayoutEffect(() => {
    if (!inline && open && pinned.current && log.current)
      log.current.scrollTop = log.current.scrollHeight;
  }, [
    open,
    history,
    full,
    browse,
    viewport.height,
    inline,
    job,
    thinking,
    failed,
    warning,
    menu,
  ]);
  useLayoutEffect(() => {
    if (!open) return;
    if (edit) {
      const modal = editor.current;
      if (!modal) return;
      // The editor owns its top layer. Leave the composer, scroll position
      // and input animation untouched throughout this modal's lifetime.
      modal.showModal();
      const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
      const target = editor.current?.querySelector<HTMLElement>(
        fine.matches ? 'input' : 'form',
      );
      target?.focus({ preventScroll: true });
      return () => modal.close();
    } else if (editTrigger.current) {
      const trigger = editTrigger.current;
      editTrigger.current = null;
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
    } else if (menu)
      options.current?.querySelector('button')?.focus({ preventScroll: true });
    else if ((inline || !browse) && !touch) input.current?.focus({ preventScroll: true });
  }, [open, browse, edit, menu, inline, touch]);
  useEffect(() => {
    if (!open) {
      voiceDraft.current = false;
      return;
    }
    if (inline && !edit) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [open, inline, edit]);

  function endEdit() {
    leaving.current = false;
    setEdit(null);
    setPicker(null);
  }
  function closeEdit(instant = false) {
    const overlay = editor.current;
    const panel = overlay?.firstElementChild;
    if (leaving.current) return;
    if (instant || !overlay?.animate || !panel || reduceMotion()) {
      endEdit();
      return;
    }
    leaving.current = true;
    const transform = getComputedStyle(panel).transform;
    const opacity = getComputedStyle(overlay).opacity;
    panel.getAnimations().forEach(animation => animation.cancel());
    overlay.getAnimations().forEach(animation => animation.cancel());
    panel.animate(
      [{ transform }, { transform: 'translateY(20px)' }],
      { duration: 150, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards' },
    );
    const fade = overlay.animate([{ opacity }, { opacity: 0 }], {
      duration: 150,
      easing: 'ease-out',
      fill: 'forwards',
    });
    fade.onfinish = () => { if (editor.current === overlay) endEdit(); };
  }
  function back(instant = false) {
    if (choosing) setChoosing(false);
    else if (edit) {
      if (picker) setPicker(null);
      else closeEdit(instant);
    } else if (menu) setMenu(false);
    else if (browse) setBrowse(false);
    else if (thread) setExpandedThread(false);
    else close(instant);
  }
  async function commit(action: Job) {
    if (busy.current) return;
    busy.current = true;
    const pick = action.created && inline ? picking.current : null;
    setPicked(pick);
    setJob(action);
    setFailed(false);
    setWarning('');
    closeEdit();
    setBrowse(false);
    let next: Turn[];
    try {
      [next] = await Promise.all([
        action.run(),
        pick && !reduceMotion() ? new Promise((done) => setTimeout(done, PICK_MS)) : null,
      ]);
    } catch (error) {
      setPicked(null);
      if (error instanceof ChatRateLimit) setWarning(error.message);
      if (dialog.current) {
        hapticError();
        playMiss();
      }
      setFailed(true);
      if (action.undo && !dialog.current) onOpenChange(true);
      return;
    } finally {
      busy.current = false;
    }
    persist(next);
    if (action.undo) setUndone(true);
    setJob(null);
    setPicked(null);
    const saved = next[next.length - 1];
    const changed = action.undo ? undefined : saved?.command;
    if (changed?.done) {
      setNotice(saved);
      void refreshTasks((tasks) => afterChange(tasks, changed));
      if (changed.rest) fill(changed.rest);
    } else void refreshTasks();
    if (inline && !action.undo && saved?.batchId && (action.created || saved.updated) && !saved.proposal) {
      // Only coach a first, simple goal the user can actually see on Today.
      const [goal] = saved.goals;
      firstBoardGoal.current = action.created && !history.length && !chat.tasks.length &&
        !defaultDateKey && saved.goals.length === 1 && !goal.time && firstTaskDate(goal) === ymdLocal(new Date())
        ? saved : null;
      setNotice(saved);
    }
    let confirmed = false;
    const confirm = () => {
      if (confirmed) return;
      confirmed = true;
      playTaskAdd();
      window.setTimeout(hapticSuccess, TASK_ADD_LEAD_MS);
    };
    let landing: Promise<void> | undefined;
    if (dialog.current?.dataset.inline === 'true' && !action.undo) {
      const goals = changed?.done ? landed(changed) : action.edited ? [action.edited] : action.created || saved?.updated ? saved?.goals : undefined;
      landing = chat.board?.reveal(goals, !!action.created, action.created ? confirm : undefined);
      arrival.current = landing;
    }
    if (action.created) {
      if (landing) void landing.then(confirm, confirm);
      else confirm();
    } else {
      hapticTick();
    }
    if (dialog.current) nextReaction.current = action.created ? 'hop' : 'love';
    chat.onChange(
      action.created
        ? next[next.length - 1].goals.map((g) => g.id!)
        : undefined,
    );
    if (action.created && !chat.practice) void tagGoals(saved);
    if (action.undo && !chat.practice) void mutate('/api/tags');
  }

  async function tagGoals(turn: Turn) {
    const { assigned, created } = await autoTag(
      turn.goals.flatMap((goal) => (goal.id && !goal.tagId ? [goal.id] : [])),
    );
    if (!assigned.length) return;
    const tags = new Map(assigned.map(({ taskId, tag }) => [taskId, tag]));
    setThread((current) => {
      const data = { history: current.history.map((item) => withTags(item, tags)) };
      try {
        localStorage.setItem(key, JSON.stringify({ history: endQuestion(data.history) }));
      } catch {}
      return data;
    });
    setFiled({
      batchId: turn.batchId,
      tags: Array.from(new Map(assigned.map(({ tag }) => [tag.id, tag])).values()),
      fresh: created.length > 0,
    });
  }

  // Wait until the header frog has mounted on the first message. History
  // restored from storage has no queued reaction and must stay still.
  useLayoutEffect(() => {
    const reaction = nextReaction.current;
    nextReaction.current = null;
    if (!open || !reaction || reduceMotion()) return;
    frog.current?.fireEmote(reaction);
    if (dialog.current?.dataset.keyboard === 'true' || !pinned.current) return;
    const receipt = log.current?.querySelector<HTMLElement>(
      '[data-latest] [data-response]',
    );
    receipt?.animate?.(
      [
        { transform: 'translateY(5px)', opacity: 0.45 },
        { transform: 'translateY(0)', opacity: 1 },
      ],
      { duration: 170, easing: 'cubic-bezier(.23,1,.32,1)' },
    );
  }, [history, open, dialog]);

  function valid(goals: Goal[]) {
    if (
      goals.length > 50 ||
      goals.some((g) => !g.title.trim() || g.title.length > 100)
    ) {
      setWarning('Use up to 50 goals with 100 characters each.');
      return false;
    }
    if (goals.some((g) => g.reminder && !g.time)) {
      setWarning('Include a reminder time, like “at 5pm”.');
      return false;
    }
    return true;
  }
  function create(turn: Turn, index = history.length) {
    if (job || !valid(turn.goals)) return;
    const action = createAction(turn, chat.accountId, chat.onCreated);
    const items = history.slice();
    void commit({
      label: turn.text,
      created: true,
      status: turn.goals.length === 1 ? 'Adding your goal…' : `Adding ${turn.goals.length} goals…`,
      run: async () => {
        items[index] = await action();
        // An older suggestion can be accepted without disturbing newer turns.
        if (index !== items.length - 1) items.push(...items.splice(index, 1));
        return items;
      },
    });
  }
  function undo() {
    const turn = history[last];
    if (!job && turn?.command?.undo?.length) {
      const revert = revertAction(turn.command.undo);
      void commit({
        label: 'Undo',
        undo: true,
        status: 'Undoing that change…',
        run: async () => {
          await revert();
          return history.slice(0, -1);
        },
      });
      return;
    }
    const sent = turn?.invite;
    if (!job && sent?.bondId) {
      const bondId = sent.bondId;
      void commit({
        label: 'Undo',
        status: 'Canceling invite…',
        run: async () => {
          const result = await cancelInvite(bondId);
          mutateFriendsCaches();
          return result.accepted
            ? [
                ...history.slice(0, -1),
                {
                  ...turn,
                  invite: { ...sent, bondId: undefined },
                  reply:
                    (sent.name ?? 'Your friend') +
                    ' already answered, so there’s nothing to undo.',
                },
              ]
            : history.slice(0, -1);
        },
      });
      return;
    }
    if (
      job ||
      !turn?.batchId ||
      (turn.updated && !turn.previous && last === 0)
    )
      return;
    const batchId = turn.batchId;
    void commit({
      label: 'Undo',
      undo: true,
      status: 'Undoing that change…',
      run: async () => {
        if (!turn.updated) {
          await undoBatch(batchId);
          return history.slice(0, -1);
        }
        const before = turn.previous ?? history[last - 1].goals[0];
        await editGoal(batchId, turn.goals[0], before);
        return mirror(history.slice(0, -1), before);
      },
    });
  }
  function deliver(items: Turn[]) {
    const turn = items[items.length - 1];
    const invite = turn.invite;
    if (!invite?.friendId || !invite.goalId) return;
    const friendId = invite.friendId;
    const goalId = invite.goalId;
    const friend = invite.name ?? 'Your friend';
    trackAnalyticsEvent('buddy_friend_picked', {
      source: 'chat',
      method: 'existing_task',
    });
    void commit({
      label: turn.text,
      status: 'Sending invite…',
      run: async () => {
        const sent = await sendInvite(friendId, goalId);
        mutateFriendsCaches();
        if (sent.bondId)
          return [
            ...items.slice(0, -1),
            { ...turn, invite: { ...invite, step: 'sent', bondId: sent.bondId } },
          ];
        const reply =
          sent.status === 409
            ? '“' + (invite.title ?? 'That goal') + '” is already shared.'
            : sent.status === 404
              ? 'That goal isn’t on your list anymore.'
              : sent.status === 403
                ? friend + ' isn’t in your friends anymore.'
                : 'I couldn’t send that invite. Try again in a moment.';
        return [...items.slice(0, -1), { ...turn, invite: undefined, reply }];
      },
    });
  }
  function target(i: number) {
    const turn = history[i];
    const goal = turn?.goals[turn.invite?.at ?? 0];
    const id = turn?.invite?.goalId ?? goal?.id;
    const live = chat.tasks.find((task) => task.id === id);
    return id
      ? { id, title: live?.text ?? turn.invite?.title ?? goal?.title ?? '' }
      : null;
  }
  function invite(i: number) {
    const turn = history[i];
    const goal = target(i);
    if (job || busy.current || !turn?.invite || !goal) return;
    hapticSelect();
    latest();
    deliver([
      ...history,
      {
        at: new Date().getTime(),
        text: turn.goals.length ? 'Invite ' + turn.invite.name : 'Send invite',
        goals: [],
        invite: {
          ...turn.invite,
          goalId: goal.id,
          title: goal.title,
          step: 'send',
          raw: undefined,
        },
      },
    ]);
  }
  function share(i: number) {
    const goal = target(i);
    if (job || busy.current || !goal) return;
    hapticSelect();
    setLink({ taskId: goal.id, title: goal.title, open: true });
    close();
  }
  function landed(command: Command): Goal[] {
    return command.changes.filter(({ patch }) => !patch.remove).map(({ task, patch }) => ({
      id: task.id, title: task.title, date: patch.date ?? task.date ?? ymdLocal(new Date()),
      time: patch.time ?? task.time, days: [], tag: '', emoji: '', done: false,
    }));
  }
  function settle({ command, reply }: CommandReply, text: string) {
    const turn: Turn = { at: new Date().getTime(), text, goals: [], reply, command };
    if (!command?.done) {
      persist([...history, turn]);
      hapticTick();
      nextReaction.current = 'question';
      if (dialog.current?.dataset.inline === 'true') void chat.board?.reveal();
      return;
    }
    const apply = commandAction(command);
    void commit({
      label: text,
      status: command.changes.some(({ patch }) => patch.remove) ? 'Deleting…' : 'Changing your goal…',
      run: async () => {
        try {
          const applied = await apply();
          return [...history, {
            ...turn, command: applied,
            reply: applied.problem ? applied.done + '. Then I got stuck: ' + applied.problem
              : command.rest ? reply + ' And add this?' : reply,
          }];
        } catch (error) {
          if (!(error instanceof CommandError)) throw error;
          return [...history, { ...turn, command: undefined, reply: error.message }];
        }
      },
    });
  }
  function respondTo(command: CommandReply, said: string) {
    if (job || busy.current) return;
    hapticSelect();
    latest();
    setBrowse(false);
    settle(command, said);
  }
  function commandFocus() {
    const turn = withinMinutes(recent, 30) ? recent : undefined;
    const change = turn?.command?.changes.length === 1 ? turn.command.changes[0] : undefined;
    if (change && !(turn?.command?.done && change.patch.remove)) {
      const next = turn?.command?.done ? settled(change) : change.task;
      return { focus: boardTasks?.find((task) => task.title === next.title && (task.id === next.id || task.repeats)) ?? next };
    }
    const goal = turn?.batchId && turn.goals.length === 1 ? turn.goals[0] : undefined;
    return goal?.id ? {
      created: { id: goal.id, title: goal.title, date: goal.date, time: goal.time,
        ...(goal.days.length || goal.every ? { repeats: true } : {}) },
    } : {};
  }
  async function consider(text: string, voice: boolean, fallback: CommandReply | null) {
    const request = Symbol();
    interpretation.current = request;
    busy.current = true;
    setThinking(text);
    const { focus } = commandFocus();
    const answer = frogThinks ? await askAboutBoard({
      text, dictated: voice || undefined, viewed: defaultDateKey, lastTask: focus?.id,
    }, retryAfter) : null;
    if (request !== interpretation.current) return;
    interpretation.current = null;
    busy.current = false;
    setThinking('');
    const reply = answer ? adoptAnswer(answer, text) : fallback;
    if (reply) settle(reply, text);
    else send(text, undefined, voice, true);
  }
  function command(text: string, voice: boolean) {
    if (!chat.board) return false;
    const context = {
      tasks: boardTasks ?? [], weekend: deviceWeekend(), viewed: defaultDateKey, ...commandFocus(),
    };
    const open = asked && withinMinutes(recent, 30) ? recent?.command : undefined;
    if (open) {
      const reply = answerCommand(open, text, context);
      if (reply) {
        fill('');
        settle(reply, text);
        return true;
      }
    }
    if (!boardTasks && soundsLikeCommand(text)) {
      fill('');
      setThinking(text);
      busy.current = true;
      void refreshTasks().catch(() => undefined).then((tasks) => {
        busy.current = false;
        setThinking('');
        const found = detectCommand(text, { ...context, tasks: tasks ?? [] });
        if (!found) send(text, undefined, voice, true);
        else if ('think' in found) void consider(text, voice, found.fallback);
        else settle(found, text);
      });
      return true;
    }
    const found = detectCommand(text, context) ?? (open ? reask(open, text, recent?.reply ?? '') : null);
    if (!found) return false;
    fill('');
    if ('think' in found) void consider(text, voice, found.fallback);
    else settle(found, text);
    return true;
  }
  function send(value: string, emoji?: string, voice = voiceDraft.current, asNew = false) {
    const text = value.trim();
    if (!text || job || busy.current) return;
    if (text.length > 1500) {
      setWarning('Shorten the message to 1,500 characters.');
      return;
    }
    setWarning('');
    latest();
    setMenu(false);
    const undoWord = wantsUndo(text);
    const undoable =
      (!!history[last]?.batchId || !!history[last]?.invite?.bondId || !!history[last]?.command?.undo?.length) &&
      (undoWord === 'undo' || withinMinutes(history[last], 10));
    const removing = /^(?:delete|remove|תמחק)/i.test(text) && !!history[last]?.command;
    if (!emoji && !asNew && undoWord !== 'undo' && !(undoWord && undoable && !removing) && command(text, voice)) return;
    if (undoWord && undoable) {
      fill('');
      undo();
      return;
    }
    if (undoWord === 'undo') {
      setWarning('No recent action to undo.');
      return;
    }
    const invited = history[last]?.invite;
    if (
      !emoji &&
      invited?.step === 'link' &&
      !history[last].goals.length &&
      agrees(text)
    ) {
      fill('');
      share(last);
      return;
    }
    const next = respond(history, text, defaultDateKey, {
      tasks: chat.tasks,
      literal: !!emoji,
      weekend: deviceWeekend(),
      friends: circle?.friends,
      bonus,
      areaIdeas,
    });
    const turn = next[next.length - 1];
    if (turn.tooMany) {
      setWarning(turn.reply ?? "Send up to 50 tasks at a time.");
      return;
    }
    const interpret = frogThinks && !emoji && needsModel(text, history, next, voice);
    if (!interpret && turn.goals.length && !turn.proposal && !valid(turn.goals)) return;
    setBrowse(false);
    if (!emoji) fill('');
    else refocus();
    if (turn.invite?.step === 'send') {
      deliver(next);
      return;
    }
    if (interpret) {
      void think(text, next, voice);
      return;
    }
    applyTurn(next, emoji);
  }
  function applyTurn(next: Turn[], emoji?: string) {
    const turn = next[next.length - 1];
    if ((turn.proposal || !turn.goals.length) && dialog.current?.dataset.inline === 'true')
      void chat.board?.reveal();
    if (turn.updated) {
      if (!valid(turn.goals)) return;
      const prev = history[sourceIndex(history, turn.goals[0]?.id)];
      const before = prev?.goals.find((g) => g.id === turn.goals[0]?.id);
      if (!prev?.batchId || !before || turn.at - prev.at > 30 * 60 * 1000) {
        setWarning('Tap the goal you want to change.');
        return;
      }
      void commit({
        label: turn.text,
        status: 'Updating your goal…',
        run: async () => {
          await editGoal(prev.batchId!, before, turn.goals[0]);
          return mirror(next, turn.goals[0]);
        },
      });
      return;
    }
    if (next.length === history.length && history[last]?.proposal) {
      if (turn.goals.length) create(turn, last);
      else persist(next);
      return;
    }
    place(next, emoji);
  }
  async function think(text: string, fallback: Turn[], voice: boolean) {
    const request = Symbol();
    interpretation.current = request;
    busy.current = true;
    setThinking(text);
    const now = new Date();
    const saved = editTarget(history)?.goals[0];
    const previous = history[last];
    const pending = withinMinutes(previous, 30)
      ? previous.pending : undefined;
    const wish = fallback[fallback.length - 1].wish;
    const more = !!wish && wish !== text;
    const answer = await askFrog({
      text: (wish ?? text).slice(0, 1500),
      dictated: voice && !more ? true : undefined,
      today: ymdLocal(now),
      selectedDate: defaultDateKey,
      localTime: String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0'),
      weekend: deviceWeekend(),
      pending,
      weekday: weekdays[now.getDay()],
      lastReply: more || quiet ? undefined : history[last]?.reply?.slice(0, 240),
      lastGoal: saved && {
        title: saved.title, date: saved.date, time: saved.time,
        days: saved.days, reminder: reminderKey(saved.reminder),
      },
      multiple: !!previous && previous.goals.length > 1 && !previous.proposal,
      more,
      offered: more ? fallback
        .slice(0, -1)
        .flatMap((item) => [
          ...(item.offered ?? []),
          ...item.goals.map((goal) => goal.title),
        ])
        .slice(-15)
        .map((title) => title.slice(0, 100)) : undefined,
    }, retryAfter);
    if (request !== interpretation.current) return;
    interpretation.current = null;
    busy.current = false;
    setThinking('');
    setLocalOnly(!answer);
    const local = fallback[fallback.length - 1];
    const offset = leadTime(text)?.offset;
    if (!answer && pending && !local.updated && !local.clarification &&
        /^(?:at |in the )?(?:\d|morning|evening|yes\b|no\b|am\b|pm\b|the first|the second)/i.test(text)) {
      if (!input.current?.value) fill(text);
      setWarning('I couldn’t finish that change. Try the full request again or edit the goal.');
      return;
    }
    // If the model loses an explicit lead time or creates a second task for
    // a clear follow-up, use the verified local action instead.
    const lostReminder = offset && answer && (answer.action === 'add' || answer.action === 'update') &&
      !answer.goals.some((goal) => goal.reminder === offset);
    const duplicateEdit = local.updated && answer?.action === 'add' &&
      (offset || /^(?:actually|move|make|reschedule|change|בעצם)/i.test(text));
    if (!answer || lostReminder || duplicateEdit) {
      applyTurn(!answer && unsureTurn(fallback) ? review(fallback) : fallback);
      return;
    }
    applyTurn(adopt(fallback, answer, defaultDateKey, {
      tasks: chat.tasks,
      weekend: deviceWeekend(),
      friends: circle?.friends,
    }));
  }
  function place(next: Turn[], emoji?: string) {
    const turn = next[next.length - 1];
    if (turn.goals.length && !turn.proposal && !valid(turn.goals)) return;
    turn.goals = turn.goals.map((goal) => ({
      ...goal,
      tagId: undefined,
      tag: '',
      sectionId: defaultSectionId ?? undefined,
      emoji: emoji || goal.emoji,
    }));
    if (turn.proposal || !turn.goals.length) {
      persist(next);
      hapticTick();
      nextReaction.current = turn.proposal ? 'loveShy' : 'question';
    } else create(turn);
  }
  function change(i: number, patch: Partial<Turn>) {
    persist(history.map((item, n) => (n === i ? { ...item, ...patch } : item)));
  }
  function togglePick(i: number, j: number) {
    const picks = history[i]?.picks;
    if (job || !picks) return;
    hapticSelect();
    change(i, {
      picks:
        picks.indexOf(j) >= 0
          ? picks.filter((n) => n !== j)
          : [...picks, j].sort((a, b) => a - b),
    });
  }
  function update(i: number, j: number, goal: Goal) {
    const before = history[i];
    const turn = {
      ...before,
      goals: before.goals.map((item, n) => (j === n ? goal : item)),
    };
    if (before.proposal) {
      change(i, turn);
      closeEdit();
      return;
    }
    if (!before.batchId || !valid([goal])) return;
    void commit({
      label: goal.title,
      edited: goal,
      status: 'Updating your goal…',
      run: async () => {
        await editGoal(before.batchId!, before.goals[j], goal);
        return mirror(
          history.map((item, n) => (n === i ? turn : item)),
          goal,
        );
      },
    });
  }
  function renderCards(turn: Turn, i: number) {
    return turn.goals.map((goal, j) => {
      const live = goal.id
        ? chat.tasks.find((task) => task.id === goal.id)
        : undefined;
      return (
        <GoalCard
          key={j}
          goal={
            live ? { ...goal, title: live.text, done: live.completed } : goal
          }
          picked={turn.proposal && turn.picks ? turn.picks.indexOf(j) >= 0 : undefined}
          toggle={
            turn.proposal && turn.picks ? () => togglePick(i, j) : undefined
          }
          chooseTime={turn.proposal && goal.time && turn.ambiguousHours?.includes(j)
            ? time => {
                if (job || time === goal.time) return;
                hapticSelect();
                change(i, { goals: turn.goals.map((g, n) => n === j ? { ...g, time } : g) });
              }
            : undefined}
          edit={() => {
            if (!job) {
              hapticSelect();
              leaving.current = false;
              setPicker(null);
              editTrigger.current = document.activeElement instanceof HTMLButtonElement
                ? document.activeElement : null;
              setEdit([i, j]);
            }
          }}
        />
      );
    });
  }
  const row: Draft | null = thinking
    ? sketch(thinking) ?? { art: thinking, title: thinking.charAt(0).toUpperCase() + thinking.slice(1), detail: '' }
    : draft;
  const shownIdeas = picked?.ideas ?? ideas(areaIdeas, chat.tasks);
  const ideaButton = ({ text, emoji, detail, say }: Suggestion) => (
    <button
      key={text}
      type="button"
      aria-label={'Add ' + text}
      disabled={!!picked}
      data-picked={picked?.text === text || undefined}
      onPointerDown={(e) => e.preventDefault()}
      onClick={() => {
        hapticTick();
        picking.current = { text, ideas: shownIdeas };
        if (say) send(say, undefined, false, true);
        else send(text, emoji);
        picking.current = null;
      }}
    >
      <GoalArt text={(emoji ?? '') + ' ' + text} taskRow />
      <span className={s.ideaText}>{text}<small data-late="Adding…">{detail ?? dateLabel(defaultDateKey || ymdLocal(new Date()))}</small></span>
      {picked?.text === text ? <Check size={18} strokeWidth={3.5} /> : <Plus size={18} strokeWidth={2.75} />}
    </button>
  );
  const placeholder = asked
    ? ANSWERS[asked]
    : inline
    ? defaultDateKey && defaultDateKey !== ymdLocal(new Date())
      ? 'Goal for ' + dateLabel(defaultDateKey) + '…'
      : canChange ? 'Type a change…' : 'Type a goal…'
    : profile?.frogName ? 'Message ' + name + '…' : 'Message your frog…';
  const linkSheet = link && (
    <BuddyTaskInvite
      linkOnly
      open={link.open && !open}
      taskId={link.taskId}
      taskText={link.title}
      onClose={() => {
        setLink({ ...link, open: false });
        onOpenChange(true);
      }}
    />
  );
  if (!open) return (
    <>
      {notice && sameTurn(recent, notice) && !link?.open && createPortal(
        <SaveNotice turn={notice} filed={filed?.batchId === notice.batchId ? filed : null} busy={!!job} undo={undo} dismiss={() => setNotice(null)} />,
        document.body,
      )}
      {linkSheet}
    </>
  );
  return (
    <>
      {createPortal(
    <dialog
      ref={dialog}
      aria-label="Add or change a goal"
      className={'pond-panel ' + s.root}
      data-inline={inline || undefined}
      data-editing={!!edit || choosing || undefined}
      data-clear={clear || undefined}
      data-inset={keyboard || undefined}
      lang="en"
      dir="ltr"
      style={
        {
          height:
            viewport.height === null
              ? '100dvh'
              : viewport.height + viewport.inset,
          top: viewport.offsetTop,
          '--kb': viewport.inset + 'px',
        } as CSSProperties
      }
      onCancel={(event) => {
        event.preventDefault();
        back(true);
      }}
      onKeyDownCapture={(event) => {
        event.currentTarget.dataset.keyboard = 'true';
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          back(true);
        }
      }}
      onPointerDownCapture={(event) => {
        event.currentTarget.dataset.keyboard = 'false';
        startedOutside.current = inline && event.target === event.currentTarget;
        if (startedOutside.current) event.preventDefault();
      }}
      onClick={event => {
        if (inline && !edit && !choosing && startedOutside.current && event.target === event.currentTarget) {
          startedOutside.current = false;
          event.stopPropagation();
          close();
        }
      }}
    >
      {!inline && <div
        className={s.veil}
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => back()}
      />}
      <section ref={sheet} tabIndex={-1} inert={!!edit} className={s.sheet} data-full={full} data-board-composer={inline ? '' : undefined}>
        {!inline && <>
        <button
          className={s.handle}
          data-sheet-handle
          aria-label={full ? 'Collapse' : 'Expand'}
          {...handle}
        >
          <span />
        </button>
        <header inert={recording || !!thinking}>
          {(!!history.length || !!job || !!thinking) && (
            <div className={s.avatar}>
              <Frog
                placeholder
                indices={chat.indices}
                ref={frog}
                width={80}
                height={80}
                visualOffsetY={-5}
                pokeable
                fidget
              />
            </div>
          )}
          <div className={s.name}>
            <b>{name}</b>
            <small>
              {temporary
                ? 'Session only'
                : dateLabel(defaultDateKey ?? ymdLocal(new Date()))}
              {localOnly && ' · Basic mode'}
            </small>
          </div>
          {away && !browse && (
            <button
              className={s.jump}
              onClick={latest}
              title="Latest message"
              aria-label="Latest message"
            >
              <ArrowDown size={18} />
            </button>
          )}
          <button
            aria-expanded={!!menu}
            onClick={() => {
              hapticSelect();
              setBrowse(false);
              setMenu(menu ? false : 'options');
            }}
            aria-label="Options"
          >
            <Ellipsis />
          </button>
          {chat.board && <button aria-label="Back to quick add" onClick={() => {
            setMenu(false);
            setFull(false);
            setExpandedThread(false);
          }}><ChevronDown /></button>}
          <button
            onClick={(e) => resize(!e.detail)}
            aria-label={full ? 'Restore sheet' : 'Full screen'}
          >
            {full ? <Minimize2 /> : <Maximize2 />}
          </button>
          <button
            onPointerDown={(e) => e.preventDefault()}
            onClick={(e) => close(!e.detail)}
            aria-label="Close"
          >
            <X />
          </button>
        </header>
        {menu && (
          <>
            <div className={s.catch} onClick={() => setMenu(false)} />
            <div
              className={s.options}
              ref={options}
              role="group"
              aria-label="Chat options"
            >
              {menu === 'options' ? (
                <>
                  <button onClick={() => setMenu('help')}>
                    <MessageCircleQuestion size={19} />
                    What can I ask?
                  </button>
                  <button
                    disabled={!!job || !history.length}
                    onClick={() => setMenu('clear')}
                  >
                    <Trash2 size={18} />
                    Clear chat
                  </button>
                </>
              ) : menu === 'help' ? (
                <>
                  <header>
                    <b>Try a message</b>
                    <button
                      aria-label="Back"
                      onClick={() => setMenu('options')}
                    >
                      <X />
                    </button>
                  </header>
                  {[
                    'Dentist Friday at 3pm, remind me 15 minutes before',
                    'Stretch every Monday and Friday',
                    commandExample(boardTasks ?? []) ?? 'Move gym to Friday',
                    'I want to read more',
                  ].map((example) => (
                    <button
                      key={example}
                      disabled={hasDraft}
                      onClick={() => fill(example)}
                    >
                      {example}
                    </button>
                  ))}
                  <p>
                    {hasDraft
                      ? 'Finish your draft before trying an example.'
                      : 'Tap a goal to edit it. When recording, tap stop to review or the arrow to send.'}
                  </p>
                  <p>
                    Basic mode handles tasks locally when AI is unavailable.
                    Voice uses Groq or browser dictation. Your frog may send your message and recent task context to Anthropic.
                  </p>
                </>
              ) : (
                <>
                  <b>Clear this chat?</b>
                  <p>
                    Messages on this device will disappear. Your goals will stay
                    on the board.
                  </p>
                  <div className={s.actions}>
                    <button onClick={() => setMenu(false)}>Cancel</button>
                    <button
                      className={s.danger}
                      onClick={() => {
                        persist([]);
                        setMenu(false);
                        hapticTick();
                      }}
                    >
                      Clear chat
                    </button>
                  </div>
                </>
              )}
            </div>
          </>
        )}
        </>}
        {inline && <div className={s.sr} role="status">{showAnswer ? boardReply(recent) : undone ? 'Undone' : adding ? job?.status : ''}</div>}
        <div
          inert={!!menu || browse || recording || !!thinking}
          hidden={browse || (inline && !showAnswer && (!job || adding))}
          ref={log}
          role="log"
          aria-label="Goal conversation"
          aria-relevant="additions text"
          className={s.log}
          onScroll={(e) => {
            const el = e.currentTarget;
            if (!el.clientHeight || browse) return;
            pinned.current =
              el.scrollHeight - el.scrollTop - el.clientHeight < 60;
            setAway(!pinned.current);
          }}
        >
          {!inline && !history.length && !job && !thinking && !browse && (
            <div className={s.welcome}>
              <div className={s.bubble}>What’s on your mind?</div>
              <div className={s.hero}>
                <Frog
                  placeholder
                  indices={chat.indices}
                  width={180}
                  height={180}
                  visualOffsetY={-18}
                  pokeable
                  fidget
                  greet={reduceMotion() ? null : 'hop'}
                />
              </div>
              <div className={s.hint}>
                Send me a goal or tell me a habit you’d like to build.
              </div>
              <div className={s.actions + ' ' + s.starters}>
                {STARTERS.map((starter) => (
                  <button key={starter} onClick={() => send(starter)}>
                    {starter}
                  </button>
                ))}
              </div>
            </div>
          )}
          {history.map((turn, i) => {
            if (inline && (i !== last || !showAnswer)) return null;
            const date = ymdLocal(new Date(turn.at));
            const previous = history[i - 1];
            const choices =
              i !== last
                ? []
                : (turn.choices ??
                  (turn.clarification && !turn.needs ? ['AM', 'PM'] : []));
            const chosen = accept(turn).goals;
            const step = turn.invite?.step;
            const offer =
              i === last &&
              !turn.proposal &&
              !turn.invite?.bondId &&
              (step === 'ask' || step === 'link' || step === 'who') &&
              !!target(i)
                ? step
                : undefined;
            return (
              <div
                key={turn.at}
                className={s.turn}
                data-review={(turn.proposal && turn.reviewSchedule) || undefined}
                data-latest={i === last ? true : undefined}
              >
                {!inline && <>
                {(!previous || date !== ymdLocal(new Date(previous.at))) && (
                  <div className={s.day}>{dateLabel(date)}</div>
                )}
                <div className={s.mine}>
                  <span dir="auto">{turn.text}</span>
                </div>
                {turn.reply && (
                  <div data-response className={s.bubble}>
                    {turn.reply}
                  </div>
                )}
                </>}
                {turn.goals.length > 0 && (!inline || turn.proposal || !turn.batchId) && (
                  <>
                    {!turn.proposal && (
                      <div data-response className={s.receipt}>
                        <Check size={16} />
                        <span>{turn.updated ? 'Updated' : 'Added'}</span>
                        {i === last &&
                          turn.batchId &&
                          (!turn.updated || !!turn.previous || i > 0) && (
                            <button
                              className={s.undo}
                              disabled={!!job}
                              onClick={undo}
                            >
                              <Undo2 size={14} />
                              Undo
                            </button>
                          )}
                      </div>
                    )}
                    {(turn.proposal || isCurrent(history, i)) &&
                      renderCards(turn, i)}
                    {turn.proposal && (
                      <div className={s.actions}>
                        <button
                          className={s.primary}
                          disabled={!!job || !chosen.length}
                          onClick={() =>
                            create(
                              turn.picks
                                ? { ...accept(turn), choices: undefined }
                                : turn,
                              i,
                            )
                          }
                        >
                          <Plus size={17} />
                          {turn.reviewSchedule && chosen.length > 1
                            ? 'Add ' + chosen.length + ' goals'
                            : chosen.length > 1
                            ? chosen.length === turn.goals.length
                              ? 'Add all'
                              : 'Add ' + chosen.length
                            : (chosen[0] ?? turn.goals[0]).days.length ||
                                (chosen[0] ?? turn.goals[0]).every
                              ? 'Add habit'
                              : 'Add goal'}
                        </button>
                        <button
                          disabled={!!job}
                          onClick={() =>
                            change(i, {
                              goals: [],
                              choices: undefined,
                              picks: undefined,
                              offered: [
                                ...(turn.offered ?? []),
                                ...turn.goals.map((g) => g.title),
                              ],
                              reply: 'Skipped',
                            })
                          }
                        >
                          Skip
                        </button>
                        {choices.map((choice) => (
                          <button
                            key={choice}
                            disabled={!!job}
                            onClick={() => send(choice)}
                          >
                            {choice}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
                {turn.command?.ask && i === last && (
                  <CommandCards command={turn.command} weekend={deviceWeekend()} disabled={!!job}
                    choose={(task) => respondTo(chooseTask(turn.command!, task), task.title)}
                    fill={(patch, said) => respondTo(fillCommand(turn.command!, patch), said)}
                    scope={(every, said) => respondTo(setScope(turn.command!, every), said)}
                    agree={() => respondTo(advance({ ...turn.command!, agreed: turn.command!.ask === 'confirm' }), 'Yes')}
                    keep={() => respondTo({ reply: 'Okay, leaving it as it is.' }, 'Never mind')}
                    reopen={boardTasks?.length ? () => respondTo(advance({
                      ...turn.command!, changes: [], patch: turn.command!.changes[0].patch,
                      options: boardTasks.slice(0, 12), agreed: undefined,
                    }), 'A different goal') : undefined}
                    asNew={turn.command.text ? () => send(turn.command!.text, undefined, false, true) : undefined} />
                )}
                {!inline && turn.command?.done && (
                  <div data-response className={s.receipt}>
                    <Check size={16} />
                    <span>{turn.command.done}</span>
                    {i === last && !!turn.command.undo?.length && (
                      <button className={s.undo} disabled={!!job} onClick={undo}>
                        <Undo2 size={14} />
                        Undo
                      </button>
                    )}
                  </div>
                )}
                {turn.invite?.step === 'sent' && (
                  <div data-response className={s.receipt}>
                    <Check size={16} />
                    <span>
                      {turn.invite.bondId
                        ? 'Invite sent · waiting for ' + turn.invite.name
                        : 'Invite sent to ' + turn.invite.name}
                    </span>
                    {i === last && turn.invite.bondId && (
                      <button
                        className={s.undo}
                        disabled={!!job}
                        onClick={undo}
                      >
                        <Undo2 size={14} />
                        Undo
                      </button>
                    )}
                  </div>
                )}
                {turn.timeQuestion && i === last && (
                  <div className={s.timeQuestion} data-response>
                    <b dir="auto">{turn.timeQuestion.title}</b>
                    <TimeChoices {...turn.timeQuestion} disabled={!!job}
                      onChoose={(_, pm) => send(pm ? 'Evening' : 'Morning')} />
                  </div>
                )}
                {!turn.proposal && !turn.timeQuestion && (choices.length > 0 || !!offer) && (
                  <div className={s.actions}>
                    {offer === 'ask' && (
                      <button
                        className={turn.goals.length ? undefined : s.primary}
                        disabled={!!job}
                        onClick={() => invite(i)}
                      >
                        <AppIcon name="buddyUp" className="h-5 w-6 shrink-0" />
                        {turn.goals.length
                          ? 'Invite ' + turn.invite?.name
                          : 'Send invite'}
                      </button>
                    )}
                    {choices.map((choice) => (
                      <button
                        key={choice}
                        disabled={!!job}
                        onClick={() => send(choice)}
                      >
                        {choice}
                      </button>
                    ))}
                    {(offer === 'link' || offer === 'who') && (
                      <button
                        className={offer === 'link' ? s.primary : undefined}
                        disabled={!!job}
                        onClick={() => share(i)}
                      >
                        <Link2 size={16} />
                        {turn.goals.length && turn.invite?.name
                          ? 'Invite ' + turn.invite.name + ' with a link'
                          : 'Invite with a link'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {job && !picked && !adding && (
            <div className={s.pending}>
              {!inline && history[last]?.text !== job.label && (
                <div className={s.mine}>
                  <span dir="auto">{job.label}</span>
                </div>
              )}
              {!failed && (
                <div role="status" className={job.created ? s.addingGoal : undefined}>
                  {job.created && (
                    <span aria-hidden className={s.hoppingFrog}>
                      <AppIcon name="home" className="size-7" />
                    </span>
                  )}
                  {job.status}
                </div>
              )}
            </div>
          )}
          {thinking && !job && !inline && (
            <div className={s.pending}>
              <div className={s.mine}>
                <span dir="auto">{thinking}</span>
              </div>
              <div role="status" className={s.thinking}>
                <span aria-hidden className={s.curiousFrog}><AppIcon name="home" className="size-7" /></span>
                Thinking
                <span className={s.bubbles} aria-hidden><i /><i /><i /></span>
              </div>
            </div>
          )}
        </div>
        {job && failed && (
          <div className={s.error} role="alert">
            {warning || 'Couldn’t confirm this change. Check your board or retry.'}
            <div className={s.actions}>
              <button onClick={() => commit(job)}>Retry</button>
              <button
                onClick={() => {
                  if (job.created && !hasDraft) fill(job.label);
                  setJob(null);
                  setWarning('');
                  setFailed(false);
                }}
              >
                {job.created && !hasDraft ? 'Back to draft' : 'Dismiss'}
              </button>
            </div>
          </div>
        )}
        {warning && !failed && (
          <p className={s.error} role="alert">
            {warning}
          </p>
        )}
        {starting && !hasDraft && !thinking && (
          <div className={s.startBar}>
            {hasGoals ? (
              <div className={s.modes} role="group" aria-label="What do you want to do?">
                {[false, true].map((mode) => (
                  <button key={String(mode)} type="button" aria-pressed={changing === mode}
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => { hapticSelect(); setChanging(mode); }}>
                    {mode ? 'Change goal' : 'New goal'}
                  </button>
                ))}
              </div>
            ) : <b>Ideas</b>}
            {canChange ? (
              <button type="button" className={s.history} onClick={() => setExpandedThread(true)}>
                <History size={17} /> History
              </button>
            ) : chat.focus && chat.focus.areas.length > 0 && (
              <button
                type="button"
                className={s.topics}
                aria-haspopup="dialog"
                aria-label={focusAreas.length ? 'Change your topics' : 'Choose your topics'}
                onClick={() => {
                  hapticSelect();
                  setChoosing(true);
                }}
              >
                {focusAreas.length > 0
                  ? <span aria-hidden>{focusAreas.slice(0, 3).map((area) => <i key={area.id}>{area.emoji}</i>)}</span>
                  : <><span>Make it yours</span><span>Topics</span></>}
                <ChevronDown size={16} strokeWidth={3} aria-hidden />
              </button>
            )}
          </div>
        )}
        {inline && !clear && (thinking || (hasDraft && !asked)) && (row ? (
          <div className={s.draft}>
            <GoalArt key={'art-' + row.art} text={row.art} taskRow />
            <span key={'title-' + row.title} className={s.ideaText} role="status">
              <span dir="auto">{row.title}</span>
              {thinking ? (
                <small key="thinking">
                  <b>Thinking</b>
                  <span className={s.bubbles} aria-hidden><i /><i /><i /></span>
                </small>
              ) : (
                <small key={row.detail + row.reminder}>
                  <b>{row.detail}</b>
                  {row.reminder && <span><Bell size={13} strokeWidth={2.6} aria-hidden />{row.reminder}</span>}
                  {row.hint && <span>{row.hint}</span>}
                </small>
              )}
            </span>
          </div>
        ) : (
          <p className={s.tip + ' ' + s.waiting}>
            {changing && commandExample(boardTasks ?? [])
              ? 'Try “' + commandExample(boardTasks ?? []) + '”'
              : 'You can add a day or time'}
          </p>
        ))}
        {starting && canChange && (
          <div className={s.changes} inert={!!thinking}>
            <CommandBar onPick={(kind, say) => {
              setBrowse(false);
              const start = (tasks: BoardTask[]) => respondTo(startCommand(kind, tasks, defaultDateKey), say);
              if (boardTasks) start(boardTasks);
              else void refreshTasks().then((tasks) => tasks && start(tasks)).catch(() => undefined);
            }} />
            {commandExample(boardTasks ?? []) && <p className={s.tip}>Or just say it: “{commandExample(boardTasks ?? [])}”</p>}
          </div>
        )}
        {starting && !canChange && (
          <div className={s.ideas} inert={!!thinking}>{shownIdeas.map(ideaButton)}</div>
        )}
        {!inline && browse && (
          <div className={s.ideas}>
            <header>
              <b>Ideas for now</b>
              <button onClick={() => setBrowse(false)} aria-label="Back">
                <X />
              </button>
            </header>
            {shownIdeas.map(ideaButton)}
          </div>
        )}
        {peek && !inline && !browse && !asked && (
          <div className={s.meta + ' ' + s.peek} role="status">
            {(peek.repeat || peek.date) && (
              <span>
                {peek.repeat ? <Repeat2 /> : <CalendarDays />}
                {peek.repeat || dateLabel(peek.date!)}
              </span>
            )}
            {peek.time && (
              <span>
                {peek.reminder ? <Bell /> : <Clock3 />}
                {peek.time}
                {typeof peek.reminder === 'string' && <> · {reminderLabels[peek.reminder]}</>}
              </span>
            )}
          </div>
        )}
        <form
          inert={!!menu}
          className={s.composer}
          onSubmit={(e) => {
            e.preventDefault();
            if (!recording) send(input.current?.value ?? '');
          }}
        >
          {inline && !recording && (
            <button type="button" aria-label="Close" className={s.dismiss}
              onPointerDown={e => e.preventDefault()} onClick={e => close(!e.detail)}>
              <X size={19} />
            </button>
          )}
          {!recording && (!inline || (!hasDraft && !starting && !clear && !thinking)) && <button
            type="button"
            aria-label="Ideas"
            title="Ideas"
            aria-expanded={browse}
            onClick={() => {
              hapticSelect();
              setMenu(false);
              if (touch) input.current?.blur();
              setBrowse(!browse);
            }}
          >
            <Lightbulb />
          </button>}
          <div className={s.field} hidden={recording}>
            <textarea
              ref={input}
              dir="auto"
              rows={1}
              defaultValue={initialText}
              maxLength={1500}
              aria-label={inline ? 'Add or change a goal' : 'Message'}
              placeholder=" "
              enterKeyHint="send"
              onChange={(e) => {
                          if (!e.target.value.trim()) voiceDraft.current = false;
                followTyping(e.currentTarget.value);
                setHasDraft(!!e.target.value.trim());
                const next = preview(e.target.value, defaultDateKey, deviceWeekend());
                if (JSON.stringify(next) !== JSON.stringify(peek)) setPeek(next);
                readLater(e.target.value);
                if (warning) setWarning('');
              }}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  send(e.currentTarget.value);
                }
              }}
            />
            <span className={s.placeholder} aria-hidden>
              {inline && <i className={s.caret} />}
              <span>{placeholder}</span>
            </span>
          </div>
          {!hasDraft && open && (!browse || inline) ? (
            <VoiceInput
              inline={inline}
              disabled={!!job || !!thinking}
              active={recording}
              onActive={onRecording}
              onKeyboard={() => {
                input.current?.focus({ preventScroll: true });
                setWarning('Tap the microphone on your iPhone keyboard to dictate a goal.');
              }}
              onError={setWarning}
              onText={(text, submit) => {
                if (submit && text.length <= 1500) send(text, undefined, true);
                else {
                  fill(text);
                  voiceDraft.current = true;
                  if (text.length > 1500) setWarning('Shorten the message to 1,500 characters.');
                }
              }}
            />
          ) : <button
            className={s.primary}
            data-look={inline && hasDraft ? look : undefined}
            type="submit"
            disabled={!hasDraft || !!job || !!thinking}
            aria-label="Send"
            onMouseDown={(e) => e.preventDefault()}
          >
            <ArrowUp />
          </button>}
        </form>
      </section>
      {choosing && chat.focus && (
        <FocusAreaSheet
          areas={chat.focus.areas}
          selected={chat.focus.selected}
          style={{ top: viewport.offsetTop, height: viewport.height ?? '100dvh' }}
          onSave={chat.focus.save}
          onClose={() => setChoosing(false)}
        />
      )}
      {edit && (
        <dialog
          aria-label="Edit goal"
          className={s.overlay}
          ref={editor}
          style={{ top: viewport.offsetTop, height: viewport.height ?? '100dvh' }}
          onCancel={e => { e.preventDefault(); e.stopPropagation(); back(true); }}
          onPointerDown={(e) => {
            pressed.current = e.target === e.currentTarget;
            if (pressed.current) e.preventDefault();
          }}
          onClick={(e) => {
            if (pressed.current && e.target === e.currentTarget) closeEdit();
            pressed.current = false;
          }}
        >
          <GoalEditor
            key={edit.join('-')}
            tags={chat.tags}
            weekOrder={daysOrder}
            goal={history[edit[0]].goals[edit[1]]}
            view={picker}
            setView={setPicker}
            save={(goal) => update(edit[0], edit[1], goal)}
            close={closeEdit}
          />
        </dialog>
      )}
    </dialog>,
    document.body,
      )}
      {linkSheet}
    </>
  );
}
