const DECK_KEY = 'frogress.companion-openings';
const LONG_AWAY_MS = 60 * 60_000;
const SMALL_IN_A_ROW = 2;
const REMEMBERED = 5;

export const SMALL_OPENINGS = ['wave', 'hop', 'blink', 'loop', 'kiss'] as const;
export const BIG_OPENINGS = ['puff', 'bonk', 'plane', 'nap', 'drop', 'hi', 'peekaboo', 'visit'] as const;

export type OpeningName = (typeof SMALL_OPENINGS)[number] | (typeof BIG_OPENINGS)[number];
type Deck = { small: OpeningName[]; big: OpeningName[]; recent: OpeningName[]; smalls: number };

function readDeck(): Deck {
  const known = (list: unknown, all: readonly OpeningName[]) =>
    Array.isArray(list) ? all.filter((name) => list.includes(name)).sort((a, b) => list.indexOf(a) - list.indexOf(b)) : [];
  try {
    const saved = JSON.parse(window.localStorage.getItem(DECK_KEY) ?? '{}');
    return {
      small: known(saved.small, SMALL_OPENINGS),
      big: known(saved.big, BIG_OPENINGS),
      recent: known(saved.recent, [...SMALL_OPENINGS, ...BIG_OPENINGS]),
      smalls: Number(saved.smalls) || 0,
    };
  } catch {
    return { small: [], big: [], recent: [], smalls: 0 };
  }
}

function shuffled(all: readonly OpeningName[], recent: OpeningName[]) {
  const deck = [...all];
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return [...deck.filter((name) => !recent.includes(name)), ...recent.filter((name) => deck.includes(name)).reverse()];
}

export function nextOpening({ away, newDay }: { away: number; newDay: boolean }): OpeningName {
  const deck = readDeck();
  const kind = newDay || away >= LONG_AWAY_MS || deck.smalls >= SMALL_IN_A_ROW ? 'big' : 'small';
  const pile = deck[kind].length ? deck[kind] : shuffled(kind === 'big' ? BIG_OPENINGS : SMALL_OPENINGS, deck.recent);
  const [name, ...rest] = pile;
  const next: Deck = { ...deck, [kind]: rest, recent: [name, ...deck.recent].slice(0, REMEMBERED), smalls: kind === 'big' ? 0 : deck.smalls + 1 };
  try {
    window.localStorage.setItem(DECK_KEY, JSON.stringify(next));
  } catch {}
  return name;
}
