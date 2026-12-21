import { HABIT_IDEAS, ideaCategory, type IdeaCategoryId } from '@/lib/habits/ideaLibrary';
import { SUGGEST_BUCKETS } from '../quick-add/utils';

export const frogLooks = [
  'fly', 'shades', 'sprout', 'wizard', 'bubble', 'party',
  'detective', 'toast', 'crown', 'daisy', 'love', 'headphones',
  'duck', 'moon', 'chef', 'pirate', 'cherry', 'scarf',
  'honey', 'cloud', 'bow', 'sailor', 'star', 'strawberry',
  'bunny', 'mushroom', 'cocoa', 'ninja', 'lemon', 'rainbow',
  'cap', 'chick', 'pearl', 'panda', 'butterfly', 'twins',
] as const;
export type FrogLook = typeof frogLooks[number];
type Icon = { emoji: string; color: string };
type TaskArt = Icon | { frog: FrogLook; color: string };
const frogTints: Record<FrogLook, IdeaCategoryId> = {
  fly: 'move', shades: 'home', sprout: 'easy', wizard: 'learn',
  bubble: 'people', party: 'unplug', detective: 'move', toast: 'selfcare',
  crown: 'food', daisy: 'people', love: 'people', headphones: 'learn',
  duck: 'selfcare', moon: 'sleep', chef: 'move', pirate: 'unplug', cherry: 'people', scarf: 'selfcare',
  honey: 'move', cloud: 'selfcare', bow: 'people', sailor: 'selfcare', star: 'sleep', strawberry: 'people',
  bunny: 'people', mushroom: 'move', cocoa: 'home', ninja: 'sleep', lemon: 'food', rainbow: 'learn',
  cap: 'selfcare', chick: 'food', pearl: 'calm', panda: 'home', butterfly: 'learn', twins: 'easy',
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
  ['🏊', 'move', 'swim|swimming|swimming pool|pool laps|שחייה|שחיה|לשחות|בריכה'],
  ['🚴', 'move', 'bike|biking|cycling|bicycle|אופניים|אופנים|רכיבה'],
  ['🏃', 'move', 'run|running|jog|jogging|ריצה|לרוץ'],
  ['🛍️', 'home', 'run errands|errands|סידורים'],
  ['👟', 'move', 'walk|walks|walking|hike|hiking|workout clothes|running shoes|הליכה|צעדים|טיול|נעלי ריצה'],
  ['🏋️', 'move', 'gym|workout|work out|workouts|weights|lifting|strength|חדר כושר|אימון|להתאמן|משקולות'],
  ['🌬️', 'calm', 'breath|breaths|breathe|breathing|נשימה|נשימות|לנשום'],
  ['🧘', 'calm', 'meditate|meditation|yoga|stretch|stretching|pilates|יוגה|מדיטציה|מתיחות|פילאטיס'],
  ['🐕', 'home', 'dog|puppy|walk dog|dog walk|כלב|כלבה|להוציא כלב'],
  ['🐈', 'home', 'cat|kitten|חתול|חתולה'],
  ['🪴', 'home', 'plants|flowers|garden|water plants|להשקות|צמחים|עציצים|פרחים|גינה'],
  ['🧺', 'home', 'laundry|washing machine|fold clothes|כביסה|כביסות|לכבס'],
  ['🧽', 'home', 'dishes|dishwasher|wash dishes|לשטוף כלים|שטיפת כלים|לעשות כלים|מדיח'],
  ['🗑️', 'home', 'trash|garbage|recycling|זבל|אשפה|מיחזור|פח מחזור'],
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
  ['🩺', 'selfcare', 'doctor|clinic|checkup|רופא|רופאה|מרפאה|בדיקה רפואית|בדיקות רפואיות'],
  ['🚿', 'selfcare', 'shower|bath|מקלחת|להתקלח'],
  ['💇', 'selfcare', 'haircut|barber|תספורת|להסתפר|מספרה'],
  ['🌙', 'sleep', 'bedtime|sleep|sleeping|nap|go to bed|לישון|שינה|לנמנם'],
  ['🙏', 'calm', 'gratitude|grateful|pray|prayer|תפילה|להתפלל|הכרת תודה'],
  ['📵', 'focus', 'phone face|phone away|put phone|silence phone|להשתיק טלפון'],
  ['🔌', 'sleep', 'charge phone|להטעין טלפון'],
  ['🎯', 'focus', 'must do|priority|priorities'],
  ['📞', 'people', 'call|phone call|facetime|להתקשר|טלפון|שיחת טלפון'],
  ['💬', 'people', 'text|message|whatsapp|הודעה|הודעות|וואטסאפ|לסמס'],
  ['👋', 'people', 'visit friends|visit family|hang out|לבקר חברים|לבקר משפחה|לפגוש חברים'],
  ['🤝', 'people', 'meeting|meetings|interview|קבלת קהל|פגישה|פגישות|ראיון'],
  ['📅', 'focus', 'appointment|calendar|תור|יומן פגישות|לוח שנה'],
  ['📧', 'focus', 'email|emails|inbox|e mail|מייל|מיילים|דואר אלקטרוני'],
  ['📊', 'focus', 'report|presentation|slides|spreadsheet|מצגת|דוח|אקסל'],
  ['💻', 'focus', 'code|coding|programming|debug|deploy|computer|מחשב|קוד|לתכנת|תכנות'],
  ['⏱️', 'focus', 'focus|pomodoro|להתרכז|פוקוס'],
  ['💳', 'money', 'pay|bills|invoice|rent|לשלם|תשלום|חשבונות|שכר דירה'],
  ['🏦', 'money', 'bank|budget|savings|בנק|תקציב|חיסכון'],
  ['📖', 'learn', 'read book|reading book|book club|book review|books|pages|chapter|ספר|ספרים|עמודים|פרק'],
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
  ['🚆', 'easy', 'train station|catch train|train to|train from|by train|רכבת'],
  ['🚗', 'easy', 'car|drive|driving|commute|אוטו|מכונית|רכב|לנהוג|לנסוע|נסיעה'],
  ['🚌', 'easy', 'bus|אוטובוס|הסעה'],
  ['🚕', 'easy', 'taxi|uber|cab ride|מונית'],
  ['🧳', 'easy', 'suitcase|luggage|pack bags|passport|מזוודה|מזוודות|לארוז|דרכון'],
  ['⛽', 'easy', 'gas station|refuel|fill up tank|דלק|לתדלק|תדלוק'],
  ['📦', 'home', 'parcel|package|delivery|shipment|חבילה|חבילות|משלוח|משלוחים'],
  ['📬', 'home', 'post office|mailbox|דואר|תיבת דואר'],
  ['🛏️', 'home', 'make bed|bed sheets|change sheets|להחליף מצעים|לסדר מיטה|מצעים'],
  ['🧼', 'selfcare', 'wash face|wash hands|לשטוף פנים|לשטוף ידיים|לשטוף ידים'],
  ['🧴', 'selfcare', 'skincare|skin care|sunscreen|קרם הגנה|טיפוח'],
  ['🩸', 'selfcare', 'blood test|blood tests|blood work|blood donation|בדיקות דם|בדיקת דם|לתרום דם'],
  ['👓', 'selfcare', 'eye exam|eye test|glasses|בדיקת ראייה|משקפיים'],
  ['⏰', 'sleep', 'alarm|wake up|להתעורר|שעון מעורר|השכמה'],
  ['🚰', 'food', 'water bottle|בקבוק מים'],
  ['🍲', 'food', 'soup|מרק|תבשיל'],
  ['🥗', 'food', 'salad|סלט|ירקות'],
  ['🍎', 'food', 'fruit|apple|תפוח|פירות'],
  ['🥪', 'food', 'sandwich|sandwiches|כריך|כריכים|סנדוויץ'],
  ['🍕', 'food', 'pizza|פיצה'],
  ['🍞', 'food', 'bread|sourdough|לחם|חלות'],
  ['🧁', 'food', 'cake|bake|baking|עוגה|עוגיות|לאפות|אפייה'],
  ['🎧', 'learn', 'headphones|earbuds|אוזניות'],
  ['📸', 'learn', 'photo|photos|camera|photography|לצלם|תמונה|תמונות|מצלמה'],
  ['🎬', 'learn', 'video|edit video|סרטון|סרטונים|סדרה|נטפליקס'],
  ['📚', 'learn', 'library|library books|ספריה|ספרייה'],
  ['📰', 'learn', 'article|newspaper|מאמר|כתבה|עיתון'],
  ['🗣️', 'learn', 'language|english|spanish|duolingo|אנגלית|ספרדית|צרפתית'],
  ['🧩', 'learn', 'puzzle|פאזל'],
  ['♟️', 'learn', 'chess|שחמט'],
  ['💃', 'move', 'dance|dancing|לרקוד|ריקוד'],
  ['💪', 'move', 'push ups|pull ups|שכיבות סמיכה|כפיפות בטן'],
  ['🦵', 'move', 'squats|סקוואטים'],
  ['🏅', 'move', 'race|marathon|מרתון|מרוץ|תחרות'],
  ['🔕', 'unplug', 'do not disturb|mute notifications|turn off notifications|לכבות התראות|נא לא להפריע'],
  ['📵', 'unplug', 'no phone|no screens|בלי טלפון|בלי מסכים|ללא מסכים'],
  ['🧾', 'money', 'receipt|receipts|taxes|tax return|קבלה|קבלות|חשבונית|חשבוניות|מס הכנסה'],
  ['📋', 'focus', 'to do list|todo list|checklist|רשימת משימות|לתכנן|תכנון'],
  ['📄', 'focus', 'resume|cv|document|documents|contract|קורות חיים|חוזה|מסמכים|טפסים'],
  ['💻', 'focus', 'website|software|server|bug|bugs|pull request|unit tests|אתר|תוכנה|באג|באגים|שרת|בדיקות תוכנה'],
  ['🎥', 'people', 'zoom|video call|וידאו|זום|שיחת וידאו'],
  ['🤗', 'people', 'hug|חיבוק|לחבק'],
  ['🗓️', 'focus', 'next steps|action steps|צעדים הבאים'],
  ['🛠️', 'home', 'ארגז כלים|כלי עבודה|סידור כלים'],
  ['🛋️', 'home', 'coffee table|שולחן קפה'],
  ['🚰', 'home', 'water filter|water heater|מסנן מים|דוד שמש'],
  ['🔑', 'home', 'house keys|car keys|מפתחות|מפתח לבית'],
  ['💳', 'money', 'water bill|phone bill|electricity bill|חשבון מים|חשבון חשמל'],
  ['📵', 'unplug', 'without phone|without screens|בלי מסך|ללא טלפון'],
  ['🙏', 'people', 'thank|say thanks|להודות|להגיד תודה'],
];

