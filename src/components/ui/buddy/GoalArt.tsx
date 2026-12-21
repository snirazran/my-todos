import { memo } from 'react';
import { taskArt } from './taskArt';
import { TaskFrog } from './TaskFrog';

export const GoalArt = memo(function GoalArt({ text, taskRow = false }: { text: string; taskRow?: boolean }) {
  const art = taskArt(text);
  return (
    <span
      aria-hidden
      className={`pointer-events-none grid size-11 shrink-0 place-items-center rounded-[15px] text-[24px] leading-none ${taskRow ? 'narrow:size-9 narrow:rounded-xl narrow:text-xl' : ''}`}
      style={{ backgroundColor: art.color + '24' }}
    >
      {'frog' in art ? <TaskFrog look={art.frog} /> : art.emoji === '🌬️' ? (
        <svg viewBox="0 0 32 32" className="size-[1.2em]" fill="none">
          <path d="M3 14h17c8 0 8-11 1-10-2 .3-3.5 2-3.5 4M4 19h20c5 0 7-5 4-8M8 23h8c5 0 5 6 0 6" stroke="#279a9a" strokeWidth="2.7" strokeLinecap="round" />
          <path d="M3 4c9-2 12 2 10 7C7 13 4 9 3 4Z" fill="#7bc859" />
          <path d="m8 7 5 4" stroke="#478743" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      ) : art.emoji}
    </span>
  );
});
