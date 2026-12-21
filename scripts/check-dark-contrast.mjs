// Run with node scripts/check-dark-contrast.mjs. Check the theme tokens without a browser.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import config from '../tailwind.config.js';

const css = postcss.parse(readFileSync(new URL('../src/app/globals.css', import.meta.url), 'utf8'));

// Declaring --input in CSS alone doesn't generate Tailwind's field and switch utilities.
const content = [{ raw: 'border-input bg-input placeholder:text-muted-foreground/50 bg-muted-foreground/10' }];
const utilities = await postcss([tailwindcss({ ...config, content })])
  .process('@tailwind utilities;', { from: undefined });
assert.match(utilities.css, /border-color: hsl\(var\(--input\)/);
assert.match(utilities.css, /background-color: hsl\(var\(--input\)/);
assert.match(utilities.css, /::placeholder\s*\{[^}]*var\(--muted-text-min/);
assert.match(utilities.css, /background-color: hsl\(var\(--muted-foreground\) \/ 0\.1\)/);

function theme(increased) {
  const tokens = new Map();
  css.walkRules((rule) => {
    if (!['.dark', '.dark .pond-panel'].includes(rule.selector)) return;
    if (rule.parent.params === '(prefers-contrast: more)' && !increased) return;
    rule.walkDecls(/^--/, ({ prop, value }) => tokens.set(prop.slice(2), value));
  });
  return tokens;
}

// Encoded sRGB channels, in [0, 1]. The app uses HSL triples and hex pond colors.
function rgb(tokens, key) {
  const value = tokens.get(key);
  assert.ok(value, 'Missing --' + key);
  const ref = value.match(/var\(--([\w-]+)\)/);
  if (ref) return rgb(tokens, ref[1]);
  if (value.startsWith('#')) {
    const hex = value.length === 4 ? value.slice(1).replace(/./g, '$&$&') : value.slice(1);
    return hex.match(/../g).map((channel) => parseInt(channel, 16) / 255);
  }
  const [hue, saturation, lightness] = value.split(' ').map(parseFloat);
  const l = lightness / 100;
  const a = saturation / 100 * Math.min(l, 1 - l);
  return [0, 8, 4].map((offset) => {
    const k = (offset + hue / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  });
}

function luminance(color) {
  const [r, g, b] = color.map((c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const over = (ink, surface, alpha) => ink.map((c, i) => alpha * c + (1 - alpha) * surface[i]);

for (const increased of [false, true]) {
  const tokens = theme(increased);
  const color = (name) => rgb(tokens, name);
  let checks = 0;
  function check(label, ink, surface, minimum = 4.5) {
    const a = luminance(ink);
    const b = luminance(surface);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    assert.ok(ratio >= minimum, label + ' measured ' + ratio.toFixed(3) + ':1, expected ' + minimum + ':1');
    checks++;
  }

  for (const name of ['background', 'card', 'card-raised', 'popover', 'muted', 'secondary', 'accent']) {
    const surface = color(name);
    const muted = over(color('muted-foreground'), surface, Number(tokens.get('muted-text-min')));
    check('Body on ' + name, color('foreground'), surface);
    check('Faded label on ' + name, muted, surface, increased ? 7 : 4.5);
    check('Link on ' + name, color('primary'), surface);
    check('Field on ' + name, color('input'), surface, 3);
    check('Focus indicator on ' + name, color('ring'), surface, 3);
  }
  for (const name of ['primary', 'destructive']) {
    const fill = color(name);
    check(name + ' button', color(name + '-foreground'), fill);
    check(name + ' hover', color(name + '-foreground'), over(fill, color('background'), 0.9));
    check(name + ' notice', fill, over(fill, color('card-raised'), 0.1));
  }
  check('Switch thumb', color('background'), color('input'), 3);
  for (const name of ['pond-surface-top', 'pond-surface-bottom', 'pond-chip', 'pond-chip-hover']) {
    for (const ink of ['pond-ink', 'pond-ink-muted', 'pond-ink-faint', 'pond-eyebrow']) {
      check(ink + ' on ' + name, color(ink), color(name));
    }
    check('Pond control on ' + name, color('input'), color(name), 3);
  }
  check('Start focus', color('pond-accent-ink'), color('pond-accent'));
  console.log(increased ? 'Increased contrast' : 'Dark mode', checks, 'contrast checks passed');
}
