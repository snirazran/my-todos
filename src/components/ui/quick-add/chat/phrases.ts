const verbs: Record<string, 1> = {};
'add answer apply approve arrange ask assemble attend backup bake bathe book borrow bring brush build buy call cancel carry change charge check choose clean clear close collect compare complete confirm contact cook copy create cut decide declutter defrost delete deliver deposit design do donate download draft draw drink drive drop dust eat edit email empty exercise feed fetch file fill find finish fix floss fold follow forward get give go grab hang hire install invite iron jog journal learn leave listen load lock look mail make measure meditate meet message mop move mow nap order organize organise pack paint pay phone pick plan plant play post practice practise prep prepare print publish put read rebook record recycle refill register remove renew rent repair replace reply research reschedule reserve respond return review ride run save scan schedule search sell send set sew share shave ship shop shower sign sort start stop stretch study submit sweep swim take talk tell test text throw tidy track transfer translate trim try turn unpack update upload vacuum visit wake walk wash watch water wipe work wrap write train sleep lift hydrate relax rest breathe cycle bike hike dance stand climb pray sing speak code focus unplug'
  .split(' ')
  .forEach((verb) => {
    verbs[verb] = 1;
  });

const notVerbs =
  /^(?:לימונ?(?:ים|ן)?|לחמני(?:ה|ות)|לביב(?:ה|ות)|לקוח(?:ות|ה)?|לימוד(?:ים)?|לוויה|לילה|לילות|לקראת|לפני|לאחר|ליום|לשבת|למחר|להיום|למחרתיים|לגבי|לבד|לעומת|למרות)$/;
export function verbLed(text: string) {
  const first = (text.trim().replace(/^to\s+/i, '').split(/\s+/)[0] || '').replace(/[,.;:!?]+$/, '');
  return (
    !!verbs[first.toLowerCase().replace(/[^a-z]/g, '')] ||
    (/^(?:ל[א-ת]{3,}|לתת)$/.test(first) && !notVerbs.test(first))
  );
}
export const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
export const cap = (text: string) =>
  /^[a-z]/.test(text) ? text[0].toUpperCase() + text.slice(1) : text;

