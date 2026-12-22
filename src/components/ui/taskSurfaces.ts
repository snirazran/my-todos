export const HOME_CARD_RADIUS = 'rounded-[18px]';

export const HOME_CARD_SURFACE = `${HOME_CARD_RADIUS} bg-card shadow-[0_0_0_1px_rgba(15,23,42,0.07),0_2px_0_0_rgba(15,23,42,0.05)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.07),0_2px_0_0_rgba(0,0,0,0.3)]`;

export const BOARD_LIST_SURFACE = 'rounded-[20px] bg-[hsl(var(--board-list))]';

export const TASK_CARD_SURFACE = `${HOME_CARD_RADIUS} bg-[hsl(var(--card-raised))] shadow-[0_0_0_1px_rgba(15,23,42,0.035),0_2px_0_0_rgba(15,23,42,0.06)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.06),0_2px_0_0_rgba(0,0,0,0.35)]`;

// Only open goals on the home list get the raised treatment.
export const OPEN_GOAL_SURFACE = `${HOME_CARD_RADIUS} bg-[hsl(var(--card-raised))] shadow-[0_0_0_1px_hsl(var(--primary)/0.13),0_3px_0_hsl(var(--primary)/0.13),0_5px_10px_rgb(20_48_24/0.045)] dark:shadow-[0_0_0_1px_hsl(var(--primary)/0.18),0_3px_0_rgb(0_0_0/0.45)]`;
export const OPEN_GOAL_TITLE = 'line-clamp-2 min-w-0 break-words text-[17px] font-bold leading-snug tracking-[-0.015em] text-foreground';

export const BOARD_CARD_SURFACE =
  'rounded-[14px] bg-card shadow-[0_1px_2px_rgba(15,23,42,0.08),0_1px_0_0_rgba(15,23,42,0.03)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.05),0_1px_2px_rgba(0,0,0,0.4)]';

export const TASK_PADDING = 'py-3 pl-4 pr-3 narrow:pl-3 narrow:pr-2.5 md:py-3.5';
export const TASK_TITLE = 'line-clamp-2 min-w-0 break-words text-[16px] font-semibold leading-snug md:text-[17px]';
