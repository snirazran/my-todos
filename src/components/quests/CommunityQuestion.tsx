'use client';

import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, Share2, Star } from 'lucide-react';
import type { WardrobeSlot } from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/utils';
import type { QuestPromptOption } from '@/lib/quests/types';
import { QuestionArt } from './QuestionArt';

export type PromptResults = {
  total: number;
  counts: Record<string, number>;
  mine: string | null;
  friends: Array<{ name: string; optionId: string }>;
};

export function CommunityQuestion({
  question, options, look, picked, onPick, results, disabled, shared,
  onShare, close, action, error, loading, invitation,
}: {
  question: string;
  options: QuestPromptOption[];
  look?: Partial<Record<WardrobeSlot, number>>;
  loading: boolean;
  invitation: { prompt: string; button: string } | null;
  picked: string | null;
  onPick: (id: string) => void;
  results: PromptResults | null;
  disabled: boolean;
  shared: boolean;
  onShare: () => void;
  close: ReactNode;
  action: ReactNode;
  error: ReactNode;
}) {
  const reduce = useReducedMotion();
  const pair = options.length === 2;
  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#fff3cb] text-[#263c23] dark:bg-[#26362b] dark:text-white">
      <div aria-hidden className="absolute inset-0 text-[#e8ab35]/[0.12] dark:text-white/[0.035]"
        style={{ backgroundImage: 'linear-gradient(90deg,currentColor 50%,transparent 50%),linear-gradient(currentColor 50%,transparent 50%)', backgroundSize: '36px 36px' }} />
      <div className="absolute right-3 top-[calc(env(safe-area-inset-top)+0.625rem)] z-20 rounded-full bg-card">{close}</div>
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {/* Anchor the frog to the viewport so late votes and friend names grow downwards. */}
        <div className="mx-auto flex min-h-full w-full max-w-[34rem] flex-col px-3 pb-5 pt-[calc(env(safe-area-inset-top)+clamp(1.125rem,50dvh_-_22.5rem,8rem))]">
          <div className="flex items-center justify-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#79521b] dark:text-amber-200">
            <Star size={16} fill="#ffca39" strokeWidth={2.5} /> Daily question <Star size={16} fill="#ffca39" strokeWidth={2.5} />
          </div>
          <h2 id="frog-prompt-question" className="mx-auto mt-3 max-w-md text-balance px-5 text-center text-[28px] font-black leading-[1.16] tracking-tight narrow:text-[23px] short:text-[22px]">
            {question}
          </h2>
          <div className="pointer-events-none relative z-10 flex h-[144px] items-end justify-center short:h-[100px]">
            <svg aria-hidden className="absolute bottom-3 h-20 w-[220px] short:w-44" viewBox="0 0 220 80" fill="#ffbd2f" stroke="#b07517" strokeWidth="1.5">
              <path d="M21 6Q22 20 34 21Q22 22 21 36Q20 22 8 21Q20 20 21 6M196 24Q197 36 208 37Q197 38 196 51Q195 38 184 37Q195 36 196 24Z" />
              <circle cx="180" cy="12" r="3" /><circle cx="33" cy="51" r="3" />
            </svg>
            {look && <div className="relative -mb-[39px] origin-[50%_79%] short:scale-[0.72]">
              <motion.div initial={false} animate={{ y: !reduce && picked && !results ? -5 : 0 }}
                transition={{ duration: reduce ? 0 : 0.18 }}>
                <FrogSnapshot width={170} height={191} visualOffsetY={0} indices={look} />
              </motion.div>
            </div>}
          </div>
          <div className="relative rounded-[28px] bg-card p-5 text-foreground shadow-[0_4px_0_#82591d30,0_8px_30px_#75551a12] narrow:p-3.5 short:p-3">
            <p aria-live="polite" className="mb-4 text-center text-sm font-bold text-muted-foreground short:mb-2">
              {results ? results.total === 1 && picked ? 'You voted first!' :
                `${results.total.toLocaleString()} ${results.total === 1 ? 'vote' : 'votes'} so far`
                : loading ? (error ? 'Votes unavailable' : 'Checking the votes…') : 'Which would you pick?'}
            </p>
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
            {(results || (loading && !error)) && (
              <div className="mt-6 flex flex-col items-center gap-3 border-t-2 border-dashed border-border pt-4 short:mt-3 short:border-0 short:pt-0">
                <div className="flex items-center justify-center gap-2 text-center text-[15px] font-black [@media(max-height:620px)]:hidden">
                  <Icon name="buddyUp" className="size-9 shrink-0" />
                  {invitation?.prompt}
                </div>
                <button type="button" onClick={onShare} disabled={loading}
                  className="mb-1 flex min-h-11 w-full items-center justify-center gap-2 rounded-[15px] bg-[#ffd34f] px-3 text-sm font-black text-[#452c08] shadow-[0_4px_0_#cf8c13] active:translate-y-0.5 active:shadow-none">
                  {shared ? <Check size={18} strokeWidth={3} /> : <Share2 size={17} strokeWidth={2.75} />}
                  {shared ? 'Invite copied' : invitation?.button}
                </button>
              </div>
            )}
            {error}
          </div>
        </div>
      </div>
      <div className="relative mx-auto w-full max-w-[34rem] px-3 pb-[calc(1.125rem+env(safe-area-inset-bottom))] pt-2">{action}</div>
    </div>
  );
}
