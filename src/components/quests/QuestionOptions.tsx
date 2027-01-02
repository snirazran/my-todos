'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { QuestPromptOption } from '@/lib/quests/types';
import { QuestionArt } from './QuestionArt';

export type PromptResults = {
  total: number;
  counts: Record<string, number>;
  mine: string | null;
  friends: Array<{ name: string; optionId: string }>;
};

export function QuestionBackdrop() {
  return (
    <div aria-hidden className="absolute inset-0 text-[#e8ab35]/[0.12] dark:text-white/[0.035]"
      style={{ backgroundImage: 'linear-gradient(90deg,currentColor 50%,transparent 50%),linear-gradient(currentColor 50%,transparent 50%)', backgroundSize: '36px 36px' }} />
  );
}

export function QuestionSparks() {
  return (
    <svg aria-hidden className="absolute bottom-3 h-20 w-[220px] short:w-44" viewBox="0 0 220 80" fill="#ffbd2f" stroke="#b07517" strokeWidth="1.5">
      <path d="M21 6Q22 20 34 21Q22 22 21 36Q20 22 8 21Q20 20 21 6M196 24Q197 36 208 37Q197 38 196 51Q195 38 184 37Q195 36 196 24Z" />
      <circle cx="180" cy="12" r="3" /><circle cx="33" cy="51" r="3" />
    </svg>
  );
}

export function QuestionOptions({
  options, picked, results, loading, disabled, onPick, marked,
}: {
  options: QuestPromptOption[];
  picked: string | null;
  results: PromptResults | null;
  loading?: boolean;
  disabled: boolean;
  onPick: (id: string) => void;
  marked?: { optionId: string; label: string } | null;
}) {
  const reduce = useReducedMotion();
  const pair = options.length === 2;
  return (
    <div className={cn('grid gap-3', pair && 'grid-cols-2')}>
      {options.map((option, index) => {
        const active = option.id === picked;
        const count = results?.counts[option.id] ?? 0;
        const fraction = results?.total ? count / results.total : 0;
        const friends = results?.friends.filter(friend => friend.optionId === option.id) ?? [];
        const content = (
          <>
            {pair ? (
              <span className="relative block aspect-[1.85] w-full overflow-hidden rounded-[13px]">
                <QuestionArt option={option} index={index} />
                {active && <span className="absolute right-1 top-1 grid size-7 place-items-center rounded-full border-2 border-white bg-[#447d3f] text-white"><Check size={16} strokeWidth={4} /></span>}
              </span>
            ) : (
              <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-muted text-[26px]">{option.emoji ?? String.fromCharCode(65 + index)}</span>
            )}
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className={cn('flex items-center justify-between gap-1.5', pair && 'flex-col justify-center gap-0')}>
                <span className="text-balance text-base font-black leading-tight [overflow-wrap:anywhere] narrow:text-sm">{option.label}</span>
                {results && <span className={cn('shrink-0 text-lg font-black tabular-nums', active && 'text-primary')}>
                  {results.total > 1 ? `${Math.round(fraction * 100)}%` : `${count} ${count === 1 ? 'vote' : 'votes'}`}
                </span>}
              </span>
              {results && results.total > 1 && (
                <span className="my-1 block h-2.5 overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/15">
                  <motion.span className={cn('block size-full origin-left rounded-full', active ? 'bg-primary' : 'bg-[#8eb1c6]')}
                    initial={reduce ? false : { scaleX: 0 }} animate={{ scaleX: fraction }}
                    transition={{ duration: reduce ? 0 : 0.55, ease: [0.22, 1, 0.36, 1] }} />
                </span>
              )}
              {loading && <span aria-hidden className={cn('mx-auto block w-20 rounded-lg bg-muted', pair ? 'h-11' : 'h-[18px]')} />}
              {active && results && <span className="text-xs font-black text-primary">Your pick</span>}
              {results && marked?.optionId === option.id && (
                <motion.span initial={reduce ? false : { opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: reduce ? 0 : 0.28, delay: reduce ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className={cn('max-w-full rounded-full bg-[#ffd34f] px-2.5 py-1 text-xs font-black leading-tight text-[#452c08] [overflow-wrap:anywhere]', pair ? 'self-center' : 'self-start')}>
                  {marked.label}
                </motion.span>
              )}
              {friends.length > 0 && <span className="text-xs font-bold text-muted-foreground [overflow-wrap:anywhere]">
                {friends.slice(0, 3).map(friend => friend.name).join(', ')}{friends.length > 3 && ` +${friends.length - 3}`}
              </span>}
            </span>
            {!pair && active && !results && <Check size={18} className="shrink-0 text-primary" strokeWidth={3} />}
          </>
        );
        const style = cn('flex min-w-0 gap-2 rounded-[20px] border-2',
          pair ? 'flex-col p-1.5 pb-3 text-center' : 'items-center px-3 py-2.5 text-left',
          active ? 'border-primary bg-primary/[0.07] shadow-[0_3px_0_hsl(var(--primary)/0.45)]' : 'border-border bg-card shadow-[0_3px_0_#172a1410]');
        return results || loading ? <div key={option.id} className={style}>{content}</div> : (
          <button type="button" key={option.id} disabled={disabled} aria-pressed={active} onClick={() => onPick(option.id)}
            className={cn(style, 'motion-safe:transition-transform hover:border-primary/60 active:translate-y-0.5 active:shadow-none')}>
            {content}
          </button>
        );
      })}
    </div>
  );
}
