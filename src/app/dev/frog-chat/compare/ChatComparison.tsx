'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp, Bell, Check, ChevronDown, ChevronRight, Coffee,
  Ellipsis, History, Lightbulb, Maximize2, Mic, Minimize2, NotebookPen,
  Plus, RotateCcw, ShoppingBasket, Square, Undo2, X,
} from 'lucide-react';
import Frog, { type FrogHandle } from '@/components/ui/frog';
import {
  accept, isCurrent, repeatText, respond, wantsUndo,
  type Goal, type Turn,
} from '@/components/ui/quick-add/chat/conversation';
import { dateLabel } from '@/components/ui/quick-add/chat/GoalEditor';
import { reminderKey, reminderLabels } from '@/lib/chatReminder';
import { reminderToMinutes } from '@/lib/calendar/reminders';
import s from './compare.module.css';
import TodayBoard from './TodayBoard';

const concepts = ['Pond mail', 'Messages', 'Pip’s list', 'Today'];
const samples = [
  'Pick up oat milk',
  'Coffee with Maya tomorrow at 4pm. Remind me 15 minutes before.',
];
const ideas = ['Actually make that 5pm', 'Remind me 10 minutes before', 'Walk the dog at 7pm'];
const dictation = 'Call Sam tomorrow at noon';

function sendLocal(history: Turn[], text: string) {
  if (wantsUndo(text)) return history.slice(0, -1);
  const next = respond(history, text);
  const last = next[next.length - 1];
  if (last.goals.length && !last.proposal && !last.updated) {
    const batchId = 'preview-' + next.length;
    next[next.length - 1] = {
      ...last, batchId,
      goals: last.goals.map((goal, i) => ({ ...goal, id: batchId + '-' + i })),
    };
  }
  return next;
}

function example() {
  return samples.reduce<Turn[]>(sendLocal, []);
}

function clock(time: string, before = 0) {
  const [h, m] = time.split(':').map(Number);
  const minutes = (h * 60 + m - before + 1440) % 1440;
  const hour = Math.floor(minutes / 60);
  return (hour % 12 || 12) + ':' + String(minutes % 60).padStart(2, '0') + (hour < 12 ? ' AM' : ' PM');
}

function reply(turn: Turn) {
  if (turn.reply) return turn.reply;
  const goal = turn.goals[0];
  if (!goal) return 'Got it.';
  if (turn.goals.length > 1) return 'Added ' + turn.goals.length + ' to your list.';
  const offset = reminderToMinutes(reminderKey(goal.reminder));
  if (offset !== undefined && goal.time)
    return (turn.updated ? 'Moved it! ' : '') + 'I’ll remind you at ' + clock(goal.time, offset) + '.';
  if (turn.updated) return 'Updated your list.';
  if (/oat milk/i.test(goal.title)) return 'On the list! Oat latte day?';
  return 'On the list!';
}

function Entry({ goal, edit }: { goal: Goal; edit: () => void }) {
  const Icon = /coffee/i.test(goal.title) ? Coffee : /milk/i.test(goal.title) ? ShoppingBasket : NotebookPen;
  const alert = reminderKey(goal.reminder);
  return (
    <button className={s.entry} onClick={edit} aria-label={'Edit ' + goal.title}>
      <span className={s.symbol}><Icon size={20} /></span>
      <span className={s.detail}>
        <strong dir="auto">{goal.title}</strong>
        <span>{repeatText(goal) || dateLabel(goal.date)}{goal.time && ' · ' + clock(goal.time)}</span>
        {alert && <span className={s.alert}><Bell size={13} />{reminderLabels[alert]}</span>}
      </span>
      <ChevronRight size={16} />
    </button>
  );
}

type Props = {
  index: number;
  solo: boolean;
  expand: () => void;
  history: Turn[];
  setHistory: (turns: Turn[]) => void;
};

