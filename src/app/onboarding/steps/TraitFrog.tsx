import type { FrogTraitId } from '@/lib/frogTraits';

const ink = '#252239';

function Eye({ x, y = 32 }: { x: number; y?: number }) {
  return (
    <g stroke="none">
      <ellipse cx={x} cy={y} rx="5.5" ry="6.5" fill={ink} />
      <circle cx={x - 1.8} cy={y - 2.6} r="1.8" fill="white" />
    </g>
  );
}

function Paw({ x, y, turn = 0 }: { x: number; y: number; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <path fill="currentColor" d="M-11 2a11 11 0 0 1 22 0c0 6-5 8-8 5q-3 4-7 0c-4 3-7 0-7-5Z" />
      <path stroke="white" opacity=".6" d="M-6-2q1-2 4-2" />
    </g>
  );
}

function Body() {
  return (
    <>
      <path fill="currentColor" d="M18 41C11 21 31 11 43 24Q52 22 61 24C73 11 93 21 86 41Q94 51 85 66Q52 71 19 66Q10 51 18 41Z" />
      <path fill="#fff9df" stroke="none" d="M26 66C30 42 74 42 78 66Q52 69 26 66" />
      <path stroke="white" opacity=".65" strokeWidth="3" d="M22 29q2-5 7-5m39 1q4-3 9-1" />
      <g fill="#ff756f" opacity=".65" stroke="none">
        <ellipse cx="28" cy="43" rx="6" ry="3" />
        <ellipse cx="76" cy="43" rx="6" ry="3" />
      </g>
    </>
  );
}

function Spark({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <path transform={`translate(${x} ${y}) scale(${size})`} fill="#ffdc45" stroke="#db830c" strokeWidth="1.6"
      d="M0-9Q1-2 7 0Q1 2 0 9Q-1 2-7 0Q-1-2 0-9Z" />
  );
}

function Curiosity() {
  return (
    <g color="#bc98ff">
      <g transform="rotate(-8 52 61)">
        <Body />
        <Eye x={34} />
        <ellipse cx="52" cy="41" rx="3" ry="4" fill={ink} />
        <path d="M28 22q4-3 8-1" />
      </g>
      <Paw x={27} y={64} />
      <path d="M66 41 53 64" strokeWidth="11" />
      <path d="M66 41 53 64" stroke="#ffb23c" strokeWidth="5" />
      <circle cx="74" cy="28" r="21" fill="#6896cf" />
      <circle cx="74" cy="28" r="16.5" fill="#d5f8ff" strokeWidth="2" />
      <ellipse cx="73" cy="29" rx="9" ry="11" fill={ink} />
      <circle cx="70" cy="24" r="3.5" fill="white" stroke="none" />
      <path d="M82 19q4 3 4 8" stroke="white" strokeWidth="3" />
      <Paw x={63} y={59} turn={-52} />
      <Spark x={15} y={16} />
      <Spark x={29} y={8} size={0.55} />
    </g>
  );
}

function Resilience() {
  return (
    <g color="#65df9b">
      <path fill="#ff634e" d="M76 27Q79 10 98 9Q95 19 82 25Q94 21 101 32Q89 37 76 27Z" />
      <Body />
      <path fill="#ff634e" d="M16 31Q14 24 21 20Q50 14 81 20Q88 25 88 31Q52 24 16 31Z" />
      <path d="M26 23q11-2 18-2" stroke="#ffc09a" />
      <Eye x={32} y={36} />
      <Eye x={72} y={36} />
      <path strokeWidth="3.6" d="m26 29 13 6m39-6-13 6M45 42q7 5 14-1" />
      <g transform="rotate(-24 75 49)">
        <rect x="67" y="45" width="17" height="8" rx="3" fill="#ffd69b" strokeWidth="1.8" />
        <path stroke="#d17c56" d="M75 48v2" />
      </g>
      <path fill="currentColor" d="M28 54Q16 55 18 44L6 45Q4 72 30 67" />
      <Paw x={15} y={43} turn={-18} />
      <Paw x={79} y={64} />
      <path d="m6 21 4 6M4 32l3 1" stroke="#f38625" strokeWidth="3.5" />
    </g>
  );
}

