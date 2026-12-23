import { Icon } from '@/components/ui/Icon';
import type { Mood } from '@/lib/journal';

export function JournalIcon({ className }: { className?: string }) {
  return <Icon name="journal" className={className} />;
}

const faces = {
  Rough: { skin: '#a7bfee', ink: '#344870', mouth: 'M23 35Q30 25 37 35' },
  Low:   { skin: '#ccb5ea', ink: '#594177', mouth: 'M24 33Q30 28 36 33' },
  Okay:  { skin: '#ffda82', ink: '#795221', mouth: 'M25 31H35' },
  Good:  { skin: '#a9db77', ink: '#285833', mouth: 'M23 29Q30 38 37 29' },
  Great: { skin: '#6dce99', ink: '#15513e', mouth: 'M21 28Q30 31 39 28C37 41 23 41 21 28Z' },
};

export function MoodFace({ mood, className }: { mood: Mood; className?: string }) {
  const { skin, ink, mouth } = faces[mood];
  return (
    <svg aria-hidden viewBox="0 0 60 52" className={className} fill={ink} strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 21C0 8 14-1 22 9Q30 7 38 9C46-1 60 8 54 21C64 39 46 47 30 47S-4 39 6 21Z"
        fill={skin} stroke={ink} strokeWidth="2.6"/>
      <path d="M11 29h5m28 0h5" opacity=".8" stroke="#fff" strokeWidth="4"/>
      {mood === 'Great' || mood === 'Rough' ? (
        <path d={mood === 'Great' ? 'M10 18q4-8 9 0m22 0q5-8 9 0' : 'M11 13l7 4-7 4m38-8-7 4 7 4'}
          fill="none" stroke={ink} strokeWidth="3.4"/>
      ) : (
        <>
          <ellipse cx="15" cy="17" rx="3.3" ry="4.1"/>
          <ellipse cx="45" cy="17" rx="3.3" ry="4.1"/>
          {mood === 'Low' && <path d="M11 11l6-2m26 0 6 2" stroke={ink} strokeWidth="2.5"/>}
        </>
      )}
      {mood === 'Rough' && <path d="M12 22q-7 9 0 9t0-9" fill="#62c9ff" stroke={ink} strokeWidth="1.5"/>}
      <path d={mouth} stroke={ink} strokeWidth="3" fill={mood === 'Great' ? ink : 'none'}/>
      {mood === 'Great' && <path d="M26 35q4-4 8 0-4 4-8 0" fill="#ff959b"/>}
    </svg>
  );
}
