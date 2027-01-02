import type { StatTable } from '@/lib/analytics/catalog';
import { BONUS_SHELF } from '@/lib/plus/worldLog';
import type { PaywallSession, WorldVisit } from './paywallSessions';

export type BuyerStatus = 'paid' | 'ended' | 'in_trial';

const WORLD_NAMES: Record<string, string> = {
  firefly: 'Firefly',
  packs: 'Packs',
  quests: 'Quests',
  days_off: 'Days off',
  season: 'Season',
  [BONUS_SHELF]: 'Bonus shelf',
  coach: 'AI Coach',
  stickers: 'Friend stickers',
  leap: 'Leap gifts',
  looks: 'Saved looks',
  wishlist: 'Wishlist',
  tags: 'Tags',
  specials: 'Specials shelf',
  locked_item: 'Locked item',
  sale: 'Sale price',
  shop_refresh: 'Shop refresh',
  trade_reroll: 'Trade reroll',
  room: 'Room',
  recap: 'Preview recap',
  welcome: 'Gift',
  recap_open: 'Recap: days',
  recap_flies: 'Recap: flies',
  recap_goals: 'Recap: goals',
  recap_prizes: 'Recap: prizes',
  recap_look: 'Recap: outfits',
  recap_favorite: 'Recap: most used',
  recap_next: 'Recap: next prize',
  recap_bye: 'Recap: goodbye',
};
const DESIGN_NAMES: Record<string, string> = {
  plus_story_v1: 'Recap and gift stories (Dec 2026)',
  plus_free_v1: 'Three worlds, "Try Plus free", new plans screen',
  plus_three_v1: 'Three worlds + bonuses (Dec 2026)',
  plus_playground_v3: 'Before the worlds',
};
const STATUS_NAMES: Record<BuyerStatus, string> = { paid: 'Paying after trial', ended: 'Left after trial', in_trial: 'In trial' };
const RECENT_BUYERS = 40;
const STARTS = 'Counting starts when the worlds shipped (December 2026). Sandbox purchases are excluded.';

const round = (value: number) => Math.round(value * 10) / 10;
const share = (part: number, whole: number) => (whole ? round((part / whole) * 100) : null);
const worldName = (world: string) => WORLD_NAMES[world] ?? world.replace(/_/g, ' ');
const designName = (variant: string) => DESIGN_NAMES[variant] ?? variant;
const touchesOf = (session: PaywallSession) => session.visits.reduce((sum, visit) => sum + visit.touches, 0);
const worldsOf = (session: PaywallSession) => new Set(session.visits.flatMap(({ world }) => (world === BONUS_SHELF ? [] : [world]))).size;
const openedBonuses = (session: PaywallSession) => session.visits.some(({ world }) => world === BONUS_SHELF);

export function median(values: number[]) {
  if (!values.length) return null;
  const sorted = values.slice().sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : round((sorted[middle - 1] + sorted[middle]) / 2);
}

function lastBeforePlans(session: PaywallSession) {
  return session.visits.findLast(({ exit }) => exit === 'plans') ?? session.visits.at(-1);
}

function route(visits: WorldVisit[]) {
  const names = visits.map(({ world }) => worldName(world));
  return names.filter((name, index) => name !== names[index - 1]).join(' → ');
}

function duration(session: PaywallSession) {
  if (!session.openedAt || !session.boughtAt) return null;
  return round((session.boughtAt.getTime() - session.openedAt.getTime()) / 60_000);
}

function resultsOf(list: PaywallSession[]) {
  const count = (test: (session: PaywallSession) => boolean) => list.filter(test).length;
  return {
    shown: list.length,
    plans: share(count((session) => session.sawPlans), list.length),
    tapped: share(count((session) => session.tappedPlan !== null), list.length),
    bought: count((session) => session.completed),
    conversion: share(count((session) => session.completed), list.length),
  };
}

