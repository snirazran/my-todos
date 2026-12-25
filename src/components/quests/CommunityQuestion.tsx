'use client';

import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, Share2, Star } from 'lucide-react';
import type { WardrobeSlot } from '@/components/ui/frog';
import { FrogSnapshot } from '@/components/ui/FrogSnapshot';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/utils';
import type { QuestPromptOption } from '@/lib/quests/types';
import { QuestionBackdrop, QuestionOptions, QuestionSparks, type PromptResults } from './QuestionOptions';

export type { PromptResults } from './QuestionOptions';

export function CommunityQuestion({
  question, options, look, picked, onPick, results, disabled, shared, preparingShare,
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
  preparingShare?: boolean;
  onShare: () => void;
  close: ReactNode;
  action: ReactNode;
  error: ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#fff3cb] text-[#263c23] dark:bg-[#26362b] dark:text-white">
      <QuestionBackdrop />
      <div className="absolute right-3 top-[calc(env(safe-area-inset-top)+0.625rem)] z-20 rounded-full bg-card">{close}</div>
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-none">
        {/* Anchor the frog to the viewport so late votes and friend names grow downwards. */}
        <div className="mx-auto flex min-h-full w-full max-w-[34rem] flex-col px-3 pb-5 pt-[calc(env(safe-area-inset-top)+clamp(1.125rem,50dvh_-_22.5rem,8rem))]">
          <div className="flex items-center justify-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#79521b] dark:text-amber-200">
            <Star size={16} fill="#ffca39" strokeWidth={2.5} /> Daily question <Star size={16} fill="#ffca39" strokeWidth={2.5} />
          </div>
          <h2 id="frog-prompt-question" className="mx-auto mt-3 max-w-md text-balance px-5 text-center text-[28px] font-black leading-[1.16] tracking-tight narrow:text-[23px] short:text-[22px]">
            {question}
          </h2>
          <div className="pointer-events-none relative z-10 flex h-[144px] items-end justify-center short:h-[100px]">
            <QuestionSparks />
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
            <QuestionOptions options={options} picked={picked} results={results} loading={loading}
              disabled={disabled} onPick={onPick} />
            {(results || (loading && !error)) && (
              <div className="mt-6 flex flex-col items-center gap-3 border-t-2 border-dashed border-border pt-4 short:mt-3 short:border-0 short:pt-0">
                <div className="flex items-center justify-center gap-2 text-center text-[15px] font-black [@media(max-height:620px)]:hidden">
                  <Icon name="buddyUp" className="size-9 shrink-0" />
                  {invitation?.prompt}
                </div>
                <button type="button" onClick={onShare} disabled={loading || preparingShare}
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
