'use client';

import { useEffect, useRef, useState } from 'react';
import { notFound } from 'next/navigation';
import { AddTaskComposerRow } from '@/components/ui/AddTaskComposerRow';
import { Plus } from 'lucide-react';
import { FrogDisplay } from '@/components/ui/FrogDisplay';
import { FlyPad } from '@/components/ui/FlyPad';
import type { FrogHandle } from '@/components/ui/frog';
import { RoomPoster } from '@/components/room/RoomPoster';
import { useRoomMetrics } from '@/hooks/useRoom';
import { TASK_CARD_SURFACE } from '@/components/ui/taskSurfaces';
import { todayYmd } from '@/components/board/helpers';
import { useBoardChat, firstTaskDate } from '@/components/ui/quick-add/chat/useBoardChat';
import { dateLabel } from '@/components/ui/quick-add/chat/GoalEditor';
import type { Goal } from '@/components/ui/quick-add/chat/conversation';
import type { FocusArea } from '@/lib/quests/types';
import ChatSheet from '@/components/ui/quick-add/chat/ChatSheet';

type PreviewTask = { id: string; text: string; completed: boolean; date?: string; batchId?: string; time?: string };
const TASKS: PreviewTask[] = [
  { id: 'preview-1', text: 'Buy milk', completed: false },
  { id: 'preview-2', text: 'Call the dentist', completed: false },
  { id: 'preview-3', text: 'Water plants', completed: true },
];
const AREAS: FocusArea[] = [
  { id: 'productivity', emoji: '🎯', label: 'Get things done', short: 'Productivity', ideas: ['focus'] },
  { id: 'mindfulness', emoji: '🧘', label: 'Slow down and be present', short: 'Mindfulness', ideas: ['calm'] },
  { id: 'fitness', emoji: '👟', label: 'Be more active', short: 'Fitness', ideas: ['move'] },
  { id: 'learning', emoji: '📚', label: 'Learn something new', short: 'Learning', ideas: ['learn'] },
  { id: 'relationships', emoji: '💞', label: 'Stay close to people I care about', short: 'Relationships', ideas: ['people'] },
  { id: 'home', emoji: '🏡', label: 'Make my space feel like home', short: 'Home', ideas: ['home'] },
  { id: 'creativity', emoji: '🎨', label: 'Make more of my own stuff', short: 'Creativity', ideas: ['fun'] },
  { id: 'cooking', emoji: '🍳', label: 'Cook more and eat better', short: 'Cooking', ideas: ['food'] },
  { id: 'hobbies', emoji: '🎲', label: 'Make room for fun', short: 'Hobbies', ideas: ['fun'] },
  { id: 'habits', emoji: '🌱', label: 'Build habits that stick', short: 'Habits', ideas: ['easy'] },
];
const FRIENDS = [
  { id: 'friend-1', name: 'Joshi Levi', frogName: 'Pip' },
  { id: 'friend-2', name: 'Dana Cohen', frogName: 'Sunny' },
  { id: 'friend-3', name: 'Daniel Katz', frogName: 'Moss' },
];
const json = (data: unknown) =>
  new Response(JSON.stringify(data), {
    headers: { 'Content-Type': 'application/json' },
  });

