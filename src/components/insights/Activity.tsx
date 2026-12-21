import { useState } from 'react';
import { ArrowLeftRight, CheckCircle2, Timer } from 'lucide-react';
import { dateLabel, duration, period } from '@/lib/insights/patterns';
import type { InsightData } from '@/lib/insights/report';
import { dowFromYMD, weekOrder } from '@/lib/weekStart';
import s from './Patterns.module.css';

function shortTime(seconds: number) {
  if (seconds < 3600) return seconds ? duration(seconds) : '0';
  return Number((seconds / 3600).toFixed(1)) + 'h';
}

export function Activity({ data, monday }: { data: InsightData; monday: boolean }) {
  const { range, daily, summary, previous } = data;
  const weekly = range.days === 7;
  const [focus, setFocus] = useState(!!summary.focusSeconds && !summary.completed);
  const [selected, setSelected] = useState<number | null>(null);
  const [compare, setCompare] = useState(false);
  const values = daily.map(d => focus ? d.focusSeconds : d.completed);
  const peak = Math.max(...values);
  const index = selected ?? values.indexOf(peak);
  const item = daily[index];
  const offset = (dowFromYMD(range.from) + (monday ? 6 : 0)) % 7;
  const description = (d: typeof item) => focus
    ? d.focusSeconds ? duration(d.focusSeconds) + ' in focus' : 'No focus time logged'
    : d.planned ? d.completed + ' of ' + d.planned + ' planned tasks done' : 'No tasks planned';
  const metrics = [
    { label: 'Tasks done', total: String(summary.completed), icon: CheckCircle2, show: !!summary.planned },
    { label: 'Focus time', total: duration(summary.focusSeconds), icon: Timer, show: !!summary.focusSeconds },
  ];
  const totals = [
    { text: period(range.from, range.to), stats: summary },
    { text: period(range.previousFrom, range.previousTo), stats: previous },
  ];
  return <section className={s.activity} aria-label="Daily activity">
    <div className={s.metricHead}>
      {metrics.map(({ label, total, icon: Icon, show }, i) => show && (
        <button key={label} type="button" aria-pressed={focus === !!i} disabled={!metrics[1-i].show}
          onClick={() => { setFocus(!!i); setSelected(null); }}>
          <Icon size={17} />{label}<strong>{total}</strong>
        </button>
      ))}
      <button type="button" className={s.compareToggle} aria-pressed={compare} onClick={() => setCompare(!compare)}>
        <ArrowLeftRight size={17} />{compare ? 'Daily view' : 'Compare'}
      </button>
    </div>
    {compare ? <div className={s.datesCompare}>
      {totals.map(({ text, stats }) => {
        const value = focus ? stats.focusSeconds : stats.completed;
        const high = Math.max(1, ...totals.map(({ stats }) => focus ? stats.focusSeconds : stats.completed));
        return <div key={text}>
          <div><span>{text}</span><b>{focus ? duration(value) : stats.completed + ' done · ' + stats.planned + ' planned'}</b></div>
          <div className={s.rail}><span style={{ width: (100 * value / high) + '%' }} /></div>
        </div>;
      })}
      <p>{focus ? 'Total focus time in each period.' : 'The bars compare completed tasks.'}</p>
    </div> : <>
      {!weekly && <div className={s.scale}>Less {Array.from({length: 5}, (_, i) =>
        <i key={i} style={{ opacity: .06 + i * .125 }} />)} More</div>}
      <div className={weekly ? s.days : s.month}>
        {!weekly && weekOrder(monday ? 1 : 0).map(d => <span key={d}>{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d]}</span>)}
        {daily.map((d, i) => {
          const ratio = values[i] / (peak || 1);
          const label = dateLabel(d.date, { weekday: 'short', day: 'numeric', month: 'short' });
          return <button type="button" key={d.date} aria-label={label + ' · ' + description(d)}
            title={label + ' · ' + description(d)} aria-pressed={index === i}
            style={!weekly && i === 0 ? { gridColumnStart: offset + 1 } : undefined}
            onClick={() => setSelected(i)}>
            {weekly ? <>
              <span className={s.stem}>
                <b>{focus ? shortTime(values[i]) : values[i]}</b>
                <i style={{ height: Math.max(4, ratio * 68) }} data-empty={!values[i]} />
              </span>
              <span>{dateLabel(d.date, { weekday: 'short' })}</span>
            </> : <>
              <i style={{ opacity: ratio ? .16 + .4 * ratio : .035 }} />
              {d.date.endsWith('-01') ? <span>{dateLabel(d.date, { month: 'short' })} 1</span> : Number(d.date.slice(-2))}
            </>}
          </button>;
        })}
      </div>
      <div className={s.selectedDay} aria-live="polite">
        <b>{dateLabel(item.date)}</b><span>{description(item)}</span>
      </div>
    </>}
  </section>;
}
