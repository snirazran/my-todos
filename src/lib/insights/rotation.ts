import { daysBetweenYMD } from '@/lib/weekStart';

type Motif = 'orbit' | 'swell' | 'tempo' | 'trail' | 'bloom' | 'ridge' | 'cloud' | 'studio' | 'rain' | 'flash';

// Each scene has its own pair of paper colors, text inks and vivid cutouts.
// Keep the order stable. Offsets of nine form the three acts of a story.
function scene<N extends string, M extends Motif>(name: N, motif: M, caption: string,
  top: string, bottom: string, ink: string, accent: string, primary: string, secondary: string) {
  const src = ['astronaut', 'laptop', 'skater'].includes(name)
    ? '/widgets/frog-' + name + '.svg' : '/recap/' + name + '.webp';
  return { name, motif, caption, src, top, bottom, ink, accent, primary, secondary };
}

export const illustrations = [
  scene('astronaut', 'orbit', 'In my orbit', '#130f47', '#41369b', '#fff8eb', '#ffe07c', '#8066ff', '#ff91ca'),
  scene('skater', 'trail', 'On a roll', '#ffceec', '#ff9f95', '#431b39', '#7d1742', '#ff5266', '#ffe652'),
  scene('baker', 'studio', 'Made from scratch', '#fff3bc', '#ffb777', '#481e24', '#812137', '#ff744f', '#fff8e6'),
  scene('guitar', 'tempo', 'My own tempo', '#4e1147', '#9b2856', '#fff7ed', '#ffe490', '#e35a8e', '#ffaf47'),
  scene('kayak', 'swell', 'Finding my flow', '#bcfced', '#5ddcdf', '#102953', '#163978', '#27a4dc', '#2362ba'),
  scene('wizard', 'orbit', 'A little magic', '#301056', '#6432a1', '#fff0e3', '#ffcbfa', '#ad66fe', '#ffd24d'),
  scene('hiker', 'ridge', 'One step higher', '#ffdd97', '#ffa78b', '#3b2236', '#752043', '#fc6751', '#944967'),
  scene('dj', 'tempo', 'In the groove', '#131742', '#3c2078', '#f6f5ff', '#aefaf1', '#8756ff', '#f964b8'),
  scene('bicycle', 'trail', 'In my stride', '#e9ff97', '#a4e589', '#123c2c', '#104839', '#40be7e', '#ffe94f'),
  scene('reader', 'studio', 'A new chapter', '#ffd5a6', '#f59c9e', '#48142b', '#751a39', '#f26571', '#ffea95'),
  scene('sailboat', 'swell', 'Catching the wind', '#192b65', '#195795', '#fffbe7', '#ffdf93', '#348ee1', '#81e7eb'),
  scene('pilot', 'cloud', 'Taking off', '#a4e4ff', '#b7b5ff', '#221f52', '#352379', '#8774ec', '#fff8d9'),
  scene('tennis', 'trail', 'Game on', '#063734', '#006657', '#ffffef', '#dfff72', '#17a785', '#dbff46'),
  scene('gardener', 'bloom', 'Growing my way', '#fff6a3', '#f4d288', '#3e2935', '#7a2440', '#ff724e', '#239570'),
  scene('camera', 'flash', 'Worth a snapshot', '#24164c', '#604194', '#fff8ef', '#ffeb8b', '#a477f9', '#fc809e'),
  scene('painter', 'studio', 'A work in progress', '#ffcee4', '#edb2f7', '#471c48', '#671b68', '#fe698a', '#8056ee'),
  scene('snowboard', 'ridge', 'Fresh tracks', '#deffff', '#81d3fa', '#102848', '#1e3778', '#72a5ef', '#3259bf'),
  scene('pottery', 'studio', 'Taking shape', '#651f2e', '#953735', '#fff7de', '#ffe191', '#e97853', '#ffb689'),
  scene('airplane', 'cloud', 'Off the ground', '#12275b', '#344b9f', '#f9f6ff', '#ffe886', '#667eea', '#a2dfff'),
  scene('laptop', 'tempo', 'In the zone', '#d5c7ff', '#aeafff', '#23204f', '#361776', '#8373f3', '#fa85bd'),
  scene('rain', 'rain', 'Through the rain', '#082f4a', '#0e5c79', '#f6ffff', '#ffec94', '#178fa2', '#82eaf4'),
  scene('train', 'ridge', 'On my way', '#ffdbb6', '#f5bfe1', '#381741', '#791449', '#f880a7', '#99559d'),
  scene('popcorn', 'flash', 'My highlight reel', '#6d103a', '#9c2632', '#fff4d9', '#ffe478', '#ff5254', '#ffad51'),
  scene('snorkel', 'swell', 'Diving in', '#001d4d', '#104fb1', '#f8fbff', '#7dfff3', '#126ddd', '#36d0db'),
  scene('float', 'swell', 'In my element', '#ffdfdd', '#ffaccc', '#4f2149', '#841857', '#ff78ad', '#9760da'),
  scene('kite', 'cloud', 'Flying high', '#fff599', '#ffbd75', '#401939', '#7d203e', '#ff8261', '#fff6dc'),
  scene('meditation', 'bloom', 'At my own pace', '#133b38', '#166751', '#fdffdf', '#fff58c', '#35a780', '#ffabc2'),
].map((art, slot) => ({ ...art, slot }));

export function artAt(index: number) {
  return illustrations[((index % illustrations.length) + illustrations.length) % illustrations.length];
}
export type RecapArt = ReturnType<typeof artAt>;

export function weeklyArt(uid: string, from: string) {
  const week = Math.floor(daysBetweenYMD('2025-01-05', from) / 7);
  const seed = Array.from(uid).reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0);
  const direction = seed % 2 ? -1 : 1;
  const index = seed + week * direction;
  // Offset by a third of the deck. Every nine consecutive stories use all
  // 27 scenes once, and each scene leads only once per full cycle.
  const stride = Math.floor(illustrations.length / 3) * direction;
  return { cover: artAt(index), moment: artAt(index + stride), plan: artAt(index + 2 * stride) };
}
