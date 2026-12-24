export type Water = {
  sky: string;
  bands: [number, string][];
  floor: [string, string];
  weed: string;
  glow?: string;
  guest?: 'turtle' | 'catfish' | 'lantern';
  night?: boolean;
};

const WATERS: Water[] = [
  { sky: '#fdfdf6', bands: [[0, '#c4f0ed'], [5, '#9be3df'], [11, '#6fcdcd'], [17, '#3a9aa6'], [24, '#2a7c8e'], [36, '#23657c']], floor: ['#1b5468', '#2b7280'], weed: '#14606f' },
  { sky: '#fffaf0', bands: [[0, '#ffe9b8'], [5, '#f9cf8f'], [11, '#b9cf8c'], [17, '#4f9a80'], [24, '#2f7a70'], [36, '#22605f']], floor: ['#1c4f4a', '#2f7265'], weed: '#1b5a50', glow: '#ffd76a', guest: 'turtle' },
  { sky: '#fff7f8', bands: [[0, '#ffd3dd'], [5, '#f3b3cf'], [11, '#c79ada'], [17, '#8a77c9'], [24, '#6a5bb0'], [36, '#51458f']], floor: ['#3f3676', '#5a4d99'], weed: '#43397e', glow: '#ffb3d4', guest: 'catfish' },
  { sky: '#dfe6ff', bands: [[0, '#8fa6ea'], [5, '#6a82d6'], [11, '#4a60b8'], [17, '#33479a'], [24, '#26377f'], [36, '#1b2966']], floor: ['#131d4d', '#22316f'], weed: '#1a2660', glow: '#8ff0e0', guest: 'lantern', night: true },
];

export const WATER_HOURS = [0, 5, 20, 60];

export function waterLevel(focusMinutes: number) {
  return WATER_HOURS.reduce((found, hours, index) => (focusMinutes >= hours * 60 ? index : found), 0);
}

function dim(hex: string, amount: number) {
  const night = [13, 32, 54];
  const parts = night.map((n, i) => Math.round(parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * (1 - amount) + n * amount));
  return `#${parts.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function waterFor(level: number, dark: boolean): Water {
  const water = WATERS[Math.min(WATERS.length - 1, Math.max(0, level))];
  if (!dark) return water;
  return { ...water, sky: '#14233a', bands: water.bands.map(([at, color]) => [at, dim(color, 0.26)]) };
}
