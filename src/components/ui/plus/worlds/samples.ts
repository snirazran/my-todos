import type { FrogStampIndices } from '@/lib/frogStampEngine';
import type { Prize } from '@/lib/plus/rewards';
import { byId } from '@/lib/skins/catalog';

export type Piece = { slot: 'hat' | 'body' | 'hand_item'; riveIndex: number };

export const sampleLooks: FrogStampIndices[] = [
  { hat: 6, body: 28, hand_item: 8 },
  { hat: 21, body: 20, hand_item: 16 },
  { hat: 10, body: 13, hand_item: 13 },
  { hat: 23, body: 9, hand_item: 20 },
  { hat: 31, body: 41, hand_item: 35 },
  { hat: 3, body: 6, hand_item: 5 },
  { hat: 17, body: 7, hand_item: 6 },
  { hat: 51, body: 66, hand_item: 52 },
  { hat: 40, body: 54, hand_item: 33 },
  { hat: 2, body: 5, hand_item: 41 },
  { hat: 45, body: 0, hand_item: 45 },
  { hat: 44, body: 60, hand_item: 44 },
];

export const giftPairs = [
  { hat: 44, hand_item: 44 },
  { hat: 23, hand_item: 20 },
  { hat: 52, hand_item: 41 },
  { hat: 40, hand_item: 33 },
  { hat: 45, hand_item: 45 },
  { hat: 10, hand_item: 30 },
  { hat: 1, hand_item: 3 },
  { hat: 43, hand_item: 43 },
  { hat: 18, hand_item: 1 },
  { hat: 3, hand_item: 11 },
];

const hat = (riveIndex: number): Piece => ({ slot: 'hat', riveIndex });
const body = (riveIndex: number): Piece => ({ slot: 'body', riveIndex });
const hand = (riveIndex: number): Piece => ({ slot: 'hand_item', riveIndex });

export const wishes = [hat(18), hand(3), body(28), hat(31), hat(2), hand(27), body(60), hat(1), hand(42), hat(44)];
export const specials = [
  hat(21), hand(1), body(1), hat(6), hand(29), body(9),
  hat(45), hand(44), body(5), hat(1), hand(27), hat(44),
];
export const refreshes = [
  [hat(17), body(28), hand(2)],
  [hat(23), body(41), hand(3)],
  [hat(2), body(60), hand(45)],
  [hat(44), body(5), hand(27)],
];
export const tagColors = ['#f4727f', '#f79a4d', '#f0bd31', '#8fc93f', '#3fb977', '#35b8b5', '#4aa3ea', '#7b83ee', '#b076e6', '#ec74b8'];
export const samplePrizes: Prize[] = [
  { reward: { type: 'BOX', itemId: 'gift_box_legendary', amount: 1 }, item: { ...byId.gift_box_legendary, name: 'Sunburst Pack', slot: 'container' } },
];
export const SAMPLE_SALE: Piece = hat(45);
