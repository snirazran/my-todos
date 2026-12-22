'use client';

import { Check, Footprints, Sparkles } from 'lucide-react';
import { useUIStore } from '@/lib/uiStore';
import { weekOrder } from '@/lib/weekStart';
import s from './CoachExample.module.css';

const steps = [
  { heading: 'Sample week', text: 'One walk out of seven, on Saturday. Let’s build on that.' },
  { heading: 'Sample plan', text: 'Keep Saturday. Add a 10-minute walk after lunch on Tuesday.' },
  { heading: 'Busy day example', text: 'On a busy Tuesday, try a two-minute walk around the block.' },
];

export function CoachExample({ step }: { step: number }) {
  const days = weekOrder(useUIStore(state => state.weekStartsOn));
  const { heading, text } = steps[step];
  return <div className={s.note} aria-live="polite" aria-atomic="true">
    <div className={s.caption}><Sparkles size={17} fill="#f5c84c" aria-hidden />{heading}
      <span aria-hidden>{steps.map((_, i) => <i key={i} data-on={step === i} />)}</span>
    </div>
    <div className={s.days} aria-hidden>
      {days.map(day => {
        const selected = day === 6 || (step > 0 && day === 2);
        return <div key={day}>{['S','M','T','W','T','F','S'][day]}
          <span key={step} data-kind={selected ? step ? 'plan' : 'done' : step ? 'rest' : 'empty'}>
            {day === 2 && step > 0 ? step === 1 ? '10m' : '2m'
              : selected && (step ? <Footprints size={17} /> : <Check size={19} strokeWidth={3} />)}
          </span>
        </div>;
      })}
    </div>
    <p key={step}>{text}</p>
  </div>;
}
