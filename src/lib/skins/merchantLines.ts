export type MerchantContext = {
  furniture: boolean;
  giftMode: boolean;
  isPremium: boolean;
  balance?: number;
  wishlistInShop: boolean;
  endsAt?: string;
  offer?: { name: string; price: number; percent: number };
};

const CHATTER = [
  'Careful with the beret. It’s *vintage*.',
  'These glasses? Real gold. *Probably*.',
  'I polish that cushion *every morning*.',
  'You have the look of someone with *great taste*.',
  'The feather chose *me*, you know.',
];

const PESTERED = [
  'The beret is *not* for sale.',
  'Ribbit! I’m *ticklish*.',
  'You poke it, you *bought it*.',
];

const SOLD = ['*Sold!* It was made for you.', '*Sold!* A splendid choice.', '*Sold!* My finest customer.'];
const RETURNED = ['Take your time. *Style* can’t be rushed.', 'It did look *good* on you.', 'I saw you *smile* at it.'];
const SOLD_FURNITURE = ['*Sold!* Your place will love it.', '*Sold!* So very cozy.'];
const RETURNED_FURNITURE = ['Take your time. Measure *twice*.', 'It did look *right* at home.'];
const RESTOCKED = ['Fresh picks, still *dewy*!', 'New stock! *First look* is yours.'];

const PESTER_TAPS = 4;
let last = '';

function pick(lines: string[]) {
  const fresh = lines.filter((line) => line !== last);
  last = fresh[Math.floor(Math.random() * fresh.length)] ?? lines[0];
  return last;
}

const flies = (amount: number) => `${amount.toLocaleString()} ${amount === 1 ? 'fly' : 'flies'}`;

function timely({ offer, isPremium, balance, wishlistInShop, furniture, endsAt }: MerchantContext) {
  const lines: string[] = [];
  if (offer) {
    if (!isPremium) lines.push(`With *Plus*, this one is *${offer.percent}% off*.`);
    else if (balance !== undefined && balance >= offer.price) lines.push(`Only *${flies(offer.price)}*. You can afford that!`);
    else if (balance !== undefined) lines.push(`Just *${flies(offer.price - balance)}* more and it’s yours.`);
  }
  if (wishlistInShop && !furniture) lines.push('Something from your *wishlist* came in today!');
  const hours = endsAt ? Math.ceil((new Date(endsAt).getTime() - Date.now()) / 3_600_000) : 0;
  if (hours > 0 && hours <= 24 && !furniture) lines.push(hours === 1 ? 'New picks within *the hour*.' : `New picks in about *${hours} hours*.`);
  return lines;
}

export function merchantRestLine({ furniture, giftMode }: MerchantContext) {
  if (giftMode) return 'Pick a surprise and I’ll wrap it!';
  return furniture ? 'Let’s cozy up your pond!' : 'Fresh picks for your closet!';
}

export function merchantTapLine(context: MerchantContext, taps: number) {
  if (taps >= PESTER_TAPS) return pick(PESTERED);
  const useful = context.giftMode ? [] : timely(context);
  return pick(taps % 2 === 1 && useful.length ? useful : CHATTER);
}

export const merchantSoldLine = (furniture: boolean) => pick(furniture ? SOLD_FURNITURE : SOLD);
export const merchantReturnLine = (furniture: boolean) => pick(furniture ? RETURNED_FURNITURE : RETURNED);
export const merchantRestockLine = () => pick(RESTOCKED);
