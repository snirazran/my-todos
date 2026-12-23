import { goalQuestion, type GoalQuestion } from '@/lib/goalQuestions';
import type { Reminder } from '@/lib/chatReminder';
import { repeatRules, type RepeatKey } from '@/lib/chatRepeat';
import { editTarget, fitTitle, leadTime, normalizeReminderRequest, removeReminder, taskPhrase } from './natural';
import {
  matchSuggestionBuckets,
  ymdLocal,
  NTH_LABELS,
  ordinal,
} from '@/components/ui/quick-add/utils';
import { cleanBulkTaskLine } from '@/components/ui/quick-add/bulkTasks';
import {
  HABIT_IDEAS,
  ideasForAreas,
  ideasForMoment,
  starterGoals,
  momentForHour,
  normalizeIdeaText,
  type HabitIdea,
  type IdeaCategoryId,
} from '@/lib/habits/ideaLibrary';
import {
  daily,
  parseWhen,
  deviceWeekend,
  suggestedDays,
  weekdays,
  workdays,
  type Every,
  type Half,
  type When,
} from './when';
import { cleanTitle, clearTasks } from './clear';
import { unsupportedBy } from './verify';
import { cap, unwrap, verbLed, wordCount, type Wrapped } from './phrases';
import {
  friendLabel,
  findFriend,
  friendLabels,
  guest,
  inviteRequest,
  matchFriends,
  mentioned,
  nameIn,
  trailingInvite,
  type ChatFriend,
  type Invite,
} from './invite';

import type { Command } from './commands';

export { daily, deviceWeekend, weekdays, workdays };
export type { ChatFriend, Invite };

export type Goal = {
  id?: string;
  tagId?: string;
  reminder?: boolean | Reminder;
  notes?: string;
  sectionId?: string;
  title: string;
  date: string;
  time: string;
  days: number[];
  every?: Every;
  tag: string;
  emoji: string;
  done: boolean;
};

export type Turn = {
  batchId?: string;
  at: number;
  text: string;
  reply?: string;
  goals: Goal[];
  command?: Command;
  proposal?: boolean;
  clarification?: string;
  pending?: string;
  pendingOffset?: Reminder;
  reviewSchedule?: boolean;
  ambiguousHours?: number[];
  timeQuestion?: { title: string; time: string };
  offsetChoice?: string;
  tooMany?: boolean;
  needs?: 'half' | 'time' | 'title';
  askingAbout?: 'workout' | 'step' | 'reminder' | 'which';
  updated?: boolean;
  previous?: Goal;
  choices?: string[];
  topic?: IdeaCategoryId;
  offered?: string[];
  unsure?: boolean;
  wish?: string;
  picks?: number[];
  invite?: Invite;
  certain?: boolean;
};

export type FrogAnswer = {
  action: 'add' | 'suggest' | 'reply' | 'update' | 'clarify';
  question?: GoalQuestion;
  reply: string;
  goals: {
    title: string;
    date: string;
    time: string;
    days: number[];
    times?: number;
    emoji?: string;
    reminder: Reminder | 'none' | 'keep';
    notes?: string;
    repeat?: RepeatKey | 'none';
    invite?: string;
  }[];
};

export type ChatFacts = {
  tasks?: { text: string; completed: boolean }[];
  now?: Date;
  literal?: boolean;
  weekend?: number[];
  friends?: ChatFriend[];
  bonus?: number;
  areaIdeas?: IdeaCategoryId[];
};

const tags: Record<string, [string, string]> = {
  fitness: ['Movement', '🏃'],
  mindfulness: ['Calm', '🌿'],
  relationships: ['People', '💬'],
  cooking: ['Food', '🥗'],
  home: ['Home', '🏡'],
  learning: ['Learn', '📖'],
  creativity: ['Create', '🎨'],
  hobbies: ['Hobbies', '🎸'],
  productivity: ['Focus', '🎯'],
};

const running =
  /\b(?:running|run|jogging|jog)\b(?!\s+(?:errands|a meeting|tests|the dishwasher))|לרוץ|ריצה/i;
const workout =
  /\b(?:work\s*out(?:s)?|working out|exercis(?:e|ing)|fitness|get (?:in shape|fit))\b|\btrain(?:ing)?\b(?!\s+(?:my|the|a|an|our|your|his|her|their|tickets?|station|ride|schedule|to)\b)|להתאמן|כושר|אימונים/i;
function classify(text: string): [string, string] {
  if (running.test(text)) return ['Movement', '🏃'];
  if (/milk|groceries|חלב|קניות/i.test(text)) return ['Shopping', '🛒'];
  if (/water|מים/i.test(text)) return ['Self-care', '💧'];
  if (/gym|כושר|אימון|הליכה/i.test(text) || workout.test(text))
    return ['Movement', '🏋️'];
  if (/read|לקרוא|קריאה/i.test(text)) return ['Learn', '📖'];
  if (/\beat(?:ing)?\b|protein|לאכול/i.test(text)) return ['Food', '🥗'];
  return tags[matchSuggestionBuckets(text)[0]] ?? ['', '🌱'];
}

const dayTurn = (now: Date) =>
  Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);

export type Suggestion = { text: string; emoji?: string; detail?: string; say?: string };

const subject = (text: string) =>
  normalizeIdeaText(text)
    .split(' ')
    .filter((word) => word.length > 3 && !/^(?:your|with|before|minutes?|take|make|more|time)$/.test(word));

export function ideas(
  areaIdeas: IdeaCategoryId[] = [],
  tasks: { text: string }[] = [],
  now = new Date(),
): Suggestion[] {
  const moment = momentForHour(now.getHours());
  const taken = new Set(tasks.map((task) => normalizeIdeaText(task.text)));
  const added = (text: string) => taken.has(normalizeIdeaText(text));
  const planned = starterGoals(areaIdeas, now.getHours(), dayTurn(now), added);
  const covered = new Set(planned.flatMap((goal) => subject(goal.text)));
  const skip = (idea: HabitIdea) =>
    added(idea.text) || subject(idea.text).some((word) => covered.has(word));
  const picked = ideasForAreas(areaIdeas, moment, dayTurn(now), skip);
  const quick = picked.concat(
    ideasForMoment(moment, (idea) => picked.includes(idea) || skip(idea)),
  );
  return quick.flatMap(({ text, emoji }, i) => [
    ...(planned[i] ? [planned[i]] : []),
    { text, emoji },
  ]);
}

const pad = (n: number) => (n < 10 ? '0' : '') + n;
const emoji = /(?:[\uD800-\uDBFF][\uDC00-\uDFFF]|[\u2190-\u2BFF]|\uFE0F|\u200D)/g;
function plain(text: string) {
  const bare = text.replace(emoji, '').trim();
  if (!bare && /👎/.test(text)) return 'no';
  if (!bare && /👍|👌|✅|🙏|💚|❤/.test(text)) return 'yes';
  return text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(emoji, ' ')
    .replace(/^[\s"“”.,!?…-]+|[\s"“”.,!?…-]+$/g, '')
    .replace(/\s+/g, ' ');
}

const yes =
  /^(?:y|yes|yea|yeah|yep|yup|ya|sure|ok|okay|okey|k|kk|alright|fine|please|yes please|sure thing|of course|definitely|absolutely|do it|add it|add that|add this|add them|add all|go ahead|go for it|sounds good|sounds great|looks good|looks great|perfect|great|good|nice|cool|love it|i like it|let's do it|let's go|why not|that works|works for me|כן|בטח|יאללה|סבבה|אחלה|מעולה|בסדר|טוב|אוקיי|אוקי|ברור|תוסיף|תוסיפי|קדימה|מושלם)$/;
const no =
  /^(?:n|no|nope|nah|no thanks|no thank you|not now|not today|not really|maybe later|later|skip|skip it|pass|never ?mind|nvm|forget it|cancel|don't|no need|i'm good|im good|לא|לא תודה|דלג|עזוב|לא עכשיו|אולי אחר כך|לא משנה|לא צריך)$/;
const filler =
  /^(?:hmm+|um+|uh+|idk|i don'?t know|dunno|not sure|whatever|anything|any|you pick|you choose|you decide|up to you|whenever|doesn'?t matter|no idea|all of them|all|both|either|surprise me|לא יודע|לא יודעת|מה שבא|לא משנה לי|הכל|תבחר|תבחרי)$/;
const greeting =
  /^(?:hi+|hello+|hey+|heya|hiya|yo|sup|good (?:morning|afternoon|evening|night)|morning|gm|gn|היי+|הי|שלום|בוקר טוב|ערב טוב|לילה טוב|אהלן)(?: (?:frog|froggy|there|buddy|friend|you|צפרדע))?$/;
const thanks =
  /^(?:thanks|thank you|thank u|thx|ty|tysm|cheers|תודה)(?: (?:a lot|so much|a bunch|frog|froggy|buddy|again|רבה|לך))?$/;