const verbs: Rule[] = [
  ['🤝', 'people', 'meet|meeting up|להיפגש|להפגש|לפגוש|לבקר|חברים|חברות|משפחה|אמא|אבא'],
  ['👟', 'move', 'לטייל'],
  ['🛒', 'home', 'buy|shop|לקנות'],
  ['📖', 'learn', 'read|reading|לקרוא|קריאה'],
  ['📅', 'focus', 'book|booking|schedule|reserve|לקבוע תור'],
  ['💧', 'food', 'water|לשתות'],
  ['✍️', 'learn', 'write|writing|לכתוב|כתיבה'],
  ['🍽️', 'food', 'eat|meal|לאכול|ארוחה'],
];

type Match = Icon & { priority: number };
type Phrase = { next: Map<string, Phrase>; match?: Match };
const index: Phrase = { next: new Map() };
const articles = new Set(['a', 'an', 'the', 'my', 'your', 'our', 'את']);
function add([symbol, category, terms]: Rule, priority: number) {
  const color = ideaCategory(category).color;
  for (const term of terms.split('|')) {
    const parts = tokens(term).filter(word => !articles.has(word));
    if (!parts.length) continue;
    let node = index;
    for (const part of parts) {
      const child: Phrase = node.next.get(part) ?? { next: new Map() };
      node.next.set(part, child);
      node = child;
    }
    const score = priority + Math.min(2, parts.length - 1);
    if ((node.match?.priority ?? -1) < score) node.match = { emoji: symbol, color, priority: score };
  }
}

