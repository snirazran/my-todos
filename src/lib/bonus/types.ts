export type StreakStop = { day: number; flies: number; gift: boolean };

export type BonusKind =
  | 'streak'
  | 'rate'
  | 'steps'
  | 'buddy'
  | 'duo'
  | 'jar'
  | 'pond'
  | 'candy'
  | 'full'
  | 'later';

export type CandyJar = {
  have: number;
  need: number;
  waiting: boolean;
  colors: number[];
  giftItemId: string;
};

export type Bonus = {
  id: string;
  kind: BonusKind;
  flies: number;
  taskId?: string;
  taskText?: string;
  day?: number;
  stops?: StreakStop[];
  giftItemId?: string;
  shields?: number;
  finished?: boolean;
  left?: number;
  jar?: CandyJar;
  colors?: number[];
  at?: string;
};

export type StreakBonusAhead = {
  day: number;
  flies: number;
  gift: boolean;
};

export const isBigBonus = ({ kind }: Pick<Bonus, 'kind'>) =>
  kind === 'streak' || kind === 'duo' || kind === 'jar' || kind === 'pond' || kind === 'full';

export const bonusFlies = (bonuses: readonly Bonus[] = []) =>
  bonuses.reduce((sum, bonus) => sum + Math.max(0, bonus.flies), 0);
