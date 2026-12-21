const ink = '#242436';

function Hand({ x, y, turn = 0 }: { x: number; y: number; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <path fill="currentColor" d="M-10 2a10 10 0 1 1 20 0Q10 9 4 7Q0 11-4 7Q-10 9-10 2Z" />
      <path d="M-5-2l3-2" stroke="#fff" opacity=".7" />
    </g>
  );
}

function OneGoal() {
  return (
    <g color="#9ce368">
      <path fill="currentColor" d="M10 66Q2 54 7 36C1 17 20 9 31 21Q38 19 45 21C57 7 75 19 69 38Q77 53 66 67Z" />
      <path fill="#fffce4" stroke="none" d="M16 65Q36 24 62 65Z" />
      <g fill={ink}>
        <ellipse cx="19" cy="29" rx="4.5" ry="5.5" />
        <ellipse cx="55" cy="29" rx="4.5" ry="5.5" />
      </g>
      <path d="M30 34q7 7 14 0" />
      <path d="M14 39h5m34 0h5" stroke="#ff9690" strokeWidth="5" />
      <Hand x={16} y={64} />
      <g transform="translate(16 13) scale(.86) rotate(10 72 47)">
        <rect x="51" y="23" width="43" height="49" rx="7" fill="#fffbe6" />
        <rect x="62" y="17" width="21" height="12" rx="4" fill="#ffcc48" />
        <path d="m61 50 8 8 15-18" stroke="#269357" strokeWidth="7" />
      </g>
      <Hand x={57} y={62} turn={-48} />
      <path d="m83 11 3-6m5 11 6-3" stroke="#e89622" strokeWidth="4" />
    </g>
  );
}

function Bedtime() {
  return (
    <g color="#b9a6ff">
      <path fill="#ffda56" d="M84 5a18 18 0 1 0 15 26A19 19 0 0 1 84 5Z" />
      <path fill="#89ceff" d="M12 45Q1 35 6 57Q1 78 15 71Q52 78 89 71Q104 77 97 58Q103 35 90 46Z" />
      <path fill="#dbf5ff" stroke="none" d="M9 50Q50 55 93 48L94 63Q51 71 10 62Z" />
      <g transform="rotate(8 47 46)">
        <path fill="currentColor" d="M13 53Q5 50 13 34C11 15 31 9 41 24Q49 22 56 25C69 10 87 25 80 40Q87 59 72 59Q35 64 13 53Z" />
        <path d="M21 33q6 9 13 0m27 2q6 9 13 0" strokeWidth="4" />
        <path d="M20 44h7m39 2h5" stroke="#fc84aa" strokeWidth="5" />
        <ellipse cx="46" cy="45" rx="3" ry="4" fill={ink} />
      </g>
      <Hand x={23} y={54} turn={12} />
      <Hand x={70} y={61} turn={18} />
      <path stroke="#7860cb" strokeWidth="4" d="M42 6h11L42 17h11" />
    </g>
  );
}

function EasyStretch() {
  return (
    <g color="#ffb467">
      <rect x="4" y="64" width="96" height="10" rx="5" fill="#72dcd2" />
      <path fill="currentColor" d="M61 61Q54 52 64 38Q72 23 50 15L54 5Q99 13 78 57L76 66Z" />
      <Hand x={51} y={12} turn={-78} />
      <g transform="rotate(-19 43 47)">
        <path fill="currentColor" d="M17 60Q8 52 13 39C8 26 24 15 35 28Q43 26 50 28C64 15 77 28 72 42Q79 50 73 65Q42 68 17 60Z" />
        <path fill="#fff1ce" stroke="none" d="M25 59Q40 43 66 64Q44 65 25 59" />
        <path d="M20 36q5 8 11 0m23 0q5 8 11 0M37 43q6 5 11-1" strokeWidth="3.8" />
        <path d="M20 45h5m36 0h5" stroke="#ff7c77" strokeWidth="5" />
      </g>
      <Hand x={19} y={61} turn={-9} />
      <path fill="currentColor" d="M58 66q0-15 16-15 16-2 16 15Z" />
      <path d="M91 23q9 11 5 24M84 32q3 6 2 11" stroke="#27b29f" strokeWidth="4" />
    </g>
  );
}

function JustUs() {
  return (
    <g color="#61d4e9">
      <path fill="currentColor" d="M7 60Q3 50 9 39C5 23 20 14 32 25Q40 24 48 25C59 14 75 24 71 40Q77 47 72 64Q37 71 7 60Z" />
      <path fill="#fffbe8" stroke="none" d="M14 60Q42 28 66 63Q39 68 14 60" />
      <path d="M15 35q6-9 12 0m27 0q6-9 12 0M36 39q6 6 12-1" strokeWidth="4" />
      <path d="M15 44h5m41 0h5" stroke="#ff8597" strokeWidth="5" />
      <Hand x={17} y={62} />
      <Hand x={64} y={63} />
      <g transform="translate(86 53) rotate(12)">
        <path fill="#d5efff" d="M-5-6Q-19-22-9-25Q-1-27 0-11Q2-27 10-24Q19-20 7-5Z" />
        <path d="M-6 9l-2 5m10-5 3 5" />
        <ellipse rx="13" ry="10" fill="#ffcc45" />
        <circle cx="-5" cy="-1" r="2.6" fill={ink} stroke="none" />
        <path d="M4-8q-4 7 0 16" />
      </g>
      <path fill="#ff6385" stroke="#982e52" strokeWidth="2.5" d="M78 23C50 9 70-4 78 8C89-5 103 10 78 23Z" />
    </g>
  );
}

const portraits = {
  goalLoad: OneGoal,
  eveningGoal: Bedtime,
  movementStyle: EasyStretch,
  goalCompany: JustUs,
};

export function PreferenceFrog({ preference }: { preference: keyof typeof portraits }) {
  const Portrait = portraits[preference];
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="w-[52px] shrink-0 narrow:w-[44px]"
      viewBox="0 0 104 80"
      fill="none"
      stroke={ink}
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse cx="52" cy="70" rx="44" ry="6" fill="#38602c" opacity=".14" stroke="none" />
      <Portrait />
    </svg>
  );
}
