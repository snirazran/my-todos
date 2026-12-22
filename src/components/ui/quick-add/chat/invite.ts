export type ChatFriend = { id: string; name: string; frogName?: string };

export type Invite = {
  step: 'ask' | 'who' | 'goal' | 'link' | 'send' | 'sent';
  goalId?: string;
  title?: string;
  friendId?: string;
  name?: string;
  bondId?: string;
  raw?: string;
  at?: number;
};

export type InviteRequest = {
  who: string;
  kind: 'pronoun' | 'vague' | 'name';
  strong: boolean;
  unsure: boolean;
};

const fold = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\u0590-\u05FF]+/g, ' ')
    .trim();
const first = (text: string) => fold(text).split(' ')[0] || '';

export function friendLabel(friend: ChatFriend) {
  return (
    friend.name.trim().split(/\s+/)[0] ||
    (friend.frogName ?? '').trim() ||
    'your friend'
  );
}

export function friendLabels(friends: ChatFriend[]) {
  const short = friends.map(friendLabel);
  return friends.map((friend, i) =>
    short.filter((label) => label.toLowerCase() === short[i].toLowerCase())
      .length > 1
      ? friend.name.trim() || short[i]
      : short[i],
  );
}

const hebrewSounds: Record<string, string> = {
  ב: 'b', ג: 'g', ד: 'd', ז: 'z', ח: 'k', ט: 't', כ: 'k', ך: 'k', ל: 'l', מ: 'm', ם: 'm', נ: 'n',
  ן: 'n', ס: 's', פ: 'p', ף: 'p', צ: 'z', ץ: 'z', ק: 'k', ר: 'r', ש: 's', ת: 't',
};
function sound(word: string) {
  if (/[\u05d0-\u05ea]/.test(word)) {
    const letters = word.replace(/['’׳]/g, '').split('');
    return letters
      .map((letter, i) => {
        if (i === 0 && /[אע]/.test(letter)) return '*';
        if (i === 0 && letter === 'י') return 'y';
        if (i === 0 && letter === 'ו') return 'b';
        if (i === 0 && letter === 'ה') return 'h';
        if (i === letters.length - 1 && /[אהע]/.test(letter)) return 'A';
        if (i === letters.length - 1 && letter === 'י') return 'I';
        if (i === letters.length - 1 && letter === 'ו') return 'O';
        return hebrewSounds[letter] ?? '';
      })
      .join('')
      .replace(/([a-z])\1+/g, '$1');
  }
  const value = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!value) return '';
  const end = /(?:a|ah|e|eh)$/.test(value) ? 'A' : /(?:i|y|ie|ey|ee)$/.test(value) ? 'I' : /(?:o|u|oo)$/.test(value) ? 'O' : '';
  const body = value
    .replace(/(?:ah|eh|ie|ey|ee|oo|[aeiouy])$/, '')
    .replace(/tch|tz|ts/g, 'z').replace(/sh|sch/g, 's').replace(/ch|kh|ck/g, 'k')
    .replace(/ph/g, 'p').replace(/th/g, 't')
    .replace(/[cqx]/g, 'k').replace(/f/g, 'p').replace(/[vw]/g, 'b').replace(/j/g, 'g');
  return (
    (/^[aeiou]/.test(body) || (!body && end) ? '*' : '') +
    body.replace(/^y/, 'Y').replace(/[aeiouy]/g, '').replace(/(.)h/g, '$1').replace('Y', 'y').replace(/([a-z])\1+/g, '$1') +
    end
  );
}
const otherScript = (a: string, b: string) =>
  /[\u05d0-\u05ea]/.test(a) !== /[\u05d0-\u05ea]/.test(b);
export function soundsAlike(a: string, b: string) {
  if (!otherScript(a, b)) return false;
  const key = sound(a);
  return key.length >= 2 && key === sound(b);
}

const personKeys = (friend: ChatFriend) =>
  [fold(friend.name), first(friend.name)].filter((key) => key.length >= 2);
const frogKey = (friend: ChatFriend) => fold(friend.frogName ?? '');

export function matchFriends(said: string, friends: ChatFriend[]) {
  const key = fold(said);
  if (key.length < 2) return [];
  const people = friends.filter((f) => personKeys(f).indexOf(key) >= 0);
  if (people.length) return people;
  const frogs = friends.filter((f) => frogKey(f) === key);
  if (frogs.length) return frogs;
  const alike = friends.filter((f) =>
    soundsAlike(first(said), first(f.name)) &&
    (key.indexOf(' ') < 0 || soundsAlike(key.split(' ')[1], fold(f.name).split(' ')[1] ?? '')));
  if (alike.length || key.length < 3 || key.indexOf(' ') >= 0) return alike;
  return friends.filter((f) => {
    const name = first(f.name);
    return (
      name.length >= 3 && (name.indexOf(key) === 0 || key.indexOf(name) === 0)
    );
  });
}

export function friendsIn(title: string, friends: ChatFriend[]) {
  const text = ' ' + fold(title) + ' ';
  const people = friends.filter((f) =>
    personKeys(f).some((key) => text.indexOf(' ' + key + ' ') >= 0),
  );
  if (people.length) return people;
  return friends.filter((f) => {
    const key = frogKey(f);
    return key.length >= 3 && text.indexOf(' ' + key + ' ') >= 0;
  });
}

const notNames =
  /^(?:the|my|a|an|some|our|his|her|their|your|me|us|them|him|it|this|that|friends?|family|everyone|everybody|someone|team|kids|work|home|clients?|customers?)$/i;

export function nameIn(title: string) {
  const match =
    /(?:^|\s)(?:with|w\/?|meet(?:ing)?|עם|לפגוש את)\s+([A-Za-z\u0590-\u05FF][A-Za-z\u0590-\u05FF'’-]{1,20})/i.exec(
      title,
    );
  return match && !notNames.test(match[1]) ? match[1] : '';
}

export function mentioned(title: string, friends: ChatFriend[]) {
  const named = friendsIn(title, friends);
  return named.length ? named : matchFriends(nameIn(title), friends);
}

export function companion(title: string, friends: ChatFriend[]) {
  const said = fold(nameIn(title));
  if (!said) return undefined;
  const found = friends.filter((f) => personKeys(f).indexOf(said) >= 0);
  const alike = found.length ? found : friends.filter((f) => soundsAlike(said, first(f.name)));
  return alike.length === 1 ? alike[0] : undefined;
}

export function guest(title: string, friends: ChatFriend[]) {
  const invited =
    /^(?:invite\s+(\S+)(?:\s+and\s+\S+)?\s+(?:to|for|over)\b|להזמין את (\S+)(?:\s+ו\S+)?\s+ל)/i.exec(title.trim());
  return invited ? findFriend(invited[1] ?? invited[2], friends) : companion(title, friends);
}

export function findFriend(said: string, friends: ChatFriend[], inTitle = false) {
  if (inTitle) {
    const pool = mentioned(said, friends);
    return pool.length === 1 ? pool[0] : companion(said, friends);
  }
  const key = fold(said);
  if (key.length < 2) return undefined;
  const people = friends.filter((f) => personKeys(f).indexOf(key) >= 0);
  const pool = people.length ? people : friends.filter((f) => frogKey(f) === key);
  const found = pool.length
    ? pool
    : friends.filter((f) => key.indexOf(' ') < 0 && soundsAlike(key, first(f.name)));
  return found.length === 1 ? found[0] : undefined;
}

const pronoun = /^(?:him|her|them|אותו|אותה|אותם|אותן)$/i;
const vague =
  /^(?:(?:a|my|some|one of my|any)\s+(?:friends?|buddy|buddies|mate|pal)|(?:a\s+)?friend of mine|someone|somebody|anyone|friends|חבר|חברה|חבר שלי|חברה שלי|מישהו)$/i;
const nameWords =
  /^[A-Za-z\u0590-\u05FF][A-Za-z\u0590-\u05FF'’.-]*(?:\s+[A-Za-z\u0590-\u05FF][A-Za-z\u0590-\u05FF'’.-]*)?$/;
const stop =
  /(?:^|\s)(?:to|for|at|on|over|from|and|or|the|a|an|in|with|about|of|all|every|everyone|everybody|guests|people|כל|את|על|כולם)(?:\s|$)/i;
const aside = /friend|buddy|buddies|חבר/i;
const lead =
  /^(?:(?:hey|ok|okay|oh|and|also|then|now|so|אז)[, ]+)*((?:(?:can|could|would|will) you (?:please |pls |also )?|(?:can|could) (?:i|we) |i (?:want|need|would like|['’]d like) (?:you )?to |let['’]?s |please |pls |אפשר |תוכל |תוכלי )?)/i;

const forms: [RegExp, 'linked' | 'plain' | 'share' | 'loose' | 'send'][] = [
  [
    /^invite\s+(.+?)\s+(?:to|for|on|into)\s+(?:it|this|that|this one|that one|the (?:task|goal|plan|date|thing))$/i,
    'linked',
  ],
  [/^invite\s+(.+?)(?:\s+to join(?: me| us)?)?$/i, 'plain'],
  [/^share\s+(?:it|this|that|this one|the (?:task|goal))\s+with\s+(.+)$/i, 'share'],
  [/^(?:team|buddy|pair)\s+up\s+with\s+(.+)$/i, 'share'],
  [/^send\s+(?:it|this|that)\s+to\s+(.+)$/i, 'send'],
  [/^(?:do|make)\s+(?:it|this|that)\s+(?:together\s+)?with\s+(.+)$/i, 'loose'],
  [/^add\s+(.+?)\s+to\s+(?:it|this|that|the (?:task|goal))$/i, 'loose'],
  [
    /^(?:תזמין|תזמיני|להזמין|הזמן|הזמיני|נזמין)\s+(?:את\s+)?(.+?)(?:\s+(?:לזה|למשימה))?$/,
    'plain',
  ],
  [
    /^(?:תשתף|תשתפי|לשתף|שתף|שתפי)(?:\s+את\s+(?:זה|המשימה))?\s+עם\s+(.+)$/,
    'share',
  ],
];

function classify(said: string): InviteRequest['kind'] | null {
  if (pronoun.test(said)) return 'pronoun';
  if (vague.test(said)) return 'vague';
  return nameWords.test(said) && !stop.test(said) ? 'name' : null;
}

export function inviteRequest(input: string): InviteRequest | null {
  const text = input.trim();
  const cut = /^(.+?)[?.!]+\s+(\S.*)$/.exec(text);
  if (cut && !aside.test(cut[2])) return null;
  const sentence = (cut ? cut[1] : text).replace(/[?.!\s]+$/, '');
  const opening = lead.exec(sentence);
  const asked = !!(opening && opening[1]) || /^[^.!]*\?/.test(text);
  const body = sentence
    .slice(opening ? opening[0].length : 0)
    .replace(/(?:\s+(?:too|as well|also|please|pls|גם))+$/i, '')
    .trim();
  for (let i = 0; i < forms.length; i += 1) {
    const match = forms[i][0].exec(body);
    if (!match) continue;
    const who = match[1]
      .replace(/^@/, '')
      .replace(/^my (?:friend|buddy|mate|pal)\s+(?=\S)/i, '')
      .trim();
    const kind = classify(who);
    if (!kind) return null;
    const form = forms[i][1];
    return {
      who,
      kind,
      strong:
        form === 'linked' || form === 'share' || (form === 'plain' && asked),
      unsure:
        kind === 'name' && (form === 'send' || (form === 'plain' && !asked)),
    };
  }
  return null;
}

export function trailingInvite(input: string) {
  const match =
    /^(.{3,}?)(?:\s*[,;.]\s*|\s+)(?:(?:and|then|also|plus|\+|&)\s+)*(?:please\s+|pls\s+)?(?:invite|ו?(?:תזמין|תזמיני|להזמין)(?:\s+את)?)\s+(\S+(?:\s+\S+)?)[.!]*$/i.exec(
      input
        .trim()
        .replace(/\s+(?:too|as well|to it|to join|along)(?=[.!]*$)/i, ''),
    );
  if (!match) return null;
  const who = match[2].replace(/^@/, '').replace(/[.!]+$/, '');
  const kind = classify(who);
  if (kind !== 'pronoun' && kind !== 'name') return null;
  return { rest: match[1].trim(), who, pronoun: kind === 'pronoun' };
}