const laugh = /^(?:lol+|lmao|rofl|ha(?:ha)+h?|he(?:he)+|חח+)$/;
const bye = /^(?:bye+|goodbye|see you|see ya|cya|ttyl|ביי|להתראות)$/;
const finished =
  /^(?:done|did it|finished|completed|all done|i did it|i'm done|im done|עשיתי|סיימתי)$/;
const helpWords =
  /^(?:help|help me|what can you do|what do you do|what can i (?:ask|say|do here|do)|how does this work|how do i use (?:this|you)|commands|עזרה|מה אתה יכול לעשות|מה את יכולה לעשות|איך זה עובד)$/;
const howAreYou =
  /^(?:how are you|how are u|how's it going|how are things|what's up|whats up|how do you feel|you ok|מה שלומך|מה נשמע|מה קורה|מה המצב)(?: (?:frog|froggy|today))?$/;
const whoAreYou =
  /^(?:who are you|what are you|what's your name|whats your name|are you (?:a |an )?(?:real|ai|bot|robot|frog)|מי אתה|מי את|איך קוראים לך)$/;
const fond =
  /^(?:i )?(?:love|like|adore) (?:you|u|this|it)|^(?:you'?re|you are|ur) (?:the best|cute|great|awesome|amazing|sweet|funny|adorable)|^good (?:frog|job|boy|girl)$|^(?:אוהב|אוהבת) אותך|^(?:אתה|את) (?:חמוד|מהמם|הכי)/;
const rude =
  /\b(?:stupid|dumb|useless|idiot|annoying|hate (?:you|this)|you suck|this sucks|shut up|worst)\b|טיפש|מעצבן/;
const joke = /^(?:tell me |say |got )?(?:a |another )?(?:joke|something funny)|^make me laugh|^(?:ספר|תספר) (?:לי )?בדיחה/;
const softUndo =
  /^(?:oops|whoops|scratch that|forget (?:it|that)|delete (?:that|it|this)|remove (?:that|it|this)|cancel (?:that|it|this)|take (?:that|it) back|not that|wrong|wrong one|my bad|mistake|never ?mind|nvm|תמחק את זה|טעות|אופס|לא משנה)$/;
const another =
  /^(?:another(?: one| idea)?|something else|different(?: one| idea)?|other|next|not this(?: one)?|give me another|show me another|one more|try again|more ideas?|עוד אחד|עוד רעיון|משהו אחר|אחר)$/;
const smaller =
  /^(?:smaller|too (?:much|hard|long|big|many)|that's too (?:much|hard|long)|easier|less|shorter|tinier|make it (?:smaller|easier|shorter)|קטן יותר|יותר קל|זה יותר מדי|פחות)$/;
const bigger =
  /^(?:bigger|too (?:easy|small|little|short)|that's too (?:easy|small|short)|harder|longer|make it (?:bigger|harder|longer)|יותר)$/;
const ideaRequest =
  /^(?:(?:can you |could you |please )?(?:give me|got|any|i need|need|have you got|do you have|suggest|show me|tell me|one more|what's)\s+)?(?:an?\s+|some\s+|more\s+|another\s+|any\s+|a new\s+)*(?:ideas?|suggestions?)(?:\s+(?:please|for (?:me|today|now|tonight|this (?:morning|evening))|to do))?$|^suggest(?: something| a habit| a goal)?$|^(?:what (?:can|should|could) i do(?: now| today| next)?|what now|what next|something (?:easy|small|quick|fun|new)|give me something(?: to do)?|i don'?t know what to do|not sure what to do|inspire me|surprise me)$|^(?:רעיון|רעיונות|תן לי רעיון|תני לי רעיון|יש לך רעיון|עוד רעיון|מה לעשות|משהו קל)$/;
const listQuestion =
  /^(?:what(?:'s| is| do i have)?(?: on)?(?: my)? (?:list|plate|tasks?|to-?dos?|goals?|agenda|schedule)(?: (?:today|for today|now|look like))?|what do i have(?: to do)?(?: today| left| now| planned)?|what(?:'s| is) left(?: today)?|what(?:'s| is) (?:on )?(?:for )?today|how many (?:tasks|goals|things)?.*(?:left|today|do i have)|show (?:me )?(?:my )?(?:tasks|list|goals|to-?dos?)|(?:my|list|list my) (?:tasks|list|goals)|מה יש לי(?: היום| לעשות)?|מה נשאר(?: לי)?|כמה משימות.*)$/;
const withoutGreeting = (words: string) => words.replace(/^(?:hey|hi|okay|ok)[,!.]?\s+/, '');
const encouragement = /^(?:i (?:really )?need (?:a little |some )?(?:motivation|encouragement|a pep talk)|(?:can you |could you )?(?:motivate me|hype me up|give me (?:a pep talk|some motivation)))(?: please| today)?$/;
const lowEnergy = /^(?:i (?:don'?t feel like doing anything|can'?t bring myself to do anything|have (?:zero|no) motivation)|no motivation)(?: right now| today)?$/;
const firstQuestion =
  /^(?:what should i (?:do|start with|tackle) (?:first|now|next)|where (?:do|should) i start|what(?:'s| is) (?:first|next)|what first|במה להתחיל|מה קודם)$/;

const moods: [string, RegExp][] = [
  [
    'tired',
    /\b(?:tired|exhausted|sleepy|drained|worn out|burnt out|burned out|low (?:on )?energy|no energy|wiped)\b|עיי[פף]|אין לי כוח|מותש|גמור/i,
  ],
  [
    'stressed',
    /\b(?:stressed|overwhelmed|anxious|swamped|panick?ing|freaking out|too much|so much to do|a lot to do|nervous|worried)\b|לחוץ|לחוצה|מוצף|מוצפת|חרדה|המון דברים|יותר מדי|עמוס|עמוסה/i,
  ],
  [
    'down',
    /\b(?:sad|depressed|lonely|not feeling (?:great|good|well|it)|feel(?:ing)? (?:bad|down|awful|terrible|off|low|meh|blah)|rough day|bad day|unwell)\b|עצוב|עצובה|בדיכאון|לא מרגיש טוב|לא מרגישה טוב|יום קשה/i,
  ],
  [
    'stuck',
    /\b(?:lazy|unmotivated|no motivation|procrastinat\w*|can['’]?t focus|distracted|stuck|bored|can['’]?t get started|don['’]?t feel like)\b|משעמם|עצלן|עצלנית|אין לי חשק|דוחה/i,
  ],
];
const moodFrame =
  /^(?:(?:ugh|omg|honestly|man|wow|so|just|really|today)[,!]?\s+)*(?:i(?:['’]?m| am)|im|i feel|feeling|i(?:['’]ve| have)|i keep|i can['’]?t|not feeling|kinda|kind of|a bit|so|too|very|really|אני|אין לי|יש לי|קצת|ממש)(?=\s|$)/i;

const habitMark =
  /\b(?:more|less|better|regularly|often|healthier|healthy|earlier|consistently|every day|daily|each day|a habit|routine)\b|יותר|פחות|כל יום|באופן קבוע/i;
const oneOffVerb =
  /^(?:buy|call|send|email|pay|book|pick up|schedule|order|fix|return|cancel|renew|finish|submit|text|get|sell|visit|see|watch|go to|ask|tell|find|check|apply|sign up|register|download|install|print|reply|meet|bring|clean|wash)\b|^(?:לקנות|להתקשר|לשלוח|לשלם|להזמין|לתקן|להחזיר|לבטל|לסיים|לבקר|לראות|ללכת ל|לקבוע)/i;
const bareWish =
  /^(?:get|be|become|feel|stay|eat|sleep|live|read|exercise|train|move|drink|study|save|spend|worry|stress|scroll|work out|practice|meditate|walk|run|lose|quit)\b.*\b(?:more|less|better|healthier|fitter|happier|calmer|stronger|regularly|in shape|fit|organized|productive|weight)\b/i;
const pronounStart = /^(?:i|we|he|she|they|it|you)(?:['’](?:m|re|s|ve|ll|d))?\s/i;
const past =
  /^(?:i|we)(?:['’]ve| have)? (?:already |just )?(?:did|done|finished|completed|bought|called|sent|paid|made|went|got|took|ran|wrote|ate|cleaned|washed|booked|ordered|emailed|texted|walked|cooked|fixed|submitted|returned)\b/i;

type Topic = [RegExp, IdeaCategoryId, string, boolean?];
type Pitch =
  | { goals: Goal[]; reply: string; extra?: Partial<Turn> }
  | { ask: string; extra: Partial<Turn> };
const glue =
  /^(?:a|an|the|my|our|your|some|more|less|enough|any|all|every|up|out|i|me|do|get|be|have|take|go|make|keep|start|stop|drink|eat|feel|stay|become|try|really|just|bit|little|lot|of|and|or|much|many|time|times|day|days|daily|well|good|right|properly|own|new|again|also|too)$/i;
const linking = /\s+(?:for|to|with|on|in|at|because|so|before|after|when|while)\s/i;
const vague = ['healthier', 'healthy', 'better', 'regularly', 'consistently', 'earlier'];
// Give each kind of wish a useful first thought, even when the model is offline.
function ideaPrompt(topic: IdeaCategoryId, activity: string, count: number) {
  if (topic === 'learn' && /\bread(?:ing)?\b|\bbooks?\b|לקרוא|קריאה|ספרים/i.test(activity))
    return 'Even a page counts. What looks fun?';
  if (topic === 'food' && /\bwater\b|hydrat|מים/i.test(activity))
    return 'I’m a little biased, but I love a water goal.';
  const prompts: Partial<Record<IdeaCategoryId, string>> = {
    food: 'Which one could you sneak into your usual routine?',
    sleep: 'Which of these would make bedtime easier?',
    calm: 'No rush. What feels manageable right now?',
    focus: 'If you only did one today, which would help most?',
    home: 'One little corner counts. Where should we start?',
    unplug: 'One phone-free moment. Which one would you pick?',
    people: 'Who popped into your head just now?',
    money: 'Which of these would fit your week?',
    move: 'What sounds like something you’d do for fun?',
  };
  if (count === 1) return 'Could this fit into your day?';
  return prompts[topic] ?? 'Which one would you look forward to?';
}

function misspelt(word: string) {
  const value = word.toLowerCase();
  return vague.some((target) => {
    if (Math.abs(target.length - value.length) > 2) return false;
    let row = target.split('').map((_, i) => i + 1);
    for (let i = 0; i < value.length; i += 1) {
      let left = i + 1;
      let corner = i;
      row = row.map((above, j) => {
        const cell = Math.min(
          above + 1,
          left + 1,
          corner + (value[i] === target[j] ? 0 : 1),
        );
        corner = above;
        left = cell;
        return cell;
      });
    }
    return row[row.length - 1] <= (target.length > 7 ? 2 : 1);
  });
}
const topics: Topic[] = [
  [/\bread(?:ing)?\b|\bbooks?\b|לקרוא|קריאה|ספרים/i, 'learn', 'Read 5 pages before bed'],
  [/\bwater\b|hydrat|מים/i, 'food', 'Drink water after breakfast'],
  [
    /\bwak(?:e|ing)(?: up)?\b.*\bearl|morning person|get up earl|לקום מוקדם/i,
    'sleep',
    'Get 10 minutes of daylight after waking up',
  ],
  [
    /\b(?:phone|scroll\w*|screen\w*|social media|instagram|tiktok|doomscroll\w*)\b|טלפון|מסך/i,
    'unplug',
    'Set a timer before you open social media',
  ],
  [
    /\bsleep|\bbed ?time\b|go to bed|insomnia|לישון|שינה/i,
    'sleep',
    'Put your phone down 30 minutes before bed',
  ],
  [/\bmeditat|mindful|מדיטציה/i, 'calm', 'Meditate for two minutes'],
  [
    /\b(?:stress\w*|anxi\w*|calm\w*|relax\w*|worr\w*)\b|להירגע|לחץ/i,
    'calm',
    'Breathe slowly for one minute',
  ],
  [
    /\b(?:lose weight|weight|healthier|healthy|in shape|fit(?:ter)?|health)\b|לרדת במשקל|בריא/i,
    'move',
    'Walk for 10 minutes after a meal',
    true,
  ],
  [
    /\b(?:eat\w*|diet\w*|food|nutrition|vegetables?|veggies|sugar|junk food|cook\w*)\b|לאכול|תזונה|דיאטה/i,
    'food',
    'Add a vegetable to one meal',
  ],
  [
    /\b(?:money|sav(?:e|ing)s?|budget\w*|spend\w*|debt|financ\w*)\b|כסף|לחסוך/i,
    'money',
    'Write down what you spent today',
  ],
  [
    /\b(?:productiv\w*|focus\w*|procrastinat\w*|organi[sz]ed|get things done|disciplin\w*|concentrat\w*)\b|פרודוקטיבי|להתרכז|דחיינות/i,
    'focus',
    'Pick your top three for today',
  ],
  [
    /\b(?:friends?|family|social|people|keep in touch|lonely|relationships?|connect\w*)\b|חברים|משפחה/i,
    'people',
    'Text a friend just to say hi',
  ],
  [
    /\b(?:clean\w*|tid(?:y|ier)|declutter|mess\w*)\b|לנקות|לסדר|בלגן/i,
    'home',
    'Tidy up for five minutes',
  ],
  [
    /\b(?:journal\w*|gratitude|grateful|diary)\b|יומן|הכרת תודה/i,
    'calm',
    'Write down one good thing from today',
  ],
  [/\b(?:stud(?:y|ying)|exams?|homework)\b|שיעורי בית|למבחן/i, 'learn', 'Study for 20 minutes'],
  [
    /\b(?:stretch\w*|yoga|flexib\w*|posture)\b|יוגה|מתיחות/i,
    'move',
    'Stretch for two minutes after waking up',
  ],
  [/\b(?:self.?care|skin ?care|floss\w*|teeth|hygiene)\b/i, 'selfcare', 'Floss your teeth'],
];
const languages =
  /\b(spanish|french|english|german|italian|hebrew|arabic|japanese|chinese|korean|portuguese|russian)\b/i;
const instruments = /\b(guitar|piano|violin|drums|ukulele|bass)\b/i;

function halfOf(value: string): Half | undefined {
  const word = value
    .replace(/^(?:in the |at |this |the )/, '')
    .replace(/s$/, '');
  if (/^(?:am|a\.m|morning|בוקר|בבוקר)$/.test(word)) return 'am';
  if (
    /^(?:pm|p\.m|afternoon|evening|night|noon|tonight|צהריים|בצהריים|אחר הצהריים|ערב|בערב|לילה|בלילה)$/.test(
      word,
    )
  )
    return 'pm';
  return undefined;
}

function flip(when: When) {
  if (!when.assumed || when.hour === undefined) return undefined;
  return (
    when.hour +
    (when.minute ? ':' + pad(when.minute) : '') +
    (when.assumed === 'am' ? ' PM' : ' AM') +
    ' instead'
  );
}

function rescale(title: string, factor: number) {
  const words: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    ten: 10,
  };
  const match = /\b(\d{1,3}|one|two|three|four|five|ten)(\s+|-)([a-z]+)/i.exec(
    title,
  );
  if (!match) return null;
  const current = words[match[1].toLowerCase()] ?? Number(match[1]);
  const next = Math.max(1, Math.round(current * factor));
  if (next === current) return null;
  return setCount(title, match, next);
}
function setCount(title: string, match: RegExpExecArray, next: number) {
  const unit =
    next === 1
      ? match[3].replace(/^(minute|page|hour|time|rep|squat|push-up|breath)s$/i, '$1')
      : /^(minute|page|hour|time|rep|squat|breath)$/i.test(match[3])
        ? match[3] + 's'
        : match[3];
  return (
    title.slice(0, match.index) +
    next +
    match[2] +
    unit +
    title.slice(match.index + match[0].length)
  );
}

const cueTail =
  /\s+(?:before bed|after (?:breakfast|lunch|dinner|work|school|waking up|a meal|coffee)|in the (?:morning|evening|afternoon)|at night|at lunch|first thing)$/i;
function cueOf(value: string) {
  const part =
    /^(?:(?:in|on|at|during) (?:the )?)?(morning|evening|afternoon|night|lunch)(?:s|time)?$/.exec(
      value,
    );
  if (part)
    return part[1] === 'night'
      ? 'at night'
      : part[1] === 'lunch'
        ? 'at lunch'
        : 'in the ' + part[1];
  if (
    /^(?:before bed|before sleep|after (?:breakfast|lunch|dinner|work|school|waking up|coffee|a meal)|first thing)$/.test(
      value,
    )
  )
    return value.replace('before sleep', 'before bed');
  if (/^(?:when i wake up|after i wake up)$/.test(value))
    return 'after waking up';
  return undefined;
}

function namedDays(when: When, goal: Goal) {
  return when.days.length
    ? when.days
    : goal.days.length && when.weekday !== undefined
      ? [when.weekday]
      : [];
}

const everyKey = (every?: Every) =>
  every
    ? [
        every.freq,
        every.interval,
        (every.byMonthday ?? []).join(','),
        every.nthWeekday ? every.nthWeekday.nth + ':' + every.nthWeekday.weekday : '',
      ].join('|')
    : '';
const sameEvery = (a?: Every, b?: Every) => everyKey(a) === everyKey(b);

function reschedule(goal: Goal, when: When, days: number[]): Goal {
  const every =
    when.every ??
    (goal.every &&
    (goal.every.freq === 'weekly'
      ? days.length > 0 && days.length < 7
      : days.join() === goal.days.join())
      ? goal.every
      : undefined);
  const kept = every && every.freq !== 'weekly' ? [] : days;
  return {
    ...goal,
    days: kept,
    every,
    date: (!kept.length && when.date) || goal.date,
    time: when.time ?? goal.time,
  };
}

export function repeatText(goal: Pick<Goal, 'days' | 'every'>) {
  const names = goal.days.map((d) => weekdays[d].slice(0, 3)).join(' · ');
  const every = goal.every;
  if (!every) return goal.days.length === 7 ? 'Daily' : names;
  const n = every.interval;
  if (every.freq === 'daily') return n === 1 ? 'Daily' : 'Every ' + n + ' days';
  if (every.freq === 'monthly') {
    const base = n === 1 ? 'Monthly' : n === 12 ? 'Yearly' : 'Every ' + n + ' months';
    if (every.nthWeekday)
      return (
        base +
        ' · ' +
        (NTH_LABELS[every.nthWeekday.nth] ?? '') +
        ' ' +
        weekdays[every.nthWeekday.weekday].slice(0, 3)
      );
    const picked = every.byMonthday ?? [];
    const named = picked
      .filter((day) => day > 0)
      .map((day) => ordinal(day))
      .concat(picked.indexOf(-1) >= 0 ? ['last day'] : []);
    return named.length ? base + ' · ' + named.join(', ') : base;
  }
  return (n === 1 ? 'Weekly' : 'Every ' + n + ' weeks') + (names ? ' · ' + names : '');
}

export function preview(
  text: string,
  date?: string,
  weekend?: number[],
  now = new Date(),
) {
  const value = text.trim();
  if (!value || value.length > 200 || /\n/.test(value)) return null;
  const lead = leadTime(value);
  const info = unwrap(lead?.body ?? value);
  const when = parseWhen(info.text, { now, base: date, weekend });
  if (when.unsupported || !(when.date || when.time || when.days.length || when.every))
    return null;
  return {
    date: when.date,
    time: when.time,
    repeat: when.days.length || when.every ? repeatText(when) : '',
    reminder: !!when.time && (lead?.offset || info.reminder),
  };
}

function listDays(days: number[]) {
  const names = days.map((d) => weekdays[d]);
  return names.length > 1
    ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]
    : names[0];
}

function splitTasks(text: string, stripSchedule?: (part: string) => string): { parts: string[]; sure: boolean } | null {
  const lines = text
    .split(/[\n;]+/)
    .map(cleanBulkTaskLine)
    .filter(Boolean);
  if (lines.length > 1) return { parts: lines, sure: true };
  const referring = /\b(?:it|them|her|him|that|those|these|there)\b/i;
  const bare = (part: string) => {
    const task = unwrap(part.replace(/^(?:also|then|and)\s+/i, '')).text;
    return stripSchedule && !verbLed(task) ? stripSchedule(task) : task;
  };
  const parts: string[] = [];
  text.split(/\s*,\s*(?:and\s+)?/).forEach((segment) => {
    const halves = segment.split(
      /\s+(?:and(?: also| then)?|&)\s+|\s+וגם\s+|\s+ו(?=ל[א-ת]{3,}(?:\s|$))/,
    );
    const led = halves.map(bare);
    if (
      halves.length > 1 &&
      led.every((half) => verbLed(half) && wordCount(half) > 1) &&
      !led.slice(1).some((half) => referring.test(half))
    )
      halves.forEach((half) => parts.push(half.trim()));
    else if (segment.trim()) parts.push(segment.trim());
  });
  if (parts.length < 2) return null;
  const kept = parts.filter((part) => {
    const value = bare(part);
    return !(!verbLed(value) && (moodOf(value) || pronounStart.test(value)));
  });
  const led = kept.filter((part) => verbLed(bare(part))).length;
  if (led < 2 || kept.slice(1).some((part) => referring.test(part))) return null;
  return {
    parts: kept.map((part) => part.replace(/^(?:also|then|and)\s+/i, '')),
    sure: led === kept.length && kept.length === parts.length,
  };
}

// Dictation often omits punctuation. Find independent actions before wrapping
// an entire sentence in "remind me", which is intentionally a single-task path.
function spokenList(
  input: string,
  lead: ReturnType<typeof leadTime>,
  date: string | undefined,
  facts: ChatFacts,
): Turn | undefined {
  // Keep each alert in its own clause. A reminder can come in the middle
  // of the recording, before the speaker switches to tomorrow's plans.
  const body = normalizeReminderRequest(input.replace(/[.!?]+$/, '').replace(/\s+/g, ' '));
  const now = facts.now ?? new Date();
  const read = (text: string) => parseWhen(text, { now, base: date, weekend: facts.weekend });
  // A transition already starts a new action. When only a schedule comes
  // before "I want to", keep it with the verb instead of splitting twice.
  const separated = body
    .replace(/[,.!?]\s*(?=(?:and )?remind me)/gi, ' ')
    .replace(/[\s,.!?]+ו?(?:אז|אחר כך(?: גם)?|אחרי זה|לאחר מכן)[\s,.!?]+/g, ', ')
    .replace(/[\s,.!?]+(?:and )?then\s+(?=(?:at |tomorrow\b|today\b))/gi, ', ')
    .replace(/(^|,)\s*([^,]+?)[\s,.!?]+(?:ו?אני (?:רוצה|צריכה?|חייבת?)|i (?:(?:want|need|have|plan) to|wanna|gotta))\s+/gi,
      (match, boundary: string, prefix: string) => {
        const schedule = prefix.replace(/ אחר$/, '');
        const when = read(schedule);
        if (!when.found || when.rest || when.unsupported || (schedule !== prefix && !when.time)) return match;
        return (boundary ? ', ' : '') + schedule + ' ';
      })
    .replace(/[\s,.!?]+(?:(?:and )?then |and )?(?=i (?:also )?(?:(?:want|need|have|plan) to|wanna|gotta) )/gi, ', ')
    .replace(/[\s,.!?]+(?:ו?(מחרתיים|מחר|היום) )?ו?אני (?:רוצה|צריכה?|חייבת?)[\s,]+/g,
      (_, day: string | undefined) => day ? ', ' + day + ' ' : ', ')
    .replace(/[.!?]\s+ו?(?=ל[א-ת]{3,}\s)|,\s*ו(?=ל[א-ת]{3,}\s)/g, ', ');
  // Repeated first-person requests are independent of the verb dictionary.
  // This also handles a transcript that already contains commas.
  const clauses = separated.split(/\s*,\s*/);
  const repeated = clauses.length > 1 && clauses.every(part =>
    /^i (?:also )?(?:(?:want|need|have|plan) to|wanna|gotta) \S/i.test(part));
  const newClause = repeated || separated !== body;
  if (!lead && !newClause && !/\d{1,2}:\d\d.+\d{1,2}:\d\d/.test(body)) return;
  const split = splitTasks(separated, part => read(leadTime(part)?.body ?? part).rest) ??
    (repeated ? { parts: clauses, sure: true } : null);
  if (!split?.sure || split.parts.length > 50) return;
  const goals: Goal[] = [];
  const ambiguousHours: number[] = [];
  let unclearTime = false;
  for (const part of split.parts) {
    const alert = leadTime(part);
    const item = unwrap(alert?.body ?? part);
    const when = read(item.text);
    if (when.unsupported || when.times || !when.rest ||
        (alert && !alert.offset) || ((item.reminder || alert) && !when.time)) return;
    // A transcript can end in "at around to". Keep the wording available
    // for editing, but never schedule a guessed "two" from that fragment.
    const title = when.rest.replace(/\s+at (?:around |about )?(?:to|too)$/i, '');
    const incomplete = title !== when.rest;
    if (incomplete) unclearTime = true;
    const [tag, emoji] = classify(title);
    if (when.ambiguousHour) ambiguousHours.push(goals.length);
    goals.push(fitTitle({
      title, ...(incomplete ? { notes: part } : {}),
      date: when.date ?? date ?? ymdLocal(now), time: when.time ?? '',
      reminder: alert?.offset ?? (item.reminder ? 'at_time' : undefined),
      days: when.days, every: when.every, tag, emoji, done: false,
    }));
  }
  if (!lead && !goals.some(goal => goal.time) && !newClause) return;
  if (lead && !goals.some(goal => goal.reminder === lead.offset)) return;
  return {
    text: input, at: Date.now(), goals, proposal: true, reviewSchedule: true,
    picks: goals.map((_, index) => index), ambiguousHours,
    unsure: unclearTime || undefined,
    reply: unclearTime ? 'I missed a time. Tap a goal to fix it.' :
      ambiguousHours.length ? 'Check the time on each goal.' :
      lead ? 'Do the times and reminder look right?' : 'Add these together?',
  };
}

function moodOf(text: string) {
  for (let i = 0; i < moods.length; i += 1)
    if (moods[i][1].test(text)) return moods[i][0];
  return undefined;
}

export const agrees = (text: string) => yes.test(plain(text));

export function wantsUndo(text: string): 'undo' | 'soft' | null {
  const value = plain(text);
  if (/^(?:undo|undo that|undo it|undo this|בטל|ביטול|תבטל|תבטלי)$/.test(value))
    return 'undo';
  return softUndo.test(value) ? 'soft' : null;
}

const shown = (item: Turn) => [
  ...(item.offered ?? []),
  ...item.goals.map((goal) => goal.title),
];

export function accept(turn: Turn): Turn {
  const picks = turn.picks;
  if (!picks) return turn;
  return {
    ...turn,
    picks: undefined,
    goals: turn.goals.filter((_, n) => picks.indexOf(n) >= 0),
    offered: [
      ...(turn.offered ?? []),
      ...turn.goals
        .filter((_, n) => picks.indexOf(n) < 0)
        .map((goal) => goal.title),
    ],
  };
}

export function adopt(
  fallback: Turn[],
  answer: FrogAnswer,
  date?: string,
  facts: ChatFacts = {},
): Turn[] {
  const local = fallback[fallback.length - 1];
  // A cached server may still send an unrestricted chat reply. Keep the
  // local goal in that case, even for dictated input.
  if (answer.action === 'reply') return fallback;
  if (answer.action === 'clarify') {
    if (local.timeQuestion) return fallback;
    const chat = answer.question === 'goal' && wordCount(local.text) <= 4 && local.goals.every((goal) =>
      !goal.time && !goal.days.length && !goal.every && goal.date === (date || ymdLocal(facts.now ?? new Date())) &&
      !verbLed(goal.title) && !cleanTitle(goal.title));
    if (local.goals.length && !local.proposal && !chat && (!answer.question || answer.question === 'goal'))
      return review(fallback);
  }
  // Keep editable drafts if a model collapses an entire recording into one
  // title, drops an event or asks for a time we can show for review.
  const today = ymdLocal(facts.now ?? new Date());
  let items = answer.goals;
  if (local.reviewSchedule && !(local.unsure && answer.action === 'clarify')) {
    if (answer.action !== 'add' || items.length !== local.goals.length) return fallback;
    // Speech recognition may preserve a precise clock that the model omits.
    // Only restore it on the same action. Conflicting dates/times go to review.
    items = items.map((goal, i) => {
      const draft = local.goals[i];
      if (!goal.time && draft.time && !local.ambiguousHours?.includes(i) &&
          plain(goal.title) === plain(draft.title)) return { ...goal, time: draft.time };
      return goal;
    });
    const changedSchedule = items.some((goal, i) => {
      const draft = local.goals[i];
      return draft.date !== (goal.date || date || today) ||
        draft.days.join(',') !== goal.days.join(',') || !!goal.times ||
        draft.time !== goal.time || (draft.reminder || 'none') !== goal.reminder;
    });
    if (changedSchedule) return fallback;
  }
  const history = fallback.slice(0, -1);
  let guessed = false;
  const turn: Turn = { at: local.at, text: local.text, goals: [] };
  // A broad fitness wish still needs a choice. A model can suggest options
  // or ask what fits, but it cannot turn this prompt into a write.
  if (answer.action === 'add' || answer.action === 'update') {
    const question = withoutGreeting(plain(local.text));
    if (local.askingAbout === 'workout' || encouragement.test(question) || lowEnergy.test(question))
      return fallback;
  }
  if (answer.action === 'clarify') {
    const pending = history[history.length - 1]?.pending;
    if (answer.question === 'goal') return [...history, { ...turn, reply: goalQuestion('goal') }];
    return [...history, { ...turn, reply: goalQuestion(answer.question),
      pending: [pending, local.text].filter(Boolean).join('\n').slice(-1500) }];
  }
  if (answer.action === 'update') {
    const target = editTarget(history, local.at);
    const item = answer.goals[0];
    if (!target || !item) return [...history, { ...turn, reply: 'Which goal? Tap its card to change it.' }];
    const previous = target.goals[0];
    const revised = fitTitle({
      ...previous,
      title: item.title || previous.title,
      date: item.date || previous.date,
      time: item.time || previous.time,
      reminder: removeReminder.test(local.text) ? false
        : item.reminder === 'keep' || item.reminder === 'none' ? previous.reminder : item.reminder,
    });
    if (revised.reminder && !revised.time)
      return [...history, { ...turn, reply: 'What time does it start?', pending: local.text }];
    return [...history, { ...turn, updated: true, batchId: target.batchId, previous, goals: [revised] }];
  }
  const goals = items.map((item): Goal => {
    const [tag, icon] = classify(item.title);
    const times = !item.days.length && item.times ? item.times : 0;
    if (times) guessed = true;
    const every = item.repeat && item.repeat !== 'none' ? { ...repeatRules[item.repeat] } : undefined;
    return {
      title: item.title,
      date: item.date || date || today,
      time: item.time,
      days: every && every.freq !== 'weekly' ? []
        : times ? suggestedDays(times, facts.weekend) : item.days,
      every,
      reminder: !removeReminder.test(local.text) && item.reminder !== 'none' && item.reminder !== 'keep' && !!item.time && item.reminder,
      notes: item.notes || undefined,
      tag,
      emoji: item.emoji || icon,
      done: false,
    };
  }).map(fitTitle);
  if (!goals.length) return fallback;
  if (answer.action === 'suggest') {
    const taken = (title: string) => {
      const key = normalizeIdeaText(title);
      return (
        history.some((item) =>
          shown(item).some((old) => normalizeIdeaText(old) === key),
        ) || !!facts.tasks?.some((task) => normalizeIdeaText(task.text) === key)
      );
    };
    const ideas = goals.filter((goal) => !taken(goal.title)).slice(0, 3);
    if (!ideas.length) return fallback;
    const many = ideas.length > 1;
    return [
      ...history,
      {
        ...turn,
        proposal: true,
        goals: ideas,
        wish: local.wish ?? local.text,
        topic: local.topic,
        picks: many ? [0] : undefined,
        reply: local.topic ? ideaPrompt(local.topic, local.text, ideas.length)
          : many ? 'Which goal should I add?' : 'Add this goal?',
        choices: [many ? 'More ideas' : 'Another idea'],
      },
    ];
  }
  if (local.reviewSchedule && (local.ambiguousHours?.length || local.unsure ||
      local.goals.some(g => g.reminder || g.every || g.days.length)))
    return [...history, { ...local, goals: goals.map((goal, i) => ({
      ...goal, every: local.goals[i].every, notes: goal.notes || local.goals[i].notes,
    })) }];
  const said = [history[history.length - 1]?.pending, local.text].filter(Boolean).join('\n');
  const doubts = answer.action === 'add' ? unsupportedBy(said, goals, today) : [];
  const lostFriend = answer.action === 'add' && !!facts.friends?.length &&
    mentioned(said, facts.friends).length > 0 && !answer.goals.some((goal) => goal.invite?.trim()) &&
    !goals.some((goal) => mentioned(goal.title + ' ' + (goal.notes ?? ''), facts.friends!).length > 0);
  if (!guessed && (doubts.length || lostFriend)) return review([...history, { ...turn, goals }]);
  if (guessed) {
    const many = goals.length > 1;
    return [
      ...history,
      {
        ...turn,
        proposal: true,
        goals,
        wish: local.wish,
        picks: many ? goals.map((_, n) => n) : undefined,
        reply:
          answer.reply ||
          (many
            ? 'How do these look?'
            : goals[0].days.length
              ? 'How does this routine look?'
              : 'Want me to add this?'),
      },
    ];
  }
  return [...history, inviteFrom(answer, { ...turn, goals }, facts.friends)];
}

function inviteFrom(answer: FrogAnswer, turn: Turn, friends?: ChatFriend[]): Turn {
  if (!friends) return turn;
  for (let at = 0; at < answer.goals.length; at += 1) {
    const name = answer.goals[at].invite?.trim();
    if (!name || !turn.goals[at]) continue;
    const friend = findFriend(name, friends);
    if (friend)
      return { ...turn, invite: { step: 'ask', friendId: friend.id, name: friendLabel(friend), at } };
    if (/invite|share|תזמי|להזמין|תשת|לשתף/i.test(turn.text) && nameIn('with ' + name))
      return { ...turn, invite: { step: 'link', name: cap(name), at } };
  }
  return withGuest(turn, friends);
}

export function review(next: Turn[]): Turn[] {
  const turn = next[next.length - 1];
  if (!turn.goals.length || turn.proposal || turn.updated || turn.certain) return next;
  return [...next.slice(0, -1), {
    ...turn, proposal: true, choices: undefined, invite: undefined,
    picks: turn.goals.length > 1 ? turn.goals.map((_, n) => n) : undefined,
    reply: turn.goals.length > 1 ? 'Did I get these right?' : 'Did I get this right?',
  }];
}

export function unsureTurn(next: Turn[]) {
  const turn = next[next.length - 1];
  return !turn.certain && !turn.updated && !turn.proposal &&
    (turn.goals.length > 1 || turn.goals.some((goal) => !cleanTitle(goal.title)));
}

export function sourceIndex(history: Turn[], id?: string) {
  if (!id) return -1;
  for (let i = history.length - 1; i >= 0; i -= 1)
    if (!history[i].proposal && history[i].goals.some((goal) => goal.id === id))
      return i;
  return -1;
}

function converse(
  history: Turn[],
  input: string,
  date?: string,
  facts: ChatFacts = {},
): Turn[] {
  const now = facts.now ?? new Date();
  const today = ymdLocal(now);
  const text = input.trim();
  const last = history[history.length - 1];
  const turn: Turn = { at: Date.now(), text, goals: [] };
  const lower = plain(text);
  const recent = !!last && turn.at - last.at < 30 * 60 * 1000;
  const pick = (pool: string[]) => pool[history.length % pool.length];
  const say = (message: string, extra?: Partial<Turn>) => [
    ...history,
    { ...turn, ...extra, reply: message },
  ];
  const build = (
    title: string,
    raw: string,
    when: When,
    reminder = false,
  ): Goal => {
    const [tag, icon] = classify(raw);
    return {
      title,
      date: when.date ?? date ?? today,
      reminder,
      time: when.time ?? '',
      days: when.days,
      every: when.every,
      tag,
      emoji: icon,
      done: false,
    };
  };
  const read = (value: string, half?: Half) =>
    parseWhen(value, { now, base: date, half, weekend: facts.weekend });
  const propose = (goals: Goal[], reply: string, extra?: Partial<Turn>) => [
    ...history,
    { ...turn, ...extra, proposal: true, goals, reply },
  ];
  const replace = (goals: Goal[], reply: string, extra?: Partial<Turn>) => [
    ...history.slice(0, -1),
    {
      ...last,
      proposal: false,
      goals: [],
      choices: undefined,
      picks: undefined,
      offered: shown(last),
    },
    {
      ...turn,
      topic: last.topic,
      wish: last.wish,
      choices:
        goals.length > 1
          ? last.choices
          : last.choices?.map((choice) =>
              choice === 'More ideas' ? 'Another idea' : choice,
            ),
      picks:
        last.picks && goals.length === last.goals.length ? last.picks : undefined,
      ...extra,
      proposal: true,
      goals,
      reply,
    },
  ];
  const seen = (title: string) => {
    const key = normalizeIdeaText(title);
    return (
      history.some((item) =>
        shown(item).some((title) => normalizeIdeaText(title) === key),
      ) ||
      (history.length > 0 && normalizeIdeaText(last.text) === key) ||
      !!facts.tasks?.some((task) => normalizeIdeaText(task.text) === key)
    );
  };
  const fromLibrary = (title: string) =>
    HABIT_IDEAS.filter((item) => item.text === title)[0];
  const ideaGoal = (title: string, days: number[], icon?: string): Goal => ({
    ...build(title, title, { rest: title, days, found: false }),
    emoji: icon ?? fromLibrary(title)?.emoji ?? classify(title)[1],
  });
  const nextIdea = (category?: IdeaCategoryId): HabitIdea | undefined => {
    const moment = momentForHour(now.getHours());
    const pool = category
      ? HABIT_IDEAS.filter(
          (item) => item.categoryId === category && !item.weekly,
        ).sort(
          (a, b) =>
            Number(b.when === moment || b.when === 'any') -
            Number(a.when === moment || a.when === 'any'),
        )
      : ideasForAreas(facts.areaIdeas ?? [], moment, dayTurn(now)).concat(ideasForMoment(moment));
    return pool.filter((item) => !seen(item.text))[0] ?? pool[0];
  };
  const offerIdea = (
    reply: string,
    category?: IdeaCategoryId,
    first?: string,
    days: number[] = [],
    swap = false,
  ) => {
    const title = first && !seen(first) ? first : nextIdea(category)?.text;
    if (!title) return say('I’m out of ideas for now. Tell me a goal instead.');
    const extra = { topic: category, choices: ['Another idea'] };
    return swap
      ? replace([ideaGoal(title, days)], reply, extra)
      : propose([ideaGoal(title, days)], reply, extra);
  };

  const dreamt = (turns: Turn[], about = text): Turn[] => {
    const made = turns[turns.length - 1];
    return [...turns.slice(0, -1), { ...made, unsure: true, wish: about }];
  };
  const topicsIn = (value: string) => {
    const hits = topics.filter((topic) => topic[0].test(value));
    const narrow = hits.filter((topic) => !topic[3]);
    return narrow.length ? narrow : hits;
  };
  const uncovered = (value: string, topic: Topic) =>
    value
      .replace(new RegExp('(?:' + topic[0].source + ')\\S*', 'gi'), ' ')
      .split(/\s+/)
      .filter(
        (word) =>
          word && !glue.test(word) && !habitMark.test(word) && !misspelt(word),
      );
  const related = (topic: Topic, about: string): string[] => {
    const moment = momentForHour(now.getHours());
    const keys = plain(about)
      .split(/[^a-z\u0590-\u05FF]+/)
      .filter((word) => word.length > 3 && !glue.test(word))
      .map((word) => word.slice(0, 5));
    const score = (item: HabitIdea) =>
      keys.filter((key) => item.text.toLowerCase().indexOf(key) >= 0).length * 2 +
      Number(item.when === moment || item.when === 'any');
    const pool = HABIT_IDEAS.filter(
      (item) => item.categoryId === topic[1] && !item.weekly,
    )
      .sort((a, b) => score(b) - score(a))
      .map((item) => item.text);
    return [topic[2], ...pool]
      .filter((title, n, all) => title && all.indexOf(title) === n && !seen(title))
      .slice(0, 3);
  };

  const pitch = (activity: string, direct = false): Pitch => {
    const when = read(activity);
    const stripped = when.rest
      .replace(/\s+(?:more often|more|regularly|consistently|better|יותר)$/i, '')
      .trim();
    const specific = /\d/.test(stripped);
    const wantsRun = running.test(activity);
    const strength =
      /\b(?:weights|strength|lifting|gym)\b|משקולות|אימון כוח|חדר כושר/i.test(
        activity,
      );
    const walk = /\b(?:move more|walking|walk)\b|לזוז|הליכ/i.test(activity);
    const general = workout.test(activity) && !wantsRun && !strength && !walk;
    const scheduled = when.days.length > 0 || !!when.times || !!when.every;
    const literal =
      specific ||
      (scheduled &&
        verbLed(stripped) &&
        wordCount(stripped) <= 8 &&
        !habitMark.test(stripped));
    const oneOff = !!when.date && !when.days.length;
    const routine = (fallback: number[]) =>
      when.days.length
        ? when.days
        : oneOff
          ? []
          : when.times
            ? suggestedDays(when.times, when.weekend)
            : fallback;
    const offer = (
      titles: string[],
      days: number[],
      reply: string,
      extra?: Partial<Turn>,
    ): Pitch => ({
      goals: titles.map((title) => ({
        ...ideaGoal(title, when.every && when.every.freq !== 'weekly' ? [] : days),
        every: when.every,
        date: when.date ?? date ?? today,
        time: when.time ?? '',
      })),
      reply,
      extra: titles.length > 1 ? { picks: [0], ...extra } : extra,
    });
    if (
      general &&
      !literal &&
      !scheduled &&
      !direct &&
      last?.askingAbout !== 'workout'
    )
      return {
        ask: 'I’m mostly legs. What sounds fun to you?',
        extra: { askingAbout: 'workout', choices: ['A run', 'A walk', 'Strength'] },
      };
    if (wantsRun || strength || walk || general) {
      const title = literal
        ? cap(stripped)
        : wantsRun
          ? 'Go running for 5 minutes'
          : strength
            ? 'Do 10 minutes of strength training'
            : walk
              ? 'Walk for 5 minutes after lunch'
              : 'Work out for 10 minutes';
      const days = routine([1, 3, 5]);
      return offer(
        [title],
        days,
        wantsRun && !literal ? 'Five minutes counts. I’ll hop alongside.'
          : walk && !literal ? 'One song and a walk. How’s that?'
          : strength && !literal ? 'Ten minutes to start? I’ll count the reps.'
          : days.length ? 'Would these days work for you?' : 'Want me to add this?',
      );
    }
    if (literal && verbLed(stripped))
      return offer(
        [cap(stripped)],
        routine(habitMark.test(activity) ? daily : []),
        'How does this routine look?',
      );
    const language = languages.exec(activity);
    const instrument = instruments.exec(activity);
    const night = /\b(?:night|bed|evening)\b|לילה|ערב/i.test(activity);
    const found = topicsIn(activity)[0];
    if (found) {
      const topic: Topic =
        found[1] === 'unplug' && night
          ? [found[0], found[1], 'Put your phone down 30 minutes before bed']
          : found;
      if (
        verbLed(stripped) &&
        wordCount(stripped) <= 8 &&
        uncovered(stripped.split(linking)[0], topic).length
      )
        return offer(
          [cap(stripped)],
          routine(daily),
          scheduled
            ? 'How does this routine look?'
            : 'Daily to start? Tell me the days if not.',
          { choices: ['Weekdays', 'Twice a week'] },
        );
      const titles = related(topic, activity);
      const fallback = titles.length ? titles : [nextIdea(topic[1])?.text ?? ''];
      if (fallback[0])
        return offer(
          fallback,
          routine(daily),
          ideaPrompt(topic[1], activity, fallback.length),
          {
            topic: topic[1],
            choices: [fallback.length > 1 ? 'More ideas' : 'Another idea'],
          },
        );
    }
    if (language || instrument || /\blearn\w*\b|ללמוד/i.test(activity)) {
      const title = language
        ? 'Practice ' + cap(language[1].toLowerCase()) + ' for five minutes'
        : instrument
          ? 'Practice ' + instrument[1].toLowerCase() + ' for 10 minutes'
          : 'Practice a skill for 15 minutes';
      return offer([title], routine(daily), language
        ? 'Five minutes today. Teach me a word tomorrow?'
        : instrument ? 'I volunteer to be your first audience.' : 'What would you like to try first?', {
        topic: 'learn',
        choices: ['Another idea'],
      });
    }
    if (verbLed(stripped) && wordCount(stripped) <= 8)
      return offer(
        [cap(stripped)],
        routine(daily),
        scheduled
          ? 'How does this routine look?'
          : 'Daily to start? Tell me the days if not.',
        { choices: ['Weekdays', 'Twice a week'] },
      );
    return {
      ask: 'Good goal. What’s one small step you could take today?',
      extra: { askingAbout: 'step', unsure: true },
    };
  };
  const wish = (activity: string): Turn[] => {
    const made = pitch(activity);
    return 'ask' in made
      ? say(made.ask, made.extra)
      : propose(made.goals, made.reply, made.extra);
  };

  const single = (raw: string, info: Wrapped, half?: Half): Turn[] => {
    const when = read(info.text, half);
    if (when.unsupported) {
      return propose(
        [build(cap(info.text), raw, when, false)],
        'I can’t repeat “' +
          when.unsupported +
          '” from chat yet. Add it once for now? You can set the repeat on your board.',
      );
    }
    let title = when.rest;
    if (info.reminder || info.kind) title = title.replace(/^to\s+/i, '');
    if (when.found && !info.kind)
      title = title.replace(/^i(?:['’]?m| am)\s+/i, '');
    if (info.changed || title !== when.rest) title = cap(title);
    if (!/[a-z\u0590-\u05FF]/i.test(title)) {
      return when.found
        ? say('Got the time. What’s the goal?', {
            clarification: text,
            needs: 'title',
          })
        : say('What’s the goal? Give me a few words.');
    }
    const goal = build(title, raw, when, info.reminder);
    if (info.reminder && !goal.time)
      return say('What time should I remind you?', {
        clarification: text,
        needs: 'time',
      });
    if (info.reminder && when.assumed && !half)
      return say('What time for “' + title + '”?', {
        timeQuestion: { title, time: goal.time },
        clarification: text,
        needs: 'half',
        choices: ['Morning', 'Evening'],
      });
    if (when.times && !when.days.length) {
      const days = suggestedDays(when.times, when.weekend);
      return propose(
        [{ ...goal, days }],
        'Do ' + listDays(days) + ' work?',
      );
    }
    if (
      !info.kind &&
      !info.changed &&
      !when.found &&
      (pronounStart.test(info.text) ||
        (wordCount(info.text) > 14 && !verbLed(info.text)))
    )
      return propose([goal], 'Want this on your list?', { unsure: true });
    turn.goals = [goal];
    const label = flip(when);
    if (label) turn.choices = [label];
    return [...history, turn];
  };

  const fresh = (value: string): Turn[] => {
    const words = plain(value);
    if (!/[a-z0-9\u0590-\u05FF]/i.test(words) || greeting.test(words) ||
        thanks.test(words) || laugh.test(words) || bye.test(words) ||
        howAreYou.test(words) || whoAreYou.test(words) || fond.test(words) ||
        (rude.test(words) && wordCount(words) <= 6) || joke.test(words))
      return say(goalQuestion('goal'));
    if (finished.test(words) || past.test(value))
      return say(
        pick([
          'Nice work. Tick it off on your board.',
          'Look at you go. Tick it off on your board.',
        ]),
      );
    if (helpWords.test(words)) return say(helpLine);
    if (softUndo.test(words)) return say('Nothing to undo. All good.');
    if (yes.test(words))
      return say(
        last?.goals.length && !last.proposal
          ? pick(['It’s on the list.', 'All set.', 'Anytime.'])
          : 'Ready when you are. What’s the goal?',
      );
    if (no.test(words))
      return say(
        last?.goals.length && !last.proposal && recent
          ? 'Not right? Say “undo”, or tell me what to change.'
          : pick(['No problem.', 'All good.']),
      );
    if (filler.test(words))
      return offerIdea('No pressure. Maybe this?', 'easy');
    const request = withoutGreeting(words);
    if (lowEnergy.test(request) || encouragement.test(request))
      return say('What’s one small goal I can add for you?');
    if (listQuestion.test(request)) {
      if (!facts.tasks) return say('Your board has the full list. I can add to it.');
      const open = facts.tasks.filter((task) => !task.completed);
      if (!open.length)
        return say(
          facts.tasks.length
            ? 'All done. Every single one. I’m impressed.'
            : 'Nothing on the list yet. Tell me a goal, or ask me for an idea.',
        );
      const names = open.slice(0, 4).map((task) => '“' + task.text + '”');
      if (names.join(', ').length > 95)
        return say(open.length === 1 ? 'Just one goal left on your board.' : 'You’ve got ' + open.length + ' goals left on your board.');
      return say(
        open.length +
          ' left: ' +
          names.join(', ') +
          (open.length > 4 ? ' and ' + (open.length - 4) + ' more.' : '.'),
      );
    }
    if (firstQuestion.test(request)) {
      const open = facts.tasks?.filter((task) => !task.completed) ?? [];
      return open.length
        ? say('Start with “' + open[0].text + '”. The rest can wait its turn.')
        : offerIdea('Your list is clear. How about this one?');
    }
    if (ideaRequest.test(request))
      return offerIdea(
        pick(['How about this one?', 'Try this on for size.']),
        last?.proposal ? last.topic : undefined,
        undefined,
        last?.proposal && last.goals[0]?.days.length ? last.goals[0].days : [],
        !!last?.proposal && last.goals.length === 1,
      );

    const info = unwrap(value);
    const split = info.reminder ? null : splitTasks(value);
    if (split && split.parts.length > 50)
      return say('Send up to 50 tasks at a time. I haven’t added any yet.', { tooMany: true });
    const mood = moodOf(value);
    if (
      !split &&
      mood &&
      !info.kind &&
      !info.reminder &&
      !info.changed &&
      !verbLed(value) &&
      (moodFrame.test(value) || wordCount(value) <= 4)
    ) {
      if (mood === 'tired')
        return offerIdea(
          pick(['Low battery? We can keep it easy.', 'Let’s go easy on you today.']),
          'easy',
          'Take three slow breaths',
        );
      if (mood === 'stressed')
        return offerIdea(
          pick(['That’s a lot to carry. One small thing first?', 'Okay. One breath before the list.']),
          'calm',
          'Breathe slowly for one minute',
        );
      if (mood === 'down')
        return offerIdea(
          pick(['Sorry it’s one of those days. I’m right here.', 'Rough one. No pressure from me.']),
          'selfcare',
          'Say one kind thing to yourself',
        );
      return offerIdea(
        pick(['Want to try just the first two minutes?', 'Two minutes, then you get to decide if you’re done.']),
        'focus',
        'Finish one two-minute task',
      );
    }

    const remove = /^(?:delete|remove|erase|cancel|מחק|תמחק|תמחקי|למחוק|בטל את)\s+(.+)$/i.exec(value);
    if (remove) {
      const name = normalizeIdeaText(
        remove[1].replace(/^(?:the |my )?(?:task|goal)\s+/i, ''),
      );
      if (/^(?:that|it|this|the last one|last one)$/.test(name))
        return say('Nothing recent to undo. You can delete any goal on your board.');
      if (
        facts.tasks?.some((task) => {
          const title = normalizeIdeaText(task.text);
          return title === name || (name.length > 3 && title.indexOf(name) >= 0);
        })
      )
        return say('I can’t delete from chat yet. You can delete it on your board.');
    }
    const tick =
      /^(?:mark|check off|tick off|complete)\s+(.+?)(?:\s+(?:as )?(?:done|complete|completed|finished))?$/i.exec(
        value,
      );
    if (
      tick &&
      (/\s(?:as )?(?:done|complete|completed|finished)$/i.test(value) ||
        facts.tasks?.some(
          (task) => normalizeIdeaText(task.text) === normalizeIdeaText(tick[1]),
        ))
    )
      return say('Nice work. Tick it off on your board.');

    if (info.asked && !info.reminder && /\?\s*$/.test(value) && !verbLed(info.text))
      return say(unknownLine, { unsure: true });
    const wishful = (item: Wrapped) => {
      if (!item.text || item.reminder) return false;
      const when = read(item.text);
      const oneOff = (!!when.date || !!when.time) && !when.days.length && !when.times;
      const marked = habitMark.test(item.text);
      return item.kind === 'want'
        ? !oneOff &&
            !when.days.length &&
            !when.every &&
            !(oneOffVerb.test(item.text) && !marked && !/^get (?:in shape|fit)\b/i.test(item.text))
        : item.kind
          ? marked && !oneOff && !when.days.length
          : !when.found && wordCount(item.text) <= 7 && bareWish.test(item.text);
    };
    if (!split && wishful(info)) return dreamt(wish(info.text));

    if (split) {
      let frame: Wrapped['kind'] = '';
      const items = split.parts.map((part) => {
        const item = unwrap(part);
        frame = item.kind || frame;
        return { ...item, kind: frame };
      });
      if (items.some(wishful)) {
        const drafts: Goal[] = [];
        items.forEach((item, n) => {
          if (!wishful(item)) {
            const when = read(item.text);
            drafts.push(
              build(
                cap(when.unsupported ? item.text : when.rest || item.text),
                split.parts[n],
                when.unsupported ? { ...when, days: [] } : when,
              ),
            );
            return;
          }
          const made = pitch(item.text, true);
          if (!('ask' in made)) drafts.push(made.goals[0]);
          else if (verbLed(item.text)) drafts.push(ideaGoal(cap(item.text), daily));
        });
        if (drafts.length)
          return dreamt(
            propose(
              drafts,
              drafts.length > 1 ? 'How do these look?' : 'How does this routine look?',
              drafts.length > 1 ? { picks: drafts.map((_, n) => n) } : undefined,
            ),
          );
      }
      const goals = split.parts.map((part) => {
        const item = unwrap(part);
        const when = read(item.text);
        const title = when.unsupported ? item.text : when.rest || item.text;
        return build(
          item.changed ? cap(title) : title,
          part,
          when.unsupported ? { ...when, days: [] } : when,
        );
      });
      if (!split.sure) return propose(goals, 'Add these together?');
      turn.goals = goals;
      return [...history, turn];
    }

    const question =
      /\?\s*$/.test(value) ||
      /^(?:how|why|what|when|where|who|which|whose)(?:['’]s)?\s/i.test(value) ||
      /^(?:is|are|am|do|does|did|will|would|should|could|can|may) (?:i|you|we|it|there|this|that)\s/i.test(
        value,
      ) ||
      /^(?:מה|למה|איך|מתי|איפה|מי|האם|כמה)\s/.test(value);
    if (question && !info.changed) {
      const bare = value.replace(/\?+\s*$/, '').trim();
      if (/\?\s*$/.test(value) && verbLed(bare) && wordCount(bare) <= 8) {
        const when = read(bare);
        return propose([build(when.rest || bare, bare, when)], 'Want this on your list?', {
          unsure: true,
        });
      }
      return say(unknownLine, { unsure: true });
    }
    return single(value, info.changed ? info : { ...info, text: cleanBulkTaskLine(info.text) });
  };

  if (!text) return history;
  if (facts.literal) {
    turn.goals = [ideaGoal(text, [])];
    return [...history, turn];
  }

  if (last?.proposal) {
    if (
      last.picks &&
      /^(?:add )?(?:all|both|them all|all of them|all three|all 3|everything)$/.test(lower)
    )
      return [
        ...history.slice(0, -1),
        { ...last, picks: undefined, proposal: false, choices: undefined, reply: 'Added!' },
      ];
    if (yes.test(lower))
      return last.picks && !last.picks.length
        ? say('Tap the ones you want and I’ll add them.')
        : [
            ...history.slice(0, -1),
            { ...accept(last), proposal: false, choices: undefined, reply: 'Added!' },
          ];
    if (no.test(lower) || softUndo.test(lower))
      return [
        ...history.slice(0, -1),
        {
          ...last,
          proposal: false,
          goals: [],
          choices: undefined,
          picks: undefined,
          offered: shown(last),
          reply: 'No problem. Skipped.',
        },
      ];
    const place =
      /^(?:(?:add|just|only|i'll take|i'll do|let's do) )?(?:the )?(first|second|third|last|1st|2nd|3rd)(?: one| idea| option)?$/.exec(
        lower,
      );
    const spot = place
      ? place[1] === 'last'
        ? last.goals.length - 1
        : ['first', 'second', 'third', '1st', '2nd', '3rd'].indexOf(place[1]) % 3
      : -1;
    if (last.goals.length > 1 && last.goals[spot])
      return [
        ...history.slice(0, -1),
        {
          ...accept({ ...last, picks: [spot] }),
          proposal: false,
          choices: undefined,
          reply: 'Added!',
        },
      ];
    const sole = last.picks
      ? last.picks.length === 1
        ? last.goals[last.picks[0]]
        : undefined
      : last.goals.length === 1
        ? last.goals[0]
        : undefined;
    if (another.test(lower) && (sole || last.picks)) {
      const days = (sole ?? last.goals[0]).days;
      const about = last.wish ?? '';
      const topic: Topic | undefined = last.topic
        ? [/(?!)/, last.topic, '']
        : topicsIn(about)[0];
      const titles = last.picks && topic ? related(topic, about) : [];
      const swapped =
        titles.length > 1
          ? replace(
              titles.map((title) => ideaGoal(title, days)),
              pick(['Try these on for size.', 'More from the pond. Pick what fits.']),
              { topic: topic?.[1], picks: [0] },
            )
          : offerIdea(
              pick(['How about this one?', 'Try this on for size.']),
              last.topic ?? topic?.[1],
              undefined,
              days,
              true,
            );
      return last.wish ? dreamt(swapped, last.wish) : swapped;
    }
    if (sole) {
      const goal = sole;
      if (smaller.test(lower) || bigger.test(lower)) {
        const title = rescale(goal.title, smaller.test(lower) ? 0.5 : 2);
        if (title)
          return replace(
            [{ ...goal, title }],
            smaller.test(lower) ? 'Smaller it is.' : 'Bigger it is.',
          );
        if (smaller.test(lower))
          return offerIdea('Smaller, then. This one?', last.topic ?? 'easy', undefined, goal.days, true);
      }
      if (filler.test(lower))
        return replace([goal], 'I’d go with this one. Add it?');
      if (/^(?:why|how come|what for|what's the point|why this|why that|למה)$/.test(lower))
        return replace(
          [goal],
          'Small enough to do on a rough day. That’s how habits stick. Add it?',
        );
      if (recent) {
        const said = lower
          .replace(/^(?:(?:ok|okay|yes|yeah|sure|fine)[, ]+)?(?:but )?/, '')
          .replace(/^(?:what about|how about|maybe|let's do|let's say|let's try|try|make it|i'd rather|i prefer)\s+/, '');
        const count = /^(?:for |do )?(\d{1,3})(?:\s*([a-z\u0590-\u05FF-]+))?$/.exec(said);
        const current = /\b(\d{1,3}|one|two|three|four|five|ten)(\s+|-)([a-z]+)/i.exec(
          goal.title,
        );
        if (
          count &&
          current &&
          (!count[2] ||
            count[2].slice(0, 3) === current[3].slice(0, 3).toLowerCase() ||
            (/^דק/.test(count[2]) && /^min/i.test(current[3])))
        )
          return replace(
            [{ ...goal, title: setCount(goal.title, current, Number(count[1]) || 1) }],
            'How does this look?',
          );
        const cue = cueOf(said);
        if (cue && !goal.time)
          return replace(
            [
              {
                ...goal,
                title: cueTail.test(goal.title)
                  ? goal.title.replace(cueTail, ' ' + cue)
                  : goal.title + ' ' + cue,
              },
            ],
            'How does this look?',
          );
        const also = /(?:^|\s)(?:too|also|as well|גם)(?=\s|$)/.test(lower);
        const body = text
          .replace(/^(?:(?:ok|okay|yes|yeah|sure|fine)[, ]+)?(?:but )?/i, '')
          .replace(/^(?:(?:actually|make (?:that|it)|change (?:that|it) to|what about|how about|maybe|no|only|just|בעצם)[, ]+)+/i, '')
          .replace(/(?:^|\s)(?:too|also|as well|instead|please|only|גם)(?=\s|$)/gi, ' ')
          .replace(/^\s*(\d{1,2})\s*$/, 'at $1');
        const half = goal.time && halfOf(plain(body));
        if (half) {
          const hour = Number(goal.time.slice(0, 2));
          return replace(
            [
              {
                ...goal,
                time:
                  pad((hour % 12) + (half === 'pm' ? 12 : 0)) + goal.time.slice(2),
              },
            ],
            'How does this look?',
            { choices: undefined },
          );
        }
        const when = read(body);
        const rest = when.rest
          .replace(/\b(?:to|on|for|at|it|that|and|every|in the|this|morning|afternoon|evening|night)\b/gi, '')
          .replace(/[,\s]/g, '');
        if (when.found && !when.unsupported && !rest) {
          const named = namedDays(when, goal);
          const days = named.length
            ? also
              ? daily.filter(
                  (d) => named.indexOf(d) >= 0 || goal.days.indexOf(d) >= 0,
                )
              : named
            : when.times
              ? suggestedDays(when.times, when.weekend)
              : when.date
                ? []
                : goal.days;
          const revised = reschedule(goal, when, days);
          const label = flip(when);
          return replace([revised], 'How does this look?', {
            choices: label ? [label] : last.choices,
          });
        }
      }
      if (recent && pronounStart.test(text) && !read(text).found && !unwrap(text).kind)
        return say('Got it. Tell me what would fit better, or ask for another idea.');
    } else if (recent) {
      const body = text.replace(/^(?:all(?: of them)?|everything|them|both)\s+/i, '');
      const when = read(body);
      if (when.found && !when.unsupported && !when.rest.replace(/\b(?:to|on|for|at)\b|[,\s]/gi, ''))
        return replace(
          last.goals.map((goal) =>
            reschedule(goal, when, when.days.length ? when.days : goal.days),
          ),
          'How do these look?',
        );
    }
  }

  if (last?.clarification && !last.proposal && recent) {
    const needs = last.needs ?? 'half';
    const stash = unwrap(last.clarification);
    const answer = read(/^\d{1,2}(?::[0-5]\d)?$/.test(lower) ? 'at ' + lower : text);
    const bare = !answer.rest.replace(/\b(?:at|on|in the|this)\b|[,\s]/gi, '');
    if (needs === 'half') {
      const half =
        halfOf(lower) ??
        (answer.time && bare
          ? Number(answer.time.slice(0, 2)) >= 12
            ? 'pm'
            : 'am'
          : undefined);
      if (half) return single(last.clarification, stash, half);
    } else if (needs === 'time') {
      if (answer.time && bare) {
        const merged = single(
          last.clarification,
          { ...stash, text: stash.text + ' ' + (/^\d/.test(lower) ? 'at ' + lower : text) },
        );
        return merged;
      }
      if (no.test(lower) || filler.test(lower))
        return single(last.clarification, { ...stash, reminder: false });
    } else if (!yes.test(lower) && !no.test(lower) && !filler.test(lower)) {
      const mine = unwrap(text);
      return single(text, {
        ...mine,
        reminder: stash.reminder || mine.reminder,
        text: mine.text + ' ' + stash.text,
      });
    }
  }

  if (recent && last?.askingAbout === 'which' && last.clarification) {
    const batch = history
      .filter((item) => item.goals.length > 1 && !item.proposal && !!item.batchId)
      .pop();
    if (batch) {
      const key = normalizeIdeaText(text);
      const place = /^(?:the )?(first|second|third|fourth|last)(?: one)?$/.exec(lower);
      const exact = batch.goals.filter((goal) => normalizeIdeaText(goal.title) === key);
      const loose = batch.goals.filter(
        (goal) => key.length > 2 && normalizeIdeaText(goal.title).indexOf(key) >= 0,
      );
      const spot = place
        ? place[1] === 'last'
          ? batch.goals.length - 1
          : ['first', 'second', 'third', 'fourth'].indexOf(place[1])
        : -1;
      const goal =
        exact.length === 1
          ? exact[0]
          : loose.length === 1
            ? loose[0]
            : batch.goals[spot];
      if (goal?.id) {
        const when = read(last.clarification);
        const named = namedDays(when, goal);
        const days = named.length
          ? named
          : when.times
            ? suggestedDays(when.times, when.weekend)
            : goal.days;
        return [
          ...history,
          {
            ...turn,
            updated: true,
            batchId: batch.batchId,
            previous: goal,
            goals: [reschedule(goal, when, days)],
          },
        ];
      }
      if (no.test(lower) || softUndo.test(lower)) return say('No problem. Left as is.');
    }
  }
  if (
    recent &&
    last?.askingAbout &&
    last.askingAbout !== 'reminder' &&
    (no.test(lower) || /^(?:none|nothing|neither|none of them|כלום|אף אחד)$/.test(lower))
  )
    return say('No problem. I’m here when you want one.');
  if (recent && last?.askingAbout === 'workout') {
    if (filler.test(lower)) return wish('walk');
    if (
      running.test(text) ||
      /\b(?:walk(?:ing)?|strength|weights|gym|yoga|swim(?:ming)?|cycling|bike|pilates|dance|dancing|stretch(?:ing)?)\b|אימון|הליכה|יוגה|שחייה/i.test(
        text,
      )
    ) {
      const activity = text.replace(/^(?:an?|some|maybe|i think)\s+/i, '');
      return /\b(?:yoga|swim|swimming|cycling|bike|pilates|dance|dancing)\b/i.test(activity)
        ? propose(
            [ideaGoal('Do 10 minutes of ' + activity.toLowerCase().replace(/^(?:go |do )/, ''), [1, 3, 5])],
            'How does this routine look?',
          )
        : wish(activity);
    }
  }
  if (recent && last?.askingAbout === 'step' && filler.test(lower))
    return offerIdea('No pressure. Maybe this?', 'easy');

  // Only treat short confirmations as titles after resolving pending prompts.
  if (text.length <= 2 && text.toLowerCase() === lower && yes.test(lower)) {
    turn.goals = [ideaGoal(text, [])];
    return [...history, turn];
  }

  let target: Turn | undefined;
  for (let i = history.length - 1, skipped = 0; i >= 0; i -= 1) {
    const item = history[i];
    if (item.goals.length) {
      if (
        !item.proposal &&
        item.goals.length === 1 &&
        item.goals[0].id &&
        item.batchId &&
        turn.at - item.at < 30 * 60 * 1000
      )
        target = item;
      break;
    }
    if ((skipped += 1) > 2) break;
  }
  const chatter =
    yes.test(lower) ||
    no.test(lower) ||
    filler.test(lower) ||
    greeting.test(lower) ||
    thanks.test(lower) ||
    softUndo.test(lower);

  if (!chatter) {
    const negated = /^(?:no[,.]?\s+)?not [^,]+,\s*(.+)$/i.exec(text);
    let body = negated ? negated[1] : text;
    const before = body;
    body = body.replace(
      /^(?:(?:(?:actually|wait|sorry|hmm|oh|i meant?|i mean|בעצם|רגע|סליחה)(?=[,.!\s])[,.!]*|(?:no|nope|לא)(?:[,.!]+|(?=\s+(?:actually|wait|sorry|i meant?|i mean|בעצם)\b)))\s*)+/i,
      '',
    );
    const loose = /^(?:no|nope|לא)\s+(.+)$/i.exec(body);
    if (loose) {
      const tail = read(loose[1]);
      if (
        tail.found &&
        !tail.unsupported &&
        !tail.rest.replace(/\b(?:to|on|for|at|it|that|and)\b|[,\s]/gi, '')
      )
        body = loose[1];
    }
    const prefixed = !!negated || body !== before;
    const commanded = body;
    body = body.replace(
      /^(?:please )?(?:(?:make|move|change|set|put|push|switch|shift|do|reschedule)\s+(?:it|that|this|the (?:task|goal))|reschedule|push)\s*(?:to|for|on|at|as)?\s+|^(?:תעביר|תעבירי|להעביר|תשנה|תשני)(?: את זה)?\s+ל?/i,
      '',
    );
    const command = body !== commanded;
    const also = /(?:^|\s)(?:too|also|as well|גם)(?=\s|$)/i.test(body);
    const core = body
      .replace(/(?:^|\s)(?:too|as well|instead|please|pls|rather)(?=\s|$)/gi, ' ')
      .replace(/[,\s]+(?:actually|i mean|i meant)\s*$/i, '')
      .replace(/^\s*(?:גם|also)\s+(?=\S+$)/i, '')
      .trim()
      .replace(/^(\d{1,2})$/, 'at $1');
    const when = read(core, undefined);
    const leftover = when.rest
      .replace(/\b(?:to|on|for|at|it|that|only|just|and|in the|this|morning|afternoon|evening|night|all of them|all|them|both|everything)\b/gi, '')
      .replace(/[,\s]/g, '');
    const scheduleOnly = when.found && !when.unsupported && !leftover;

    if (target) {
      const goal = target.goals[0];
      const update = (revised: Goal, choices?: string[]): Turn[] => [
        ...history,
        {
          ...turn,
          updated: true,
          batchId: target?.batchId,
          previous: goal,
          goals: [revised],
          choices,
        },
      ];
      const rename =
        /^(?:rename (?:it|that|this)(?: to)?|call (?:it|that) |change (?:the )?(?:name|title) to |(?:the )?(?:name|title) (?:is|should be) )\s*(.+)$/i.exec(
          body,
        );
      if (rename) return update({ ...goal, title: rename[1].trim() });
      if (
        /^(?:and |also |please )?(?:remind me|add (?:a )?reminder|set (?:a )?reminder|with (?:a )?reminder|make it a reminder|notify me|תזכיר לי|תזכירי לי|עם תזכורת)(?: (?:for|about|of) (?:it|that|this))?$/i.test(
          lower,
        )
      )
        return goal.time
          ? update({ ...goal, reminder: true })
          : say('What time should I remind you?', { askingAbout: 'reminder' });
      if (/^(?:no reminder|don't remind me|remove (?:the )?reminder|without (?:a )?reminder|בלי תזכורת)$/.test(lower))
        return update({ ...goal, reminder: false });
      const half = goal.time ? halfOf(plain(core)) : undefined;
      if (half) {
        const hour = Number(goal.time.slice(0, 2));
        const time = pad((hour % 12) + (half === 'pm' ? 12 : 0)) + goal.time.slice(2);
        return time === goal.time
          ? say('Already set for ' + goal.time + '.')
          : update({ ...goal, time });
      }
      const remindAt =
        /^(?:and |also )?(?:remind me|with (?:a )?reminder|add (?:a )?reminder|set (?:a )?reminder|תזכיר לי|תזכירי לי|עם תזכורת)\s+(.+)$/i.exec(
          body,
        );
      const timed = remindAt ? read(remindAt[1]) : undefined;
      if (timed?.time && !timed.rest.replace(/\b(?:at|on)\b|\s/gi, ''))
        return update({
          ...goal,
          reminder: true,
          time: timed.time,
          date: (!goal.days.length && timed.date) || goal.date,
        });
      if (scheduleOnly) {
        const named = namedDays(when, goal);
        if (
          goal.days.length &&
          !named.length &&
          !when.times &&
          !when.every &&
          when.date &&
          !when.time
        )
          return say('This one repeats. Tap its card to pick which days change.');
        const days = named.length
          ? also
            ? daily.filter(
                (d) => named.indexOf(d) >= 0 || goal.days.indexOf(d) >= 0,
              )
            : named
          : when.times
            ? suggestedDays(when.times, when.weekend)
            : goal.days;
        const revised = {
          ...reschedule(goal, when, days),
          reminder: goal.reminder || (last?.askingAbout === 'reminder' && !!when.time),
        };
        if (
          sameEvery(revised.every, goal.every) &&
          revised.date === goal.date &&
          revised.time === goal.time &&
          revised.days.join() === goal.days.join() &&
          revised.reminder === goal.reminder
        )
          return say('Already set that way.');
        const label = flip(when);
        return update(revised, label ? [label] : undefined);
      }
      if ((prefixed || command) && core && /[a-z\u0590-\u05FF]/i.test(core)) {
        if (/^(?:also|and|plus)\s/i.test(core)) return fresh(core.replace(/^(?:also|and|plus)\s+/i, ''));
        const info = unwrap(core);
        const parsed = read(info.text);
        const said = parsed.rest || info.text;
        const lead = /^(?:to\s+)?(pick up|sign up|go to|\S+)\s+\S/i.exec(goal.title);
        const title =
          !verbLed(said) && !info.changed && verbLed(goal.title) && lead && wordCount(said) <= 4
            ? lead[1] + ' ' + said
            : said;
        if (command || verbLed(title) || wordCount(title) <= 6)
          return update({
            ...goal,
            title: cap(title),
            date: (!goal.days.length && parsed.date) || goal.date,
            time: parsed.time ?? goal.time,
          });
      }
      const extra = /^(?:oh )?(?:and also|and|also|plus|with|\+|&|וגם|גם)\s+(.+)$/i.exec(body);
      if (extra) {
        const addition = extra[1].trim();
        if (
          verbLed(goal.title) &&
          !verbLed(addition) &&
          wordCount(addition) <= 3 &&
          !read(addition).found &&
          (goal.title + ' and ' + addition).length <= 100
        )
          return update({
            ...goal,
            title:
              goal.title + (/[\u0590-\u05FF]/.test(addition) ? ' ו' : ' and ') + addition,
          });
        return fresh(addition);
      }
    } else {
      const lastSaved = history.filter((item) => item.goals.length && !item.proposal).pop();
      const list = !!lastSaved && lastSaved.goals.length > 1 && lastSaved === last;
      if (scheduleOnly && (command || prefixed || list)) {
        const batch = lastSaved && lastSaved.goals.length > 1 ? lastSaved : undefined;
        const titles = batch ? batch.goals.map((goal) => goal.title) : [];
        const keys = titles.map(normalizeIdeaText);
        if (
          batch?.batchId &&
          !/\b(?:all|both|everything|them)\b/i.test(body) &&
          turn.at - batch.at < 30 * 60 * 1000 &&
          titles.length <= 4 &&
          batch.goals.every((goal) => !!goal.id && goal.title.length <= 28) &&
          keys.every((key, i) => keys.indexOf(key) === i)
        )
          return say('Which one?', {
            askingAbout: 'which',
            clarification: core,
            choices: titles,
          });
        return say(
          list || (lastSaved && lastSaved.goals.length > 1)
            ? 'Tap the one you want to change.'
            : 'Which one? Tap its card to change it.',
        );
      }
      if (prefixed && body && body !== text && !negated) return fresh(body);
    }
  }

  return fresh(text);
}

const sendWords =
  /^(?:send(?: it| invite| the invite)?|invite (?:him|her|them)|שלח|תשלח|תשלחי)$/;
const asGoal = /^add (?:it |this |that )?as (?:a|its own) goal$/;
const places = ['first', 'second', 'third', 'fourth'];

function inviteTurn(
  history: Turn[],
  input: string,
  date: string | undefined,
  facts: ChatFacts,
): Turn[] | null {
  const text = input.trim();
  if (!text || text.length > 200) return null;
  const last = history[history.length - 1];
  const turn: Turn = { at: Date.now(), text, goals: [] };
  const lower = plain(text);
  const friends = facts.friends;
  const declined = no.test(lower) || softUndo.test(lower);
  const say = (reply: string, extra?: Partial<Turn>): Turn[] => [
    ...history,
    { ...turn, ...extra, reply },
  ];
  const quote = (title: string) => '“' + title + '”';
  const bonus = facts.bonus
    ? ' You each catch ' +
      facts.bonus +
      (facts.bonus === 1 ? ' bonus fly' : ' bonus flies') +
      ' when you both finish it.'
    : '';
  type Target = { id?: string; title: string };
  const ask = (friend: ChatFriend, goal: Target, raw?: string) => {
    const name = friendLabel(friend);
    return say(
      raw
        ? 'Invite ' + name + ' to ' + quote(goal.title) + ', or add ' + quote(cap(raw)) + ' as its own goal?'
        : 'Invite ' + name + ' to ' + quote(goal.title) + '?' + bonus,
      {
        invite: {
          step: 'ask',
          goalId: goal.id,
          title: goal.title,
          friendId: friend.id,
          name,
          raw,
        },
        choices: [raw ? 'Add as a goal' : 'Not now'],
      },
    );
  };
  const who = (goal: Target, name?: string, pool?: ChatFriend[]) => {
    const list = pool ?? friends ?? [];
    if (!list.length)
      return say(
        (name ? name + ' isn’t in your friends yet.' : 'No friends here yet.') +
          ' Send ' +
          (name || 'someone') +
          ' a link to join you on ' +
          quote(goal.title) +
          '?',
        {
          invite: { step: 'link', goalId: goal.id, title: goal.title, name },
          choices: ['Not now'],
        },
      );
    return say(
      name
        ? 'I don’t see ' + name + ' in your friends. Pick a friend, or send ' + name + ' a link.'
        : pool
          ? 'Which one?'
          : 'Who should I invite?',
      {
        invite: { step: 'who', goalId: goal.id, title: goal.title, name },
        choices: friendLabels(list).slice(0, 6),
      },
    );
  };

  let saved: Turn | undefined;
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const item = history[i];
    if (!item.goals.length || item.proposal) continue;
    if (
      item.batchId &&
      item.goals.every((goal) => !!goal.id) &&
      turn.at - item.at < 30 * 60 * 1000
    )
      saved = item;
    break;
  }

  const pending =
    last?.invite && !last.invite.bondId && !last.goals.length && turn.at - last.at < 30 * 60 * 1000
      ? last.invite
      : undefined;
  if (pending) {
    const goal = { id: pending.goalId, title: pending.title ?? '' };
    if (pending.step === 'ask') {
      if (yes.test(lower) || sendWords.test(lower))
        return [
          ...history,
          { ...turn, invite: { ...pending, step: 'send', raw: undefined } },
        ];
      if (pending.raw && asGoal.test(lower))
        return converse(history, cap(pending.raw), date, { ...facts, literal: true });
      if (declined) return say('No problem. Not sent.');
    } else if (pending.step === 'link') {
      if (declined) return say('No problem.');
    } else if (pending.step === 'who') {
      if (declined) return say('No problem. Not sent.');
      const found = matchFriends(text, friends ?? []);
      if (found.length === 1) return ask(found[0], goal);
      if (found.length > 1) return who(goal, undefined, found);
      if (
        wordCount(text) <= 2 &&
        /^[a-z\u0590-\u05FF][a-z\u0590-\u05FF'’ .-]*$/i.test(text) &&
        !verbLed(text) &&
        !yes.test(lower) &&
        !filler.test(lower) &&
        !parseWhen(text, { now: facts.now ?? new Date(), base: date, weekend: facts.weekend }).found
      )
        return who(goal, cap(text));
    } else if (pending.step === 'goal') {
      if (declined) return say('No problem. Not sent.');
      const batch = saved?.goals ?? [];
      const key = normalizeIdeaText(text);
      const place = /^(?:the )?(first|second|third|fourth|last)(?: one)?$/.exec(lower);
      const exact = batch.filter((item) => normalizeIdeaText(item.title) === key);
      const loose = batch.filter(
        (item) => key.length > 2 && normalizeIdeaText(item.title).indexOf(key) >= 0,
      );
      const picked =
        exact.length === 1
          ? exact[0]
          : loose.length === 1
            ? loose[0]
            : place
              ? batch[place[1] === 'last' ? batch.length - 1 : places.indexOf(place[1])]
              : undefined;
      if (picked) {
        const friend = (friends ?? []).filter((f) => f.id === pending.friendId)[0];
        return friend ? ask(friend, picked) : who(picked, pending.name);
      }
    }
  }

  const request = inviteRequest(text);
  if (request) {
    const weak = request.kind === 'name' && !request.strong;
    if (!saved) return weak ? null : say('Tell me the goal first, then who to invite.');
    if (!friends)
      return weak ? null : say('I can’t see your friends right now. Try again in a moment.');
    const goals = saved.goals;
    let found: ChatFriend[] = [];
    let name = '';
    if (request.kind === 'name') {
      found = matchFriends(request.who, friends);
      if (!found.length) {
        if (weak) return null;
        name = cap(request.who);
      }
    } else if (request.kind === 'pronoun') {
      found = mentioned(goals.map((goal) => goal.title).join(' , '), friends);
      if (!found.length)
        name = cap(goals.map((goal) => nameIn(goal.title)).filter(Boolean)[0] ?? '');
    }
    const one = found.length === 1 ? found[0] : undefined;
    let goal = goals.length === 1 ? goals[0] : undefined;
    const about = one
      ? goals.filter((item) => mentioned(item.title, [one]).length > 0)
      : name
        ? goals.filter((item) => nameIn(item.title).toLowerCase() === name.toLowerCase())
        : [];
    if (!goal && about.length === 1) goal = about[0];
    if (!goal)
      return say('Which goal?', {
        invite: {
          step: 'goal',
          friendId: one?.id,
          name: one ? friendLabel(one) : name || undefined,
        },
        choices: goals.slice(0, 4).map((item) => item.title),
      });
    if (one)
      return ask(one, goal, request.unsure && !about.length ? text : undefined);
    if (found.length > 1) return who(goal, undefined, found);
    return who(goal, name || undefined);
  }

  const tail = trailingInvite(text);
  if (tail && friends) {
    let friend: ChatFriend | undefined;
    let name = '';
    if (tail.pronoun) {
      const pool = mentioned(tail.rest, friends);
      if (pool.length === 1) friend = pool[0];
      else if (!pool.length) name = cap(nameIn(tail.rest));
    } else {
      const pool = matchFriends(tail.who, friends);
      if (pool.length === 1 && mentioned(tail.rest, pool).length) friend = pool[0];
    }
    if (friend || name) {
      const next = converse(history, tail.rest, date, facts);
      const made = next[next.length - 1];
      if (next.length === history.length + 1 && made.goals.length === 1 && !made.updated)
        return [
          ...history,
          {
            ...made,
            text,
            invite: friend
              ? { step: 'ask', friendId: friend.id, name: friendLabel(friend) }
              : { step: 'link', name },
          },
        ];
    }
  }
  return null;
}

const followUp =
  /^(?:actually|wait|sorry|no|nope|not|make|move|change|set|and|also|plus|with|instead|oh|remind|rename|call it|only|just|בעצם|רגע|סליחה|לא|וגם|גם|עם|תעבירי?|תזיזי?|תשני?|תזכירי?|ו[א-ת]+)(?=[\s,.!]|$)/i;

function clearTurn(input: string, date: string | undefined, facts: ChatFacts): Turn | null {
  const now = facts.now ?? new Date();
  const text = input.trim();
  const words = plain(text);
  if ([yes, no, filler, greeting, thanks, laugh, bye, finished, helpWords, howAreYou, whoAreYou, fond,
    joke, softUndo, another, smaller, bigger, ideaRequest, listQuestion, encouragement, lowEnergy,
    firstQuestion, past].some((pattern) => pattern.test(words))) return null;
  if (rude.test(words) || (moodOf(text) && !verbLed(text))) return null;
  const found = clearTasks(text, {
    now, base: date, weekend: facts.weekend, friends: facts.friends,
    taken: facts.tasks?.map((task) => task.text),
  });
  if (!found) return null;
  const goals = found.tasks.map((task): Goal => {
    const [tag, emoji] = classify(task.raw);
    return fitTitle({
      title: task.title, date: task.date ?? date ?? ymdLocal(now), time: task.time,
      days: task.days, every: task.every, reminder: task.reminder ?? false, tag, emoji, done: false,
    });
  });
  const turn: Turn = { at: Date.now(), text, goals, certain: true, invite: found.invite };
  const label = goals.length === 1 ? flip(found.tasks[0].when) : undefined;
  if (label) turn.choices = [label];
  return turn.invite ? turn : withGuest(turn, facts.friends);
}

function withGuest(turn: Turn, friends?: ChatFriend[]): Turn {
  if (!friends?.length || turn.invite || turn.updated || turn.proposal) return turn;
  for (let at = 0; at < turn.goals.length; at += 1) {
    const friend = guest(turn.goals[at].title, friends);
    if (friend)
      return { ...turn, invite: { step: 'ask', friendId: friend.id, name: friendLabel(friend), at } };
  }
  return turn;
}

export function respond(
  history: Turn[],
  input: string,
  date?: string,
  facts: ChatFacts = {},
): Turn[] {
  const invited = facts.literal ? null : inviteTurn(history, input, date, facts);
  if (invited) return invited;
  const lead = facts.literal ? undefined : leadTime(input);
  const last = history[history.length - 1];
  const recent = last && Date.now() - last.at < 30 * 60 * 1000;
  const offset = lead?.offset ?? (recent ? last.pendingOffset : undefined);
  const ask = (reply: string) => [...history, { at: Date.now(), text: input, goals: [], reply, pending: input }];
  if (lead && !lead.offset) return [...history, {
    at: Date.now(), text: input, goals: [], offsetChoice: lead.phrase,
    reply: 'How early should I remind you?',
    choices: ['5 min', '10 min', '15 min', '30 min', '1 hour'],
  }];
  if (recent && last.offsetChoice && !facts.literal) {
    const choice = /^(5|10|15|30|60|five|ten|fifteen|thirty|sixty)(?:\s*(?:minutes?|mins?|m))?(?: before)?[.!]?$/i.exec(input);
    const minutes = choice?.[1] ?? (/^(?:1|one|an?)\s*(?:hour|hr|h)$/i.test(input) ? '60' : '');
    if (minutes) {
      const complete = last.text.replace(last.offsetChoice, minutes + ' minutes before');
      if (leadTime(complete)?.offset) {
        const next = respond(history, complete, date, facts);
        return [...next.slice(0, -1), { ...next[next.length - 1], text: input }];
      }
    }
  }
  const body = lead?.body;
  if (lead && !body && !editTarget(history)) return ask('Which task should I remind you about?');
  const waiting = recent && (last.proposal || last.clarification || last.pending || last.pendingOffset ||
    last.askingAbout || last.offsetChoice || (last.invite && !last.goals.length));
  const read = facts.literal || waiting || (editTarget(history) && followUp.test(input.trim()))
    ? null : clearTurn(input, date, facts);
  if (read) return [...history, read];
  const editing = !!lead && (!body || /^(?:actually|move|make|change|reschedule|בעצם|תעביר)/i.test(body));
  if (!facts.literal && !editing && !removeReminder.test(input)) {
    const list = spokenList(input, lead, date, facts);
    if (list) return [...history, list];
  }
  const negative = !facts.literal && removeReminder.test(input);
  const request = negative
    ? input.replace(/(?:^|[., ]+)(?:and )?(?:don['’]t|do not|never) (?:remind|notify|ping) me(?: \d+ (?:minutes?|mins?) before(?:hand)?)?[.!]?$/i, '').trim() || 'no reminder'
    : input;
  if (negative && request === 'no reminder' && !editTarget(history))
    return [...history, { at: Date.now(), text: input, goals: [], reply: 'Which task? Tap its card to remove the reminder.' }];
  const cleaned = facts.literal ? input : taskPhrase(request);
  const value = lead
    ? editing ? body || 'remind me' : 'remind me to ' + body
    : (cleaned === request ? cleaned : cap(cleaned)).replace(/^(actually[, ]+)?let['’]s make (it|that) (\d{1,2})(?: instead)?[.!]?$/i, 'make $2 $3');
  const next = converse(history, value, date, facts);
  const made = next[next.length - 1];
  if (value !== input) made.text = input;
  if (offset && made.clarification) made.pendingOffset = offset;
  if (lead && made.askingAbout === 'reminder') {
    made.pendingOffset = offset;
    made.reply = 'What time does it start?';
  } else if (lead && editing && !made.updated) {
    return ask('What time should I use for this task?');
  }
  if (lead && made.goals.length > 1) return ask('Which task should have the reminder?');
  made.goals = made.goals.map((goal) => {
    const useOffset = offset && goal.time && (lead || (goal.reminder && (made.updated || last?.clarification)));
    if (negative) return fitTitle({ ...goal, reminder: false });
    return fitTitle(useOffset ? { ...goal, reminder: offset } : goal);
  });
  if (
    !facts.friends?.length ||
    next.length !== history.length + 1 ||
    made.goals.length !== 1 ||
    made.updated ||
    made.invite
  )
    return next;
  const friend = guest(made.goals[0].title, facts.friends);
  return friend
    ? [
        ...history,
        {
          ...made,
          invite: { step: 'ask', friendId: friend.id, name: friendLabel(friend) },
        },
      ]
    : next;
}

const helpLine =
  'Tell me a goal and I’ll add it, like “call mom tomorrow at 5pm” or “gym every Monday”. Or change one, like “move gym to Friday” or “add a note to groceries”.';
const unknownLine = goalQuestion('goal');

export function isCurrent(history: Turn[], index: number) {
  const turn = history[index];
  if (!turn.goals.length || turn.proposal) return false;
  const id = turn.goals.length === 1 ? turn.goals[0].id : undefined;
  return !history
    .slice(index + 1)
    .some((later, offset) =>
      later.updated && (id ? later.goals[0]?.id === id : offset === 0),
    );
}
