export const BONUS_SHELF = 'bonuses';

export type WorldSource = 'entry' | 'next' | 'tab' | 'replay' | 'reward' | 'back' | 'bonus' | 'button';
export type WorldExit = 'world' | 'plans' | 'compare' | 'closed';
export type WorldEvent = 'paywall_world_viewed' | 'paywall_world_left';

type Visit = { world: string; source: WorldSource; position: number; startedAt: number; touches: number; finished: boolean };

export function createWorldLog(send: (name: WorldEvent, properties: Record<string, string | number | boolean>) => void, now = Date.now) {
  const seen = new Set<string>();
  let visit: Visit | null = null;
  let last = '';
  let position = 0;
  let touches = 0;
  let away = false;

  const leave = (exit: WorldExit) => {
    if (exit !== 'world') away = true;
    if (!visit) return;
    const { world, source, startedAt, finished } = visit;
    send('paywall_world_left', {
      world, source, exit, finished,
      position: visit.position,
      touches: visit.touches,
      seconds_elapsed: Math.round((now() - startedAt) / 100) / 10,
    });
    visit = null;
  };

  return {
    enter(world: string, via: WorldSource) {
      leave('world');
      const source = away ? 'back' : position ? via : 'entry';
      away = false;
      position += 1;
      last = world;
      if (world !== BONUS_SHELF) seen.add(world);
      visit = { world, source, position, startedAt: now(), touches: 0, finished: false };
      send('paywall_world_viewed', { world, source, position });
    },
    touch() {
      if (!visit) return;
      visit.touches += 1;
      touches += 1;
    },
    finish() {
      if (visit) visit.finished = true;
    },
    leave,
    summary: () => ({ ...(last ? { world: last } : null), worlds_seen: seen.size, touches }),
  };
}

export type WorldLog = ReturnType<typeof createWorldLog>;
export type WorldWatch = Pick<WorldLog, 'enter' | 'touch' | 'finish'>;
