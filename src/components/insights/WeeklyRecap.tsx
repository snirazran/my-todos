'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Download, Pause, Play, Share2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { achievement, count, dateLabel, duration, findings, period } from '@/lib/insights/patterns';
import { weekCharacter, type WeekCharacter } from '@/lib/insights/character';
import type { InsightData } from '@/lib/insights/report';
import { artAt, illustrations, weeklyArt, type RecapArt } from '@/lib/insights/rotation';
import { shiftYMD } from '@/lib/weekStart';
import { PinPlan, useWeeklyCoach } from './WeeklyCoachCard';
import { acknowledge } from './useReport';
import { canShare, poster, sharePoster } from './poster';
import { scenery } from './scenery';
import s from './Recap.module.css';

function Stage({ art }: { art: RecapArt }) {
  const layers = scenery(art);
  return <div className={s.stage} data-motif={art.motif} aria-hidden>
    <div className={s.back} style={{ backgroundImage: 'url("' + layers.back + '")' }} />
    <div className={s.art} style={{ backgroundImage: 'url(' + art.src + ')' }} />
    <div className={s.front} style={{ backgroundImage: 'url("' + layers.front + '")' }} />
  </div>;
}

function Experiment({ uid, data }: { uid: string; data: InsightData }) {
  const start = shiftYMD(data.range.to, 1);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const { note, data: status, ask, requesting, failed } = useWeeklyCoach({ uid, start, timezone });
  const [useCoach, setUseCoach] = useState(false);
  const idea = findings(data)[0];
  const coached = useCoach && note;
  const action = coached && note.focus ? note.focus : idea.action;
  return <>
    <p>{coached ? note.takeaway : idea.title}</p>
    <strong>{action}</strong>
    <PinPlan uid={uid} start={start} text={action} />
    {data.summary.planned >= 3 && status && !status.locked && !status.tooEarly &&
      <div><button type="button" className={s.ask} disabled={requesting} onClick={() => {
        if (!note) void ask();
        setUseCoach(!coached);
      }}>{requesting ? 'Reading your week…' : failed ? 'Try AI coach again' : coached ? 'Back to my pattern'
        : note ? 'See my AI coach’s plan' : 'Ask my weekly AI coach'}</button></div>}
  </>;
}