function Concept({ index, solo, expand, history, setHistory }: Props) {
  const [value, setValue] = useState('');
  const [showIdeas, setShowIdeas] = useState(false);
  const [recording, setRecording] = useState(false);
  const [thread, setThread] = useState(false);
  const [editing, setEditing] = useState<Goal>();
  const [menu, setMenu] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const frog = useRef<FrogHandle>(null);
  const latest = history[history.length - 1];
  const list = index === 2 && !thread;
  const saved = history.flatMap((t, i) => isCurrent(history, i) ? t.goals : []);
  const title = concepts[index];
  const size = index === 2 ? 176 : index === 1 ? 66 : 82;
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
    if (latest && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      frog.current?.fireEmote(latest.goals.length ? 'hop' : 'question');
  }, [latest, thread]);
  function send(message: string) {
    if (!message.trim()) return;
    setHistory(sendLocal(history, message.trim()));
    setValue('');
    setShowIdeas(false);
    setRecording(false);
    input.current?.focus();
  }
  function choose(message: string) {
    setValue(message);
    setShowIdeas(false);
    setRecording(false);
    input.current?.focus();
  }
  const undo = (
    <button className={s.undo} onClick={() => setHistory(history.slice(0, -1))}>
      <Undo2 size={14} />Undo
    </button>
  );
  const composer = <>
        {showIdeas && <div className={s.ideas}>{(index === 3 ? ["I'd like to start working out more", 'Lunch tomorrow at noon', 'Actually make that 5pm'] : latest ? ideas : samples).map(t =>
          <button key={t} onClick={() => choose(t)}>{t}</button>)}</div>}
        <form className={s.composer} onSubmit={e => { e.preventDefault(); send(recording ? dictation : value); }}>
          {recording ? (
            <>
              <button type="button" aria-label="Cancel voice demo" onClick={() => setRecording(false)}><X size={20} /></button>
              <span className={s.record}><i />Voice demo · 0:03</span>
              <button type="button" aria-label="Review sample transcript" onClick={() => choose(dictation)}><Square size={16} fill="currentColor" /></button>
            </>
          ) : (
            <>
              <button type="button" aria-label="Example messages" aria-expanded={showIdeas} onClick={() => setShowIdeas(!showIdeas)}>
                {showIdeas ? <ChevronDown size={21} /> : index === 1 ? <Plus size={23} /> : <Lightbulb size={21} />}
              </button>
              <input ref={input} aria-label={'Message Pip in ' + title} value={value} dir="auto" maxLength={1500}
                autoComplete="off" placeholder={index === 2 ? 'Tell Pip what’s next…' : 'Message Pip…'} onChange={e => setValue(e.target.value)} />
            </>
          )}
          {value.trim() || recording
            ? <button key="send" type="submit" className={s.send} aria-label="Send"><ArrowUp size={21} /></button>
            : <button key="mic" type="button" aria-label="Preview voice message" className={s.send} onClick={() => { setRecording(true); setShowIdeas(false); }}><Mic size={20} /></button>}
        </form>
  </>;
  const prompt = !latest ? 'What’s on your mind?' : reply(latest);
  return (
    <section className={s.concept} aria-label={title} data-design={index}>
      <div className={s.caption}>
        <button onClick={expand} aria-label={solo ? 'Compare all' : 'Focus on ' + title}>
          <b>{'ABCD'[index]}</b>{title}{solo ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </button>
      </div>
      <div className={s.screen}>
        {index === 3 ? <TodayBoard history={history} prompt={prompt} send={send}
          close={() => { setShowIdeas(false); setRecording(false); }}
          edit={setEditing} undo={undo}>{composer}</TodayBoard> : <>
        <div className={s.contact}>
          <div className={s.portrait}>
            <Frog ref={frog} placeholder width={size} height={size} visualOffsetY={index === 2 ? -12 : -4} pokeable fidget />
          </div>
          <div className={s.name}>
            <b>Pip</b>
            {index === 0 && <small>At the pond</small>}
          </div>
          {index === 2 && <p className={s.speech}>{prompt}</p>}
          <button className={s.tools} aria-label="Conversation options" onClick={() => setMenu(!menu)}>
            <Ellipsis size={22} />
          </button>
          {index === 2 && <button className={s.switch} aria-label={list ? 'Show messages' : 'Show list'} onClick={() => setThread(!thread)}>
            {list ? <History size={19} /> : <NotebookPen size={19} />}
          </button>}
        </div>
        {menu && (
          <div className={s.pop}>
            <button onClick={() => { setHistory([]); setMenu(false); }}>Start fresh</button>
            <button onClick={() => { setHistory(example()); setMenu(false); }}>Restore example</button>
          </div>
        )}
        <div className={s.messages} ref={log}>
          {list ? (
            <>
              {latest && <div className={s.quote} dir="auto">{latest.text}</div>}
              <div className={s.listTitle}>My tasks {latest && undo}</div>
              {saved.map(g => <Entry key={g.id} goal={g} edit={() => setEditing(g)} />)}
              {!saved.length && <div className={s.empty}>Your next task will appear here.</div>}
            </>
          ) : (
            <>
              <div className={s.date}>Today</div>
              {!latest && <div className={s.hello}>
                {index === 0 && <span className={s.sticker} />}
                <p className={s.incoming}>What’s on your mind?</p>
              </div>}
              {history.map((turn, i) => (
                <div key={i} className={s.pair}>
                  <div className={s.outgoing} dir="auto">{turn.text}</div>
                  <div className={s.answer}>
                    {index === 0 && <span className={s.face} />}
                    <div className={s.incoming}>
                      <p>{reply(turn)}</p>
                      {isCurrent(history, i) && turn.goals.map(g => (
                        <Entry key={g.id} goal={g} edit={() => setEditing(g)} />
                      ))}
                    </div>
                  </div>
                  {turn === latest && !!turn.goals.length && !turn.proposal &&
                    <div className={s.receipt}><Check size={14} />{turn.updated ? 'Updated' : 'Added'}{undo}</div>}
                </div>
              ))}
            </>
          )}
          {latest?.proposal && <button className={s.suggestion} onClick={() => send('yes')}>
            <Plus size={16} />{accept(latest).goals.map(g => g.title).join(', ')}
          </button>}
          {latest?.choices?.map(choice => <button className={s.suggestion} key={choice} onClick={() => send(choice)}>{choice}</button>)}
        </div>
        {composer}
        </>}
        {editing && <div className={s.shade}>
          <form className={s.edit} onSubmit={e => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const name = String(data.get('name')).trim();
            if (!name) return;
            const time = String(data.get('time'));
            const reminder = Object.keys(reminderLabels).find(k => k === data.get('alert')) as keyof typeof reminderLabels | undefined;
            const goal = { ...editing, title: name, time, reminder: time ? reminder : undefined };
            setHistory([...history, { at: Date.now(), text: 'Edit ' + name, updated: true, previous: editing,
              batchId: 'edited', goals: [goal] }]);
            setEditing(undefined);
          }}>
            <b>Edit task</b>
            <input name="name" aria-label="Title" required maxLength={100} defaultValue={editing.title} />
            <input type="time" name="time" aria-label="Time" defaultValue={editing.time} />
            <select name="alert" aria-label="Reminder" defaultValue={reminderKey(editing.reminder) ?? ''}>
              <option value="">No reminder</option>
              {Object.entries(reminderLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
            <div><button type="button" onClick={() => setEditing(undefined)}>Cancel</button><button type="submit">Save</button></div>
          </form>
        </div>}
      </div>
    </section>
  );
}

export default function ChatComparison() {
  const [focus, setFocus] = useState<number | null>(null);
  const [history, setHistory] = useState<Turn[]>(example);
  const [version, setVersion] = useState(0);
  const [mobile, setMobile] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    const media = matchMedia('(max-width: 990px)');
    function resize() { setMobile(media.matches); }
    function route() {
      if (location.hash === '#today') setFocus(3);
    }
    route();
    window.addEventListener('hashchange', route);
    resize();
    media.addEventListener('change', resize);
    el.showModal();
    return () => { el.close(); window.removeEventListener('hashchange', route); media.removeEventListener('change', resize); };
  }, []);
  function reset(blank: boolean) {
    setHistory(blank ? [] : example());
    setVersion(v => v + 1);
  }
  const chosen = focus ?? (mobile ? 0 : null);
  return (
    <dialog ref={dialog} className={s.stage + ' pond-panel'} onCancel={e => { e.preventDefault(); setFocus(null); }} aria-label="Frog chat design preview">
      <div className={s.wrap}>
        <header className={s.top}>
          <h1><span>Frogress</span> Chat preview</h1>
          <div>
            <button onClick={() => reset(true)}>Start fresh</button>
            <button onClick={() => reset(false)}><RotateCcw size={15} />Reset</button>
          </div>
        </header>
        <nav className={s.tabs} aria-label="Compare designs">
          {!mobile && <button aria-pressed={chosen === null} onClick={() => setFocus(null)}>Compare A–C</button>}
          {concepts.map((title, i) => <button key={title} aria-pressed={chosen === i} onClick={() => setFocus(i)}>{'ABCD'[i]} · {title}</button>)}
        </nav>
        <div className={s.views} data-solo={chosen !== null}>
          {concepts.map((title, i) => ((chosen === null && i < 3) || chosen === i) && (
            <Concept key={title + version} index={i} solo={chosen === i}
              expand={() => setFocus(chosen === i ? null : i)} history={history} setHistory={setHistory} />
          ))}
        </div>
        <footer>{chosen === 3 ? 'Tap + and try “Walk the dog at 7pm” or “Coffee tomorrow at noon”.' : 'Try a message in any design. All four share one conversation.'} Voice is simulated and nothing is saved.</footer>
      </div>
    </dialog>
  );
}