export default function FrogChatPreview() {
  if (process.env.NODE_ENV === 'production') notFound();
  const [tasks, setTasks] = useState(TASKS);
  const [areas, setAreas] = useState(['fitness', 'mindfulness', 'relationships']);
  const [day, selectDay] = useState<string | null>(null);
  const frog = useRef<FrogHandle>(null);
  const room = useRoomMetrics('home');
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(true);
  const board = useRef(tasks);
  useEffect(() => { board.current = tasks; }, [tasks]);
  const { board: chatBoard, speech } = useBoardChat(open, frog, day, selectDay);
  const today = todayYmd();
  const date = day ?? today;
  const visible = tasks.filter(t => (t.date || today) === date);

  useEffect(() => {
    const real = window.fetch;
    window.fetch = async (input, init) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      // Keep the preview isolated from live transcription and paid interpretation.
      if (url.includes('/api/chat/interpret')) return json({ ok: false, reason: 'preview' });
      if (url.includes('/api/chat/transcribe')) return json({ available: false });
      if (url.includes('/api/chat/command')) {
        if (init?.method === 'POST') return json({ ok: false, reason: 'preview' });
        const id = new URL(url, location.href).searchParams.get('task');
        const row = board.current.find(t => t.id === id);
        if (id) return json({ task: { type: 'regular', date: row?.date, notes: '', checklist: [], startTime: row?.time ?? '', endTime: '', reminder: '' } });
        return json({ tasks: board.current.filter(t => !t.completed)
          .map(t => ({ id: t.id, title: t.text, date: t.date ?? todayYmd(), time: t.time ?? '' })) });
      }
      if (url.indexOf('/api/tasks') >= 0) {
        const body = JSON.parse(String(init?.body ?? '{}'));
        if (body.move) setTasks(prev => prev.map(t => t.id === body.taskId ? { ...t, date: body.move.date } : t));
        if (body.schedule) setTasks(prev => prev.map(t => t.id === body.taskId ? { ...t, time: body.schedule.startTime } : t));
        if (body.dateKey) setTasks(prev => prev.filter(t => t.id !== body.taskId));
        const batchId = crypto.randomUUID();
        const rows: PreviewTask[] = (body.tasks ?? []).map((t: {
          text: string; dates: string[]; startTime?: string; repeatRule?: Goal['every'] & { byWeekday?: number[] }
        }) => ({
          text: t.text, id: crypto.randomUUID(), batchId, completed: false, time: t.startTime,
          date: firstTaskDate({ date: t.dates[0], days: t.repeatRule?.byWeekday ?? [],
            every: t.repeatRule, title: t.text, done: false, time: '', tag: '', emoji: '' }),
        }));
        if (rows.length) setTasks(prev => [...rows, ...prev]);
        if (body.creationBatchId) setTasks(prev => prev.filter(t => t.batchId !== body.creationBatchId));
        if (body.chatEdit) {
          const goal: Goal = body.chatEdit.after;
          setTasks(prev => prev.map(t => t.id === body.chatEdit.taskId
            ? { ...t, text: goal.title, date: firstTaskDate(goal), time: goal.time } : t));
        }
        return json({ ok: true, batchId, ids: rows.map(t => t.id) });
      }
      if (url.indexOf('/api/user') >= 0) return json({ frogName: 'Pip' });
      if (url.indexOf('/api/friends/names') >= 0)
        return json({ friends: FRIENDS });
      if (url.indexOf('/api/buddy/state') >= 0)
        return json({ byTaskId: {}, bonusFlies: 2 });
      if (url.indexOf('/api/buddy/invite') >= 0)
        return json({ ok: true, bondId: crypto.randomUUID() });
      if (/\/api\/buddy\/[^/]+\/cancel/.test(url)) return json({ ok: true });
      return real(input, init);
    };
    const frame = requestAnimationFrame(() => setReady(true));
    return () => {
      cancelAnimationFrame(frame);
      window.fetch = real;
    };
  }, []);

  return (
    <div className="relative isolate min-h-dvh overflow-clip bg-[hsl(var(--board-list))] text-foreground">
      <div className="absolute inset-x-0 top-0 -z-10 overflow-hidden" style={{ height: room.sheetTop + 48 }}>
        <RoomPoster className="absolute inset-0" />
      </div>
      <FrogDisplay frogRef={frog} hideDeck room={room} isGuest openWardrobe={false}
        onOpenChange={() => {}} showSpeechBubble={speech !== ''} fixedSpeech={speech ?? 'What’s on your mind?'} />
      <section data-fly-sheet data-board-day={day ?? 'today'} className="relative rounded-t-[28px] bg-[hsl(var(--board-list))] pb-32 md:rounded-t-[32px]">
        <div className="mx-auto max-w-2xl p-4">
          <header className="mb-4 flex items-center justify-between gap-2">
            <h1 className="text-xl font-bold">{dateLabel(date)}</h1>
            {day && <button onClick={() => selectDay(null)} className="text-sm font-semibold text-primary">Today</button>}
          </header>
          <div className="grid gap-3">
            {visible.map(t => <div key={t.id} data-task-id={t.id} className="relative">
              <div data-task-card className={'relative flex flex-row-reverse items-center gap-3 p-3 ' + TASK_CARD_SURFACE}>
                <button aria-label={'Toggle ' + t.text} className="shrink-0"
                  onClick={() => setTasks(rows => rows.map(row => row.id === t.id ? { ...row, completed: !row.completed } : row))}>
                  <FlyPad done={t.completed} />
                </button>
                <div className="min-w-0 flex-1 break-words text-sm font-semibold"><span className={t.completed ? 'line-through opacity-60' : ''}>{t.text}</span>
                  {t.time && <div className="text-xs text-muted-foreground">{t.time}</div>}</div>
              </div>
            </div>)}
          </div>
          <div className="mt-3"><AddTaskComposerRow onClick={() => setOpen(true)} /></div>
          <p className="mt-5 text-center text-xs text-muted-foreground">Practice board · Local parsing · No account changes</p>
        </div>
      </section>
      <button aria-label="Add goal" data-board-fab aria-expanded={open}
        className={(open ? 'hidden md:grid ' : 'grid ') + 'fixed bottom-24 right-5 h-12 w-12 place-items-center rounded-full bg-primary text-primary-foreground md:bottom-6 md:right-[max(1.5rem,50vw_-_400px)]'}
        onClick={() => setOpen(true)}><Plus /></button>
      {ready && (
        <ChatSheet
          defaultDateKey={day ?? undefined}
          open={open}
          onOpenChange={setOpen}
          onSubmit={() => {}}
          chat={{
            practice: true,
            accountId: 'goal-preview',
            tags: [],
            tasks,
            board: chatBoard,
            onChange: () => {},
            focus: { areas: AREAS, selected: areas, save: setAreas },
          }}
        />
      )}
    </div>
  );
}
