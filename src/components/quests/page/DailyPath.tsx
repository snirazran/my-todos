'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowRight, Check, Star } from 'lucide-react';
import {
  dailyBonus,
  dailyRowState,
  formatQuestObjective,
  SweepOddsPopup,
  useTimeLeft,
  type DailySweepInfo,
  type QuestCardData,
  type QuestCardLogicBlock,
  type QuestRewardCatalogItem,
  type QuestRowState,
  QUEST_CLAIM_MOTION,
} from '@/components/ui/QuestCards';
import { openPrizePeek, peekEntries } from '@/components/ui/win/prizePeek';
import { guideContextForBlock, guideIdForBlock } from '@/lib/hints/guides';
import type { QuestReward } from '@/lib/quests/types';
import { useUIStore } from '@/lib/uiStore';
import { cn } from '@/lib/utils';
import { QUEST_CARD, QUEST_CARD_READY, QUEST_CLAIM, QUEST_GO, QUEST_TEXT_BUTTON } from './kit';
import { QuestHeading, QuestTimer } from './QuestHeading';
import { QuestIcon, questLook } from './QuestIcon';
import { QuestMeter } from './QuestMeter';
import { QuestPrizeChip, QuestPrizeTile } from './QuestReward';
import styles from './QuestPage.module.css';

type Catalog = Record<string, QuestRewardCatalogItem>;

function goals(count: number) {
  return count === 1 ? 'a goal' : `${count} goals`;
}

function questTitle(block: QuestCardLogicBlock) {
  if (block.type === 'season_step') return `Complete ${goals(block.target)}`;
  const label = formatQuestObjective(block);
  const match = /^Finish (\d+) tasks?\b/.exec(label);
  return match ? `Complete ${goals(Number(match[1]))}${label.slice(match[0].length)}` : label;
}

function questEyebrow(block: QuestCardLogicBlock) {
  if (block.type === 'season_step') return block.seasonTier ? `Season · Tier ${block.seasonTier}` : 'Season';
  if (block.type !== 'prompt') return null;
  return block.promptKind === 'poll' || block.promptKind === 'this_or_that' ? 'Vote with everyone' : 'Question of the day';
}

function PathNode({ state, prize = false }: { state: QuestRowState; prize?: boolean }) {
  const reached = state !== 'open';
  return (
    <span
      className={cn('grid size-[26px] shrink-0 place-items-center rounded-full',
        state === 'ready' ? 'bg-[#ffcf4a] text-[#5b3200]'
          : reached ? 'bg-white text-[#3f8a34]'
            : 'border-[2.5px] border-[var(--q-line)] text-[var(--q-line)]')}
    >
      {prize && !reached ? <Star className="size-3.5" fill="currentColor" strokeWidth={0} />
        : reached && <Check className={cn('size-4', styles.pop)} strokeWidth={4} />}
    </span>
  );
}

function PathStop({ state, first = false, last = false, joined, prize, children }: {
  state: QuestRowState;
  first?: boolean;
  last?: boolean;
  joined: [boolean, boolean];
  prize?: boolean;
  children: React.ReactNode;
}) {
  return (
    <li className="flex items-stretch gap-2.5 narrow:gap-2">
      <span aria-hidden className="flex w-[26px] shrink-0 flex-col items-center">
        <span className={cn('flex-1', !first && styles.line)} data-solid={joined[0]} />
        <PathNode state={state} prize={prize} />
        <span className={cn('-mb-2.5 flex-1', !last && styles.line)} data-solid={joined[1]} />
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </li>
  );
}

