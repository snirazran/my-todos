import { Check, Clock3, Repeat2, Timer } from 'lucide-react';
import { count, dateLabel, type Finding } from '@/lib/insights/patterns';
import type { InsightData } from '@/lib/insights/report';
import s from './Patterns.module.css';

export function FindingVisual({ finding, data }: { finding: Finding; data: InsightData }) {
  const { visual, evidence } = finding;
  const window = data.range.patternDays === 56 ? '8 weeks' : data.range.patternDays + ' days';
  if (visual.kind === 'comparison') return (
    <figure className={s.compare}>
      <figcaption>Tasks finished · Last {window}</figcaption>
      {visual.rows.map(({ label, sample }) => (
        <div key={label} className={s.sample}>
          <div><strong>{label}</strong> <b>{sample.rate}%</b></div>
          <div className={s.rail}><span style={{ width: sample.rate + '%' }} /></div>
          <span>{sample.completed} of {sample.planned} tasks · {count(sample.days, 'day')}</span>
        </div>
      ))}
      {visual.detail && <p>{visual.detail}</p>}
    </figure>
  );
  if (visual.kind === 'clock' || visual.kind === 'repeats') {
    const share = Math.round(100 * visual.count / visual.total);
    return <figure className={s.clock}>
      <div style={{ background: 'conic-gradient(var(--leaf) ' + share + '%, var(--track) 0)' }}><b>{share}%</b></div>
      <figcaption>{visual.kind === 'repeats'
        ? <><Repeat2 size={21} />{visual.count} of {visual.total} planned tasks were repeats.</>
        : <><Clock3 size={20} />{visual.count} of {visual.total} timed check-offs {visual.when} over the last {window}.</>}</figcaption>
    </figure>;
  }
  const { metric } = visual;
  const weekly = data.range.days === 7;
  const filled = (day: InsightData['daily'][number]) => {
    if (metric === 'full') return day.completed > 0 && day.completed === day.planned;
    if (metric === 'focus') return day.focusSeconds > 0;
    return day.completed > 0 || (metric === 'active' && day.focusSeconds > 0);
  };
  const Icon = metric === 'focus' ? Timer : Check;
  return <figure className={s.calendar}>
    <div data-week={weekly} aria-hidden>
      {data.daily.map(day => <span key={day.date}>
        <b data-filled={filled(day)}>{filled(day) && weekly && <Icon size={19} strokeWidth={3} />}</b>
        {weekly && dateLabel(day.date, { weekday: 'short' })}
      </span>)}
    </div>
    <figcaption>{evidence}</figcaption>
  </figure>;
}
