import type { Mood } from '@/lib/journal';

export function JournalIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 48 48" className={className} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <g transform="rotate(-9 24 24)" strokeWidth="2.4" stroke="#51634a">
        <path d="M10 10q0-6 6-6h21q3 0 3 3v32q0 3-3 3H15q-5 0-5-5Z" fill="#70b548"/>
        <path d="M40 34H15c-6 0-6 8 0 8h25" fill="#fffbea"/>
        <path d="M17 6v26" stroke="#397831"/>
        <path d="M28.5 27C24 24 20 21 20 17a4.7 4.7 0 0 1 8.5-3 4.7 4.7 0 0 1 8.5 3c0 4-4 7-8.5 10Z" stroke="#fff" strokeWidth="1.8" fill="#ff828f"/>
        <path d="M29 38v7l3-2 3 2v-7" stroke="#a54555" strokeWidth="1.5" fill="#ff828f"/>
      </g>
    </svg>
  );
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
