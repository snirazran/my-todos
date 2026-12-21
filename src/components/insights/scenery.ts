import type { RecapArt } from '@/lib/insights/rotation';

// The story and the PNG use the same two pieces of scenery. Only the story
// moves them. Keep the center clear on the near plane for wide illustrations.
const cream = '#fff9e9';
const repeat = (length: number, draw: (i: number) => string) =>
  Array.from({ length }, (_, i) => draw(i)).join('');
const group = (transform: string, content: string) => '<g transform="' + transform + '">' + content + '</g>';
const path = (d: string, fill: string) => '<path d="' + d + '" fill="' + fill + '"/>';
const line = (d: string, stroke: string, width: number) =>
  '<path d="' + d + '" stroke="' + stroke + '" stroke-width="' + width + '" fill="none" stroke-linecap="round"/>';
const dot = (cx: number, cy: number, r: number, fill: string) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
const sparkle = (x: number, y: number, size: number, color = cream) =>
  group(`translate(${x} ${y}) scale(${size / 50})`, path('M0-55Q5-6 48 0Q5 6 0 55Q-5 6-48 0Q-5-6 0-55', color));
const sides = (content: string) => content + group('translate(1080 0) scale(-1 1)', content);
const layer = (content: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="640" viewBox="0 0 1080 640" preserveAspectRatio="none">' + content + '</svg>',
);

