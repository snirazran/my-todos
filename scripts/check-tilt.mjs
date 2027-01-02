// Run offline with Node 24 using node scripts/check-tilt.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPhoneTilt } from '../src/lib/phoneTilt.ts';

const RAD = Math.PI / 180;
const times = (a, b) => a.map((row) => b[0].map((_, j) => row.reduce((sum, value, k) => sum + value * b[k][j], 0)));
const spinX = (d) => [[1, 0, 0], [0, Math.cos(d * RAD), -Math.sin(d * RAD)], [0, Math.sin(d * RAD), Math.cos(d * RAD)]];
const spinY = (d) => [[Math.cos(d * RAD), 0, Math.sin(d * RAD)], [0, 1, 0], [-Math.sin(d * RAD), 0, Math.cos(d * RAD)]];
const spinZ = (d) => [[Math.cos(d * RAD), -Math.sin(d * RAD), 0], [Math.sin(d * RAD), Math.cos(d * RAD), 0], [0, 0, 1]];

function sensor(m) {
  if (Math.abs(m[2][2]) < 1e-9 && Math.abs(m[2][0]) < 1e-9) return [Math.atan2(m[1][0], m[0][0]) / RAD, m[2][1] > 0 ? 90 : -90, 0];
  if (m[2][2] > 0) return [Math.atan2(-m[0][1], m[1][1]) / RAD, Math.asin(m[2][1]) / RAD, Math.atan2(-m[2][0], m[2][2]) / RAD];
  const beta = -Math.asin(m[2][1]);
  return [Math.atan2(m[0][1], -m[1][1]) / RAD, (beta + (beta >= 0 ? -Math.PI : Math.PI)) / RAD, Math.atan2(m[2][0], -m[2][2]) / RAD];
}

function play(posture, moves, seconds, rate = 60) {
  const tilt = createPhoneTilt();
  const held = times(spinZ(37), spinX(posture));
  const seen = [];
  for (let i = 0; i <= seconds * rate; i += 1) {
    const t = i / rate;
    const { side = 0, nod = 0 } = moves(t);
    tilt.feed(...sensor(times(times(held, spinY(side)), spinX(nod))), t * 1000);
    seen.push({ t, ...tilt.lean });
  }
  return { seen, at: (t) => seen[Math.round(t * rate)] };
}

const ramp = (t, from, length) => Math.max(0, Math.min(1, (t - from) / length));
const POSTURES = [5, 35, 60, 80, 90, 100];

test('however the phone is held, holding it still is straight', () => {
  for (const posture of POSTURES) {
    const { at } = play(posture, (t) => ({ side: 14 * ramp(t, 0, 0.15) }), 3);
    assert.ok(Math.abs(at(3).x) < 0.03 && Math.abs(at(3).y) < 0.03, `${posture}: ${JSON.stringify(at(3))}`);
  }
});

test('the same turn gives the same lean in every posture', () => {
  const leans = POSTURES.map((posture) => play(posture, (t) => ({ side: 10 * ramp(t, 1, 0.3) }), 1.4).at(1.32).x);
  for (const lean of leans) assert.ok(lean < -0.6 && lean > -0.72, leans.join(' '));
  assert.ok(Math.max(...leans) - Math.min(...leans) < 0.02, leans.join(' '));
});

test('nodding moves only up and down', () => {
  for (const posture of POSTURES) {
    const { x, y } = play(posture, (t) => ({ nod: 10 * ramp(t, 1, 0.3) }), 1.4).at(1.32);
    assert.ok(Math.abs(x) < 0.02 && y < -0.6, `${posture}: ${x} ${y}`);
  }
});

test('nothing jumps while the phone passes through upright', () => {
  const { seen } = play(70, (t) => ({ nod: 40 * ramp(t, 0.5, 2), side: 6 * Math.sin(t * 5) }), 3);
  for (let i = 1; i < seen.length; i += 1) assert.ok(Math.abs(seen[i].x - seen[i - 1].x) < 0.08, `${seen[i].t}: ${seen[i - 1].x} ${seen[i].x}`);
});

test('turning back answers at once, even after a very large turn', () => {
  const { at } = play(50, (t) => ({ side: 70 * ramp(t, 0.6, 0.7) - 8 * ramp(t, 1.3, 0.12) }), 1.6);
  assert.ok(at(1.3).x < -0.95, String(at(1.3).x));
  assert.ok(at(1.44).x - at(1.3).x > 0.12, `${at(1.3).x} ${at(1.44).x}`);
});

test('a held tilt eases back to straight within about three seconds', () => {
  const { at } = play(50, (t) => ({ side: 12 * ramp(t, 1, 0.25) }), 5);
  assert.ok(at(1.5).x < -0.65, String(at(1.5).x));
  assert.ok(Math.abs(at(4.2).x) < 0.12, String(at(4.2).x));
});

test('the sensor rate does not change the feel', () => {
  const leans = [30, 60, 120].map((rate) => play(50, (t) => ({ side: 12 * ramp(t, 1, 0.3) }), 2, rate).at(1.8).x);
  assert.ok(Math.max(...leans) - Math.min(...leans) < 0.05, leans.join(' '));
});

test('a trembling hand barely shows', () => {
  const { seen } = play(50, (t) => ({ side: 0.35 * Math.sin(t * 52), nod: 0.35 * Math.cos(t * 47) }), 3);
  assert.ok(Math.max(...seen.slice(60).map(({ x }) => Math.abs(x))) < 0.045);
});