const RESULT_COLUMNS: StatTable['columns'] = [
  { key: 'shown', label: 'Shown', format: 'integer' },
  { key: 'plans', label: 'Saw plans', format: 'percent', hint: 'Got past the worlds to the page with the prices.' },
  { key: 'tapped', label: 'Tapped to pay', format: 'percent' },
  { key: 'bought', label: 'Bought', format: 'integer' },
  { key: 'conversion', label: 'Shown → bought', format: 'percent' },
];

export function paywallWorldTables(sessions: PaywallSession[], status: ReadonlyMap<string, BuyerStatus>): StatTable[] {
  const tracked = sessions.filter((session) => session.visits.length);

  const designs = Map.groupBy(sessions, (session) => session.variant);
  const designTable: StatTable = {
    key: 'money.paywall_designs',
    title: 'Plus page: new design against the old one',
    question: 'Did the worlds make more people buy?',
    columns: [
      { key: 'design', label: 'Design' },
      { key: 'people', label: 'People', format: 'integer' },
      ...RESULT_COLUMNS,
      { key: 'paid', label: 'Trial → paid', format: 'percent', hint: 'Of buyers whose free trial ended, how many stayed and paid.' },
      { key: 'seconds', label: 'Median seconds on it', format: 'decimal', hint: 'Over showings closed without buying.' },
    ],
    rows: Array.from(designs, ([variant, list]) => {
      const buyers = new Set(list.filter((session) => session.completed).map((session) => session.userId));
      const ends = Array.from(buyers, (userId) => status.get(userId)).filter((end) => end === 'paid' || end === 'ended');
      return {
        design: designName(variant),
        people: new Set(list.map((session) => session.userId)).size,
        ...resultsOf(list),
        paid: share(ends.filter((end) => end === 'paid').length, ends.length),
        seconds: median(list.flatMap((session) => (session.completed || session.dismissedSeconds === null ? [] : [session.dismissedSeconds]))),
      };
    }).sort((a, b) => b.shown - a.shown),
    note: 'Pick a range that covers both designs. They ran at different times and not side by side, so a sale, an ad campaign or a new app version can also move these numbers.',
  };

  const worlds = new Map<string, Array<{ session: PaywallSession; visits: WorldVisit[] }>>();
  for (const session of tracked) {
    for (const [world, visits] of Map.groupBy(session.visits, (visit) => visit.world)) {
      worlds.set(world, [...(worlds.get(world) ?? []), { session, visits }]);
    }
  }
  const buyersByLastWorld = Map.groupBy(tracked.filter((session) => session.completed), (session) => lastBeforePlans(session)!.world);
  const worldTable: StatTable = {
    key: 'money.paywall_worlds',
    title: 'Which Plus world sells',
    question: 'Which world do people play with, and which one sends them to the prices?',
    columns: [
      { key: 'world', label: 'World' },
      { key: 'shown', label: 'Seen in', format: 'integer', hint: 'Showings of the Plus page where this world was opened at least once.' },
      { key: 'first', label: 'Opened on it', format: 'integer', hint: 'Showings where this was the first world, chosen by the button that opened Plus.' },
      { key: 'picked', label: 'Picked from the bonuses', format: 'integer', hint: 'Showings where the person chose this world on the bonus shelf.' },
      { key: 'touched', label: 'Touched it', format: 'percent', hint: 'Used a finger in it and did not only watch.' },
      { key: 'finished', label: 'Watched to the end', format: 'percent' },
      { key: 'replayed', label: 'Played again', format: 'percent' },
      { key: 'seconds', label: 'Median seconds', format: 'decimal' },
      { key: 'plans', label: 'Went to plans from it', format: 'percent', hint: 'Tapped the gold button while in this world. The best sign of what sells.' },
      { key: 'closed', label: 'Closed Plus on it', format: 'percent' },
      { key: 'buyers', label: 'Buyers: last world', format: 'integer', hint: 'Buyers who were in this world right before they went to the prices.' },
      { key: 'conversion', label: 'Bought after seeing it', format: 'percent' },
    ],
    rows: Array.from(worlds, ([world, list]) => {
      const portion = (test: (visits: WorldVisit[]) => boolean) => share(list.filter(({ visits }) => test(visits)).length, list.length);
      return {
        world: worldName(world),
        shown: list.length,
        first: list.filter(({ visits }) => visits[0].position === 1).length,
        picked: list.filter(({ visits }) => visits.some(({ source }) => source === 'bonus')).length,
        touched: portion((visits) => visits.some(({ touches }) => touches > 0)),
        finished: portion((visits) => visits.some(({ finished }) => finished)),
        replayed: portion((visits) => visits.some(({ source }) => source === 'replay')),
        seconds: median(list.flatMap(({ visits }) => visits.flatMap(({ seconds }) => (seconds === null ? [] : [seconds])))),
        plans: portion((visits) => visits.some(({ exit }) => exit === 'plans')),
        closed: portion((visits) => visits.some(({ exit }) => exit === 'closed')),
        buyers: buyersByLastWorld.get(world)?.length ?? 0,
        conversion: share(list.filter(({ session }) => session.completed).length, list.length),
      };
    }).sort((a, b) => b.shown - a.shown),
    note: `Compare worlds by Went to plans from it. Bought after seeing it is higher for worlds far down the row, because only curious people get there. A world that is often picked from the bonuses and often sends people to the plans deserves a place in the main three. ${STARTS}`,
  };

  const depths: Array<[string, (session: PaywallSession) => boolean]> = [
    ['Saw 1 world', (session) => worldsOf(session) <= 1],
    ['Saw 2 worlds', (session) => worldsOf(session) === 2],
    ['Saw 3 worlds', (session) => worldsOf(session) === 3],
    ['Saw 4 or more', (session) => worldsOf(session) >= 4],
    ['Opened the bonuses', openedBonuses],
    ['Did not open the bonuses', (session) => !openedBonuses(session)],
    ['Only watched', (session) => touchesOf(session) === 0],
    ['Played with a finger', (session) => touchesOf(session) > 0],
  ];
  const depthTable: StatTable = {
    key: 'money.paywall_depth',
    title: 'Does playing with the worlds sell Plus?',
    question: 'Do people who see more worlds, or touch them, buy more?',
    columns: [{ key: 'group', label: 'People who' }, ...RESULT_COLUMNS],
    rows: tracked.length ? depths.map(([group, test]) => ({ group, ...resultsOf(tracked.filter(test)) })) : [],
    note: `The first four rows split all showings by worlds seen, the next two by whether they opened the bonuses, and the last two by touch. ${STARTS}`,
  };

  const buyers = tracked
    .filter((session) => session.completed)
    .sort((a, b) => (b.boughtAt?.getTime() ?? 0) - (a.boughtAt?.getTime() ?? 0));
  const buyerTable: StatTable = {
    key: 'money.paywall_buyers',
    title: 'What each buyer saw before paying',
    question: 'What did the last buyers go through, step by step?',
    columns: [
      { key: 'date', label: 'Bought' },
      { key: 'placement', label: 'Trigger' },
      { key: 'route', label: 'Worlds, in order' },
      { key: 'last', label: 'Last world before prices' },
      { key: 'touches', label: 'Touches', format: 'integer' },
      { key: 'minutes', label: 'Minutes to buy', format: 'decimal' },
      { key: 'plan', label: 'Plan' },
      { key: 'status', label: 'Since then' },
    ],
    rows: buyers.slice(0, RECENT_BUYERS).map((session) => {
      const end = status.get(session.userId);
      return {
        date: session.boughtAt?.toISOString().slice(0, 10) ?? '',
        placement: session.placement,
        route: route(session.visits),
        last: worldName(lastBeforePlans(session)!.world),
        touches: touchesOf(session),
        minutes: duration(session),
        plan: session.tappedPlan ?? '',
        status: end ? STATUS_NAMES[end] : 'No trial recorded',
      };
    }),
    note: `The last ${RECENT_BUYERS} purchases in the range, newest first. ${STARTS}`,
  };

  return [designTable, worldTable, depthTable, buyerTable];
}