export function scenery({ motif, primary: a, secondary: b, name, ink }: RecapArt) {
  let back = '', front = '';
  switch (motif) {
    case 'orbit': {
      const ring = (y: number, r: number, color: string, w: number) =>
        `<ellipse cx="540" cy="${y}" rx="680" ry="${r}" stroke="${color}" stroke-width="${w}" fill="none"/>`;
      back = group('rotate(-15 540 320)', ring(320, 172, a, 112) + ring(320, 252, b, 14) + ring(320, 291, cream, 4))
        + dot(139, 182, 72, b) + dot(950, 510, 35, a);
      front = sparkle(78, 311, 60) + sparkle(148, 373, 22, b) + sparkle(977, 175, 65) + sparkle(909, 99, 25, b);
      break;
    }
    case 'swell': {
      const crest = 'M-100 280 Q80 32 272 240 T655 232 T1180 150';
      back = dot(name === 'sailboat' ? 232 : 813, 182, 127, '#ffce69')
        + line(crest, a, 200) + group('translate(0 142)', line(crest, b, 122))
        + group('translate(0 236)', line(crest, b, 23))
        + group('translate(0 289)', line(crest, b, 7));
      const bubble = (x: number, y: number, r: number) =>
        `<circle cx="${x}" cy="${y}" r="${r}" stroke="${cream}" stroke-width="6" fill="none"/>` + dot(x - r * .35, y - r * .4, r / 5, cream);
      front = bubble(82, 390, 44) + bubble(130, 284, 19) + bubble(1000, 187, 33)
        + bubble(951, 110, 12) + sparkle(1006, 438, 61) + sparkle(80, 104, 34);
      break;
    }
    case 'tempo': {
      back = repeat(22, i => {
        const height = 64 + Math.round(390 * (.5 + .5 * Math.cos(i * 1.28)));
        const x = 15 + i * 50;
        return line(`M${x} ${320 - height / 2}v${height}`, i % 5 < 3 ? a : b, 39);
      }) + line('M-45 268Q103 512 263 264T566 308T878 299T1168 332', cream, 10);
      const note = dot(0, 0, 29, ink) + path('M12 0V-128H32Q37-101 79-98V-58Q51-60 32-79V0Z', ink);
      const icon = name === 'laptop' ? path('M-5 20V-117L91-22L44-19L66 25L36 38L15-8Z', ink) : note;
      front = group('translate(81 227) rotate(-14)', icon) + group('translate(971 533) rotate(15)', icon)
        + sparkle(106, 485, 68) + sparkle(984, 121, 46);
      break;
    }
    case 'trail': {
      back = group('rotate(-13 540 320)', line('M-100 345H1200', a, 267)
        + line('M-100 175H1200', a, 28) + line('M-100 131H1200', a, 9)
        + line('M-100 413H1200', b, 75)
        + repeat(10, i => line(`M${i * 125} 285h72`, cream, 11)));
      front = group('rotate(-13 540 320)', sides(repeat(2, i => line(`M${-20 + i * 77} 351l47 59-47 59`, ink, 17))))
        + sparkle(142, 203, 67, ink) + sparkle(965, 479, 41, ink);
      break;
    }
    case 'bloom': {
      const flower = (x: number, y: number, r: number, color: string) =>
        group(`translate(${x} ${y}) scale(${r / 100})`, repeat(8, i => group('rotate(' + i * 45 + ')', dot(0, 66, 35, color))) + dot(0, 0, 36, '#ffde60'));
      back = flower(107, 273, 223, a) + flower(816, 328, 279, a) + flower(345, 425, 196, b)
        + flower(1009, 153, 108, b);
      front = flower(83, 508, 83, cream) + flower(1004, 469, 58, cream) + sparkle(106, 163, 38);
      break;
    }
    case 'ridge': {
      back = dot(812, 172, 139, '#fff1a5')
        + path('M0 241L184 56L420 319L679 117L892 287L1080 145V481H0Z', a)
        + path('M99 141L184 56L281 164L205 135L177 155L165 118Z', cream)
        + path('M0 304L272 426L716 291L829 359L1080 225V604Q870 448 548 541T0 512Z', b);
      front = line('M-20 435Q94 489 218 492M912 429L1092 377', cream, 9) + sparkle(89, 288, 45) + sparkle(996, 106, 35, ink);
      break;
    }
    case 'cloud': {
      const cloud = path('M0 0A65 65 0 0 1 69-74A92 92 0 0 1 251-59A67 67 0 0 1 333 0Z', b);
      back = line('M-25 288Q82 15 337 245T805 286T1160 417', a, 94)
        + group('translate(-55 335)', cloud) + group('translate(727 218) scale(1.3)', cloud)
        + '<path d="M-40 500Q240 35 473 390T1120 182" fill="none" stroke="' + ink + '" stroke-width="9" stroke-dasharray="26 20"/>';
      front = group('translate(-78 566) scale(.8)', cloud) + group('translate(930 504) scale(.7)', cloud)
        + sparkle(100, 108, 45, ink) + sparkle(1009, 324, 29, ink);
      break;
    }
    case 'studio': {
      back = group('rotate(12 540 320)', line('M-80 300Q263 39 400 301T798 322T1195 255', a, 170))
        + group('rotate(-8 540 320)', line('M-45 445Q175 105 440 375C668 608 765 265 875 172S1068 258 1185 171', b, 95))
        + repeat(5, i => dot(975 - 26 * i, 532 - (i % 2) * 48, 9 + i, ink));
      front = sparkle(104, 304, 74, ink) + sparkle(160, 231, 29, ink) + sparkle(992, 195, 70) + dot(61, 520, 21, a);
      break;
    }
    case 'rain': {
      back = repeat(13, i => line(`M${i * 95 + 33} ${46 + i % 4 * 40}l-140 332`, i % 3 ? a : b, 33))
        + line('M-40 537Q81 481 208 533T475 540T722 535T1120 518', b, 26);
      front = sides(path('M91 266Q17 367 91 370Q163 367 91 266', cream)) + sparkle(1017, 116, 42);
      break;
    }
    case 'flash': {
      back = repeat(22, i => group('rotate(' + i * 360 / 22 + ' 540 321)',
        path('M540 321L498 21L582 21Z', i % 2 ? a : b)));
      back = group('translate(-540 0) scale(2 1)', back);
      front = sides(sparkle(100, 324, 89) + sparkle(144, 218, 23)) + dot(871, 539, 19, ink);
      break;
    }
  }
  return { back: layer(back), front: layer(front) };
}
