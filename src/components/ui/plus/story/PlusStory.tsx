'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion } from 'framer-motion';
import { ArrowRight, ChevronRight, Loader2, RotateCcw } from 'lucide-react';
import { Icon } from '@/components/ui/Icon';
import { hapticSelect } from '@/lib/haptics';
import type { FrogStampIndices } from '@/lib/frogStampEngine';
import { chapterWords, hasEarned, type Chapter, type ChapterId, type PlusStory as Story, type StoryMoment } from '@/lib/plus/story';
import type { WorldSource, WorldWatch } from '@/lib/plus/worldLog';
import { WinTitle } from '@/components/ui/win/WinTitle';
import { FlyArt } from '../PrizeArt';
import { WorldTouch } from '../worlds/World';
import worldStyles from '../worlds/World.module.css';
import { StoryStage } from './StoryStage';
import styles from './PlusStory.module.css';

const READ = 3200;
const COUNTED: ChapterId[] = ['flies', 'prizes', 'goals'];

export function PlusStory({ chapters, start, story, days, moment, look, frog, buddy, endDate, loading, watch, close, action, note, onExplore, away = false }: {
  chapters: Chapter[];
  start: ChapterId;
  story?: Story | null;
  days: number;
  moment: StoryMoment;
  look: FrogStampIndices;
  frog: string;
  buddy: string;
  endDate?: string;
  loading: boolean;
  watch: WorldWatch;
  close: ReactNode;
  action: ReactNode;
  note?: string;
  onExplore?: () => void;
  away?: boolean;
}) {
  const still = !!useReducedMotion();
  const slot = useRef<HTMLDivElement>(null);
  const number = useRef<HTMLElement>(null);
  const [at, setAt] = useState<{ id: ChapterId; visit: number; via: WorldSource }>({ id: start, visit: 0, via: 'entry' });
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [held, setHeld] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const index = Math.max(0, chapters.findIndex(({ id }) => id === at.id));
  const chapter = chapters[index];
  const last = index === chapters.length - 1 && !(loading && at.id === 'open');
  const words = chapterWords(chapter, { moment, earned: hasEarned(story), days, frog, buddy, endDate });
  const counted = COUNTED.includes(chapter.id);
  const total = chapter.id === 'flies' ? chapter.amount : chapter.id === 'prizes' ? chapter.count : chapter.id === 'goals' ? chapter.goals : 0;
  const gift = chapters[0].id === 'gift';

  const visitTo = (id: ChapterId, via: WorldSource) => {
    setAt((now) => ({ id, visit: now.visit + 1, via }));
    setShown(false);
    setDone(false);
    setHint(null);
    setWaiting(false);
  };
  const forward = (via: WorldSource) => {
    if (loading && at.id === 'open') setWaiting(true);
    else if (!last) visitTo(chapters[index + 1].id, via);
  };
  const latest = useRef(forward);
  useEffect(() => { latest.current = forward; });

  useEffect(() => {
    watch.enter(`recap_${at.id}`, at.via);
  }, [watch, at]);
  useEffect(() => {
    if (waiting && !loading) latest.current('next');
  }, [waiting, loading]);
  const auto = done && !last && !still && !held && !loading;
  useEffect(() => {
    if (!auto) return;
    const timer = window.setTimeout(() => latest.current('next'), READ);
    return () => window.clearTimeout(timer);
  }, [auto, at.visit]);

  const cues = {
    words: () => setShown(true),
    count: (value: number) => {
      const node = number.current;
      const text = value.toLocaleString('en-US');
      if (!node || node.textContent === text) return;
      node.textContent = text;
      node.dataset.text = text;
      if (!still) node.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 170, easing: 'ease-out' });
    },
    hint: setHint,
    done: () => {
      setDone(true);
      watch.finish();
    },
  };
  const earned = story && chapter.id === 'bye' ? [
    story.flies > 0 && { key: 'flies', art: <FlyArt />, text: `+${story.flies.toLocaleString('en-US')}` },
    story.prizeCount > 0 && { key: 'prizes', art: <Icon name="closetPacks" size={30} />, text: `${story.prizeCount} ${story.prizeCount === 1 ? 'prize' : 'prizes'}` },
    story.goals > 0 && { key: 'goals', art: <Icon name="planner" size={30} />, text: `${story.goals} ${story.goals === 1 ? 'goal' : 'goals'}` },
  ].filter((chip) => !!chip) : [];

  return (
    <div className={styles.story} data-story data-away={away || undefined}
      onPointerDown={() => setHeld(true)} onPointerUp={() => setHeld(false)} onPointerCancel={() => setHeld(false)}>
      <WorldTouch.Provider value={watch.touch}>
        <StoryStage slot={slot} chapter={chapter} visit={at.visit} chapters={chapters} days={days} endDate={endDate} moment={moment}
          look={look} hint={hint} cues={cues} mystery={gift} returning={start === 'bye'} away={away} />
      </WorldTouch.Provider>
      <header className={styles.top}>
        <ol className={styles.steps} data-ready={!loading || undefined} aria-label={`Part ${index + 1} of ${chapters.length}`}>
          {chapters.map(({ id }, i) => (
            <li key={id} data-past={i < index || undefined} data-here={i === index || undefined}>
              {i === index && <span key={at.visit} data-run={auto || undefined} data-full={last || undefined} />}
            </li>
          ))}
        </ol>
        {close}
      </header>
      <div key={`${at.id}-${at.visit}`} className={styles.words} data-shown={shown || undefined} data-counted={counted || undefined} aria-live="polite">
        {counted && (
          <span className={styles.number}>
            <span className="sr-only">{total.toLocaleString('en-US')}</span>
            <b className={worldStyles.big} aria-hidden>{chapter.id === 'goals' ? null : <em>+</em>}<i ref={number} data-text="0">0</i></b>
          </span>
        )}
        {chapter.id === 'gift'
          ? <div role="heading" aria-level={2}><WinTitle text={words.title} rarity="legendary" shown={shown} /></div>
          : <h2>{words.title}</h2>}
        <p>{words.text}</p>
        {earned.length > 0 && <ul className={styles.earned}>{earned.map(({ key, art, text }) => <li key={key}><span aria-hidden>{art}</span>{text}</li>)}</ul>}
      </div>
      <div ref={slot} className={styles.slot} />
      <footer className={styles.dock}>
        {last ? action : (
          <button type="button" className={styles.next} onClick={() => { hapticSelect(); forward('next'); }}>
            {waiting ? <Loader2 className="size-5 motion-safe:animate-spin" aria-label="Loading" /> : <>Next<ArrowRight aria-hidden size={20} strokeWidth={2.8} /></>}
          </button>
        )}
        <div className={styles.after}>
          {last && note && <p>{note}</p>}
          {last && onExplore && (
            <>
              <button type="button" onClick={() => { hapticSelect(); visitTo(chapters[0].id, 'replay'); }}><RotateCcw aria-hidden size={16} strokeWidth={2.8} />Play again</button>
              <button type="button" onClick={onExplore}>See all of Plus<ChevronRight aria-hidden size={17} strokeWidth={2.8} /></button>
            </>
          )}
        </div>
      </footer>
    </div>
  );
}
