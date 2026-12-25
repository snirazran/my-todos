import { Icon, type IconName } from '@/components/ui/Icon';
import { cn } from '@/lib/utils';
import type { QuestCardLogicBlock } from '@/components/ui/QuestCards';
import styles from './QuestPage.module.css';

const TONES = {
  sun: 'bg-[#ffd25e]',
  coral: 'bg-[#ff9270]',
  pink: 'bg-[#ff8fb6]',
  grape: 'bg-[#8a6be8]',
  sky: 'bg-[#6fc6f5]',
  teal: 'bg-[#3dbfa8]',
} as const;

type Look = { icon: IconName; tone: keyof typeof TONES };

const METRIC_LOOKS: Record<string, Look> = {
  trade_completed: { icon: 'shuffle', tone: 'grape' },
  skin_acquired: { icon: 'store', tone: 'coral' },
  friend_invited: { icon: 'inviteFriends', tone: 'pink' },
  buddy_task_completed: { icon: 'buddyUp', tone: 'pink' },
  task_saved_later: { icon: 'saved', tone: 'coral' },
  skin_equipped: { icon: 'wardrobe', tone: 'grape' },
  focus_tag_linked: { icon: 'leap', tone: 'teal' },
  focus_started: { icon: 'clock', tone: 'sky' },
  frog_fed_full: { icon: 'home', tone: 'sun' },
};

export function questLook(block: QuestCardLogicBlock): Look {
  if (block.type === 'prompt') {
    return block.promptKind === 'poll' || block.promptKind === 'this_or_that'
      ? { icon: 'community', tone: 'pink' }
      : { icon: 'journal', tone: 'grape' };
  }
  if (block.type === 'focus_minutes' || block.type === 'deep_session') return { icon: 'clock', tone: 'sky' };
  if (block.type === 'distinct_days' || block.type === 'day_parts') return { icon: 'date', tone: 'coral' };
  if (block.type === 'season_step') return { icon: 'seasonPass', tone: 'teal' };
  if (block.type === 'metric_count') {
    return METRIC_LOOKS[block.metricKey ?? ''] ?? { icon: 'date', tone: 'coral' };
  }
  return block.action === 'add' ? { icon: 'autoFill', tone: 'teal' } : { icon: 'planner', tone: 'sun' };
}

export function QuestIcon({ icon, tone, className }: Look & { className?: string }) {
  return (
    <span aria-hidden className={cn('grid size-[54px] shrink-0 place-items-center rounded-[16px] narrow:size-12', TONES[tone], className)}>
      <Icon name={icon} className={cn('size-[74%]', styles.sticker)} />
    </span>
  );
}