for (const bucket of SUGGEST_BUCKETS) {
  const icon = buckets[bucket.id];
  if (icon) add([icon[0], icon[1], bucket.textKeywords.join('|')], 0);
}
add(['👟', 'move', 'ללכת'], 0);
for (const rule of verbs) add(rule, 2);
for (const rule of activities) add(rule, 4);

// Match the action to a nearby object, even with quantities, possessives or
// adjectives between them ("run all the failing tests", "לשטוף את כל הכלים").
type Intent = [string, IdeaCategoryId, string, string];
const intents: Intent[] = [
  ['🤝', 'people', 'run|lead|host|לנהל|לקיים', 'meeting|workshop|פגישה|ישיבה|סדנה'],
  ['🧽', 'home', 'run|start|empty|להפעיל|לרוקן', 'dishwasher|מדיח'],
  ['🧺', 'home', 'run|start|fold|לתלות|לקפל', 'laundry|washer|כביסה'],
  ['💬', 'people', 'send|write|reply|לשלוח|לכתוב|לענות', 'text|message|whatsapp|הודעה|הודעות|וואטסאפ'],
  ['🎟️', 'easy', 'buy|book|order|לקנות|להזמין', 'tickets|כרטיסים'],
  ['💻', 'focus', 'train|training|לאמן', 'model|models|classifier|מודל'],
  ['✈️', 'easy', 'book|booking|catch|להזמין|הזמנת', 'flight|flights|plane|טיסה|טיסות'],
  ['🏨', 'easy', 'book|booking|reserve|להזמין|הזמנת', 'room|hotel|מלון'],
  ['📖', 'learn', 'buy|borrow|return|finish|לקנות|להחזיר|לשאול', 'book|books|ספר|ספרים'],
  ['📱', 'focus', 'buy|repair|fix|לקנות|לתקן', 'phone|iphone|טלפון|אייפון'],
  ['🏃', 'move', 'run|running|לרוץ|ריצה', 'km|kilometers|miles|minutes|דקות|קילומטרים'],
  ['💻', 'focus', 'run|running|execute|deploy|debug|fix|להריץ|הרצת|להפעיל|לתקן', 'test|tests|script|scripts|build|server|app|code|pipeline|bug|npm|python|query|backup|בדיקה|בדיקות|טסטים|סקריפט|קוד|שרת|באג|אפליקציה|גיבוי'],
  ['🛍️', 'home', 'run|running', 'errands'],
  ['👟', 'move', 'running|walking', 'shoes|sneakers'],
  ['🚆', 'easy', 'catch|miss|take|board|book|morning|evening|next|last', 'train'],
  ['🚆', 'easy', 'train', 'tickets|ticket|station'],
  ['🏋️', 'move', 'train|training', 'gym|legs|strength|weights'],
  ['🍽️', 'food', 'book|reserve|booking|להזמין|לשריין|הזמנת', 'table|restaurant|dinner|שולחן|מסעדה'],
  ['🦷', 'selfcare', 'book|schedule|appointment|לקבוע|תור', 'dentist|dental|שיניים|שיננית'],
  ['🪥', 'selfcare', 'brush|brushing|לצחצח|צחצוח', 'teeth|שיניים'],
  ['🪴', 'home', 'water|watering|להשקות', 'plant|plants|flowers|garden|herbs|seedlings|צמחים|פרחים|עציצים|גינה'],
  ['💧', 'food', 'drink|drinking|לשתות|שתיית', 'water|מים'],
  ['🐕', 'home', 'walk|walking|feed|לטייל|לצאת|להוציא|להאכיל|טיול', 'dog|dogs|puppy|כלב|כלבה|כלבים'],
  ['🧽', 'home', 'wash|do|לשטוף|שטיפת', 'dishes|כלים|צלחות'],
  ['🚗', 'easy', 'wash|clean|fix|repair|לשטוף|לנקות|לתקן|שטיפת', 'car|רכב|אוטו|מכונית'],
  ['📧', 'focus', 'write|send|check|read|answer|reply|clear|לכתוב|לשלוח|לבדוק|לענות|לקרוא|לסדר', 'mail|email|emails|inbox|מייל|מיילים|אימייל'],
  ['📊', 'focus', 'write|draft|prepare|finish|review|להכין|לכתוב|לסיים', 'presentation|slides|report|דוח|מצגת'],
  ['📖', 'learn', 'read|reading|לקרוא|קריאת', 'book|books|pages|chapter|ספר|ספרים|עמודים|פרק'],
  ['💳', 'money', 'pay|לשלם|תשלום', 'rent|bill|bills|invoice|taxes|fees|חשבון|חשבונות|שכירות|ארנונה|חשמל|מסים'],
  ['🏦', 'money', 'work|plan|review|לסדר|לתכנן|לבדוק', 'budget|finances|תקציב|חסכונות'],
  ['🔌', 'sleep', 'charge|plug|להטעין|לחבר', 'phone|mobile|טלפון|נייד|פלאפון'],
  ['🎁', 'people', 'buy|pick|wrap|לקנות|לבחור|לעטוף', 'present|gift|מתנה|מתנות'],
];
const byAction = new Map<string, { objects: Set<string>; match: Match }[]>();
for (const [symbol, category, actions, objects] of intents) {
  const intent = { objects: new Set(objects.split('|')), match: { emoji: symbol, color: ideaCategory(category).color, priority: 8 } };
  for (const action of actions.split('|')) {
    const group = byAction.get(action) ?? [];
    group.push(intent);
    byAction.set(action, group);
  }
}