function QuestCard({ block, state, catalog, isPremium, claiming, onRewards, onClaim, onGo, goLabel, onReview }: {
  block: QuestCardLogicBlock;
  state: QuestRowState;
  catalog: Catalog;
  isPremium: boolean;
  claiming: boolean;
  onRewards: (rewards: QuestReward[], from: Element) => void;
  onClaim?: () => void;
  onGo?: () => void;
  goLabel: string;
  onReview?: { label: string; run: () => void };
}) {
  const season = block.type === 'season_step';
  const prompt = block.type === 'prompt';
  const rewards = (season ? block.seasonRewards : block.rewards) ?? [];
  const title = questTitle(block);
  const eyebrow = questEyebrow(block);
  const done = state === 'done';
  const ready = state === 'ready';
  const chip = !season && rewards.length > 0 && (
    <QuestPrizeChip rewards={rewards} catalog={catalog} isPremium={isPremium} title={title}
      small={prompt && !done} onOpen={(from) => onRewards(rewards, from)} />
  );
  return (
    <article
      data-reward-waiting={ready ? 1 : undefined}
      className={cn('flex items-center gap-3 p-3 narrow:gap-2.5 narrow:p-2.5', ready ? QUEST_CARD_READY : QUEST_CARD)}
    >
      {season && rewards.length > 0
        ? <QuestPrizeTile rewards={rewards} catalog={catalog} isPremium={false} title={title} onOpen={(from) => onRewards(rewards, from)} />
        : <QuestIcon {...questLook(block)} />}
      <div className="flex min-w-0 flex-1 flex-col">
        {eyebrow && (
          <span className="mb-0.5 flex items-center justify-between gap-2 text-[12px] font-bold leading-tight text-muted-foreground">
            {eyebrow}
            {prompt && !done && chip}
          </span>
        )}
        <h3 className="break-words text-[16px] font-bold leading-[1.25] text-foreground narrow:text-[15px]">{title}</h3>
        {done ? (
          <span className="mt-1.5 flex items-center gap-1.5 text-[14px] font-bold leading-5 text-[#357a2c] dark:text-[#9bdc80]">
            Done{chip && <span aria-hidden className="opacity-50">·</span>}{chip}
          </span>
        ) : !prompt && (
          <span className="mt-2 flex items-center gap-1.5">
            <QuestMeter progress={block.progress} target={block.target}
              unit={block.type === 'focus_minutes' ? 'min' : undefined} />
            {chip}
          </span>
        )}
      </div>
      {ready && onClaim ? (
        <button type="button" onClick={onClaim} disabled={claiming} aria-label={`Claim reward for ${title}`}
          className={cn(QUEST_CLAIM, !claiming && QUEST_CLAIM_MOTION)}>
          {claiming ? 'Claiming' : 'Claim!'}
        </button>
      ) : done && onReview ? (
        <button type="button" onClick={onReview.run} className={QUEST_TEXT_BUTTON}>{onReview.label}</button>
      ) : !done && onGo && (
        <button type="button" onClick={onGo} aria-label={`${goLabel}: ${title}`} className={QUEST_GO}>
          <ArrowRight className="size-6" strokeWidth={3} />
        </button>
      )}
    </article>
  );
}

