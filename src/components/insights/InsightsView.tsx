'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ChevronDown, Play, ArrowRight, Repeat2, Compass, Info } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthContext';
import { trackAnalyticsEvent } from '@/lib/analytics/client';
import { count, dateLabel, duration, findings, period } from '@/lib/insights/patterns';
import type { InsightData, RangeDays } from '@/lib/insights/report';
import { dowFromYMD, shiftYMD } from '@/lib/weekStart';
import { weeklyArt, type RecapArt } from '@/lib/insights/rotation';
import { Activity } from './Activity';
import { FindingVisual } from './FindingVisual';
import { scenery } from './scenery';
import { usePatternActions, HabitEdit, PatternAction } from './PatternActions';
import { PinPlan, WeeklyCoachCard } from './WeeklyCoachCard';
import { useWeek, useReport } from './useReport';
import s from './Patterns.module.css';

const Recap = dynamic(() => import('./WeeklyRecap'), { ssr: false });

export function InsightsView({ days, recap }: { days: RangeDays; recap?: string }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const week = useWeek();
  const { data, isLoading, mutate } = useReport(user?.uid, days, week);
  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, router, user]);

  return (
    <div className={s.page}>
      <div className={s.inner}>
        <header className={s.header}>
          <Link aria-label="Back to Today" href="/"><ArrowLeft size={21} /></Link>
          <h1>Your Patterns</h1>
          <nav aria-label="Time range" className={s.switcher}>
            {([7, 30, 90] as const).map(d =>
              <Link key={d} aria-current={days === d ? 'page' : undefined} href={'/insights?days=' + d} replace scroll={false}>
                {d === 7 ? 'Last week' : d + ' days'}
              </Link>)}
          </nav>
        </header>
        {(!data && (loading || isLoading)) ? <PatternsLoading uid={user?.uid} week={week} days={days} />
          : !data || !user ? <div role="alert" className={s.state}>Couldn’t load your patterns. <button className={s.pin} onClick={() => void mutate()}>Try again</button></div>
          : <InsightsContent key={data.range.from + days + user.uid} uid={user.uid} data={data} week={week}
              fromPush={days === 7 && recap === data.range.from && data.summary.activeDays > 0} />}
      </div>
    </div>
  );
}

export function InsightsContent({ uid, data, week, fromPush }: {
  uid: string; data: InsightData; week: ReturnType<typeof useWeek>; fromPush: boolean;
}) {
  const router = useRouter();
  const { range, summary } = data;
  const weekly = range.days === 7;
  const { cover, plan } = weeklyArt(uid, weekly ? range.from : shiftYMD(week.start, -7));
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const actions = usePatternActions(uid, week.timezone);
  const choices = findings(data);
  const current = choices[index] ?? choices[0];
  const hasData = summary.planned > 0 || summary.activeDays > 0;
  const headline = spotlight(data);
  return <>
    <div className={s.overview}>
      <Spotlight art={cover} date={period(range.from, range.to)}>
        <h2>{headline.title}</h2>
        <p>{headline.detail}</p>
        {weekly && summary.activeDays > 0 ? <button type="button" className={s.watch} onClick={() => {
          setOpen(true);
          trackAnalyticsEvent('weekly_recap', { action: 'open', source: 'patterns' });
        }}><Play size={16} fill="currentColor" />Watch recap</button>
          : !summary.activeDays && <Link className={s.watch} href="/">Plan today <ArrowRight size={16} /></Link>}
      </Spotlight>
      {hasData && <Activity data={data} monday={dowFromYMD(week.start) === 1} />}
    </div>
    {(open || fromPush) && <Recap uid={uid} data={data} onClose={() => {
      setOpen(false);
      if (fromPush) router.replace('/insights', { scroll: false });
    }} />}
    {hasData && <>
      <section className={s.read} id="pattern-idea" tabIndex={-1}>
        <div className={s.finding}>
          <div className={s.kicker}>
            <span>What stands out</span>
            {choices.length > 1 && <button className={s.next} onClick={() => {
              setIndex((index + 1) % choices.length);
              trackAnalyticsEvent('patterns_action', { action: 'next' });
            }}>Another idea <ArrowRight size={17} /></button>}
          </div>
          <div aria-live="polite">
            <h2>{current.title}</h2>
            <FindingVisual key={index} finding={current} data={data} />
          </div>
        </div>
        <div className={s.try}>
          {current.step.kind !== 'frequency' && <>
            <div>
              <h3>Try this week</h3>
              <p className={s.plan}>{current.action}</p>
            </div>
            <span aria-hidden style={{ backgroundImage: 'url(' + plan.src + ')' }} />
          </>}
          <PatternAction key={index} step={current.step} data={data} today={week.today} open={actions.open} />
          {current.step.kind !== 'frequency' && <PinPlan uid={uid} start={week.start} text={current.action} />}
        </div>
      </section>
      {weekly && summary.planned >= 3 && summary.activeDays > 0 &&
        <WeeklyCoachCard uid={uid} start={week.start} timezone={week.timezone} actionFor={detail => {
          const target = choices.findIndex(f => f.evidence === detail);
          if (target < 0) return null;
          const { step } = choices[target];
          if (step.kind !== 'frequency') return <PatternAction step={step} data={data} today={week.today} open={actions.open} />;
          return <button className={s.next} type="button" onClick={() => {
            setIndex(target);
            const section = document.getElementById('pattern-idea');
            section?.focus({ preventScroll: true });
            section?.scrollIntoView({ block: 'start' });
          }}>Review my repeats <ArrowRight size={17} /></button>;
        }} />}
      <Breakdown data={data} open={actions.open} />
      <details className={s.details}>
        <summary><Info size={18} /> How this works <ChevronDown size={18} /></summary>
        <p>Tasks count on their scheduled day, including rescheduled repeats. An active day has a finished task or time in focus. Today is still in progress, so it stays out.</p>
        <p>{weekly ? 'Last week follows your week start setting. Some patterns look back eight weeks to find repeats.' : 'Darker dates show more activity for your selected measure. Select a day for its totals.'} Comparisons describe what happened, not what caused it.</p>
      </details>
    </>}
    {actions.overlay}
  </>;
}

