import type { Rarity, WardrobeSlot } from '@/lib/skins/catalog';
import type { FrogIndices } from './indices';

export const STICKERS = [
  { id: 'hug', name: 'Big hug', plus: false },
  { id: 'bloom', name: 'For you', plus: false },
  { id: 'party', name: 'You did it!', plus: false },
  { id: 'royal', name: 'Pond royalty', plus: true },
  { id: 'cosmic', name: 'Over the moon', plus: true },
  { id: 'rainbow', name: 'Pure magic', plus: true },
  { id: 'coffee', name: 'Coffee break', plus: false },
  { id: 'berry', name: 'Berry sweet', plus: false },
  { id: 'focus', name: 'In the zone', plus: false },
  { id: 'sleep', name: 'Sweet dreams', plus: false },
  { id: 'sun', name: 'Sunshine', plus: false },
  { id: 'cool', name: 'Too cool', plus: false },
  { id: 'clover', name: 'Good luck', plus: false },
  { id: 'mail', name: 'Miss you', plus: false },
  { id: 'chef', name: 'You cooked!', plus: true },
  { id: 'music', name: 'Good vibes', plus: false },
  { id: 'toast', name: 'Rise & shine', plus: false },
  { id: 'pumpkin', name: 'Boo!', plus: false },
  { id: 'sailor', name: 'Aye aye!', plus: false },
  { id: 'rain', name: 'Here for you', plus: true },
  { id: 'bunny', name: 'Hop to it', plus: true },
  { id: 'bee', name: 'Busy bee', plus: true },
  { id: 'cherry', name: 'Best buds', plus: false },
  { id: 'cake', name: 'Make a wish', plus: true },
  { id: 'bow', name: 'Cutie pie', plus: false },
  { id: 'leaf', name: 'Growing up', plus: false },
  { id: 'winter', name: 'Stay cozy', plus: true },
  { id: 'wizard', name: 'Spellbound', plus: true },
  { id: 'angel', name: 'Little angel', plus: true },
  { id: 'rocket', name: 'Liftoff!', plus: true },
  { id: 'disco', name: 'Disco fever', plus: true },
  { id: 'dragon', name: 'On fire', plus: true },
  { id: 'diamond', name: 'A real gem', plus: true },
  { id: 'unicorn', name: 'One of a kind', plus: true },
  { id: 'ghost', name: 'Spooky cute', plus: true },
  { id: 'pirate', name: 'Treasure', plus: true },
  { id: 'panda', name: 'Bear hug', plus: false },
  { id: 'apple', name: 'A+ effort', plus: false },
  { id: 'book', name: 'Bookworm', plus: false },
  { id: 'cocoa', name: 'Hot cocoa', plus: false },
  { id: 'cat', name: 'Purrfect', plus: false },
  { id: 'melon', name: 'Sweet slice', plus: false },
  { id: 'game', name: 'Good game', plus: false },
  { id: 'cloud', name: 'Cloud nine', plus: false },
  { id: 'medic', name: 'Feel better', plus: false },
  { id: 'lemon', name: 'Fresh start', plus: false },
  { id: 'daisy', name: 'In bloom', plus: false },
  { id: 'artist', name: 'Work of art', plus: false },
  { id: 'school', name: 'You nailed it', plus: false },
  { id: 'carrot', name: 'Snack time', plus: false },
  { id: 'scarf', name: 'Warm wishes', plus: false },
  { id: 'duck', name: 'Quack quack', plus: false },
  { id: 'balloon', name: 'Up we go', plus: false },
  { id: 'pizza', name: 'Pizza break', plus: false },
  { id: 'ninja', name: 'Silent win', plus: true },
  { id: 'mermaid', name: 'Ocean heart', plus: true },
  { id: 'volcano', name: 'On a roll', plus: true },
  { id: 'sushi', name: 'So soy cute', plus: true },
  { id: 'alien', name: 'Out of this world', plus: true },
  { id: 'detective', name: 'Case closed', plus: true },
  { id: 'rose', name: 'Secret admirer', plus: true },
  { id: 'knight', name: 'Brave heart', plus: true },
  { id: 'butterfly', name: 'New wings', plus: true },
  { id: 'snow', name: 'Ice queen', plus: true },
  { id: 'rockstar', name: 'Rock on', plus: true },
  { id: 'medal', name: 'Champion', plus: true },
  { id: 'fortune', name: 'Lucky star', plus: true },
  { id: 'robot', name: 'Beep boop', plus: true },
  { id: 'icecream', name: 'Cool treat', plus: true },
  { id: 'shark', name: 'Fin-tastic', plus: true },
  { id: 'pearl', name: 'Rare find', plus: true },
  { id: 'valentine', name: 'Love struck', plus: true },
] as const;
export type Sticker = (typeof STICKERS)[number];
export const STICKER_LIFETIME = 24 * 60 * 60 * 1000;
export type StickerPin = { id: string; sticker: Sticker['id']; expiresAt: number };
export type ReceivedSticker = StickerPin & { from: string; note?: GiftNote | ThankYouNote };
export type StickerPlace = 'home' | 'friends';
// Existing shared pins remain the default until a page is changed or explicitly cleared.
export type StickerPins = Partial<StickerPin> & Partial<Record<StickerPlace, StickerPin | null>>;