function BonusCard({ sweep, done, total, catalog, isPremium, claiming, onClaim }: {
  sweep: DailySweepInfo;
  done: number;
  total: number;
  catalog: Catalog;
  isPremium: boolean;
  claiming: boolean;
  onClaim?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ready = sweep.claimable && !!onClaim;
  const collected = sweep.todayComplete && !ready;
  const { flyOnly } = dailyBonus(sweep, isPremium);
  const prize = flyOnly ? 'bonus flies' : 'a bonus';
  const claim = ready ? () => {
    setOpen(false);
    onClaim?.();
  } : undefined;
  return (
    <div
      data-reward-waiting={ready ? 1 : undefined}
      className={cn('flex items-center gap-2 pr-3', ready ? QUEST_CARD_READY
        : 'rounded-[22px] bg-[var(--q-deep)] text-white shadow-[0_3px_0_var(--q-deep-lip)]')}
    >
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
        className="flex min-w-0 flex-1 touch-manipulation items-center gap-3 rounded-[22px] py-3 pl-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white narrow:gap-2.5">
        <span aria-hidden className="-my-2 -ml-1 block size-[62px] shrink-0 bg-[url('/quest-bonus-fly.svg')] bg-contain bg-center bg-no-repeat narrow:size-14" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[16px] font-bold leading-tight narrow:text-[15px]">
            {ready ? 'Bonus ready!' : collected ? 'Bonus collected' : `Finish all for ${prize}`}
          </span>
          {ready || collected ? (
            <span className="mt-1 text-[14px] font-semibold leading-tight opacity-85">
              {collected ? 'New quests tomorrow' : sweep.pendingRolls > 1 ? `${sweep.pendingRolls} bonuses waiting` : 'You did it all'}
            </span>
          ) : (
            <span className="mt-2 flex"><QuestMeter tone="deep" progress={done} target={total} /></span>
          )}
        </span>
      </button>
      {ready && (
        <button type="button" onClick={claim} disabled={claiming} className={cn(QUEST_CLAIM, !claiming && QUEST_CLAIM_MOTION)}>
          {claiming ? 'Claiming' : 'Claim!'}
        </button>
      )}
      <SweepOddsPopup open={open} sweep={sweep} rewardCatalog={catalog} isPremium={isPremium}
        onClose={() => setOpen(false)} onClaim={claim} claiming={claiming} paused={false} />
    </div>
  );
}

export function DailyPath({
  quests, rewardCatalog, isPremium, claimingObjectiveId, onClaimObjective, sweep, claimingSweep,
  onClaimSweep, claimingSeason, onClaimSeasonStep, onAnswerPrompt, onOpenSeason,
}: {
  quests: QuestCardData[];
  rewardCatalog: Catalog;
  isPremium: boolean;
  claimingObjectiveId: string | null;
  onClaimObjective: (questId: string, objectiveId: string) => void;
  sweep?: DailySweepInfo | null;
  claimingSweep: boolean;
  onClaimSweep: () => void;
  claimingSeason: boolean;
  onClaimSeasonStep: (seasonId: string, tier: number) => void;
  onAnswerPrompt: (questId: string, block: QuestCardLogicBlock) => void;
  onOpenSeason?: () => void;
}) {
  const router = useRouter();
  const startGuide = useUIStore((state) => state.startHintGuide);
  const timeLeft = useTimeLeft();
  const rows = quests.flatMap((quest) =>
    quest.logic.map((block) => ({
      quest, block, state: dailyRowState(block, (quest.claimedObjectiveIds ?? []).includes(block.id)),
    })),
  );
  const done = rows.filter((row) => row.state !== 'open').length;

  const claimFor = ({ quest, block }: (typeof rows)[number]) => {
    if (block.type !== 'season_step') return () => onClaimObjective(quest.id, block.id);
    const { seasonId, seasonTier } = block;
    return seasonId && seasonTier ? () => onClaimSeasonStep(seasonId, seasonTier) : undefined;
  };

  const goFor = ({ quest, block }: (typeof rows)[number]) => {
    if (block.type === 'prompt') return () => onAnswerPrompt(quest.id, block);
    if (block.type === 'season_step') return onOpenSeason;
    const guide = guideIdForBlock(block);
    if (guide === 'complete-task') return () => router.push('/');
    return () => startGuide(guide, guideContextForBlock(block));
  };

  const reviewFor = ({ quest, block }: (typeof rows)[number]) => {
    const vote = block.promptKind === 'poll' || block.promptKind === 'this_or_that';
    if (block.type !== 'prompt' || !(vote || (block.promptKind === 'checkin' && block.promptAnswered))) return undefined;
    return { label: vote ? 'Results' : 'View', run: () => onAnswerPrompt(quest.id, block) };
  };

  const openRewards = (row: (typeof rows)[number], rewards: QuestReward[], from: Element) => {
    const { block, state } = row;
    const tier = block.type === 'season_step' ? block.seasonTier : undefined;
    const goal = tier ? `Reach Tier\u00a0${tier} of the season` : block.type === 'prompt' ? 'Answer today’s question' : questTitle(block);
    openPrizePeek({
      from,
      entries: peekEntries(rewards, rewardCatalog, (_, word) => {
        if (state === 'done' && block.type === 'season_step' && !block.seasonClaimed) {
          return { status: 'win', how: `Today’s step is done. Reach Tier\u00a0${tier} to win ${word}` };
        }
        if (state === 'done') return { status: 'won', how: tier ? `You collected ${word} at Tier\u00a0${tier}` : `You finished this quest and got ${word}` };
        const claim = claimFor(row);
        if (state === 'ready') return { status: 'ready', how: 'Quest done. Time to collect!', action: claim && { label: 'Claim', run: claim } };
        return {
          status: 'win',
          how: `${goal} to win ${word}`,
          progress: block.type === 'prompt' ? undefined : { have: block.progress, total: block.target },
        };
      }),
    });
  };

  const bonusState: QuestRowState = !sweep ? 'open' : sweep.claimable ? 'ready' : sweep.todayComplete ? 'done' : 'open';
  const states = [...rows.map((row) => row.state), ...(sweep ? [bonusState] : [])];
  const joined = (index: number): [boolean, boolean] => {
    const reached = (at: number) => states[at] !== undefined && states[at] !== 'open';
    return [reached(index - 1) && reached(index), reached(index) && reached(index + 1)];
  };

  return (
    <section aria-label="Daily quests">
      <QuestHeading title="Daily quests" detail={done === rows.length ? 'All done' : `${done} of ${rows.length}`}
        right={<QuestTimer label={timeLeft} resets />} />
      <ol className="flex flex-col gap-2.5">
        {rows.map((row, index) => {
          const { quest, block, state } = row;
          return (
            <PathStop key={`${quest.id}:${block.id}`} state={state} first={index === 0}
              last={index === states.length - 1} joined={joined(index)}>
              <QuestCard
                block={block}
                state={state}
                catalog={rewardCatalog}
                isPremium={isPremium}
                claiming={block.type === 'season_step' ? claimingSeason : claimingObjectiveId === block.id}
                onRewards={(rewards, from) => openRewards(row, rewards, from)}
                onClaim={claimFor(row)}
                onGo={goFor(row)}
                goLabel={block.type === 'prompt' ? 'Answer' : block.type === 'season_step' ? 'View rewards' : 'Go'}
                onReview={reviewFor(row)}
              />
            </PathStop>
          );
        })}
        {sweep && (
          <PathStop state={bonusState} last joined={joined(rows.length)} prize>
            <BonusCard
              sweep={sweep}
              done={sweep.objectivesDone ?? done}
              total={sweep.objectivesTotal ?? rows.length}
              catalog={rewardCatalog}
              isPremium={isPremium}
              claiming={claimingSweep}
              onClaim={onClaimSweep}
            />
          </PathStop>
        )}
      </ol>
    </section>
  );
}