// Don't strip a prefix from a different word that happens to end in a noun.
const literal = new Set(['מספר', 'מספרים', 'לספר', 'ספרתי', 'מחשב', 'מחשבים']);
function wordForms(word: string): string[] {
  const forms = [word];
  if (!/^[א-ת]{4,}$/.test(word)) return forms;
  const base = word.replace(/^ו/, '');
  if (base !== word) forms.push(base);
  if (literal.has(base)) return forms;
  const stem = base.replace(/^[בלמ](?=[א-ת]{3})/, '');
  if (stem !== base) forms.push(stem);
  if (/^ה[א-ת]{3,}$/.test(stem)) forms.push(stem.slice(1));
  return forms;
}

function phraseAt(words: string[][], start: number, node = index): Match | undefined {
  let best = node.match;
  if (node.next.size && start < words.length) {
    for (const form of words[start]) {
      const child = node.next.get(form);
      if (!child) continue;
      const match = phraseAt(words, start + 1, child);
      if (match && (!best || match.priority > best.priority)) best = match;
    }
  }
  return best;
}

const contact = new Set(['call', 'text', 'email', 'message', 'להתקשר', 'לסמס']);
function bestMatch(title: string[]) {
  const words = title.filter(word => !articles.has(word)).map(wordForms);
  let best: Match | undefined;
  for (let i = 0; i < words.length; i++) {
    const phrase = phraseAt(words, i);
    for (const action of words[i]) {
      const choices = byAction.get(action);
      if (!choices) continue;
      for (let j = i + 1; j < Math.min(words.length, i + 6); j++) {
        const intent = choices.find(({ objects }) => words[j].some(form => objects.has(form)));
        if (intent) return intent.match;
      }
    }
    if (!phrase) continue;
    // A recipient or a topic is secondary to an explicit communication action.
    if (contact.has(words[i][0]) && (!best || best.priority < 4)) return phrase;
    if (!best || phrase.priority > best.priority) best = phrase;
  }
  return best;
}

