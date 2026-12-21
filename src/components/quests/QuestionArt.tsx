import type { QuestPromptOption } from '@/lib/quests/types';

// Miniature postcard illustrations. Other questions use the artwork supplied
// with each option, so new prompts don't need an entry here.
export function QuestionArt({ option, index }: { option: QuestPromptOption; index: number }) {
  const icon = option.emoji?.replaceAll('\uFE0F', '');
  if (icon === '🏖') return (
    <svg aria-hidden viewBox="0 0 200 112" className="size-full" preserveAspectRatio="xMidYMid slice">
      <path fill="#8addff" d="M0 0h200v112H0z" />
      <circle cx="151" cy="32" r="24" fill="#fff6ac" />
      <circle cx="151" cy="32" r="19" fill="#ffcf4d" />
      <path fill="#fff" d="M-6 36Q3 16 14 26C17 9 44 10 44 26Q57 20 65 36M126 48Q134 35 144 42C150 26 172 26 174 41Q188 31 204 48"/>
      <path fill="#14b9cf" d="M0 56h200v56H0z"/>
      <path fill="#55dce0" d="M0 61q45 15 100 4t100 4v43H0"/>
      <path stroke="#fff" strokeLinecap="round" strokeWidth="2.5" d="M123 62h18m11 8h8m6-10h27m-78 14h8M9 67h22"/>
      <path fill="#ffe39a" stroke="#fff" strokeWidth="4" d="M-6 81Q48 60 122 83T206 92v25H-6Z"/>
      <ellipse cx="77" cy="96" rx="42" ry="6" fill="#e4ad5d"/>
      <g transform="rotate(-16 74 59)" stroke="#874336" strokeWidth="3" strokeLinejoin="round">
        <path d="M73 16V96" strokeLinecap="round" strokeWidth="5"/>
        <path fill="#ff6262" d="M27 54C32 8 110 8 119 54Q108 48 96 55Q85 48 73 54Q61 48 50 55Q38 48 27 54Z"/>
        <path fill="#fff8e5" stroke="none" d="M50 53Q53 28 73 21Q62 34 66 50Q56 49 50 53M96 53Q92 29 73 21Q83 34 80 50Q90 49 96 53"/>
      </g>
      <g transform="translate(132 87) rotate(24)">
        <circle r="15" fill="#fff" stroke="#965231" strokeWidth="2"/>
        <path fill="#f16b52" d="M-13 6Q-7-6 1-14Q6-14 11-9Q-1-6-6 13Z"/>
        <path fill="#66bdeb" d="M1 14Q7 8 14 4Q12 13 1 14"/>
      </g>
      <path d="M11 97h8m78-13h6m62 18h12" stroke="#ddaa5a" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
  if (icon === '⛰') return (
    <svg aria-hidden viewBox="0 0 200 112" className="size-full" preserveAspectRatio="xMidYMid slice">
      <path fill="#b2e5f6" d="M0 0h200v112H0z"/>
      <circle cx="52" cy="37" r="21" fill="#fff6ad"/>
      <path fill="#fff" d="M-4 43Q7 25 20 32C22 17 47 20 49 35Q62 27 72 43M137 35Q146 23 157 28Q175 4 191 27Q200 23 206 35"/>
      <path fill="#799aba" d="M-5 81 49 34 102 85 163 38 207 77V113H-5Z" />
      <path fill="#526d90" stroke="#385670" strokeWidth="3" strokeLinejoin="round" d="m36 92 62-76q6-7 12 0l63 78Z"/>
      <path fill="#92adcb" d="M39 91 104 12 85 71 112 66 98 92Z"/>
      <path fill="#fff" d="M70 53 99 17Q104 11 109 17L140 55 117 45 111 56 98 42 89 51 84 45Z"/>
      <path fill="#dff6ff" d="M30 51 49 34 68 52 48 45M147 52 163 38 179 52 165 45"/>
      <path fill="#79b550" d="M0 75Q66 55 142 79L200 74V115H0Z"/>
      <path fill="#afda61" d="M0 107Q120 62 200 80V115H0Z"/>
      <path fill="#fce6a3" d="M82 112C63 94 132 93 108 78C147 89 95 95 117 112"/>
      {[[21,42,1.1],[48,61,0.8],[173,35,1.25],[147,58,0.8],[193,61,0.9]].map(([x,y,k]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${k})`}>
          <path stroke="#7f512c" strokeWidth="5" d="M0 37v14"/>
          <path fill="#287858" stroke="#205d49" strokeWidth="2" strokeLinejoin="round" d="M0 0 12 22H7L17 41Q0 46-17 41L-7 22H-12Z"/>
          <path fill="#55aa56" d="M0 3V22H-10ZM0 23V42H-15Z"/>
        </g>
      ))}
      <path stroke="#52667a" strokeWidth="2.5" fill="none" strokeLinecap="round" d="M57 16q5-2 8 4 2-6 8-6M127 20q4-2 7 3 2-5 7-5"/>
    </svg>
  );
  return (
    <span aria-hidden className={`relative grid size-full place-items-center ${index ? 'bg-[#e2edff]' : 'bg-[#ffedbd]'}`}>
      <svg className="absolute size-full fill-white/90" viewBox="0 0 200 112">
        <path d="M37 18q0 16 13 16-13 0-13 16 0-16-13-16 13 0 13-16m123 36q0 14 12 14-12 0-12 14 0-14-12-14 12 0 12-14"/>
        <circle cx="53" cy="81" r="4"/><circle cx="151" cy="30" r="4"/>
      </svg>
      <span className="text-[52px] leading-none drop-shadow-sm short:text-[40px]">{option.emoji || (index ? 'B' : 'A')}</span>
    </span>
  );
}