export default function WeeklyRecap({ uid, data, onClose }: { uid: string; data: InsightData; onClose: () => void }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [hidden, setHidden] = useState(document.hidden);
  useEffect(() => {
    const update = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const { range, summary } = data;
  useEffect(() => {
    acknowledge(range.from);
    try { localStorage.setItem('frogress.recap.' + uid, shiftYMD(range.to, 1)); } catch { /* private browsing */ }
  }, [range.from, range.to, uid]);
  const art = weeklyArt(uid, range.from);
  const scenes = [art.moment, art.cover, art.plan];
  const character = weekCharacter(data, scenes);
  const posterArt = scenes.find(item => character.matches.includes(item.name)) ?? art.cover;
  const scene = [art.cover, ...(posterArt === art.plan ? [art.plan, art.moment] : [art.moment, art.plan])][step];
  const heads = [summary.completed ? count(summary.completed, 'task') + ' done' : duration(summary.focusSeconds) + ' in focus',
    character.name, 'One thing to try', 'Your week to share'];
  const last = step === heads.length - 1;
  function move(delta: number) {
    const dest = step + delta;
    if (dest < 0 || dest >= heads.length) return;
    setStep(dest);
    if (dest === heads.length - 1) trackAnalyticsEvent('weekly_recap', { action: 'finish' });
  }
  function explore() {
    onClose();
    trackAnalyticsEvent('weekly_recap', { action: 'patterns' });
    router.push('/insights');
  }
  return (
    <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className={s.shade} />
        <Dialog.Content className={s.frame} data-step={step}
          style={scene ? {
            '--ink': scene.ink, '--accent': scene.accent, '--button-text': scene.top,
            '--scene': 'linear-gradient(155deg,' + scene.top + ',' + scene.bottom + ')',
          } as React.CSSProperties : undefined}
          aria-describedby={undefined}
          onOpenAutoFocus={event => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          }}
          onKeyDown={e => {
            if (e.key === 'ArrowRight') move(1);
            if (e.key === 'ArrowLeft') move(-1);
          }}
          onTouchStart={e => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
          onTouchEnd={e => {
            if (!touch.current) return;
            const dx = e.changedTouches[0].clientX - touch.current.x;
            const dy = e.changedTouches[0].clientY - touch.current.y;
            if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.6) move(dx < 0 ? 1 : -1);
            touch.current = null;
          }}>
          <Dialog.Title className="sr-only">Weekly recap for {period(range.from, range.to)}</Dialog.Title>
          <div className={s.progress} aria-hidden>
            {heads.map((_, i) => <span key={i} data-on={i < step || last}>
              {i === step && !last && <b style={{
                animationDuration: [8, 10, 15][step] + 's',
                animationPlayState: paused || hidden ? 'paused' : 'running',
              }} onAnimationEnd={() => { if (!paused && !hidden) move(1); }} />}
            </span>)}
          </div>
          <div className={s.top}>
            <span>Frogress · {period(range.from, range.to)}</span>
            {!last && <button type="button" aria-label={paused ? 'Play story' : 'Pause story'}
              onClick={() => setPaused(!paused)}>{paused ? <Play size={18} /> : <Pause size={18} />}</button>}
            <Dialog.Close aria-label="Close weekly recap"><X size={23} /></Dialog.Close>
          </div>
          <section key={step} className={s.scene} aria-live="polite"
            onClickCapture={event => { if (step === 2 && (event.target as Element).closest('button')) setPaused(true); }}
            onFocusCapture={() => { if (step === 2) setPaused(true); }}>
            <div className={s.content}>
              {scene && <Stage art={scene} />}
              {!last && <div className={s.copy}>
                {step === 1 && <span className={s.role}>Your frog this week</span>}
                <h2>{heads[step]}</h2>
                {step === 0 && <p>{achievement(data)}</p>}
                {step === 1 && <>
                  <p><b className={s.quip}>{character.punchline}</b>{character.proof}</p>
                  <div className={s.week}>{data.daily.map(day => {
                    const value = character.metric === 'focus' ? day.focusSeconds : character.metric === 'active' ? day.completed || day.focusSeconds : day.completed;
                    return <span key={day.date} data-on={character.metric === 'cleared' ? !!day.planned && day.planned === day.completed : !!value}>
                      <b>{!value ? '·' : character.metric === 'active' ? <Check size={18} /> : character.metric === 'focus' ? duration(value) : value}</b>
                      {dateLabel(day.date, { weekday: 'short' })}
                    </span>;
                  })}</div>
                </>}
                {step === 2 && <Experiment uid={uid} data={data} />}
              </div>}
              {last && <ShareCard data={data} initial={posterArt.slot} character={character} heading={heads[step]} />}
            </div>
          </section>
          <div className={s.bottom}>
            {step > 0 && <button aria-label="Previous story" onClick={() => move(-1)}><ArrowLeft size={21} /></button>}
            <button onClick={() => last ? explore() : move(1)}>
              {last ? 'Explore Your Patterns' : step === 2 ? 'See my card' : 'Next'} <ArrowRight size={19} />
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ShareCard({ data, initial, heading, character }: {
  data: InsightData; initial: number; heading: string; character: WeekCharacter;
}) {
  const [square, setSquare] = useState(false);
  const [art, setArt] = useState(() => artAt(initial));
  const [choosing, setChoosing] = useState(false);
  const change = useRef<HTMLButtonElement>(null);
  const [file, setFile] = useState<{ file: File; url: string; key: string }>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { completed, activeDays, focusSeconds } = data.summary;
  const { name, punchline } = character;
  const { from, to } = data.range;
  const key = [from, to, completed, activeDays, focusSeconds, name, punchline, square, art.slot].join('/');
  useEffect(() => {
    let closed = false, url = '';
    poster({ from, to, completed, activeDays, focusSeconds, name, punchline }, square, art).then(file => {
      if (closed) return;
      url = URL.createObjectURL(file);
      setFile({ file, url, key });
    }).catch(() => { if (!closed) setError('Couldn’t draw your card. Try another style.'); });
    return () => { closed = true; if (url) URL.revokeObjectURL(url); };
  }, [from, to, completed, activeDays, focusSeconds, name, punchline, square, art, key]);

  const ready = file?.key === key ? file : undefined;
  async function share(file: File) {
    setBusy(true);
    setError('');
    try {
      await sharePoster(file);
      trackAnalyticsEvent('weekly_recap', { action: 'share', source: square ? 'square' : 'story' });
    } catch (err) {
      if (!/cancel|abort|dismiss/i.test(String(err))) setError('Sharing isn’t available. Save the picture to share it.');
    } finally { setBusy(false); }
  }

  return <>
    {choosing ? <div className={s.gallery} role="group" aria-label="Choose your frog">
      {illustrations.map(item => <button type="button" key={item.name}
        aria-pressed={item.slot === art.slot} aria-label={'Choose ' + item.name} title={item.caption}
        style={{ backgroundImage: 'url(' + item.src + ')', backgroundColor: item.bottom }}
        onClick={() => {
          setError('');
          setArt(item);
          setChoosing(false);
          change.current?.focus({ preventScroll: true });
        }} />)}
    </div> : <div className={s.preview} style={{ aspectRatio: square ? '1' : '9 / 16' }}>
      {ready ? <a href={ready.url} download={ready.file.name} aria-label="Save recap picture"
        style={{ backgroundImage: 'url(' + ready.url + ')' }} /> : !error && 'Drawing…'}
    </div>}
    <div className={s.copy}>
      <h2>{heading}</h2>
      <div className={s.options}>
        {!choosing && <><button aria-pressed={!square} onClick={() => { setError(''); setSquare(false); }}>Story</button>
        <button aria-pressed={square} onClick={() => { setError(''); setSquare(true); }}>Square</button></>}
        <button ref={change} aria-expanded={choosing} onClick={event => {
          if (!choosing) {
            const panel = event.currentTarget.closest('section');
            requestAnimationFrame(() => panel?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus());
          }
          setChoosing(!choosing);
        }}>
          {choosing ? 'Preview' : 'Change art'}
        </button>
      </div>
      <small role="status">{choosing ? 'Pick a frog for this picture.' : error || 'Only this picture leaves the app.'}</small>
      <div className={s.export}>{ready && !choosing && <>
        {canShare(ready.file) && <button disabled={busy} onClick={() => void share(ready.file)}><Share2 size={18} />Share</button>}
        <a href={ready.url} download={ready.file.name} onClick={() => trackAnalyticsEvent('weekly_recap', { action: 'download' })}>
          <Download size={18} />Save image
        </a>
      </>}</div>
    </div>
  </>;
}
