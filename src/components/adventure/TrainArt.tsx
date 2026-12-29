import styles from './TrainArt.module.css';

const INK = '#1f2b1c';
const CREAM = '#fff8e8';
const CREAM_SHADE = '#f1e0bf';
const GREEN = '#70b548';
const GREEN_LIGHT = '#92d065';
const GREEN_DARK = '#4b8a33';
const GOLD = '#ffcb45';
const GOLD_DARK = '#e29a1f';
const FRAME = '#2f6480';

export const TRAIN_WIDTH = 580;
export const TRAIN_HEIGHT = 300;
export const TRAIN_SEAT = { x: 150, y: 184 };
export const TRAIN_CHIMNEY = { x: 475, y: 44 };

function Wheel({ x, r }: { x: number; r: number }) {
  return (
    <g transform={`translate(${x} ${288 - r})`}>
      <circle r={r} fill={GREEN_DARK} stroke={INK} strokeWidth="5" />
      <g className={styles.wheel}>
        <circle r={r * 0.62} fill={GREEN} />
        <path
          d={`M0 ${-r * 0.6}V${r * 0.6}M${-r * 0.6} 0H${r * 0.6}`}
          stroke={GREEN_DARK}
          strokeWidth={r * 0.2}
        />
      </g>
      <circle r={r * 0.26} fill={GOLD} stroke={INK} strokeWidth="3.5" />
    </g>
  );
}

function Car() {
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M24 244H284V262H24Z" fill="#4a4f47" stroke={INK} strokeWidth="5" />
      <path d="M20 36H280V236Q280 246 270 246H30Q20 246 20 236Z" fill={CREAM} />
      <path d="M20 192H280V236Q280 246 270 246H30Q20 246 20 236Z" fill={GREEN} />
      <path d="M20 228H280V236Q280 246 270 246H30Q20 246 20 236Z" fill={GREEN_DARK} />
      <path d="M20 192H280V201H20Z" fill={GOLD} />
      <path d="M20 201H280" stroke={GOLD_DARK} strokeWidth="2.5" />
      <path d="M20 36H280V52H20Z" fill={CREAM_SHADE} />
      <path d="M20 36H280V236Q280 246 270 246H30Q20 246 20 236Z" fill="none" stroke={INK} strokeWidth="5" />

      <rect x="42" y="60" width="216" height="126" rx="20" fill={FRAME} stroke={INK} strokeWidth="5" />
      <rect x="53" y="70" width="194" height="116" rx="12" fill="#f8cfb0" />
      <path d="M53 136H247V186H53Z" fill="#f2bd9a" />
      <path d="M65 146Q65 134 77 134H223Q235 134 235 146V186H65Z" fill="#3d8b8a" />
      <path d="M53 82Q53 70 65 70H235Q247 70 247 82V88H53Z" fill="#e8ae88" />
      <g fill={CREAM} stroke="#d9bf90" strokeWidth="2.5">
        <path d="M53 78Q53 70 61 70H88Q88 112 62 138Q72 160 70 186H53Z" />
        <path d="M247 78Q247 70 239 70H212Q212 112 238 138Q228 160 230 186H247Z" />
        <path d="M66 71Q68 104 55 128M78 71Q78 104 60 134M234 71Q232 104 245 128M222 71Q222 104 240 134" fill="none" />
      </g>
      <path d="M54 134H69M231 134H246" stroke={GOLD} strokeWidth="7" />
      <path d="M36 186H264" stroke={INK} strokeWidth="15" />
      <path d="M37 186H263" stroke="#4c88a6" strokeWidth="7" />

      <path d="M4 34Q4 8 34 8H266Q296 8 296 34Q296 42 288 42H12Q4 42 4 34Z" fill={GREEN} />
      <path d="M34 8H266Q288 8 294 24H6Q12 8 34 8Z" fill={GREEN_LIGHT} />
      <path d="M4 34Q4 8 34 8H266Q296 8 296 34Q296 42 288 42H12Q4 42 4 34Z" fill="none" stroke={INK} strokeWidth="5" />
      <path d="M36 17H92M106 17h8" stroke="#d6f5b8" strokeWidth="5" />
      <Wheel x={78} r={27} />
      <Wheel x={222} r={27} />
    </g>
  );
}

function Engine() {
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M284 250H322" stroke={INK} strokeWidth="10" />
      <path d="M318 240H532V258H318Z" fill="#4a4f47" stroke={INK} strokeWidth="5" />
      <path d="M528 236L566 286H512V236Z" fill={GOLD} stroke={INK} strokeWidth="5" />
      <path d="M526 252L534 284M538 260L550 284" stroke={GOLD_DARK} strokeWidth="5" />

      <path d="M456 110V58H494V110Z" fill={CREAM} stroke={INK} strokeWidth="5" />
      <path d="M456 94H494V104H456Z" fill={GOLD} />
      <path d="M446 60L452 40H498L504 60Z" fill={GREEN} stroke={INK} strokeWidth="5" />
      <path d="M414 112Q414 84 431 84Q448 84 448 112Z" fill={GOLD} stroke={INK} strokeWidth="5" />
      <path d="M423 98Q425 92 431 91" stroke="#fff0b8" strokeWidth="4" fill="none" />

      <path d="M396 108H500Q532 108 532 140V212Q532 244 500 244H396Z" fill={CREAM} />
      <path d="M396 204H532V212Q532 244 500 244H396Z" fill={CREAM_SHADE} />
      <path d="M396 122H506" stroke="#fff" strokeWidth="7" />
      <path d="M430 108V244M476 108V244" stroke={GOLD} strokeWidth="9" />
      <path d="M396 108H500Q532 108 532 140V212Q532 244 500 244H396Z" fill="none" stroke={INK} strokeWidth="5" />
      <circle cx="534" cy="150" r="15" fill="#fff3b0" stroke={INK} strokeWidth="5" />

      <path d="M322 50H398V244H322Z" fill={GREEN} />
      <path d="M322 214H398V244H322Z" fill={GREEN_DARK} />
      <path d="M322 200H398V208H322Z" fill={GOLD} />
      <path d="M322 50H398V244H322Z" fill="none" stroke={INK} strokeWidth="5" />
      <rect x="336" y="74" width="48" height="60" rx="13" fill="#7cc9f5" stroke={INK} strokeWidth="5" />
      <path d="M347 112L366 88" stroke="#e4f6ff" strokeWidth="7" />
      <path d="M308 48Q308 24 334 24H386Q412 24 412 48Q412 56 404 56H316Q308 56 308 48Z" fill={GREEN_LIGHT} stroke={INK} strokeWidth="5" />
      <path d="M330 34H360" stroke="#d6f5b8" strokeWidth="5" />

      <Wheel x={362} r={32} />
      <Wheel x={438} r={24} />
      <Wheel x={494} r={24} />
    </g>
  );
}

export function TrainArt() {
  return (
    <svg aria-hidden viewBox={`0 0 ${TRAIN_WIDTH} ${TRAIN_HEIGHT}`} className="block h-full w-full overflow-visible">
      <Engine />
      <Car />
    </svg>
  );
}
