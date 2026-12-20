import { HABIT_IDEAS, ideaCategory, normalizeIdeaText } from '@/lib/habits/ideaLibrary';
import { matchSuggestionBuckets } from '../quick-add/utils';

// Keep the same artwork as the habit picker for goals created from suggestions.
const library = new Map(HABIT_IDEAS.map(idea => [normalizeIdeaText(idea.text), idea]));
const activities: [RegExp, string][] = [
  [/\b(?:cinema|movies?)\b|קולנוע|לראות סרט/i, '🎬'],
  [/\btennis\b|טניס/i, '🎾'],
  [/\bmeet(?:ing)?\b|לפגוש|להיפגש|פגישה/i, '🤝'],
  [/\b(?:walks?|walking|steps?|hike|hiking)\b|הליכה|ללכת|צעדים/i, '👟'],
  [/\b(?:run|running|jog|jogging)\b|ריצה|לרוץ/i, '🏃'],
  [/\b(?:gym|work ?outs?|weights?|lift|strength)\b|כושר|משקולות|אימון/i, '🏋️'],
  [/\b(?:water|hydrate|hydration)\b|לשתות מים/i, '💧'],
  [/\b(?:read|reading|books?|pages?)\b|לקרוא|קריאה|עמודים/i, '📖'],
  [/\b(?:meditat\w*|yoga|stretch\w*)\b|יוגה|מדיטציה|מתיחות/i, '🧘'],
  [/\b(?:bedtime|sleep\w*|nap)\b|לישון|שינה/i, '🌙'],
  [/\b(?:journal\w*|write|writing)\b|לכתוב|כתיבה|יומן/i, '✍️'],
  [/\b(?:buy|shop|groceries)\b|לקנות|קניות/i, '🛒'],
  [/\b(?:music|piano|guitar)\b|מוזיקה|לנגן/i, '🎵'],
];
const categories: Record<string, string> = {
  fitness: '💪', mindfulness: '🌿', relationships: '💬', cooking: '🥗', home: '🏡',
  learning: '📚', creativity: '🎨', hobbies: '🎸', productivity: '🎯',
};
const tints = ['#0ea5e9', '#ec4899', '#eab308', '#22c55e', '#a855f7', '#f97316'];

export function GoalArt({ text }: { text: string }) {
  const idea = library.get(normalizeIdeaText(text));
  const symbol = idea?.emoji ?? activities.find(([pattern]) => pattern.test(text))?.[1]
    ?? categories[matchSuggestionBuckets(text)[0]];
  const seed = Array.from(text).reduce((sum, char) => sum + (char.codePointAt(0) ?? 0), 0);
  const color = idea ? ideaCategory(idea.categoryId).color : tints[seed % tints.length];
  const initial = Array.from(text.trim())[0]?.toUpperCase();
  return (
    <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-[15px] text-[24px] leading-none"
      style={{ backgroundColor: color + '24' }}>
      {symbol ?? <span className="text-lg font-bold text-foreground/75">{initial || '🌱'}</span>}
    </span>
  );
}