function spotlight({ summary, daily, range }: InsightData) {
  const { activeDays, completed, focusSeconds, bestRun } = summary;
  const weekly = range.days === 7;
  const peak = daily.reduce((a, b) => b.completed > a.completed ? b : a);
  const day = dateLabel(peak.date, weekly ? { weekday: 'long' } : { month: 'short', day: 'numeric' });
  if (!activeDays) return { title: 'A fresh start', detail: 'Finish a task or start a timer to see your first active day.' };
  if (!completed) return { title: duration(focusSeconds) + ' in focus', detail: 'You made space for focus on ' + count(activeDays, 'day') + '.' };
  if (weekly && activeDays === 7) return { title: 'All seven days!', detail: 'You finished a task or logged focus time every day.' };
  if (completed >= 3 && peak.completed * 2 > completed) {
    return { title: day + ' stood out', detail: peak.completed + ' of your ' + completed + ' check-offs were on ' + day + '.' };
  }
  if (bestRun >= 3) return { title: bestRun + ' days in a row', detail: 'Your longest run of daily check-offs in this period.' };
  return { title: count(completed, 'task') + ' done', detail: count(activeDays, 'active day') + (focusSeconds ? ' · ' + duration(focusSeconds) + ' in focus' : '') };
}

function Spotlight({ art, date, children }: { art: RecapArt; date: string; children: React.ReactNode }) {
  const layers = scenery(art);
  return <section className={s.spotlight}>
    <div><span>{date}</span>{children}</div>
    <div aria-hidden className={s.picture} style={{
      backgroundImage: 'url("' + layers.front + '"), url(' + art.src + '), url("' + layers.back + '"), linear-gradient(145deg,' + art.top + ',' + art.bottom + ')',
    }} />
  </section>;
}

function PatternsLoading({ uid, week, days }: { uid?: string; week: ReturnType<typeof useWeek>; days: RangeDays }) {
  const end = days === 7 ? week.start : week.today;
  const art = weeklyArt(uid ?? '', shiftYMD(week.start, -7)).cover;
  return <div role="status" className={s.loading} aria-label="Loading patterns">
    <div aria-hidden className={s.overview}>
      <Spotlight art={art} date={period(shiftYMD(end, -days), shiftYMD(end, -1))}><i /><i /><i /></Spotlight>
      <div className={s.activity}><i /><div className={s.ghostBars}>{Array.from({ length: 7 }, (_, i) => <i key={i} />)}</div><i /></div>
    </div>
    <div aria-hidden className={s.read}><div><i /><i /><i /></div><div><i /><i /><i /></div></div>
  </div>;
}

function Breakdown({ data, open }: { data: InsightData; open: ReturnType<typeof usePatternActions>['open'] }) {
  const groups = [
    { label: 'Recurring tasks', icon: Repeat2, items: data.habits.map(habit => ({ ...habit, name: habit.title, habit })) },
    { label: 'Areas', icon: Compass, items: data.areas.map(area => ({ ...area, habit: null })) },
  ].filter(group => group.items.length);
  const [selected, setSelected] = useState(0);
  const [all, setAll] = useState(false);
  const group = groups[selected] ?? groups[0];
  if (!group) return null;
  const items = [...group.items].sort((a,b) => b.completed - a.completed || b.planned - a.planned);
  return <section className={s.breakdown}>
    <div className={s.kicker}><h2>Where your effort went</h2></div>
    <div className={s.groupTabs}>
      {groups.map(({ label, icon: Icon }, i) => <button type="button" key={label} aria-pressed={groups[i] === group}
        disabled={groups.length === 1} onClick={() => { setSelected(i); setAll(false); }}>
        <Icon size={18} />{label}
      </button>)}
    </div>
    <div className={s.table}>
      {items.slice(0, all ? undefined : 3).map((item, i) => {
        const { name, completed, planned } = item;
        return (
          <div className={s.item} key={item.habit?.key ?? i}>
            <span dir="auto">{name}</span>
            <b>{completed} of {planned} done</b>
            <div className={s.rail}><span style={{ width: (planned ? completed / planned * 100 : 0) + '%' }} /></div>
            {item.habit && <HabitEdit habit={item.habit} open={open} />}
          </div>
        );
      })}
    </div>
    {items.length > 3 && <button className={s.next} aria-expanded={all} onClick={() => setAll(!all)}>
      {all ? 'Show less' : 'Show all ' + items.length}<ChevronDown size={18} />
    </button>}
  </section>;
}