export function activeStickerPin(pins: StickerPins | undefined, place: StickerPlace): StickerPin | undefined {
  if (!pins) return;
  const pin = pins[place] === undefined ? pins : pins[place];
  if (pin?.id && pin.sticker && pin.expiresAt && pin.expiresAt > Date.now()) {
    return { id: pin.id, sticker: pin.sticker, expiresAt: pin.expiresAt };
  }
}

// Alternate two pools per tier. Shuffle every full cycle and deal each
// design once. Adjacent days never overlap, even at the cycle boundary.
export const DAILY_PER_TIER = 3;
export const ROTATION_DAYS = STICKERS.length / (2 * DAILY_PER_TIER);
export function dailyStickers(now = Date.now()) {
  const day = Math.floor(now / STICKER_LIFETIME);
  function draw(plus: boolean) {
    const pool = STICKERS.filter(s => s.plus === plus).filter((_, i) => i % 2 === day % 2);
    let seed = Math.imul(Math.floor(day / ROTATION_DAYS) + 1, 0x9e3779b1) ^ (plus ? 71 : 19);
    for (let i = pool.length - 1; i > 0; i--) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      const j = (seed >>> 0) % (i + 1);
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const start = Math.floor((day % ROTATION_DAYS) / 2) * DAILY_PER_TIER;
    return pool.slice(start, start + DAILY_PER_TIER);
  }
  return { stickers: [...draw(false), ...draw(true)], endsAt: (day + 1) * STICKER_LIFETIME };
}
export type GiftItem = { id: string; name: string; price: number; rarity: Rarity } & (
  | { kind: 'item'; slot: WardrobeSlot; riveIndex: number }
  | { kind: 'furniture'; image: string }
);
export type GiftContents = GiftItem | (Sticker & { kind: 'sticker'; price: 0 });
export type GiftShop = { items: GiftItem[]; balance: number; plus: boolean };
export const GIFT_NOTES = ['Just because', 'You’ve got this!', 'So proud of you', 'Thanks for being you'] as const;
export type GiftNote = (typeof GIFT_NOTES)[number];
export const THANK_YOU_NOTES = ['Thank you!', 'I love it!', 'You made my day!', 'You’re the best!'] as const;
export type ThankYouNote = (typeof THANK_YOU_NOTES)[number];
export type Parcel = {
  id: string;
  to: string | null;
  contents: GiftContents;
  note?: GiftNote;
  attachedSticker?: Sticker;
  thankYouNote?: ThankYouNote;
  createdAt: number;
};
export type IncomingGift = Pick<Parcel, 'id' | 'createdAt' | 'thankYouNote'> & {
  from: string;
  fromIndices?: FrogIndices;
  sticker?: Sticker;
  note?: GiftNote;
};
export type GiftInbox = { incoming: IncomingGift[]; links: Parcel[]; friendCode?: string; stickers: ReceivedSticker[]; pin?: StickerPin; friendsPin?: StickerPin };
export const GIFT_LINK_KEY = 'frogress_pond_gift';
export const validGiftId = (id: unknown): id is string =>
  typeof id === 'string' && /^[a-f0-9]{32}$/.test(id);
