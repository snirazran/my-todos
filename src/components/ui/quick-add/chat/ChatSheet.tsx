'use client';

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import {
  ArrowUp,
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
  Ellipsis,
  Lightbulb,
  Link2,
  Plus,
  Repeat2,
  Undo2,
  UserPlus,
  X,
} from 'lucide-react';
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
  sourceIndex,
  wantsUndo,
  weekdays,
  type ChatFriend,
  type Goal,
  type Turn,
} from './conversation';
import { GoalEditor, dateLabel, type EditorView } from './GoalEditor';
import {
  hapticError,
  hapticSelect,
  hapticSuccess,
  hapticTick,
} from '@/lib/haptics';
import { playTaskAdd, playTick } from '@/lib/catchSounds';
import { useChatSheet, reduceMotion } from './useChatSheet';
import s from './chat.module.css';

import { createPortal } from 'react-dom';
import useSWR from 'swr';
import { bootstrapFetcher } from '@/lib/bootstrapFetcher';
import { useRegisterOpenSheet } from '@/lib/sheetStore';
import type { QuickAddSheetProps, SavedTag } from '../types';
import {
  askFrog,
  cancelInvite,
  createAction,
  editGoal,
  frogThinks,
  resolveTag,
  sendInvite,
  undoBatch,
  type ChatContext,
} from './taskActions';
import { BuddyTaskInvite } from '@/components/ui/buddy/BuddyTaskInvite';
import { useBuddyBonusFlies } from '@/hooks/useBuddyState';
import { mutateFriendsCaches } from '@/hooks/useFriendsSync';
import { trackAnalyticsEvent } from '@/lib/analytics/client';

function GoalCard({
  goal,
  edit,
  picked,
  toggle,
}: {
  goal: Goal;
  edit: () => void;
  picked?: boolean;
  toggle?: () => void;
}) {
  const days = repeatText(goal);
  const body = (
    <>
      <span className={s.icon} aria-hidden>
        {goal.emoji}
      </span>
      <span className={s.details}>
        <b dir="auto" className={goal.done ? s.done : ''}>
          {goal.title}
        </b>
        <span className={s.meta}>
          <span>
            {days ? <Repeat2 /> : <CalendarDays />}
            {days || dateLabel(goal.date)}
          </span>
          {goal.time && (
            <span>
              {goal.reminder ? <Bell /> : <Clock3 />}
              {goal.time}
            </span>
          )}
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
    <button className={s.card} onClick={edit} aria-label={'Edit ' + goal.title}>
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
  status?: string;
};
type Stored = { history: Turn[] };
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
const FRESH_AFTER = 60 * 60 * 1000;
function stale(items: Turn[]) {
  if (!items.length) return false;
  const newest = Math.max(...items.map((turn) => turn.at || 0));
  return Date.now() - newest > FRESH_AFTER;
}
function loadThread(key: string): Stored {
  const fallback = { history: [] };
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null');
    return Array.isArray(data?.history) &&
      data.history.every((t: Turn) => Array.isArray(t?.goals)) &&
      !stale(data.history)
      ? data
      : fallback;
  } catch {
    return fallback;
  }
}

