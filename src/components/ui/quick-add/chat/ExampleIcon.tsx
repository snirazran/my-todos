const ink = '#233d33';

function Milk() {
  return (
    <g transform="rotate(-7 20 20)">
      <path fill="#93d9fa" d="M12 9V5q0-1.5 1.5-1.5h14Q29 3.5 29 5v4l4 6v18l-7 3H9a2 2 0 0 1-2-2V15z" />
      <path fill="#fafff7" d="M7 15h19v21H9a2 2 0 0 1-2-2z" />
      <path fill="#d3f1ff" d="m7 15 5-6h17l-3 6z" />
      <path fill="#57b9ee" d="m26 15 3-6 4 6z" />
      <path stroke="none" fill="#93d9fa" d="M8 30q4-3 9 0t8 0v5H9q-1 0-1-1z" />
      <path stroke="#fff" strokeWidth="1.6" d="M14 6.3h6" />
      <path d="M12 21v1m9-1v1m-6 2q1.5 2 3 0" />
      <path stroke="#f69e8b" d="M10.5 24h1m10 0h1" />
    </g>
  );
}

function Sneaker() {
  return (
    <g transform="rotate(-10 20 20)">
      <path stroke="#539b42" strokeWidth="2.5" d="M4 6h8M1.5 11H6" />
      <path fill="#79cb53" d="M4 26V14q0-3 3-2 4 3 8 0l3-4q2-2 4 1 5 10 12 12 4 1 4 7v2H5z"/>
      <path fill="#ffcf55" d="m13 26 7-10 5 4-5 6z" />
      <path stroke="#fff" strokeWidth="2.5" d="m23 13-4 2m7 2-4 2" />
      <path fill="#fffdf1" d="M4 25h22q5 0 10-2 2 0 2 3v2q-1 5-13 5H6q-3 0-3-3v-3q0-2 1-2Z" />
      <path strokeWidth="1.5" d="M9 33v-2m5 2v-2m5 2v-2" />
      <path stroke="#c5f493" d="M7.5 17v4" />
    </g>
  );
}

function Alarm() {
  return (
    <g>
      <path d="m11 32-2 4m20-4 2 4" strokeWidth="3.5" />
      <path fill="#8bd75d" d="M4 13a7.5 7.5 0 1 1 14-5h4a7.5 7.5 0 1 1 14 5l-4 5H8z"/>
      <path d="M11 8v2m18-2v2" strokeWidth="3.5" />
      <circle cx="20" cy="22" r="14.5" fill="#ffd463" />
      <circle cx="20" cy="22" r="10.5" fill="#fffdf2" stroke="#b37529" strokeWidth="1.5" />
      <path d="M20 15.5V22l5 2.5" strokeWidth="2.5"/>
      <circle cx="20" cy="22" r="1.9" fill={ink} stroke="none" />
    </g>
  );
}

export function ExampleIcon({ kind }: { kind: 'milk' | 'run' | 'alarm' }) {
  return (
    <svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true" fill="none"
      stroke={ink} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {kind === 'milk' ? <Milk /> : kind === 'run' ? <Sneaker /> : <Alarm />}
    </svg>
  );
}
