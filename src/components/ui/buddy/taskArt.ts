import { HABIT_IDEAS, ideaCategory, type IdeaCategoryId } from '@/lib/habits/ideaLibrary';
import { SUGGEST_BUCKETS } from '../quick-add/utils';

export const frogLooks = ['fly', 'shades', 'sprout', 'wizard', 'bubble', 'party', 'detective', 'toast'] as const;
export type FrogLook = typeof frogLooks[number];
type Icon = { emoji: string; color: string };
type TaskArt = Icon | { frog: FrogLook; color: string };
const frogTints: Record<FrogLook, IdeaCategoryId> = {
  fly: 'move', shades: 'home', sprout: 'easy', wizard: 'learn',
  bubble: 'people', party: 'unplug', detective: 'move', toast: 'selfcare',
};

// Keep Hebrew letters, strip vowel points, and treat punctuation as a word boundary.
const words = new RegExp('[\\p{L}\\p{N}]+', 'gu');
const tokens = (text: string) => text.normalize('NFKC').toLowerCase()
  .replace(/[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/g, '')
  .match(words) ?? [];

// Keep skin tones, flags and joined emoji together when a title contains its own icon.
const pictograph = '\\p{Extended_Pictographic}\\uFE0F?\\p{Emoji_Modifier}?';
const emoji = new RegExp('\\p{Regional_Indicator}{2}|' + pictograph + '(?:\\u200D' + pictograph + ')*', 'u');
const ideas = new Map(HABIT_IDEAS.map(idea => [tokens(idea.text).join(' '), idea]));

const buckets: Record<string, [string, IdeaCategoryId]> = {
  fitness: ['💪', 'move'], mindfulness: ['🌿', 'calm'], relationships: ['💬', 'people'],
  cooking: ['🥗', 'food'], home: ['🏡', 'home'], learning: ['📚', 'learn'],
  creativity: ['🎨', 'learn'], hobbies: ['🎸', 'learn'], productivity: ['🎯', 'focus'],
};

// Match specific subjects before general verbs. For equally good matches, the
// first activity in the title wins, regardless of its position in this list.
type Rule = [string, IdeaCategoryId, string];
const activities: Rule[] = [
  ['🎾', 'move', 'tennis|play tennis|טניס|לשחק טניס'],
  ['🏓', 'move', 'table tennis|ping pong|טניס שולחן|פינג פונג'],
  ['⚽', 'move', 'football|soccer|כדורגל'],
  ['🏀', 'move', 'basketball|כדורסל'],
  ['🏊', 'move', 'swim|swimming|pool|שחייה|שחיה|לשחות|בריכה'],
  ['🚴', 'move', 'bike|biking|cycling|bicycle|אופניים|אופנים|רכיבה'],
  ['🏃', 'move', 'run|running|jog|jogging|ריצה|לרוץ'],
  ['🛍️', 'home', 'run errands|errands|סידורים'],
  ['👟', 'move', 'walk|walks|walking|steps|hike|hiking|workout clothes|הליכה|צעדים|טיול'],
  ['🏋️', 'move', 'gym|workout|work out|workouts|weights|lifting|strength|חדר כושר|אימון|להתאמן|משקולות'],
  ['🌬️', 'calm', 'breath|breaths|breathe|breathing|נשימה|נשימות|לנשום'],
  ['🧘', 'calm', 'meditate|meditation|yoga|stretch|stretching|pilates|יוגה|מדיטציה|מתיחות|פילאטיס'],
  ['🐕', 'home', 'dog|puppy|walk dog|dog walk|כלב|כלבה|להוציא כלב'],
  ['🐈', 'home', 'cat|kitten|חתול|חתולה'],
  ['🪴', 'home', 'plants|flowers|garden|water plants|להשקות|צמחים|עציצים|פרחים|גינה'],
  ['🧺', 'home', 'laundry|washing machine|fold clothes|כביסה|כביסות|לכבס'],
  ['🧽', 'home', 'dishes|dishwasher|wash dishes|לשטוף כלים|כלים|מדיח'],
  ['🗑️', 'home', 'trash|garbage|recycling|זבל|אשפה|מחזור'],
  ['🧹', 'home', 'sweep|mop|tidy|vacuum|לנקות|לסדר|ניקיון|לשטוף רצפה'],
  ['🛠️', 'home', 'fix|repair|assemble|לתקן|תיקון|להרכיב|לבנות סוכה'],
  ['🛒', 'home', 'groceries|shopping|supermarket|grocery|קניות|סופר|מכולת'],
  ['🥛', 'food', 'milk|חלב'],
  ['💧', 'food', 'hydrate|hydration|drink water|מים|לשתות מים'],
  ['☕', 'food', 'coffee|espresso|tea|קפה|תה'],
  ['🍳', 'food', 'breakfast|cook|cooking|לבשל|בישול|ארוחת בוקר'],
  ['🍽️', 'food', 'lunch|dinner|restaurant|ארוחת ערב|ארוחת צהריים|מסעדה'],
  ['🎂', 'people', 'birthday|birthday party|יום הולדת|יומולדת'],
  ['🎁', 'people', 'gift|presents|מתנה|מתנות'],
  ['🦷', 'selfcare', 'dentist|dental|floss|flossing|רופא שיניים|שיננית|חוט דנטלי'],
  ['🪥', 'selfcare', 'brush teeth|toothbrush|לצחצח שיניים|צחצוח שיניים'],
  ['💊', 'selfcare', 'meds|medicine|medication|pills|vitamins|pharmacy|תרופות|תרופה|כדורים|ויטמינים|בית מרקחת'],
  ['🩺', 'selfcare', 'doctor|clinic|checkup|רופא|רופאה|מרפאה|בדיקה|בדיקות'],
  ['🚿', 'selfcare', 'shower|bath|מקלחת|להתקלח'],
  ['💇', 'selfcare', 'haircut|barber|תספורת|להסתפר|מספרה'],
  ['🌙', 'sleep', 'bedtime|sleep|sleeping|nap|לישון|שינה|לנמנם'],
  ['🙏', 'calm', 'gratitude|grateful|pray|prayer|תפילה|להתפלל|הכרת תודה'],
  ['📵', 'focus', 'phone face|phone away|put phone|silence phone|להשתיק טלפון'],
  ['🔌', 'sleep', 'charge phone|להטעין טלפון'],
  ['🎯', 'focus', 'must do|priority|priorities'],
  ['📞', 'people', 'call|phone call|facetime|להתקשר|טלפון|שיחת טלפון'],
  ['💬', 'people', 'text|message|whatsapp|הודעה|הודעות|וואטסאפ|לסמס'],
  ['👋', 'people', 'visit friends|visit family|hang out|לבקר חברים|לבקר משפחה|לפגוש חברים'],
  ['🤝', 'people', 'meeting|meetings|interview|קבלת קהל|פגישה|פגישות|ראיון'],
  ['📅', 'focus', 'appointment|calendar|לקבוע תור|תור|לוח שנה'],
  ['📧', 'focus', 'email|emails|inbox|e mail|מייל|מיילים|דואר אלקטרוני'],
  ['📊', 'focus', 'report|presentation|slides|spreadsheet|מצגת|דוח|אקסל'],
  ['💻', 'focus', 'code|coding|programming|debug|deploy|computer|מחשב|קוד|לתכנת|תכנות'],
  ['⏱️', 'focus', 'focus|pomodoro|להתרכז|פוקוס'],
  ['💳', 'money', 'pay|bills|invoice|rent|לשלם|תשלום|חשבונות|שכר דירה'],
  ['🏦', 'money', 'bank|budget|savings|בנק|תקציב|חיסכון'],
  ['📖', 'learn', 'read book|books|pages|chapter|ספר|ספרים|עמודים|פרק'],
  ['🎓', 'learn', 'study|studying|exam|homework|school|ללמוד|לימודים|מבחן|שיעורי בית|בית ספר'],
  ['📝', 'learn', 'journal|journaling|notes|יומן|סיכום'],
  ['🎬', 'learn', 'cinema|film|movie|movies|קולנוע|סרט|סרטים'],
  ['🎸', 'learn', 'guitar|גיטרה'],
  ['🎹', 'learn', 'piano|פסנתר'],
  ['🎵', 'learn', 'song|music|מוזיקה|מוסיקה|לנגן'],
  ['🎧', 'learn', 'podcast|audiobook|פודקאסט'],
  ['🎨', 'learn', 'draw|drawing|paint|painting|לצייר|ציור'],
  ['🎮', 'learn', 'gaming|video games|playstation|משחק מחשב'],
  ['✈️', 'easy', 'flight|flights|airport|fly to|טיסה|לטוס|שדה תעופה'],
  ['🏨', 'easy', 'hotel|hotel room|מלון'],
  ['🚆', 'easy', 'train station|catch train|רכבת'],
  ['🚗', 'easy', 'car|drive|driving|אוטו|מכונית|רכב|לנהוג'],
];

const verbs: Rule[] = [
  ['🤝', 'people', 'meet|meeting up|להיפגש|להפגש|לפגוש|לבקר|חברים|חברות|משפחה|אמא|אבא'],
  ['👟', 'move', 'לטייל'],
  ['🛒', 'home', 'buy|shop|לקנות'],
  ['📖', 'learn', 'read|reading|book|לקרוא|קריאה'],
  ['💧', 'food', 'water|לשתות'],
  ['✍️', 'learn', 'write|writing|לכתוב|כתיבה'],
  ['🍽️', 'food', 'eat|meal|לאכול|ארוחה'],
];

type Match = Icon & { priority: number };
const index = new Map<string, Match>();
const articles = new Set(['a', 'an', 'the', 'my', 'your', 'את']);
function add([symbol, category, terms]: Rule, priority: number) {
  const color = ideaCategory(category).color;
  for (const term of terms.split('|')) {
    const key = tokens(term).filter(word => !articles.has(word)).join(' ');
    const score = priority + Number(key.includes(' '));
    if ((index.get(key)?.priority ?? -1) < score) {
      index.set(key, { emoji: symbol, color, priority: score });
    }
  }
}

for (const bucket of SUGGEST_BUCKETS) {
  const icon = buckets[bucket.id];
  if (icon) add([icon[0], icon[1], bucket.textKeywords.join('|')], 0);
}
add(['👟', 'move', 'ללכת'], 0);
for (const rule of verbs) add(rule, 2);
for (const rule of activities) add(rule, 4);

function wordForms(word: string): string[] {
  const forms = [word];
  if (!/^[א-ת]{4,}$/.test(word)) return forms;
  const base = word.replace(/^ו/, '');
  if (base !== word) forms.push(base);
  if (/^[בלמהכ][א-ת]{3,}$/.test(base)) forms.push(base.slice(1));
  return forms;
}

function bestMatch(title: string[]) {
  let best: Match | undefined;
  let previous: string[] = [];
  for (const word of title) {
    if (articles.has(word)) continue;
    // Try the literal Hebrew word first, then attached conjunctions and articles.
    const forms = wordForms(word);
    for (const form of forms) {
      const single = index.get(form);
      if (single && (!best || single.priority > best.priority)) best = single;
      for (const prefix of previous) {
        const pair = index.get(prefix + ' ' + form);
        if (pair && (!best || pair.priority > best.priority)) best = pair;
      }
    }
    previous = forms;
  }
  return best;
}

export function taskArt(text: string): TaskArt {
  const explicit = text.match(emoji)?.[0];
  if (explicit) return { emoji: explicit, color: '#0ea5e9' };
  const title = tokens(text);
  const key = title.join(' ');
  const idea = ideas.get(key);
  if (idea) return { emoji: idea.emoji, color: ideaCategory(idea.categoryId).color };
  const match = bestMatch(title);
  if (match) return match;

  // A deterministic choice across lists, drag previews and reloads.
  const identity = key || text.trim();
  let hash = 0;
  for (let i = 0; i < identity.length; i++) hash = (Math.imul(hash, 31) + identity.charCodeAt(i)) >>> 0;
  const frog = frogLooks[hash % frogLooks.length];
  return { frog, color: ideaCategory(frogTints[frog]).color };
}
