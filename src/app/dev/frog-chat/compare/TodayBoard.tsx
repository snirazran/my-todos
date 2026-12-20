import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Bell, Check, ChevronRight, Plus, X } from 'lucide-react';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import { FrogSpeechBubble } from '@/components/ui/FrogSpeechBubble';
import { ymdLocal } from '@/components/ui/quick-add/utils';
import { accept, isCurrent, repeatText, type Goal, type Turn } from '@/components/ui/quick-add/chat/conversation';
import { dateLabel } from '@/components/ui/quick-add/chat/GoalEditor';
import { reminderKey, reminderLabels } from '@/lib/chatReminder';
import s from './compare.module.css';

type Props = {
  history: Turn[];
  prompt: string;
  send: (message: string) => void;
  close: () => void;
  edit: (goal: Goal) => void;
  undo: ReactNode;
  children: ReactNode;
};

export default function TodayBoard({ history, prompt, send, close, edit, undo, children }: Props) {
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState<string[]>([]);
  const board = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const frog = useRef<FrogHandle>(null);
  const first = useRef<HTMLDivElement>(null);
  const latest = history.at(-1);
  const previous = useRef(latest);
  const today = ymdLocal(new Date());
  const tasks = history.flatMap((t, i) => isCurrent(history, i) ? t.goals : []).reverse();
  const [day, setDay] = useState<{ selected: string; turn?: Turn }>({ selected: today, turn: latest });
  const added = latest && !latest.proposal ? latest.goals[0] : undefined;
  const suggestion = latest?.proposal ? accept(latest).goals : [];
  const selected = day.turn === latest ? day.selected : added?.date || today;
  const dates = Array.from(new Set([today, ...tasks.map(g => g.date)])).sort();
  const visible = tasks.filter(g => g.date === selected);
  const done = visible.filter(g => checked.includes(g.id!)).length;
  const [responded, setResponded] = useState(false);
  function openBar() {
    setOpen(true);
    requestAnimationFrame(() => dock.current?.querySelector('input')?.focus({ preventScroll: true }));
  }
  function collapse() {
    close();
    setOpen(false);
  }

  useLayoutEffect(() => {
    if (previous.current === latest) return;
    previous.current = latest;
    const view = board.current!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const row = first.current;
    const source = dock.current;
    const fromBelow = view.scrollTop > 4;
    const incoming = source && row && added && latest?.goals.some(g => g.id === row.dataset.id);
    let animation: Animation | undefined;
    function arrive() {
      if (!reduced) frog.current?.fireEmote(added ? 'hop' : 'question');
      if (!incoming || !row || !source) return;
      row.style.opacity = '';
      const distance = source.getBoundingClientRect().top - row.getBoundingClientRect().bottom;
      animation = row.animate(reduced ? [{ opacity: .45 }, { opacity: 1 }] : [
        { transform: 'translateY(' + Math.max(0, distance) + 'px) scale(.94)', opacity: .5 },
        { transform: 'translateY(0) scale(1)', opacity: 1 },
      ], { duration: 250, easing: 'cubic-bezier(.23,1,.32,1)' });
    }
    // Keep the reply and the destination in one viewport, even for a future day.
    if (fromBelow && !reduced && 'onscrollend' in view) {
      if (incoming && row) row.style.opacity = '0';
      view.addEventListener('scrollend', arrive, { once: true });
      view.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      view.scrollTop = 0;
      arrive();
    }
    return () => {
      view.removeEventListener('scrollend', arrive);
      if (row) row.style.opacity = '';
      animation?.cancel();
    };
  }, [latest, added]);

  return (
    <div className={s.home} onKeyDown={e => {
      if (e.key === 'Escape' && open) { e.preventDefault(); collapse(); }
    }}>
      <div ref={board} className={s.board}>
        <div className={s.room}>
          <div className={s.resident}>
            <Frog ref={frog} placeholder width={180} height={180} pokeable fidget />
          </div>
          <div aria-live="polite">
            <FrogSpeechBubble rate={0} done={done} total={visible.length}
              fixedMessage={responded && latest ? prompt : open ? 'What should we add?' : 'What’s on your mind?'}
              className={s.homeBubble} />
          </div>
        </div>
        <div className={s.paper}>
          <div className={s.dayHead}>
            <h2>{dateLabel(selected)}</h2><span>{done} / {visible.length} done</span>
            <button onClick={openBar} aria-label="Add a task to the board"><Plus size={18}/>Add task</button>
          </div>
          <div className={s.days} aria-label="Task dates">
            {[selected, ...dates.filter(date => date !== selected)].map(date =>
              <button key={date} aria-pressed={date === selected}
                onClick={() => setDay({ selected: date, turn: latest })}>
                {date === today ? 'Today' : dateLabel(date)}
              </button>)}
          </div>
          {visible.length === 0 && <p className={s.nothing}>Tap + to add your first task.</p>}
          {visible.map((g, i) => {
            const complete = checked.includes(g.id!);
            const key = reminderKey(g.reminder);
            return (
              <div key={g.id} className={s.taskRow} data-id={g.id}
                data-recent={responded && added?.id === g.id} ref={i === 0 ? first : undefined}>
                <button className={s.tick} aria-label={'Complete ' + g.title} aria-pressed={complete}
                  onClick={() => setChecked(complete ? checked.filter(id => id !== g.id) : [...checked, g.id!])}>
                  <span>{complete && <Check size={14} />}</span>
                </button>
                <button onClick={() => edit(g)} aria-label={'Edit ' + g.title} className={s.rowName}>
                  <span dir="auto">{g.title}</span>
                  {repeatText(g) && <small>{repeatText(g)}</small>}
                  {g.time && <small>{g.time}{key && <><Bell size={12} />{reminderLabels[key]}</>}</small>}
                </button>
                <ChevronRight size={16} />
              </div>
            );
          })}
          {selected === today && !!history.length && <div className={s.routines}>
            <h3>Daily habits</h3>
            {['Drink water', 'Read 10 pages', 'Water the plants', 'Walk around the block', 'Practice Spanish', 'Stretch for 5 minutes'].map(t =>
              <label key={t}><input type="checkbox" />{t}</label>)}
          </div>}
        </div>
      </div>
      {open ? <div ref={dock} className={s.dock} onSubmitCapture={() => setResponded(true)}>
        <div className={s.feedback}>
          {suggestion.length ? <button className={s.offer} onClick={() => send('yes')}>
            <Plus size={16}/><strong>{suggestion.map(g => g.title).join(', ')}
              {suggestion.length === 1 && <small>{repeatText(suggestion[0])}</small>}
            </strong>
          </button>
            : latest?.choices?.length ? latest.choices.map(v => <button key={v} onClick={() => send(v)}>{v}</button>)
            : responded && added ? <><button onClick={() => edit(added)}><Check size={15}/><span>{added.title}</span>{dateLabel(added.date)}</button>{undo}</> : null}
        </div>
        <button className={s.collapse} onClick={collapse} aria-label="Close task input"><X size={18}/></button>
        {children}
      </div> : <button className={s.fab} aria-label="Add task" onClick={openBar}><Plus size={26} /></button>}
    </div>
  );
}
