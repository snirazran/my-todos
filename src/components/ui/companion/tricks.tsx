import type { FrogEmote } from '@/lib/frogEmotes';
import { Heart, Infinity as Loop, Star } from 'lucide-react';

function Wings() {
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="#ffa9c2" stroke="#9f466e" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
      <path d="M12 13C1 -6 -2 12 6 13C0 19 10 23 12 15C14 23 24 19 18 13C26 12 23 -6 12 13Z" />
    </svg>
  );
}

// Each path starts and ends at the fly's perch in the 440 × 255 pond.
export const tricks = [
  {
    title: 'A heart for you!', emote: 'loveHeartbeat', seconds: 1.75,
    icon: <Heart size={19} fill="#fc8293" color="#973f5c" aria-hidden />,
    ink: '#fff9ca', shadow: '#d47725',
    path: 'M374 60 C374 -27 279 -54 220 13 C161 -54 66 -27 66 60 C66 156 136 176 220 211 C304 176 374 156 374 60Z',
    around: 'M396 70C396-40 285-62 220 14C155-62 44-40 44 70C44 170 130 240 220 290C310 240 396 170 396 70Z',
  },
  {
    title: 'Loop the loop!', emote: 'dizzy', seconds: 1.95,
    icon: <Loop size={22} color="#087d88" strokeWidth={2.6} aria-hidden />,
    ink: '#d4fffb', shadow: '#19888b',
    path: 'M374 60 C412 -8 337 -73 220 27 C103 127 28 62 66 -6 C90 -49 153 -30 220 27 C287 84 350 103 374 60Z',
    around: 'M374 60 C412 -8 337 -73 220 27 C103 127 28 62 66 -6 C90 -49 153 -30 220 27 C287 84 350 103 374 60Z',
  },
  {
    title: 'Butterfly wings!', emote: 'hop', seconds: 2.15,
    icon: <Wings />,
    ink: '#ffe3ed', shadow: '#b64b76',
    path: 'M374 60 C406 -40 298 -55 220 37 C142 -55 34 -40 66 60 Q76 88 100 100 C10 148 99 248 191 189 L220 173 L249 189 C341 248 430 148 340 100 Q364 88 374 60Z',
    around: 'M408 40C408-60 268-44 220 52C172-44 32-60 32 40C32 92 62 124 104 136C40 170 60 282 136 288C176 290 204 270 220 252C236 270 264 290 304 288C380 282 400 170 336 136C378 124 408 92 408 40Z',
  },
  {
    title: 'Make a wish!', emote: 'celebrate', seconds: 2.1,
    icon: <Star size={20} color="#975309" fill="#ffcf46" aria-hidden />,
    ink: '#fff7a9', shadow: '#b76412',
    path: 'M374 60 Q390 44 366 41 L278 35 L232 -21 Q220 -37 208 -21 L162 35 L74 41 Q50 44 66 60 L114 118 L96 194 Q91 217 113 208 L220 173 L327 208 Q349 217 344 194 L326 118Z',
    around: 'M404 52Q414 40 396 37L290 26L236-52Q220-74 204-52L150 26L44 37Q26 40 36 52L106 126L84 276Q82 296 102 288L220 252L338 288Q358 296 356 276L334 126Z',
  },
] as const;

export type Shape = { emote: FrogEmote; seconds: number; ink: string; shadow: string; around: string; onHead?: boolean };

const flower: Shape = {
  emote: 'loveShy', seconds: 2.3, ink: '#ffd9ec', shadow: '#c2568b',
  around: 'M155 72C88 10 352 10 285 72C327 -7 408 229 325 188C418 201 205 347 220 260C235 347 22 201 115 188C32 229 113 -7 155 72Z',
};
const crown: Shape = {
  emote: 'tada', seconds: 1.9, ink: '#fff3a0', shadow: '#c9780f', onHead: true,
  around: 'M166 130C160 108 154 84 150 58Q149 48 158 54L190 82L212 40Q220 28 228 40L250 82L282 54Q291 48 290 58C286 84 280 108 274 130Q220 146 166 130Z',
};
const moon: Shape = {
  emote: 'love', seconds: 2, ink: '#fdf6cf', shadow: '#7b6bb8',
  around: 'M300 14A142 142 0 1 0 352 226A124 124 0 0 1 300 14Z',
};
export const hi: Shape = {
  emote: 'love', seconds: 2, ink: '#fff9ca', shadow: '#d47725',
  around: 'M132 84C168 58 192-8 184-44C180-62 164-54 162-30C158 10 158 50 156 88C164 44 200 22 204 52C206 70 194 92 212 90C236 86 246 60 254 34C248 58 240 88 258 90C276 90 290 74 302 56',
};

export const shapes = { heart: tricks[0], loop: tricks[1], wings: tricks[2], star: tricks[3], flower, crown, moon } satisfies Record<string, Shape>;
export type ShapeName = keyof typeof shapes;