export default function ChatSheet({
  chat,
  open,
  initialText = '',
  defaultDateKey,
  defaultSectionId,
  sections = [],
  categoryTagMap,
  focusCategoryIds,
  daysOrder,
  onOpenChange,
}: Props) {
  const key = 'frogress.chat.v1.' + chat.accountId;
  const [{ history }, setThread] = useState<Stored>(() => loadThread(key));
  const [job, setJob] = useState<Job | null>(null);
  const [failed, setFailed] = useState(false);
  const [menu, setMenu] = useState<false | 'options' | 'help' | 'clear'>(false);
  const [away, setAway] = useState(false);
  const pinned = useRef(true);
  const options = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLDivElement>(null);

  const [full, setFull] = useState(false);
  const [browse, setBrowse] = useState(false);
  const [edit, setEdit] = useState<[number, number] | null>(null);
  const [picker, setPicker] = useState<EditorView>(null);
  const leaving = useRef(false);
  const pressed = useRef(false);
  const [hasDraft, setHasDraft] = useState(!!initialText.trim());
  const [temporary, setTemporary] = useState(false);
  const [warning, setWarning] = useState('');
  const [thinking, setThinking] = useState('');
  const [peek, setPeek] = useState<ReturnType<typeof preview>>(() =>
    preview(initialText, defaultDateKey, deviceWeekend()),
  );
  const busy = useRef(false);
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
  );
  const viewport = useKeyboardInset(open);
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
  useRegisterOpenSheet(open);

  function persist(items: Turn[]) {
    const data = { history: items.slice(-150) };
    setThread(data);
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      setTemporary(true);
    }
  }
  // Keep pending requests alive across dismissals, but reset transient UI on
  // each new opening before the textarea receives focus.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) setWasOpen(open);
  if (open && !wasOpen) {
    setHasDraft(!!initialText.trim());
    setPeek(preview(initialText, defaultDateKey, deviceWeekend()));
    setAway(false);
    setFull(false);
    setBrowse(false);
    setMenu(false);
    setEdit(null);
    setPicker(null);
    setWarning('');
    if (!job && !thinking && stale(history)) setThread({ history: [] });
  }
  function fill(value: string) {
    const field = input.current;
    if (!field) return;
    field.value = value;
    setHasDraft(!!value.trim());
    setPeek(preview(value, defaultDateKey, deviceWeekend()));
    setMenu(false);
    setBrowse(false);
    setWarning('');
    field.focus({ preventScroll: true });
  }
  function latest() {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
    pinned.current = true;
    setAway(false);
  }
  useLayoutEffect(() => {
    const el = log.current;
    if (!open || !el) return;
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
  }, [open]);
  useLayoutEffect(() => {
    if (open && pinned.current && log.current)
      log.current.scrollTop = log.current.scrollHeight;
  }, [
    open,
    history,
    full,
    browse,
    viewport.height,
    job,
    thinking,
    failed,
    warning,
    menu,
  ]);
  useLayoutEffect(() => {
    if (!open) return;
    if (edit) {
      const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
      const target = editor.current?.querySelector<HTMLElement>(
        fine.matches ? 'input' : 'form',
      );
      target?.focus({ preventScroll: true });
    } else if (menu)
      options.current?.querySelector('button')?.focus({ preventScroll: true });
    else if (!browse) input.current?.focus({ preventScroll: true });
  }, [open, browse, edit, menu]);
  useEffect(() => {
    if (!open) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [open]);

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
    panel.animate(
      [{ transform: 'translateY(0)' }, { transform: 'translateY(28px)' }],
      { duration: 150, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards' },
    );
    const fade = overlay.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 150,
      easing: 'ease-out',
      fill: 'forwards',
    });
    void fade.finished.then(endEdit, endEdit);
  }
  function back(instant = false) {
    if (edit) {
      if (picker) setPicker(null);
      else closeEdit(instant);
    } else if (menu) setMenu(false);
    else if (browse) setBrowse(false);
    else close(instant);
  }
  async function commit(action: Job) {
    if (busy.current) return;
    busy.current = true;
    setJob(action);
    setFailed(false);
    setWarning('');
    closeEdit();
    setBrowse(false);
    let next: Turn[];
    try {
      next = await action.run();
    } catch {
      if (dialog.current) hapticError();
      setFailed(true);
      return;
    } finally {
      busy.current = false;
    }
    persist(next);
    setJob(null);
    if (action.created) {
      playTaskAdd();
      hapticSuccess();
    } else {
      playTick();
      hapticTick();
    }
    if (dialog.current) nextReaction.current = action.created ? 'hop' : 'love';
    chat.onChange(
      action.created
        ? next[next.length - 1].goals.map((g) => g.id!)
        : undefined,
    );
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
    const action = createAction(turn, chat.accountId);
    const items = history.slice();
    void commit({
      label: turn.text,
      created: true,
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
    const sent = turn?.invite;
    if (!job && sent?.bondId) {
      const bondId = sent.bondId;
      void commit({
        label: 'Undo',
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
      status: 'Sending…',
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
    const goal = turn?.goals[0];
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
        at: Date.now(),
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
  function send(value: string, emoji?: string) {
    const text = value.trim();
    if (!text || job || busy.current) return;
    setWarning('');
    latest();
    setMenu(false);
    const undoWord = wantsUndo(text);
    const undoable =
      (!!history[last]?.batchId || !!history[last]?.invite?.bondId) &&
      (undoWord === 'undo' || Date.now() - history[last].at < 10 * 60 * 1000);
    if (undoWord && undoable) {
      fill('');
      undo();
      return;
    }
    if (undoWord === 'undo') {
      setWarning('No recent action to undo.');
      return;
    }
    const asked = history[last]?.invite;
    if (
      !emoji &&
      asked?.step === 'link' &&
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
    });
    const turn = next[next.length - 1];
    if (turn.goals.length && !turn.proposal && !valid(turn.goals)) return;
    setBrowse(false);
    if (!emoji) fill('');
    else input.current?.focus({ preventScroll: true });
    if (turn.invite?.step === 'send') {
      deliver(next);
      return;
    }
    if (turn.updated) {
      const prev = history[sourceIndex(history, turn.goals[0]?.id)];
      const before = prev?.goals.find((g) => g.id === turn.goals[0]?.id);
      if (!prev?.batchId || !before || turn.at - prev.at > 30 * 60 * 1000) {
        setWarning('Tap the goal you want to change.');
        return;
      }
      void commit({
        label: text,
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
    if (turn.unsure && frogThinks && !emoji) {
      void think(text, next);
      return;
    }
    place(next, emoji);
  }
  async function think(text: string, fallback: Turn[]) {
    busy.current = true;
    setThinking(text);
    const now = new Date();
    const saved = history.filter((item) => item.goals.length && !item.proposal).pop();
    const wish = fallback[fallback.length - 1].wish;
    const more = !!wish && wish !== text;
    const answer = await askFrog({
      text: (wish ?? text).slice(0, 500),
      today: defaultDateKey ?? ymdLocal(now),
      weekday: weekdays[now.getDay()],
      lastReply: more ? undefined : history[last]?.reply?.slice(0, 240),
      lastGoal: saved?.goals[saved.goals.length - 1]?.title.slice(0, 140),
      more,
      offered: fallback
        .slice(0, -1)
        .flatMap((item) => [
          ...(item.offered ?? []),
          ...item.goals.map((goal) => goal.title),
        ])
        .slice(-15)
        .map((title) => title.slice(0, 100)),
    });
    busy.current = false;
    setThinking('');
    place(
      answer
        ? adopt(fallback, answer, defaultDateKey, {
            tasks: chat.tasks,
            weekend: deviceWeekend(),
          })
        : fallback,
    );
  }
  function place(next: Turn[], emoji?: string) {
    const turn = next[next.length - 1];
    if (turn.goals.length && !turn.proposal && !valid(turn.goals)) return;
    const eligible = (categoryTagMap ?? [])
      .filter((m) => focusCategoryIds?.includes(m.categoryId))
      .flatMap((m) => m.tagIds);
    turn.goals = turn.goals.map((g) => {
      const goal = resolveTag(g, chat.tags, eligible);
      const section = sections.find(
        (s) => goal.tagId && s.tagIds?.includes(goal.tagId),
      );
      return {
        ...goal,
        sectionId: defaultSectionId ?? section?.id,
        emoji: emoji || goal.emoji,
      };
    });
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
          edit={() => {
            if (!job) {
              hapticSelect();
              leaving.current = false;
              setPicker(null);
              setEdit([i, j]);
            }
          }}
        />
      );
    });
  }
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
  if (!open) return <>{null}{linkSheet}</>;
  return (
    <>
      {createPortal(
    <dialog
      ref={dialog}
      aria-label={edit ? 'Edit goal' : 'Chat with your frog'}
      className={'pond-panel ' + s.root}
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
      }}
    >
      <div
        className={s.veil}
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => back()}
      />
      <section ref={sheet} inert={!!edit} className={s.sheet} data-full={full}>
        <button
          className={s.handle}
          data-sheet-handle
          aria-label={full ? 'Collapse' : 'Expand'}
          {...handle}
        >
          <span />
        </button>
        <header>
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
                    'Buy milk tomorrow at 5pm',
                    'Stretch every Monday and Friday',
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
                      : 'Send one goal per line to review several together. Tap a goal to edit it.'}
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
        <div
          inert={!!menu || browse}
          hidden={browse}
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
          {!history.length && !job && !thinking && !browse && (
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
                data-latest={i === last ? true : undefined}
              >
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
                {turn.goals.length > 0 && (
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
                          {chosen.length > 1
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
                {!turn.proposal && (choices.length > 0 || !!offer) && (
                  <div className={s.actions}>
                    {offer === 'ask' && (
                      <button
                        className={turn.goals.length ? undefined : s.primary}
                        disabled={!!job}
                        onClick={() => invite(i)}
                      >
                        <UserPlus size={16} />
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
          {job && (
            <div className={s.pending}>
              {history[last]?.text !== job.label && (
                <div className={s.mine}>
                  <span dir="auto">{job.label}</span>
                </div>
              )}
              {!failed && <div role="status">{job.status ?? 'Saving…'}</div>}
            </div>
          )}
          {thinking && !job && (
            <div className={s.pending}>
              <div className={s.mine}>
                <span dir="auto">{thinking}</span>
              </div>
              <div role="status">Thinking…</div>
            </div>
          )}
        </div>
        {job && failed && (
          <div className={s.error} role="alert">
            {'Couldn’t confirm this change. Check your board or retry.'}
            <div className={s.actions}>
              <button onClick={() => commit(job)}>Retry</button>
              <button
                onClick={() => {
                  if (job.created && !hasDraft) fill(job.label);
                  setJob(null);
                  setFailed(false);
                }}
              >
                {job.created && !hasDraft ? 'Back to draft' : 'Dismiss'}
              </button>
            </div>
          </div>
        )}
        {warning && (
          <p className={s.error} role="alert">
            {warning}
          </p>
        )}
        {browse && (
          <div className={s.ideas}>
            <header>
              <b>Ideas for now</b>
              <button onClick={() => setBrowse(false)} aria-label="Back">
                <X />
              </button>
            </header>
            {ideas().map((idea) => (
              <button
                key={idea}
                onClick={() =>
                  send(idea.slice(idea.indexOf(' ') + 1), idea.split(' ')[0])
                }
              >
                {idea}
                <Plus size={18} />
              </button>
            ))}
          </div>
        )}
        {peek && !browse && (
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
              </span>
            )}
          </div>
        )}
        <form
          inert={!!menu}
          className={s.composer}
          onSubmit={(e) => {
            e.preventDefault();
            send(input.current?.value ?? '');
          }}
        >
          <button
            type="button"
            aria-label="Ideas"
            aria-expanded={browse}
            onClick={() => {
              hapticSelect();
              setMenu(false);
              setBrowse(!browse);
            }}
          >
            <Lightbulb />
          </button>
          <textarea
            ref={input}
            dir="auto"
            rows={1}
            defaultValue={initialText}
            maxLength={1500}
            aria-label="Message"
            placeholder={
              profile?.frogName ? 'Message ' + name + '…' : 'Message your frog…'
            }
            enterKeyHint="send"
            onChange={(e) => {
              setHasDraft(!!e.target.value.trim());
              const next = preview(e.target.value, defaultDateKey, deviceWeekend());
              if (JSON.stringify(next) !== JSON.stringify(peek)) setPeek(next);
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
          <button
            className={s.primary}
            type="submit"
            disabled={!hasDraft || !!job || !!thinking}
            aria-label="Send"
            onMouseDown={(e) => e.preventDefault()}
          >
            <ArrowUp />
          </button>
        </form>
      </section>
      {edit && (
        <div
          className={s.overlay}
          ref={editor}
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
        </div>
      )}
    </dialog>,
    document.body,
      )}
      {linkSheet}
    </>
  );
}