// Resolve the main clause first. A workout can be the task, a subject of a
// presentation, or just a time reference. Never borrow an icon from a negated task.
function mainAction(key: string) {
  const request = key.replace(/^(?:don t forget to|do not forget to|remember to|remind me to|לא לשכוח|תזכיר לי|צריך|אני רוצה) /, '');
  if (!request) return;
  const clauses = request.split(/ (?:and then|then|and|ואז|ואחר כך|ולאחר מכן|אחר כך|אלא|but instead) | (?=ול[א-ת]{3,} )/);
  for (const clause of clauses) {
    if (/^(?:turn on |enable )?do not disturb\b/.test(clause)) return bestMatch(clause.split(' '));
    if (/^(?:no|without|בלי|ללא) (?:phone|screens|מסך|מסכים|טלפון)/.test(clause)) return bestMatch(clause.split(' ').slice(0, 2));
    if (/^(?:don t|do not|not|avoid|skip|without|לא|בלי|ללא|להימנע) /.test(clause)) continue;
    const [action] = clause.split(/ (?:about|regarding|instead of|rather than|without|but not|not|על הנושא|בנושא|לגבי|במקום|ללא|בלי|ולא) /);
    const [timed] = action.split(/ (?:before|after|during|while|until|לפני|אחרי|לאחר|בזמן|תוך כדי) /);
    const main = timed.replace(/^(?:after|before|during|אחרי|לפני|לאחר) (?:(?:the|my) )?\S+ /, '');
    const [subject, topic] = main.split(' על ');
    const primary = bestMatch(subject.split(' '));
    if (primary) return primary;
    if (topic) return bestMatch(topic.split(' '));
  }
}

export function taskArt(text: string): TaskArt {
  const explicit = text.match(emoji)?.[0];
  if (explicit) return { emoji: explicit, color: '#0ea5e9' };
  const title = tokens(text);
  const key = title.join(' ');
  const idea = ideas.get(key);
  if (idea) return { emoji: idea.emoji, color: ideaCategory(idea.categoryId).color };
  const match = mainAction(key);
  if (match) return { emoji: match.emoji, color: match.color };

  // A deterministic choice across lists, drag previews and reloads.
  const identity = key || text.trim();
  let hash = 0;
  for (let i = 0; i < identity.length; i++) hash = (Math.imul(hash, 31) + identity.charCodeAt(i)) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b) >>> 0;
  const frog = frogLooks[hash % frogLooks.length];
  return { frog, color: ideaCategory(frogTints[frog]).color };
}