function Compassion() {
  return (
    <g color="#ff9bca">
      <g transform="rotate(5 52 51)">
        <Body />
        <path strokeWidth="3.6" d="M25 31q6 10 13 0m28 0q6 10 13 0M47 34q5 5 10 0" />
      </g>
      <path fill="#ff4569" stroke="#972346" d="M52 74C45 69 26 59 30 47C33 37 46 35 52 45C58 35 71 37 74 47C78 59 59 69 52 74Z" />
      <path d="M36 49q1-5 6-5" stroke="#ffbacc" strokeWidth="3.5" />
      <Paw x={29} y={58} turn={-58} />
      <Paw x={75} y={58} turn={58} />
      <path fill="#ff5986" stroke="#b72e56" strokeWidth="2" d="M57 18C36 10 49-3 56 6C63-5 75 7 57 18Z" />
    </g>
  );
}

function Logic() {
  return (
    <g color="#7bceff">
      <Body />
      <path d="M45 34q7-5 14 0" />
      <g fill="#ecfbff" stroke="#393365" strokeWidth="4">
        <circle cx="32" cy="34" r="13" />
        <circle cx="72" cy="34" r="13" />
      </g>
      <Eye x={35} y={36} />
      <Eye x={69} y={36} />
      <path fill="#ffcf46" d="M37 50H47a6 6 0 1 1 10 0H67V58a5 5 0 1 0 0 8V73H37V66a5 5 0 1 0 0-8Z" />
      <path d="M43 54h9" stroke="#fff1ac" strokeWidth="3" />
      <Paw x={26} y={62} turn={-35} />
      <Paw x={78} y={62} turn={35} />
      <path stroke="#efa619" strokeWidth="4" d="M52 12V4M40 14l-4-6m28 6 4-6" />
    </g>
  );
}

function Confidence() {
  return (
    <g color="#ffd457">
      <path fill="#fa4a4a" d="M69 45Q83 34 101 41Q87 46 100 65Q91 60 78 69L56 67Z" />
      <g transform="translate(-5 -6)">
        <Body />
        <path d="M25 33q6-12 13 0m28 0q6-12 13 0" strokeWidth="4" />
        <path fill={ink} d="M40 36q12 5 24 0q-3 13-12 13T40 36Z" />
        <path stroke="none" fill="#ff8180" d="M45 44q7-5 14 0q-7 8-14 0" />
        <path fill="#ff504d" d="M18 46Q52 57 86 46L85 54Q52 66 19 54Z" />
      </g>
      <Paw x={21} y={61} turn={-16} />
      <Paw x={72} y={61} turn={16} />
      <path fill="#ffde42" stroke="#7c4214" d="m47 42 5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1Z" />
      <Spark x={89} y={16} />
      <Spark x={7} y={36} size={0.65} />
    </g>
  );
}

function Security() {
  return (
    <g color="#5cddda">
      <Body />
      <Eye x={31} />
      <Eye x={73} />
      <path d="M44 33q8 5 16 0" strokeWidth="3.4" />
      <path fill="#ffe16f" d="M52 40Q63 46 76 46Q76 67 52 76Q28 67 28 46Q41 46 52 40Z" />
      <path fill="#4068df" stroke="#35448a" strokeWidth="1.8" d="M52 46Q60 50 70 51Q68 63 52 70Q36 63 34 51Q44 50 52 46Z" />
      <path d="m44 57 6 5 10-10" stroke="white" strokeWidth="4.6" />
      <Paw x={23} y={56} turn={-72} />
      <Paw x={81} y={56} turn={72} />
    </g>
  );
}

const portraits = {
  curiosity: Curiosity,
  resilience: Resilience,
  compassion: Compassion,
  logic: Logic,
  confidence: Confidence,
  security: Security,
} satisfies Record<FrogTraitId, typeof Curiosity>;

export function TraitFrog({ trait }: { trait: FrogTraitId }) {
  const Portrait = portraits[trait];
  return (
    <svg
      viewBox="0 0 104 80"
      className="h-[50px] w-auto shrink-0 short:h-10 lg:h-14"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke={ink}
      strokeWidth="2.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse cx="52" cy="70" rx="43" ry="6" fill="#38602c" opacity=".14" stroke="none" />
      <Portrait />
    </svg>
  );
}
