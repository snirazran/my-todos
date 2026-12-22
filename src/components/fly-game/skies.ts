export const SKIES = [
  { id: 'morning', name: 'Morning', at: 0 },
  { id: 'golden', name: 'Golden hour', at: 10 },
  { id: 'sunset', name: 'Sunset', at: 25 },
  { id: 'night', name: 'Moonlight', at: 45 },
  { id: 'dawn', name: 'First light', at: 70 },
] as const;

export function skyAt(score: number) {
  let index = 0;
  while (index + 1 < SKIES.length && score >= SKIES[index + 1].at) index++;
  return index;
}