export type Wrapped = {
  text: string;
  reminder: boolean;
  asked: boolean;
  kind: '' | 'must' | 'should' | 'want';
  changed: boolean;
};
export function unwrap(input: string): Wrapped {
  let text = input.trim();
  let reminder = false;
  let asked = false;
  let changed = false;
  let kind: Wrapped['kind'] = '';
  const strip = (pattern: RegExp) => {
    const match = pattern.exec(text);
    if (!match || match[0].length >= text.length) return false;
    text = text.slice(match[0].length);
    changed = true;
    return true;
  };
  const tails = () => {
    for (let i = 0; i < 3; i += 1) {
      const next = text
        .replace(
          /[,\s]+(?:please|pls|plz|thanks|thank you|thx|for me|בבקשה|תודה)[.!]*$/i,
          '',
        )
        .replace(
          /\s+(?:to|on|in) (?:my|the|our) (?:list|tasks|to-?do(?: list)?|board|goals)[.!]*$/i,
          '',
        );
      if (next === text) break;
      text = next;
      changed = true;
    }
  };
  tails();
  strip(/^(?:היי|הי|שלום|אהלן|בוקר טוב|צהריים טובים|ערב טוב)[,!.\s]+(?=\S+\s+\S)/);
  for (let i = 0; i < 5; i += 1) {
    if (strip(/^(?:תוסיפי?|תרשום|תרשמי|תכתוב|תכתבי|תכניסי?)(?: לי)? (?:לרשימה|למשימות|ליומן)(?: שלי)?(?: את)?[:,]?\s+(?=\S)/)) continue;
    if (strip(/^(?:תוסיפי?|תרשום|תרשמי|תכתוב|תכתבי|תכניסי?|להוסיף)(?: לי)?(?: (?:ש(?:אני )?(?:צריך|צריכה|חייבת?)))?[:,]?\s+(?=\S+\s+\S|ל[א-ת]{3,})/)) continue;
    if (
      strip(
        /^(?:(?:hey |hi |ok |okay )?frog(?:gy)?[,:!]?\s+|please\s+|pls\s+|plz\s+|בבקשה\s+)/i,
      )
    )
      continue;
    if (
      strip(
        /^(?:i think|i guess|i suppose|i feel like|maybe|perhaps|probably)\s+(?=(?:i|we)(?:\s|['’]))/i,
      )
    )
      continue;
    if (strip(/^(?:can|could|would|will) (?:you|u) (?:please |pls )?(?:also )?/i)) {
      asked = true;
      continue;
    }
    if (strip(/^i (?:want|need|would like|['’]d like) you to\s+/i)) {
      asked = true;
      continue;
    }
    if (
      strip(
        /^(?:new )?(?:task|todo|to-do|to do|goal|reminder|note|משימה)\s*[:\-–]\s*/i,
      ) ||
      strip(/^new (?:task|goal|todo|to-do)\s+/i) ||
      strip(
        /^(?:add|create|make|set|put|note|log|save|schedule|תוסיף|תוסיפי|להוסיף)(?: me)?(?: an?| the| my)?(?: new)? (?:task|goal|todo|to-do|to do|habit|item|משימה|מטרה)(?: (?:to|for|called|named|that says|saying))?:?\s+/i,
      ) ||
      strip(/^(?:add|תוסיף|תוסיפי|להוסיף)[:,]?\s+(?!.*\sto (?:the|my|our)\s)/i)
    )
      continue;
    if (
      strip(
        /^(?:remind me|don['’]t let me forget|reminder|set (?:a |an )?(?:reminder|alarm)|תזכיר לי|תזכירי לי|תזכורת|אל תית(?:ן|ני) לי לשכוח(?: את)?)(?:\s+(?:to|that|about|for))?[:,]?\s+/i,
      )
    ) {
      reminder = true;
      continue;
    }
    break;
  }
  const going = /^i(?:['’]?m| am) (?:going to|gonna)\s+/i.exec(text);
  if (going && verbLed(text.slice(going[0].length))) {
    text = text.slice(going[0].length);
    changed = true;
    kind = 'must';
  } else if (
    strip(
      /^(?:i (?:really |just |still |also )?(?:need|have|got|ought) to|i(?:['’]ve| have) got to|i gotta|i must|i(?:['’]ll| will)(?: have to| need to)?|need to|have to|gotta|gonna|got to|must|don['’]?t (?:let me )?forget(?: to)?|do not forget(?: to)?|remember to|make sure (?:to|i|that i)|let['’]?s|time to|i['’]?m supposed to|(?:i )?(?:(?:totally|completely|almost) )?forgot to|(?:(?:אני|אנחנו) )?(?:(?:ממש|כבר|גם) )?(?:צריך|צריכה|צריכים|חייב|חייבת|חייבים)(?: (?:כבר|ממש|גם|פשוט))?|שכחתי(?: (?:לגמרי|שוב))?(?= ל[א-ת]{3,})|לא לשכוח|אל תשכח|אל תשכחי|לזכור)\s+/i,
    )
  )
    kind = 'must';
  else if (strip(/^(?:i (?:really |probably )?should(?: probably| really)?|should)\s+/i))
    kind = 'should';
  if (
    (kind === 'must' || kind === 'should') &&
    strip(/^(?:start|begin|get into|get back (?:in)?to)\s+(?=\w+ing\b)/i)
  )
    kind = 'want';
  else if (
    strip(
      /^(?:i (?:really |just |also )?(?:want|wanna|wish|hope|plan|would like|would love)(?: to)?|i['’]d (?:like|love) to|i(?:['’]?m| am) trying to|i(?:['’]ve| have) been (?:meaning|trying|wanting) to|trying to|i keep (?:forgetting|meaning|trying) to|my (?:goal|plan|resolution|aim) is(?: to)?|help me(?: to)?|אני רוצה|(?:אני )?הייתי רוצה|בא לי|אני שוכח|אני שוכחת|תעזור לי|תעזרי לי|המטרה שלי(?: היא)?)\s+/i,
    )
  ) {
    kind = 'want';
    strip(
      /^(?:start|try|begin|get into|get back (?:in)?to|get better at|work on|להתחיל)\s+/i,
    );
  }
  tails();
  return { text: text.trim(), reminder, asked, kind, changed };
}
